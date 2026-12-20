import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, open, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { STUDIO_ROOT } from '../src/exec.js'
import { compose } from '../src/compose.js'
import { clips } from '../src/merge.js'
import { paths } from '../src/paths.js'
import { loadProject } from '../src/spec.js'

const spec = '# original hand-edit\ntitle: Trailer\nlength: "3:00"\nsegments: [{id: open, shots: [{id: scene, source: black, length: 180}]}]\n'
const stem = (name, file, gainDb) => ({ name, file: 'audio/' + file, gainDb, at: 3, from: 0, duration: 177, role: 'music' })
const files = ['piano-score-review.wav', 'bowed-strings-score-review.wav']
async function fixture(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gb-clip-edit-')), yaml = path.join(dir, 'trailer.yaml')
  const client = new Client({ name: 'clip-editor-test', version: '1' })
  t.after(async () => { await client.close(); await rm(dir, { recursive: true, force: true }) })
  await mkdir(path.join(dir, 'audio'))
  await writeFile(yaml, spec)
  for (const file of files) {
    const out = path.join(dir, 'audio', file)
    if (process.env.GB_REAL_STEMS) await copyFile(path.join(process.env.GB_REAL_STEMS, file), out)
    else {
      // Structurally valid silent fixture to exercise alignment, not soundtrack audio.
      const bytes = 177 * 48000 * 2, h = Buffer.alloc(44)
      h.write('RIFF'); h.writeUInt32LE(36 + bytes, 4); h.write('WAVEfmt ', 8)
      h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
      h.writeUInt32LE(48000, 24); h.writeUInt32LE(96000, 28); h.writeUInt16LE(2, 32)
      h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(bytes, 40)
      const fd = await open(out, 'wx')
      try { await fd.write(h); await fd.truncate(44 + bytes) } finally { await fd.close() }
    }
  }
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(STUDIO_ROOT, 'bin/garageband-mcp.js'), '--project', dir] }))
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name: 'garageband_' + name, arguments: args })
    if (r.isError) throw new Error(r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  const text = () => readFile(yaml, 'utf8')
  return { dir, yaml, call, text }
}

test('real MCP stdio: preview / apply aligned stems, then move, trim, mute and rename one lane', async t => {
  const { dir, call, text } = await fixture(t)
  const { revision } = await call('list_clips')
  const add = [stem('Piano', files[0], -10), stem('Bowed strings', files[1], -14)]
  const stage = await call('preview_clip_edit', { revision, add })
  assert.equal(stage.applied, false)
  assert.deepEqual(stage.changes.map(c => [c.after.name, c.after.at, c.after.from, c.after.duration, c.after.end]), [
    ['Piano', 3, 0, 177, 180], ['Bowed strings', 3, 0, 177, 180]
  ])
  assert.equal(await text(), spec)
  assert.equal((await readdir(dir)).some(s => s.startsWith('.garageband-import-')), false)
  const apply = stage => call('apply_clip_edit', { revision: stage.revision, previewId: stage.previewId })
  const adopted = await apply(stage)
  assert.equal(await readFile(path.join(dir, adopted.backup), 'utf8'), spec)
  assert.equal(adopted.composeRequired, true)
  await assert.rejects(apply(stage), /preview not found/)
  const p = await loadProject(dir)
  await mkdir(paths(p).shots, { recursive: true })
  await writeFile(path.join(paths(p).shots, 'scene.mp4'), '')
  const index = path.join(await compose(p, {}), 'index.html')
  const renderLanes = async () => clips(await readFile(index, 'utf8')).filter(c => c.tag === 'audio')
  const aligned = await renderLanes()
  assert.deepEqual(aligned.map(c => [c.id, c['data-start'], c['data-duration'], c['data-timeline-label'], c['data-audio-role'], c['data-volume']]), [
    ['stem-1', '3', '177', 'Piano', 'music', '0.316'],
    ['stem-2', '3', '177', 'Bowed strings', 'music', '0.2'],
  ])
  assert.notEqual(aligned[0]['data-track-index'], aligned[1]['data-track-index'])
  const { revision: latest, clips: planned } = await call('list_clips')
  assert.equal(planned[0].sourceDuration, 177)
  await assert.rejects(call('preview_clip_edit', { revision: latest, id: planned[0].id, patch: { at: 6 } }), /exceeds/)
  const edit = await call('preview_clip_edit', { revision: latest, id: planned[0].id,
    patch: { name: 'Piano motif', at: 6, from: 1.5, duration: 10, muted: true, gainDb: -9 } })
  assert.equal(edit.changes[0].before.name, 'Piano')
  assert.equal(edit.changes[0].after.end, 16)
  await writeFile(index, (await readFile(index, 'utf8')).replace(/(id="stem-2"[^>]*data-volume=")0\.2"/, '$10.4"'))
  const before = await text()
  const applied = await apply(edit)
  assert.equal(await readFile(path.join(dir, applied.backup), 'utf8'), before)
  assert.match(await text(), /# original hand-edit/)
  await compose(await loadProject(dir), {})
  const [piano, strings] = await renderLanes()
  assert.deepEqual([piano.id, piano['data-start'], piano['data-media-start'], piano['data-duration'], piano['data-timeline-label'], piano['data-volume']], [
    'stem-1', '6', '1.5', '10', 'Piano motif', '0.355'
  ])
  assert.ok(Object.hasOwn(piano, 'muted'))
  assert.equal(strings['data-volume'], '0.4', 'existing hand edit remains intact')
})

test('refuses stale YAML, replaced WAV, symlink, traversal, and an unapproved apply token', async t => {
  const { dir, yaml, call, text } = await fixture(t)
  const { revision } = await call('list_clips')
  const data = stem('Piano', files[0], -10)
  await symlink(path.join(dir, data.file), path.join(dir, 'audio', 'link.wav'))
  for (const file of ['audio/link.wav', 'audio/../audio/' + files[0], path.join(dir, data.file)]) {
    await assert.rejects(call('preview_clip_edit', { revision, add: [{ ...data, file }] }), /relative WAV|not a link/)
  }
  await assert.rejects(call('apply_clip_edit', { revision, previewId: 'not-approved' }), /preview not found/)
  const preview = await call('preview_clip_edit', { revision, add: [data] })
  const current = '# manual concurrent change\n' + spec
  await writeFile(yaml, current)
  await assert.rejects(call('apply_clip_edit', { revision, previewId: preview.previewId }), /changed/)
  assert.equal(await text(), current)
  const refreshed = (await call('list_clips')).revision
  const pending = await call('preview_clip_edit', { revision: refreshed, add: [data] })
  await writeFile(path.join(dir, data.file), 'changed')
  await assert.rejects(call('apply_clip_edit', { revision: refreshed, previewId: pending.previewId }), /WAV changed/)
  assert.equal(await text(), current)
})
