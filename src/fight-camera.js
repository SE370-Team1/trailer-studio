// Plans the camera of a fight as Eclipse scene keys: it travels with the attacker, cuts on the swing, takes every
// blow, slows down and arcs on the one that ends it, then pulls back. Pure geometry: camera-studio.js talks to Studio.
import { sceneClock } from './scene-clock.js'
import { POWERS } from './shot-camera.js'

const add = (a, b) => a.map((v, i) => v + b[i])
const sub = (a, b) => a.map((v, i) => v - b[i])
const mul = (a, k) => a.map(v => v * k)
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const size = a => Math.hypot(...a)
const unit = a => mul(a, 1 / (size(a) || 1))
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const rad = d => (d * Math.PI) / 180
const r3 = v => +v.toFixed(3)
const point = v => v.map(r3)

const LEAD = 0.12     // seconds before contact at which the shot changes: mid-swing
const SHORTEST = 0.5  // a shot shorter than this is not read; hits closer than this share one
const BARS = 0.744    // share of a 16:9 frame left between 2.39 letterbox bars

const EASES = {
  sineInOut: a => (1 - Math.cos(Math.PI * a)) / 2, cubicIn: a => a ** 3, cubicOut: a => 1 - (1 - a) ** 3,
  cubicInOut: a => (a < 0.5 ? 4 * a ** 3 : 1 - (-2 * a + 2) ** 3 / 2),
  expoIn: a => (a <= 0 ? 0 : 2 ** (10 * a - 10)), expoOut: a => (a >= 1 ? 1 : 1 - 2 ** (-10 * a)),
}

// Where a path puts its rig at t.
export function pathAt(path, t) {
  if (!path?.length) return null
  if (t < path[0].t) return path[0].pos
  const j = path.findIndex(k => t < k.t)
  if (j < 0) return path.at(-1).pos
  const a = path[j - 1], b = path[j]
  return b.cut ? a.pos : mix(a.pos, b.pos, (EASES[b.ease] ?? (x => x))((t - a.t) / (b.t - a.t)))
}

// The camera a list of keys gives at t (a spline is taken as straight, which is close enough to judge a frame by).
export function cameraAt(keys, t, where) {
  const place = (k, f) => k[f] ?? add(where(k[f + '_at'].target, t), k[f + '_at'].offset ?? [0, 0, 0])
  const carry = (i, f, or) => { for (; i >= 0; i--) if (keys[i][f] !== undefined) return keys[i][f]; return or }
  let j = keys.findIndex(k => t < k.t)
  const i = j < 0 ? keys.length - 1 : Math.max(0, j - 1)
  if (j <= 0 || keys[j].cut) j = i
  const a = keys[i], b = keys[j]
  const k = i === j ? 0 : (EASES[b.ease] ?? (x => x))((t - a.t) / (b.t - a.t))
  const level = (f, or) => carry(i, f, or) + (carry(j, f, or) - carry(i, f, or)) * k
  return { eye: mix(place(a, 'eye'), place(b, 'eye'), k), look: mix(place(a, 'look'), place(b, 'look'), k), fov: level('fov', 70), roll: level('roll', 0) }
}

const axes = cam => {
  const ahead = unit(sub(cam.look, cam.eye)), right = unit(cross(ahead, [0, 1, 0]))
  return { ahead, right, up: cross(right, ahead) }
}

// Where a world point falls in the frame: -1..1 across and up, null behind the camera.
export function project(cam, world) {
  const { ahead, right, up } = axes(cam), d = sub(world, cam.eye), z = dot(d, ahead)
  if (z <= 0.05) return null
  const h = Math.tan(rad(cam.fov) / 2) * z, x = dot(d, right) / (h * (16 / 9)), y = dot(d, up) / h
  const c = Math.cos(rad(cam.roll ?? 0)), s = Math.sin(rad(cam.roll ?? 0))
  return [c * x + (s * y) / (16 / 9), -s * x * (16 / 9) + c * y]
}

// Distance at which something this wide and high (half sizes, studs) fills the frame inside the letterbox.
const fit = (fov, wide, high) => Math.max(high / (Math.tan(rad(fov) / 2) * BARS * 0.92), wide / (Math.tan(rad(fov) / 2) * (16 / 9) * 0.85))

