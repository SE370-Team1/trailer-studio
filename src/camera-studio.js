// Fight cameras for Eclipse scenes: reads a saved scene, plans its camera (fight-camera.js), keeps it out of the walls
// and saves it under a new name. The scene it started from is never written to.
import { readFile } from 'node:fs/promises'
import * as roblox from './roblox.js'
import { sceneClock } from './scene-clock.js'
import { POWER_NAMES } from './shot-camera.js'
import { cameraAt, checkCamera, hidden, lostHits, pathAt, planFight } from './fight-camera.js'

const CONTACT = ['Impact', 'Shake', 'Kick', 'Flash']
const round = v => +v.toFixed(3)
const json = v => (typeof v === 'string' ? JSON.parse(v) : v)
const isFile = name => /\.json$/i.test(name)

// --hits 0.9,1.6:finisher
export function parseHits(text) {
  return String(text).split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const [t, power = 'heavy'] = s.split(':')
    if (!(Number(t) >= 0) || t === '') throw new Error(`hits: "${s}" is not a time in seconds`)
    if (!POWER_NAMES.includes(power)) throw new Error(`hits: power must be one of ${POWER_NAMES.join(', ')}`)
    return { t: Number(t), power }
  })
}

// Contacts a scene already marks with its effects; the last one ends the fight.
export function sceneHits(scene) {
  const times = [...new Set((scene.events ?? []).filter(e => CONTACT.includes(e.type)).map(e => e.t))].sort((a, b) => a - b)
  const hits = times.filter((t, i) => i === 0 || t - times[i - 1] > 0.08)
  return hits.map((t, i) => ({ t, power: i === hits.length - 1 ? 'finisher' : 'heavy' }))
}

async function readScenes(name) {
  if (isFile(name)) return [JSON.parse(await readFile(name, 'utf8'))].flat()
  const res = await roblox.eclipse('get_scene', { name }, 15_000)
  if (!res.json?.scene) throw new Error(`cannot read scene "${name}": ${res.text.slice(0, 200)}`)
  return [{ ...res.json.scene, length: res.json.length }]
}

const FIND = 'local function find(p) local n = game for _, s in string.split(p, ".") do n = n and n:FindFirstChild(s) end return n end'
const lua = v => `game:GetService("HttpService"):JSONDecode(${JSON.stringify(JSON.stringify(v))})`

const measureLua = rigs => `${FIND}
local out = {}
for i, path in ${lua(rigs)} do
	local m = find(path)
	local root = m and (m:FindFirstChild("HumanoidRootPart") or m.PrimaryPart)
	if root then
		local at, pivot = root.Position, m:GetPivot().Position
		out[i] = { target = path .. "." .. root.Name, pos = { at.X, at.Y, at.Z }, up = at.Y - pivot.Y, scale = root.Size.Y / 2 }
	else out[i] = { missing = true } end
end
return game:GetService("HttpService"):JSONEncode(out)`

// Pulls each eye in front of whatever stands between it and what it looks at, and off the ground. Invisible parts do not count.
const clearLua = (views, cast) => `${FIND}
local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude
local skip = {}
for _, path in ${lua(cast)} do table.insert(skip, find(path)) end
params.FilterDescendantsInstances = skip
local function ray(from, by)
	for _ = 1, 20 do
		local hit = workspace:Raycast(from, by, params)
		if not hit or hit.Instance:IsA("Terrain") or hit.Instance.Transparency < 0.95 then return hit end
		table.insert(skip, hit.Instance)
		params.FilterDescendantsInstances = skip
	end
end
local out = {}
for i, v in ${lua(views)} do
	local look, eye = Vector3.new(table.unpack(v.look)), Vector3.new(table.unpack(v.eye))
	local wanted, by = eye, eye - look
	local wall = ray(look, by)
	if wall then eye = wall.Position - by.Unit * 0.6 end
	local floor = ray(eye + Vector3.new(0, 1.5, 0), Vector3.new(0, -2.1, 0))
	if floor then eye = Vector3.new(eye.X, floor.Position.Y + 0.6, eye.Z) end
	out[i] = { eye = { eye.X, eye.Y, eye.Z }, moved = (eye - wanted).Magnitude }
end
return game:GetService("HttpService"):JSONEncode(out)`

async function clearView(plan, cast) {
  const views = plan.keys.map(k => { const { eye, look } = cameraAt([{ ...k, cut: undefined }], k.t, plan.where); return { eye, look } })
  const fixed = json(await roblox.luau(clearLua(views, cast)))
  const keys = plan.keys.map((k, i) => {
    if (!(fixed[i].moved > 0.05)) return k
    if (k.eye) return { ...k, eye: fixed[i].eye.map(round) }
    return { ...k, eye_at: { ...k.eye_at, offset: k.eye_at.offset.map((v, n) => round(v + fixed[i].eye[n] - views[i].eye[n])) } }
  })
  return { plan: { ...plan, keys }, moved: fixed.reduce((s, f) => s + f.moved, 0) }
}

