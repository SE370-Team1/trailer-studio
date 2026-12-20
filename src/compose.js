import { copyFile, link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_ROOT, probeDuration } from './exec.js'
import { paths, ensure } from './paths.js'
import { filmCaptions } from './captions.js'
import { shotFile, shotMedia } from './capture.js'
import { FONTS_DIR, font, fontFace, fitSize, typed, upper } from './fonts.js'
import { GENRES } from './genres.js'
import { grading } from './looks.js'
import { canonical, changes, merge } from './merge.js'
import { kitSounds } from './orchestra.js'
import { measure, pcm } from './sound.js'

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const n = x => +Number(x).toFixed(3)
const safe = id => String(id).replace(/[^a-z0-9_-]/gi, '-')

async function place(src, dest) {
  await mkdir(path.dirname(dest), { recursive: true })
  await rm(dest, { force: true })
  await link(src, dest).catch(() => copyFile(src, dest))
}

// The film as an editable timeline in .trailer/hf: every shot, title, veil, caption block, voice line, sound and the
// music is its own clip on index.html, so each can be moved, trimmed, split, muted or graded by hand.
// Hand edits survive a new compose. index.html is merged clip by clip (src/merge.js) against the copy of what was
// last written (.trailer/compose-base.html). Title and caption files are kept whole when they were edited; their new
// version goes to .trailer/compose-pending/. reset: true (or a list of clip or file names) takes the script's version.
const GEN = '.trailer-generated.json'
const LAYOUT = 2
export const LANES = { shots: 0, fx: 1, letterbox: 2, titles: 3, captions: 4, tags: 5, voice: 6, music: 7, sfx: 8 }
const basePath = hf => path.join(path.dirname(hf), 'compose-base.html')
const readGen = async hf => {
  const g = JSON.parse(await readFile(path.join(hf, GEN), 'utf8').catch(() => '{}'))
  return g.layout === LAYOUT ? g : { layout: Object.keys(g).length ? 1 : 0, files: {} }
}

// What a person changed on the timeline: clip ids, and edited title or caption files.
export async function editedFiles(hf) {
  const gen = await readGen(hf)
  const out = []
  const [base, mine] = await Promise.all([readFile(basePath(hf), 'utf8').catch(() => null), readFile(path.join(hf, 'index.html'), 'utf8').catch(() => null)])
  if (base && mine && canonical(base) !== canonical(mine)) {
    const c = changes(base, mine)
    out.push(...(c.length ? c.map(x => x.id) : ['index.html']))
  }
  for (const [rel, text] of Object.entries(gen.files)) {
    const now = await readFile(path.join(hf, rel), 'utf8').catch(() => null)
    if (now !== null && canonical(now) !== text) out.push(rel)
  }
  return out
}

