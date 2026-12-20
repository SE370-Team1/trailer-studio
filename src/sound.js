import { spawn } from 'node:child_process'
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_ROOT, hyperframes } from './exec.js'
import { whisperWords } from './voice.js'

// The user's own sound library (SFX, voice lines, vocal efforts, music beds), measured so an agent can pick
// sounds without listening to all of them: length, loudness, attack, where the peak is, brightness, a kind guess,
// Whisper text for spoken files and bpm for music. Files stay where they are; refs/audio holds only the catalog.

export const AUDIO_REFS = path.join(STUDIO_ROOT, 'refs', 'audio')
const EXT = /\.(wav|mp3|ogg|flac|m4a|aiff?|caf)$/i
// Apple's loops and instrument samples: the GarageBand licence lets them be used only inside GarageBand, to make
// your own soundtrack, and bars repackaging them as sound effects. So they are never catalogued; bounce a stem instead.
export const APPLE_CONTENT = /\/(Library\/Audio\/Apple Loops|Library\/Application Support\/(GarageBand|Logic)|GarageBand\.app|Logic Pro[^/]*\.app)(\/|$)/i
const FPS = 50 // envelope frames per second
const r2 = v => Math.round(v * 100) / 100
const db = v => (v > 1e-9 ? 20 * Math.log10(v) : -120)
export const slug = s => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-')

// Folder names map to roles; anything else is guessed from the sound.
const ROLE_OF = [[/^(sfx|fx|foley|hits?|impacts?|whoosh)/i, 'sfx'], [/^(vox|vocals?|efforts?|grunts?|shouts?)$/i, 'vox'], [/^(vo|voice|voices|lines?|dialog|dialogue)$/i, 'vo'], [/^(show|music|bgm|beds?|tracks?|songs?|ost)/i, 'music']]
export const roleOf = folder => ROLE_OF.find(([re]) => re.test(folder))?.[1] ?? null

export function pcm(file, rate = 8000) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'])
    const chunks = []
    let err = ''
    p.stdout.on('data', c => chunks.push(c))
    p.stderr.on('data', c => (err += c))
    p.on('error', reject)
    p.on('close', code => {
      if (code) return reject(new Error(`ffmpeg: ${err.trim().split('\n').pop()}`))
      const buf = Buffer.concat(chunks)
      resolve(new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4)))
    })
  })
}

const STRIP = ' .:-=+*#%@'
export function envelopeStrip(envDb, width = 32) {
  const top = Math.max(...envDb)
  let s = ''
  for (let i = 0; i < width; i++) {
    const a = Math.floor(i * envDb.length / width), b = Math.max(a + 1, Math.floor((i + 1) * envDb.length / width))
    const v = Math.max(...envDb.slice(a, b))
    s += STRIP[Math.max(0, Math.min(9, Math.round((v - top + 45) / 45 * 9)))]
  }
  return s
}

// Measures from mono 8 kHz samples. Brightness is the zero-crossing rate (0 = deep boom, 0.3+ = hiss).
export function measure(samples, rate = 8000) {
  const hop = Math.round(rate / FPS)
  const env = []
  const zc = []
  let peak = 0, sum = 0
  for (let i = 0; i < samples.length; i += hop) {
    let e = 0, z = 0
    const end = Math.min(samples.length, i + hop)
    for (let j = i; j < end; j++) {
      const s = samples[j]
      e += s * s
      if (j > i && (s >= 0) !== (samples[j - 1] >= 0)) z++
      peak = Math.max(peak, Math.abs(s))
    }
    sum += e
    env.push(Math.sqrt(e / Math.max(1, end - i)))
    zc.push(z / Math.max(1, end - i))
  }
  const envDb = env.map(db)
  const duration = samples.length / rate
  const top = Math.max(...envDb)
  const peakFrame = envDb.indexOf(top)
  const startFrame = Math.max(0, envDb.findIndex(v => v > top - 40))
  let endFrame = envDb.length - 1
  while (endFrame > peakFrame && envDb[endFrame] < top - 30) endFrame--
  const loud = envDb.map((v, i) => [v, i]).filter(([v]) => v > top - 30)
  const brightness = loud.length ? loud.reduce((a, [, i]) => a + zc[i], 0) / loud.length : 0
  const mean = loud.reduce((a, [v]) => a + v, 0) / Math.max(1, loud.length)
  const spread = Math.sqrt(loud.reduce((a, [v]) => a + (v - mean) ** 2, 0) / Math.max(1, loud.length))
  return {
    duration: r2(duration),
    peakDb: r2(db(peak)),
    rmsDb: r2(db(Math.sqrt(sum / Math.max(1, samples.length)))),
    start: r2(startFrame / FPS),
    attack: r2((peakFrame - startFrame) / FPS),
    peakAt: r2(peakFrame / FPS),
    tail: r2((endFrame - peakFrame) / FPS),
    brightness: r2(brightness),
    steadiness: r2(spread),
    strip: envelopeStrip(envDb),
  }
}

