import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { loadProject } from '../src/spec.js'
import { compose, editedFiles } from '../src/compose.js'
import { clips, merge } from '../src/merge.js'
import { paths } from '../src/paths.js'

const yaml = (first = 2) => `title: T\nsegments:\n  - id: a\n    shots: [{ id: a1, length: ${first} }]\n    title: { text: "Hi", length: 1 }\n  - id: b\n    shots: [{ id: b1, length: 2 }, { id: b2, length: 2 }]\n    title: { text: "Yo", length: 1 }\n`
async function project(run) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ts-edit-'))
  const load = async text => {
    await writeFile(path.join(dir, 'trailer.yaml'), text)
    const p = await loadProject(dir)
    await mkdir(paths(p).shots, { recursive: true })
    for (const s of p.segments) for (const shot of s.shots) await writeFile(path.join(paths(p).shots, shot.id + '.mp4'), '')
    return p
  }
  try { await run(load) } finally { await rm(dir, { recursive: true, force: true }) }
}
const clip = async (hf, id) => clips(await readFile(path.join(hf, 'index.html'), 'utf8')).find(c => c.id === id)

test('moved, trimmed and deleted clips survive a new compose; untouched ones follow the script', () => project(async load => {
  const p = await load(yaml())
  const hf = await compose(p, {})
  assert.deepEqual(await editedFiles(hf), [])
  const index = path.join(hf, 'index.html')
  let html = await readFile(index, 'utf8')
  html = html.replace(/(id="title-b"[^>]*data-start=")2"/, '$12.5"').replace(/(id="shot-b2"[^>]*data-duration=")2"/, '$11.5"').replace(/\s*<div id="tag-b1"[\s\S]*?<\/div>/, '')
  await writeFile(index, html)
  assert.deepEqual((await editedFiles(hf)).sort(), ['shot-b2', 'tag-b1', 'title-b'])
  await compose(await load(yaml(3)), {}) // the first shot grows by a second
  assert.equal((await clip(hf, 'title-b'))['data-start'], '3.5') // keeps its half second
  assert.equal((await clip(hf, 'shot-b2'))['data-duration'], '1.5')
  assert.equal((await clip(hf, 'shot-b2'))['data-start'], '5')
  assert.equal((await clip(hf, 'shot-b1'))['data-start'], '3')
  assert.equal(await clip(hf, 'tag-b1'), undefined)
  await compose(p, {}, { reset: true })
  assert.equal((await clip(hf, 'title-b'))['data-start'], '2')
  assert.ok(await clip(hf, 'tag-b1'))
  assert.deepEqual(await editedFiles(hf), [])
}))

test('a title file edited by hand is kept until reset', () => project(async load => {
  const p = await load(yaml())
  const hf = await compose(p, {})
  const file = path.join(hf, 'compositions', 'title-a.html')
  await writeFile(file, (await readFile(file, 'utf8')).replace('Hi', 'Edited in Studio'))
  assert.deepEqual(await editedFiles(hf), ['compositions/title-a.html'])
  await compose(p, {})
  assert.match(await readFile(file, 'utf8'), /Edited in Studio/)
  assert.match(await readFile(path.join(paths(p).work, 'compose-pending', 'compositions', 'title-a.html'), 'utf8'), /Hi/)
  await compose(p, {}, { reset: true })
  assert.doesNotMatch(await readFile(file, 'utf8'), /Edited in Studio/)
}))

test('a timeline from before the clip layout is set aside, not overwritten', () => project(async load => {
  const p = await load(yaml())
  await mkdir(path.join(paths(p).hf, 'compositions'), { recursive: true })
  await writeFile(path.join(paths(p).hf, '.trailer-generated.json'), JSON.stringify({ 'index.html': 'abc' }))
  await writeFile(path.join(paths(p).hf, 'compositions', 'a.html'), 'my old edit')
  await compose(p, {})
  const old = (await readdir(paths(p).work)).find(f => f.startsWith('hf-old-'))
  assert.equal(await readFile(path.join(paths(p).work, old, 'compositions', 'a.html'), 'utf8'), 'my old edit')
}))

test('merge ignores how the editor writes the page, and keeps clips a person added', () => {
  const page = body => `<!doctype html><html><body><div id="root" data-composition-id="main">${body}</div></body></html>`
  const base = page('<video id="x" class="clip" muted data-start="0" data-duration="2"></video>')
  const mine = page('<video data-start="0" data-hf-id="h1" id="x" muted="" class="clip" data-duration="2"></video><img id="mine" data-start="1" data-duration="1">')
  const theirs = page('<video id="x" class="clip" muted data-start="4" data-duration="2"></video>')
  const r = merge(base, mine, theirs)
  assert.deepEqual(r.kept, ['mine'])
  assert.equal(clips(r.html).find(c => c.id === 'x')['data-start'], '4')
  assert.ok(clips(r.html).some(c => c.id === 'mine'))
})