// Angles on a contact. P(base, along the blow, to the camera's side, up) in studs; A attacker, B victim, M between them.
// R6 bodies are four studs wide with their arms: nearer the line than about 4, the closer fighter hides the other.
const ANGLES = {
  side: ({ P, M, K, gap }) => ({ eye: P(M, -0.8, fit(50, gap / 2 + 2 * K, 2.7 * K), 2.9 * K), look: P(M, 0, 0, 2.8 * K), fov: 50, roll: 3, drift: [1.4, -0.9, 0] }),
  low: ({ P, A, B, a, b }) => ({ eye: P(B, 1.7 * b, 4.3 * b, 0.9), look: P(A, 0.9, 0, 3.4 * a), fov: 80, roll: 11, drift: [-0.9, -0.5, 0.2] }),
  high: ({ P, M, K }) => ({ eye: P(M, -2.6 * K, 4.8 * K, 7.6 * K), look: P(M, 0.3, 0, 2.2 * K), fov: 62, roll: -14, drift: [1.4, 0, -0.9] }),
  overAttacker: ({ P, A, B, a, b }) => ({ eye: P(A, -2.4 * a, 4.4 * a, 4.8 * a), look: P(B, -0.6, 0, 2.7 * b), fov: 66, roll: 5, drift: [1.1, -0.2, -0.3] }),
  overVictim: ({ P, A, B, a, b }) => ({ eye: P(B, 2.6 * b, 4.6 * b, 5.2 * b), look: P(A, 0.6, 0, 2.9 * a), fov: 60, roll: -6, drift: [-1.1, -0.2, -0.3] }),
}
const ORDER = Object.keys(ANGLES)

// Pull back until the points are in the frame. The attacker's head and both bodies must read. A low camera stays low.
function framed(shot, points, edge = 0.92) {
  let { eye } = shot
  const seen = () => points.every(w => { const p = project({ ...shot, eye }, w); return p && Math.abs(p[0]) < edge && Math.abs(p[1]) < BARS * 0.97 })
  for (let i = 0; i < 9 && !seen(); i++) {
    const back = add(shot.look, mul(sub(eye, shot.look), 1.1))
    eye = [back[0], Math.max(back[1], Math.min(eye[1], shot.look[1])), back[2]]
  }
  return { ...shot, eye }
}