export async function compose(p, voices, { log = () => {}, reset = false } = {}) {
  const pp = paths(p)
  const hf = pp.hf
  let gen = await readGen(hf)
  if (gen.layout === 1) {
    // Projects made before the clip timeline: one scene file per segment. Set it aside whole; nothing in it is lost.
    const old = path.join(pp.work, `hf-old-${Date.now()}`)
    await rename(hf, old)
    log(`! the timeline now has one clip per shot, title and sound; the earlier version is in ${path.relative(p.dir, old)}`)
    gen = { layout: LAYOUT, files: {} }
  }
  const resets = name => reset === true || (Array.isArray(reset) && reset.includes(name))
  const pending = path.join(pp.work, 'compose-pending')
  await rm(pending, { recursive: true, force: true })
  const files = {}, kept = []
  const put = async (rel, text) => {
    const now = await readFile(path.join(hf, rel), 'utf8').catch(() => null)
    const edited = now !== null && gen.files[rel] !== undefined && canonical(now) !== gen.files[rel] && !resets(rel)
    const to = path.join(edited ? pending : hf, rel)
    await ensure(path.dirname(to))
    await writeFile(to, text)
    files[rel] = edited ? gen.files[rel] : canonical(text)
    if (edited) kept.push(rel)
  }
  // Only the folders compose fills are cleared, so assets added in the editor stay.
  for (const sub of ['assets/shots', 'assets/audio', 'assets/vendor', 'assets/brand']) await rm(path.join(hf, sub), { recursive: true, force: true })
  await ensure(path.join(hf, 'compositions'), path.join(hf, 'assets'))
  await place(path.join(STUDIO_ROOT, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), path.join(hf, 'assets', 'vendor', 'gsap.min.js'))
  let logo = null
  if (p.brand.logo) {
    const src = path.resolve(p.dir, p.brand.logo)
    logo = `assets/brand/logo${path.extname(src)}`
    await place(src, path.join(hf, logo))
  }
  if (p.brand.display_file) await place(path.resolve(p.dir, p.brand.display_file), path.join(hf, displayFont(p)))
  for (const f of new Set([p.brand.font, p.brand.display, ...p.segments.flatMap(s => s.titles.map(t => t.font))])) {
    const file = font(f)?.file
    if (file) await place(path.join(FONTS_DIR, file), path.join(hf, 'assets', 'brand', file))
  }
  const media = {}
  for (const s of p.segments) for (const shot of s.shots) {
    media[shot.id] = await shotMedia(p, shot)
    await place(shotFile(p, shot), path.join(hf, 'assets', 'shots', `${shot.id}.mp4`))
  }
  const stemLayout = stemSlots(p.stems ?? [], gen.stemFiles)
  const audio = await soundClips(p, voices, stemLayout.slots)
  for (const a of audio) await place(a.file, path.join(hf, a.src))

  for (const s of p.segments) {
    for (const [i, t] of s.titles.entries()) await put(`compositions/${titleId(s, i)}.html`, titleHTML(p, t, titleId(s, i), logo))
    for (const v of veils(s)) await put(`compositions/${v.id}.html`, veilHTML(p, v))
  }
  const caps = p.captions === false ? [] : captionBlocks(p, voices)
  for (const c of caps) await put(`compositions/${c.id}.html`, captionsHTML(p, c))

  const next = indexHTML(p, { media, audio, captions: caps })
  const index = path.join(hf, 'index.html')
  const [base, mine] = await Promise.all([readFile(basePath(hf), 'utf8').catch(() => null), readFile(index, 'utf8').catch(() => null)])
  let text = next
  if (base && mine && reset !== true && canonical(base) !== canonical(mine)) {
    // A clip named in reset goes back to the script's version: pretend it was never touched.
    const r = merge(base, mine, next)
    text = Array.isArray(reset) && reset.length ? merge(next, merge(base, mine, next).html, next).html : r.html
    kept.push(...r.kept)
    if (r.dropped.length) log(`! the script no longer has ${r.dropped.join(', ')}, so your edits to ${r.dropped.length > 1 ? 'them' : 'it'} are gone too`)
  }
  await writeFile(index, text)
  await writeFile(basePath(hf), next)
  // Generated files the plan no longer has are removed, unless they were edited.
  for (const rel of Object.keys(gen.files)) if (!(rel in files)) {
    const now = await readFile(path.join(hf, rel), 'utf8').catch(() => null)
    if (now !== null && canonical(now) === gen.files[rel]) await rm(path.join(hf, rel), { force: true })
  }
  await writeFile(path.join(hf, GEN), JSON.stringify({ layout: LAYOUT, files, stemFiles: stemLayout.files }, null, 1))
  if (kept.length) log(`! kept your timeline edits: ${[...new Set(kept)].join(', ')}. Compose with reset to drop them.`)
  const hfjson = path.join(hf, 'hyperframes.json')
  await readFile(hfjson).catch(() => writeFile(hfjson, JSON.stringify({ name: p.title }, null, 2) + '\n'))
  log(`timeline: ${p.segments.reduce((a, s) => a + s.shots.length, 0)} shots, ${p.segments.reduce((a, s) => a + s.titles.length, 0)} titles, ${audio.length} sounds, ${caps.length} caption blocks, ${p.duration}s`)
  return hf
}

const dims = p => `data-width="${p.width}" data-height="${p.height}"`
const titleId = (s, i) => `title-${safe(s.id)}${i ? `-${i + 1}` : ''}`

// ---------- sound ----------
// Keep clip IDs and staged file names tied to the source, not its current place in YAML.
// An existing timeline without this table starts with its original stem-1, stem-2, ... IDs.
function stemSlots(stems, previous = []) {
  const files = previous.map(entry => typeof entry === 'string' ? { file: entry } : entry)
  const keys = stems.map(st => ({ file: path.normalize(st.file), ...(st.name && { name: st.name.trim().normalize('NFC').toLowerCase() }) }))
  const used = new Set(), slots = []
  // A named lane can get a new WAV; claim its name before matching older, filename-only lanes.
  for (const field of ['name', 'file']) for (const [i, key] of keys.entries()) {
    if (slots[i] || !key[field]) continue
    const pos = files.findIndex((entry, j) => !used.has(j) && entry[field] === key[field])
    if (pos >= 0) { slots[i] = pos + 1; used.add(pos) }
  }
  for (const [i, key] of keys.entries()) {
    slots[i] ??= files.length + 1
    files[slots[i] - 1] = key
  }
  return { slots, files }
}

