import { readFile } from 'node:fs/promises'
import path from 'node:path'
import YAML from 'yaml'
import { BUNDLED_FONTS, FONT_NAMES, font, missingGlyphs } from './fonts.js'
import { GENRES, GENRE_NAMES } from './genres.js'
import { LOOK_NAMES } from './looks.js'
import { MOVE_NAMES, POWER_NAMES } from './shot-camera.js'

export const SHOT_SOURCES = ['scene', 'file', 'placeholder', 'black']
// Lighting preset names end up inside Luau source (capture.js), so keep them to plain identifiers.
export const LIGHTING_NAME = /^[\w-]{1,40}$/
// Trailer types: length range in seconds and how late the first action may come (research: docs/trailer-playbook.md).
export const TRAILER_TYPES = {
  teaser: { min: 6, max: 60, hook: 10 },
  announce: { min: 60, max: 90, hook: 5 },
  gameplay: { min: 60, max: 180, hook: 5 },
  launch: { min: 60, max: 120, hook: 5 },
  update: { min: 30, max: 150, hook: 5 },
  cinematic: { min: 20, max: 120, hook: 10 },
}
export const MODULE_NAME = /^[A-Za-z_]\w{0,63}$/
// A relative path that stays inside the project folder (optionally with a required extension).
export const projectPath = (v, ext) => typeof v === 'string' && v.length > 0 && !path.isAbsolute(v) && !v.split(/[\\/]/).includes('..') && (!ext || ext.test(v))
export const CAPTURE_MODES = ['realtime', 'frames']
export const TITLE_STYLES = ['impact', 'feature', 'cta', 'card', 'slam', 'chapter', 'logo', 'type']
// What the orchestra plays under a segment (src/score.js); breath is near silence before a hit.
export const MUSIC_ROLES = ['lament', 'build', 'drive', 'climax', 'breath', 'resolve']
export const AUDIO_CLIP_ROLES = ['music', 'foley', 'ambience', 'dialogue', 'sfx']
export const MOODS = ['lament', 'dread', 'warm']
export const KEY = /^[A-G](#|b)?m?$/
// cut: hard cut; flash: white pop; white / fade: the segment opens out of white / black.
export const TRANSITIONS = ['cut', 'flash', 'white', 'fade']
// A segment can also end by fading up to white or down to black.
export const SEGMENT_OUTS = ['white', 'black']
export { BUNDLED_FONTS }

// "8b" = 8 beats at the music bpm, "2.5s" or 2.5 = seconds.
export function toSeconds(value, bpm, where = 'time') {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const text = String(value ?? '').trim()
  let m = text.match(/^(\d+(?:\.\d+)?)\s*b$/i)
  if (m) {
    if (!bpm) throw new Error(`${where}: "${text}" counts beats but neither music.bpm nor score.bpm is set`)
    return (Number(m[1]) * 60) / bpm
  }
  m = text.match(/^(\d+(?:\.\d+)?)\s*s?$/i)
  if (m) return Number(m[1])
  throw new Error(`${where}: "${text}" is not a time (use 2.5, "2.5s" or "8b")`)
}

// A film length: seconds, "45s", or "1:30".
export function clock(value) {
  const m = String(value).trim().match(/^(\d+):([0-5]\d)$/)
  const s = m ? Number(m[1]) * 60 + Number(m[2]) : toSeconds(value, null, 'length')
  if (!(s >= 5 && s <= 900)) throw new Error('length must be between 5 seconds and 15 minutes')
  return s
}

// Where the orchestra writes the film's score, inside the project.
export const SCORE_FILE = '.trailer/audio/score.wav'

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
  const genre = raw.genre == null ? null : GENRES[raw.genre] ?? (errors.push(`genre must be one of ${GENRE_NAMES.join(', ')}`), null)
  const p = {
    dir: path.resolve(dir),
    genre: genre ? raw.genre : null,
    target: raw.length == null ? null : at(() => clock(raw.length), null),
    look: raw.look === undefined ? genre?.look ?? null : raw.look || null,
    letterbox: raw.letterbox === undefined ? genre?.letterbox ?? null : raw.letterbox || null,
    title: raw.title ?? '',
    brief: raw.brief ?? null,
    fps: raw.fps ?? 30,
    width: raw.size?.[0] ?? 1920,
    height: raw.size?.[1] ?? 1080,
    music: raw.music ? { offset: 0, volume: 0.8, duck: true, ...raw.music } : null,
    stems: [],
    score: raw.score ? { engine: 'suno', ...(genre && raw.score.engine === 'orchestra' ? { mood: genre.mood, bpm: genre.bpm, key: genre.key, battle: genre.battle } : {}), ...raw.score } : null,
    voice: { engine: 'kokoro', speed: 1, ...raw.voice },
    capture: { mode: 'realtime', screen: 'Capture screen 0', crop: null, settle_ms: 60, hook_settle_ms: 250, hold_s: 30, retries: 3, motion_blur: false, full_size: false, frame_hook: null, setup_hook: null, modules: [], ...raw.capture },
    brand: { color: genre?.color ?? '#ffd400', font: genre?.font ?? 'Oswald', display: genre?.display ?? 'League Gothic', cta: 'PLAY FREE ON ROBLOX', ...raw.brand },
    captions: raw.captions ?? true,
    segments: [],
    errors,
  }
  if (!p.title) errors.push('title is required')
  if (p.brief !== null) {
    if (typeof p.brief !== 'object' || Array.isArray(p.brief)) { errors.push('brief must be { type, message, pillars, audience }'); p.brief = null }
    else {
      if (p.brief.type !== undefined && !Object.hasOwn(TRAILER_TYPES, p.brief.type)) errors.push(`brief.type must be one of ${Object.keys(TRAILER_TYPES).join(', ')}`)
      if (p.brief.pillars !== undefined && !Array.isArray(p.brief.pillars)) errors.push('brief.pillars must be a list of short phrases')
      for (const k of ['message', 'audience']) if (p.brief[k] !== undefined && typeof p.brief[k] !== 'string') errors.push(`brief.${k} must be text`)
    }
  }
  if (![24, 25, 30, 50, 60].includes(p.fps)) errors.push(`fps ${p.fps} is not one of 24, 25, 30, 50, 60`)
  if (p.music && !p.music.file) errors.push('music.file is required when music is set')
  const lookOk = (v, where) => { if (v != null && v !== 'none' && !LOOK_NAMES.includes(v)) errors.push(`${where} must be one of none, ${LOOK_NAMES.join(', ')}`) }
  lookOk(p.look, 'look')
  if (p.letterbox !== null && !(typeof p.letterbox === 'number' && p.letterbox > p.width / p.height && p.letterbox <= 4)) errors.push('letterbox must be an aspect ratio wider than the frame, such as 2.39, or false')
  // Values that reach ffmpeg filter graphs must be plain numbers / colours.
  const num = (v, where, min = -Infinity, max = Infinity) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) errors.push(`${where} must be a number between ${min} and ${max}`)
  }
  if (p.score) {
    for (const k of ['style', 'avoid', 'mood', 'base_url', 'key']) if (p.score[k] !== undefined && typeof p.score[k] !== 'string') errors.push(`score.${k} must be text`)
    if (!['orchestra', 'suno', 'acestep'].includes(p.score.engine)) errors.push('score.engine must be orchestra, suno or acestep')
    if (p.score.engine === 'orchestra') {
      if (p.score.mood !== undefined && !MOODS.includes(p.score.mood)) errors.push(`score.mood must be one of ${MOODS.join(', ')}`)
      if (p.score.key !== undefined && !KEY.test(String(p.score.key))) errors.push('score.key must be a key such as Dm, F#m or C')
      // The film's own score is the soundtrack unless a file is named.
      if (!p.music?.file) p.music = { offset: 0, volume: 0.9, duck: true, ...raw.music, file: SCORE_FILE, generated: true }
    }
    if (p.score.seed !== undefined && !(Number.isInteger(p.score.seed) && p.score.seed >= 0 && p.score.seed < 1e6)) errors.push('score.seed must be a whole number from 0')
    if (p.score.bpm !== undefined) num(p.score.bpm, 'score.bpm', 30, 300)
  }
  if (p.music) { num(p.music.volume, 'music.volume', 0, 4); num(p.music.offset, 'music.offset', 0); if (p.music.bpm !== undefined) num(p.music.bpm, 'music.bpm', 30, 300) }
  // Bounced layers default to frame zero. 'at' is a timeline position; 'offset' trims the source.
  if (raw.stems != null && !Array.isArray(raw.stems)) errors.push('stems must be a list such as [{ file: assets/garageband/sfx.wav }]')
  for (const [i, s] of (Array.isArray(raw.stems) ? raw.stems : []).entries()) {
    const st = { volume: 1, offset: 0, ...(typeof s === 'string' ? { file: s } : s) }
    if (typeof st.file !== 'string' || !st.file) { errors.push(`stems[${i}].file is required`); continue }
    num(st.volume, `stems[${i}].volume`, 0, 4); num(st.offset, `stems[${i}].offset`, 0)
    const lane = { file: st.file, volume: st.volume, offset: st.offset }
    for (const field of ['at', 'duration']) if (st[field] !== undefined) {
      num(st[field], `stems[${i}].${field}`, field === 'duration' ? 0.021 : 0)
      lane[field] = st[field]
    }
    if (st.role !== undefined) {
      if (!AUDIO_CLIP_ROLES.includes(st.role)) errors.push(`stems[${i}].role must be one of ${AUDIO_CLIP_ROLES.join(', ')}`)
      else lane.role = st.role
    }
    for (const field of ['name', 'label']) if (st[field] !== undefined) {
      if (typeof st[field] !== 'string' || !st[field].trim() || [...st[field].trim()].length > 64 || /[\u0000-\u001f\u007f]/u.test(st[field])) errors.push(`stems[${i}].${field} must be 1–64 printable characters`)
      else lane[field] = st[field].trim()
    }
    if (st.mute !== undefined) {
      if (typeof st.mute !== 'boolean') errors.push(`stems[${i}].mute must be boolean`)
      else lane.mute = st.mute
    }
    p.stems.push(lane)
  }
  if (p.capture.crop !== null && !(Array.isArray(p.capture.crop) && p.capture.crop.length === 4 && p.capture.crop.every(n => Number.isInteger(n) && n >= 0))) errors.push('capture.crop must be [x, y, width, height] in whole pixels')
  num(p.capture.settle_ms, 'capture.settle_ms', 0, 5000)
  if (typeof p.capture.full_size !== 'boolean') errors.push('capture.full_size must be true or false')
  if (p.capture.frame_hook != null && typeof p.capture.frame_hook !== 'string') errors.push('capture.frame_hook must be Luau text')
  if (p.capture.setup_hook != null && typeof p.capture.setup_hook !== 'string') errors.push('capture.setup_hook must be Luau text')
  if (p.capture.backup !== undefined && typeof p.capture.backup !== 'boolean') errors.push('capture.backup must be true or false')
  num(p.capture.hook_settle_ms, 'capture.hook_settle_ms', 0, 5000)
  num(p.capture.hold_s, 'capture.hold_s', 5, 600)
  if (!(Number.isInteger(p.capture.retries) && p.capture.retries >= 1 && p.capture.retries <= 10)) errors.push('capture.retries must be a whole number from 1 to 10')
  // Studio-side code kept in the project: each module is pushed into ServerStorage before a capture, so it survives Studio.
  if (!Array.isArray(p.capture.modules)) { errors.push('capture.modules must be a list such as [{ name: TrailerDriver, file: studio/TrailerDriver.luau }]'); p.capture.modules = [] }
  p.capture.modules = p.capture.modules.map((m, i) => {
    const where = `capture.modules[${i}]`
    if (!m || typeof m !== 'object') { errors.push(`${where} must be { name, file, values? }`); return null }
    if (!MODULE_NAME.test(String(m.name ?? ''))) errors.push(`${where}.name must be a Luau name (letters, digits, _)`)
    if (!projectPath(m.file, /\.(luau|lua)$/)) errors.push(`${where}.file must be a .luau or .lua path inside the project`)
    const values = m.values ?? {}
    if (typeof values !== 'object' || Array.isArray(values)) errors.push(`${where}.values must map a value name to a file`)
    else for (const [k, f] of Object.entries(values)) {
      if (!MODULE_NAME.test(k)) errors.push(`${where}.values: "${k}" must be a Luau name`)
      if (!projectPath(f)) errors.push(`${where}.values.${k} must be a path inside the project`)
    }
    return { name: String(m.name), file: String(m.file), values: typeof values === 'object' && !Array.isArray(values) ? values : {} }
  }).filter(Boolean)
  num(p.width, 'size[0]', 320, 7680); num(p.height, 'size[1]', 240, 4320)
  if (!/^#[0-9a-f]{3,8}$/i.test(p.brand.color)) errors.push('brand.color must be a hex colour like "#ffd400"')
  const fontOk = (v, where) => { if (!font(v)) errors.push(`${where} "${v}" is not bundled; pick one of: ${FONT_NAMES.join(', ')}`) }
  fontOk(p.brand.font, 'brand.font')
  fontOk(p.brand.display, 'brand.display')
  if (p.brand.sub_scale !== undefined) num(p.brand.sub_scale, 'brand.sub_scale', 0.5, 2)
  if (p.brand.display_scale !== undefined) num(p.brand.display_scale, 'brand.display_scale', 0.2, 2)
  // Goes into a CSS url(), so only a plain relative path to a font inside the project is accepted.
  if (p.brand.display_file !== undefined && !(/^[\w./-]+\.(ttf|otf|woff2)$/i.test(String(p.brand.display_file)) && !/^\/|\.\./.test(String(p.brand.display_file)))) errors.push('brand.display_file must be a .ttf, .otf or .woff2 path inside the project')
  if (typeof p.capture.motion_blur !== 'boolean' && !(Number.isInteger(p.capture.motion_blur) && p.capture.motion_blur >= 2 && p.capture.motion_blur <= 8)) errors.push('capture.motion_blur must be true, false or a whole number from 2 to 8')
  if (!CAPTURE_MODES.includes(p.capture.mode)) errors.push(`capture.mode must be one of ${CAPTURE_MODES.join(', ')}`)
  const bpm = p.music?.bpm ?? (p.score?.engine === 'orchestra' ? p.score.bpm : undefined)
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
      music: rs.music ?? null,
      energy: rs.energy ?? null,
      titles: [],
      cue: rs.cue == null ? null : String(rs.cue).slice(0, 200),
    }
    for (const [xi, fx] of (rs.sfx ?? []).entries()) {
      const fwhere = `${where}.sfx[${xi}]`
      if (!fx?.file && !fx?.kit) { errors.push(`${fwhere}: file is required (or kit: <sound name>)`); continue }
      if (fx.kit !== undefined && !/^[a-z-]{2,40}$/.test(String(fx.kit))) { errors.push(`${fwhere}: kit must be the name of a sound in the orchestra kit`); continue }
      if (fx.align !== undefined && !['start', 'hit'].includes(fx.align)) errors.push(`${fwhere}: align must be start or hit`)
      if (fx.volume !== undefined && !(typeof fx.volume === 'number' && fx.volume >= 0 && fx.volume <= 4)) errors.push(`${fwhere}: volume must be a number from 0 to 4`)
      // align hit: "at" is when the sound peaks (a riser ends there), not when its file starts.
      seg.sfx.push({ ...(fx.kit ? { kit: fx.kit, align: fx.align ?? 'hit' } : { file: fx.file, ...(fx.align ? { align: fx.align } : {}) }), at: at(() => toSeconds(fx.at ?? 0, bpm, `${fwhere}.at`), 0), volume: fx.volume ?? 1 })
    }
    if (!TRANSITIONS.includes(seg.transition)) errors.push(`${where}.transition must be one of ${TRANSITIONS.join(', ')}`)
    if (seg.out !== null && !SEGMENT_OUTS.includes(seg.out)) errors.push(`${where}.out must be one of ${SEGMENT_OUTS.join(', ')}`)
    lookOk(rs.look, `${where}.look`)
    if (seg.music !== null && !MUSIC_ROLES.includes(seg.music)) errors.push(`${where}.music must be one of ${MUSIC_ROLES.join(', ')}`)
    if (seg.energy !== null) num(seg.energy, `${where}.energy`, 0, 1)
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
      if (rsh.frame_y !== undefined) {
        num(rsh.frame_y, `${hwhere}.frame_y`, 0, 1)
        if (source !== 'file') errors.push(`${hwhere}.frame_y is only supported for footage files`)
      }
      if (rsh.color !== undefined && !/^#[0-9a-f]{6}$/i.test(String(rsh.color))) errors.push(`${hwhere}: color must be like "#203040"`)
      if (!CAPTURE_MODES.includes(capture)) errors.push(`${hwhere}: capture must be one of ${CAPTURE_MODES.join(', ')}`)
      if (rsh.lighting != null && !LIGHTING_NAME.test(String(rsh.lighting))) errors.push(`${hwhere}: lighting must be a preset name (letters, digits, _ or -)`)
      const lighting = rsh.lighting ?? rs.lighting ?? null
      lookOk(rsh.look, `${hwhere}.look`)
      const camera = shotCamera(rsh.camera, { bpm, length, where: hwhere, errors, at })
      if (camera && source === 'black') errors.push(`${hwhere}.camera: a black shot has no picture to move`)
      seg.shots.push({
        id: hid,
        source,
        scene: rsh.scene ?? null,
        file: rsh.file ?? null,
        ...(rsh.frame_y !== undefined ? { frameY: rsh.frame_y } : {}),
        from: at(() => toSeconds(rsh.from ?? 0, bpm, `${hwhere}.from`), 0),
        rate: rsh.rate ?? 1,
        capture,
        lighting: lighting == null ? null : String(lighting),
        label: rsh.label ?? rsh.scene ?? rsh.file ?? hid,
        color: rsh.color ?? null,
        look: rsh.look ?? rs.look ?? p.look,
        silence: rsh.silence === true,
        ...(camera ? { camera } : {}),
        ...(rsh.action != null ? { action: String(rsh.action).slice(0, 400) } : {}),
        ...(rsh.hit != null ? { hit: at(() => toSeconds(rsh.hit, bpm, `${hwhere}.hit`), null) } : {}),
        inGame: rsh.in_game !== false,
        start: round(st),
        length: round(length),
      })
      if (rsh.in_game !== undefined && typeof rsh.in_game !== 'boolean') errors.push(`${hwhere}.in_game must be true or false`)
      const hitAt = seg.shots.at(-1).hit
      if (hitAt != null && !(hitAt >= 0 && hitAt <= length + 1e-6)) errors.push(`${hwhere}.hit must be inside the shot (0 to ${round(length)}s)`)
      st += length
    }
    seg.duration = round(st)
    // title: one; titles: several in the same segment. seg.title stays the first, which is what most code asks about.
    for (const [ti, rt] of [rs.title, ...(Array.isArray(rs.titles) ? rs.titles : [])].filter(Boolean).entries()) {
      const title = typeof rt === 'string' ? { text: rt } : rt
      const twhere = rs.title && ti === 0 ? `${where}.title` : `${where}.titles[${ti - (rs.title ? 1 : 0)}]`
      const out = {
        text: String(title.text ?? ''),
        kicker: title.kicker ?? null,
        sub: title.sub == null ? null : String(title.sub),
        echo: title.echo === true ? String(title.text ?? '') : typeof title.echo === 'string' ? title.echo : null,
        style: title.style ?? (si === 0 ? 'impact' : 'feature'),
        place: title.place ?? null,
        font: title.font ?? null,
        at: at(() => toSeconds(title.at ?? 0, bpm, `${twhere}.at`), 0),
        length: at(() => toSeconds(title.length ?? Math.min(3, st - (Number(title.at) || 0)), bpm, `${twhere}.length`), 0),
      }
      if (!TITLE_STYLES.includes(out.style)) errors.push(`${twhere}.style must be one of ${TITLE_STYLES.join(', ')}`)
      if (out.font !== null) fontOk(out.font, `${twhere}.font`)
      if (![null, 'top', 'bottom'].includes(out.place)) errors.push(`${twhere}.place must be top or bottom`)
      if (out.sub !== null && out.sub.length > 160) errors.push(`${twhere}.sub is longer than 160 characters`)
      if (title.echo !== undefined && typeof title.echo !== 'boolean' && typeof title.echo !== 'string') errors.push(`${twhere}.echo must be true, false or a short text`)
      if (typeof title.echo === 'string' && title.echo.length > 24) errors.push(`${twhere}.echo is longer than 24 characters`)
      if (!(out.length > 0)) errors.push(`${twhere}.length must be above 0`)
      if (out.at + out.length > st + 1e-6) errors.push(`${twhere} ends at ${round(out.at + out.length)}s, after the segment ends at ${round(st)}s`)
      seg.titles.push(out)
    }
    if (rs.titles !== undefined && !Array.isArray(rs.titles)) errors.push(`${where}.titles must be a list`)
    seg.title = seg.titles[0] ?? null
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
  for (const [i, st] of p.stems.entries()) {
    const start = st.at ?? 0
    if (st.at !== undefined && start >= p.duration) errors.push(`stems[${i}].at must be inside the cut`)
    if (st.duration !== undefined && start + st.duration > p.duration + 1e-6) errors.push(`stems[${i}] ends after the cut`)
  }
  return p
}

