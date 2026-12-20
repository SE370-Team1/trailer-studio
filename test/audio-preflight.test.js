import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm, symlink } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { audioPreflight } from '../src/audio-preflight.js'

// Small PCM fixtures: byte-exact peaks and silence, no DAW or audio hardware.
function wav(n, levelAt) {
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF'); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28)
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(levelAt(i), 44 + i * 2)
  return b
}
async function fixture(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'trailer-qa-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return {dir, duration: 1, stems: [], segments: []}
}

test('audio QA is opt-in; optional silence is allowed and required lanes must be active', async () => {
  const p = { dir: '/absent', music: { generated: true }, stems: [{ name:'Bass', file:'no.wav',volume:0 }] }
  assert.deepEqual(await audioPreflight(p), { enabled:false, sources:[], errors:[], warnings:[] })
  const r = await audioPreflight(p, {enabled:true, requiredStems:['Bass']})
  assert.equal(r.errors.length, 2); assert.match(r.errors.join(';'), /generated/); assert.match(r.errors.join(';'), /missing or muted/)
  assert.deepEqual((await audioPreflight({dir:'/absent'}, {enabled:true})).errors, [])
})

test('decoded stem evidence, near-clipping warning, cue length exempt, and short music warning', async t => {
  const p = await fixture(t)
  await writeFile(path.join(p.dir,'part.wav'), wav(1600, i => i % 2 ? 32767 : -32767))
  p.stems = [{name:'Bass', file:'part.wav'}]
  p.segments = [{id:'hit', sfx:[{file:'part.wav', at:0.3}]}]
  const r = await audioPreflight(p,{enabled:true,requiredStems:['bass']})
  assert.deepEqual(r.errors, []); assert.equal(r.sources.length, 2); assert.equal(r.sources[0].duration, 0.2)
  assert.equal(r.warnings.filter(x=>x.includes('vs')).length, 1)
  assert.equal(r.warnings.filter(x=>x.includes('clipping')).length, 2)
})
test('reject muted signal, truncated/corrupt or off-project inputs and built-in FX', async t => {
  const p = await fixture(t)
  await writeFile(path.join(p.dir,'silent.wav'), wav(4000, () => 0))
  await writeFile(path.join(p.dir,'bad.wav'), 'not wave')
  await writeFile(path.join(p.dir,'truncated.wav'), wav(8000, () => 1000).subarray(0, 1000))
  await symlink(os.tmpdir(), path.join(p.dir,'outside.wav'))
  const sources = ['silent.wav','bad.wav','truncated.wav','missing.wav','outside.wav']
  p.segments = [{id:'a',sfx:[...sources.map(file=>({file})),{kit:'synth'}]}]
  const r = await audioPreflight(p,{enabled:true})
  assert.equal(r.errors.length,6)
  assert.match(r.errors.join(';'), /digitally silent/); assert.match(r.errors.join(';'), /regular file/); assert.match(r.errors.join(';'), /kit effect/)
})
test('non-silent content outside the selected range cannot satisfy the audio gate', async t => {
  const p = await fixture(t)
  await writeFile(path.join(p.dir,'stem.wav'), wav(16000, i => i < 8000 ? 500 : 0))
  p.stems=[{file:'stem.wav',offset:1}]
  const r=await audioPreflight(p,{enabled:true})
  assert.match(r.errors.join(';'),/selected timeline range is digitally silent/)
})