// Puts a plan on a scene. Camera, contacts and slow motion are replaced; cast, props and every other event stay.
export function withPlan(scene, plan, name) {
  const near = e => plan.hits.some(h => Math.abs(h.t - e.t) <= 0.08)
  const kept = (scene.events ?? []).filter(e => !['Shake', 'Kick', 'Impact'].includes(e.type) || !near(e))
  return { ...scene, name, camera: { ...scene.camera, keys: plan.keys }, time: plan.time.length ? plan.time : scene.time ?? [], events: [...kept, ...plan.events].sort((a, b) => a.t - b.t) }
}

export async function planCamera(source, { hero, foe, hits, side, energy = 1, film, from = 0, as, force, dry, preview, log = () => {} }) {
  const offline = isFile(source)
  const scenes = await readScenes(source)
  if (scenes.length > 1) throw new Error('the file holds several scenes: give one scene per file')
  const scene = scenes[0], cast = scene.cast ?? []
  let names = cast.map(m => m.rig)
  if (!offline && names.some(n => n.startsWith('rig:'))) names = (await roblox.eclipse('list_scenes', {}, 15_000)).json.find(s => s.name === scene.name)?.cast ?? names
  if (cast.length < 2) throw new Error('a fight needs two rigs in the scene')
  const measured = offline ? names.map(n => ({ target: n + '.HumanoidRootPart', pos: [0, 3, 0], up: 0, scale: 1 })) : json(await roblox.luau(measureLua(names)))
  const who = i => {
    const m = measured[i], path = cast[i].path
    if (m.missing) throw new Error(`${names[i]} is not in the open place`)
    return { name: names[i], target: m.target, scale: m.scale, at: t => { const p = pathAt(path, t); return p ? [p[0], p[1] + m.up, p[2]] : m.pos } }
  }
  const index = (text, label) => {
    const i = names.findIndex(n => n === text || n.split('.').at(-1) === text)
    if (i < 0) throw new Error(`${label} "${text}" is not in the scene. Its cast: ${names.join(', ')}`)
    return i
  }
  const list = hits ?? sceneHits(scene)
  if (!list.length) throw new Error('the scene marks no contact: give the times, e.g. --hits 0.9,1.6:finisher')
  const h = hero ? index(hero, 'hero') : 0, A = who(h)
  const far = i => { try { return Math.hypot(...who(i).at(list[0].t).map((v, n) => v - A.at(list[0].t)[n])) } catch { return Infinity } }
  const f = foe ? index(foe, 'foe') : names.map((_, i) => i).filter(i => i !== h).sort((x, y) => far(x) - far(y))[0], B = who(f)
  log(`${A.name} against ${B.name}, hits at ${list.map(x => `${x.t}s (${x.power})`).join(', ')}`)

  // The side of the line: the one asked for, else the one with fewer walls, else where the scene's camera already stands.
  const a = A.at(list[0].t), b = B.at(list[0].t), eye = scene.camera?.keys?.find(k => k.eye)?.eye
  const stands = eye && (eye[0] - a[0]) * -(b[2] - a[2]) + (eye[2] - a[2]) * (b[0] - a[0]) < 0 ? -1 : 1
  let best = null
  for (const s of side ? [side] : [stands, -stands]) {
    const plan = planFight({ hero: A, foe: B, hits: list, length: scene.length, from, film, side: s, energy })
    const r = offline ? { plan, moved: 0 } : await clearView(plan, names)
    if (!best || r.moved < best.moved - 1) best = r
  }
  const { plan, moved } = best
  const name = as ?? `${scene.name}_cam`
  const next = withPlan(scene, plan, name)
  const clock = sceneClock(next.time)
  const notes = [
    ...(moved > 0.05 ? [`walls or ground moved the camera ${round(moved)} studs in all: look at those shots`] : []),
    ...lostHits(plan, { hero: A, foe: B }).map(l => `the ${l.who} is out of frame at ${l.t}s`),
    ...plan.hits.filter(x => hidden(cameraAt(plan.keys, x.t, plan.where), { hero: A, foe: B }, x.t) > 0.6).map(x => `one fighter hides the other at ${x.t}s: try the other side (--side)`),
    ...(offline ? ['planned from a file: body sizes, walls and ground were not checked'] : []),
  ]
  if (!dry && !offline) {
    if (name === scene.name) throw new Error('save the camera under another name: the scene it started from is kept')
    const saved = (await roblox.eclipse('list_scenes', {}, 15_000)).json ?? []
    if (!force && saved.some(s => s.name === name)) throw new Error(`scene "${name}" exists: add --force to replace it, or --as <name>`)
    await roblox.eclipse('save_scene', { scene: next, overwrite: !!force, preview: !!preview }, 60_000)
  }
  return { name, scene: next, plan, notes, saved: !dry && !offline, film: round(clock.film(plan.to) - clock.film(plan.from)) }
}

// Reads one scene, a .json of scenes, or every scene in the open place, and says what keeps each camera flat.
export async function checkScenes(source) {
  let scenes
  if (source) scenes = await readScenes(source)
  else {
    const all = (await roblox.eclipse('list_scenes', {}, 15_000)).json
    if (!Array.isArray(all)) throw new Error('Roblox Studio is not connected')
    scenes = []
    for (const s of all) scenes.push(...await readScenes(s.name))
  }
  return scenes.map(s => ({ name: s.name, problems: checkCamera(s) }))
}
