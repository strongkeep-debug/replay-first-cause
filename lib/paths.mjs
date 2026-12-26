import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = dirname(dirname(fileURLToPath(import.meta.url)))
export const pack = join(root, 'pack')
export const read = path => JSON.parse(readFileSync(path, 'utf8'))
export const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
export const hash = data => createHash('sha256').update(data).digest('hex')
export const bin = tool => join(root, 'node_modules', '@knolo', tool, 'bin',
  tool === 'cli' ? 'knolo.mjs' : 'knolo-' + tool + '.mjs')

// Never pass a caller's tool configuration, private roots or tokens to a child.
export function childOptions(dir) {
  const env = { HOME: dir, USERPROFILE: dir, GROK_HOME: dir, TMP: dir, TEMP: dir, TMPDIR: dir }
  for (const name of ['SystemRoot', 'WINDIR', 'PATH', 'LANG']) {
    if (process.env[name]) env[name] = process.env[name]
  }
  return { cwd: dir, env, windowsHide: true }
}

export function run(dir, tool, ...args) {
  return execFileSync(process.execPath, [bin(tool), ...args], {
    ...childOptions(dir), encoding: 'utf8', timeout: 30_000, stdio: 'pipe'
  })
}

export async function withScratch(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'replay-pack-'))
  try {
    return await fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
