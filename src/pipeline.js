import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { loadProject, fitErrors, chapters, notes } from './spec.js'
import { paths, ensure } from './paths.js'
import { buildVoices, readVoices } from './voice.js'
import { captureAll, shotState } from './capture.js'
import { fileErrors } from './checks.js'
import { exportFilm } from './export.js'
import { renderScore } from './score.js'
import { compose, editedFiles } from './compose.js'
import { detectBeats, readBeats, offBeatCuts } from './beats.js'
import { filmCaptions, captionNotes } from './captions.js'

// A build ends with the film laid out on the timeline. Exporting a video is a separate step the user starts.
export const STEPS = ['validate', 'voice', 'capture', 'sound', 'compose']

export async function validate(dir, { log = () => {} } = {}) {
  const p = await loadProject(dir)
  const voices = await readVoices(p)
  const errors = [...p.errors, ...fitErrors(p, voices), ...(p.errors.length ? [] : await fileErrors(p))]
  const ch = chapters(p)
  ch.warnings.push(...notes(p))
  const offBeat = p.errors.length ? [] : offBeatCuts(p, await readBeats(p))
  for (const c of offBeat) ch.warnings.push(`cut into ${c.shot} at ${c.at}s is ${c.frames} frames off the beat (${c.nearestBeat}s)`)
  // Captions read from the voice timings already made (lines not spoken yet are checked on the next validate).
  if (!p.errors.length && p.captions !== false) for (const n of captionNotes(filmCaptions(p, voices).filter(c => voices[c.segment]?.text === undefined || voices[c.segment]?.text === p.segments.find(s => s.id === c.segment)?.vo?.text))) ch.warnings.push(n)
  // Footage captured from older inputs is still placed on the timeline, so say which shots no longer match the script.
  if (!p.errors.length) {
    const state = await shotState(p).catch(() => ({}))
    const stale = Object.entries(state).filter(([, s]) => s === 'stale').map(([id]) => id)
    if (stale.length) ch.warnings.push(`${stale.length} shot(s) were captured from older inputs and will be captured again: ${stale.join(', ')}`)
  }
  for (const e of errors) log(`✗ ${e}`)
  for (const w of ch.warnings) log(`! ${w}`)
  if (!errors.length) log(`✓ ${p.title}: ${p.segments.length} segments, ${p.duration}s`)
  return { p, errors, warnings: ch.warnings }
}

async function mustLoad(dir, log) {
  const { p, errors } = await validate(dir, { log })
  if (p.errors.length) throw new Error(`trailer.yaml has ${p.errors.length} error(s); see above`)
  return { p, errors }
}

export async function runStep(step, dir, opts = {}) {
  const log = opts.log ?? (() => {})
  if (step === 'validate') return validate(dir, { log })
  // A build passes one parsed project to every step, so a save mid-build can't mix two versions.
  const p = opts.p ?? (await mustLoad(dir, () => {})).p
  switch (step) {
    case 'voice': {
      const voices = await buildVoices(p, { log })
      const fit = fitErrors(p, voices)
      for (const e of fit) log(`✗ ${e}`)
      if (fit.length) throw new Error('a voice line is longer than its segment')
      return voices
    }
    case 'capture':
      return captureAll(p, { only: opts.only, force: opts.force, log, progress: opts.progress })
    case 'sound':
      // Music made for this cut, then its beats. Voice, effects and music stay separate clips; nothing is mixed here.
      if (p.music?.generated) await renderScore(p, { log, force: opts.force })
      if (p.music?.file && !p.music.generated) await detectBeats(p, log).catch(e => log(`beats: ${e.message.split('\n')[0]}`))
      return p.music
    case 'beats':
      return detectBeats(p, log)
    case 'compose':
      return compose(p, await readVoices(p), { log, reset: opts.reset })
    case 'export':
      return exportFilm(p, await readVoices(p), { quality: opts.quality, maxMB: opts.maxMB, strict: opts.strict, log, progress: opts.progress })
    default:
      throw new Error(`unknown step "${step}"; steps: ${[...STEPS, 'export'].join(', ')}`)
  }
}

// The whole film, up to the editable timeline: every step in order. Cached steps (voice lines, shots) skip themselves.
export async function build(dir, opts = {}) {
  const log = opts.log ?? (() => {})
  const progress = opts.progress ?? (() => {})
  if (opts.until && !STEPS.includes(opts.until)) throw new Error(`until must be one of ${STEPS.join(', ')}`)
  const steps = opts.until ? STEPS.slice(0, STEPS.indexOf(opts.until) + 1) : STEPS
  let result
  let snapshot
  for (const step of steps) {
    progress({ step, state: 'start' })
    log(`── ${step} ──`)
    result = await runStep(step, dir, { ...opts, p: snapshot })
    if (step === 'validate') {
      if (result.errors.length) throw new Error('fix trailer.yaml first')
      snapshot = result.p
    }
    progress({ step, state: 'done' })
  }
  return result
}

// What the studio UI shows: spec, which shots and voice lines are ready, and finished files.
export async function projectStatus(dir) {
  const { p, errors, warnings } = await validate(dir)
  const voices = await readVoices(p)
  const shots = p.errors.length ? {} : await shotState(p)
  let outputs = []
  try {
    const out = paths(p).out
    outputs = await Promise.all((await readdir(out)).map(async f => ({ name: f, size: (await stat(path.join(out, f))).size, mtime: (await stat(path.join(out, f))).mtimeMs })))
    outputs.sort((a, b) => b.mtime - a.mtime)
  } catch {}
  const studioEdits = await editedFiles(paths(p).hf).catch(() => [])
  return { project: p, errors, warnings, voices, shots, outputs, chapters: chapters(p), studioEdits }
}
