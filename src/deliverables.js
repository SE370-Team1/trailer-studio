import { access, readFile, readdir, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { run } from './exec.js'
import { paths, ensure } from './paths.js'
import { loadProject, allShots } from './spec.js'
import { captionBlocks } from './compose.js'
import { readVoices } from './voice.js'

// trailer deliver <kind>: the deliverables every release needs besides the YouTube master (docs/trailer-playbook.md §11),
// cut from an existing export. The user starts it; it never runs from build or export and never writes over a file.
//   roblox-preview  lint + a 30 s cut for the Roblox experience page (a gameplay preview, not a trailer)
//   vertical        a 1080x1920 draft re-frame for Shorts, TikTok, Reels and Roblox Moments
//   thumbs          five distinct 1920x1080 thumbnail candidates and a contact sheet
export const DELIVERABLES = ['roblox-preview', 'vertical', 'thumbs']
export const PREVIEW_MAX_S = 30
// 9:16 safe zone (Shorts/TikTok/Reels UI): pixels to keep text clear of, at 1080x1920.
export const VERTICAL_SAFE = { top: 288, bottom: 672, left: 48, right: 192 }

const exists = f => access(f).then(() => true, () => false)
const round = n => Math.round(n * 1000) / 1000
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trailer'
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))
const words = s => String(s ?? '').trim().split(/\s+/).filter(Boolean).length
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '')
const isGameplay = s => s.inGame && (s.source === 'scene' || s.source === 'file')
// The game's name as a logo or end card is the one title a gameplay preview may keep.
export const isLogoTitle = (p, t) => t.style === 'logo' || (!!norm(p.title) && norm(t.text) === norm(p.title))

// Promotional or subjective words Roblox rejects in a gameplay preview (and prices / discounts).
const PROMO = /(?:^|[^\w#])(new|best|free|prices?|sale|limited|#1)(?!\w)|(\d+\s*%|%)|((?:R\$|\$)\s*\d)/gi
export function promoWords(text) {
  return [...new Set([...String(text ?? '').matchAll(PROMO)].map(m => (m[1] ?? m[2] ?? m[3]).toLowerCase().replace(/\s+/g, '')))]
}

// Exported films are named after the title; deliverables after the export they come from. A taken name gets -2, -3 ...
async function freeStem(dir, stem, suffixes) {
  for (let i = 1; ; i++) {
    const s = i === 1 ? stem : `${stem}-${i}`
    if (!(await Promise.all(suffixes.map(x => exists(path.join(dir, s + x))))).some(Boolean)) return s
  }
}

// Files trailer deliver (and animatic, bumper) write to out/; never a source for another deliverable.
export const DERIVED = /\.(roblox-preview|vertical)(-\d+)?\.mp4$|^(rpg-animatic|studio-bumper)/

export async function findSource(p, from) {
  if (from !== undefined) {
    if (typeof from !== 'string' || !from) throw new Error('--from needs a file, such as out/my-game.mp4')
    for (const f of path.isAbsolute(from) ? [from] : [path.resolve(p.dir, from), path.resolve(from)]) if ((await stat(f).catch(() => null))?.isFile()) return f
    throw new Error(`no video at ${from}`)
  }
  const out = paths(p).out
  const names = (await readdir(out).catch(() => [])).filter(n => /\.mp4$/i.test(n) && !DERIVED.test(n))
  if (!names.length) throw new Error(`no export in ${out}: export the film first (trailer export), or pass --from <file.mp4>`)
  const dated = await Promise.all(names.map(async n => ({ f: path.join(out, n), at: (await stat(path.join(out, n))).mtimeMs })))
  return dated.sort((a, b) => b.at - a.at)[0].f
}

export async function probeVideo(file) {
  const { out } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,avg_frame_rate:format=duration', '-of', 'json', file], { quiet: true })
  const { streams = [], format = {} } = JSON.parse(out)
  const v = streams.find(s => s.codec_type === 'video')
  if (!v) throw new Error(`${file} has no video stream`)
  const [a, b] = String(v.avg_frame_rate ?? '30/1').split('/').map(Number)
  return { width: v.width, height: v.height, fps: a / (b || 1) || 30, duration: Number(format.duration) || 0, audio: streams.some(s => s.codec_type === 'audio') }
}

// A number from a flag; flags reach ffmpeg arguments and filter graphs, so only plain finite numbers pass.
function flagNumber(v, name, min, max) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`--${name} must be a number from ${min} to ${max}`)
  return n
}

