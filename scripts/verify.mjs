import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { withMount } from '../lib/mount.mjs'
import { diagnose } from '../lib/replay.mjs'
import { lookup, proof, verifyMount } from '../lib/lookup.mjs'
import { hash, pack, read, root, save } from '../lib/paths.mjs'
import { rules } from '../lib/rules.mjs'

const record = process.argv.includes('--record')
const dir = join(root, 'proof')
const receipt = join(dir, 'receipt.json')
const example = 'double-effect'
const pin = read(join(pack, 'pin.json'))

await withMount(async ctx => {
  await verifyMount(ctx)
  console.log('Verified image', pin.sha256, pin.stateRoot)
  for (const rule of rules) {
    const trace = read(join(root, 'fixtures', rule + '.json'))
    const report = diagnose(trace)
    assert.equal(report.first, rule)
    const card = await lookup(ctx, report.first)
    assert.equal(card.source, 'cards/' + rule + '.md')
    const body = readFileSync(join(root, card.source), 'utf8').replaceAll('\r\n', '\n')
    assert.equal(hash(body), pin.cards[rule + '.md'])
    assert(body.includes('\nAction: ' + card.action + '\nCheck: ' + card.check + '\n'))
    const result = proof(ctx, card)
    console.log(rule, '=>', card.source, result.verify.integrity)
    if (rule !== example) continue
    if (record) {
      mkdirSync(dir, { recursive: true })
      copyFileSync(result.file, receipt)
      save(join(dir, 'verify.json'), result.verify)
      save(join(dir, 'cite.json'), result.cite)
    }
    const stored = proof(ctx, card, receipt)
    for (const name of ['verify', 'cite']) {
      assert.deepEqual(read(join(dir, name + '.json')), stored[name])
    }
    console.log('Portable example', stored.verify.receiptId, stored.cite.bundleSha256)
  }
  console.log('All nine traces reached their own cards through the pinned MCP mount.')
})
