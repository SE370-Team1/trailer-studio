import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProject, fitErrors } from '../src/spec.js'
import { masterFilter } from '../src/audio.js'
import { offBeatCuts } from '../src/beats.js'

test('ffmpeg-bound fields must be plain values', () => {
  const p = parseProject(`
title: X
music: { file: m.wav, volume: "1,anullsink" }
brand: { color: "red;drawbox" }
capture: { crop: [0, 0, "w", 10] }
segments:
  - id: a
    shots: [{ id: s, length: 1, rate: "2,x", color: "#12" }]
    sfx: [{ file: hit.wav, volume: "1[x]" }]
`)
  const all = p.errors.join('\n')
  for (const word of ['music.volume', 'brand.color', 'capture.crop', 'rate must', 'color must', 'volume must']) assert.match(all, new RegExp(word.replace('.', '\\.')))
})

test('black shots and sfx parse', () => {
  const p = parseProject('title: X\nsegments:\n  - id: a\n    shots: [{ id: s, source: black, length: 0.2 }]\n    sfx: [{ file: hit.wav, at: 0.1, volume: 0.5 }]')
  assert.deepEqual(p.errors, [])
  assert.equal(p.segments[0].shots[0].source, 'black')
  assert.deepEqual(p.segments[0].sfx, [{ file: 'hit.wav', at: 0.1, volume: 0.5 }])
})

test('a stale voice length does not block regenerating the line', () => {
  const p = parseProject('title: X\nsegments:\n  - id: a\n    shots: [{ id: s, length: 2 }]\n    vo: { text: short now }')
  assert.equal(fitErrors(p, { a: { text: 'a much longer old line', duration: 9 } }).length, 0)
  assert.equal(fitErrors(p, { a: { text: 'short now', duration: 9 } }).length, 1)
})

test('mastering is one steady gain plus a peak ceiling, and needs real numbers', () => {
  const f = masterFilter({ lufs: -20, peak: -6 })
  assert.match(f, /volume=6(\.0+)?dB/)
  assert.match(f, /alimiter/)
  assert.doesNotMatch(f, /loudnorm|compress/)
  assert.ok(!masterFilter({}))
})

test('off-beat cuts are reported in frames', () => {
  const p = parseProject('title: X\nsegments:\n  - id: a\n    shots: [{ id: s1, length: 1 }, { id: s2, length: 1.2 }, { id: s3, length: 1 }]')
  const cuts = offBeatCuts(p, { beats: [0, 0.5, 1, 1.5, 2, 2.5] })
  assert.deepEqual(cuts.map(c => c.shot), ['s3'])
  assert.equal(cuts[0].frames, 6)
})
