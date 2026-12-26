import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { read, root, pack, save, run, withScratch } from '../lib/paths.mjs'
import { lookup, queries, checkBundle, verifyMount, proof } from '../lib/lookup.mjs'
import { mountConfig, withMount } from '../lib/mount.mjs'
import { rules } from '../lib/rules.mjs'

test('fixed queries cover every diagnostic and include no trace content', () => {
  assert.deepEqual(Object.keys(queries), rules)
  assert.equal(new Set(Object.values(queries)).size, rules.length)
  for (const query of Object.values(queries)) assert.match(query, /^[a-z ]+$/)
})

test('a changed image or policy is rejected before the server starts', async () => {
  await withScratch(dir => {
    for (const name of ['pin.json', 'policy.json', 'files.v5']) {
      copyFileSync(join(pack, name), join(dir, name))
    }
    assert.equal(mountConfig(dir, dir).mounts.length, 1)
    for (const name of ['policy.json', 'files.v5']) {
      const raw = readFileSync(join(dir, name))
      const changed = Buffer.from(raw)
      changed[10] ^= 1
      writeFileSync(join(dir, name), changed)
      assert.throws(() => mountConfig(dir, dir), /differs from pin/)
      writeFileSync(join(dir, name), raw)
    }
  })
})

test('the server and the reader must agree on the state root', async () => {
  await withMount(async ctx => {
    const other = { ...ctx.pin, stateRoot: 'sha256-' + '0'.repeat(64) }
    await assert.rejects(verifyMount({ ...ctx, pin: other }))
    await assert.rejects(lookup({ ...ctx, pin: other }, 'double-effect'))
  })
})

test('refuse a plausible hit if the retrieved body labels a different defect', async () => {
  await withMount(async ctx => {
    const tool = async (name, args) => {
      const result = await ctx.tool(name, args)
      if (name === 'knolo_get') result.content = result.content.replace('Rule: double-effect', 'Rule: clean')
      return result
    }
    await assert.rejects(lookup({ ...ctx, tool }, 'double-effect'), /Wrong card/)
  })
})

test('a valid receipt for the wrong symptom cannot explain this diagnosis', async () => {
  await withMount(async ctx => {
    const saved = join(root, 'proof', 'receipt.json')
    const card = await lookup(ctx, 'double-effect')
    assert.deepEqual(proof(ctx, card, saved).verify, read(join(root, 'proof', 'verify.json')))
    const other = await lookup(ctx, 'missed-effect')
    assert.throws(() => checkBundle(read(saved), other, ctx.pin))
    const swapped = { ...card, objectId: other.objectId }
    assert.throws(() => checkBundle(read(saved), swapped, ctx.pin))
  })
})

test('the pinned CLI rejects a changed receipt result', async () => {
  await withScratch(dir => {
    const altered = read(join(root, 'proof', 'receipt.json'))
    altered.receipt.queryResult.hits[0].objectId = 'sha256-' + '0'.repeat(64)
    const file = join(dir, 'changed.json')
    save(file, altered)
    assert.throws(() => run(dir, 'cli', 'receipt', 'verify', file, '--pack', join(pack, 'files.v5')),
      error => error.status > 0 && /verify|mismatch|integrity|receipt/i.test(error.stderr + error.stdout))
  })
})
