import test from 'node:test'
import assert from 'node:assert/strict'
import { toSeconds, parseProject, fitErrors, chapters, spokenText } from '../src/spec.js'

test('toSeconds reads seconds and beats', () => {
  assert.equal(toSeconds(2.5), 2.5)
  assert.equal(toSeconds('3s'), 3)
  assert.equal(toSeconds('8b', 120), 4)
  assert.throws(() => toSeconds('8b'), /bpm/)
  assert.throws(() => toSeconds('soon'), /not a time/)
})

const yaml = `
title: T
music: { file: m.wav, bpm: 120 }
segments:
  - id: hook
    shots: [{ id: a, length: 4b }, { id: b, length: 2 }]
    vo: { text: "[whisper] hello there", at: 1 }
    title: { text: Hi, at: 1, length: 2 }
  - id: end
    chapter: false
    shots: [{ id: c, scene: hero, length: 3 }]
`

test('parseProject lays segments and shots end to end', () => {
  const p = parseProject(yaml)
  assert.deepEqual(p.errors, [])
  assert.equal(p.duration, 7)
  assert.equal(p.segments[1].start, 4)
  assert.equal(p.segments[0].shots[1].start, 2)
  assert.equal(p.segments[1].shots[0].source, 'scene')
  assert.equal(p.segments[0].chapter, 'Hook')
  assert.equal(p.segments[1].chapter, null)
})

test('lighting presets are plain names and shots inherit the segment preset', () => {
  const p = parseProject('title: L\nsegments:\n  - id: s\n    lighting: underworld\n    shots: [{ id: a, scene: x, length: 1 }, { id: b, scene: x, length: 1, lighting: gate_night }]')
  assert.deepEqual(p.errors, [])
  assert.equal(p.segments[0].shots[0].lighting, 'underworld')
  assert.equal(p.segments[0].shots[1].lighting, 'gate_night')
  const bad = parseProject('title: L\nsegments:\n  - id: s\n    lighting: \'x") os.exit()\'\n    shots: [{ id: a, scene: x, length: 1, lighting: "a b" }]')
  const all = bad.errors.join('\n')
  assert.match(all, /segments\[s\]\.lighting must be a preset name/)
  assert.match(all, /shots\[a\]: lighting must be a preset name/)
})

test('parseProject reports bad specs', () => {
  const p = parseProject('title: X\nsegments:\n  - id: a\n    shots: [{ id: a, length: 0 }, { source: scene, length: 1 }]\n    title: { text: T, at: 0, length: 9 }')
  const all = p.errors.join('\n')
  assert.match(all, /used twice/)
  assert.match(all, /length must be above 0/)
  assert.match(all, /needs scene/)
  assert.match(all, /after the segment ends/)
})

test('cinematic title styles, transitions and brand.display are validated', () => {
  const ok = parseProject('title: X\nbrand: { display: EB Garamond }\nsegments:\n  - id: a\n    transition: white\n    out: black\n    shots: [{ id: a1, length: 3 }]\n    title: { text: ONE DAY DOWN HERE, style: chapter, echo: "1 DAY", sub: below, at: 0, length: 3 }\n  - id: b\n    shots: [{ id: b1, length: 2 }]\n    title: { text: YEAR 0, style: chapter, echo: true, at: 0, length: 2 }')
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.segments[0].title.echo, '1 DAY')
  assert.equal(ok.segments[1].title.echo, 'YEAR 0')
  assert.equal(ok.segments[0].out, 'black')
  const bad = parseProject('title: X\nbrand: { display: Comic Sans }\nsegments:\n  - id: a\n    transition: wipe\n    out: red\n    shots: [{ id: a1, length: 3 }]\n    title: { text: T, style: spin, echo: 3, at: 0, length: 3 }')
  const all = bad.errors.join('\n')
  assert.match(all, /brand.display "Comic Sans" is not bundled/)
  assert.match(all, /transition/)
  assert.match(all, /out/)
  assert.match(all, /title.style must be one of/)
  assert.match(all, /title.echo must be true, false or a short text/)
})

test('fitErrors flags a voice line longer than its segment', () => {
  const p = parseProject(yaml)
  assert.equal(fitErrors(p, { hook: { duration: 2 } }).length, 0)
  assert.equal(fitErrors(p, { hook: { duration: 3.5 } }).length, 1)
})

test('chapters start at 0:00 and warn under 10 s', () => {
  const ch = chapters(parseProject(yaml))
  assert.equal(ch.text, '0:00 Hook')
  assert.equal(ch.warnings.length, 1)
})

test('spokenText drops speech marks', () => {
  assert.equal(spokenText('[whisper] Run.  [shout] Now!'), 'Run. Now!')
})
