import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { compose, indexHTML } from '../src/compose.js'
import { clips } from '../src/merge.js'
import { parseProject } from '../src/spec.js'
import { paths } from '../src/paths.js'

const cut = 'title: Rehearsal\nsegments: [{id: open, shots: [{id: start, length: 4}]}]'
const cue = (id, kind, start, duration, name) => ({ id, kind, src: 'assets/audio/sample.wav', start, duration, name, volume: 1 })
test('dedicated instrument rows never get reused by later SFX; labels survive HTML escaping', () => {
  const audio = [
    cue('perc', 'stem', 0, 0.25, 'Brushes & "shells"'),
    cue('bass', 'stem', 0, 3, 'Upright bass'),
    cue('dialogue', 'voice', 0, 1), cue('reference', 'music', 0, 4),
    cue('close', 'sfx', 3.25, 0.25), cue('rustle', 'sfx', 3.26, 0.25),
  ]
  const tracks = clips(indexHTML(parseProject(cut), { audio })).filter(c => c.tag === 'audio')
  assert.equal(new Set(tracks.map(c => c['data-track-index'])).size, 6)
  assert.equal(tracks.find(c => c.id === 'perc')['data-timeline-label'], 'Brushes & "shells"')
})

// Silent PCM fixtures of different lengths, never material for a soundtrack.
function silence(frames) {
  const data = Buffer.alloc(44 + frames * 2)
  data.write('RIFF'); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22)
  data.writeUInt32LE(48000, 24); data.writeUInt32LE(96000, 28); data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(frames * 2, 40)
  return data
}

test('reordering/removing bounces never reassigns a mute or a staged source to another instrument', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'trailer-stem-tracks-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const make = files => parseProject(`${cut}\nstems: ${JSON.stringify(files)}`, dir)
  const bass = 'Upright_Bass.wav', brush = 'Snare-brushes.wav', foley = 'Door.wav'
  const source = silence(48000), brushes = silence(72000)
  await writeFile(path.join(dir, bass), source)
  await writeFile(path.join(dir, brush), brushes)
  await writeFile(path.join(dir, foley), silence(24000))
  const p = make([bass, brush])
  await mkdir(paths(p).shots, { recursive: true })
  await writeFile(path.join(paths(p).shots, 'start.mp4'), '')
  const hf = await compose(p, {}), index = path.join(hf, 'index.html')
  const original = await readFile(index, 'utf8')
  assert.equal(clips(original).find(c => c.id === 'stem-1')['data-timeline-label'], 'Upright Bass')
  await writeFile(index, original.replace(/(id="stem-1"[^>]*data-volume=")1"/, (_, before) => before + '0"'))
  await compose(make([brush, foley, bass]), {})
  const tracks = clips(await readFile(index, 'utf8')).filter(c => c.tag === 'audio')
  assert.deepEqual(tracks.map(c => [c.id, c['data-timeline-label'], c['data-volume']]).sort(), [
    ['stem-1', 'Upright Bass', '0'], ['stem-2', 'Snare brushes', '1'], ['stem-3', 'Door', '1'],
  ])
  assert.deepEqual(await readFile(path.join(hf, tracks.find(c => c.id === 'stem-1').src)), source)
  assert.deepEqual(await readFile(path.join(hf, tracks.find(c => c.id === 'stem-2').src)), brushes)
  await compose(make([foley, brush]), {})
  const remaining = clips(await readFile(index, 'utf8')).filter(c => c.tag === 'audio')
  assert.deepEqual(remaining.map(c => [c.id, c['data-volume']]).sort(), [['stem-2', '1'], ['stem-3', '1']])

  // Name a formerly anonymous lane, then swap in a retake with a different filename.
  const namedBrush = { name: 'Brushes', file: brush, volume: 0.65, mute: true }
  await compose(make([foley, namedBrush]), {})
  let page = await readFile(index, 'utf8')
  const brushClip = clips(page).find(c => c.id === 'stem-2')
  assert.equal(brushClip['data-timeline-label'], 'Brushes')
  assert.ok(Object.hasOwn(brushClip, 'muted'))
  assert.equal(brushClip['data-volume'], '0.65') // enabling the lane restores its original gain
  await writeFile(index, page.replace(/(id="stem-2"[^>]*data-start=")0"/, (_, before) => before + '0.25"'))
  await writeFile(path.join(dir, 'retake.wav'), source)
  await compose(make([{ ...namedBrush, file: 'retake.wav', name: 'brushes', label: 'Brushes (retake)' }, foley]), {})
  page = await readFile(index, 'utf8')
  const replacement = clips(page).find(c => c.id === 'stem-2')
  assert.equal(replacement['data-start'], '0.25')
  assert.equal(replacement['data-timeline-label'], 'Brushes (retake)')
  assert.ok(Object.hasOwn(replacement, 'muted'))
  assert.deepEqual(await readFile(path.join(hf, replacement.src)), source)
})
