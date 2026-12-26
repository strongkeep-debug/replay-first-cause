import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, lstatSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, pack, run, hash, withScratch, read, save } from '../lib/paths.mjs'
import { rules } from '../lib/rules.mjs'

const checkOnly = process.argv.includes('--check')

await withScratch(async dir => {
  const docs = join(dir, 'cards')
  const output = join(dir, 'built')
  const dest = join(dir, 'release')
  const config = join(dir, 'build.json')
  mkdirSync(docs)
  const cards = {}
  assert(lstatSync(join(root, 'cards')).isDirectory())
  for (const rule of rules.toSorted()) {
    const file = rule + '.md'
    const path = join(root, 'cards', file)
    assert(lstatSync(path).isFile(), 'only regular files are accepted')
    const text = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
    assert.equal(text.split('\n').filter(line => line.startsWith('#')).length, 1)
    assert(text.includes('\nRule: ' + rule + '\n'))
    assert(text.includes('\nAction: ') && text.includes('\nCheck: '))
    cards[file] = hash(text)
    writeFileSync(join(docs, file), text, { flag: 'wx' })
  }

  save(config, {
    output, grokHome: dir, agentId: 'box', agents: ['box'], autoRebuild: false,
    scopes: {
      files: { roots: [docs] }, skills: { roots: [] },
      memory: { roots: [] }, transcripts: { roots: [] }
    }
  })
  run(dir, 'box', 'build', '--config', config)
  const pins = read(join(output, 'pins.json'))
  assert.deepEqual(Object.keys(pins.scopes), ['files'])
  assert.deepEqual(pins.skipped, [])
  run(dir, 'box', 'export', '--scope', 'files', '--config', config,
    '--out', dest, '--license', 'Apache-2.0')
  const report = read(join(dest, 'export-report.json'))
  assert(report.ok && !report.overrides.length && !report.findings.length)
  const { sha256, stateRoot } = pins.scopes.files
  const image = join(dest, 'files.v5')
  assert.equal(hash(readFileSync(image)), sha256)
  const policy = join(output, 'policy.json')
  const stable = { license: 'Apache-2.0', sha256, stateRoot,
    policySha256: hash(readFileSync(policy)), cards }
  if (checkOnly) {
    assert.deepEqual(read(join(pack, 'pin.json')), stable)
    for (const path of [image, policy]) {
      const name = path === image ? 'files.v5' : 'policy.json'
      assert(readFileSync(path).equals(readFileSync(join(pack, name))), name)
    }
  } else {
    mkdirSync(pack, { recursive: true })
    copyFileSync(image, join(pack, 'files.v5'))
    copyFileSync(policy, join(pack, 'policy.json'))
    save(join(pack, 'pin.json'), stable)
  }
  console.log(checkOnly ? 'Exact rebuild' : 'Published locally', sha256, stateRoot)
})
