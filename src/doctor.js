import { access } from 'node:fs/promises'
import path from 'node:path'
import { run, HF_BIN, STUDIO_ROOT } from './exec.js'
import * as roblox from './roblox.js'
import { loadProject } from './spec.js'
import * as orchestra from './orchestra.js'

const ok = (name, detail) => ({ name, ok: true, detail })
const bad = (name, detail) => ({ name, ok: false, detail })

export async function doctor(dir) {
  const checks = []
  const tryRun = async (name, cmd, args, pick = o => o.split('\n')[0]) => {
    try { checks.push(ok(name, pick((await run(cmd, args, { quiet: true })).out))) } catch (e) { checks.push(bad(name, e.message.split('\n')[0])) }
  }
  checks.push(Number(process.versions.node.split('.')[0]) >= 22 ? ok('node', process.version) : bad('node', `${process.version}; HyperFrames needs 22.19+`))
  await tryRun('ffmpeg', 'ffmpeg', ['-version'])
  await tryRun('hyperframes', HF_BIN, ['--version'])
  const py = path.join(STUDIO_ROOT, '.venv', 'bin', 'python')
  try {
    await access(py)
    await run(py, ['-c', 'import kokoro_onnx, soundfile'], { quiet: true })
    checks.push(ok('kokoro voice', 'kokoro-onnx installed in .venv'))
  } catch {
    checks.push(bad('kokoro voice', 'run: npm run setup'))
  }
  const kit = Object.keys(await orchestra.kitSounds()).length
  checks.push((await orchestra.installed()) && kit ? ok('orchestra', `recorded instruments ready, ${kit} trailer sounds`) : bad('orchestra', 'run: node bin/trailer.js sfx setup (about 1.4 GB to download)'))
  let p = null
  try { p = await loadProject(dir) } catch {}
  const voice = p?.voice
  if (voice && (voice.engine === 'openai' || voice.engine === 'mimvox')) {
    const base = (voice.base_url ?? 'http://127.0.0.1:8765/v1').replace(/\/v1\/?$/, '')
    try {
      const res = await fetch(`${base}/openapi.json`, { signal: AbortSignal.timeout(3000) })
      checks.push(res.ok ? ok('mimvox', `API answers at ${base}`) : bad('mimvox', `${base} answered ${res.status}`))
    } catch {
      checks.push(bad('mimvox', `no answer at ${base}: open Mimvox, Settings > API > Turn on API`))
    }
  }
  const s = await roblox.status()
  checks.push(s.connected ? ok('roblox studio', `connected; scenes: ${JSON.stringify(s.scenes).slice(0, 120)}`) : bad('roblox studio', s.error ?? 'not connected'))
  await roblox.closeAll()
  return checks
}
