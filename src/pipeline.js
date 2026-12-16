import { writeFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { loadProject, fitErrors, chapters } from './spec.js'
import { paths, ensure } from './paths.js'
import { buildVoices, readVoices } from './voice.js'
import { captureAll, shotState } from './capture.js'
import { buildMix } from './audio.js'
import { compose, editedFiles } from './compose.js'
import { filmCaptions, srt } from './captions.js'
import { hyperframes } from './exec.js'
import { detectBeats, readBeats, offBeatCuts } from './beats.js'

export const STEPS = ['validate', 'voice', 'capture', 'mix', 'compose', 'render']

const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trailer'

export async function validate(dir, { log = () => {} } = {}) {
  const p = await loadProject(dir)
  const voices = await readVoices(p)
  const errors = [...p.errors, ...fitErrors(p, voices)]
  const ch = chapters(p)
  const offBeat = p.errors.length ? [] : offBeatCuts(p, await readBeats(p))
  for (const c of offBeat) ch.warnings.push(`cut into ${c.shot} at ${c.at}s is ${c.frames} frames off the beat (${c.nearestBeat}s)`)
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
    case 'mix':
      if (p.music?.file) await detectBeats(p, log).catch(e => log(`beats: ${e.message.split('\n')[0]}`))
      return buildMix(p, await readVoices(p), { log })
    case 'beats':
      return detectBeats(p, log)
    case 'compose':
      return compose(p, await readVoices(p), { log, reset: opts.reset })
    case 'render':
      return render(p, { quality: opts.quality, log })
    default:
      throw new Error(`unknown step "${step}"; steps: ${STEPS.join(', ')}`)
  }
}

// The whole film: every step in order. Cached steps (voice lines, shots) skip themselves.
export async function build(dir, opts = {}) {
  const log = opts.log ?? (() => {})
  const progress = opts.progress ?? (() => {})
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

export async function render(p, { quality = 'looks', log = () => {} } = {}) {
  const pp = paths(p)
  await ensure(pp.out)
  const name = slug(p.title)
  const out = path.join(pp.out, `${name}.mp4`)
  log('hyperframes lint')
  await hyperframes(['lint', pp.hf], { log }).catch(error => log(`lint: ${error.message.split('\n')[0]}`))
  log(`hyperframes render (${quality})`)
  await hyperframes(['render', pp.hf, '-o', out, '--quality', quality, '--fps', String(p.fps), '--strict'], { log })
  const voices = await readVoices(p)
  const ch = chapters(p)
  const caps = filmCaptions(p, voices)
  await writeFile(path.join(pp.out, `${name}.chapters.txt`), ch.text + '\n')
  if (caps.length) await writeFile(path.join(pp.out, `${name}.srt`), srt(caps))
  log(`✓ ${out}`)
  log(`YouTube chapters (paste in the description):\n${ch.text}`)
  return { out, chapters: ch.text }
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
