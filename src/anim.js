import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { run, STUDIO_ROOT } from './exec.js'

// Reference animation library: R6 KeyframeSequences read out of .rbxm packs (lune + tools/rbxm-anim.luau),
// measured for timing the way an animator reads a clip: wind-up, hit, recovery, holds.
// Packs are often paid assets, so everything lands in refs/anim/ (git-ignored) and nothing is redistributed.

export const REFS = path.join(STUDIO_ROOT, 'refs', 'anim')
const R6_PARTS = ['Torso', 'Head', 'Left Arm', 'Right Arm', 'Left Leg', 'Right Leg']
const RATE = 30

export const slug = s => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-')
export const cleanName = s => s.replace(/_?KeyframeSequence$/i, '').replace(/’/g, "'").trim()

// ---- rotation math (Pose.CFrame rotations are XYZ Euler degrees; CFrame.Angles = Rx*Ry*Rz) ----
const rad = d => d * Math.PI / 180
function quatOfEuler([x, y, z]) {
  const q = (ax, a) => { const s = Math.sin(rad(a) / 2); return [Math.cos(rad(a) / 2), ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0] }
  return mul(mul(q(0, x), q(1, y)), q(2, z))
}
function mul([a1, b1, c1, d1], [a2, b2, c2, d2]) {
  return [a1 * a2 - b1 * b2 - c1 * c2 - d1 * d2, a1 * b2 + b1 * a2 + c1 * d2 - d1 * c2, a1 * c2 - b1 * d2 + c1 * a2 + d1 * b2, a1 * d2 + b1 * c2 - c1 * b2 + d1 * a2]
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
export const angleBetween = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI
function slerp(a, b, t) {
  let d = dot(a, b)
  if (d < 0) { b = b.map(v => -v); d = -d }
  if (d > 0.9995) { const r = a.map((v, i) => v + (b[i] - v) * t); const n = Math.hypot(...r); return r.map(v => v / n) }
  const th = Math.acos(d), s = Math.sin(th)
  return a.map((v, i) => (Math.sin((1 - t) * th) * v + Math.sin(t * th) * b[i]) / s)
}
function ease(style, dir, t) {
  if (style === 'Constant') return 0
  if (style === 'Linear' || !style) return t
  const inn = u => u * u * u // Cubic, close enough for Elastic/Bounce when measuring speed
  if (dir === 'In') return inn(t)
  if (dir === 'Out') return 1 - inn(1 - t)
  return t < 0.5 ? inn(2 * t) / 2 : 1 - inn(2 - 2 * t) / 2
}

// Sample a clip at RATE Hz: per part a quaternion and a position, interpolated with each pose's easing.
export function sample(clip, rate = RATE) {
  const tracks = {}
  for (const part of R6_PARTS) {
    const keys = clip.keys.filter(k => k.poses[part] && (k.poses[part].weight ?? 1) > 0).map(k => ({ t: k.t, q: quatOfEuler(k.poses[part].rot), p: k.poses[part].pos, e: k.poses[part].easing, d: k.poses[part].direction }))
    if (keys.length) tracks[part] = keys
  }
  const n = Math.max(1, Math.round(clip.length * rate) + 1)
  const frames = []
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const f = {}
    for (const [part, keys] of Object.entries(tracks)) {
      let j = keys.findIndex(k => k.t > t)
      if (j === -1) { const k = keys.at(-1); f[part] = { q: k.q, p: k.p }; continue }
      if (j === 0) { f[part] = { q: keys[0].q, p: keys[0].p }; continue }
      const a = keys[j - 1], b = keys[j]
      const u = ease(a.e, a.d, (t - a.t) / Math.max(1e-6, b.t - a.t))
      f[part] = { q: slerp(a.q, b.q, u), p: a.p.map((v, i) => v + (b.p[i] - v) * u) }
    }
    frames.push(f)
  }
  return frames
}

// The body's speed per frame: the fastest limb turn in degrees per second (slides count 30 deg per stud),
// smoothed over 3 frames so a one-frame pop does not pass for the hit.
export function speedCurve(frames, rate = RATE) {
  const out = [0]
  for (let i = 1; i < frames.length; i++) {
    let top = 0
    for (const part of R6_PARTS) {
      const a = frames[i - 1][part], b = frames[i][part]
      if (!a || !b) continue
      const turn = angleBetween(a.q, b.q) + 30 * Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2])
      top = Math.max(top, turn * rate)
    }
    out.push(top)
  }
  return out.map((v, i) => (v + (out[i - 1] ?? v) + (out[i + 1] ?? v)) / 3)
}

