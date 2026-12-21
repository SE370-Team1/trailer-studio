import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { hyperframes } from './exec.js'
import { paths, ensure } from './paths.js'

// Detect the music's beats (HyperFrames beats), in film time: file time minus music.offset.
export async function detectBeats(p, log = () => {}) {
  if (!p.music?.file) throw new Error('music.file is not set')
  const { out } = await hyperframes(['beats', path.resolve(p.dir, p.music.file), '--json'], { quiet: true })
  const r = JSON.parse(out.slice(out.indexOf('{')))
  const offset = p.music.offset ?? 0
  const beats = r.beatTimes.map(t => +(t - offset).toFixed(3)).filter(t => t >= -0.001)
  const result = { bpm: r.bpm, firstBeatInFile: r.beatTimes[0], beats }
  await ensure(paths(p).work)
  await writeFile(path.join(paths(p).work, 'beats.json'), JSON.stringify(result, null, 2))
  log(`beats: ${r.bpm} bpm, first beat at ${r.beatTimes[0]}s in the file`)
  if (p.music.bpm && Math.abs(p.music.bpm - r.bpm) > 0.5) log(`! music.bpm is ${p.music.bpm} but the track measures ${r.bpm}`)
  if (Math.abs((r.beatTimes[0] - offset) % (60 / r.bpm)) > 0.04 && Math.abs((r.beatTimes[0] - offset) % (60 / r.bpm) - 60 / r.bpm) > 0.04) {
    log(`! film 0:00 is not on a beat; set music.offset to ${r.beatTimes[0]} (or that plus whole bars) so "8b" lengths land on beats`)
  }
  return result
}

export async function readBeats(p) {
  try { return JSON.parse(await readFile(path.join(paths(p).work, 'beats.json'), 'utf8')) } catch { return null }
}

// Cuts more than maxFrames away from the nearest detected beat (3 frames is where viewers start to feel it).
// With no detected beats (a generated score, or detection that found none) the grid of the film's bpm from 0:00 is used.
export function offBeatCuts(p, beats, maxFrames = 3) {
  let list = beats?.beats
  if (!list?.length) {
    const bpm = p.music?.bpm ?? (p.score?.engine === 'orchestra' ? p.score.bpm : null)
    if (!bpm) return []
    list = Array.from({ length: Math.ceil(p.duration * bpm / 60) + 1 }, (_, k) => +(k * 60 / bpm).toFixed(4))
  }
  beats = { ...beats, beats: list }
  const cuts = []
  for (const s of p.segments) for (const sh of s.shots) {
    const t = s.start + sh.start
    if (t <= 0) continue
    const near = beats.beats.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a))
    const frames = Math.round(Math.abs(near - t) * p.fps)
    if (frames > maxFrames) cuts.push({ shot: sh.id, at: +t.toFixed(3), nearestBeat: near, frames })
  }
  return cuts
}