// camera: push, or { move, hits: [0.4, { at: 1.2, power: finisher }], energy, stop }. Times count from the shot's start.
function shotCamera(raw, { bpm, length, where, errors, at }) {
  if (raw == null || raw === false) return null
  const c = typeof raw === 'string' ? { move: raw } : raw
  if (typeof c !== 'object' || Array.isArray(c)) { errors.push(`${where}.camera must be a move (${MOVE_NAMES.join(', ')}) or { move, hits, energy, stop }`); return null }
  const move = c.move ?? 'handheld', energy = c.energy ?? 1, stop = c.stop ?? true
  if (!MOVE_NAMES.includes(move)) errors.push(`${where}.camera.move must be one of ${MOVE_NAMES.join(', ')}`)
  if (typeof energy !== 'number' || !(energy >= 0.2 && energy <= 2)) errors.push(`${where}.camera.energy must be a number from 0.2 to 2`)
  if (typeof stop !== 'boolean') errors.push(`${where}.camera.stop must be true or false`)
  if (c.hits !== undefined && !Array.isArray(c.hits)) errors.push(`${where}.camera.hits must be a list such as [0.4, { at: 1.2, power: finisher }]`)
  const hits = (Array.isArray(c.hits) ? c.hits : []).map((h, i) => {
    const hit = h && typeof h === 'object' ? h : { at: h }
    const hwhere = `${where}.camera.hits[${i}]`
    const time = at(() => toSeconds(hit.at, bpm, hwhere), 0), power = hit.power ?? 'heavy'
    if (!POWER_NAMES.includes(power)) errors.push(`${hwhere}.power must be one of ${POWER_NAMES.join(', ')}`)
    if (!(time >= 0 && time < length)) errors.push(`${hwhere} must be inside the shot (0 to ${round(length)}s)`)
    return { at: round(time), power }
  }).sort((a, b) => a.at - b.at)
  if (hits.length > 12) errors.push(`${where}.camera.hits: 12 at most`)
  return { move, hits, energy, stop }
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

// Things worth knowing that do not stop a build.
export function notes(p) {
  const out = []
  if (p.target && Math.abs(p.duration - p.target) > 0.5) out.push(`the film is ${p.duration}s but length asks for ${p.target}s`)
  out.push(...craftNotes(p))
  for (const s of p.segments) for (const t of s.titles) {
    const bad = missingGlyphs(`${t.text}${t.sub ?? ''}`, t.font ?? p.brand.display)
    if (bad.length) out.push(`segments[${s.id}].title: ${t.font ?? p.brand.display} has no letters ${bad.join(' ')}; they will show in another font`)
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


// Craft checks from the trailer research (docs/trailer-playbook.md). Warnings only: a film may break a rule on purpose.
const wordsOf = s => String(s ?? '').trim().split(/\s+/).filter(Boolean).length
// Seconds a card needs on screen to be read (0.5 s + 0.3 s a word, at least 1.2 s).
export const readTime = text => Math.max(1.2, 0.5 + 0.3 * wordsOf(text))
export function craftNotes(p) {
  const out = []
  const type = TRAILER_TYPES[p.brief?.type] ?? null
  if (!p.brief) out.push('no brief: add brief { type, message, pillars, audience } so the film has one message to prove')
  else if (!p.brief.message) out.push('brief.message is empty: write the one sentence a viewer should repeat')
  if (type && (p.duration < type.min || p.duration > type.max)) out.push(`a ${p.brief.type} usually runs ${type.min}-${type.max}s; this one is ${p.duration}s`)
  const shots = allShots(p)
  // Motion: a scene shot with no declared action is how characters end up standing still.
  const still = shots.filter(s => s.source === 'scene' && !s.action)
  if (still.length) out.push(`${still.length} scene shot(s) have no action (what moves in frame: clips, reactions, VFX): ${still.map(s => s.id).join(', ')}`)
  // Hook: the first declared action or hit.
  const acts = shots.filter(s => s.action || s.hit != null).map(s => s.abs + (s.hit ?? 0))
  const hookBy = type?.hook ?? 5
  if (acts.length && Math.min(...acts) > hookBy + 1e-6) out.push(`the first action comes at ${round(Math.min(...acts))}s; viewers decide in the first ${hookBy}s (show a character doing something sooner)`)
  // Titles: short enough to read, long enough to be read.
  for (const s of p.segments) for (const t of s.titles) {
    if (t.style === 'logo') continue
    const n = wordsOf(t.text) + wordsOf(t.sub)
    // A slam is one or two words punched in on a hit: read at a glance.
    const need = t.style === 'slam' && n <= 2 ? 0.6 : readTime(`${t.text} ${t.sub ?? ''}`)
    if (wordsOf(t.text) > 6) out.push(`segments[${s.id}].title "${t.text}" has ${wordsOf(t.text)} words; keep cards to 6 or fewer`)
    if (t.length + 1e-6 < need) out.push(`segments[${s.id}].title "${t.text}" is on screen ${round(t.length)}s; ${n} word(s) need about ${round(need)}s to read`)
  }
  // Accents: full-frame flashes and slams stop meaning anything when overused.
  const accents = p.segments.filter(s => ['flash', 'white'].includes(s.transition) || s.out === 'white').length + p.segments.flatMap(s => s.titles).filter(t => t.style === 'slam').length
  if (accents > 3) out.push(`${accents} full-frame accents (flash/white transitions and slam titles); keep 3 or fewer for the biggest hits`)
  // Rhythm: a run of equal shot lengths plateaus.
  let run = 1
  for (let i = 1; i <= shots.length; i++) {
    const a = shots[i - 1], b = shots[i]
    // Rapid montage cuts (1 s or less) are a rhythm of their own and are left alone.
    const same = b && a.source !== 'black' && b.source !== 'black' && a.length > 1 && b.length > 1 && Math.abs(a.length - b.length) <= 0.1 * Math.max(a.length, b.length)
    if (same) { run++; continue }
    if (run >= 5) out.push(`${run} shots in a row are about ${round(a.length)}s long (${shots[i - run].id} to ${a.id}); vary the lengths so the cut builds`)
    run = 1
  }
  // Ending: the call to action needs time.
  const last = [...p.segments].reverse().find(s => s.titles.some(t => ['cta', 'logo'].includes(t.style)))
  const end = last?.titles.filter(t => ['cta', 'logo'].includes(t.style)).at(-1)
  const endNeed = Math.min(3, p.duration * 0.2) // short ad cuts get a proportionally shorter card
  if (end && end.length < endNeed - 1e-6) out.push(`the end card "${end.text || end.sub || end.style}" is on screen ${round(end.length)}s; hold it ${round(endNeed)}s or more`)
  return out
}