const r2 = v => Math.round(v * 100) / 100
const STRIP = ' .:-=+*#%@'
export function strip(speeds, width = 48) {
  const peak = Math.max(1, ...speeds)
  let s = ''
  for (let i = 0; i < width; i++) {
    const from = Math.floor(i * speeds.length / width), to = Math.max(from + 1, Math.floor((i + 1) * speeds.length / width))
    const v = Math.max(...speeds.slice(from, to))
    s += STRIP[Math.min(STRIP.length - 1, Math.round(v / peak * (STRIP.length - 1)))]
  }
  return s
}

// Timing read like an animator: the hit is the fastest frame; the wind-up runs from the last hold before it;
// recovery is the time from the hit until the body settles under 20% of the peak; holds are still stretches of 0.1 s or more.
export function timing(clip) {
  const frames = sample(clip)
  const speeds = speedCurve(frames)
  const peak = Math.max(...speeds)
  const hitAt = speeds.indexOf(peak)
  const still = peak * 0.2
  let windFrom = hitAt
  while (windFrom > 0 && speeds[windFrom - 1] > still) windFrom--
  let settle = hitAt
  while (settle < speeds.length - 1 && speeds[settle + 1] > still) settle++
  const holds = []
  let start = -1
  for (let i = 0; i <= speeds.length; i++) {
    const s = i < speeds.length && speeds[i] <= still
    if (s && start < 0) start = i
    if (!s && start >= 0) { if ((i - start) / RATE >= 0.1) holds.push([r2(start / RATE), r2((i - 1) / RATE)]); start = -1 }
  }
  const sorted = [...speeds].sort((a, b) => a - b)
  return {
    peak: Math.round(peak),
    hit: r2(hitAt / RATE),
    windup: r2((hitAt - windFrom) / RATE),
    recover: r2((settle - hitAt) / RATE),
    snap: r2(peak / Math.max(1, sorted[Math.floor(sorted.length / 2)])),
    holds,
    strip: strip(speeds),
  }
}

const TAGS = [
  ['pair', /attacker|target|victim|\buser\b|attempt|grab|throw|execution|carry|devour/i],
  ['finisher', /finish|execution|critical|decisive|ultimate|awaken|final/i],
  ['strike', /swing|slash|punch|strike|cut|kick|thrust|attack|\bm1\b|\bm2\b|combo|jab|hook|uppercut|cork|cleav|smash|slam|stab|shot|blade|chain|sequence|technique|splitter|launch|rush|spike|claw|elbow|knee|cross|gazelle|assault|rapid|lance|spear|stomp|fang|jaws|rapture|detonate|combust|impact/i],
  ['block', /block|guard|parry|counter|brace/i],
  ['dash', /dash|step|evasion|evade|dodge|roll|slide|lunge|advance|burst/i],
  ['reaction', /reaction|recoil|hit\b|hurt|daze|stun|knock|stagger|broken|fall|ragdoll|landing|getup|get up|stumbl/i],
  ['locomotion', /idle|walk|run|sprint|jump|climb|vault|crouch|wall|swim|fly|ledge|stance|land\b|crawl|leap|short|long/i],
  ['cast', /cast|charge|summon|focus|activation|ability|power|blast|beam|aura|startup|loop|\bend\b|ball|cero|pulsar|metralleta|activate|furious|burrow|siphon|conquer|divine|bereich/i],
  ['emote', /emote|pose|taunt|bow\b|dance|dejected|celebrat|sheathe|unsheathe|equip|draw/i],
]
export const tagsOf = name => TAGS.filter(([, re]) => re.test(name)).map(([t]) => t)

export function pairOf(name) {
  const m = name.match(/^(.*?)\s*-?\s*\b(Attacker|Target|Victim|User)$/i)
  return m ? { move: m[1], role: m[2].toLowerCase() } : null
}

const isWatermark = m => /^RA_/.test(m.name)

export function catalogEntries(pack, data) {
  const seen = new Map()
  const sources = new Map()
  return data.clips.map(clip => {
    const nth = (sources.get(clip.name) ?? 0) + 1
    sources.set(clip.name, nth)
    const name = cleanName(clip.name)
    const base = slug(name) || 'clip'
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    const markers = clip.keys.flatMap(k => (k.markers ?? []).filter(m => !isWatermark(m)).map(m => ({ t: k.t, name: m.name })))
    const named = clip.keys.filter(k => k.name).map(k => ({ t: k.t, name: k.name }))
    return {
      id: `${pack}/${base}${n > 1 ? '-' + n : ''}`,
      pack, name, source: clip.name, nth, group: clip.group,
      length: clip.length, keys: clip.keys.length, loop: clip.loop, priority: clip.priority,
      tags: tagsOf(name), pair: pairOf(name), markers: [...named, ...markers],
      ...timing(clip),
    }
  })
}

export async function readCatalog() {
  try { return JSON.parse(await readFile(path.join(REFS, 'catalog.json'), 'utf8')) } catch { return { packs: {}, clips: [] } }
}

