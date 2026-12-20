import { createHash } from 'node:crypto'
import { access, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { engine, installed, ORCHESTRA } from './orchestra.js'
import { STUDIO_ROOT } from './exec.js'
import { SCORE_FILE } from './spec.js'
import { ensure } from './paths.js'

// The film's own music: the orchestra plays sections timed to the segments, so every downbeat lands on its cut.

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export const tonic = key => { const m = /^([A-G])(#|b)?/.exec(key ?? 'Dm'); return (NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12 }

const DEFAULT_ENERGY = { lament: 0.3, build: 0.5, drive: 0.7, climax: 1, resolve: 0.85, breath: 0.2 }
// A segment's role when the script does not say: the first is quiet, the last resolves, the one before it peaks.
export function roleOf(p, i) {
  const s = p.segments[i], n = p.segments.length
  if (s.music) return s.music
  if (i === n - 1 && n > 1) return 'resolve'
  if (i === 0) return 'lament'
  if (/climax|boss|finale/i.test(s.id) || i === n - 2) return 'climax'
  if (/story|lore|intro|calm/i.test(s.id)) return 'lament'
  return i / n < 0.45 ? 'build' : 'drive'
}

export function sections(p) {
  const out = []
  const add = (kind, start, dur, level) => {
    const last = out.at(-1)
    if (dur < 0.02) return
    if (kind === 'breath' && last?.kind === 'breath') last.dur += dur
    else out.push({ kind, start, dur, level })
  }
  for (const [i, s] of p.segments.entries()) {
    const kind = roleOf(p, i), level = s.energy ?? DEFAULT_ENERGY[kind]
    let from = s.start
    for (const shot of s.shots) if (shot.silence) {
      add(kind, from, s.start + shot.start - from, level)
      add('breath', s.start + shot.start, shot.length, 0)
      from = s.start + shot.start + shot.length
    }
    add(kind, from, s.start + s.duration - from, level)
  }
  return out.map(x => ({ ...x, start: +x.start.toFixed(3), dur: +x.dur.toFixed(3) }))
}

const spec = p => ({ sections: sections(p), bpm: p.score.bpm ?? 80, key: tonic(p.score.key), mood: p.score.mood ?? 'lament', battle: !!p.score.battle, seed: Number.isInteger(p.score.seed) ? p.score.seed : 6 })

// Render the score when the cut, the mood or the engine changed. Also writes score.mid for GarageBand.
export async function renderScore(p, { log = () => {}, force = false, signal } = {}) {
  if (p.score?.engine !== 'orchestra') return null
  if (!(await installed())) throw new Error('the orchestra is not installed yet: run "trailer sfx setup" once (about 1 GB to download)')
  const out = path.join(p.dir, SCORE_FILE)
  await ensure(path.dirname(out))
  const s = spec(p)
  const key = createHash('sha1').update(JSON.stringify(s)).update(await readFile(path.join(STUDIO_ROOT, 'tools', 'orchestra.py'))).digest('hex').slice(0, 16)
  const meta = out.replace(/\.wav$/, '.json')
  const old = await readFile(meta, 'utf8').then(JSON.parse, () => null)
  if (!force && old?.key === key && await access(out).then(() => true, () => false)) { log('score: up to date'); return out }
  const file = out.replace(/\.wav$/, '.spec.json')
  await writeFile(file, JSON.stringify(s))
  log(`score: ${s.sections.map(x => x.kind).join(' → ')} (${s.mood}, ${s.bpm} bpm)`)
  const r = JSON.parse(await engine(['score', ORCHESTRA, out, file], { signal }))
  const { beats, ...info } = r
  await writeFile(meta, JSON.stringify({ key, ...info }))
  // The score knows its own beats, so nothing has to be detected.
  await writeFile(path.join(p.dir, '.trailer', 'beats.json'), JSON.stringify({ bpm: s.bpm, firstBeatInFile: 0, beats }))
  log(`score: ${r.notes} notes, ${r.duration}s`)
  return out
}