// hero and foe: { target, at(t) -> root position, scale } with scale 1 for a standard R6 body.
// hits: [{ t, power }] in scene seconds. film: seconds of video to cover (slow motion counts), else up to length.
export function planFight({ hero, foe, hits, length, from = 0, film = null, side = 1, energy = 1 }) {
  hits = [...hits].sort((x, y) => x.t - y.t).filter(h => h.t >= from && h.t <= length)
  if (!hits.length) throw new Error('no hit inside the scene: give the contact times, e.g. --hits 0.9,1.6:finisher')
  const a = hero.scale ?? 1, b = foe.scale ?? 1, K = Math.max(a, b)
  const time = []
  if (energy >= 0.6) for (const [i, h] of hits.entries()) {
    const slow = h.power === 'finisher' ? [h.t - 0.03, h.t + 0.1, 0.2] : h.power === 'heavy' ? [h.t - 0.005, h.t + 0.035, 0.3] : null
    if (!slow || slow[1] > (hits[i + 1]?.t ?? length) - 0.03) continue
    time.push({ t: r3(Math.max(0, slow[0])), rate: slow[2] }, { t: r3(slow[1]), rate: 1 })
  }
  const clock = sceneClock(time)
  const to = Math.min(length, film == null ? length : clock.scene(clock.film(from) + film))
  hits = hits.filter(h => h.t < to)
  if (!hits.length) throw new Error('the shot ends before the first hit')

  let heading = [0, 0, -1]
  const feet = (who, t, k) => sub(who.at(t), [0, 3 * k, 0])
  const around = t => {
    const A = feet(hero, t, a), B = feet(foe, t, b), line = sub(B, A), flat = [line[0], 0, line[2]]
    if (size(flat) > 0.5) heading = unit(flat)
    const u = heading, v = mul([-u[2], 0, u[0]], side)
    return { A, B, M: mix(A, B, 0.5), a, b, K, gap: size(flat), u, v, P: (base, along, out, up) => add(add(base, add(mul(u, along), mul(v, out))), [0, up, 0]) }
  }
  const bodies = t => { const A = hero.at(t), B = foe.at(t); return [add(A, [0, 2 * a, 0]), A, B] }

  const keys = [], shots = []
  const hand = r3(0.6 * energy)
  const cut = (name, t, key) => {
    keys.push({ t: r3(t), ...key, ...(keys.length ? { cut: true } : {}) })
    shots.push({ name, t: r3(t) })
  }
  const go = (t, key) => keys.push({ t: r3(t), ...key })
  const cam = (shot, more) => ({ eye: point(shot.eye), look: point(shot.look), fov: r3(shot.fov), roll: r3(shot.roll * side), ...more })

  // Before the first contact.
  const approach = (start, end) => {
    const travel = sub(hero.at(end), hero.at(start)), flat = [travel[0], 0, travel[2]], c = around((start + end) / 2)
    if (size(flat) > 3 * a) {
      const u = unit(flat), v = mul([-u[2], 0, u[0]], side)
      const off = (along, out, up) => point(add(add(mul(u, along * a), mul(v, out * a)), [0, up * a, 0]))
      const follow = (eye, look, fov, roll) => ({ eye_at: { target: hero.target, offset: eye, lag: 0.1 }, look_at: { target: hero.target, offset: look, lag: 0.04 }, fov, roll: roll * side })
      cut('chase', start, { ...follow(off(-4.8, 3.4, -1.7), off(2, 0, 0.4), 84, -7), handheld: r3(hand * 1.2) })
      go(end, { ...follow(off(-3, 2.7, -1.8), off(3, 0, 0.6), 75, -3), ease: 'spline' })
      return
    }
    const d = fit(46, c.gap / 2 + 2.2 * K, 2.7 * K)
    const shot = (along, out, roll) => framed({ eye: c.P(c.M, along, d * out, 2.1 * K), look: c.P(c.M, 0, 0, 2.7 * K), fov: 46, roll }, bodies(start))
    cut('stalk', start, cam(shot(-2.6 * K, 1.05, 0), { handheld: hand }))
    go(end, cam(shot(0.4 * K, 0.88, -4), { ease: 'spline' }))
  }

  // Walking round the two of them while nothing lands.
  const circle = (start, end) => {
    const c = around((start + end) / 2), d = fit(58, c.gap / 2 + 2 * K, 2.8 * K)
    const step = k => { const g = rad(130 - 80 * k); return cam({ eye: c.P(c.M, d * Math.cos(g), d * Math.sin(g), (1.6 + k) * K), look: c.P(c.M, 0, 0, 2.7 * K), fov: 58, roll: -5 + 5 * k }) }
    cut('circle', start, { ...step(0), handheld: hand })
    go((start + end) / 2, { ...step(0.5), ease: 'spline' })
    go(end, { ...step(1), ease: 'spline' })
  }

  const aftermath = (t, end) => {
    const c = around(end), d = fit(60, c.gap / 2 + 1.8 * K, 2.9 * K)
    const wide = { eye: c.P(c.M, -0.5 * d, 0.87 * d, 1.5 * K), look: c.P(c.M, 0, 0, 2.3 * K), fov: 60, roll: 0 }
    const land = Math.min(t + 0.45, end)
    go(land, cam(wide, { handheld: r3(hand / 2), ease: 'cubicOut' }))
    if (end - land > 0.25) go(end, cam({ ...wide, eye: add(wide.look, mul(sub(wide.eye, wide.look), 0.86)), fov: 55 }, { ease: 'sineInOut' }))
  }

  // Hits that land close together share a shot; a finisher takes one of its own as soon as there is room for it.
  const groups = []
  for (const h of hits) {
    const last = groups.at(-1), start = h.t - LEAD
    if (!last || start - last.start >= (h.power === 'finisher' ? 0.3 : SHORTEST)) groups.push({ start, main: h })
    else if (h.power === 'finisher') last.main = h
  }
  if (groups[0].start - from >= SHORTEST) approach(from, groups[0].start)
  else groups[0].start = from
  // The next angle in turn that shows both fighters; toe to toe, some of them put one behind the other.
  let next = 0
  const pick = (c, t) => {
    const turn = ORDER.map((_, i) => (next + i) % ORDER.length).slice(0, ORDER.length - (next ? 1 : 0))
      .map(i => ({ i, name: ORDER[i], shot: framed(ANGLES[ORDER[i]](c), bodies(t)) })).map(o => ({ ...o, lost: hidden(o.shot, { hero, foe }, t) }))
    const best = turn.find(o => o.lost < 0.35) ?? turn.reduce((x, y) => (y.lost < x.lost ? y : x))
    next = best.i + 1
    return best
  }
  for (const [i, { start, main }] of groups.entries()) {
    const ends = i === groups.length - 1, until = ends ? to : groups[i + 1].start
    const c = around(main.t), done = ends ? Math.max(main.t, hits.at(-1).t) : main.t
    if (main.power === 'finisher') {
      const shot = framed({ ...ANGLES.low(c), fov: 84 }, bodies(main.t), 0.75)
      cut('finisher', start, cam(shot, { handheld: hand }))
      go(main.t, cam(framed({ ...shot, eye: mix(shot.look, shot.eye, 0.9), fov: 62 }, bodies(main.t), 0.75), { ease: 'expoIn' }))
      if (until - main.t < 0.3) continue
      // The slow motion runs until 0.1 past the blow: the camera walks round the two of them while it does.
      const d = fit(58, c.gap / 2 + 2 * K, 2.7 * K), g = rad(104)
      const walk = { eye: c.P(c.M, d * Math.cos(g), d * Math.sin(g), 1.7 * K), look: c.P(c.M, 0.3, 0, 2.8 * K), fov: 58, roll: 6 }
      go(main.t + 0.1, cam(walk, { ease: 'spline' }))
      if (ends) aftermath(done + 0.1, to)
      else go(until, cam({ ...walk, eye: mix(walk.look, walk.eye, 0.9), fov: 54, roll: 2 }, { ease: 'spline' }))
      continue
    }
    const { name, shot } = pick(c, main.t)
    const moved = seconds => {
      const k = Math.min(2.5, Math.max(0.3, seconds / 0.7)), [along, out, up] = shot.drift
      return cam({ ...shot, eye: add(shot.eye, c.P([0, 0, 0], along * k, out * k, up * k)), fov: shot.fov - 5 * Math.min(k, 1.6) }, { ease: 'spline' })
    }
    cut(name, start, cam(shot, { handheld: hand }))
    if (ends && to - done > 0.45) { go(done + 0.1, moved(done + 0.1 - start)); aftermath(done + 0.1, to) }
    else if (!ends && until - main.t > 1.5) { go(main.t + 0.55, moved(0.67)); circle(main.t + 0.55, until) }
    else go(until, moved(until - start))
  }
  function where(target, t) { return (target === hero.target ? hero : foe).at(t) }

  const events = hits.flatMap(h => {
    const k = POWERS[h.power].size * energy, { ahead, right, up } = axes(cameraAt(keys, h.t, where)), u = around(h.t).u
    // The blow carries the camera the way it carries the victim.
    const push = mul([dot(u, right), dot(u, up) + 0.15, -dot(u, ahead)], 0.5 * k)
    const t = r3(h.t), turn = dot(u, right) >= 0 ? -1 : 1
    return [
      { t, type: 'Kick', push: point(push), pitch: r3(1.2 * k), roll: r3(2.6 * k * turn), fov: r3(-7 * k), duration: r3(0.28 + 0.12 * k) },
      { t, type: 'Shake', amplitude: r3(0.16 * k), pitch: r3(2.2 * k), yaw: r3(2.2 * k), roll: r3(2 * k), duration: r3(0.22 + 0.12 * k) },
      // Impact counts scene seconds: a tenth of a second of film is less of them in slow motion.
      ...(h.power === 'finisher' ? [{ t, type: 'Impact', duration: r3(0.1 * (time.findLast(k => k.t <= h.t)?.rate ?? 1)) }] : []),
    ]
  })
  return { keys, time, events, shots, from: r3(from), to: r3(to), film: r3(clock.film(to) - clock.film(from)), hits, where }
}