// Read one .rbxm pack, store its clips and rebuild the catalog.
export async function importPack(file, { name, log = () => {} } = {}) {
  const st = await stat(file)
  if (!st.isFile() || !/\.rbxm$/i.test(file)) throw new Error(`not an .rbxm file: ${file}`)
  const pack = slug(name ?? path.basename(file, path.extname(file)).replace(/\(?R6\)?/gi, '').replace(/animation pack|combat pack|pack/gi, '')) || 'pack'
  await mkdir(REFS, { recursive: true })
  const out = path.join(REFS, `${pack}.json`)
  const tmp = out + '.tmp'
  await run('lune', ['run', path.join(STUDIO_ROOT, 'tools', 'rbxm-anim.luau'), file, tmp], { cwd: STUDIO_ROOT, log })
  await rename(tmp, out)
  const cat = await rebuildCatalog({ [pack]: { file: path.resolve(file), size: st.size, imported: new Date().toISOString() } })
  const count = cat.clips.filter(c => c.pack === pack).length
  log(`anim: ${pack}: ${count} clips`)
  return { pack, count }
}

export async function rebuildCatalog(addPacks = {}) {
  const old = await readCatalog()
  const packs = { ...old.packs, ...addPacks }
  const clips = []
  for (const f of (await readdir(REFS)).filter(f => f.endsWith('.json') && f !== 'catalog.json')) {
    const pack = f.replace(/\.json$/, '')
    if (!packs[pack]) continue
    clips.push(...catalogEntries(pack, JSON.parse(await readFile(path.join(REFS, f), 'utf8'))))
  }
  const cat = { version: 1, packs, clips }
  await writeFile(path.join(REFS, 'catalog.json'), JSON.stringify(cat))
  await writeFile(path.join(REFS, 'CATALOG.md'), catalogMarkdown(cat))
  return cat
}

export function find(cat, { q = '', tag, pack, maxLength, minLength, limit = 50 } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return cat.clips.filter(c =>
    (!tag || c.tags.includes(tag)) && (!pack || c.pack === pack) &&
    (maxLength == null || c.length <= maxLength) && (minLength == null || c.length >= minLength) &&
    words.every(w => (c.name + ' ' + c.id + ' ' + c.tags.join(' ')).toLowerCase().includes(w)),
  ).slice(0, limit)
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }

// A style is data: the measured timing of a set of clips. Use it to pace new keys, never to copy a clip.
export function style(cat, filter = {}) {
  const clips = find(cat, { ...filter, limit: Infinity })
  const by = {}
  for (const c of clips) for (const t of c.tags.length ? c.tags : ['other']) (by[t] ??= []).push(c)
  const row = list => ({ clips: list.length, length: r2(median(list.map(c => c.length))), windup: r2(median(list.map(c => c.windup))), recover: r2(median(list.map(c => c.recover))), peak: Math.round(median(list.map(c => c.peak))), snap: r2(median(list.map(c => c.snap))) })
  return { all: row(clips), tags: Object.fromEntries(Object.entries(by).map(([t, l]) => [t, row(l)])) }
}

function catalogMarkdown(cat) {
  const lines = ['# Animation reference catalog', '', 'Generated by `trailer anim import`. Strip: the body speed over the clip, blank = hold, @ = the fastest frame.', '']
  const st = style(cat)
  lines.push('## House timing (median)', '', '| tag | clips | length | wind-up | recover | peak deg/s |', '|---|---|---|---|---|---|')
  for (const [t, r] of Object.entries(st.tags)) lines.push(`| ${t} | ${r.clips} | ${r.length}s | ${r.windup}s | ${r.recover}s | ${r.peak} |`)
  for (const pack of Object.keys(cat.packs)) {
    lines.push('', `## ${pack}`, '', '| id | length | hit | tags | strip |', '|---|---|---|---|---|')
    for (const c of cat.clips.filter(c => c.pack === pack)) lines.push(`| ${c.id} | ${c.length}s${c.loop ? ' loop' : ''} | ${c.hit}s | ${c.tags.join(' ')} | \`${c.strip.replace(/\|/g, '/')}\` |`)
  }
  return lines.join('\n') + '\n'
}

// ---- originality guard: how close is a new clip to the nearest reference clip ----
export function poseDistance(fa, fb) {
  let sum = 0, n = 0
  for (const part of R6_PARTS) if (fa[part] && fb[part]) { sum += angleBetween(fa[part].q, fb[part].q); n++ }
  return n ? sum / n : 180
}
export function clipDistance(a, b) {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  let best = Infinity
  const step = Math.max(1, Math.floor(short.length / 20))
  for (let off = 0; off + short.length <= long.length; off++) {
    let sum = 0, n = 0
    for (let i = 0; i < short.length; i += step) { sum += poseDistance(short[i], long[i + off]); n++ }
    best = Math.min(best, sum / n)
  }
  return best
}

