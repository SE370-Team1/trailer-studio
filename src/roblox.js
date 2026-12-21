import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { STUDIO_ROOT } from './exec.js'

// The studio talks to Roblox Studio through the same MCP servers Claude Code uses.
// A second server process finds the first one's bridge port taken and forwards to it, so both can run.
async function serverConfig(name) {
  for (const file of [path.join(STUDIO_ROOT, 'studio.config.json'), path.join(homedir(), '.claude.json')]) {
    try {
      const cfg = JSON.parse(await readFile(file, 'utf8'))
      const entry = cfg.mcpServers?.[name] ?? cfg.mcp?.[name]
      if (entry?.command) return entry
    } catch {}
  }
  throw new Error(`MCP server "${name}" is not configured. Add it to studio.config.json as { "mcpServers": { "${name}": { "command": ..., "args": [...] } } }.`)
}

const clients = new Map()

async function client(name) {
  if (clients.has(name)) return clients.get(name)
  const promise = (async () => {
    const cfg = await serverConfig(name)
    const transport = new StdioClientTransport({ command: cfg.command, args: cfg.args ?? [], env: { ...process.env, ...cfg.env }, stderr: 'ignore' })
    const c = new Client({ name: 'trailer-studio', version: '0.1.0' })
    await c.connect(transport)
    c.onclose = () => clients.delete(name)
    return c
  })()
  clients.set(name, promise)
  promise.catch(() => clients.delete(name))
  return promise
}

export async function callTool(server, tool, args = {}, timeout = 120_000) {
  const c = await client(server)
  const res = await c.callTool({ name: tool, arguments: args }, undefined, { timeout })
  const text = (res.content ?? []).filter(x => x.type === 'text').map(x => x.text).join('\n')
  if (res.isError) throw new Error(`${tool}: ${text || 'failed'}`)
  return { text, content: res.content ?? [], json: tryJSON(text) }
}

const tryJSON = t => { try { return JSON.parse(t) } catch { return null } }

export const eclipse = (tool, args, timeout) => callTool('eclipse-animator', tool, args, timeout)

export async function status() {
  const out = { connected: false, sessions: [], scenes: [], rigs: [], error: null }
  try {
    const s = await eclipse('list_studio_sessions', {}, 15_000)
    out.sessions = s.json ?? s.text
    const scenes = await eclipse('list_scenes', {}, 15_000)
    out.connected = true
    out.scenes = scenes.json ?? scenes.text
    const rigs = await eclipse('list_rigs', {}, 15_000)
    out.rigs = rigs.json ?? rigs.text
  } catch (error) {
    out.error = error.message
  }
  return out
}

// Run Luau in Studio's edit DataModel through the robloxstudio MCP; throws when the script errors.
export async function luau(code, timeout = 30_000) {
  const res = await callTool('robloxstudio', 'execute_luau', { code }, timeout)
  if (res.json && res.json.success === false) throw new Error(`execute_luau: ${res.json.error ?? res.json.message ?? res.text.slice(0, 300)}`)
  return res.json?.returnValue ?? res.text
}

// One viewport frame as a Buffer, from the robloxstudio MCP.
// full: the viewport at its own size; the MCP halves it by default.
// A full-size PNG of a detailed frame can pass the MCP's inline image limit; then the frame comes back as JPEG (quality 95).
// Once a full-size PNG has hit the limit, later frames go straight to JPEG (one call per frame instead of two).
let fullAsJpeg = false
const JPEG = { format: 'jpeg', quality: 95, full_size: true }
export async function screenshot({ full = false } = {}) {
  let res
  try {
    res = await callTool('robloxstudio', 'capture_screenshot', full && fullAsJpeg ? JPEG : { format: 'png', ...(full ? { full_size: true } : {}) }, 30_000)
  } catch (err) {
    if (!full || !/inline image limit/.test(String(err?.message ?? err))) throw err
    fullAsJpeg = true
    res = await callTool('robloxstudio', 'capture_screenshot', JPEG, 30_000)
  }
  if (full && /inline image limit/.test(res.text ?? '')) { fullAsJpeg = true; res = await callTool('robloxstudio', 'capture_screenshot', JPEG, 30_000) }
  const image = res.content.find(x => x.type === 'image')
  if (image) return Buffer.from(image.data, 'base64')
  const file = res.json?.path ?? res.json?.file ?? res.text.match(/(\/[^\s"']+\.(?:png|jpe?g))/i)?.[1]
  if (file) return readFile(file)
  throw new Error(`capture_screenshot returned no image: ${res.text.slice(0, 200)}`)
}

export async function closeAll() {
  for (const p of clients.values()) (await p.catch(() => null))?.close().catch(() => {})
  clients.clear()
}
