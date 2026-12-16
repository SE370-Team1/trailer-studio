import { createHash } from 'node:crypto'
import { copyFile, link, mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_ROOT } from './exec.js'
import { paths, ensure } from './paths.js'
import { filmCaptions } from './captions.js'
import { shotFile } from './capture.js'

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const n = x => +Number(x).toFixed(3)
const safe = id => String(id).replace(/[^a-z0-9_-]/gi, '-')

async function place(src, dest) {
  await mkdir(path.dirname(dest), { recursive: true })
  await rm(dest, { force: true })
  await link(src, dest).catch(() => copyFile(src, dest))
}

// Write the HyperFrames project for the film into .trailer/hf: one scene per segment, a captions track, one soundtrack.
// Files edited in HyperFrames Studio are kept: compose remembers the hash of what it wrote, and a file whose
// content no longer matches was changed by hand. Its fresh version goes to .trailer/compose-pending/ instead.
// reset: true (or a list of files) overwrites those edits. Studio's own overlay (.hyperframes/) is never touched.
const GEN = '.trailer-generated.json'
const fingerprint = text => createHash('sha1').update(text.replace(/\sdata-hf-id="[^"]*"/g, '')).digest('hex')

export async function editedFiles(hf) {
  const prev = JSON.parse(await readFile(path.join(hf, GEN), 'utf8').catch(() => '{}'))
  const out = []
  for (const [rel, hash] of Object.entries(prev)) {
    const now = await readFile(path.join(hf, rel), 'utf8').catch(() => null)
    if (now !== null && fingerprint(now) !== hash) out.push(rel)
  }
  return out
}

export async function compose(p, voices, { log = () => {}, reset = false } = {}) {
  const pp = paths(p)
  const hf = pp.hf
  const prev = JSON.parse(await readFile(path.join(hf, GEN), 'utf8').catch(() => '{}'))
  const edited = new Set((await editedFiles(hf)).filter(rel => !(reset === true || (Array.isArray(reset) && reset.some(r => rel === r || rel === `compositions/${r}.html`)))))
  const pending = path.join(pp.work, 'compose-pending')
  await rm(pending, { recursive: true, force: true })
  const written = {}
  const put = async (rel, text) => {
    if (edited.has(rel)) {
      await ensure(path.dirname(path.join(pending, rel)))
      await writeFile(path.join(pending, rel), text)
      written[rel] = prev[rel]
      return
    }
    await ensure(path.dirname(path.join(hf, rel)))
    await writeFile(path.join(hf, rel), text)
    written[rel] = fingerprint(text)
  }
  // Only the folders compose fills are cleared, so assets added in Studio stay.
  for (const sub of ['assets/shots', 'assets/audio', 'assets/vendor', 'assets/brand']) await rm(path.join(hf, sub), { recursive: true, force: true })
  await ensure(path.join(hf, 'compositions'), path.join(hf, 'assets'))
  await place(path.join(STUDIO_ROOT, 'node_modules', 'gsap', 'dist', 'gsap.min.js'), path.join(hf, 'assets', 'vendor', 'gsap.min.js'))
  await place(pp.mix, path.join(hf, 'assets', 'audio', 'mix.wav'))
  let logo = null
  if (p.brand.logo) {
    const src = path.resolve(p.dir, p.brand.logo)
    logo = `assets/brand/logo${path.extname(src)}`
    await place(src, path.join(hf, logo))
  }
  if (p.brand.display_file) await place(path.resolve(p.dir, p.brand.display_file), path.join(hf, displayFont(p)))
  for (const s of p.segments) {
    for (const shot of s.shots) await place(shotFile(p, shot), path.join(hf, 'assets', 'shots', `${shot.id}.mp4`))
    await put(`compositions/${safe(s.id)}.html`, segmentHTML(p, s, logo))
  }
  const captions = p.captions === false ? [] : filmCaptions(p, voices)
  if (captions.length) await put('compositions/captions.html', captionsHTML(p, captions))
  await put('index.html', indexHTML(p, captions.length > 0))
  // Generated files that the plan no longer has are removed, unless they were edited.
  for (const rel of Object.keys(prev)) if (!(rel in written) && !edited.has(rel)) await rm(path.join(hf, rel), { force: true })
  for (const rel of edited) if (!(rel in written)) written[rel] = prev[rel]
  await writeFile(path.join(hf, GEN), JSON.stringify(written, null, 2))
  if (edited.size) log(`! kept your HyperFrames Studio edits in ${[...edited].join(', ')}; the regenerated versions are in .trailer/compose-pending/. Compose with reset to replace them.`)
  const hfjson = path.join(hf, 'hyperframes.json')
  await readFile(hfjson).catch(() => writeFile(hfjson, JSON.stringify({ name: p.title }, null, 2) + '\n'))
  log(`compose: ${p.segments.length} scenes, ${captions.length} caption cards, ${p.duration}s`)
  return hf
}

const dims = p => `data-width="${p.width}" data-height="${p.height}"`

export function indexHTML(p, hasCaptions) {
  const hosts = p.segments.map(s => `      <div id="${safe(s.id)}" data-composition-id="${safe(s.id)}" data-composition-src="compositions/${safe(s.id)}.html" data-start="${n(s.start)}" data-duration="${n(s.duration)}" data-track-index="0" data-track-kind="graphics" ${dims(p)} style="z-index: 1"></div>`)
  if (hasCaptions) hosts.push(`      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${n(p.duration)}" data-track-index="1" data-track-kind="captions" ${dims(p)} style="z-index: 10"></div>`)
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
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${n(p.duration)}" data-fps="${p.fps}" ${dims(p)}>
${hosts.join('\n')}
      <audio id="soundtrack" class="clip" src="assets/audio/mix.wav" data-start="0" data-duration="${n(p.duration)}" data-track-index="2" data-volume="1"></audio>
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`
}

function titleMarkup(s, t, id, logo, p) {
  const open = cls => `    <div id="${id}" class="clip title ${cls}${t.place ? ` at-${t.place}` : ''}" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="1" style="z-index: 20">`
  const sub = t.sub ? `<div class="sub">${esc(t.sub)}</div>` : ''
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
    return `    <div id="${id}" class="clip title cta" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="1" style="z-index: 20">
      <div class="cta-back"></div>
      <div class="title-inner">
        ${logo ? `<img class="logo" src="${logo}" alt="" />` : ''}
        <div class="text">${esc(t.text || p.brand.cta)}</div>
        ${p.brand.url ? `<div class="url">${esc(p.brand.url)}</div>` : ''}
      </div>
    </div>`
  }
  return `    <div id="${id}" class="clip title ${t.style}${t.place ? ` at-${t.place}` : ''}" data-start="${n(t.at)}" data-duration="${n(t.length)}" data-track-index="1" style="z-index: 20">
      <div class="title-inner">
        ${t.kicker ? `<div class="kicker">${esc(t.kicker)}</div>` : ''}
        <div class="text">${esc(t.text)}</div>
      </div>
    </div>`
}

function titleMotion(t, id) {
  const sel = `#${id} .title-inner`
  const end = n(t.at + t.length - 0.3)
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

export function segmentHTML(p, s, logo) {
  const id = safe(s.id)
  const videos = s.shots.map((shot, i) => `    <video id="${id}-shot-${safe(shot.id)}" class="clip shot" src="assets/shots/${shot.id}.mp4" muted playsinline data-hf-media-start-basis="local" data-start="${n(shot.start)}" data-duration="${n(shot.length)}" data-track-index="0" style="z-index: ${i + 1}"></video>`)
  const tags = s.shots.filter(x => x.source === 'placeholder').map(shot => `    <div id="${id}-ph-${safe(shot.id)}" class="clip placeholder" data-start="${n(shot.start)}" data-duration="${n(shot.length)}" data-track-index="2" data-layout-ignore style="z-index: 30"><span>PLACEHOLDER · ${esc(shot.label)}</span></div>`)
  const tid = `${id}-title`
  const motion = []
  const markup = [...videos]
  if (s.title) {
    markup.push(titleMarkup(s, s.title, tid, logo, p).replace('<div class="title-inner">', s.title.style === 'feature' ? '<div class="title-inner"><div class="bar"></div>' : '<div class="title-inner">'))
    motion.push(titleMotion(s.title, tid))
  }
  // white / fade: the segment opens out of a white or black veil; out: the segment ends inside one.
  if (s.transition === 'white' || s.transition === 'fade') {
    const tone = s.transition === 'white' ? 'white' : 'black'
    markup.push(`    <div id="${id}-in" class="clip veil ${tone}" data-start="0" data-duration="0.7" data-track-index="3" data-layout-ignore style="z-index: 40"></div>`)
    motion.push(`      tl.fromTo("#${id}-in", { opacity: 1 }, { opacity: 0, duration: 0.65, ease: "power2.out" }, 0);`)
  }
  if (s.out) {
    const len = Math.min(0.8, s.duration / 2)
    markup.push(`    <div id="${id}-out" class="clip veil ${s.out}" data-start="${n(s.duration - len)}" data-duration="${n(len)}" data-track-index="4" data-layout-ignore style="z-index: 41"></div>`)
    motion.push(`      tl.fromTo("#${id}-out", { opacity: 0 }, { opacity: 1, duration: ${n(len)}, ease: "power2.in" }, ${n(s.duration - len)});`)
  }
  if (s.transition === 'flash') {
    markup.push(`    <div id="${id}-flash" class="clip flash" data-start="0" data-duration="0.3" data-track-index="3" data-layout-ignore style="z-index: 40"><div class="flash-inner"></div></div>`)
    motion.push(`      tl.fromTo("#${id}-flash .flash-inner", { opacity: 1 }, { opacity: 0, duration: 0.28, ease: "power2.out" }, 0);`)
  }
  markup.push(...tags)
  // A scene with no titles still needs a timeline the length of its slot.
  motion.push(`      tl.set({}, {}, ${n(s.duration)});`)
  const display = p.brand.display_file ? 'BrandDisplay' : p.brand.display
  const size = k => Math.round(p.height * k * (p.brand.display_scale ?? 1))
  const face = p.brand.display_file ? `@font-face { font-family: "BrandDisplay"; src: url("${displayFont(p)}"); }\n    ` : ''
  return `<template>
  <style>
    ${face}#root { position: absolute; inset: 0; overflow: hidden; background: #000; font-family: "${p.brand.font}", sans-serif; --brand: ${p.brand.color}; }
    .shot { position: absolute; left: 0; top: 0; width: ${p.width}px; height: ${p.height}px; object-fit: cover; }
    .title { position: absolute; inset: 0; display: flex; pointer-events: none; }
    .title .title-inner { display: flex; flex-direction: column; }
    .impact { align-items: center; justify-content: center; }
    .impact .text { font-size: ${Math.round(p.height * 0.17)}px; font-weight: 700; text-transform: uppercase; letter-spacing: -0.01em; line-height: 0.95; color: #fff; text-align: center; max-width: ${Math.round(p.width * 0.8)}px; text-shadow: 0 8px 40px rgba(0, 0, 0, 0.6), 0 0 2px #000; }
    .impact .kicker { font-size: ${Math.round(p.height * 0.035)}px; color: var(--brand); letter-spacing: 0.3em; text-transform: uppercase; text-align: center; margin-bottom: 12px; }
    .feature { align-items: flex-end; justify-content: flex-start; padding: 0 0 ${Math.round(p.height * 0.25)}px ${Math.round(p.width * 0.07)}px; }
    .feature .title-inner { position: relative; padding-left: 28px; }
    .feature .bar { position: absolute; left: 0; top: 4px; bottom: 4px; width: 10px; background: var(--brand); transform-origin: left center; }
    .feature .kicker { font-size: ${Math.round(p.height * 0.03)}px; color: var(--brand); letter-spacing: 0.25em; text-transform: uppercase; }
    .feature .text { font-size: ${Math.round(p.height * 0.085)}px; font-weight: 700; text-transform: uppercase; color: #fff; line-height: 1; max-width: ${Math.round(p.width * 0.6)}px; text-shadow: 0 6px 30px rgba(0, 0, 0, 0.7); }
    .cta { align-items: center; justify-content: center; }
    .cta .cta-back { position: absolute; inset: 0; background: radial-gradient(circle at 50% 45%, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.92)); }
    .cta .title-inner { position: relative; align-items: center; gap: 28px; }
    .cta .logo { max-width: ${Math.round(p.width * 0.32)}px; max-height: ${Math.round(p.height * 0.3)}px; object-fit: contain; }
    .cta .text { font-size: ${Math.round(p.height * 0.09)}px; font-weight: 700; color: #111; background: var(--brand); padding: 10px 36px; text-transform: uppercase; }
    .cta .url { font-size: ${Math.round(p.height * 0.032)}px; color: #fff; opacity: 0.85; letter-spacing: 0.08em; }
    .placeholder { position: absolute; left: 40px; top: 40px; }
    .placeholder span { font: 600 22px "JetBrains Mono", monospace; color: #fff; background: rgba(0, 0, 0, 0.55); padding: 6px 12px; border: 1px dashed rgba(255, 255, 255, 0.5); }
    .flash { position: absolute; inset: 0; }
    .flash-inner { position: absolute; inset: 0; background: #fff; }
    .veil { position: absolute; inset: 0; }
    .veil.white { background: #fff; }
    .veil.black { background: #000; }
    .card, .slam, .chapter, .title.logo { align-items: center; justify-content: center; }
    .card .title-inner, .chapter .title-inner, .title.logo .title-inner { align-items: center; }
    .card .text { font-family: "${display}", sans-serif; font-size: ${size(0.2)}px; color: #fff; letter-spacing: 0.04em; line-height: 0.9; text-transform: uppercase; text-align: center; max-width: ${Math.round(p.width * 0.86)}px; }
    .card .sub, .chapter .sub { font-size: ${Math.round(p.height * 0.022 * (p.brand.sub_scale ?? 1))}px; color: rgba(255, 255, 255, ${p.brand.sub_scale ? 0.95 : 0.78}); letter-spacing: ${p.brand.sub_scale ? 0.25 : 0.6}em; padding-left: ${p.brand.sub_scale ? 0.25 : 0.6}em; text-transform: uppercase; margin-top: ${Math.round(p.height * 0.022)}px; }
    .slam .text { font-family: "${display}", sans-serif; font-size: ${size(0.5)}px; color: var(--brand); line-height: 0.85; text-transform: uppercase; white-space: nowrap; text-shadow: 0 10px 60px rgba(0, 0, 0, 0.45); }
    .chapter .echo { position: absolute; left: 0; right: 0; bottom: -${Math.round(p.height * 0.07)}px; text-align: center; font-family: "${display}", sans-serif; font-size: ${size(0.44)}px; line-height: 1; color: transparent; -webkit-text-stroke: 2px rgba(255, 255, 255, 0.4); text-transform: uppercase; white-space: nowrap; }
    .chapter .row { display: flex; align-items: center; gap: ${Math.round(p.width * 0.02)}px; }
    .chapter .rule { display: block; width: ${Math.round(p.width * 0.16)}px; height: 2px; background: rgba(255, 255, 255, 0.7); }
    .chapter .text { font-family: "${display}", sans-serif; font-size: ${size(0.05)}px; color: #fff; letter-spacing: 0.25em; padding-left: 0.25em; text-transform: uppercase; text-shadow: 0 2px 14px rgba(0, 0, 0, 0.7); }
    .title.at-top .text, .title.at-top .sub { text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55), 0 0 40px rgba(0, 0, 0, 0.45); }
    .title.at-top { align-items: flex-start; padding-top: ${Math.round(p.height * 0.1)}px; }
    .title.at-bottom { align-items: flex-end; padding-bottom: ${Math.round(p.height * 0.1)}px; }
    .title.logo .title-inner { gap: ${Math.round(p.height * 0.03)}px; }
    .title.logo .logo-img { max-width: ${Math.round(p.width * 0.55)}px; max-height: ${Math.round(p.height * 0.36)}px; object-fit: contain; filter: drop-shadow(0 0 30px rgba(255, 255, 255, 0.35)); }
    .title.logo .text { font-family: "${display}", sans-serif; font-size: ${size(0.22)}px; color: #fff; letter-spacing: 0.03em; line-height: 0.95; text-transform: uppercase; text-align: center; text-shadow: 0 0 34px rgba(255, 255, 255, 0.45), 0 0 4px rgba(255, 255, 255, 0.8); }
    .title.logo .sub { font-size: ${Math.round(p.height * 0.045)}px; color: #fff; letter-spacing: 0.22em; padding-left: 0.22em; text-transform: uppercase; }
  </style>
  <div id="root" data-composition-id="${id}" ${dims(p)}>
${markup.join('\n')}
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
${motion.join('\n')}
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`
}

function displayFont(p) {
  return `assets/brand/display${path.extname(p.brand.display_file).toLowerCase()}`
}

export function captionsHTML(p, captions) {
  const cards = captions.map((c, i) => `    <div id="cap-${i}" class="clip cap" data-start="${n(c.start)}" data-duration="${n(c.end - c.start)}" data-track-index="0"><div class="cap-inner">${c.words.map((w, j) => `<span id="cap-${i}-w${j}">${esc(w.text)}</span>`).join(' ')}</div></div>`)
  const motion = captions.flatMap((c, i) => [
    `      tl.fromTo("#cap-${i} .cap-inner", { opacity: 0, y: 16, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.14, ease: "power3.out" }, ${n(c.start)});`,
    ...c.words.map((w, j) => `      tl.fromTo("#cap-${i}-w${j}", { color: "#ffffff" }, { color: "${p.brand.color}", duration: 0.08 }, ${n(Math.max(c.start, w.start))});`),
  ])
  return `<template>
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; font-family: "${p.brand.font}", sans-serif; }
    .cap { position: absolute; left: 0; right: 0; bottom: ${Math.round(p.height * 0.11)}px; display: flex; justify-content: center; }
    .cap-inner { font-size: ${Math.round(p.height * 0.052)}px; font-weight: 700; text-transform: uppercase; color: #fff; text-align: center; max-width: ${Math.round(p.width * 0.75)}px; line-height: 1.1; text-shadow: 0 3px 0 #000, 0 0 18px rgba(0, 0, 0, 0.8); -webkit-text-stroke: 2px #000; paint-order: stroke fill; }
  </style>
  <div id="root" data-composition-id="captions" ${dims(p)}>
${cards.join('\n')}
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
${motion.join('\n')}
      tl.set({}, {}, ${n(p.duration)});
      window.__timelines["captions"] = tl;
    })();
  </script>
</template>
`
}
