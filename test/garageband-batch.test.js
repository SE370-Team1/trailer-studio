import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile, symlink } from 'node:fs/promises'
import { parse } from 'yaml'
import { importGaragebandBatch } from '../src/garageband-import.js'

// Muted fixture only: no instrument, sound design, or user project is generated.
function silentPCM(seconds = 2, rate = 48000) {
  const length = rate * seconds * 2, wav = Buffer.alloc(44 + length)
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + length, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
  wav.write('data', 36); wav.writeUInt32LE(length, 40)
  return wav
}
const head = '# handmade cut\ntitle: Batch\nsegments:\n  - id: intro\n    shots: [{id: dot, source: black, length: 2}]\n'
const bass = { name: 'Bass', file: 'assets/bass.wav' }, foley = { name: 'Bumper foley', file: 'assets/foley.wav' }

async function project(t, extra = '') {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gb-batch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const yaml = path.join(root, 'trailer.yaml')
  await mkdir(path.join(root, 'assets'))
  await writeFile(yaml, head + extra)
  for (const { file } of [bass, foley]) await writeFile(path.join(root, file), silentPCM())
  return { root, yaml, backups: async () => (await readdir(root)).filter(f => f.startsWith('.garageband-import-')), text: () => readFile(yaml, 'utf8') }
}

test('named batch: dry run, one atomic apply and backup, unchanged reapply', async t => {
  const p = await project(t)
  const run = apply => importGaragebandBatch(p.root, [bass, foley], { apply })
  const preview = await run(false)
  assert.equal(preview.applied, false)
  assert.deepEqual(preview.stems.map(x => [x.name, x.action, x.duration, x.sampleRate]), [['Bass', 'add', 2, 48000], ['Bumper foley', 'add', 2, 48000]])
  assert.equal(await p.text(), head)
  assert.deepEqual(await p.backups(), [])
  const applied = await run(true)
  assert.equal(applied.applied, true)
  assert.equal(await readFile(applied.backup, 'utf8'), head)
  const after = await p.text()
  assert.match(after, /# handmade cut/)
  assert.deepEqual(parse(after).stems, [bass, foley].map(s => ({ ...s, volume: 1 })))
  const again = await run(true)
  assert.equal(again.applied, false)
  assert.deepEqual(again.stems.map(s => s.action), ['unchanged', 'unchanged'])
  assert.equal(await p.text(), after)
  assert.equal((await p.backups()).length, 1)
})

test('named batch: rebounce uses lane identity and adopts one unlabeled lane without losing mix or order', async t => {
  const p = await project(t, 'stems:\n  - assets/foley.wav\n  - {name: Bass, file: assets/first-bass.wav, volume: 0.42, offset: 0.1, muted: true} # mix note\n')
  const r = await importGaragebandBatch(p.root, [bass, foley], { apply: true })
  assert.deepEqual(r.stems.map(st => st.action), ['update', 'update'])
  const after = await p.text()
  assert.match(after, /# mix note/)
  assert.deepEqual(parse(after).stems, [{...foley, volume: 1}, {...bass, volume: 0.42, offset: 0.1, muted: true}])
})

test('named batch: one bad bounce, path, or conflicting identity changes nothing', async t => {
  const p = await project(t)
  await writeFile(path.join(p.root, 'assets/short.wav'), silentPCM(1))
  await writeFile(path.join(p.root, 'assets/low-rate.wav'), silentPCM(2, 8000))
  await symlink(path.join(p.root, bass.file), path.join(p.root, 'assets/link.wav'))
  for (const [stem, expected] of [
    [{ ...foley, file: 'assets/short.wav' }, /cut is 2/],
    [{ ...foley, file: 'assets/low-rate.wav' }, /44.1 or 48/],
    [{ ...foley, file: 'assets/link.wav' }, /not a link/],
    [{ ...foley, file: 'assets/../assets/foley.wav' }, /project-relative/],
    [{ ...foley, file: path.join(p.root, foley.file) }, /project-relative/],
    [{ ...foley, name: 'bass' }, /duplicate stem name/],
    [{ ...foley, file: bass.file }, /duplicate stem file/],
    [{ ...foley, name: 'x\ny' }, /printable name/],
  ]) {
    await assert.rejects(importGaragebandBatch(p.root, [bass, stem], { apply: true }), expected)
  }
  assert.equal(await p.text(), head)
  assert.deepEqual(await p.backups(), [])
})

test('named batch refuses to double-play a master or reuse another named lane', async t => {
  const p = await project(t, 'music: {file: assets/bass.wav}\nstems: [{name: Existing, file: assets/foley.wav}]\n')
  const before = await p.text()
  await assert.rejects(importGaragebandBatch(p.root, [bass], { apply: true }), /master music/)
  await assert.rejects(importGaragebandBatch(p.root, [foley], { apply: true }), /another named lane/)
  assert.equal(await p.text(), before)
  assert.deepEqual(await p.backups(), [])
})

test('named batch honors another active importer without touching its lock or spec', async t => {
  const p = await project(t)
  const lock = path.join(p.root, '.garageband-import.lock')
  await writeFile(lock, 'other process')
  await assert.rejects(importGaragebandBatch(p.root, [bass], { apply: true }), /locked/)
  assert.equal(await readFile(lock, 'utf8'), 'other process')
  assert.equal(await p.text(), head)
  assert.deepEqual(await p.backups(), [])
})