// Every sound as a clip: where its file plays from, when, how loud. Nothing is mixed down until export.
export async function soundClips(p, voices, slots = stemSlots(p.stems ?? []).slots) {
  const out = []
  const lengthOf = file => probeDuration(file).catch(() => 0)
  for (const s of p.segments) {
    const v = s.vo && voices[s.id]
    if (v) out.push({ id: `vo-${safe(s.id)}`, segment: s.id, kind: 'voice', file: v.file, src: `assets/audio/vo-${safe(s.id)}${path.extname(v.file)}`, start: s.start + s.vo.at, duration: v.duration, volume: 1 })
  }
  if (p.music?.file) {
    const file = path.resolve(p.dir, p.music.file)
    const length = (await lengthOf(file)) || p.duration + p.music.offset
    const duration = Math.min(p.duration, length - p.music.offset)
    const points = duckPoints(p, out.filter(x => x.kind === 'voice'), duration)
    if (duration > 0) out.push({ id: 'music', kind: 'music', file, src: `assets/audio/music${path.extname(file)}`, start: 0, duration, from: p.music.offset, volume: p.music.volume, fadeOut: Math.min(p.music.generated ? 1 : 3, duration / 4), points })
  }
  // GarageBand bounces stay on separate lanes. Timeline placement and source trim are independent.
  for (const [i, st] of (p.stems ?? []).entries()) {
    const file = path.resolve(p.dir, st.file)
    const start = st.at ?? 0
    const duration = Math.min(p.duration - start, (await lengthOf(file)) - st.offset, st.duration ?? Infinity)
    const id = `stem-${slots[i]}`
    const name = st.label?.trim() || st.name?.trim() || path.parse(st.file).name.replace(/[_-]+/g, ' ').trim() || id
    if (duration > 0.02) out.push({ id, kind: 'stem', name, file, src: `assets/audio/${id}${path.extname(file)}`, start, duration, from: st.offset, volume: st.volume, muted: st.mute === true, stemSlot: slots[i], role: st.role })
  }
  const quiet = p.segments.flatMap(s => s.shots.filter(x => x.silence).map(x => s.start + x.start))
  const kit = p.segments.some(s => s.sfx.some(x => x.kit)) ? await kitSounds() : {}
  for (const s of p.segments) for (const [i, x] of s.sfx.entries()) {
    const k = x.kit ? kit[x.kit] : null
    if (x.kit && !k) throw new Error(`segments[${s.id}].sfx: the kit has no sound "${x.kit}" (trailer sfx setup)`)
    const file = k ? k.file : path.resolve(p.dir, x.file)
    const length = await lengthOf(file)
    // align hit: the loud moment lands on "at"; a riser that would begin before the film loses its quiet start.
    const hit = x.align !== 'hit' ? 0 : k ? k.hitAt ?? 0 : measure(await pcm(file)).peakAt
    const start = s.start + x.at - hit, from = Math.max(0, -start)
    let duration = Math.min(length - from, p.duration - Math.max(0, start)), fadeOut
    // A tail that would ring through a moment of silence is taken away as the silence starts.
    for (const q of quiet) if (start < q - 0.05 && start + from + duration > q + 0.35) { duration = q + 0.35 - Math.max(0, start); fadeOut = Math.min(0.4, duration) }
    if (duration > 0.02) out.push({ id: `sfx-${safe(s.id)}-${i + 1}`, segment: s.id, kind: 'sfx', name: x.kit ?? path.basename(x.file), file, src: `assets/audio/${k ? `kit-${x.kit}` : `sfx-${safe(s.id)}-${i + 1}`}${path.extname(file)}`, start: Math.max(0, start), duration, from, volume: x.volume, fadeOut })
  }
  return out
}

// Volume envelope for the music: it steps back under each voice line, and stops dead in a shot marked silence.
export function duckPoints(p, lines, duration) {
  const dips = []
  if (p.music.duck !== false) for (const l of lines) {
    const last = dips.at(-1)
    if (last && l.start - last.b < 1.2) last.b = l.start + l.duration
    else dips.push({ a: l.start, b: l.start + l.duration, v: 0.36, down: 0.3, up: 0.7 })
  }
  if (!p.music.generated) for (const s of p.segments) for (const sh of s.shots) if (sh.silence) dips.push({ a: s.start + sh.start, b: s.start + sh.start + sh.length, v: 0, down: 0.04, up: 0.01 })
  if (!dips.length) return null
  const level = t => Math.min(...dips.map(d => (t >= d.a && t <= d.b ? d.v : t > d.a - d.down && t < d.a ? d.v + (1 - d.v) * (d.a - t) / d.down : t > d.b && t < d.b + d.up ? d.v + (1 - d.v) * (t - d.b) / d.up : 1)))
  const times = [...new Set([0, duration, ...dips.flatMap(d => [d.a - d.down, d.a, d.b, d.b + d.up])].map(n))].filter(t => t >= 0 && t <= duration).sort((a, b) => a - b)
  return times.map(t => ({ t, v: n(level(t)) }))
}

// Clips that overlap need lanes of their own.
function lanes(items, first) {
  const ends = []
  return items.map(x => {
    let i = ends.findIndex(e => e <= x.start + 1e-6)
    if (i < 0) i = ends.push(0) - 1
    ends[i] = x.start + x.duration
    return first + i
  })
}