// A first guess at what a sound effect is, from its shape. Confirm by ear before a final mix.
export function kindOf(m) {
  const pos = m.duration ? m.peakAt / m.duration : 0
  if (m.duration >= 6 && m.steadiness < 6) return 'ambience'
  if (m.attack <= 0.06 && m.duration <= 3) return m.brightness < 0.06 ? 'boom' : 'hit'
  if (pos >= 0.6 && m.attack >= 0.5) return 'riser'
  if (m.attack > 0.06 && m.attack < 0.8 && pos > 0.15 && pos < 0.75 && m.brightness >= 0.12) return 'whoosh'
  if (m.duration >= 1 && m.brightness < 0.12) return 'sting'
  return 'misc'
}

async function walk(dir, base = dir) {
  const out = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const f = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...await walk(f, base))
    else if (EXT.test(e.name)) out.push(path.relative(base, f))
  }
  return out.sort()
}

async function pool(items, n, fn) {
  const out = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i) }
  }))
  return out
}

export async function readLibrary() {
  try { return JSON.parse(await readFile(path.join(AUDIO_REFS, 'catalog.json'), 'utf8')) } catch { return { libraries: {}, sounds: [] } }
}

// Scan a folder of sounds into the catalog. Whisper runs on spoken files (vo, vox) unless transcribe is false.
export async function importLibrary(dir, { name, transcribe = true, lang = 'en', log = () => {} } = {}) {
  dir = path.resolve(dir)
  if (!(await stat(dir)).isDirectory()) throw new Error(`not a folder: ${dir}`)
  if (APPLE_CONTENT.test(dir + '/')) throw new Error(`${dir} is GarageBand/Apple Loops content: Apple's licence allows it only inside GarageBand, to make your own soundtrack. Build the layer there and bring the bounce in as a stem (trailer garageband)`)
  const lib = slug(name ?? path.basename(dir)) || 'sounds'
  const files = await walk(dir)
  if (!files.length) throw new Error(`no audio files in ${dir}`)
  const old = await readLibrary()
  const before = new Map(old.sounds.filter(s => s.library === lib).map(s => [s.file, s]))
  await mkdir(path.join(AUDIO_REFS, '.whisper'), { recursive: true })
  // A folder of sounds made here says what each one is; anything else is guessed from its shape.
  const known = {}
  for (const sub of new Set(files.map(f => path.dirname(f)))) {
    const side = await readFile(path.join(dir, sub, 'sounds.json'), 'utf8').then(JSON.parse, () => null)
    for (const [f, s] of Object.entries(side?.sounds ?? {})) known[path.join(sub, f)] = s
  }
  let done = 0
  const sounds = await pool(files, 6, async rel => {
    const file = path.join(dir, rel)
    const st = await stat(file)
    const prev = before.get(file)
    const folder = rel.includes(path.sep) ? rel.split(path.sep)[0] : ''
    if (prev && prev.size === st.size && prev.mtime === st.mtimeMs) {
      done++
      const role = roleOf(folder) ?? prev.role
      return { ...prev, id: `${lib}/${slug(rel.replace(EXT, '').split(path.sep).join(' '))}`, role, kind: role === 'sfx' ? known[rel]?.kind ?? kindOf(prev) : undefined, ...(known[rel]?.text ? { about: known[rel].text } : {}) }
    }
    const m = measure(await pcm(file))
    const role = roleOf(folder) ?? (m.duration >= 15 ? 'music' : 'sfx')
    const s = { id: `${lib}/${slug(rel.replace(EXT, '').split(path.sep).join(' '))}`, library: lib, folder, role, file, size: st.size, mtime: st.mtimeMs, ...m }
    if (role === 'sfx') s.kind = known[rel]?.kind ?? kindOf(m)
    if (known[rel]?.text) s.about = known[rel].text
    if (transcribe && (role === 'vo' || role === 'vox')) {
      try {
        const words = await whisperWords(file, { lang, dir: path.join(AUDIO_REFS, '.whisper') })
        s.text = words.map(w => w.text).join(' ').replace(/\s+([,.!?])/g, '$1').trim()
      } catch (error) { s.text = null; log(`! whisper: ${rel}: ${error.message.split('\n')[0]}`) }
    }
    if (role === 'music') {
      try {
        const { out } = await hyperframes(['beats', file, '--json'], { quiet: true })
        const b = JSON.parse(out.slice(out.indexOf('{')))
        if (b.bpm > 0) { s.bpm = Math.round(b.bpm * 10) / 10; s.firstBeat = b.beatTimes?.[0] ?? null }
      } catch {}
    }
    if (++done % 20 === 0) log(`audio: ${done}/${files.length}`)
    return s
  })
  const cat = {
    version: 1,
    libraries: { ...old.libraries, [lib]: { dir, imported: new Date().toISOString(), count: sounds.length } },
    sounds: [...old.sounds.filter(s => s.library !== lib), ...sounds],
  }
  await mkdir(AUDIO_REFS, { recursive: true })
  await writeFile(path.join(AUDIO_REFS, 'catalog.json'), JSON.stringify(cat))
  await writeFile(path.join(AUDIO_REFS, 'CATALOG.md'), libraryMarkdown(cat))
  const by = {}
  for (const s of sounds) by[s.role] = (by[s.role] ?? 0) + 1
  log(`audio: ${lib}: ${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(', ')}`)
  return { library: lib, count: sounds.length, roles: by }
}

