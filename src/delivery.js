import { stat } from 'node:fs/promises'
import path from 'node:path'
import { run } from './exec.js'
import { allShots } from './spec.js'

export async function assetInventory(p) {
  const refs = new Map()
  const add = (file, role, usedBy) => {
    if (!file || typeof file !== 'string') return
    const key = path.resolve(p.dir, file)
    if (!refs.has(key)) refs.set(key, { file: path.relative(p.dir, key), roles: new Set(), usedBy: [] })
    const item = refs.get(key)
    item.roles.add(role)
    item.usedBy.push(usedBy)
  }
  if (!p.music?.generated) add(p.music?.file, 'music', 'music.file')
  for (const [i, stem] of p.stems.entries()) add(stem.file, 'stem', `stems[${i}]`)
  add(p.brand.logo, 'logo', 'brand.logo')
  add(p.brand.display_file, 'font', 'brand.display_file')
  for (const s of p.segments) {
    for (const shot of s.shots) if (shot.source === 'file') add(shot.file, 'footage', `${s.id}/${shot.id}`)
    for (const [i, cue] of s.sfx.entries()) if (!cue.kit) add(cue.file, 'sfx', `${s.id}/sfx[${i}]`)
  }
  return Promise.all([...refs.entries()].sort(([, a], [, b]) => a.file.localeCompare(b.file)).map(async ([key, item]) => {
    const st = await stat(key).catch(() => null)
    return { ...item, roles: [...item.roles], ready: !!st?.isFile() && st.size > 0, bytes: st?.isFile() ? st.size : null }
  }))
}

// health: shotHealth(p) from capture.js. A release from the timeline must not ship footage captured from older inputs,
// and a shot that declares action must not come out frozen (the Eclipse pose leak, a stuck camera, an expired hold).
export function releaseIssues(p, assets, { allowScenes = false, useTimeline = false, health = null, stillMotion = 0.4 } = {}) {
  const failed = assets.filter(a => !a.ready).map(a => `missing, empty, or unreadable: ${a.file} (${a.usedBy.join(', ')})`)
  for (const shot of allShots(p)) {
    if (shot.source === 'placeholder') failed.push(`placeholder shot ${shot.id}: add actual footage or a Studio scene`)
    if (shot.source === 'scene' && !allowScenes && !useTimeline) failed.push(`Studio scene ${shot.id}: pass --capture-scenes, or use --timeline for a ready cut`)
    const h = health?.[shot.id]
    if (!h || shot.source !== 'scene') continue
    if (useTimeline && h.state !== 'ready') failed.push(`Studio scene ${shot.id} is ${h.state}: capture it again (trailer capture ${shot.id}) before releasing`)
    if (shot.action && h.motion != null && h.motion < stillMotion) failed.push(`Studio scene ${shot.id} barely moves (${h.motion}) although it declares action: check its frames and capture it again`)
  }
  return failed
}

const ratio = x => {
  const [n, d = '1'] = String(x).split('/')
  return Number(n) / Number(d)
}

export async function verifyVideo(file, { expected, maxMB } = {}) {
  const { out } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate', '-of', 'json', path.resolve(file)], { quiet: true })
  const { streams = [], format = {} } = JSON.parse(out)
  const video = streams.find(s => s.codec_type === 'video')
  const audio = streams.find(s => s.codec_type === 'audio')
  const duration = Number(format.duration), bytes = Number(format.size), fps = ratio(video?.avg_frame_rate)
  const errors = []
  if (!video || video.codec_name !== 'h264' || video.pix_fmt !== 'yuv420p') errors.push('expected H.264 video with yuv420p pixel format')
  if (audio && audio.codec_name !== 'aac') errors.push('expected AAC for the audio track')
  if (!(duration > 0) || !(bytes > 0) || !(fps > 0)) errors.push('invalid duration, size, or frame rate')
  if (maxMB != null && bytes >= maxMB * 1e6) errors.push(`file is not under ${maxMB} MB`)
  if (expected) {
    if (video?.width !== expected.width || video?.height !== expected.height) errors.push(`expected ${expected.width}×${expected.height}`)
    if (Math.abs(fps - expected.fps) > 0.05) errors.push(`expected ${expected.fps} fps, got ${fps.toFixed(2)}`)
    if (expected.duration > 0 && Math.abs(duration - expected.duration) > Math.max(.25, 2 / expected.fps)) errors.push(`expected ${expected.duration.toFixed(2)}s, got ${duration.toFixed(2)}s`)
  }
  return { file, width: video?.width, height: video?.height, fps, duration, bytes, audio: audio?.codec_name ?? null, errors }
}
