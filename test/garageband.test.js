import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/spec.js'
import { indexHTML } from '../src/compose.js'
import { barBeat, cues, cueSheet } from '../src/garageband.js'
import { APPLE_CONTENT } from '../src/sound.js'

const yaml = `
title: G
music: { file: m.wav, bpm: 120 }
stems: [{ file: assets/garageband/sfx.wav, volume: 0.8 }, assets/garageband/amb.wav]
segments:
  - id: hook
    shots: [{ id: a, length: 4b }, { id: b, length: 2, silence: true }]
    title: { text: Hi, at: 1, length: 1 }
`

test('stems are read with defaults and checked', () => {
  const p = parseProject(yaml)
  assert.deepEqual(p.errors, [])
  assert.deepEqual(p.stems, [{ file: 'assets/garageband/sfx.wav', volume: 0.8, offset: 0 }, { file: 'assets/garageband/amb.wav', volume: 1, offset: 0 }])
  assert.match(parseProject('title: x\nstems: { file: a.wav }\nsegments: []').errors.join(), /stems must be a list/)
  assert.match(parseProject('title: x\nstems: [{ file: a.wav, volume: "1;x" }]\nsegments: []').errors.join(), /stems\[0\]\.volume/)
  assert.match(parseProject('title: x\nstems: [{ volume: 1 }]\nsegments: []').errors.join(), /stems\[0\]\.file is required/)
})

test('a stem is an audio clip from the first frame on its own lane', () => {
  const p = parseProject(yaml)
  const html = indexHTML(p, { audio: [{ id: 'stem-1', kind: 'stem', src: 'assets/audio/stem-1.wav', start: 0, duration: 4, volume: 0.8 }, { id: 'sfx-hook-1', kind: 'sfx', segment: 'hook', src: 'assets/audio/x.wav', start: 1, duration: 1, volume: 1 }] })
  assert.match(html, /<audio id="stem-1" class="clip" src="assets\/audio\/stem-1.wav" data-start="0" data-duration="4" data-track-index="8" data-volume="0.8">/)
  assert.match(html, /id="sfx-hook-1"[^>]*data-track-index="9"/)
})

test('cue sheet gives seconds and bars at the film tempo', () => {
  assert.equal(barBeat(0, 120), '1.1.1')
  assert.equal(barBeat(2, 120), '2.1.1')
  assert.equal(barBeat(2.625, 120), '2.2.2')
  const p = parseProject(yaml)
  const list = cues(p, [])
  assert.deepEqual(list.map(c => c.what), ['segment hook', 'title "Hi"', 'cut to b', 'silence 2s (b)', 'end of film'])
  const md = cueSheet(p, list, 120)
  assert.match(md, /120 bpm, 4\/4/)
  assert.match(md, /\| 2\.000 \| 2\.1\.1 \| cut to b \|/)
})

test('Apple loops and GarageBand libraries are never catalogued', () => {
  assert.ok(APPLE_CONTENT.test('/Library/Audio/Apple Loops/Apple/19 Transition Effects/'))
  assert.ok(APPLE_CONTENT.test('/Users/me/Library/Audio/Apple Loops/User Loops/'))
  assert.ok(APPLE_CONTENT.test('/Library/Application Support/GarageBand/Instrument Library/'))
  assert.ok(!APPLE_CONTENT.test('/Users/me/Desktop/Assets/Audio/'))
})
