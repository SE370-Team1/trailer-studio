import { readFile } from 'node:fs/promises'
import path from 'node:path'
import YAML from 'yaml'

export const SHOT_SOURCES = ['scene', 'file', 'placeholder', 'black']
// Lighting preset names end up inside Luau source (capture.js), so keep them to plain identifiers.
export const LIGHTING_NAME = /^[\w-]{1,40}$/
export const CAPTURE_MODES = ['realtime', 'frames']
export const TITLE_STYLES = ['impact', 'feature', 'cta', 'card', 'slam', 'chapter', 'logo']
// cut: hard cut; flash: white pop; white / fade: the segment opens out of white / black.
export const TRANSITIONS = ['cut', 'flash', 'white', 'fade']
// A segment can also end by fading up to white or down to black.
export const SEGMENT_OUTS = ['white', 'black']
export const BUNDLED_FONTS = ['Inter', 'Montserrat', 'Outfit', 'Nunito', 'Oswald', 'League Gothic', 'Archivo Black', 'Space Mono', 'IBM Plex Mono', 'JetBrains Mono', 'EB Garamond', 'Playfair Display', 'Source Code Pro', 'Noto Sans JP', 'Roboto', 'Open Sans', 'Lato', 'Poppins']

// "8b" = 8 beats at the music bpm, "2.5s" or 2.5 = seconds.
export function toSeconds(value, bpm, where = 'time') {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const text = String(value ?? '').trim()
  let m = text.match(/^(\d+(?:\.\d+)?)\s*b$/i)
  if (m) {
    if (!bpm) throw new Error(`${where}: "${text}" counts beats but music.bpm is not set`)
    return (Number(m[1]) * 60) / bpm
  }
  m = text.match(/^(\d+(?:\.\d+)?)\s*s?$/i)
  if (m) return Number(m[1])
  throw new Error(`${where}: "${text}" is not a time (use 2.5, "2.5s" or "8b")`)
}

const ID = /^[a-z0-9][a-z0-9_-]*$/i
const round = n => Math.round(n * 1000) / 1000

export async function loadProject(dir) {
  const file = path.join(dir, 'trailer.yaml')
  const text = await readFile(file, 'utf8')
  return parseProject(text, dir)
}

export function parseProject(text, dir = '.') {
  let raw
  try {
    raw = YAML.parse(text) ?? {}
  } catch (error) {
    return { dir, errors: [`trailer.yaml: ${error.message}`], segments: [], duration: 0 }
  }
  return normalize(raw, dir)
}

