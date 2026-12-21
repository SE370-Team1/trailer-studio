// A camera for footage that is already shot: pushes, a hand on the camera, and a blow to it on every contact.
// It is baked into the shot's own file, handles included, so a contact stays on its frame when the clip is moved or
// trimmed on the timeline. All values here reach an ffmpeg filter graph: spec.js lets only numbers and names in.
export const MOVES = {
  still: 'Đứng yên (chỉ giật khi trúng đòn)',
  handheld: 'Cầm tay',
  push: 'Đẩy vào',
  pull: 'Kéo ra',
  drift: 'Trượt ngang',
  tilt: 'Nghiêng khung',
  crash: 'Zoom gấp vào cú đánh',
  whip: 'Lia gấp vào cảnh',
}
export const MOVE_NAMES = Object.keys(MOVES)
// size: how hard the camera takes the blow; stop: seconds the picture holds on the contact frame.
export const POWERS = { light: { size: 0.55, stop: 0 }, heavy: { size: 1, stop: 0.07 }, finisher: { size: 1.6, stop: 0.13 } }
export const POWER_NAMES = Object.keys(POWERS)

const SUB = 12        // camera positions per frame
const SHUTTER = 6     // how many of them the shutter stays open for (180 degrees): this is the motion blur
const CATCH_UP = 0.45 // seconds after a hold by which the action is back in time, so later hits stay on their beat
const f = x => String(+Number(x).toFixed(5))

// Hits of a shot with the seconds each may hold: never so long that the action can't catch up before the next one.
export function hitStops(camera, length) {
  const hits = [...camera.hits].sort((a, b) => a.at - b.at)
  return hits.map((h, i) => {
    const room = Math.min(CATCH_UP, (hits[i + 1]?.at ?? length) - h.at)
    const hold = camera.stop === false ? 0 : Math.min(POWERS[h.power].stop, room * 0.4)
    return { ...h, room, hold: hold < 0.03 ? 0 : hold }
  })
}

// Where a moment of the footage lands once the holds are in. Outside the holds nothing moves.
export function heldTime(stops, t) {
  for (const h of stops) if (h.hold && t > h.at && t < h.at + h.room) return h.at + h.hold + (t - h.at) * (1 - h.hold / h.room)
  return t
}

const sum = list => (list.length ? list.join('+') : '0')

// The camera as ffmpeg expressions of t (seconds into the shot): zoom, x and y as shares of the frame, roll in radians.
export function cameraMotion(camera, length) {
  const e = camera.energy, L = f(length)
  const hand = camera.move === 'handheld' ? 1 : camera.hits.length ? 0.55 : 0.35
  const wave = (a, b, c) => `(sin(${f(a)}*t+${f(b)})+0.55*sin(${f(a * 2.7)}*t+${f(c)})+0.2*sin(${f(a * 7.3)}*t+${f(b + c)}))`
  const x = [`${f(0.0045 * e * hand)}*${wave(4.1, 1.3, 4.0)}`]
  const y = [`${f(0.006 * e * hand)}*${wave(3.3, 5.1, 0.7)}`]
  const roll = [`${f(0.006 * e * hand)}*${wave(2.7, 2.2, 3.9)}`]
  const zoom = [f(1.03 + 0.03 * e)]
  const s = `clip(t/${L},0,1)`, first = camera.hits[0]?.at ?? length / 2
  if (camera.move === 'push') zoom.push(`(1+${f(0.14 * e)}*${s})`)
  if (camera.move === 'pull') zoom.push(`(1+${f(0.16 * e)}*pow(1-${s},2))`)
  if (camera.move === 'drift') { zoom.push(f(1 + 0.08 * e)); x.push(`${f(0.055 * e)}*(${s}-0.5)`) }
  if (camera.move === 'tilt') { zoom.push(f(1 + 0.1 * e)); roll.push(`${f(0.11 * e)}*(${s}-0.35)`) }
  // A crash zoom arrives on the contact, then eases off a little. Without hits it lands mid-shot.
  if (camera.move === 'crash') zoom.push(`(1+${f(0.42 * e)}*if(lt(t,${f(first)}),pow(clip((t-${f(first - 0.22)})/0.22,0,1),3),1-0.35*clip((t-${f(first)})/0.6,0,1)))`)
  if (camera.move === 'whip') { zoom.push(`(1+${f(0.3 * e)}*pow(1-clip(t/0.4,0,1),2))`); x.push(`${f(-0.16 * e)}*pow(1-clip(t/0.32,0,1),2)`) }
  camera.hits.forEach((h, i) => {
    const k = POWERS[h.power].size * e, side = i % 2 ? -1 : 1, d = 0.32 + 0.12 * k
    const u = `(t-${f(h.at)})`, on = `between(t,${f(h.at)},${f(h.at + d)})`
    // Lean in for the last tenth of a second, take the blow on the contact frame, spring back past rest.
    const lean = `between(t,${f(h.at - 0.1)},${f(h.at)})*pow(clip((t-${f(h.at - 0.1)})/0.1,0,1),3)`
    const spring = `${on}*exp(-5*${u}/${f(d)})*cos(7.85*${u}/${f(d)})`
    const rattle = `${on}*pow(1-${u}/${f(d)},2)`
    zoom.push(`(1+${f(0.12 * k)}*(${lean}+${spring}))`)
    x.push(`${f(0.014 * k * side)}*${spring}`, `${f(0.011 * k)}*${rattle}*sin(${f(71 + 6 * i)}*${u}+${f(i)})`)
    y.push(`${f(-0.016 * k)}*${spring}`, `${f(0.015 * k)}*${rattle}*sin(${f(89 + 5 * i)}*${u}+${f(1 + i)})`)
    roll.push(`${f(0.028 * k * side)}*${spring}`, `${f(0.009 * k)}*${rattle}*sin(${f(63 + 4 * i)}*${u})`)
  })
  return { zoom: zoom.join('*'), x: sum(x), y: sum(y), roll: sum(roll) }
}

