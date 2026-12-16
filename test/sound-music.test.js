import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { measure, kindOf, roleOf } from '../src/sound.js'
import { brief, DEFAULT_AVOID } from '../src/music.js'
import { parseProject } from '../src/spec.js'
import { startServer } from '../src/server.js'

const RATE = 8000
const synth = (seconds, amp) => Float32Array.from({ length: seconds * RATE }, (_, i) => amp(i / RATE) * Math.sin(i * 0.9 + Math.sin(i * 0.37) * 3))

test('sound shapes: a sharp decaying burst is a hit, a slow swell is a riser', () => {
  const hit = measure(synth(1.5, t => Math.exp(-t * 6)))
  assert.ok(hit.attack <= 0.06 && hit.peakAt < 0.1, JSON.stringify(hit))
  assert.equal(kindOf(hit), 'hit')
  const riser = measure(synth(3, t => (t / 3) ** 2))
  assert.ok(riser.peakAt > 2.5, JSON.stringify(riser))
  assert.equal(kindOf(riser), 'riser')
  assert.equal(hit.strip.length, 32)
})

test('library folders map to roles, vox before vo', () => {
  assert.equal(roleOf('VOX'), 'vox')
  assert.equal(roleOf('Grunts'), 'vox')
  assert.equal(roleOf('VO'), 'vo')
  assert.equal(roleOf('SFX'), 'sfx')
  assert.equal(roleOf('Show'), 'music')
  assert.equal(roleOf('Misc stuff'), null)
})

test('music brief: organic default, timed sections, cue override, merged tags', () => {
  const p = parseProject(`title: T
score: { bpm: 90 }
segments:
  - { id: hook, shots: [{ source: placeholder, length: 4 }] }
  - { id: fight-a, cue: "drive: steady drums", shots: [{ source: placeholder, length: 6 }] }
  - { id: fight-b, cue: "drive: steady drums", shots: [{ source: placeholder, length: 6 }] }
  - { id: boss, cue: "peak: war drums and choir", shots: [{ source: placeholder, length: 5 }] }
  - { id: cta, shots: [{ source: placeholder, length: 4 }] }
`, '/tmp')
  assert.deepEqual(p.errors, [])
  const b = brief(p)
  assert.equal(b.avoid, DEFAULT_AVOID)
  assert.match(b.style, /orchestral/)
  assert.match(b.style, /90 bpm/)
  assert.deepEqual(b.sections.map(s => s.start), [0, 4, 10, 16, 21])
  assert.equal(b.sections[3].cue, 'peak: war drums and choir')
  assert.equal(b.lyrics.split('\n').length, 5) // the two drive sections share one tag, plus [End]
  assert.equal(b.duration, 31)
})

test('PUT /ts/api/segment edits one segment and keeps YAML comments', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ts-seg-'))
  const port = 4300 + Math.floor(Math.random() * 500)
  let server
  try {
    await mkdir(path.join(root, 'p1'))
    const yamlFile = path.join(root, 'p1', 'trailer.yaml')
    await writeFile(yamlFile, `title: T
segments:
  # the opening line
  - id: hook
    vo: { text: "Old line" } # keep me
    shots: [{ source: placeholder, length: 3 }]
  - id: cta
    shots: [{ source: placeholder, length: 3 }]       # aligned comment
    title: { kicker: "Feature 01", text: "A long flow map title that runs past eighty columns", length: 2 }
`)
    server = await startServer({ port, projectsRoot: root, open: false })
    const put = body => fetch(`http://127.0.0.1:${port}/ts/api/segment`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => [r.status, await r.json()])
    const [s1, r1] = await put({ p: 'p1', id: 'hook', vo: 'New line', title: 'Big title', kicker: 'Small' })
    assert.equal(s1, 200)
    assert.equal(r1.saved, true)
    const text = await readFile(yamlFile, 'utf8')
    assert.match(text, /# the opening line/)
    assert.match(text, /# keep me/)
    assert.ok(text.endsWith(`  - id: cta
    shots: [{ source: placeholder, length: 3 }]       # aligned comment
    title: { kicker: "Feature 01", text: "A long flow map title that runs past eighty columns", length: 2 }
`), text)
    const p = parseProject(text, root)
    assert.equal(p.segments[0].vo.text, 'New line')
    assert.equal(p.segments[0].title.text, 'Big title')
    assert.equal(p.segments[0].title.kicker, 'Small')
    const [, r2] = await put({ p: 'p1', id: 'hook', vo: '', title: '' })
    assert.equal(r2.saved, true)
    const p2 = parseProject(await readFile(yamlFile, 'utf8'), root)
    assert.equal(p2.segments[0].vo ?? null, null)
    assert.equal(p2.segments[0].title ?? null, null)
    const before = await readFile(yamlFile, 'utf8')
    const [, r4] = await put({ p: 'p1', id: 'hook', sfx: [{ file: 'assets/x.wav', at: 1.5, volume: 9 }] })
    assert.equal(r4.saved, false) // spec.js refuses the volume, so nothing is written
    assert.equal(await readFile(yamlFile, 'utf8'), before)
    const [, r5] = await put({ p: 'p1', id: 'hook', sfx: [{ file: 'assets/x.wav', at: 1.5 }] })
    assert.equal(r5.saved, true)
    assert.deepEqual(parseProject(await readFile(yamlFile, 'utf8'), root).segments[0].sfx, [{ file: 'assets/x.wav', at: 1.5, volume: 1 }])
    const [s3] = await put({ p: 'p1', id: 'nope', vo: 'x' })
    assert.equal(s3, 404)
    const cross = await fetch(`http://127.0.0.1:${port}/ts/api/segment`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: 'http://evil.example' }, body: '{}' })
    assert.equal(cross.status, 403)
  } finally {
    server?.close()
    await rm(root, { recursive: true, force: true })
  }
})
