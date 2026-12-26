import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { bin, childOptions, hash, pack, read, save, withScratch } from './paths.mjs'

export function mountConfig(dir, source = pack) {
  const pin = read(join(source, 'pin.json'))
  const policyPath = join(source, 'policy.json')
  const path = join(source, 'files.v5')
  assert.equal(hash(readFileSync(path)), pin.sha256, 'image differs from pin')
  assert.equal(hash(readFileSync(policyPath)), pin.policySha256, 'policy differs from pin')
  return {
    agentId: 'box', auditDir: join(dir, 'audit'), grokHome: dir,
    mounts: [{
      id: 'files', path, policyPath, sha256: pin.sha256, stateRoot: pin.stateRoot,
      agents: ['box'], principal: 'box:reader'
    }]
  }
}

// One request in flight. No shell interpolation, network listener or global setup.
export async function withMount(fn, source = pack) {
  return withScratch(async dir => {
    const config = join(dir, 'mount.json')
    const settings = mountConfig(dir, source)
    save(config, settings)
    const proc = spawn(process.execPath, [bin('mcp'), '--config', config], {
      ...childOptions(dir), stdio: ['pipe', 'pipe', 'pipe']
    })
    const done = once(proc, 'close')
    let diagnostic = ''
    proc.stderr.setEncoding('utf8').on('data', data => { diagnostic = (diagnostic + data).slice(-2048) })
    const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity })
    const lines = rl[Symbol.asyncIterator]()
    let id = 0
    const write = msg => proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
    async function request(method, params) {
      const current = ++id
      const timeout = setTimeout(() => proc.kill(), 20_000)
      try {
        write({ id: current, method, params })
        while (true) {
          const next = await lines.next()
          if (next.done) throw new Error('MCP closed prematurely. ' + diagnostic)
          const data = JSON.parse(next.value)
          if (data.id === undefined) continue
          assert.equal(data.id, current)
          if (data.error) throw new Error(data.error.message)
          return data.result
        }
      } finally {
        clearTimeout(timeout)
      }
    }
    async function tool(name, args) {
      const reply = await request('tools/call', { name, arguments: args })
      if (reply.isError) throw new Error(reply.content[0].text)
      return reply.structuredContent || JSON.parse(reply.content[0].text)
    }
    try {
      const server = await request('initialize', {
        protocolVersion: '2025-11-25', capabilities: {},
        clientInfo: { name: 'replay-first-cause', version: '1.0.0' }
      })
      assert(server.capabilities.tools)
      write({ method: 'notifications/initialized' })
      return await fn({ tool, dir, config, pin: settings.mounts[0] })
    } finally {
      proc.stdin.end()
      const stop = setTimeout(() => proc.kill(), 1500)
      await done.finally(() => clearTimeout(stop))
      rl.close()
    }
  })
}