// Times on screen that carry added text: titles (with a little room for their motion) and burned-in captions.
export function textRanges(p, voices = {}) {
  const out = []
  for (const s of p.segments) for (const t of s.titles) out.push({ from: round(s.start + t.at - 0.3), to: round(s.start + t.at + t.length + 0.3), what: `title "${t.text}"`, title: t })
  if (p.captions !== false) {
    let blocks = []
    try { blocks = captionBlocks(p, voices) } catch {}
    for (const b of blocks) out.push({ from: round(b.start - 0.2), to: round(b.start + b.length + 0.2), what: 'captions' })
  }
  return out.sort((a, b) => a.from - b.from)
}

// ---------- Roblox gameplay preview ----------

// The window of at most 30 s, starting on a shot, with the most in-game scene/file footage; staged shots (in_game: false),
// added titles and voice-over count against it.
export function pickPreviewRange(p, { length = PREVIEW_MAX_S, duration = p.duration } = {}) {
  const shots = allShots(p), len = Math.min(length, duration)
  const titled = p.segments.flatMap(s => s.titles.filter(t => !isLogoTitle(p, t)).map(t => [s.start + t.at, s.start + t.at + t.length]))
  const voiced = p.segments.filter(s => s.vo).map(s => [s.start, s.start + s.duration])
  let best = null
  for (const s of shots) {
    if (s.abs >= duration - 0.5) continue
    const from = s.abs, to = Math.min(from + len, duration)
    let score = 0
    for (const x of shots) {
      const o = overlap(from, to, x.abs, x.abs + x.length)
      score += isGameplay(x) ? o : x.inGame ? 0 : -10 * o
    }
    for (const [a, b] of [...titled, ...voiced]) score -= 3 * overlap(from, to, a, b)
    if (!best || score > best.score + 1e-9) best = { from: round(from), length: round(to - from), score: round(score) }
  }
  return best
}

export function lintPreview(p, { from, length }) {
  const errors = [], warnings = []
  const to = from + length
  if (length > PREVIEW_MAX_S + 1e-6) errors.push(`the range is ${round(length)} s; a gameplay preview is ${PREVIEW_MAX_S} s at most`)
  for (const s of allShots(p)) {
    if (!(overlap(from, to, s.abs, s.abs + s.length) > 1e-3)) continue
    if (!s.inGame) errors.push(`shot ${s.id} (${s.segment}, ${s.abs}s) is in_game: false: staging the live game can't produce`)
    else if (!isGameplay(s)) warnings.push(`shot ${s.id} (${s.segment}, ${s.abs}s) is a ${s.source}, not gameplay`)
  }
  for (const seg of p.segments) {
    if (!(overlap(from, to, seg.start, seg.start + seg.duration) > 1e-3)) continue
    if (seg.vo) errors.push(`segment ${seg.id} has voice-over ("${seg.vo.text.slice(0, 40)}"): no VO or narration in a gameplay preview`)
    for (const t of seg.titles) {
      const at = round(seg.start + t.at)
      if (!(overlap(from, to, at, at + t.length) > 1e-3) || isLogoTitle(p, t)) continue
      const promo = promoWords([t.kicker, t.text, t.sub].filter(Boolean).join(' ')), n = words(t.text)
      if (promo.length) errors.push(`title "${t.text}" at ${at}s uses promotional words (${promo.join(', ')})`)
      if (n > 4) errors.push(`title "${t.text}" at ${at}s has ${n} words (4 at most; better: only the logo)`)
      if (!promo.length && n <= 4) warnings.push(`title "${t.text}" at ${at}s is baked into the export; Roblox expects no text but the logo`)
    }
  }
  return { errors, warnings }
}

