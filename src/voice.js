import { createHash } from 'node:crypto'
import { readFile, writeFile, rm, access } from 'node:fs/promises'
import path from 'node:path'
import { run, hyperframes, probeDuration, STUDIO_ROOT } from './exec.js'
import { paths, ensure } from './paths.js'
import { spokenText } from './spec.js'

const VENV_PYTHON = path.join(STUDIO_ROOT, '.venv', 'bin', 'python')
const exists = f => access(f).then(() => true, () => false)

// One adapter per engine: (text, cfg, outFile, log) -> writes a WAV of any rate.
export const ENGINES = {
  // Kokoro-82M through HyperFrames (Apache-2.0 weights; fine for commercial videos). English, Spanish, French, Hindi, Italian, Portuguese, Japanese, Chinese.
  async kokoro(text, cfg, out, log) {
    await hyperframes(['tts', '--text-file', await textFile(text, out), '-v', cfg.voice ?? 'am_adam', '-s', String(cfg.speed ?? 1), '-o', out, '--json'], {
      env: { HYPERFRAMES_PYTHON: process.env.HYPERFRAMES_PYTHON ?? VENV_PYTHON },
      log,
    })
  },
  // Any OpenAI-compatible speech endpoint: Mimvox (http://127.0.0.1:8765/v1, your cloned voice, non-commercial licence), or another server.
  async openai(text, cfg, out) {
    const base = (cfg.base_url ?? 'http://127.0.0.1:8765/v1').replace(/\/$/, '')
    // The token comes only from this machine's environment, never from a project file.
    const token = process.env.MIMVOX_API_TOKEN
    const res = await fetch(`${base}/audio/speech`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ model: cfg.model ?? 'mimvox', voice: cfg.voice, input: text, response_format: 'wav', ...(cfg.speed && cfg.speed !== 1 ? { speed: cfg.speed } : {}) }),
    }).catch(error => {
      throw new Error(`Cannot reach the voice server at ${base} (${error.cause?.code ?? error.message}). In Mimvox: Settings > API > Turn on API.`)
    })
    if (!res.ok) throw new Error(`Voice server answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
    await writeFile(out, Buffer.from(await res.arrayBuffer()))
  },
  // macOS say: instant draft voice while writing the script.
  async say(text, cfg, out) {
    const aiff = out.replace(/\.wav$/, '.aiff')
    await run('say', [...(cfg.voice ? ['-v', cfg.voice] : []), '-o', aiff, spokenText(text)], { quiet: true })
    await run('ffmpeg', ['-y', '-v', 'error', '-i', aiff, out], { quiet: true })
    await rm(aiff, { force: true })
  },
}
ENGINES.mimvox = (text, cfg, out, log) => ENGINES.openai(text, cfg, out, log)

async function textFile(text, out) {
  const file = out.replace(/\.wav$/, '.txt')
  await writeFile(file, text)
  return file
}

export const voiceKey = (text, cfg) => createHash('sha1').update(JSON.stringify([text, cfg.engine, cfg.voice, cfg.speed, cfg.model, cfg.base_url, cfg.language])).digest('hex').slice(0, 16)

// Make one line: engine -> 48 kHz stereo WAV at -16 LUFS -> word timings. Cached by text and voice settings.
export async function speak(text, cfg, dir, log = () => {}) {
  const key = voiceKey(text, cfg)
  const file = path.join(dir, `${key}.wav`)
  const meta = path.join(dir, `${key}.json`)
  if (await exists(file) && await exists(meta)) return JSON.parse(await readFile(meta, 'utf8'))
  const engine = ENGINES[cfg.engine]
  if (!engine) throw new Error(`voice.engine "${cfg.engine}" is unknown; use one of: ${Object.keys(ENGINES).join(', ')}`)
  await ensure(dir)
  const raw = path.join(dir, `${key}.raw.wav`)
  // Speech marks like [whisper] only mean something to Mimvox; the others would read them out.
  await engine(cfg.engine === 'openai' || cfg.engine === 'mimvox' ? text : spokenText(text), cfg, raw, log)
  await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-ac', '2', '-ar', '48000', file], { quiet: true })
  await rm(raw, { force: true })
  await rm(raw.replace(/\.raw\.wav$/, '.raw.txt'), { force: true })
  const duration = await probeDuration(file)
  const words = await transcribe(file, text, duration, cfg, dir, log)
  const result = { key, file, duration, words, text }
  await writeFile(meta, JSON.stringify(result, null, 2))
  return result
}

// Word timings from HyperFrames transcribe (local Whisper); if that fails, spread the script's words over the line.
async function transcribe(file, text, duration, cfg, dir, log) {
  try {
    const words = await whisperWords(file, { lang: cfg.language ?? 'en', dir })
    if (words.length) return words
  } catch (error) {
    log(`transcribe failed, timing captions evenly: ${error.message.split('\n')[0]}`)
  }
  return evenWords(spokenText(text), duration)
}

// Words with start/end seconds from local Whisper (HyperFrames transcribe). Throws when Whisper fails.
export async function whisperWords(file, { lang = 'en', dir } = {}) {
  const args = ['transcribe', file, '--json', '-d', dir, '--optional', ...(lang === 'en' ? [] : ['-m', 'small', '-l', lang])]
  const { out } = await hyperframes(args, { quiet: true })
  const words = []
  for (const line of out.split('\n')) {
    if (!line.startsWith('{')) continue
    try {
      const msg = JSON.parse(line)
      if (msg.type === 'words') words.push(...msg.words)
    } catch {}
  }
  if (!words.length) {
    // Newer CLIs only print the transcript's path.
    const tp = out.match(/"transcriptPath":"([^"]+)"/)?.[1]
    if (tp) {
      const t = JSON.parse(await readFile(tp, 'utf8'))
      words.push(...(Array.isArray(t) ? t : t.words ?? t.segments?.flatMap(s => s.words ?? []) ?? []))
    }
  }
  return words.filter(w => w && typeof w.start === 'number').map(w => ({ text: w.text ?? w.word, start: w.start, end: w.end }))
}

export function evenWords(text, duration) {
  const list = text.split(/\s+/).filter(Boolean)
  const weight = list.map(w => w.length + 2)
  const total = weight.reduce((a, b) => a + b, 0)
  let t = 0
  return list.map((w, i) => {
    const d = (weight[i] / total) * duration
    const word = { text: w, start: +t.toFixed(3), end: +(t + d).toFixed(3) }
    t += d
    return word
  })
}

// Every segment line, with per-line voice overrides. Writes voice/manifest.json: { segmentId: line }.
export async function buildVoices(p, { log = () => {} } = {}) {
  const dir = paths(p).voice
  await ensure(dir)
  const manifest = {}
  for (const s of p.segments) {
    if (!s.vo) continue
    const cfg = { ...p.voice, ...(s.vo.voice ? { voice: s.vo.voice } : {}), ...(s.vo.speed ? { speed: s.vo.speed } : {}) }
    log(`voice: ${s.id} (${cfg.engine}/${cfg.voice ?? 'default'})`)
    manifest[s.id] = await speak(s.vo.text, cfg, dir, log)
  }
  await writeFile(paths(p).voiceManifest, JSON.stringify(manifest, null, 2))
  return manifest
}

export async function readVoices(p) {
  try {
    return JSON.parse(await readFile(paths(p).voiceManifest, 'utf8'))
  } catch {
    return {}
  }
}
