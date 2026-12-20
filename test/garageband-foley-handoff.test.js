import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { parseProject } from '../src/spec.js'
import { cues, garagebandKit } from '../src/garageband.js'

const project = (shot, dir) => parseProject(`
title: Foley session
segments:
  - id: card
    shots: [{ id: leader, length: 1 }]
  - id: opening
    shots:
      - { id: breath, length: 0.5 }
      - { id: studio_bumper, ${shot} }
`, dir)
const markers = p => cues(p, []).filter(c => c.kind === 'foley-cue')

test('bumper spotting uses film time, not shot or segment time', () => {
  const p = project('length: 3')
  assert.deepEqual(p.errors, [])
  assert.deepEqual(markers(p).map(c => [c.t, c.what, c.lane]), [
    [1.96, 'First contact', 'Foley - contacts'],
    [2.52, 'Second contact', 'Foley - contacts'],
    [2.82, 'Vapor reveal', 'Foley - air'],
  ])
})

test('trim and playback speed move only visible bumper cues; an intentional silent shot has no foley cues', () => {
  const p = project('length: 0.6, from: 0.5, rate: 2')
  assert.deepEqual(markers(p).map(c => c.t), [1.76, 1.91])
  assert.deepEqual(markers(project('length: 1.02')).map(c => c.what), ['First contact'])
  assert.deepEqual(markers(project('length: 3, silence: true')), [])
})

test('preparation writes aligned JSON and readable spotting notes, without manufacturing effects or stems', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'garageband-spotting-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const p = project('length: 3', dir)
  const kit = await garagebandKit(p, {})
  const manifest = JSON.parse(await readFile(kit.cueManifest, 'utf8'))
  assert.equal(manifest.durationMs, 4500)
  assert.deepEqual(manifest.cues.filter(c => c.kind === 'foley-cue').map(c => c.timeMs), [1960, 2520, 2820])
  assert.deepEqual(manifest.suggestedStems.map(s => s.name), ['Bass', 'Percussion', 'Melody', 'Foley - contacts', 'Foley - air'])
  const md = await readFile(kit.cues, 'utf8')
  assert.match(md, /2\.820 s · Foley - air · Vapor reveal/)
  assert.match(md, /Mute guide\.wav/)
  assert.deepEqual((await readdir(kit.dir)).sort(), ['cues.json', 'cues.md', 'guide.wav'])
  // Locate the actual PCM chunk rather than assuming ffmpeg wrote a fixed-size header.
  const wav = await readFile(kit.guide)
  let at = 12, found = false
  while (at + 8 <= wav.length) {
    const n = wav.readUInt32LE(at + 4)
    if (wav.toString('ascii', at, at + 4) === 'data') {
      assert.equal(n, 4.5 * 48000 * 2 * 2)
      assert.ok(wav.subarray(at + 8, at + 8 + n).every(x => x === 0))
      found = true
      break
    }
    at += 8 + n + (n % 2)
  }
  assert.ok(found)
})
