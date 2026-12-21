import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFile, writeFile, rm, stat, access } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { run } from './exec.js'
import { paths, ensure } from './paths.js'
import { allShots } from './spec.js'
import * as roblox from './roblox.js'
import { sceneClock } from './scene-clock.js'
import { cameraFilter } from './shot-camera.js'

const exists = f => access(f).then(() => true, () => false)
const encode = ['-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-g', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const fit = p => `scale=${p.width}:${p.height}:force_original_aspect_ratio=decrease,pad=${p.width}:${p.height}:(ow-iw)/2:(oh-ih)/2,setsar=1`

// Footage keeps this much extra at both ends, so a cut can be slid or lengthened on the timeline.
// Explicit scope reframing keeps the original footage file instead of baking a crop into it.
export const fileFrameFilter = (p, shot) => {
  if (shot.frameY == null) return fit(p)
  if (!Number.isFinite(shot.frameY) || shot.frameY < 0 || shot.frameY > 1) throw new Error('frame_y must be between 0 and 1')
  return `scale=${p.width}:${p.height}:force_original_aspect_ratio=increase:force_divisible_by=2,crop=${p.width}:${p.height}:(iw-ow)/2:(ih-oh)*${shot.frameY},setsar=1`
}

export const HANDLE = 2

async function shotKey(p, shot) {
  const parts = [shot.source, shot.scene, shot.file, shot.from, shot.rate, shot.length, shot.capture, shot.color, p.fps, p.width, p.height]
  if (shot.source === 'scene') parts.push(p.capture.crop, p.capture.motion_blur, p.capture.screen)
  if (shot.source === 'scene' && shot.lighting) parts.push(shot.lighting)
  if (shot.source === 'file') {
    const s = await stat(path.resolve(p.dir, shot.file)).catch(() => null)
    parts.push(s?.size, s?.mtimeMs, 'handles', HANDLE)
    if (shot.frameY != null) parts.push('frameY', shot.frameY)
  }
  return createHash('sha1').update(JSON.stringify(parts)).digest('hex').slice(0, 16)
}

export const shotFile = (p, shot) => path.join(paths(p).shots, `${shot.id}.mp4`)

// A shot with a camera has a second file: the footage with the camera on it. The footage itself stays as it was shot,
// so trying another camera never films anything again. Bump CAMERA when shot-camera.js draws the same settings differently.
const CAMERA = 1
export const cutFile = (p, shot) => (shot.camera ? path.join(paths(p).shots, `${shot.id}.cam.mp4`) : shotFile(p, shot))
const cameraKey = (key, shot) => createHash('sha1').update(JSON.stringify([key, CAMERA, shot.camera])).digest('hex').slice(0, 16)
const storedKey = file => readFile(file.replace(/\.mp4$/, '.json'), 'utf8').then(t => JSON.parse(t).key, () => null)

async function applyCamera(p, shot, key, { force, log }) {
  const file = cutFile(p, shot)
  const want = cameraKey(key, shot)
  if (!force && await exists(file) && await storedKey(file) === want) return
  const { in: from, rate } = await shotMedia(p, shot)
  log(`  camera: ${shot.camera.move}${shot.camera.hits.length ? `, ${shot.camera.hits.length} hit(s)` : ''}`)
  const { out } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate', '-of', 'csv=p=0', shotFile(p, shot)], { quiet: true })
  const [a, b] = out.trim().split('/').map(Number)
  await run('ffmpeg', ['-y', '-v', 'error', '-i', shotFile(p, shot), '-vf', cameraFilter(shot.camera, { length: shot.length, fps: Math.round(a / (b || 1)) || p.fps, from, rate }), ...encode, file], { log })
  await writeFile(file.replace(/\.mp4$/, '.json'), JSON.stringify({ key: want, at: new Date().toISOString() }))
}

// Where the shot starts inside its file, and its speed (footage only; everything else is cut to length).
export async function shotMedia(p, shot) {
  const m = await readFile(shotFile(p, shot).replace(/\.mp4$/, '.json'), 'utf8').then(JSON.parse, () => ({}))
  return { in: m.in ?? 0, rate: m.rate ?? 1 }
}

export async function shotState(p) {
  const out = {}
  for (const shot of allShots(p)) {
    const file = shotFile(p, shot), key = await shotKey(p, shot)
    const fresh = async (f, k) => await exists(f) && await storedKey(f) === k
    out[shot.id] = !(await exists(file)) ? 'missing' : !(await fresh(file, key)) ? 'stale'
      : shot.camera && !(await fresh(cutFile(p, shot), cameraKey(key, shot))) ? 'camera' : 'ready'
  }
  return out
}

// Capture every shot whose inputs changed (or the ones named in only).
export async function captureAll(p, { only, force = false, log = () => {}, progress = () => {} } = {}) {
  await ensure(paths(p).shots)
  const shots = allShots(p).filter(s => !only?.length || only.includes(s.id) || only.includes(s.segment))
  for (const [i, shot] of shots.entries()) {
    const file = shotFile(p, shot)
    const key = await shotKey(p, shot)
    const meta = file.replace(/\.mp4$/, '.json')
    if (!force && await exists(file) && await storedKey(file) === key) {
      log(`shot ${shot.id}: up to date`)
      if (shot.camera) await applyCamera(p, shot, key, { log })
      continue
    }
    log(`shot ${shot.id} (${i + 1}/${shots.length}): ${shot.source}${shot.source === 'scene' ? ' / ' + shot.capture : ''}, ${shot.length}s`)
    progress({ step: 'capture', shot: shot.id, index: i, total: shots.length })
    let extra = {}
    if (shot.source === 'placeholder') await placeholder(p, shot, file, log)
    else if (shot.source === 'black') await solid(p, shot, file, log, 'black')
    else if (shot.source === 'file') extra = await fromFile(p, shot, file, log)
    else if (shot.capture === 'frames') await framesCapture(p, shot, file, log, progress)
    else await realtimeCapture(p, shot, file, log)
    await writeFile(meta, JSON.stringify({ key, at: new Date().toISOString(), ...extra }))
    if (shot.camera) await applyCamera(p, shot, key, { force: true, log })
  }
}

async function solid(p, shot, file, log, color) {
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${color}:s=${p.width}x${p.height}:r=${p.fps}:d=${shot.length}`, ...encode, '-t', String(shot.length), file], { log })
}

const hueOf = id => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

async function placeholder(p, shot, file, log) {
  const color = shot.color ?? `hsl(${hueOf(shot.id)},45%,22%)`
  const rgb = color.startsWith('hsl') ? hslHex(color) : color
  const src = `color=c=${rgb}:s=${p.width}x${p.height}:r=${p.fps}:d=${shot.length}`
  // The label is drawn by the composition (PLACEHOLDER tag), so ffmpeg needs no drawtext.
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', src, '-vf', 'vignette=PI/4', ...encode, '-t', String(shot.length), file], { log })
}

function hslHex(hsl) {
  const [h, s, l] = hsl.match(/[\d.]+/g).map(Number)
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = n => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `0x${f(0)}${f(8)}${f(4)}`
}

async function fromFile(p, shot, file, log) {
  const src = path.resolve(p.dir, shot.file)
  if (!(await exists(src))) throw new Error(`shot ${shot.id}: file not found: ${src}`)
  // Kept at the footage's own speed and frame rate (up to 60): the timeline sets the speed, so slow motion stays smooth and editable.
  const { out } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate:format=duration', '-of', 'json', src], { quiet: true })
  const info = JSON.parse(out)
  const [a, b] = (info.streams?.[0]?.avg_frame_rate ?? '30/1').split('/').map(Number)
  const fps = Math.min(60, Math.max(p.fps, Math.round((a / (b || 1)) || p.fps)))
  const inAt = Math.min(HANDLE, shot.from)
  const start = shot.from - inAt
  const length = Math.min(shot.from + shot.length * shot.rate + HANDLE, Number(info.format?.duration) || Infinity) - start
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(start), '-i', src, '-vf', `${fileFrameFilter(p, shot)},fps=${fps}`, ...encode, '-t', length.toFixed(3), file], { log })
  return { in: +inAt.toFixed(3), rate: shot.rate }
}

// Per-shot lighting: copy ServerStorage.TrailerLighting.<name> onto Lighting before the scene plays.
// A preset is any instance whose attributes are Lighting properties (ClockTime, Ambient, ...) and whose
// children are the Sky, Atmosphere and post effects to use. The name is checked by spec.js (LIGHTING_NAME).
export const lightingLua = name => `
local L = game:GetService("Lighting")
local folder = game:GetService("ServerStorage"):FindFirstChild("TrailerLighting")
local p = folder and folder:FindFirstChild(${JSON.stringify(name)})
if not p then error("no lighting preset ServerStorage.TrailerLighting." .. ${JSON.stringify(name)}) end
for k, v in p:GetAttributes() do L[k] = v end
for _, c in L:GetChildren() do
  if c:IsA("PostEffect") or c:IsA("Atmosphere") or c:IsA("Sky") then c:Destroy() end
end
for _, c in p:GetChildren() do c:Clone().Parent = L end
return p.Name`

async function applyLighting(shot, log) {
  if (!shot.lighting) return
  await roblox.luau(lightingLua(shot.lighting))
  log(`  lighting ${shot.lighting}`)
  await sleep(800) // sky and atmosphere need a moment before the first frame
}

// Deterministic: hold the scene at each frame time, screenshot the viewport. ~1 s per frame.
async function framesCapture(p, shot, file, log, progress) {
  const sub = p.capture.motion_blur === true ? 2 : p.capture.motion_blur || 1
  const rate = p.fps * sub
  const n = Math.ceil(shot.length * rate)
  // The scene's own slow motion: a held frame knows nothing of it, so each frame's scene time is worked out here.
  const { length: sceneLen, clock } = await sceneInfo(shot.scene)
  const first = clock.film(shot.from)
  const end = clock.scene(first + shot.length * shot.rate)
  if (sceneLen != null && end > sceneLen + 0.01) throw new Error(`shot ${shot.id}: ends at ${end.toFixed(2)}s but scene ${shot.scene} is ${sceneLen}s long`)
  const dir = path.join(paths(p).frames, shot.id)
  await rm(dir, { recursive: true, force: true })
  await ensure(dir)
  await applyLighting(shot, log)
  const started = Date.now()
  try {
    for (let i = 0; i < n; i++) {
      const at = clock.scene(first + (i / rate) * shot.rate)
      await roblox.eclipse('preview_scene', { name: shot.scene, at, seconds: 5, vfx: true }, 30_000)
      await sleep(p.capture.settle_ms)
      await writeFile(path.join(dir, `f${String(i).padStart(5, '0')}.png`), await roblox.screenshot())
      if (i % 10 === 0 || i === n - 1) {
        const left = ((Date.now() - started) / (i + 1)) * (n - i - 1)
        log(`  frame ${i + 1}/${n}, about ${Math.ceil(left / 1000)}s left`)
        progress({ step: 'capture', shot: shot.id, frame: i + 1, frames: n })
      }
    }
  } finally {
    await roblox.eclipse('stop_scene', {}).catch(() => {})
  }
  const blur = sub > 1 ? `tmix=frames=${sub},fps=${p.fps},` : ''
  await run('ffmpeg', ['-y', '-v', 'error', '-framerate', String(rate), '-i', path.join(dir, 'f%05d.png'), '-vf', `${p.capture.crop ? cropOf(p) + ',' : ''}${blur}${fit(p)}`, ...encode, '-t', String(shot.length), file], { log })
}

const cropOf = p => {
  const [x, y, w, h] = p.capture.crop
  return `crop=${w}:${h}:${x}:${y}`
}

// Fast: record the screen with ffmpeg while the scene plays in Studio at normal speed.
// The scene starts PRE_ROLL scene seconds before the shot and runs TAIL past it where the scene allows, so the shot
// is cut from a scene that is already running. The start is read off the recording: the first frame that jumps from
// the view Studio showed before (a different camera) to the scene.
const PRE_ROLL = 0.5
const TAIL = 0.3
const JUMP = 5 // mean absolute difference per pixel (0-255) between consecutive 64x36 grey thumbnails

async function sceneInfo(name) {
  const { json } = await roblox.eclipse('get_scene', { name }, 15_000)
  return { length: json?.length ?? null, clock: sceneClock(json?.scene?.time) }
}

async function realtimeCapture(p, shot, file, log) {
  const raw = file.replace(/\.mp4$/, '.raw.mp4')
  await applyLighting(shot, log)
  // Seconds of video and seconds of scene differ wherever the scene has slow motion.
  const { length: sceneLen, clock } = await sceneInfo(shot.scene)
  const seconds = (a, b) => (clock.film(b) - clock.film(a)) / shot.rate
  const end = clock.scene(clock.film(shot.from) + shot.length * shot.rate)
  if (sceneLen != null && end > sceneLen + 0.01) throw new Error(`shot ${shot.id}: ends at ${end.toFixed(2)}s but scene ${shot.scene} is ${sceneLen}s long`)
  const pre = Math.min(shot.from, PRE_ROLL)
  const to = sceneLen == null ? end : Math.min(sceneLen, clock.scene(clock.film(end) + TAIL * shot.rate))
  await roblox.eclipse('stop_scene', {}).catch(() => {})
  const preSec = seconds(shot.from - pre, shot.from)
  const recordFor = preSec + shot.length + 4
  const args = ['-y', '-v', 'error', '-progress', 'pipe:1', '-f', 'avfoundation', '-capture_cursor', '0', '-framerate', '60', '-i', `${p.capture.screen}:none`,
    '-t', String(recordFor), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p', raw]
  const rec = spawn('ffmpeg', args)
  let errTail = ''
  rec.stderr.on('data', c => { errTail = (errTail + c).slice(-2000) })
  const ended = new Promise((resolve, reject) => rec.on('close', code => (code === 0 ? resolve() : reject(new Error(`screen recording failed (${code}). Give your terminal Screen Recording permission in System Settings > Privacy & Security.\n${errTail}`)))))
  // The first progress line tells when frames started flowing: wall clock minus recorded time.
  const recStart = await new Promise((resolve, reject) => {
    let buf = ''
    const timer = setTimeout(() => reject(new Error('screen recording did not start in 10s')), 10_000)
    rec.stdout.on('data', c => {
      buf += c
      const m = buf.match(/out_time_us=(\d+)/g)
      if (m) {
        const us = Number(m.at(-1).split('=')[1])
        if (us > 0) { clearTimeout(timer); resolve(Date.now() - us / 1000) }
      }
    })
    ended.catch(reject)
  })
  await sleep(500)
  const playAt = Date.now()
  await roblox.eclipse('preview_scene', { name: shot.scene, from: shot.from - pre, to, speed: shot.rate, vfx: true })
  await ended
  await roblox.eclipse('stop_scene', {}).catch(() => {})

  const called = (playAt - recStart) / 1000
  const look = Math.max(0, called - 0.05)
  const d = await frameDiffs(p, raw, look, 1.5 + preSec + shot.length + 0.3)
  const fps = 60
  // A cut, the scene appearing or Studio leaving it is a spike: far above the frames around it (motion is not).
  const jumps = d.map((v, i) => (i > 0 && v > JUMP && v > 2 * Math.max(d[i - 1] ?? 0, d[i + 1] ?? 0, 1) ? i : -1)).filter(i => i > 0)
  const near = (at, lo, hi) => jumps.filter(i => i >= at + lo && i <= at + hi).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]
  const n = Math.round(shot.length * fps)
  const notes = []
  let s
  if (jumps.length) {
    // The last jump is Studio leaving the scene when it reaches `to`; it is steadier than the first frame, which can
    // appear a few frames after the scene clock started. Count back from it, then snap to a cut within 3 frames.
    s = jumps.at(-1) - Math.round(seconds(shot.from, to) * fps)
    const cut = near(s, -3, 3)
    notes.push(cut === undefined ? 'synced to the scene end' : 'synced to the scene end and a cut')
    if (cut !== undefined) s = cut
    // Near the scene start the first frames are never drawn (the clock runs before the first frame): start on the first drawn one.
    const shown = jumps.find(i => i > s && i <= s + 12 && i === jumps[0])
    if (shown !== undefined) { s = shown; notes.push('started on the first drawn frame') }
  } else {
    s = Math.round((called + (p.capture.sync_offset ?? 0.5) + preSec - look) * fps)
    notes.push('start estimated (no view change found)')
  }
  // A cut (or the end of the scene) a few frames early: keep the clean part and hold its last frame.
  let good = n
  const early = jumps.find(i => i > s + n - 5 && i < s + n)
  if (early !== undefined) { good = early - s; notes.push(`last ${n - good} frame(s) held`) }
  const start = look + s / fps
  if (process.env.TRAILER_SYNC_DEBUG) log(`  jumps: ${jumps.map(i => `${((i - s) / fps).toFixed(3)}s(${d[i].toFixed(0)})`).join(' ')}`)
  log(`  recorded; shot starts ${start.toFixed(2)}s in (${notes.join(', ')})`)
  const hold = (n - good) / fps
  const tail = hold > 0 ? `,trim=duration=${(good / fps).toFixed(4)},setpts=PTS-STARTPTS` : ''
  const pad = hold > 0 ? `,tpad=stop_mode=clone:stop_duration=${hold.toFixed(4)}` : ''
  // Studio played the scene at speed=rate, so slow motion is already in the recording.
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', start.toFixed(3), '-i', raw, '-vf', `${p.capture.crop ? cropOf(p) + ',' : ''}fps=${fps}${tail},${fit(p)},fps=${p.fps}${pad}`, ...encode, '-t', String(shot.length), file], { log })
  await rm(raw, { force: true })
}

// Mean absolute difference between consecutive frames (60 fps, 64x36 grey) from `from` for `duration` seconds; d[0] = 0.
async function frameDiffs(p, raw, from, duration) {
  const w = 64, h = 36
  const gray = raw.replace(/\.raw\.mp4$/, '.gray')
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', from.toFixed(3), '-t', duration.toFixed(3), '-i', raw,
    '-vf', `${p.capture.crop ? cropOf(p) + ',' : ''}fps=60,scale=${w}:${h},format=gray`, '-f', 'rawvideo', gray], { quiet: true })
  const buf = await readFile(gray)
  await rm(gray, { force: true })
  const size = w * h
  const d = [0]
  for (let i = 1; i < Math.floor(buf.length / size); i++) {
    let sum = 0
    for (let k = 0; k < size; k++) sum += Math.abs(buf[i * size + k] - buf[(i - 1) * size + k])
    d.push(sum / size)
  }
  return d
}

// Save one screen frame so the crop for capture.crop can be read off it.
export async function calibrate(p, log = () => {}) {
  await ensure(paths(p).work)
  const out = path.join(paths(p).work, 'calibrate.png')
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'avfoundation', '-capture_cursor', '0', '-framerate', '30', '-i', `${p.capture.screen}:none`, '-frames:v', '1', out], { log })
  const { out: size } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out], { quiet: true })
  return { file: out, size: size.trim() }
}
