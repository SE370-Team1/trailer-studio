import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import {mkdtemp,mkdir,writeFile,symlink,rm,readFile,realpath} from 'node:fs/promises'
import {commonsCandidates,garagebandDiscovery,validateDiscovery,CC0} from '../src/garageband-discovery.js'
const base = {title:'File:Gravel crunch.wav',ns:6,index:1,imageinfo:[{mediatype:'AUDIO',duration:3.45,mime:'audio/wav',size:200000,
  url:'https://upload.wikimedia.org/wikipedia/commons/1/11/Gravel.wav?utm_source=x',descriptionurl:'https://commons.wikimedia.org/wiki/File:Gravel.wav',
  extmetadata:{LicenseShortName:{value:'CC0'},LicenseUrl:{value:'http://creativecommons.org/publicdomain/zero/1.0/deed.en'},Artist:{value:'<span>A. Field</span>'}}}]}
const body = pages=>({query:{pages}})
test('remote results require a real per-file CC0 URL, audio and first-party HTTPS media; no redirects or user URLs',()=>{
  assert.equal(commonsCandidates(body([base]),3)[0].licenseUrl,CC0)
  assert.equal(commonsCandidates(body([base]),3)[0].mediaUrl,'https://upload.wikimedia.org/wikipedia/commons/1/11/Gravel.wav')
  for(const change of [i=>i.extmetadata.LicenseUrl={value:'https://creativecommons.org/licenses/by/4.0/'},i=>i.extmetadata.LicenseShortName={value:'Public domain'},
    i=>i.extmetadata.Restrictions={value:'personality'},i=>i.url='https://upload.wikimedia.org.bad.example/a.wav',i=>i.url='http://upload.wikimedia.org/wikipedia/commons/audio.wav',
    i=>i.descriptionurl='https://elsewhere.example/file',i=>i.mediatype='VIDEO',i=>delete i.duration,i=>i.duration=0]){
    const p=structuredClone(base);change(p.imageinfo[0]);assert.deepEqual(commonsCandidates(body([p]),5),[])
  }
  for(const a of [{query:'https://example.org'},{query:'sword',provider:'all'},{query:'a',limit:0},{query:'a',limit:50},{query:'a',root:'/'}])
    assert.throws(()=>validateDiscovery(a))
})
test('explicit provider queries fixed API with one request, bounded rate and response; never fetches preview',async()=>{
  let now=100;const got=[]
  const f=garagebandDiscovery('/unused',{now:()=>now,fetchImpl:async(url,opts)=>{got.push([url,opts]);return Response.json(body([base]))}})
  const r=await f({query:'stone',provider:'commons'});assert.equal(r.results[0].creator,'A. Field');assert.equal(got[0][0].origin,'https://commons.wikimedia.org')
  assert.equal(got[0][1].redirect,'error');assert.equal(got.length,1);assert.equal(r.wroteFiles,false)
  await assert.rejects(f({query:'stone',provider:'commons'}),/wait/);now+=1250;await f({query:'cloth',provider:'commons'});assert.equal(got.length,2)
  await assert.rejects(garagebandDiscovery('x',{fetchImpl:async()=>new Response('x'.repeat(2000100))})({query:'wind',provider:'commons'}),/too large/)
})
test('offline project index only lists existing scoped files matching receipts and never goes online or edits the cut',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'gb-discovery-')),dir=path.join(root,'audio/cc0/combat');await mkdir(dir,{recursive:true})
  t.after(()=>rm(root,{recursive:true,force:true}))
  const f=garagebandDiscovery(root,{fetchImpl:()=>{throw new Error('offline only')}});assert.deepEqual((await f({query:'metal'})).results,[])
  const file='audio/cc0/combat/metal.wav';await writeFile(path.join(root,file),'1234');await writeFile(path.join(root,'trailer.yaml'),'keep')
  const row={file,title:'Metal slide',sourcePage:'https://bigsoundbank.com/sword-s0129.html',mediaUrl:'https://bigsoundbank.com/UPLOAD/bwf-en/0129.wav',licenseUrl:CC0,durationSeconds:1,mediaBytes:4}
  await symlink(path.join(root,'trailer.yaml'),path.join(dir,'outside.wav'))
  await writeFile(path.join(root,'audio/cc0/sfx-receipts.json'),JSON.stringify({version:1,recordings:[row,{...row,file:'audio/cc0/combat/outside.wav'},{...row,mediaBytes:10},{...row,sourcePage:'https://fake.example/test'}]}))
  assert.equal((await f({query:'metal'})).results.length,1)
  assert.equal(await readFile(path.join(root,'trailer.yaml'),'utf8'),'keep')
})

test('playable pack selection returns existing WAV and original without a download or timeline edit',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'gb-original-pack-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  await Promise.all(['wav','originals'].map(d=>mkdir(path.join(root,d))))
  const wav={file:'wav/stone.wav',sha256:'a'.repeat(64),codec:'pcm_s24le',durationSeconds:2,sampleRate:48000,channels:1,bytes:8}
  const original={file:'originals/stone.wav',sha256:'b'.repeat(64),bytes:8}
  await writeFile(path.join(root,wav.file),'test-wav');await writeFile(path.join(root,original.file),'test-src')
  const row={id:'stone',title:'Stone step',author:'Joseph Sardin',category:'Footsteps',sourcePage:'https://bigsoundbank.com/example.html',
    originalUrl:'https://bigsoundbank.com/UPLOAD/bwf-en/0606.wav',licenseUrl:CC0,wav,original}
  await writeFile(path.join(root,'manifest.json'),JSON.stringify({schemaVersion:1,recordings:[row,{...row,wav:{...wav,file:'../outside.wav'}}]}))
  const search=garagebandDiscovery(root,{packRoot:root,fetchImpl:()=>{throw new Error('must remain offline')}})
  const r=await search({provider:'pack',query:'stone'})
  assert.equal(r.results.length,1);assert.equal(r.results[0].readyWav,await realpath(path.join(root,wav.file)));assert.equal(r.results[0].readyWavSha256,wav.sha256)
  assert.equal(r.wroteFiles,false)
  await writeFile(path.join(root,wav.file),'different')
  assert.deepEqual((await search({provider:'pack',query:'stone'})).results,[])
})
