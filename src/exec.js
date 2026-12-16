import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const HF_BIN = path.join(STUDIO_ROOT, 'node_modules', '.bin', 'hyperframes')

// Run a command, stream its output lines to log, resolve { code, out }. Rejects on a non-zero exit.
export function run(cmd, args, { cwd, env, log = () => {}, input, signal, quiet = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, signal })
    let out = ''
    let tail = ''
    const onData = chunk => {
      const text = chunk.toString()
      out += text
      tail = (tail + text).slice(-4000)
      if (!quiet) for (const line of text.split(/\r?\n|\r/)) if (line.trim()) log(line)
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    if (input !== undefined) child.stdin.end(input)
    child.on('error', reject)
    child.on('close', code => {
      if (code === 0) resolve({ code, out })
      else reject(Object.assign(new Error(`${path.basename(cmd)} exited with ${code}\n${tail}`), { code, out }))
    })
  })
}

// Same as run, but returns the child so the caller can stop it (used for screen recording).
export function start(cmd, args, { cwd, log = () => {} } = {}) {
  const child = spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
  let tail = ''
  const onData = chunk => { tail = (tail + chunk.toString()).slice(-4000) }
  child.stdout.on('data', onData)
  child.stderr.on('data', onData)
  child.done = new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', code => (code === 0 || code === 255 ? resolve(code) : reject(new Error(`${path.basename(cmd)} exited with ${code}\n${tail}`))))
  })
  return child
}

export async function probeDuration(file) {
  const { out } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { quiet: true })
  return Number(out.trim())
}

export const hyperframes = (args, opts) => run(HF_BIN, args, opts)