// The filter for one shot's file. from: where the shot starts in the file; rate: the speed the timeline plays it at.
export function cameraFilter(camera, { length, fps, from = 0, rate = 1 }) {
  // A contact is a frame, not a moment between two: the hold has to freeze that very frame. A hair early, so that
  // rounding never leaves the frame's first camera position before the blow and the rest after it (a double image).
  camera = { ...camera, hits: camera.hits.map(h => ({ ...h, at: Math.max(0, Math.round(h.at * fps) / fps - 1e-4) })) }
  const stops = hitStops(camera, length)
  const m = cameraMotion(camera, length)
  const t = `(((in-1)/${fps * SUB}-${f(from)})/${f(rate)})`
  const at = expr => expr.replace(/\bt\b/g, 'ld(0)')
  // Registers: 0 time, 1 roll, 2 x, 3 y, 4 zoom. The zoom is never less than what keeps the frame's corners on the picture.
  const setup = `st(0,${t});st(1,${at(m.roll)});st(2,clip(${at(m.x)},-0.2,0.2));st(3,clip(${at(m.y)},-0.2,0.2));` +
    `st(4,max(${at(m.zoom)},max((cos(ld(1))+abs(sin(ld(1)))*H/W)/(1-2*abs(ld(2))),(cos(ld(1))+abs(sin(ld(1)))*W/H)/(1-2*abs(ld(3))))));`
  const corner = (sx, sy) => [
    `${setup}W*(0.5+ld(2))+(${sx}*W/2*cos(ld(1))-(${sy})*H/2*sin(ld(1)))/ld(4)`,
    `${setup}H*(0.5+ld(3))+(${sx}*W/2*sin(ld(1))+(${sy})*H/2*cos(ld(1)))/ld(4)`,
  ]
  const quad = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sy], i) => corner(sx, sy).map((v, k) => `${'xy'[k]}${i}='${v}'`)).join(':')
  const held = stops.filter(h => h.hold)
  const clock = `((T-${f(from)})/${f(rate)})`
  const retime = held.length
    ? `setpts='(T${held.map(h => `+${f(rate)}*if(gt(${clock},${f(h.at + 0.5 / fps)})*lt(${clock},${f(h.at + h.room)}),${f(h.hold)}*(1-(${clock}-${f(h.at)})/${f(h.room)}),0)`).join('')})/TB',`
    : ''
  const shutter = Array.from({ length: SUB }, (_, i) => (i < SHUTTER ? 1 : 0)).join(' ')
  return `${retime}fps=${fps},fps=${fps * SUB},perspective=${quad}:interpolation=linear:sense=source:eval=frame,` +
    `tmix=frames=${SUB}:weights='${shutter}',select='eq(mod(n,${SUB}),${SUB - 1})',setpts=N/(${fps}*TB),fps=${fps}`
}