export const NEAR_COPY = 8 // mean degrees per part; under this the new clip is a retouch of the reference, not a new animation

export async function nearest(data, { top = 5 } = {}) {
  const cat = await readCatalog()
  const refs = {}
  for (const pack of Object.keys(cat.packs)) {
    try { refs[pack] = JSON.parse(await readFile(path.join(REFS, `${pack}.json`), 'utf8')) } catch {}
  }
  return data.clips.map(clip => {
    const mine = sample(clip, 15)
    const scores = []
    for (const [pack, ref] of Object.entries(refs)) for (const [i, other] of ref.clips.entries()) {
      if (Math.abs(other.length - clip.length) > Math.max(clip.length, other.length) * 0.5) continue
      scores.push({ pack, name: cleanName(other.name), id: catalogEntries(pack, { clips: [other] })[0]?.id, index: i, degrees: r2(clipDistance(mine, sample(other, 15))) })
    }
    scores.sort((a, b) => a.degrees - b.degrees)
    return { clip: cleanName(clip.name), nearest: scores.slice(0, top), nearCopy: (scores[0]?.degrees ?? 99) < NEAR_COPY }
  })
}

// Copy reference clips into a rig's AnimSaves so Eclipse scenes can cast them.
// The pack is imported once into ServerStorage.TrailerAnimRefs.<pack>; clips are cloned from there.
export async function stage(ids, { rig, log = () => {} } = {}) {
  if (!rig || !/^[\w .-]+$/.test(rig)) throw new Error('give --rig <name of the rig model in Workspace>')
  const { callTool } = await import('./roblox.js')
  const cat = await readCatalog()
  const picked = ids.map(id => cat.clips.find(c => c.id === id) ?? (() => { throw new Error(`no clip "${id}" in the catalog (trailer anim find)`) })())
  const lua = s => JSON.stringify(s) // a JSON string is a valid Luau string literal for these names
  for (const pack of new Set(picked.map(c => c.pack))) {
    const has = await callTool('robloxstudio', 'execute_luau', { code: `local f = game:GetService("ServerStorage"):FindFirstChild("TrailerAnimRefs") return f and f:FindFirstChild(${lua(pack)}) ~= nil` }, 30_000)
    if (/true/.test(has.text)) continue
    await callTool('robloxstudio', 'execute_luau', { code: `local ss = game:GetService("ServerStorage") local f = ss:FindFirstChild("TrailerAnimRefs") or Instance.new("Folder", ss) f.Name = "TrailerAnimRefs" local p = f:FindFirstChild(${lua(pack)}) or Instance.new("Folder", f) p.Name = ${lua(pack)} return p:GetFullName()` }, 30_000)
    log(`anim: importing ${pack} into Studio`)
    await callTool('robloxstudio', 'import_rbxm', { source: { path: cat.packs[pack].file }, parent_path: `ServerStorage.TrailerAnimRefs.${pack}` }, 300_000)
  }
  const out = []
  for (const c of picked) {
    const name = c.id.split('/')[1]
    const res = await callTool('robloxstudio', 'execute_luau', { code: `
local refs = game:GetService("ServerStorage").TrailerAnimRefs:FindFirstChild(${lua(c.pack)})
local rig = workspace:FindFirstChild(${lua(rig)})
if not rig then return "no rig" end
local found = 0
for _, d in refs:GetDescendants() do
  if d:IsA("KeyframeSequence") and d.Name == ${lua(c.source)} then
    found += 1
    if found == ${Number(c.nth ?? 1)} then
      local saves = rig:FindFirstChild("AnimSaves") or Instance.new("Folder", rig)
      saves.Name = "AnimSaves"
      local old = saves:FindFirstChild(${lua(name)}) if old then old:Destroy() end
      local copy = d:Clone() copy.Name = ${lua(name)} copy.Parent = saves
      return copy:GetFullName()
    end
  end
end
return "not found"` }, 30_000)
    if (/no rig|not found/.test(res.text)) throw new Error(`${c.id}: ${res.text.trim()}`)
    log(`anim: ${c.id} → ${rig}.AnimSaves.${name}`)
    out.push({ id: c.id, clip: name })
  }
  return out
}

export async function readRbxm(file, log) {
  if (file.endsWith('.json')) return JSON.parse(await readFile(file, 'utf8'))
  await mkdir(path.join(REFS, '.tmp'), { recursive: true })
  const out = path.join(REFS, '.tmp', `${Date.now()}.json`)
  await run('lune', ['run', path.join(STUDIO_ROOT, 'tools', 'rbxm-anim.luau'), file, out], { cwd: STUDIO_ROOT, log })
  return JSON.parse(await readFile(out, 'utf8'))
}
