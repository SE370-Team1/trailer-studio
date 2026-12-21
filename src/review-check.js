import { readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { run } from './exec.js'

// Automatic part of a trailer review (trailer-review skill): pictures to look at and numbers to judge, from one export.
// Writes <video>.sheet.jpg (one frame every 1.5 s), <video>.first6.jpg (the first 6 seconds, one frame a second: they
// must make the thumbnail's promise) and <video>.micro.jpg (six frames across the first minute: Steam-style
// microtrailer clips must read on their own). Checks loudness, flashes and frozen stretches.

const W = 64, H = 36

// Mean luma per frame (0-255) and mean absolute change between frames, from a 64x36 grey copy at the video's own rate.
async function lumaTrack(file, fps) {
  const gray = file.replace(/\.[^.]+$/, '.check.gray')
  await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vf', `fps=${fps},scale=${W}:${H},format=gray`, '-f', 'rawvideo', gray], { quiet: true })
  const buf = await readFile(gray)
  await rm(gray, { force: true })
  const n = Math.floor(buf.length / (W * H)), luma = [], diff = [0]
  for (let i = 0; i < n; i++) {
    let s = 0, d = 0
    for (let k = 0; k < W * H; k++) {
      const v = buf[i * W * H + k]
      s += v
      if (i) d += Math.abs(v - buf[(i - 1) * W * H + k])
    }
    luma.push(s / (W * H))
    if (i) diff.push(d / (W * H))
  }
  return { luma, diff }
}

// WCAG 2.3.1 style: a flash is a pair of opposite luminance changes of 10 % or more of full scale (about 25 of 255).
// More than three in any one second fails.
export function flashCount(luma, fps, step = 25) {
  const turns = []
  let dir = 0, from = luma[0] ?? 0
  for (let i = 1; i < luma.length; i++) {
    const d = luma[i] - from
    if (Math.abs(d) >= step) {
      const sign = Math.sign(d)
      if (dir && sign !== dir) turns.push(i)
      dir = sign
      from = luma[i]
    } else if (Math.sign(luma[i] - luma[i - 1]) === dir) from = dir > 0 ? Math.max(from, luma[i]) : Math.min(from, luma[i])
  }
  // Two opposite changes make one flash: count turns in each 1 s window, halved.
  let worst = 0, at = 0
  for (let i = 0, j = 0; i < turns.length; i++) {
    while (turns[i] - turns[j] >= fps) j++
    const flashes = Math.ceil((i - j + 1) / 2)
    if (flashes > worst) { worst = flashes; at = turns[j] / fps }
  }
  return { worst, at: +at.toFixed(2) }
}

// Stretches of at least minS seconds where the picture barely changes and is not black.
export function stillStretches(diff, luma, fps, { still = 0.25, minS = 2 } = {}) {
  const out = []
  let start = -1
  for (let i = 0; i <= diff.length; i++) {
    const quiet = i < diff.length && diff[i] < still && luma[i] > 12
    if (quiet && start < 0) start = i
    if (!quiet && start >= 0) {
      if ((i - start) / fps >= minS) out.push({ from: +(start / fps).toFixed(2), to: +(i / fps).toFixed(2) })
      start = -1
    }
  }
  return out
}

export async function checkVideo(file, { log = () => {} } = {}) {
  const { out: probe } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,avg_frame_rate:format=duration', '-of', 'json', file], { quiet: true })
  const info = JSON.parse(probe)
  const [a, b] = (info.streams?.[0]?.avg_frame_rate ?? '30/1').split('/').map(Number)
  const fps = Math.round(a / (b || 1)) || 30
  const duration = Number(info.format?.duration) || 0
  const base = file.replace(/\.[^.]+$/, '')
  const pics = { sheet: `${base}.sheet.jpg`, first6: `${base}.first6.jpg`, micro: `${base}.micro.jpg` }
  const cols = 6, rows = Math.max(1, Math.ceil(duration / 1.5 / cols))
  await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vf', `fps=1/1.5,scale=320:-2,tile=${cols}x${rows}`, '-frames:v', '1', pics.sheet], { quiet: true })
  await run('ffmpeg', ['-y', '-v', 'error', '-t', '6', '-i', file, '-vf', 'fps=1,scale=480:-2,tile=6x1', '-frames:v', '1', pics.first6], { quiet: true })
  const span = Math.min(60, duration)
  await run('ffmpeg', ['-y', '-v', 'error', '-t', String(span), '-i', file, '-vf', `fps=6/${span.toFixed(3)},scale=480:-2,tile=6x1`, '-frames:v', '1', pics.micro], { quiet: true })
  const { out: loud } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { quiet: true }).catch(e => ({ out: e.out ?? '' }))
  const summary = loud.slice(loud.lastIndexOf('Summary:'))
  const num = re => { const m = summary.match(re); return m ? Number(m[1]) : null }
  const audio = summary.includes('Summary:') ? { lufs: num(/I:\s+(-?[\d.]+) LUFS/), lra: num(/LRA:\s+(-?[\d.]+) LU/), truePeak: num(/Peak:\s+(-?[\d.]+) dBFS/) } : null
  const { luma, diff } = await lumaTrack(file, fps)
  const flashes = flashCount(luma, fps)
  const still = stillStretches(diff, luma, fps)
  const issues = [], ok = []
  if (!audio) issues.push('no audio track measured')
  else {
    if (audio.lufs == null || Math.abs(audio.lufs + 14) > 1) issues.push(`loudness ${audio.lufs} LUFS; aim for -14 ±1 (${audio.lufs > -14 ? 'YouTube turns louder films down' : 'it will sound quieter than the videos around it'})`)
    else ok.push(`loudness ${audio.lufs} LUFS`)
    if (audio.truePeak != null && audio.truePeak > -1) issues.push(`true peak ${audio.truePeak} dBTP; keep it at -1 or lower`)
    if (audio.lra != null && audio.lra < 6) issues.push(`loudness range ${audio.lra} LU: little contrast between quiet and loud parts`)
  }
  if (flashes.worst > 3) issues.push(`${flashes.worst} flashes in one second near ${flashes.at}s; 3 or fewer (photosensitivity, WCAG 2.3.1)`)
  else ok.push(`flashes: at most ${flashes.worst} a second`)
  for (const s of still) issues.push(`the picture barely moves from ${s.from}s to ${s.to}s: frozen poses, a stuck camera, or a hold that is too long?`)
  const firstMove = diff.findIndex((d, i) => d > 1.5 && luma[i] > 12)
  if (firstMove < 0 || firstMove / fps > 3) issues.push(`nothing moves on screen until ${firstMove < 0 ? 'the end' : (firstMove / fps).toFixed(1) + 's'}; open on motion`)
  for (const l of ok) log(`✓ ${l}`)
  for (const l of issues) log(`! ${l}`)
  log(`look at: ${Object.values(pics).map(p => path.basename(p)).join(', ')} (in ${path.dirname(file)})`)
  return { file, fps, duration, audio, flashes, still, issues, pictures: pics }
}
