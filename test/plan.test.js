import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { planYaml } from '../src/plan.js'
import { parseProject, chapters, notes } from '../src/spec.js'
import { GENRES } from '../src/genres.js'
import { font, fitSize, missingGlyphs, typed, upper } from '../src/fonts.js'
import { LOOKS } from '../src/looks.js'
import { sections } from '../src/score.js'
import { freeName, fromTimeline, videoBitrate } from '../src/export.js'
import { indexHTML } from '../src/compose.js'
import { fileErrors } from '../src/checks.js'

test('a plan lasts what was asked, in every genre, with every cut on a beat', () => {
  for (const genre of Object.keys(GENRES)) for (const seconds of [8, 15, 20, 37, 45, 90, 180]) {
    const p = parseProject(planYaml({ seconds, genre }))
    assert.deepEqual(p.errors, [], `${genre} ${seconds}`)
    assert.ok(Math.abs(p.duration - seconds) < 0.02, `${genre} ${seconds}: ${p.duration}`)
    assert.deepEqual(notes(p), [])
    if (seconds >= 20) assert.deepEqual(chapters(p).warnings, [], `${genre} ${seconds}`)
    for (const s of p.segments) for (const shot of s.shots) {
      const beat = ((s.start + shot.start) * p.score.bpm) / 60
      assert.ok(Math.abs(beat - Math.round(beat)) < 0.02, `${genre} ${seconds} ${shot.id}: beat ${beat}`)
    }
  }
  assert.throws(() => planYaml({ seconds: 5 }), /at least 8 seconds/)
  assert.throws(() => planYaml({ genre: 'nope' }), /genre must be/)
})

test('a title typed by the user cannot break the script', () => {
  const p = parseProject(planYaml({ title: 'A: "B" # {c}', seconds: 30, genre: 'rpg' }))
  assert.deepEqual(p.errors, [])
  assert.equal(p.title, 'A: "B" # {c}')
})

test('genres only name fonts, looks and colours that exist', () => {
  for (const [id, g] of Object.entries(GENRES)) {
    for (const f of [g.display, g.font, ...g.alts]) assert.ok(font(f), `${id}: ${f}`)
    assert.ok(LOOKS[g.look], id)
    assert.match(g.color, /^#[0-9a-f]{6}$/)
  }
})

test('title size follows the face: wide letters get smaller, long words still fit', () => {
  const size = (family, text) => fitSize({ text, family, share: 0.2, reference: 0.5, width: 1500, height: 600, frame: 1080 })
  assert.ok(size('Nosifer', 'THE HOLLOW') < size('Creepster', 'THE HOLLOW'))
  const s = size('Nosifer', 'UNBELIEVABLE')
  assert.ok('UNBELIEVABLE'.length * font('Nosifer').advance * s <= 1500)
  assert.deepEqual(missingGlyphs('CAFÉ – ok', 'Cinzel'), [])
  assert.deepEqual(missingGlyphs('漢', 'Cinzel'), ['漢'])
  assert.equal(upper('Cinzel'), 'uppercase')
  assert.equal(typed("GRANDPA'S LAST OATH", 'Pacifico'), "Grandpa's Last Oath")
  assert.equal(typed('GRANDPA', 'Cinzel'), 'GRANDPA')
  assert.equal(typed('PvP', 'Pacifico'), 'PvP')
})

test('the score follows the segments, and a silent shot becomes a breath', () => {
  const p = parseProject('title: S\nscore: { engine: orchestra }\nsegments:\n  - { id: a, shots: [{ id: s1, length: 4 }] }\n  - { id: c, music: climax, energy: 1, shots: [{ id: s2, source: black, length: 1, silence: true }, { id: s3, length: 5 }] }\n  - { id: z, shots: [{ id: s4, length: 3 }] }')
  assert.deepEqual(p.errors, [])
  assert.deepEqual(sections(p).map(s => [s.kind, s.start, s.dur]), [['lament', 0, 4], ['breath', 4, 1], ['climax', 5, 5], ['resolve', 10, 3]])
  assert.equal(p.music.generated, true)
  assert.match(parseProject('title: S\nscore: { engine: orchestra, mood: techno, seed: -1 }\nsegments: [{ id: a, shots: [{ length: 1 }] }]').errors.join(), /score.mood.*score.seed/s)
})

test('an export never replaces an earlier one, and a size limit sets the bit rate', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ts-out-'))
  try {
    assert.equal(await freeName(dir, 'film'), 'film')
    await writeFile(path.join(dir, 'film.mp4'), '')
    await writeFile(path.join(dir, 'film-2.mp4'), '')
    assert.equal(await freeName(dir, 'film'), 'film-3')
  } finally { await rm(dir, { recursive: true, force: true }) }
  const kbps = videoBitrate(20, 60)
  assert.ok(((kbps + 192) * 60) / 8000 < 20 && kbps > 2000)
})

test('chapters follow the clips where they are now', () => {
  const p = parseProject('title: C\nsegments:\n  - { id: a, shots: [{ id: s1, length: 12 }] }\n  - { id: b, shots: [{ id: s2, length: 12 }] }')
  const html = indexHTML(p).replace(/(id="shot-s2"[^>]*data-start=")12"/, '$115"')
  const now = fromTimeline(p, {}, html)
  assert.deepEqual(now.segments.map(s => [s.id, s.start]), [['a', 0], ['b', 15]])
  assert.equal(now.duration, 27)
})

test('missing files are named before any work starts', async () => {
  const p = parseProject('title: M\nmusic: { file: no.wav }\nsegments:\n  - { id: a, shots: [{ id: s, file: gone.mp4, length: 1 }], sfx: [{ file: hit.wav }] }', '/nowhere')
  const all = (await fileErrors(p)).join('\n')
  for (const f of ['no.wav', 'gone.mp4', 'hit.wav']) assert.match(all, new RegExp(f))
})

test('shots meet exactly on the timeline, whatever the tempo', () => {
  for (const [genre, seconds] of [['rpg', 45], ['shooter', 37], ['obby', 61.3]]) {
    const html = indexHTML(parseProject(planYaml({ seconds, genre })))
    const shots = [...html.matchAll(/id="shot-[^>]*data-start="([\d.]+)" data-duration="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])])
    for (let i = 1; i < shots.length; i++) assert.ok(Math.abs(shots[i - 1][0] + shots[i - 1][1] - shots[i][0]) < 1e-9)
  }
})
