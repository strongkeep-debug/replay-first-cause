import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './lib/paths.mjs'
import { withMount } from './lib/mount.mjs'
import { lookup, proof, verifyMount } from './lib/lookup.mjs'
import { diagnose, neededCards } from './lib/replay.mjs'

function load(path) {
  const fd = openSync(path, 'r')
  try {
    const size = fstatSync(fd)
    if (!size.isFile() || size.size > 8 * 1024 * 1024) throw new Error('Expected a file up to 8 MiB')
    const data = Buffer.alloc(size.size)
    let start = 0
    while (start < data.length) {
      const count = readSync(fd, data, start, data.length - start, start)
      if (count === 0) throw new Error('Truncated input')
      start += count
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
  } finally {
    closeSync(fd)
  }
}

const args = process.argv.slice(2)
let trace
try {
  if (args.length > 1) throw new Error()
  trace = load(args[0] ?? join(root, 'fixtures', 'double-effect.json'))
} catch {
  console.error('Pass one UTF-8 lane trace as a JSON file, at most 8 MiB.')
  process.exitCode = 2
}
if (!process.exitCode) {
  try {
    const report = diagnose(trace)
    const advice = await withMount(async ctx => {
      await verifyMount(ctx)
      const out = []
      for (const rule of neededCards(report)) {
        const card = await lookup(ctx, rule)
        const { verify, cite } = proof(ctx, card)
        const { search, ...help } = card
        out.push({ ...help, verify, cite })
      }
      return out
    })
    console.log(JSON.stringify({ ...report, advice }, null, 2))
    if (report.status === 'incomplete') process.exitCode = 2
  } catch {
    console.error('No advice issued. Check the installation, image, policy, pin and receipt with npm run check.')
    process.exitCode = 1
  }
}