// An export can't be unmixed: keep its sound only when nothing in it can be a voice or a lyric.
export function previewAudio(p, { from, length }) {
  const voiced = p.segments.filter(s => s.vo && overlap(from, from + length, s.start, s.start + s.duration) > 1e-3)
  if (voiced.length) return { keep: false, why: `voice-over in ${voiced.map(s => s.id).join(', ')}` }
  if (!p.music) return { keep: false, why: 'no music is set' }
  if (!(p.score?.engine === 'orchestra' && p.music.generated)) return { keep: false, why: `the music (${p.music.file}) may have lyrics; only the orchestra score is known to be instrumental` }
  const talk = p.stems.filter(s => !s.mute && s.role === 'dialogue')
  if (talk.length) return { keep: false, why: `dialogue stems (${talk.map(s => s.name ?? s.file).join(', ')})` }
  return { keep: true, why: 'orchestra score, no voice-over', stems: p.stems.some(s => !s.mute && s.role !== 'dialogue') }
}

const PREVIEW_RULES = [
  'Roblox gameplay preview rules (Creator Hub → Configure → Places → Videos):',
  '  - only real gameplay that is live today: no staged shots, renders or effects the game lacks',
  '  - no voice-over, narration or voice chat; no music with lyrics',
  '  - no promotional or subjective text (new, best, free, prices, %); the logo and in-game UI are fine',
  `  - ${PREVIEW_MAX_S} s at most, 1920x1080; show the core loop in the first seconds`,
  '  - 3 uploads a month, rejections included; review takes about a day',
]