// ---------- index: the timeline ----------
export function indexHTML(p, { media = {}, audio = [], captions = [] } = {}) {
  const out = []
  const host = (id, start, length, lane, kind, z, segment) => `      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-segment="${esc(segment)}" data-start="${n(start)}" data-duration="${n(length)}" data-track-index="${lane}" data-track-kind="${kind}" ${dims(p)} style="z-index: ${z}"></div>`
  // A clip ends exactly where the next one starts, after rounding: a thousandth of overlap would put it on a second row.
  const starts = [...p.segments.flatMap(s => s.shots.map(x => n(s.start + x.start))), n(p.duration)]
  const slot = new Map()
  let k = 0
  for (const s of p.segments) for (const shot of s.shots) {
    const from = starts[k++], length = n(starts[k] - from)
    slot.set(shot, `data-start="${from}" data-duration="${length}"`)
    const m = media[shot.id] ?? { in: 0, rate: 1 }
    const g = shot.source === 'black' ? null : grading(shot.look)
    out.push(`      <video id="shot-${safe(shot.id)}" class="clip shot" src="assets/shots/${shot.id}.mp4" muted playsinline data-segment="${esc(s.id)}" ${slot.get(shot)}${m.in ? ` data-media-start="${n(m.in)}"` : ''}${m.rate !== 1 ? ` data-playback-rate="${n(m.rate)}"` : ''} data-track-index="${LANES.shots}"${g ? ` data-color-grading="${esc(g)}"` : ''} style="z-index: 1"></video>`)
  }
  for (const s of p.segments) for (const v of veils(s)) out.push(host(v.id, v.start, v.length, LANES.fx, 'graphics', 5, s.id))
  if (p.letterbox) out.push(`      <div id="letterbox" class="clip letterbox" data-start="0" data-duration="${n(p.duration)}" data-track-index="${LANES.letterbox}" style="z-index: 6"><div class="bar-top"></div><div class="bar-bottom"></div></div>`)
  for (const s of p.segments) for (const [i, t] of s.titles.entries()) out.push(host(titleId(s, i), s.start + t.at, t.length, LANES.titles, 'graphics', 10 + i, s.id))
  for (const c of captions) out.push(host(c.id, c.start, c.length, LANES.captions, 'captions', 20, c.segment))
  for (const s of p.segments) for (const shot of s.shots) if (shot.source === 'placeholder') out.push(`      <div id="tag-${safe(shot.id)}" class="clip placeholder" data-segment="${esc(s.id)}" ${slot.get(shot)} data-track-index="${LANES.tags}" data-layout-ignore style="z-index: 30"><span>PLACEHOLDER · ${esc(shot.label)}</span></div>`)
  // Reserve the whole row for each instrument, even after a short stem ends.
  const stems = audio.filter(a => a.kind === 'stem').sort((a, b) => (a.stemSlot ?? 0) - (b.stemSlot ?? 0))
  const sfx = audio.filter(a => a.kind === 'sfx').sort((a, b) => a.start - b.start)
  const sfxRows = lanes(sfx, LANES.sfx + stems.length)
  const rows = new Map([...stems.map((a, i) => [a, LANES.sfx + i]), ...sfx.map((a, i) => [a, sfxRows[i]])])
  for (const a of audio) {
    const lane = a.kind === 'voice' ? LANES.voice : a.kind === 'music' ? LANES.music : rows.get(a)
    const auto = a.points ? ` data-automation="${esc(JSON.stringify({ version: 1, lanes: [{ target: 'volume', points: a.points }] }))}"` : ''
    const label = a.kind === 'stem' && a.name ? ` data-timeline-label="${esc(a.name)}"` : ''
    const role = a.kind === 'stem' && a.role ? ` data-audio-role="${esc(a.role)}"` : ''
    out.push(`      <audio id="${a.id}" class="clip" src="${esc(a.src)}"${a.segment ? ` data-segment="${esc(a.segment)}"` : ''} data-start="${n(a.start)}" data-duration="${n(a.duration)}"${a.from ? ` data-media-start="${n(a.from)}"` : ''} data-track-index="${lane}" data-volume="${n(a.volume)}"${a.fadeOut ? ` data-fade-out="${n(a.fadeOut)}"` : ''}${auto}${label}${role}${a.muted ? ' muted' : ''}></audio>`)
  }
  const bar = p.letterbox ? Math.round((p.height - p.width / p.letterbox) / 2) : 0
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${p.width}, height=${p.height}" />
    <title>${esc(p.title)}</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${p.width}px; height: ${p.height}px; overflow: hidden; background: #000; }
      #root { position: relative; width: ${p.width}px; height: ${p.height}px; overflow: hidden; background: #000; }
      .shot { position: absolute; left: 0; top: 0; width: ${p.width}px; height: ${p.height}px; object-fit: cover; }
      .letterbox { position: absolute; left: 0; top: 0; width: ${p.width}px; height: ${p.height}px; pointer-events: none; }
      .bar-top, .bar-bottom { position: absolute; left: 0; right: 0; height: ${bar}px; background: #000; }
      .bar-top { top: 0; } .bar-bottom { bottom: 0; }
      .placeholder { position: absolute; left: 40px; top: ${bar + 40}px; }
      .placeholder span { font: 600 22px "JetBrains Mono", monospace; color: #fff; background: rgba(0, 0, 0, 0.55); padding: 6px 12px; border: 1px dashed rgba(255, 255, 255, 0.5); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${n(p.duration)}" data-fps="${p.fps}" ${dims(p)}>
${out.join('\n')}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`
}

const scene = (p, id, length, css, body, motion) => `<template>
  <style>
${css}
  </style>
  <div id="root" data-composition-id="${id}" ${dims(p)}>
${body}
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
${motion}
      tl.set({}, {}, ${n(length)});
      window.__timelines = window.__timelines || {};
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`

// ---------- veils: a segment opens out of white or black, or ends in it ----------
export function veils(s) {
  const out = []
  if (s.transition !== 'cut') out.push({ id: `fx-${safe(s.id)}-in`, start: s.start, length: Math.min(s.duration, s.transition === 'flash' ? 0.3 : 0.7), tone: s.transition === 'fade' ? '#000' : '#fff', from: 1, to: 0, ease: 'power2.out' })
  if (s.out) { const length = Math.min(0.8, s.duration / 2); out.push({ id: `fx-${safe(s.id)}-out`, start: s.start + s.duration - length, length, tone: s.out === 'white' ? '#fff' : '#000', from: 0, to: 1, ease: 'power2.in' }) }
  return out
}
const veilHTML = (p, v) => scene(p, v.id, v.length, `    #root { position: absolute; inset: 0; pointer-events: none; }
    .veil { position: absolute; inset: 0; background: ${v.tone}; }`, `    <div id="${v.id}-veil" class="veil"></div>`, `      tl.fromTo("#${v.id}-veil", { opacity: ${v.from} }, { opacity: ${v.to}, duration: ${n(v.length)}, ease: "${v.ease}" }, 0);`)

// ---------- titles ----------
// How a genre inks its letters, on top of its font.
const INK = {
  outline: '-webkit-text-stroke: 0.07em #15141c; paint-order: stroke fill; text-shadow: 0 0.07em 0 #15141c, 0 0.12em 0.2em rgba(0, 0, 0, 0.5);',
  glow: 'text-shadow: 0 0 0.12em var(--brand), 0 0 0.5em var(--brand), 0 4px 30px rgba(0, 0, 0, 0.6);',
  metal: 'background: linear-gradient(180deg, #fffaf0 12%, var(--brand) 58%, #6b4a1c 100%); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; filter: drop-shadow(0 4px 14px rgba(0, 0, 0, 0.75));',
}
const GENRE_INK = { battlegrounds: 'outline', simulator: 'outline', obby: 'outline', scifi: 'glow', rpg: 'metal' }
// [share of frame height, usable width, letter spacing, wraps, face the share was tuned for]
const SIZES = { impact: [0.17, 0.8, 0, true, 'Oswald'], feature: [0.085, 0.6, 0, true, 'Oswald'], cta: [0.09, 0.74, 0, true, 'Oswald'], card: [0.2, 0.86, 0.04, true, 'League Gothic'], slam: [0.5, 0.92, 0, false, 'League Gothic'], chapter: [0.05, 0.5, 0.25, false, 'League Gothic'], logo: [0.22, 0.86, 0.03, true, 'League Gothic'], type: [0.062, 0.72, 0.02, true, 'Oswald'] }

function titleMarkup(t, id, logo, p) {
  const open = cls => `    <div id="${id}" class="clip title ${cls}${t.place ? ` at-${t.place}` : ''}" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="0" style="z-index: 20">`
  const sub = t.sub ? `<div class="sub">${esc(t.sub)}</div>` : ''
  if (t.style === 'type') {
    return `${open('type')}
      <div class="title-inner"><div class="text">${[...t.text].map(c => (c === '\n' ? '<br />' : `<span class="ch">${esc(c)}</span>`)).join('')}<span class="caret"></span></div></div>
    </div>`
  }
  if (t.style === 'card' || t.style === 'slam') {
    return `${open(t.style)}
      <div class="title-inner"><div class="text">${esc(t.text)}</div>${t.style === 'card' ? sub : ''}</div>
    </div>`
  }
  if (t.style === 'chapter') {
    return `${open('chapter')}
      ${t.echo ? `<div class="echo">${esc(t.echo)}</div>` : ''}
      <div class="title-inner"><div class="row"><span class="rule"></span><div class="text">${esc(t.text)}</div><span class="rule"></span></div>${sub}</div>
    </div>`
  }
  if (t.style === 'logo') {
    return `${open('logo')}
      <div class="title-inner">${logo ? `<img class="logo-img" src="${logo}" alt="${esc(t.text || p.title)}" />` : `<div class="text">${esc(t.text || p.title)}</div>`}${sub}</div>
    </div>`
  }
  if (t.style === 'cta') {
    return `    <div id="${id}" class="clip title cta" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="0" style="z-index: 20">
      <div class="cta-back"></div>
      <div class="title-inner">
        ${logo ? `<img class="logo" src="${logo}" alt="" />` : ''}
        <div class="text">${esc(t.text || p.brand.cta)}</div>
        ${p.brand.url ? `<div class="url">${esc(p.brand.url)}</div>` : ''}
      </div>
    </div>`
  }
  return `    <div id="${id}" class="clip title ${t.style}${t.place ? ` at-${t.place}` : ''}" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="0" style="z-index: 20">
      <div class="title-inner">${t.style === 'feature' ? '<div class="bar"></div>' : ''}
        ${t.kicker ? `<div class="kicker">${esc(t.kicker)}</div>` : ''}
        <div class="text">${esc(t.text)}</div>
        ${sub}
      </div>
    </div>`
}

function titleMotion(t, id) {
  const sel = `#${id} .title-inner`
  const end = n(t.at + t.length - 0.3)
  if (t.style === 'type') {
    const step = Math.min(0.06, Math.max(0.02, (t.length * 0.5) / Math.max(1, t.text.length)))
    return `      tl.fromTo("#${id} .ch", { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: ${n(step)} }, ${n(t.at + 0.1)});
      tl.fromTo("${sel}", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.in", immediateRender: false }, ${Math.max(n(t.at + 0.5), end)});`
  }
  if (t.style === 'card') {
    return `      tl.fromTo("${sel}", { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power2.out" }, ${n(t.at)});
      tl.fromTo("${sel}", { scale: 1.08 }, { scale: 1, duration: ${n(t.length)}, ease: "none", immediateRender: false }, ${n(t.at)});
      tl.fromTo("${sel}", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.in", immediateRender: false }, ${Math.max(n(t.at + 0.7), end)});`
  }
  if (t.style === 'slam') {
    return `      tl.fromTo("${sel}", { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.12, ease: "power4.out" }, ${n(t.at)});
      tl.fromTo("${sel}", { x: 0 }, { x: 0, immediateRender: false, keyframes: [{ x: -24, duration: 0.03 }, { x: 18, duration: 0.03 }, { x: -10, duration: 0.03 }, { x: 0, duration: 0.03 }] }, ${n(t.at + 0.12)});
      tl.fromTo("${sel}", { scale: 1 }, { scale: 1.06, duration: ${n(Math.max(0.1, t.length - 0.12))}, ease: "none", immediateRender: false }, ${n(t.at + 0.12)});
      tl.set("${sel}", { opacity: 0 }, ${n(t.at + t.length - 0.02)});`
  }
  if (t.style === 'chapter') {
    return `      tl.fromTo("#${id} .echo", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 1.2, ease: "power2.out" }, ${n(t.at)});
      tl.fromTo("#${id} .rule", { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "expo.out" }, ${n(t.at + 0.1)});
      tl.fromTo("${sel}", { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 0.8, ease: "power3.out" }, ${n(t.at)});
      tl.fromTo("#${id}", { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "power2.in", immediateRender: false }, ${Math.max(n(t.at + 0.9), end)});`
  }
  if (t.style === 'logo') {
    return `      tl.fromTo("${sel}", { clipPath: "inset(0% 100% 0% 0%)", filter: "brightness(2.2)" }, { clipPath: "inset(0% 0% 0% 0%)", filter: "brightness(1)", duration: 0.9, ease: "power3.inOut" }, ${n(t.at)});
      tl.fromTo("#${id} .sub", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${n(t.at + 0.7)});
      tl.fromTo("${sel}", { opacity: 1 }, { opacity: 0, duration: 0.6, ease: "power1.in", immediateRender: false }, ${Math.max(n(t.at + 1.2), n(t.at + t.length - 0.6))});`
  }
  if (t.style === 'impact') {
    return `      tl.fromTo("${sel}", { opacity: 0, scale: 1.6, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.22, ease: "power4.out" }, ${n(t.at)});
      tl.fromTo("${sel}", { x: 0 }, { x: 0, immediateRender: false, keyframes: [{ x: -14, duration: 0.04 }, { x: 10, duration: 0.04 }, { x: -6, duration: 0.04 }, { x: 0, duration: 0.04 }] }, ${n(t.at + 0.2)});
      tl.fromTo("${sel}", { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.08, duration: 0.25, ease: "power2.in", immediateRender: false }, ${Math.max(n(t.at + 0.5), end)});`
  }
  if (t.style === 'feature') {
    return `      tl.fromTo("${sel}", { opacity: 0, x: -80 }, { opacity: 1, x: 0, duration: 0.45, ease: "expo.out" }, ${n(t.at)});
      tl.fromTo("#${id} .bar", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "expo.out" }, ${n(t.at)});
      tl.fromTo("${sel}", { opacity: 1, x: 0 }, { opacity: 0, x: -40, duration: 0.25, ease: "power2.in", immediateRender: false }, ${Math.max(n(t.at + 0.6), end)});`
  }
  return `      tl.fromTo("#${id} .cta-back", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, ${n(t.at)});
      tl.fromTo("${sel}", { opacity: 0, scale: 0.9, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: "back.out(1.6)" }, ${n(t.at + 0.15)});`
}

export function titleHTML(p, title, id, logo) {
  const t = { ...title, at: 0 }
  // Plain projects keep their two-font scheme; a genre (or a font on the title) puts the display face on every title.
  const own = t.font ?? (t.style === 'type' ? p.brand.font : p.genre || ['card', 'slam', 'chapter', 'logo'].includes(t.style) ? null : p.brand.font)
  const family = own ?? p.brand.display
  const custom = !own && p.brand.display_file
  if (!custom) Object.assign(t, { text: typed(t.text || (t.style === 'cta' ? p.brand.cta : t.text), family), ...(typeof t.echo === 'string' ? { echo: typed(t.echo, family) } : {}) })
  const fam = custom ? '"BrandDisplay", sans-serif' : `"${family}", sans-serif`
  const tcase = custom ? 'uppercase' : upper(family), bcase = upper(p.brand.font)
  const [share, width, tracking, wrap, tuned] = SIZES[t.style]
  const fit = (text, share, width, wrap, tracking) => fitSize({ text, family: custom ? tuned : family, share, reference: font(tuned).advance, width: p.width * width, height: p.height * 0.56, frame: p.height, scale: p.brand.display_scale && !(own === p.brand.font) ? p.brand.display_scale : 1, tracking, wrap })
  const big = fit(t.text || (t.style === 'cta' ? p.brand.cta : p.title), share, width, wrap, tracking)
  const echo = t.echo ? fit(t.echo, 0.44, 1.1, false, 0) : 0
  const ink = INK[GENRE_INK[p.genre]]
  const face = (p.brand.display_file ? `@font-face { font-family: "BrandDisplay"; src: url("${displayFont(p)}"); }\n    ` : '') + fontFace([family, p.brand.font])
  const css = `    ${face}#root { position: absolute; inset: 0; overflow: hidden; pointer-events: none; font-family: "${p.brand.font}", sans-serif; --brand: ${p.brand.color}; }
    .title { position: absolute; inset: 0; display: flex; pointer-events: none; }
    .title .title-inner { display: flex; flex-direction: column; }
    .text { text-wrap: balance; }${custom || !font(family)?.file ? '' : ' .title .title-inner .text { line-height: 1.08; }'}
    .impact { align-items: center; justify-content: center; }
    .impact .text { font-family: ${fam}; font-size: ${big}px; font-weight: 700; text-transform: ${tcase}; letter-spacing: -0.01em; line-height: 0.95; color: #fff; text-align: center; max-width: ${Math.round(p.width * 0.8)}px; text-shadow: 0 8px 40px rgba(0, 0, 0, 0.6), 0 0 2px #000; }
    .impact .kicker { font-size: ${Math.round(p.height * 0.035)}px; color: var(--brand); letter-spacing: 0.3em; text-transform: ${bcase}; text-align: center; margin-bottom: 12px; }
    .feature { align-items: flex-end; justify-content: flex-start; padding: 0 0 ${Math.round(p.height * 0.25)}px ${Math.round(p.width * 0.07)}px; }
    .feature .title-inner { position: relative; padding-left: 28px; }
    .feature .bar { position: absolute; left: 0; top: 4px; bottom: 4px; width: 10px; background: var(--brand); transform-origin: left center; }
    .feature .kicker { font-size: ${Math.round(p.height * 0.03)}px; color: var(--brand); letter-spacing: 0.25em; text-transform: ${bcase}; }
    .feature .text { font-family: ${fam}; font-size: ${big}px; font-weight: 700; text-transform: ${tcase}; color: #fff; line-height: 1; max-width: ${Math.round(p.width * 0.6)}px; text-shadow: 0 6px 30px rgba(0, 0, 0, 0.7); }
    .cta { align-items: center; justify-content: center; }
    .cta .cta-back { position: absolute; inset: 0; background: radial-gradient(circle at 50% 45%, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.92)); }
    .cta .title-inner { position: relative; align-items: center; gap: 28px; }
    .cta .logo { max-width: ${Math.round(p.width * 0.32)}px; max-height: ${Math.round(p.height * 0.3)}px; object-fit: contain; }
    .cta .text { font-family: ${fam}; font-size: ${big}px; font-weight: 700; color: #111; background: var(--brand); padding: 10px 36px; text-align: center; text-transform: ${tcase}; }
    .cta .url { font-size: ${Math.round(p.height * 0.032)}px; color: #fff; opacity: 0.85; letter-spacing: 0.08em; }
    .card, .slam, .chapter, .title.logo { align-items: center; justify-content: center; }
    .card .title-inner, .chapter .title-inner, .title.logo .title-inner { align-items: center; }
    .card .text { font-family: ${fam}; font-size: ${big}px; color: #fff; letter-spacing: 0.04em; line-height: 0.9; text-transform: ${tcase}; text-align: center; max-width: ${Math.round(p.width * 0.86)}px; }
    .card .sub, .chapter .sub { font-size: ${Math.round(p.height * 0.022 * (p.brand.sub_scale ?? 1))}px; color: rgba(255, 255, 255, ${p.brand.sub_scale ? 0.95 : 0.78}); letter-spacing: ${p.brand.sub_scale ? 0.25 : 0.6}em; padding-left: ${p.brand.sub_scale ? 0.25 : 0.6}em; text-transform: ${bcase}; margin-top: ${Math.round(p.height * 0.022)}px; }
    .slam .text { font-family: ${fam}; font-size: ${big}px; color: var(--brand); line-height: 0.85; text-transform: ${tcase}; white-space: nowrap; text-shadow: 0 10px 60px rgba(0, 0, 0, 0.45); }
    .chapter .echo { position: absolute; left: 0; right: 0; bottom: -${Math.round(p.height * 0.07)}px; text-align: center; font-family: ${fam}; font-size: ${echo}px; line-height: 1; color: transparent; -webkit-text-stroke: 2px rgba(255, 255, 255, 0.4); text-transform: ${tcase}; white-space: nowrap; }
    .chapter .row { display: flex; align-items: center; gap: ${Math.round(p.width * 0.02)}px; }
    .chapter .rule { display: block; width: ${Math.round(p.width * 0.16)}px; height: 2px; background: rgba(255, 255, 255, 0.7); }
    .chapter .text { font-family: ${fam}; font-size: ${big}px; color: #fff; letter-spacing: 0.25em; padding-left: 0.25em; text-transform: ${tcase}; text-shadow: 0 2px 14px rgba(0, 0, 0, 0.7); }
    .title.at-top .text, .title.at-top .sub { text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55), 0 0 40px rgba(0, 0, 0, 0.45); }
    .title.at-top { align-items: flex-start; padding-top: ${Math.round(p.height * 0.1)}px; }
    .title.at-bottom { align-items: flex-end; padding-bottom: ${Math.round(p.height * 0.1)}px; }
    .title.logo .title-inner { gap: ${Math.round(p.height * 0.03)}px; }
    .title.logo .logo-img { max-width: ${Math.round(p.width * 0.55)}px; max-height: ${Math.round(p.height * 0.36)}px; object-fit: contain; filter: drop-shadow(0 0 30px rgba(255, 255, 255, 0.35)); }
    .title.logo .text { font-family: ${fam}; font-size: ${big}px; color: #fff; letter-spacing: 0.03em; line-height: 0.95; text-transform: ${tcase}; text-align: center; text-shadow: 0 0 34px rgba(255, 255, 255, 0.45), 0 0 4px rgba(255, 255, 255, 0.8); }
    .title.logo .sub { font-size: ${Math.round(p.height * 0.045)}px; color: #fff; letter-spacing: 0.22em; padding-left: 0.22em; text-transform: ${bcase}; }
    .type { align-items: flex-end; justify-content: flex-start; padding: 0 0 ${Math.round(p.height * 0.2)}px ${Math.round(p.width * 0.08)}px; }
    .type .text { font-family: ${fam}; font-size: ${big}px; color: #f2ede2; line-height: 1.25; letter-spacing: 0.02em; max-width: ${Math.round(p.width * 0.72)}px; white-space: pre-wrap; text-shadow: 0 2px 16px rgba(0, 0, 0, 0.85); }
    .type .caret { display: inline-block; width: 0.5em; height: 0.08em; margin-left: 0.1em; background: var(--brand); }
    .impact .sub, .feature .sub { font-size: ${Math.round(p.height * 0.032)}px; color: rgba(255, 255, 255, 0.9); letter-spacing: 0.08em; margin-top: ${Math.round(p.height * 0.014)}px; text-transform: ${bcase}; text-shadow: 0 2px 12px rgba(0, 0, 0, 0.8); }
    .impact .sub { text-align: center; }${ink ? `
    .impact .text, .feature .text, .card .text, .slam .text, .title.logo .text { ${ink} }` : ''}`
  return scene(p, id, t.length, css, titleMarkup(t, `${id}-text`, logo, p), titleMotion(t, `${id}-text`))
}

function displayFont(p) {
  return `assets/brand/display${path.extname(p.brand.display_file).toLowerCase()}`
}

// ---------- captions: one block per voice line ----------
export function captionBlocks(p, voices) {
  const all = filmCaptions(p, voices)
  return p.segments.map(s => ({ s, cards: all.filter(c => c.segment === s.id) })).filter(x => x.cards.length).map(({ s, cards }) => {
    const start = cards[0].start, end = cards.at(-1).end
    return { id: `cap-${safe(s.id)}`, segment: s.id, start, length: end - start, cards: cards.map(c => ({ start: c.start - start, end: c.end - start, words: c.words.map(w => ({ text: w.text, start: w.start - start })) })) }
  })
}

export function captionsHTML(p, block) {
  const bar = p.letterbox ? Math.round((p.height - p.width / p.letterbox) / 2) : 0
  const cards = block.cards.map((c, i) => `    <div id="${block.id}-${i}" class="clip cap" data-start="${n(c.start)}" data-duration="${n(c.end - c.start)}" data-track-index="0"><div class="cap-inner">${c.words.map((w, j) => `<span id="${block.id}-${i}-w${j}">${esc(w.text)}</span>`).join(' ')}</div></div>`)
  const motion = block.cards.flatMap((c, i) => [
    `      tl.fromTo("#${block.id}-${i} .cap-inner", { opacity: 0, y: 16, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.14, ease: "power3.out" }, ${n(c.start)});`,
    ...c.words.map((w, j) => `      tl.fromTo("#${block.id}-${i}-w${j}", { color: "#ffffff" }, { color: "${p.brand.color}", duration: 0.08 }, ${n(Math.max(c.start, w.start))});`),
  ])
  return scene(p, block.id, block.length, `    ${fontFace([p.brand.font])}#root { position: absolute; inset: 0; pointer-events: none; font-family: "${p.brand.font}", sans-serif; }
    .cap { position: absolute; left: 0; right: 0; bottom: ${Math.round(Math.max(p.height * 0.11, bar + p.height * 0.035))}px; display: flex; justify-content: center; }
    .cap-inner { font-size: ${Math.round(p.height * 0.052)}px; font-weight: 700; text-transform: ${upper(p.brand.font)}; color: #fff; text-align: center; max-width: ${Math.round(p.width * 0.75)}px; line-height: 1.1; text-shadow: 0 3px 0 #000, 0 0 18px rgba(0, 0, 0, 0.8); -webkit-text-stroke: 2px #000; paint-order: stroke fill; }`, cards.join('\n'), motion.join('\n'))
}