export function normalize(raw, dir) {
  const errors = []
  const at = (fn, fallback) => {
    try { return fn() } catch (error) { errors.push(error.message); return fallback }
  }
  const p = {
    dir: path.resolve(dir),
    title: raw.title ?? '',
    fps: raw.fps ?? 30,
    width: raw.size?.[0] ?? 1920,
    height: raw.size?.[1] ?? 1080,
    music: raw.music ? { offset: 0, volume: 0.8, duck: true, ...raw.music } : null,
    score: raw.score ? { engine: 'suno', ...raw.score } : null,
    voice: { engine: 'kokoro', speed: 1, ...raw.voice },
    capture: { mode: 'realtime', screen: 'Capture screen 0', crop: null, settle_ms: 60, motion_blur: false, ...raw.capture },
    brand: { color: '#ffd400', font: 'Oswald', display: 'League Gothic', cta: 'PLAY FREE ON ROBLOX', ...raw.brand },
    captions: raw.captions ?? true,
    segments: [],
    errors,
  }
  if (!p.title) errors.push('title is required')
  if (![24, 25, 30, 50, 60].includes(p.fps)) errors.push(`fps ${p.fps} is not one of 24, 25, 30, 50, 60`)
  if (p.music && !p.music.file) errors.push('music.file is required when music is set')
  // Values that reach ffmpeg filter graphs must be plain numbers / colours.
  const num = (v, where, min = -Infinity, max = Infinity) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) errors.push(`${where} must be a number between ${min} and ${max}`)
  }
  if (p.score) {
    for (const k of ['style', 'avoid', 'mood', 'base_url', 'key']) if (p.score[k] !== undefined && typeof p.score[k] !== 'string') errors.push(`score.${k} must be text`)
    if (!['suno', 'acestep'].includes(p.score.engine)) errors.push('score.engine must be suno or acestep')
    if (p.score.bpm !== undefined) num(p.score.bpm, 'score.bpm', 30, 300)
  }
  if (p.music) { num(p.music.volume, 'music.volume', 0, 4); num(p.music.offset, 'music.offset', 0); if (p.music.bpm !== undefined) num(p.music.bpm, 'music.bpm', 30, 300) }
  if (p.capture.crop !== null && !(Array.isArray(p.capture.crop) && p.capture.crop.length === 4 && p.capture.crop.every(n => Number.isInteger(n) && n >= 0))) errors.push('capture.crop must be [x, y, width, height] in whole pixels')
  num(p.capture.settle_ms, 'capture.settle_ms', 0, 5000)
  num(p.width, 'size[0]', 320, 7680); num(p.height, 'size[1]', 240, 4320)
  if (!/^#[0-9a-f]{3,8}$/i.test(p.brand.color)) errors.push('brand.color must be a hex colour like "#ffd400"')
  if (!BUNDLED_FONTS.includes(p.brand.font)) errors.push(`brand.font "${p.brand.font}" is not bundled; pick one of: ${BUNDLED_FONTS.join(', ')}`)
  if (!BUNDLED_FONTS.includes(p.brand.display)) errors.push(`brand.display "${p.brand.display}" is not bundled; pick one of: ${BUNDLED_FONTS.join(', ')}`)
  if (p.brand.sub_scale !== undefined) num(p.brand.sub_scale, 'brand.sub_scale', 0.5, 2)
  if (p.brand.display_scale !== undefined) num(p.brand.display_scale, 'brand.display_scale', 0.2, 2)
  // Goes into a CSS url(), so only a plain relative path to a font inside the project is accepted.
  if (p.brand.display_file !== undefined && !(/^[\w./-]+\.(ttf|otf|woff2)$/i.test(String(p.brand.display_file)) && !/^\/|\.\./.test(String(p.brand.display_file)))) errors.push('brand.display_file must be a .ttf, .otf or .woff2 path inside the project')
  if (!CAPTURE_MODES.includes(p.capture.mode)) errors.push(`capture.mode must be one of ${CAPTURE_MODES.join(', ')}`)
  const bpm = p.music?.bpm
  const ids = new Set()
  const claim = (id, where) => {
    if (!ID.test(String(id))) errors.push(`${where}: id "${id}" may use only letters, digits, _ and -`)
    else if (ids.has(id)) errors.push(`${where}: id "${id}" is used twice`)
    ids.add(id)
  }
  if (!Array.isArray(raw.segments) || raw.segments.length === 0) errors.push('segments: add at least one segment')

  let t = 0
  for (const [si, rs] of (raw.segments ?? []).entries()) {
    const sid = rs.id ?? `segment_${si + 1}`
    const where = `segments[${sid}]`
    claim(sid, where)
    const seg = {
      id: sid,
      chapter: rs.chapter === false ? null : (rs.chapter ?? sid.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())),
      start: round(t),
      shots: [],
      title: null,
      vo: null,
      captions: rs.captions ?? p.captions,
      transition: rs.transition ?? 'cut',
      out: rs.out ?? null,
      sfx: [],
      cue: rs.cue == null ? null : String(rs.cue).slice(0, 200),
    }
    for (const [xi, fx] of (rs.sfx ?? []).entries()) {
      const fwhere = `${where}.sfx[${xi}]`
      if (!fx?.file) { errors.push(`${fwhere}: file is required`); continue }
      if (fx.volume !== undefined && !(typeof fx.volume === 'number' && fx.volume >= 0 && fx.volume <= 4)) errors.push(`${fwhere}: volume must be a number from 0 to 4`)
      seg.sfx.push({ file: fx.file, at: at(() => toSeconds(fx.at ?? 0, bpm, `${fwhere}.at`), 0), volume: fx.volume ?? 1 })
    }
    if (!TRANSITIONS.includes(seg.transition)) errors.push(`${where}.transition must be one of ${TRANSITIONS.join(', ')}`)
    if (seg.out !== null && !SEGMENT_OUTS.includes(seg.out)) errors.push(`${where}.out must be one of ${SEGMENT_OUTS.join(', ')}`)
    if (rs.lighting != null && !LIGHTING_NAME.test(String(rs.lighting))) errors.push(`${where}.lighting must be a preset name (letters, digits, _ or -)`)
    if (!Array.isArray(rs.shots) || rs.shots.length === 0) errors.push(`${where}: add at least one shot`)
    let st = 0
    for (const [hi, rsh] of (rs.shots ?? []).entries()) {
      const hid = rsh.id ?? `${sid}_${hi + 1}`
      const hwhere = `${where}.shots[${hid}]`
      claim(hid, hwhere)
      const source = rsh.source ?? (rsh.scene ? 'scene' : rsh.file ? 'file' : 'placeholder')
      if (!SHOT_SOURCES.includes(source)) errors.push(`${hwhere}: source must be one of ${SHOT_SOURCES.join(', ')}`)
      if (source === 'scene' && !rsh.scene) errors.push(`${hwhere}: source scene needs scene: <Eclipse scene name>`)
      if (source === 'file' && !rsh.file) errors.push(`${hwhere}: source file needs file: <path>`)
      const length = at(() => toSeconds(rsh.length, bpm, `${hwhere}.length`), 0)
      if (!(length > 0)) errors.push(`${hwhere}: length must be above 0`)
      const capture = rsh.capture ?? p.capture.mode
      if (rsh.rate !== undefined && !(typeof rsh.rate === 'number' && rsh.rate >= 0.1 && rsh.rate <= 4)) errors.push(`${hwhere}: rate must be a number from 0.1 to 4`)
      if (rsh.color !== undefined && !/^#[0-9a-f]{6}$/i.test(String(rsh.color))) errors.push(`${hwhere}: color must be like "#203040"`)
      if (!CAPTURE_MODES.includes(capture)) errors.push(`${hwhere}: capture must be one of ${CAPTURE_MODES.join(', ')}`)
      if (rsh.lighting != null && !LIGHTING_NAME.test(String(rsh.lighting))) errors.push(`${hwhere}: lighting must be a preset name (letters, digits, _ or -)`)
      const lighting = rsh.lighting ?? rs.lighting ?? null
      seg.shots.push({
        id: hid,
        source,
        scene: rsh.scene ?? null,
        file: rsh.file ?? null,
        from: at(() => toSeconds(rsh.from ?? 0, bpm, `${hwhere}.from`), 0),
        rate: rsh.rate ?? 1,
        capture,
        lighting: lighting == null ? null : String(lighting),
        label: rsh.label ?? rsh.scene ?? rsh.file ?? hid,
        color: rsh.color ?? null,
        start: round(st),
        length: round(length),
      })
      st += length
    }
    seg.duration = round(st)
    if (rs.title) {
      const title = typeof rs.title === 'string' ? { text: rs.title } : rs.title
      seg.title = {
        text: String(title.text ?? ''),
        kicker: title.kicker ?? null,
        sub: title.sub == null ? null : String(title.sub),
        echo: title.echo === true ? String(title.text ?? '') : typeof title.echo === 'string' ? title.echo : null,
        style: title.style ?? (si === 0 ? 'impact' : 'feature'),
        place: title.place ?? null,
        at: at(() => toSeconds(title.at ?? 0, bpm, `${where}.title.at`), 0),
        length: at(() => toSeconds(title.length ?? Math.min(3, st), bpm, `${where}.title.length`), 0),
      }
      if (!TITLE_STYLES.includes(seg.title.style)) errors.push(`${where}.title.style must be one of ${TITLE_STYLES.join(', ')}`)
      if (![null, 'top', 'bottom'].includes(seg.title.place)) errors.push(`${where}.title.place must be top or bottom`)
      if (seg.title.sub !== null && seg.title.sub.length > 160) errors.push(`${where}.title.sub is longer than 160 characters`)
      if (title.echo !== undefined && typeof title.echo !== 'boolean' && typeof title.echo !== 'string') errors.push(`${where}.title.echo must be true, false or a short text`)
      if (typeof title.echo === 'string' && title.echo.length > 24) errors.push(`${where}.title.echo is longer than 24 characters`)
      if (seg.title.at + seg.title.length > st + 1e-6) errors.push(`${where}.title ends at ${round(seg.title.at + seg.title.length)}s, after the segment ends at ${round(st)}s`)
    }
    if (rs.vo) {
      const vo = typeof rs.vo === 'string' ? { text: rs.vo } : rs.vo
      seg.vo = {
        text: String(vo.text ?? ''),
        at: at(() => toSeconds(vo.at ?? 0, bpm, `${where}.vo.at`), 0),
        voice: vo.voice ?? null,
        speed: vo.speed ?? null,
      }
      if (!seg.vo.text.trim()) errors.push(`${where}.vo.text is empty`)
    }
    p.segments.push(seg)
    t += st
  }
  p.duration = round(t)
  return p
}