export function findSounds(cat, { q = '', role, kind, library, min, max, limit = 50 } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return cat.sounds.filter(s =>
    (!role || s.role === role) && (!kind || s.kind === kind) && (!library || s.library === library) &&
    (min == null || s.duration >= min) && (max == null || s.duration <= max) &&
    words.every(w => [s.id, s.kind, s.role, s.text ?? '', s.about ?? ''].join(' ').toLowerCase().includes(w)),
  ).slice(0, limit)
}

// Copy a sound into a project's assets and return the path to put in trailer.yaml.
export async function useSound(cat, id, projectDir) {
  const s = cat.sounds.find(x => x.id === id)
  if (!s) throw new Error(`no sound "${id}" (trailer audio find)`)
  const sub = s.role === 'music' ? 'music' : s.role === 'sfx' ? 'sfx' : 'vo'
  const name = `${id.split('/').slice(1).join('-')}${path.extname(s.file).toLowerCase()}`
  const rel = path.join('assets', sub, name)
  await mkdir(path.join(projectDir, 'assets', sub), { recursive: true })
  await copyFile(s.file, path.join(projectDir, rel))
  return { sound: s, rel }
}

function libraryMarkdown(cat) {
  const L = ['# Sound library', '', 'Generated by `trailer audio import`. Strip = loudness over the file (@ = peak). kind is a guess from the shape; listen before the final mix.', '']
  for (const role of ['sfx', 'vo', 'vox', 'music']) {
    const list = cat.sounds.filter(s => s.role === role)
    if (!list.length) continue
    L.push(`## ${role} (${list.length})`, '', '| id | length | kind/text | peak at | bright | strip |', '|---|---|---|---|---|---|')
    for (const s of list) L.push(`| ${s.id} | ${s.duration}s | ${(s.kind ?? (s.text != null ? '"' + s.text.replace(/\|/g, '/').slice(0, 80) + '"' : '')) + (s.bpm ? ` ${s.bpm} bpm` : '')} | ${s.peakAt}s | ${s.brightness} | \`${s.strip}\` |`)
    L.push('')
  }
  return L.join('\n')
}
