import assert from 'node:assert/strict'
import { join } from 'node:path'
import { read, run } from './paths.mjs'

export const queries = Object.freeze({
  "trace-gap": "capture gap",
  "prediction-open": "speculative input survives",
  "input-drift": "confirmed button mismatch",
  "state-divergence": "wrong score",
  "phantom-effect": "phantom goal sound",
  "double-effect": "duplicate sound",
  "missed-effect": "silent confirmed goal",
  "repaired": "prediction diverged",
  "clean": "complete confirmed history"
})

export async function verifyMount({ tool, pin }) {
  const { results } = await tool('knolo_verify', { imageId: pin.id })
  assert.equal(results.length, 1)
  const item = results[0]
  assert(item.valid && item.imageId === pin.id)
  assert.equal(item.byteSha256, pin.sha256)
  assert.equal(item.stateRoot, pin.stateRoot)
}

// Text from a trace never enters MCP, a query receipt, or a command line.
export async function lookup({ tool, pin }, rule) {
  assert(Object.hasOwn(queries, rule), 'No lookup for this rule')
  const query = queries[rule]
  const found = await tool('knolo_search', { query, limit: 1 })
  assert.equal(found.hits.length, 1)
  assert.equal(found.receipts.length, 1)
  const { imageId, objectId, stateRoot, kind } = found.hits[0]
  const search = found.receipts[0]
  assert.equal(kind, 'chunk')
  assert.equal(imageId, pin.id)
  assert.equal(stateRoot, pin.stateRoot)
  assert.equal(search.stateRoot, stateRoot)
  assert.equal(search.imageId, imageId)
  assert.equal(search.match, 'all')
  const chunk = await tool('knolo_get', { imageId, objectId, stateRoot })
  assert.equal(chunk.imageId, imageId)
  assert.equal(chunk.objectId, objectId)
  assert.equal(chunk.stateRoot, stateRoot)
  assert.equal(chunk.kind, kind)
  const field = name => {
    const rows = chunk.content.split('\n').filter(row => row.startsWith(name + ': '))
    assert.equal(rows.length, 1, 'Missing or ambiguous ' + name)
    const value = rows[0].slice(name.length + 2)
    assert(value.length > 0)
    return value
  }
  assert.equal(field('Rule'), rule, 'Wrong card returned')
  const source = field('source')
  assert.equal(source, 'cards/' + rule + '.md')
  return { rule, query, source, objectId, action: field('Action'), check: field('Check'), search }
}

// CLI verification covers the recorded query. Our check separately binds it to
// the diagnostic we expected. A valid receipt for a *different* card must fail.
export function checkBundle(bundle, card, pin) {
  const { receipt } = bundle
  assert.equal(bundle.version, 'knolo-receipt-bundle-v1')
  assert.equal(bundle.principal, pin.principal)
  assert.equal(bundle.pack.byteSha256, pin.sha256)
  assert.equal(bundle.pack.stateRoot, pin.stateRoot)
  assert.equal(bundle.redacted.caller, true)
  assert.equal(receipt.imageId, pin.id)
  assert.equal(receipt.query, queries[card.rule])
  assert.equal(receipt.match, 'all')
  assert.equal(receipt.hitCount, 1)
  assert.equal(receipt.queryResult.planRoot, card.search.planRoot)
  assert.equal(receipt.queryResult.resultRoot, card.search.resultRoot)
  assert.equal(receipt.authorization.decision, 'allow')
  assert.deepEqual(receipt.queryResult.hits, [{ objectId: card.objectId, kind: 'chunk' }])
  assert.deepEqual(receipt.returned.map(r => r.objectId), [card.objectId])
}

export function proof(ctx, card, input) {
  const { dir, config, pin } = ctx
  const file = input ?? join(dir, card.rule + '.json')
  const cli = (...args) => JSON.parse(run(dir, 'cli', 'receipt', ...args))
  if (!input) {
    const result = cli('export', card.search.receiptId, '--config', config,
      '--out', file, '--redact')
    assert(result.ok && result.redactedCaller)
  }
  const verify = cli('verify', file, '--pack', pin.path)
  assert(verify.ok && verify.integrity === 'record-and-replay' && verify.decision === 'allow')
  const bundle = read(file)
  checkBundle(bundle, card, pin)
  assert.equal(verify.receiptId, bundle.receipt.receiptId)
  if (!input) assert.equal(verify.receiptId, card.search.receiptId)
  const cite = cli('cite', file, '--pack', pin.path)
  assert.equal(cite.version, 'knolo-verified-answer-v1')
  assert.deepEqual(cite.pack, bundle.pack)
  return { verify, cite, file }
}
