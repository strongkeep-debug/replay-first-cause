import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnose } from '../lib/replay.mjs'

// Construct expected events independently from the replay consumer. The table
// uses 3 as an event sentinel. Each branch is simulated from the initial state.
function simulate(inputs) {
  const moves = [[0, 0, 1], [0, 1, 2], [1, 2, 3]]
  let lane = 0
  let points = 0
  return inputs.map((input, index) => {
    const next = moves[lane][input + 1]
    const goal = next === 3
    if (goal) points++
    lane = next % 3
    return { tick: index + 1, input, position: lane, score: points, goal }
  })
}

test('all 3,279 command strings up to seven frames, every one-step replay and sink multiplicity', () => {
  let examples = 0
  for (let n = 1; n <= 7; n++) {
    for (let value = 0; value < 3 ** n; value++) {
      const reference = Array.from({ length: n }, (_, i) => Math.floor(value / 3 ** i) % 3 - 1)
      const final = simulate(reference)
      for (const predicted of [-1, 0, 1]) {
        const prior = simulate([...reference.slice(0, -1), predicted]).at(-1)
        for (let early = 0; early <= Number(prior.goal); ++early) {
          for (let late = 0; late <= Number(final.at(-1).goal); ++late) {
            const records = []
            const add = event => records.push({ seq: records.length + 1, ...event })
            const step = (data, confirmed) => add({ op: 'step', ...data, confirmed })
            const sound = () => add({ op: 'play', from: records.length })
            for (const item of final.slice(0, -1)) {
              step(item, true)
              if (item.goal) sound()
            }
            step(prior, false)
            if (early) sound()
            add({ op: 'restore', to: n - 1 })
            step(final.at(-1), true)
            if (late) sound()
            const delta = early + late - Number(final.at(-1).goal)
            const expected = delta === 0 ? 'repaired' : delta < 0 ? 'missed-effect'
              : final.at(-1).goal ? 'double-effect' : 'phantom-effect'
            const result = diagnose({ format: 'lane-v1', reference, horizon: n, records })
            assert.equal(result.first, expected)
            assert.equal(result.summary.differingStates, 0)
            examples++
          }
        }
      }
    }
  }
  assert.equal(examples, 11090)
})

test('a single changed write has just one local cause even if the entire suffix drifts', () => {
  // The observed history gains one extra point and carries that error forward.
  const reference = [1, 1, 1, -1, 1, -1, 1, 1, 1]
  const final = simulate(reference)
  for (let bad = 1; bad <= final.length; ++bad) {
    const records = []
    for (const s of final) {
      const seq = records.length + 1
      records.push({ op: 'step', ...s, seq, confirmed: true, score: s.score + Number(s.tick >= bad) })
      if (s.goal) records.push({ seq: seq + 1, op: 'play', from: seq })
    }
    const out = diagnose({ format: 'lane-v1', reference, horizon: reference.length, records })
    assert.equal(out.summary.differingStates, reference.length + 1 - bad)
    assert.deepEqual(out.findings.map(f => [f.rule, f.tick]), [['state-divergence', bad]])
  }
})
