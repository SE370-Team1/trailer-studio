import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir, mkdtemp, copyFile, rm, readdir, symlink, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { STUDIO_ROOT } from '../src/exec.js'

const yaml = '# user notes\ntitle: Test\nlength: "3:00"\nsegments: [{id: cue, shots: [{id: empty, source: black, length: 180}]}]\n'
const instruments = ['Piano','Flute','Cajon']
const realNames = ['01-piano.wav','02-flute.wav','03-cajon-aligned.wav']
function pcm(n=48000, level=8192, begin=4800, end=9600) {
  const b = Buffer.alloc(44+n*4)
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8); b.writeUInt32LE(16,16)
  b.writeUInt16LE(1,20); b.writeUInt16LE(2,22); b.writeUInt32LE(48000,24); b.writeUInt32LE(192000,28)
  b.writeUInt16LE(4,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(n*4,40)
  for (let i=begin;i<Math.min(end,n);i++) { b.writeInt16LE(level,44+i*4); b.writeInt16LE(level,46+i*4) }
  return b
}
function floats(b) {
  for (let i=12;i+8<=b.length;) {
    const len=b.readUInt32LE(i+4)
    if (b.toString('ascii',i,i+4)==='data') {
      assert.equal(len%8,0); assert.equal(b.length>=i+8+len,true)
      const d=b.subarray(i+8,i+8+len)
      return {frames:len/8,at(frame){return d.readFloatLE(frame*8)}, peak(){let p=0; for(let j=0;j<d.length;j+=4)p=Math.max(p,Math.abs(d.readFloatLE(j))); return p}}
    }
    i+=8+len+(len%2)
  }
  throw new Error('missing data chunk')
}
async function session(t, real=false) {
  const root=await mkdtemp(path.join(os.tmpdir(),'gb-audition-')), spec=path.join(root,'trailer.yaml')
  const client=new Client({name:'audition-test',version:'1'})
  t.after(async()=>{try{await client.close()} finally{await rm(root,{force:true,recursive:true})}})
  await mkdir(path.join(root,'audio')); await writeFile(spec,yaml)
  const stems=realNames.map((name,i)=>({name:instruments[i],file:'audio/'+name}))
  for (const [i,s] of stems.entries()) {
    if(real) await copyFile(path.join(process.env.GB_CUE_STEMS,realNames[i]),path.join(root,s.file))
    else await writeFile(path.join(root,s.file),pcm(48000,8192*(i+1)))
  }
  await client.connect(new StdioClientTransport({command:process.execPath,args:[path.join(STUDIO_ROOT,'bin/garageband-mcp.js'),'--project',root]}))
  const call=async(name,args={})=>{
    const r=await client.callTool({name:'garageband_'+name,arguments:args})
    if(r.isError) throw new Error(r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  const {revision}=await call('list_clips')
  const readWav=async file=>floats(await readFile(path.join(root,file)))
  return {root,spec,client,call,revision,stems,readWav}
}
test('MCP: hear the staged/solo mix, verify trim, timing, gain, mute and non-destructive removal',async t=>{
  const {root,spec,client,call,revision,stems,readWav}=await session(t)
  const listed=(await client.listTools()).tools.map(t=>t.name)
  for(const name of ['status','preview_stem_set','audition','preview_clip_edit','apply_clip_edit']) assert.ok(listed.includes('garageband_'+name))
  const status=await call('status'); assert.deepEqual(status.helpers,{ffmpeg:true,ffprobe:true}); assert.equal(status.nativeRegionControl,false)
  stems[0].gainDb=-6.0206; stems[2].muted=true
  const stage=await call('preview_stem_set',{revision,stems,at:.25,from:.05,duration:.80})
  assert.deepEqual(stage.alignment,{sampleRate:48000,sampleFrames:48000,sourceDuration:1})
  assert.equal(await readFile(spec,'utf8'),yaml)
  const args={revision,previewId:stage.previewId,start:.15,duration:.50}
  const mixed=await call('audition',args), once=await readWav(mixed.file)
  assert.match(mixed.file,/^\.trailer\/garageband-auditions\/take-[^/]+\/audition\.wav$/)
  assert.deepEqual(mixed.lanes.map(l=>l.name),['Piano','Flute'])
  assert.equal(once.frames,24000)
  const onset=7200, release=12000 // start=.15; clips at=.25; first pulse begins .05 s into trimmed source
  assert.equal(once.at(onset-1),0); assert.ok(Math.abs(once.at(onset)-.625)<.0001)
  assert.ok(Math.abs(once.at(release-1)-.625)<.0001); assert.equal(once.at(release),0)
  const solo=await call('audition',{...args,ids:['stem:0']})
  assert.notEqual(solo.file,mixed.file); assert.ok(Math.abs((await readWav(solo.file)).at(onset)-.125)<.0001)
  const muted=await call('audition',{...args,ids:['stem:2']})
  assert.equal((await readWav(muted.file)).peak(),0); assert.deepEqual(muted.lanes,[])
  assert.equal(await readFile(spec,'utf8'),yaml)
  for (const bad of [{ids:['music']},{ids:['stem:0','stem:0']},{duration:61},{start:180},{previewId:'unknown'}]) {
    await assert.rejects(call('audition',{...args,...bad}))
  }
  const applied=await call('apply_clip_edit',{revision,previewId:stage.previewId})
  assert.equal(await readFile(path.join(root,applied.backup),'utf8'),yaml)
  const live=await call('audition',{revision:applied.revision,start:.15,duration:.50})
  assert.ok((await readWav(live.file)).at(onset)===once.at(onset))
  const del=await call('preview_clip_edit',{revision:applied.revision,id:'stem:1',remove:true})
  assert.equal(del.changes[0].before.name,'Flute'); assert.equal(del.changes[0].after,null)
  assert.deepEqual((await call('list_clips')).clips.map(x=>x.name),instruments)
  await call('apply_clip_edit',{revision:applied.revision,previewId:del.previewId})
  assert.deepEqual((await call('list_clips')).clips.map(x=>x.name),['Piano','Cajon'])
  assert.equal((await stat(path.join(root,stems[1].file))).size,44+4*48000)
  await assert.rejects(call('audition',args),/stale/)
})
test('MCP: reject unaligned WAVs, changed media, stale spec and unsafe output locations',async t=>{
  const {root,spec,call,revision,stems}=await session(t)
  const b=path.join(root,stems[1].file)
  await writeFile(b,pcm(47999))
  await assert.rejects(call('preview_stem_set',{revision,stems}),/sample rate and frame count/)
  await writeFile(b,pcm())
  await assert.rejects(call('preview_stem_set',{revision,stems,at:179.75}),/specify duration/)
  const stage=await call('preview_stem_set',{revision,stems,at:179.75,duration:.25})
  const args={revision,previewId:stage.previewId,start:179.75,duration:.25}
  await mkdir(path.join(root,'elsewhere'))
  await symlink(path.join(root,'elsewhere'),path.join(root,'.trailer'))
  await assert.rejects(call('audition',args),/real project output/)
  assert.deepEqual(await readdir(path.join(root,'elsewhere')),[])
  await writeFile(b,pcm(48000,1024))
  await assert.rejects(call('audition',args),/WAV changed/)
  await writeFile(spec,yaml+'# newer\n'); await assert.rejects(call('audition',args),/stale/)
})
test('MCP: audition the real short three-part GarageBand cue inside a three-minute scratch cut',{skip:!process.env.GB_CUE_STEMS},async t=>{
  const {root,call,revision,stems,readWav}=await session(t,true)
  const gains=[-1.6,-3.6,-11.4]; stems.forEach((s,i)=>s.gainDb=gains[i])
  const stage=await call('preview_stem_set',{revision,stems,at:0})
  assert.deepEqual([stage.alignment.sampleRate,stage.alignment.sampleFrames],[44100,2097020])
  const take=await call('audition',{revision,previewId:stage.previewId,start:16,duration:3})
  const sample=await readWav(take.file)
  assert.equal(sample.frames,144000); assert.ok(sample.peak()>.001); assert.deepEqual(take.lanes.map(x=>x.name),instruments)
  const applied=await call('apply_clip_edit',{revision,previewId:stage.previewId})
  assert.equal(await readFile(path.join(root,applied.backup),'utf8'),yaml)
  const lanes=(await call('list_clips')).clips
  assert.deepEqual(lanes.map(x=>[x.name,x.at,x.duration]),instruments.map(n=>[n,0,47.551474]))
  t.diagnostic('Actual MCP: 3 x '+stage.alignment.sampleFrames+' frames @ 44.1kHz; 16–19s mixed audition: '+sample.frames+' stereo frames @ 48kHz, peak '+sample.peak().toFixed(4))
})
