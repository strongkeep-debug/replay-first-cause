import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { root, read } from '../lib/paths.mjs'
import { advance, diagnose, neededCards } from '../lib/replay.mjs'
import { rules } from '../lib/rules.mjs'

const fixture = key => read(join(root, 'fixtures', key + '.json'))
for (const key of rules) {
  test('classifies ' + key, () => {
    const trace = fixture(key)
    const before = structuredClone(trace)
    const report = diagnose(trace)
    assert.equal(report.first, key)
    assert.deepEqual(neededCards(report), [key])
    assert.deepEqual(before, trace)
  })
}

test('first raw mismatch can be repaired, while identical state can sound wrong', () => {
  const fixed = diagnose(fixture('repaired'))
  assert.deepEqual(fixed.summary.firstMismatch, { seq: 3, tick: 3 })
  assert.equal(fixed.summary.differingStates, 0)
  const twice = diagnose(fixture('double-effect'))
  assert.equal(twice.summary.firstMismatch, null)
  assert.equal(twice.summary.finalStateMatches, true)
  assert.deepEqual(twice.findings[0].sink, [{ seq: 4, from: 3 }, { seq: 8, from: 7 }])
  const hidden = diagnose(fixture('state-divergence'))
  assert.equal(hidden.summary.finalStateMatches, true)
  assert.equal(hidden.summary.firstStateDrift, 1)
  assert.deepEqual(hidden.findings[0].changes, [{ field: 'position', expected: 1, actual: 0 }])
})

test('nested corrections preserve earlier plays and independent later defects', () => {
  const out = diagnose(fixture('nested'))
  assert.deepEqual(neededCards(out), ['double-effect', 'state-divergence'])
  assert.deepEqual(out.findings.map(f => [f.tick, f.seq]), [[3, 10], [4, 12]])
  assert.equal(out.summary.discarded, 4)
  assert.equal(out.summary.restores, 2)
})

test('a valid predicted emission is sufficient even when both steps return a goal', () => {
  const trace = fixture('double-effect')
  trace.records.pop()
  assert.equal(diagnose(trace).first, 'repaired')
  trace.records.push({ op: 'play', from: 3, seq: 8 })
  assert.equal(diagnose(trace).first, 'double-effect')
  trace.records[2].confirmed = true
  assert.equal(diagnose(trace).first, 'double-effect')
})

test('earliest retained input mismatch wins a tie and survives boundary clamping', () => {
  const trace = fixture('input-drift')
  assert.equal(diagnose(trace).summary.differingStates, 0)
  trace.records[0].score = 1
  trace.records[1].score = 1
  const out = diagnose(trace)
  assert.deepEqual(neededCards(out), ['input-drift', 'state-divergence'])
  assert.equal(out.findings.length, 2)
  assert.equal(out.summary.differingStates, 2)
})

test('a phantom identified by physical source remains a phantom after two plays', () => {
  const trace = fixture('phantom-effect')
  trace.records.push({ op: 'play', from: 3, seq: 7 })
  const out = diagnose(trace)
  assert.equal(out.first, 'phantom-effect')
  assert.equal(out.findings.length, 1)
  assert.equal(out.findings[0].sink.length, 2)
})

test('mismatched inputs do not create a second sink defect on their own', () => {
  const trace = fixture('clean')
  trace.reference[2] = 0
  assert.deepEqual(neededCards(diagnose(trace)), ['input-drift'])
})

test('incomplete data takes priority over apparent defects', () => {
  const trace = fixture('prediction-open')
  trace.records[0].score = 1
  trace.records.pop()
  assert.equal(diagnose(trace).first, 'prediction-open')
  trace.records[1].seq = 3
  assert.equal(diagnose(trace).first, 'trace-gap')
})

test('bad headers and malformed records fail closed, including inside abandoned attempts', () => {
  const base = fixture('double-effect')
  const edit = (n, patch) => {
    const next = structuredClone(base)
    next.records[n] = { ...next.records[n], ...patch }
    return next
  }
  const shots = [
    undefined, null, 2, [], 'text', {}, { ...base, format: 'other' },
    { ...base, horizon: 0 }, { ...base, horizon: 2 }, { ...base, horizon: 20001 },
    { ...base, reference: [0, -2, 1] }, { ...base, reference: [0, , 0] },
    { ...base, records: null }, { ...base, records: [] },
    { ...base, records: [null] }, { ...base, records: new Array(100001) },
    edit(0, { seq: '1' }), edit(1, { seq: 1 }), edit(2, { tick: 1 }),
    edit(0, { input: -0.5 }), edit(1, { goal: 0 }), edit(1, { score: -1 }),
    edit(1, { position: 3 }), edit(2, { confirmed: 'true' }), edit(3, { from: 4 }),
    edit(3, { from: 2 }), edit(3, { from: 7 }), edit(4, { to: -1 }),
    edit(4, { to: 3 }), edit(4, { to: 1.5 }), edit(7, { from: 5 }),
    edit(7, { op: 'end' }), edit(7, { from: 4 }), edit(7, { from: null })
  ]
  for (const trace of shots) assert.equal(diagnose(trace).first, 'trace-gap')
})

test('full horizon and 100,000 events remain linear in input plus output size', () => {
  const reference = Array(20000).fill(0)
  const records = []
  const step = tick => records.push({
    seq: records.length + 1, tick, op: 'step', input: 0, position: 0, score: 0, goal: false, confirmed: true
  })
  for (let i = 0; i < 40000; ++i) {
    step(1)
    records.push({ seq: records.length + 1, op: 'restore', to: 0 })
  }
  for (let tick = 1; tick <= 20000; ++tick) step(tick)
  const result = diagnose({ format: 'lane-v1', reference, horizon: 20000, records })
  assert.equal(result.first, 'repaired')
  assert.equal(result.summary.discarded, 40000)
})

test('transition table covers left clamp, no-op and score reset', () => {
  const table = [[0, 0, 1], [0, 1, 2], [1, 2, 3]]
  for (let position = 0; position <= 2; ++position) {
    for (let input = -1; input <= 1; ++input) {
      const n = table[position][input + 1]
      assert.deepEqual(advance({ position, score: 4 }, input),
        { position: n % 3, score: n === 3 ? 5 : 4, goal: n === 3 })
    }
  }
})