async function robloxPreview(p, src, info, opts, log) {
  const available = Math.min(info.duration, p.duration || info.duration)
  let range
  if (opts.fromSec !== undefined) {
    const from = flagNumber(opts.fromSec, 'from-sec', 0, Math.max(0, available - 0.1))
    const length = opts.length === undefined ? PREVIEW_MAX_S : flagNumber(opts.length, 'length', 0.5, 900)
    range = { from, length: round(Math.min(length, info.duration - from)) }
  } else {
    const length = opts.length === undefined ? PREVIEW_MAX_S : flagNumber(opts.length, 'length', 0.5, 900)
    range = pickPreviewRange(p, { length, duration: available })
    if (!range) throw new Error('no shot to start the preview on')
  }
  log(`range: ${range.from}s to ${round(range.from + range.length)}s (${range.length} s)`)
  const { errors, warnings } = lintPreview(p, range)
  for (const w of warnings) log(`! ${w}`)
  for (const e of errors) log(`✗ ${e}`)
  for (const r of PREVIEW_RULES) log(r)
  if (errors.length && !opts.force) {
    log(`✗ not cut: ${errors.length} rule(s) broken. Pick another range (--from-sec, --length), fix trailer.yaml and export again, or pass --force for a draft anyway`)
    return { ok: false, errors, warnings, range }
  }
  const audio = previewAudio(p, range)
  const pp = paths(p)
  await ensure(pp.out, pp.work)
  const stem = await freeStem(pp.out, `${slug(path.basename(src, path.extname(src)))}.roblox-preview`, ['.mp4'])
  const part = path.join(pp.work, 'deliver-preview.mp4'), out = path.join(pp.out, stem + '.mp4')
  const fade = Math.max(0, range.length - 0.6).toFixed(3)
  const sound = audio.keep && info.audio ? ['-map', '0:a:0', '-af', `afade=t=out:st=${fade}:d=0.6`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000'] : ['-an']
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', range.from.toFixed(3), '-t', range.length.toFixed(3), '-i', src, '-map', '0:v:0',
    '-vf', 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', ...sound, '-movflags', '+faststart', part], { quiet: true })
  await rename(part, out)
  if (sound[0] === '-an') log(`! silent video: ${audio.keep ? 'the export has no sound' : audio.why}. Add an instrumental (orchestra score or Roblox-catalog track) before uploading`)
  else log(`sound kept: ${audio.why}${audio.stems ? '; check the GarageBand stems have no vocals' : ''}`)
  if (Math.round(info.fps) !== 60) log(`note: the export is ${Math.round(info.fps)} fps; Roblox shows previews best at 60 (fps: 60, export again)`)
  log(`${errors.length ? '! draft (rules broken, --force)' : '✓'} ${out}`)
  return { ok: !errors.length, out, errors, warnings, range, audio: sound[0] !== '-an' }
}

// ---------- Vertical 9:16 re-frame ----------

// Per-shot horizontal focus, 0 = left edge, 1 = right edge: studio/vertical.json { "<shot id>": 0.4 } over --focus over 0.5.
export function focusMap(p, json, fallback = 0.5) {
  const ids = new Set(allShots(p).map(s => s.id)), map = {}, warnings = []
  if (json != null && (typeof json !== 'object' || Array.isArray(json))) throw new Error('studio/vertical.json must map a shot id to a number from 0 to 1')
  for (const [id, x] of Object.entries(json ?? {})) {
    if (!(typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1)) throw new Error(`studio/vertical.json: ${id} must be a number from 0 to 1`)
    if (!ids.has(id)) warnings.push(`studio/vertical.json: no shot "${id}"`)
    else map[id] = x
  }
  return { focus: id => map[id] ?? fallback, warnings }
}

// The crop filter: a 9:16 window of the picture (inside any letterbox bars) that moves at each cut, scaled to 1080x1920.
export function verticalFilter({ width, height }, p, focus, duration = p.duration) {
  const bar = p.letterbox ? Math.max(0, Math.round((height - width / p.letterbox) / 2)) : 0
  const h = height - 2 * bar, w = Math.min(width, Math.round((h * 9) / 16 / 2) * 2)
  const spans = []
  for (const s of allShots(p).filter(s => s.abs < duration)) {
    const x = Math.round(Math.min(Math.max(focus(s.id) * width - w / 2, 0), width - w))
    if (spans.length && spans.at(-1).x === x) spans.at(-1).end = s.abs + s.length
    else spans.push({ end: s.abs + s.length, x })
  }
  if (!spans.length) spans.push({ end: duration, x: Math.round((width - w) / 2) })
  const expr = spans.reduceRight((acc, s, i) => (i === spans.length - 1 ? String(s.x) : `if(lt(t,${s.end.toFixed(3)}),${s.x},${acc})`), '')
  return { bar, w, h, spans, filter: `crop=w=${w}:h=${h}:x='${expr}':y=${bar},scale=1080:1920:flags=lanczos,setsar=1` }
}

async function vertical(p, src, info, opts, log) {
  if (Math.abs(info.width / info.height - 16 / 9) > 0.02) throw new Error(`vertical expects a 16:9 export; ${path.basename(src)} is ${info.width}x${info.height}`)
  const fallback = opts.focus === undefined ? 0.5 : flagNumber(opts.focus, 'focus', 0, 1)
  const jsonFile = path.join(p.dir, 'studio', 'vertical.json')
  let json = null
  if (await exists(jsonFile)) {
    try { json = JSON.parse(await readFile(jsonFile, 'utf8')) } catch (error) { throw new Error(`studio/vertical.json: ${error.message}`) }
  }
  const { focus, warnings } = focusMap(p, json, fallback)
  for (const w of warnings) log(`! ${w}`)
  const vf = verticalFilter(info, p, focus, info.duration)
  const pp = paths(p)
  await ensure(pp.out, pp.work)
  const stem = await freeStem(pp.out, `${slug(path.basename(src, path.extname(src)))}.vertical`, ['.mp4'])
  const part = path.join(pp.work, 'deliver-vertical.mp4'), out = path.join(pp.out, stem + '.mp4')
  await run('ffmpeg', ['-y', '-v', 'error', '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', vf.filter,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', part], { quiet: true })
  await rename(part, out)
  log(`window ${vf.w}x${vf.h} of ${info.width}x${info.height}${vf.bar ? ` (letterbox bars of ${vf.bar} px dropped)` : ''}, scaled x${(1920 / vf.h).toFixed(2)}: a draft; footage captured for 9:16 will be sharper`)
  const texts = textRanges(p, await readVoices(p)).filter(r => r.from < info.duration)
  const baked = texts.filter(r => r.title).map(r => `${r.title.text} (${Math.max(0, r.from + 0.3).toFixed(1)}s)`)
  if (baked.length) log(`! titles baked into the export get cropped: ${baked.join(', ')}. Re-compose the titles for 9:16 before publishing`)
  if (texts.some(r => r.what === 'captions')) log('! burned-in captions are cropped too; captions for the vertical cut must sit inside the safe zone')
  log(`9:16 safe zone (1080x1920): keep text clear of the top ${VERTICAL_SAFE.top} px, bottom ${VERTICAL_SAFE.bottom} px, left ${VERTICAL_SAFE.left} px, right ${VERTICAL_SAFE.right} px`)
  log('per-shot framing: --focus 0..1 for all, or studio/vertical.json { "<shot id>": 0.3 }; open a hook in the first second')
  log(`✓ ${out}`)
  return { ok: true, out, spans: vf.spans }
}

// ---------- Thumbnail candidates ----------

// Mean luma, contrast (luma spread), saturation and sharpness (variance of the Laplacian) of an RGB24 frame, rows top..bottom.
export function frameStats(buf, w, h, top = 0, bottom = h) {
  const rows = bottom - top, n = rows * w, Y = new Float32Array(n)
  let sum = 0, sat = 0
  for (let r = 0; r < rows; r++) for (let c = 0; c < w; c++) {
    const i = ((r + top) * w + c) * 3, R = buf[i], G = buf[i + 1], B = buf[i + 2]
    const y = 0.299 * R + 0.587 * G + 0.114 * B
    Y[r * w + c] = y
    sum += y
    const mx = Math.max(R, G, B)
    sat += mx ? (mx - Math.min(R, G, B)) / mx : 0
  }
  const mean = sum / n
  let v = 0
  for (const y of Y) v += (y - mean) ** 2
  let l1 = 0, l2 = 0, k = 0
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < w - 1; c++) {
    const i = r * w + c, l = 4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - w] - Y[i + w]
    l1 += l; l2 += l * l; k++
  }
  return { luma: mean, contrast: Math.sqrt(v / n), saturation: sat / n, sharpness: k ? l2 / k - (l1 / k) ** 2 : 0 }
}

// Black, white/flash and flat frames are no thumbnail. neighbours: mean luma of the samples before and after.
export function rejectReason(st, prev, next) {
  if (st.luma < 24) return 'black'
  if (st.luma > 225) return 'white'
  if (st.contrast < 10) return 'flat'
  const around = [prev, next].filter(x => x != null)
  if (around.length && st.luma - Math.min(...around) > 50) return 'flash'
  return null
}

// Score by rank (sharpness 50 %, contrast 30 %, saturation 20 %, staged shots less), best frame per shot, one per segment first, then other shots.
export function pickThumbs(cands, count = 5) {
  const ok = cands.filter(c => !c.reject)
  const ranker = key => {
    const sorted = ok.map(c => c[key]).sort((a, b) => a - b)
    return v => (sorted.length > 1 ? sorted.lastIndexOf(v) / (sorted.length - 1) : 1)
  }
  const rs = ranker('sharpness'), rc = ranker('contrast'), ra = ranker('saturation')
  const best = new Map()
  for (const c of ok) {
    // Staged shots (in_game: false) can't stand for the game on Roblox, so they only win when clearly better.
    const score = 0.5 * rs(c.sharpness) + 0.3 * rc(c.contrast) + 0.2 * ra(c.saturation) - (c.inGame === false ? 0.15 : 0)
    if (!best.has(c.shot) || score > best.get(c.shot).score) best.set(c.shot, { ...c, score: round(score) })
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score || a.t - b.t)
  const chosen = [], segs = new Set()
  for (const c of list) if (chosen.length < count && !segs.has(c.segment)) { chosen.push(c); segs.add(c.segment) }
  for (const c of list) if (chosen.length < count && !chosen.includes(c)) chosen.push(c)
  return chosen.sort((a, b) => b.score - a.score)
}

const SW = 256, SH = 144, SFPS = 3

async function thumbs(p, src, info, opts, log) {
  if (Math.abs(info.width / info.height - 16 / 9) > 0.02) throw new Error(`thumbs expects a 16:9 export; ${path.basename(src)} is ${info.width}x${info.height}`)
  const pp = paths(p)
  await ensure(pp.out, pp.work)
  const bar = p.letterbox ? Math.max(0, Math.round((info.height - info.width / p.letterbox) / 2)) : 0
  // One small pass over the film: SFPS frames a second at SWxSH, raw RGB.
  const raw = path.join(pp.work, 'deliver-thumbs.rgb')
  await run('ffmpeg', ['-y', '-v', 'error', '-i', src, '-vf', `fps=${SFPS},scale=${SW}:${SH},format=rgb24`, '-f', 'rawvideo', raw], { quiet: true })
  const buf = await readFile(raw)
  await rm(raw, { force: true })
  const size = SW * SH * 3, frames = Math.floor(buf.length / size)
  const top = Math.min(SH / 2 - 1, Math.ceil((bar / info.height) * SH) + 1), bottom = SH - top
  const stats = Array.from({ length: frames }, (_, i) => frameStats(buf.subarray(i * size, (i + 1) * size), SW, SH, bar ? top : 0, bar ? bottom : SH))
  const texts = textRanges(p, await readVoices(p))
  const onText = t => texts.some(r => t >= r.from && t <= r.to)
  const cands = []
  for (const s of allShots(p)) {
    if (s.source !== 'scene' && s.source !== 'file') continue
    const a = s.abs + 0.25 * s.length, b = s.abs + 0.75 * s.length
    let idx = []
    for (let i = Math.ceil(a * SFPS); i <= Math.floor(b * SFPS) && i < frames; i++) idx.push(i)
    if (!idx.length) { const i = Math.round((s.abs + s.length / 2) * SFPS); if (i < frames && i / SFPS >= s.abs && i / SFPS < s.abs + s.length) idx = [i] }
    for (const i of idx) {
      const t = i / SFPS
      if (onText(t)) continue
      cands.push({ t: round(t), shot: s.id, segment: s.segment, inGame: s.inGame, ...stats[i], reject: rejectReason(stats[i], stats[i - 1]?.luma, stats[i + 1]?.luma) })
    }
  }
  const chosen = pickThumbs(cands, 5)
  if (!chosen.length) { log('✗ no usable frame: every sampled frame is black, white, flat or has text on it'); return { ok: false, thumbs: [] } }
  const stem = await freeStem(pp.out, slug(path.basename(src, path.extname(src))), [...[1, 2, 3, 4, 5].map(i => `.thumb-${i}.png`), '.thumbs.jpg'])
  // Letterboxed films: take a 16:9 window inside the bars so the thumbnail has none.
  const ph = info.height - 2 * bar, pw = Math.min(info.width, Math.round((ph * 16) / 9 / 2) * 2)
  const crop = bar ? `crop=${pw}:${ph}:${Math.round((info.width - pw) / 2)}:${bar},` : ''
  const files = []
  for (const [i, c] of chosen.entries()) {
    const part = path.join(pp.work, `deliver-thumb-${i + 1}.png`), out = path.join(pp.out, `${stem}.thumb-${i + 1}.png`)
    await run('ffmpeg', ['-y', '-v', 'error', '-ss', c.t.toFixed(3), '-i', src, '-frames:v', '1', '-vf', `${crop}scale=1920:1080:flags=lanczos,setsar=1`, part], { quiet: true })
    await rename(part, out)
    files.push(out)
  }
  // Contact sheet: the candidates at 384x216 over the same frames at 168x94, the size a phone shows them.
  const k = files.length, sheetPart = path.join(pp.work, 'deliver-thumbs.jpg'), sheet = path.join(pp.out, `${stem}.thumbs.jpg`)
  const g = files.map((_, i) => `[${i}:v]split=2[a${i}][b${i}];[a${i}]scale=384:216[t${i}];[b${i}]scale=168:94,pad=384:120:108:13[s${i}]`)
  const row = (x, name) => (k > 1 ? `${files.map((_, i) => `[${x}${i}]`).join('')}hstack=inputs=${k}[${name}]` : `[${x}0]null[${name}]`)
  await run('ffmpeg', ['-y', '-v', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', [...g, row('t', 'top'), row('s', 'bot'), '[top][bot]vstack=inputs=2[out]'].join(';'), '-map', '[out]', '-frames:v', '1', '-q:v', '3', sheetPart], { quiet: true })
  await rename(sheetPart, sheet)
  for (const [i, c] of chosen.entries()) log(`  thumb-${i + 1}: ${c.t}s, shot ${c.shot} (${c.segment})${c.inGame ? '' : ', in_game: false: YouTube only, not Roblox'}`)
  if (bar) log(`letterbox removed: a 16:9 window inside the bars, scaled x${(1080 / ph).toFixed(2)}; re-render the chosen frame from the source for the final`)
  if (chosen.length < 5) log(`! only ${chosen.length} distinct shot(s) gave a usable frame`)
  log('thumbnail rules: one clear subject; add 4 words at most later; it must read at 168x94 (bottom row of the sheet); keep text off the bottom 15 % (Roblox puts its own info there); 2-5 visually different ones for Roblox personalization')
  log(`✓ ${files.length} candidates and ${sheet}`)
  return { ok: true, thumbs: files, sheet, chosen }
}

export async function deliver(kind, dir, { from, fromSec, length, focus, force = false, log = () => {} } = {}) {
  if (!DELIVERABLES.includes(kind)) throw new Error(`trailer deliver <kind>: one of ${DELIVERABLES.join(', ')}`)
  const p = await loadProject(dir)
  if (p.errors.length) throw new Error(`trailer.yaml has errors (trailer validate):\n${p.errors.join('\n')}`)
  const src = await findSource(p, from)
  const info = await probeVideo(src)
  const rel = path.relative(process.cwd(), src)
  log(`from ${rel && !rel.startsWith('..') ? rel : src} (${info.width}x${info.height}, ${info.duration.toFixed(1)} s)`)
  if (Math.abs(info.duration - p.duration) > 0.5) log(`! the export is ${info.duration.toFixed(1)} s but trailer.yaml plans ${p.duration} s: shot times come from trailer.yaml, so check the result (hand edits on the timeline move shots)`)
  const opts = { fromSec, length, focus, force }
  if (kind === 'roblox-preview') return robloxPreview(p, src, info, opts, log)
  if (kind === 'vertical') return vertical(p, src, info, opts, log)
  return thumbs(p, src, info, opts, log)
}
