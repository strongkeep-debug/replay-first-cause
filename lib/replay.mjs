import { rules } from './rules.mjs'

const maxTicks = 20_000
const maxRecords = 100_000
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const integer = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi
const initial = { position: 0, score: 0, goal: false }
const stateFields = ['position', 'score', 'goal']
const compare = (a, b) => stateFields.filter(key => a[key] !== b[key])

// A single actor in lanes 0..2. Crossing the right edge scores and resets.
export function advance({ position, score }, input) {
  const next = Math.max(0, position + input)
  const goal = next === 3
  return { position: goal ? 0 : next, score: goal ? score + 1 : score, goal }
}

function abstain(rule, reason, seq = null, tick = null) {
  return { status: 'incomplete', first: rule, findings: [{ rule, reason, seq, tick }] }
}

function capture(trace) {
  const gap = (reason, seq) => abstain('trace-gap', reason, seq)
  if (!object(trace) || trace.format !== 'lane-v1' || !integer(trace.horizon, 1, maxTicks) ||
      !Array.isArray(trace.reference) || trace.reference.length !== trace.horizon ||
      !Array.isArray(trace.records) || trace.records.length > maxRecords) {
    return gap('Invalid header, reference length or record count.')
  }
  const expected = [initial]
  for (const input of trace.reference) {
    if (!integer(input, -1, 1)) return gap('Invalid reference input.')
    expected.push(advance(expected.at(-1), input))
  }

  const active = [initial]
  const plays = new Map()
  let restores = 0
  let discarded = 0
  let firstMismatch = null
  for (const [index, rec] of trace.records.entries()) {
    const seq = index + 1
    if (!object(rec) || rec.seq !== seq) return gap('Expected this sequence number.', seq)
    switch (rec.op) {
      case 'step': {
        if (rec.tick !== active.length || rec.tick > trace.horizon ||
            !integer(rec.input, -1, 1) || typeof rec.confirmed !== 'boolean' ||
            !integer(rec.position, 0, 2) || !integer(rec.score, 0, maxRecords) ||
            typeof rec.goal !== 'boolean') {
          return gap('Invalid or noncontiguous step.', seq)
        }
        if (!firstMismatch && (rec.input !== trace.reference[rec.tick - 1] ||
            compare(rec, expected[rec.tick]).length)) {
          firstMismatch = { seq, tick: rec.tick }
        }
        active.push(rec)
        break
      }
      case 'restore': {
        if (!integer(rec.to, 0, active.length - 2)) return gap('Invalid restore target.', seq)
        discarded += active.length - 1 - rec.to
        active.length = rec.to + 1
        restores++
        break
      }
      case 'play': {
        if (!integer(rec.from, 1, seq - 1)) return gap('Invalid playback reference.', seq)
        const step = trace.records[rec.from - 1]
        if (step.op !== 'step' || !step.goal) return gap('Playback has no scoring source.', seq)
        const events = plays.get(step.tick) ?? []
        events.push({ seq, from: rec.from })
        plays.set(step.tick, events)
        break
      }
      default:
        return gap('Unknown record kind.', seq)
    }
  }
  if (active.length !== trace.horizon + 1) return gap('The retained branch ends early.')
  const pending = active.find(rec => rec.confirmed === false)
  if (pending) {
    return abstain('prediction-open', 'Awaiting confirmation on the retained branch.', pending.seq, pending.tick)
  }
  return { active, expected, plays, restores, discarded, firstMismatch }
}

// Compare local transitions separately from the resulting reference drift.
// A changed predecessor can explain subsequent differences without a second defect.
export function diagnose(trace) {
  const result = capture(trace)
  if (result.status === 'incomplete') return result
  const { active, expected, plays, restores, discarded, firstMismatch } = result
  const findings = []
  let differingStates = 0
  let firstStateDrift = null
  for (let tick = 1; tick < active.length; tick++) {
    const step = active[tick]
    const refInput = trace.reference[tick - 1]
    const add = (rule, evidence) => findings.push({ rule, tick, seq: step.seq, ...evidence })
    if (step.input !== refInput) add('input-drift', { reference: refInput, actual: step.input })
    const local = advance(active[tick - 1], step.input)
    const wrong = compare(local, step)
    if (wrong.length) {
      add('state-divergence', {
        changes: wrong.map(field => ({ field, expected: local[field], actual: step[field] }))
      })
    }
    if (compare(step, expected[tick]).length) {
      differingStates++
      firstStateDrift ??= tick
    }

    // The sink is irreversible. Count emissions from *all* branches against
    // the retained scoring signal, even if that signal also has a state error.
    const sink = plays.get(tick) ?? []
    if (!step.goal && sink.length) add('phantom-effect', { sink })
    else if (step.goal && sink.length > 1) add('double-effect', { sink })
    else if (step.goal && !sink.length) add('missed-effect', { sink })
  }
  const first = findings[0]?.rule ?? (restores ? 'repaired' : 'clean')
  return {
    status: findings.length ? 'mismatch' : 'ok', first, findings,
    summary: {
      ticks: trace.horizon, restores, discarded,
      firstMismatch, firstStateDrift, differingStates,
      finalStateMatches: compare(active.at(-1), expected.at(-1)).length === 0
    }
  }
}

export function neededCards(result) {
  const used = new Set([result.first, ...result.findings.map(f => f.rule)])
  if (![...used].every(key => rules.includes(key))) throw new Error('Unknown finding')
  return [...used]
}
