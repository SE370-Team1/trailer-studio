import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFile, writeFile, rm, stat, access, readdir } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { run } from './exec.js'
import { paths, ensure } from './paths.js'
import { allShots } from './spec.js'
import * as roblox from './roblox.js'
import { sceneClock } from './scene-clock.js'
import { cameraFilter } from './shot-camera.js'
import { backupStudio } from './studio-backup.js'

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

// The project's Studio-side code as it will be installed: name, source and value files, read from disk.
async function moduleFiles(p) {
  const out = []
  for (const m of p.capture.modules ?? []) {
    const values = {}
    for (const [k, f] of Object.entries(m.values ?? {})) values[k] = await readFile(path.resolve(p.dir, f), 'utf8')
    out.push({ name: m.name, source: await readFile(path.resolve(p.dir, m.file), 'utf8'), values })
  }
  return out
}

const sha = s => createHash('sha1').update(s).digest('hex').slice(0, 16)

async function shotKey(p, shot) {
  const parts = [shot.source, shot.scene, shot.file, shot.from, shot.rate, shot.length, shot.capture, shot.color, p.fps, p.width, p.height]
  if (shot.source === 'scene') parts.push(p.capture.crop, p.capture.motion_blur, p.capture.screen)
  // Everything that changes a held frame: the hooks, the code they call and the frame size.
  if (shot.source === 'scene' && shot.capture === 'frames') {
    parts.push(p.capture.full_size, p.capture.settle_ms, p.capture.frame_hook, p.capture.setup_hook)
    if (p.capture.modules?.length) parts.push(sha(JSON.stringify(await moduleFiles(p).catch(e => e.message))))
  }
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

// Luau that puts one project module (and its StringValue children) into ServerStorage. Skipped when the hash in
// Studio already matches, so state the module keeps between frames survives a second capture run.
const longString = s => { let eq = ''; while (s.includes(`]${eq}]`)) eq += '='; return `[${eq}[${s}]${eq}]` }
export const moduleLua = m => {
  const hash = sha(JSON.stringify(m))
  return `
local SS = game:GetService("ServerStorage")
local old = SS:FindFirstChild(${JSON.stringify(m.name)})
if old and old:GetAttribute("TrailerHash") == "${hash}" then return "kept" end
if old then old:Destroy() end
local mod = Instance.new("ModuleScript")
mod.Name = ${JSON.stringify(m.name)}
mod.Source = ${longString(m.source)}
${Object.entries(m.values).map(([k, v]) => `do local sv = Instance.new("StringValue"); sv.Name = ${JSON.stringify(k)}; sv.Value = ${longString(v)}; sv.Parent = mod end`).join('\n')}
mod:SetAttribute("TrailerHash", "${hash}")
mod.Parent = SS
return "installed"`
}

async function prepareStudio(p, log) {
  // Preflight: one screenshot before a long run, so a minimized window or a resized viewport fails now, not at frame 80.
  if (p.capture.mode === 'frames' || allShots(p).some(s => s.source === 'scene' && s.capture === 'frames')) {
    const probe = path.join(paths(p).frames, 'preflight.png')
    await ensure(paths(p).frames)
    try { await saveFrame(await roblox.screenshot({ full: p.capture.full_size === true }), probe) } catch (e) {
      throw new Error(`Studio did not return a screenshot (${e.message.split('\n')[0]}). Open the Studio window (it can sit behind others, but not minimized) and try again.`)
    }
    await cropFits(p, probe)
    log('  preflight: Studio viewport ok')
  }
  // A copy of the Studio-side work first: a long capture is when Studio tends to get closed.
  if (p.capture.backup !== false) await backupStudio(p, { log }).then(() => pruneBackups(p), e => log(`  ! backup failed: ${e.message.split('\n')[0]}`))
  for (const m of await moduleFiles(p)) log(`  module ${m.name}: ${await roblox.luau(moduleLua(m), 60_000)}`)
  if (p.capture.setup_hook) log(`  setup: ${String(await roblox.luau(p.capture.setup_hook, 120_000)).slice(0, 200)}`)
}

// Keep the newest five backups.
async function pruneBackups(p, keep = 5) {
  const dir = path.join(p.dir, 'studio')
  const old = (await readdir(dir).catch(() => [])).filter(f => /^backup-\d{8}-\d{6}$/.test(f)).sort().slice(0, -keep)
  for (const f of old) await rm(path.join(dir, f), { recursive: true, force: true })
}

// Capture every shot whose inputs changed (or the ones named in only). A shot that fails is reported and the rest go
// on; after a Studio failure the remaining Studio shots are skipped, since they would fail the same way.
export async function captureAll(p, { only, force = false, log = () => {}, progress = () => {} } = {}) {
  await ensure(paths(p).shots)
  const shots = allShots(p).filter(s => !only?.length || only.includes(s.id) || only.includes(s.segment))
  const failed = []
  let studioDown = null, prepared = false
  for (const [i, shot] of shots.entries()) {
    const file = shotFile(p, shot)
    const key = await shotKey(p, shot)
    const meta = file.replace(/\.mp4$/, '.json')
    if (!force && await exists(file) && await storedKey(file) === key) {
      log(`shot ${shot.id}: up to date`)
      if (shot.camera) await applyCamera(p, shot, key, { log })
      continue
    }
    if (shot.source === 'scene' && studioDown) { failed.push({ id: shot.id, error: 'skipped: Studio failed on an earlier shot' }); continue }
    log(`shot ${shot.id} (${i + 1}/${shots.length}): ${shot.source}${shot.source === 'scene' ? ' / ' + shot.capture : ''}, ${shot.length}s`)
    progress({ step: 'capture', shot: shot.id, index: i, total: shots.length })
    try {
      let extra = {}
      if (shot.source === 'scene' && !prepared) { await prepareStudio(p, log); prepared = true }
      if (shot.source === 'placeholder') await placeholder(p, shot, file, log)
      else if (shot.source === 'black') await solid(p, shot, file, log, 'black')
      else if (shot.source === 'file') extra = await fromFile(p, shot, file, log)
      else if (shot.capture === 'frames') extra = await framesCapture(p, shot, file, log, progress, { key, force })
      else await realtimeCapture(p, shot, file, log)
      if (shot.source === 'scene') extra.motion = await motionOf(p, file, shot, log)
      await writeFile(meta, JSON.stringify({ key, at: new Date().toISOString(), ...extra }))
      if (shot.camera) await applyCamera(p, shot, key, { force: true, log })
    } catch (error) {
      log(`✗ shot ${shot.id}: ${error.message}`)
      failed.push({ id: shot.id, error: error.message })
      if (shot.source === 'scene') studioDown = error
    }
  }
  if (failed.length) {
    const e = new Error(`${failed.length} shot(s) not captured: ${failed.map(f => f.id).join(', ')}. Run capture again to continue; finished shots and frames are kept.`)
    e.failed = failed
    throw e
  }
}

// How much the picture moves: mean frame-to-frame difference (0-255) over the shot, at 10 fps on a 64x36 grey thumbnail.
// Under STILL a shot reads as a still image: frozen poses, a stuck camera, or a hold that ran out.
export const STILL = 0.4
async function motionOf(p, file, shot, log) {
  const d = await frameDiffs(p, file, 0, shot.length, { fps: 10, crop: false }).catch(() => null)
  if (!d || d.length < 3) return null
  const mean = d.slice(1).reduce((a, b) => a + b, 0) / (d.length - 1)
  if (mean < STILL) log(`  ! shot ${shot.id} barely moves (${mean.toFixed(2)}): frozen poses or a stuck camera? Check the frames.`)
  return +mean.toFixed(3)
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

// Deterministic: hold the scene at each frame time, screenshot the viewport. About 3 s per frame with a frame hook.
// Resumable: frames already on disk for the same shot key are kept, so a run that stops (Studio minimized, closed or
// busy) continues where it left off. Each frame is tried capture.retries times; a frame that took longer than the
// Eclipse hold (capture.hold_s) is taken again, because Eclipse puts the editor camera back when a hold ends.
async function framesCapture(p, shot, file, log, progress, { key, force } = {}) {
  const sub = p.capture.motion_blur === true ? 2 : p.capture.motion_blur || 1
  const rate = p.fps * sub
  const n = Math.ceil(shot.length * rate)
  // The scene's own slow motion: a held frame knows nothing of it, so each frame's scene time is worked out here.
  const { length: sceneLen, clock } = await sceneInfo(shot.scene)
  const first = clock.film(shot.from)
  const end = clock.scene(first + shot.length * shot.rate)
  if (sceneLen != null && end > sceneLen + 0.01) throw new Error(`shot ${shot.id}: ends at ${end.toFixed(2)}s but scene ${shot.scene} is ${sceneLen}s long`)
  const dir = path.join(paths(p).frames, shot.id)
  const keyFile = path.join(dir, 'key.txt')
  if (force || (await readFile(keyFile, 'utf8').catch(() => '')) !== key) await rm(dir, { recursive: true, force: true })
  await ensure(dir)
  await writeFile(keyFile, key ?? '')
  await applyLighting(shot, log)
  const frameOf = i => path.join(dir, `f${String(i).padStart(5, '0')}.png`)
  const have = new Set((await readdir(dir)).filter(f => /^f\d{5}\.png$/.test(f)))
  const todo = [...Array(n).keys()].filter(i => !have.has(path.basename(frameOf(i))))
  if (todo.length < n) log(`  resuming: ${n - todo.length}/${n} frames already taken`)
  const holdMs = p.capture.hold_s * 1000
  const started = Date.now()
  try {
    for (const [k, i] of todo.entries()) {
      const film = first + (i / rate) * shot.rate, at = clock.scene(film)
      for (let attempt = 1; ; attempt++) {
        try {
          const t0 = Date.now()
          await roblox.eclipse('preview_scene', { name: shot.scene, at, seconds: p.capture.hold_s, vfx: true }, 30_000)
          await sleep(p.capture.settle_ms)
          if (p.capture.frame_hook) { // project Luau run on the held frame: {scene}, {t} (film time: hooks apply the scene's rates themselves) and {i} (frame index) are filled in
            await roblox.luau(frameHookLua(p.capture.frame_hook, shot.scene, film, i), 60_000)
            await sleep(p.capture.hook_settle_ms)
          }
          const buf = await roblox.screenshot({ full: p.capture.full_size === true })
          if (Date.now() - t0 > holdMs - 1000) throw new Error(`frame took ${((Date.now() - t0) / 1000).toFixed(1)}s, longer than the ${p.capture.hold_s}s hold`)
          await saveFrame(buf, frameOf(i))
          break
        } catch (error) {
          if (attempt >= p.capture.retries) {
            const kept = n - todo.length + k
            throw new Error(`frame ${i + 1}/${n} failed ${attempt} times (${error.message.split('\n')[0]}). Is the Studio window minimized, closed or showing a dialog? ${kept} frame(s) are kept; run capture again to continue.`)
          }
          log(`  frame ${i + 1}: ${error.message.split('\n')[0]}; retrying (${attempt}/${p.capture.retries})`)
          await sleep(1500 * attempt)
        }
      }
      if (k % 10 === 0 || k === todo.length - 1) {
        const left = ((Date.now() - started) / (k + 1)) * (todo.length - k - 1)
        log(`  frame ${i + 1}/${n}, about ${Math.ceil(left / 1000)}s left`)
        progress({ step: 'capture', shot: shot.id, frame: i + 1, frames: n })
      }
    }
  } finally {
    await roblox.eclipse('stop_scene', {}).catch(() => {})
  }
  const blur = sub > 1 ? `tmix=frames=${sub},fps=${p.fps},` : ''
  await cropFits(p, frameOf(0))
  await run('ffmpeg', ['-y', '-v', 'error', '-framerate', String(rate), '-i', path.join(dir, 'f%05d.png'), '-vf', `${p.capture.crop ? cropOf(p) + ',' : ''}${blur}${fit(p)}`, ...encode, '-t', String(shot.length), file], { log })
  return { frames: n }
}

// {scene}, {t} and {i} (frame index) in a frame hook are filled in.
export const frameHookLua = (hook, scene, t, i) => hook.replaceAll('{scene}', JSON.stringify(scene)).replaceAll('{t}', String(t)).replaceAll('{i}', String(i))

// Frames are kept as PNG so the sequence stays one format; a JPEG (the full-size fallback) is converted.
async function saveFrame(buf, frame) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const jpg = frame.replace(/\.png$/, '.jpg')
    await writeFile(jpg, buf)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', jpg, frame], { quiet: true })
    await rm(jpg, { force: true })
  } else await writeFile(frame, buf)
}

// A crop larger than the screenshot fails only at encode time, after every frame is taken: say what happened instead.
async function cropFits(p, frame) {
  if (!p.capture.crop) return
  const { out } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', frame], { quiet: true })
  const [w, h] = out.trim().split(',').map(Number)
  const [x, y, cw, ch] = p.capture.crop
  if (x + cw > w || y + ch > h) throw new Error(`capture.crop [${p.capture.crop}] does not fit the ${w}x${h} screenshots; the Studio window changed size. Resize it back or set a new crop.`)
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

// Mean absolute difference between consecutive frames (64x36 grey) from `from` for `duration` seconds; d[0] = 0.
// crop: apply capture.crop (true for raw screen recordings, false for finished shots).
async function frameDiffs(p, raw, from, duration, { fps = 60, crop = true } = {}) {
  const w = 64, h = 36
  const gray = raw.replace(/(\.raw)?\.mp4$/, '.gray')
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', from.toFixed(3), '-t', duration.toFixed(3), '-i', raw,
    '-vf', `${crop && p.capture.crop ? cropOf(p) + ',' : ''}fps=${fps},scale=${w}:${h},format=gray`, '-f', 'rawvideo', gray], { quiet: true })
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
