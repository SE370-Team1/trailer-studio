import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { run, STUDIO_ROOT } from '../src/exec.js'
import { loadProject, parseProject } from '../src/spec.js'
import { assetInventory, releaseIssues, verifyVideo } from '../src/delivery.js'

const yaml = `# keep this comment
title: Proof
fps: 30
size: [320, 240]
segments:
  - id: test
    shots: [{ id: proof, source: black, length: 2 }]
`

test('asset inventory groups shared footage and blocks unfinished delivery', async () => {
  const p = parseProject(`title: Test
segments:
  - id: hook
    shots:
      - { id: a, file: assets/same.mp4, length: 2 }
      - { id: b, file: assets/same.mp4, length: 2 }
      - { id: c, length: 1 }
      - { id: d, scene: arena, length: 1 }
`)
  const refs = await assetInventory(p)
  assert.equal(refs.length, 1)
  assert.deepEqual(refs[0].usedBy, ['hook/a', 'hook/b'])
  assert.match(releaseIssues(p, refs).join('\n'), /placeholder shot c/)
  assert.match(releaseIssues(p, refs).join('\n'), /Studio scene d/)
  assert.doesNotMatch(releaseIssues(p, refs, { allowScenes: true }).join('\n'), /Studio scene d/)
})

test('GarageBand MCP prepares a guide, refuses bad audio, and applies a verified bounce only on request', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'trailer-gb-test-'))
  const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(STUDIO_ROOT, 'bin/garageband-mcp.js'), '--project', dir] })
  const client = new Client({ name: 'roundtrip-test', version: '1' })
  t.after(async () => { await client.close(); await rm(dir, { recursive: true, force: true }) })
  await mkdir(path.join(dir, 'assets'))
  await writeFile(path.join(dir, 'trailer.yaml'), yaml)
  await client.connect(transport)
  assert.deepEqual((await client.listTools()).tools.map(x => x.name), [
    'garageband_library_inventory', 'garageband_library_search', 'garageband_find_sfx',
    'garageband_status', 'garageband_preview_stem_set', 'garageband_audition',
    'garageband_prepare', 'garageband_import', 'garageband_import_stems', 'garageband_place_foley',
    'garageband_list_clips', 'garageband_preview_clip_edit', 'garageband_apply_clip_edit'
  ])
  const call = (name, args) => client.callTool({ name, arguments: args })
  const inventory = await call('garageband_library_inventory', {})
  assert.equal(inventory.isError, undefined, inventory.content[0].text)
  const library = JSON.parse(inventory.content[0].text)
  assert.equal(library.rawSamplesExported, false)
  assert.equal(library.totalEntries, library.counts.total)
  const page = JSON.parse((await call('garageband_library_search', {limit:1,offset:library.totalEntries})).content[0].text)
  assert.deepEqual(page.entries, [])
  assert.equal(page.total, library.totalEntries)
  assert.equal((await call('garageband_library_inventory', {root:'/'})).isError,true)
  assert.equal((await call('garageband_library_search', {limit:1000})).isError,true)
  const offline = JSON.parse((await call('garageband_find_sfx', {query:'footsteps'})).content[0].text)
  assert.deepEqual(offline.results, [])
  assert.equal(offline.provider,'project')
  const kit = await call('garageband_prepare', { replaceMusic: true })
  assert.equal(kit.isError, undefined, kit.content[0].text)
  assert.match(await readFile(JSON.parse(kit.content[0].text).cues, 'utf8'), /2 s/)
  const bounced = path.join(dir, 'assets', 'bounce.wav')
  await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '1', bounced], { quiet: true })
  const args = { file: 'assets/bounce.wav' }
  assert.equal((await call('garageband_import', { ...args, apply: true })).isError, true)
  const cue = JSON.parse((await call('garageband_place_foley', { ...args, at: 0.46 })).content[0].text)
  assert.equal(cue.applied, false)
  assert.equal(cue.offset, 0.46)
  assert.equal((await call('garageband_place_foley', { ...args, at: 1.32 })).isError, true)
  await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '2', bounced], { quiet: true })
  await symlink(bounced, path.join(dir, 'assets', 'link.wav'))
  assert.equal((await call('garageband_import', { file: 'assets/link.wav', apply: true })).isError, true)
  assert.equal(JSON.parse((await call('garageband_import', args)).content[0].text).applied, false)
  assert.equal(await readFile(path.join(dir, 'trailer.yaml'), 'utf8'), yaml)
  const result = JSON.parse((await call('garageband_import', { ...args, apply: true })).content[0].text)
  assert.equal(result.applied, true)
  assert.equal(await readFile(result.backup, 'utf8'), yaml)
  assert.equal((await loadProject(dir)).music.file, 'assets/bounce.wav')
  const stem = JSON.parse((await call('garageband_import', { ...args, role: 'stem', apply: true })).content[0].text)
  assert.equal(stem.applied, true)
  assert.equal((await loadProject(dir)).stems[0].file, 'assets/bounce.wav')
})

test('MP4 inspection checks real encoded media and an exact upload limit', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'trailer-delivery-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'real.mp4')
  await run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=size=320x240:rate=30', '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file], { quiet: true })
  assert.deepEqual((await verifyVideo(file, { expected: { width: 320, height: 240, fps: 30, duration: 1 } })).errors, [])
  assert.match((await verifyVideo(file, { maxMB: 0.0001 })).errors.join(), /not under/)
})
