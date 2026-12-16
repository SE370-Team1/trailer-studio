import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { loadProject } from '../src/spec.js'
import { compose, editedFiles } from '../src/compose.js'
import { paths } from '../src/paths.js'

test('compose keeps files edited in HyperFrames Studio until reset', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ts-edit-'))
  try {
    await writeFile(path.join(dir, 'trailer.yaml'), 'title: T\nsegments:\n  - id: a\n    shots: [{ source: placeholder, length: 2 }]\n    title: { text: "Hi", length: 1 }\n')
    const p = await loadProject(dir)
    await mkdir(paths(p).shots, { recursive: true })
    for (const s of p.segments) for (const shot of s.shots) await writeFile(path.join(paths(p).shots, shot.id + '.mp4'), '')
    await mkdir(path.dirname(paths(p).mix), { recursive: true })
    await writeFile(paths(p).mix, '')
    const hf = await compose(p, {})
    const file = path.join(hf, 'compositions', 'a.html')
    assert.deepEqual(await editedFiles(hf), [])
    await writeFile(file, (await readFile(file, 'utf8')).replace('Hi', 'Edited in Studio'))
    assert.deepEqual(await editedFiles(hf), ['compositions/a.html'])
    await compose(p, {})
    assert.match(await readFile(file, 'utf8'), /Edited in Studio/)
    assert.match(await readFile(path.join(paths(p).work, 'compose-pending', 'compositions', 'a.html'), 'utf8'), /Hi/)
    await compose(p, {}, { reset: true })
    assert.doesNotMatch(await readFile(file, 'utf8'), /Edited in Studio/)
    assert.deepEqual(await editedFiles(hf), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