// Hits whose frame does not show both fighters: [{ t, who }].
export function lostHits(plan, { hero, foe }) {
  return plan.hits.flatMap(h => {
    const cam = cameraAt(plan.keys, h.t, plan.where)
    return [['attacker', hero], ['victim', foe]].filter(([, w]) => { const p = project(cam, w.at(h.t)); return !p || Math.abs(p[0]) > 1 || Math.abs(p[1]) > BARS }).map(([who]) => ({ t: h.t, who }))
  })
}

// Share of the farther fighter's width that the nearer one covers in this view at t (0 = clear).
export function hidden(cam, { hero, foe }, t) {
  const line = sub(foe.at(t), hero.at(t)), u = unit([line[0], 0, line[2]]), v = [-u[2], 0, u[0]]
  const span = w => {
    const k = w.scale ?? 1, xs = [-2, 2].flatMap(o => [-0.5, 0.5].map(d => project(cam, add(w.at(t), add(mul(v, o * k), mul(u, d * k))))))
    return xs.every(Boolean) ? [Math.min(...xs.map(p => p[0])), Math.max(...xs.map(p => p[0]))] : null
  }
  const away = w => size(sub(w.at(t), cam.eye))
  const [near, far] = (away(hero) < away(foe) ? [hero, foe] : [foe, hero]).map(span)
  if (!near || !far) return 1
  return Math.max(0, Math.min(near[1], far[1]) - Math.max(near[0], far[0])) / (far[1] - far[0])
}

