// Offline rushes board: reference only the selected project's declared media.
// A matching take lives beside its shot: "duel.mp4" -> "duel.take-2.mov".
import path from 'node:path'
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { shotState, shotFile, STILL } from './capture.js'
import { allShots } from './spec.js'

const marker = '<!-- Trailer Studio: generated shot review -->'
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const inside = (base, file) => {
  const rel = path.relative(base, file)
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
}
const absent = e => e.code === 'ENOENT' || e.code === 'ENOTDIR'
async function local(root, file, directory = false) {
  const p = path.resolve(root, file)
  if (!inside(root, p)) return null
  try {
    const resolved = await realpath(p)
    if (!inside(root, resolved)) return null
    const st = await stat(resolved)
    return (directory ? st.isDirectory() : st.isFile() && st.size > 0) ? resolved : null
  } catch (e) {
    if (absent(e) || ['EACCES', 'EPERM', 'ELOOP'].includes(e.code)) return null
    throw e
  }
}
const asURL = rel => rel.split(path.sep).map(encodeURIComponent).join('/')
const s3 = value => Number(value.toFixed(3))
function timecode(seconds, fps) {
  const frames = Math.round(seconds * fps)
  return [Math.floor(frames / fps / 60), Math.floor(frames / fps) % 60, frames % fps].map(n => String(n).padStart(2, '0')).join(':')
}
async function takeList(root, file) {
  const dir = await local(root, path.dirname(file), true)
  if (!dir) return []
  const stem = path.parse(file).name + '.take-'
  const names = (await readdir(dir, { withFileTypes: true })).filter(d => d.isFile() && d.name.startsWith(stem) && /^[1-9]\d*\.(?:mp4|mov|m4v|webm)$/i.test(d.name.slice(stem.length)))
    .map(d => d.name).sort((a,b) => a.localeCompare(b, 'en', { numeric: true }))
  const result = []
  for (const name of names) {
    const f = await local(root, path.join(dir, name))
    if (f) result.push(f)
  }
  return result
}
function player(out, file, label, from, length, rate) {
  const url = asURL(path.relative(out, file))
  const fragment = '#t=' + s3(from) + ',' + s3(from + length * rate)
  return `<figure><figcaption>${esc(label)} · ${esc(path.basename(file))}</figcaption><video controls playsinline muted preload="none" src="${esc(url + fragment)}"></video><a href="${esc(url)}">Open full source</a></figure>`
}
// Per shot: ready / stale / missing (src/capture.js shotState), and how much the captured picture moves. motion is
// the mean frame difference stored with a scene capture (null when never measured); under STILL it barely moves.
export async function shotHealth(p) {
  const state = await shotState(p).catch(() => ({}))
  const out = {}
  for (const shot of allShots(p)) {
    const m = await readFile(shotFile(p, shot).replace(/\.mp4$/, '.json'), 'utf8').then(JSON.parse, () => ({}))
    const motion = typeof m.motion === 'number' && Number.isFinite(m.motion) ? m.motion : null
    out[shot.id] = { state: state[shot.id] ?? 'missing', motion, still: motion != null && motion < STILL, frames: Number.isInteger(m.frames) ? m.frames : null }
  }
  return out
}

// validate's warnings sorted into the groups the studio shows, each with the segments (and first shot) it names.
const GROUPS = [
  ['capture', /captured from older inputs|barely moves/],
  ['shots', /scene shot\(s\) have no action/],
  ['rhythm', /full-frame accents|shots in a row|off the beat/],
  ['titles', /\]\.title|end card|has no letters|^chapter "/],
  ['story', /brief|usually runs|^the film is|first action comes/],
]
export function sortWarnings(warnings, p, health = {}) {
  const shots = new Map(allShots(p).map(s => [s.id, s.segment]))
  const segments = new Set(p.segments.map(s => s.id))
  const list = [...warnings]
  for (const [id, h] of Object.entries(health)) if (h.still && shots.has(id)) list.push(`shot ${id} barely moves (motion ${h.motion} < ${STILL}): frozen poses or a stuck camera? Check the frames.`)
  return list.map(text => {
    const group = GROUPS.find(([, re]) => re.test(text))?.[0] ?? 'other'
    // Shot ids sit in known places: "cut into X at", "(X to Y)", "shot X barely", or a list after the last colon.
    const named = [...text.matchAll(/cut into (\S+) at|\((\S+) to (\S+)\)|^shot (\S+) barely/g)].flatMap(m => m.slice(1))
    const tail = text.lastIndexOf(': ')
    if (tail >= 0) named.push(...text.slice(tail + 2).split(/[\s,]+/))
    const targets = new Map()
    for (const m of text.matchAll(/segments\[([^\]]+)\]/g)) if (segments.has(m[1]) && !targets.has(m[1])) targets.set(m[1], null)
    for (const id of named) if (id && shots.has(id) && !targets.has(shots.get(id))) targets.set(shots.get(id), id)
    return { group, text, targets: [...targets].map(([segment, shot]) => ({ segment, shot })) }
  })
}