// Text a caption shows: speech marks such as [whisper] are for the voice engine only.
export const spokenText = text => text.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim()

export const allShots = p => p.segments.flatMap(s => s.shots.map(shot => ({ ...shot, segment: s.id, abs: round(s.start + shot.start) })))

// Errors that need generated voice lengths: a line must end before its segment does.
export function fitErrors(p, voices) {
  const out = []
  for (const s of p.segments) {
    const v = s.vo && voices[s.id]
    // A manifest entry for older text is stale: the line will be spoken again, so its length says nothing.
    if (!v || (v.text !== undefined && v.text !== s.vo.text)) continue
    const end = s.vo.at + v.duration
    if (end > s.duration + 0.05) out.push(`segments[${s.id}]: the voice line runs ${round(v.duration)}s from ${round(s.vo.at)}s and ends at ${round(end)}s, after the segment ends at ${s.duration}s. Lengthen a shot, start it earlier, or shorten the line.`)
  }
  return out
}

// YouTube chapters: the first must start at 0:00 and each must be at least 10 s long.
export function chapters(p) {
  const list = p.segments.filter(s => s.chapter).map(s => ({ t: s.start, title: s.chapter }))
  if (list.length && list[0].t > 0) list[0] = { ...list[0], t: 0 }
  const warnings = []
  list.forEach((c, i) => {
    const next = list[i + 1]?.t ?? p.duration
    if (next - c.t < 10) warnings.push(`chapter "${c.title}" is ${round(next - c.t)}s; YouTube needs 10s or more`)
  })
  const stamp = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  return { text: list.map(c => `${stamp(c.t)} ${c.title}`).join('\n'), warnings, count: list.length }
}