// What makes a fight's camera feel dead, read off a saved scene. Empty means nothing obvious.
export function checkCamera(scene) {
  const keys = scene.camera?.keys ?? [], events = scene.events ?? [], out = []
  if (!keys.length) return ['no camera keys: Studio keeps its own view']
  const clock = sceneClock(scene.time), end = scene.length ?? keys.at(-1).t
  const cutAt = keys.map((k, i) => (i === 0 || k.cut ? i : -1)).filter(i => i >= 0)
  cutAt.forEach((i, n) => {
    const shot = keys.slice(i, cutAt[n + 1] ?? keys.length), from = Math.max(0, shot[0].t), to = keys[cutAt[n + 1]]?.t ?? end
    const seconds = clock.film(to) - clock.film(from)
    const eyes = shot.map(k => k.eye).filter(Boolean)
    const travel = eyes.slice(1).reduce((s, e, j) => s + size(sub(e, eyes[j])), 0)
    const lens = shot.map(k => k.fov).filter(Boolean), zoom = lens.length ? Math.max(...lens) - Math.min(...lens) : 0
    if (seconds > 0.7 && !shot.some(k => k.eye_at) && travel < 1.5 * seconds && zoom < 6) out.push(`tripod: ${r3(from)}-${r3(to)}s holds one view for ${r3(seconds)}s of film (the camera moves ${r3(travel)} studs, the lens ${r3(zoom)} degrees)`)
  })
  const contacts = [...new Set(events.filter(e => ['Impact', 'Shake', 'Flash', 'Kick'].includes(e.type)).map(e => e.t))]
  for (const t of contacts) if (!events.some(e => e.type === 'Kick' && Math.abs(e.t - t) < 0.05)) out.push(`contact at ${t}s: the camera does not take the blow (add a Kick)`)
  for (const e of events) if (e.type === 'Shake' && !e.pitch && !e.yaw) out.push(`shake at ${e.t}s only moves the camera ${e.amplitude ?? 0.3} studs, which hardly shows: give it pitch and yaw`)
  if (contacts.length && !keys.some(k => k.roll)) out.push('the horizon is level in every shot: tilt the attacks (roll 6-14)')
  if (contacts.length && !keys.some(k => k.handheld)) out.push('no hand on the camera: handheld 0.6 for a fight')
  const later = contacts.filter(t => t > clock.scene(0.9))
  if (later.length && !keys.some(k => k.cut && later.some(t => t - k.t >= 0 && t - k.t < 0.3))) out.push('no contact is cut on the swing: change angle 0.10-0.14s before it')
  return out
}