async function card(root, out, p, segment, shot, n, health) {
  const start = segment.start + shot.start
  let state, note = '', previews = ''
  if (shot.source === 'file') {
    const f = await local(root, shot.file)
    state = f ? 'Source present' : 'Footage needed'
    note = f || inside(root, path.resolve(root, shot.file)) ? shot.file : 'Source outside this project (not opened)'
    if (f) previews = player(out, f, 'Selected', shot.from, shot.length, shot.rate)
    for (const t of await takeList(root, shot.file)) previews += player(out, t, 'Alternate', shot.from, shot.length, shot.rate)
  } else if (shot.source === 'scene') {
    const f = await local(root, path.join('.trailer', 'shots', shot.id + '.mp4'))
    const h = health[shot.id] ?? {}
    state = !f ? 'Capture needed' : h.state === 'ready' ? 'Capture ready' : 'Capture stale'
    note = !f ? shot.scene : `${shot.scene} · ${h.state === 'ready' ? 'capture matches the script' : 'captured from older inputs; capture again'}${h.motion != null ? ` · motion ${h.motion}` : ''}${h.frames ? ` · ${h.frames} frames` : ''}`
    if (f && h.still) state += ' · barely moves?'
    if (f) previews = player(out, f, 'Cached capture', 0, shot.length, 1)
  } else {
    state = shot.source === 'black' ? 'Black frame' : 'Placeholder'
    note = shot.source === 'black' ? 'Intentional black; no media required.' : 'Replace with footage before release.'
  }
  const needed = /^(Capture needed|Capture stale|Footage needed|Placeholder)/.test(state)
  const action = shot.action || shot.hit != null ? `<p class="sub">${shot.action ? 'Action: ' + esc(shot.action) : 'No action written'}${shot.hit != null ? ` · hit at ${s3(shot.hit)}s` : ''}</p>` : ''
  return { needed, html: `<article id="shot-${esc(shot.id)}"><div class="row"><span class="k">SHOT ${String(n).padStart(2,'0')}</span><span class="state ${needed ? 'need' : ''}">${state}</span></div><h3>${esc(shot.label)}</h3><p class="tc">${timecode(start,p.fps)} → ${timecode(start + shot.length,p.fps)} <small>· ${s3(shot.length)}s</small></p><code>${esc(note)}</code>${action}${previews ? `<div class="takes">${previews}</div>` : ''}</article>` }
}
const style = `
:root{color-scheme:dark}*{box-sizing:border-box}body{max-width:1080px;margin:auto;padding:32px clamp(16px,4vw,48px) 80px;background:#14181b;color:#eef0e7;font:1rem/1.45 system-ui,sans-serif}h1{font-size:clamp(2rem,5vw,3.4rem);letter-spacing:-.04em;line-height:1.05;margin:.25em 0}h2{font-weight:600;margin:2.25rem 0 .5rem}h3{font-size:1.1rem;margin:.5em 0}.k,.tc,code,figcaption{font: .87rem/1.5 ui-monospace,monospace}.k{letter-spacing:.08em;color:#dcc69f}.state{font-size:.8rem;color:#b1d3b7}.need{color:#ffd290}.row{display:flex;align-items:baseline;gap:1.2em}article{border-top:1px solid #444;padding:1rem 0}.tc{margin:0}.tc small,code,.sub{color:#bdc4c6}code,figcaption{overflow-wrap:anywhere}.takes{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));margin:12px 0}figure{margin:0}video{width:100%;aspect-ratio:16/9;background:#080808}a{color:#c6dfef}p{max-width:72ch}
`
export async function writeShotReview(p, { health } = {}) {
  if (p.errors?.length) throw new Error(p.errors.join('; '))
  const root = await realpath(p.dir), out = path.join(root, 'out'), target = path.join(out, 'shot-review.html')
  await mkdir(out, { recursive: true })
  if (await realpath(out) !== out) throw new Error('shot review refuses a symlinked output folder')
  const old = await lstat(target).catch(e => { if (!absent(e)) throw e })
  if (old && (!old.isFile() || !(await readFile(target, 'utf8')).startsWith(marker))) throw new Error('refusing to replace an existing non-generated review')
  health ??= await shotHealth(p)
  let count = 0, need = 0, body = ''
  for (const s of p.segments) {
    body += `<section><h2>${esc(s.chapter || s.id)}</h2>`
    for (const shot of s.shots) {
      const c = await card(root, out, p, s, shot, ++count, health)
      need += Number(c.needed)
      body += c.html
    }
    body += '</section>'
  }
  const html = `${marker}
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src 'self' file:"><title>${esc(p.title)} | Shot review</title><style>${style}</style><main><header><div class="k">TRAILER STUDIO / SHOT REVIEW</div><h1>${esc(p.title)}</h1><p>${count} shots · ${need} need footage or capture · ${s3(p.duration)}s · ${p.fps} fps</p><p class="sub">Timecode: minutes:seconds:frames. Players show raw sources, initially muted, not the final edit or mix. Alternatives do not change the selected take. For duel.mp4, name alternatives duel.take-2.mp4 or duel.take-3.mov in the same folder, then regenerate this board.</p></header>${body}</main></html>`
  const tmp = await mkdtemp(path.join(out, '.shot-review-'))
  try { await writeFile(path.join(tmp, 'index.html'), html); await rename(path.join(tmp, 'index.html'), target) }
  finally { await rm(tmp, { force:true, recursive:true }) }
  return target
}
