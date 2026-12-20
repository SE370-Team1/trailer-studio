import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { projectFile } from './garageband-import.js'

export const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
const RECEIPT = 'audio/cc0/sfx-receipts.json'
const LOCAL_PACK = fileURLToPath(new URL('../refs/audio/sussy-foley-cc0',import.meta.url))
const COMMONS = 'https://commons.wikimedia.org/w/api.php'
const safeLocal = /^audio\/cc0\/[\w.-]+\/[\w.-]+\.(wav|mp3|ogg|flac)$/i
const clean = s => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|amp|quot);/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320)
function safeUrl(value, hosts) {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && hosts.includes(u.hostname) ? u : null
  } catch { return null }
}
function license(value) {
  try {
    const u = new URL(value)
    return ['http:','https:'].includes(u.protocol) && !u.username && !u.password && !u.port && !u.search && !u.hash &&
      u.hostname === 'creativecommons.org' && /^\/publicdomain\/zero\/1\.0\/(?:deed\.[A-Za-z-]+)?$/.test(u.pathname)
  } catch { return false }
}
export function validateDiscovery(args) {
  if (!args || Object.keys(args).some(k => !['query','provider','limit'].includes(k))) throw new Error('use query, provider and limit only')
  const {query,provider = 'project',limit = 10} = args
  if (typeof query !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} -]{0,79}$/u.test(query) || !query.trim()) throw new Error('use a short plain-word search term, not a URL or search expression')
  if (!['project','pack','commons'].includes(provider) || !Number.isInteger(limit) || limit < 1 || limit > 25) throw new Error('provider must be project, pack or commons; limit must be 1–25')
  return {query:query.trim(),provider,limit}
}
export function commonsCandidates(body, limit) {
  return [...(body.query?.pages ?? [])].sort((a,b) => (a.index ?? 0)-(b.index ?? 0)).flatMap(p => {
    const i = p.imageinfo?.[0], m = i?.extmetadata, source = safeUrl(i?.descriptionurl,['commons.wikimedia.org']), media = safeUrl(i?.url,['upload.wikimedia.org'])
    if (p.ns !== 6 || i?.mediatype !== 'AUDIO' || !source?.pathname.startsWith('/wiki/File:') || !media?.pathname.startsWith('/wikipedia/commons/') ||
      !['audio/wav','audio/x-wav','audio/wave','audio/ogg','application/ogg','audio/mpeg','audio/flac','audio/x-flac','audio/webm','audio/mp4'].includes(i.mime) ||
      !license(m?.LicenseUrl?.value) || !/^CC0(?: 1\.0)?$/i.test(m?.LicenseShortName?.value ?? '') || m?.Restrictions?.value ||
      !Number.isFinite(i.duration) || i.duration <= 0 || i.duration > 600) return []
    const title = clean(p.title.replace(/^File:/,''))
    const description = clean(m.ImageDescription?.value)
    if (/^(?:LL-|[A-Za-z]{2,3}-)/i.test(title) || /pronunciation|spoken word|musical composition|synthesized|synthesised/i.test(description)) return []
    media.search = ''
    return [{title,creator:clean(m.Artist?.value) || null,description,sourcePage:source.href,mediaUrl:media.href,licenseUrl:CC0,
      licenseEvidence:m.LicenseUrl.value,durationSeconds:i.duration,format:i.mime,mediaBytes:i.size,provider:'Wikimedia Commons',recordingStatus:'candidate; audition to confirm a physical recording',rightsEvidence:'item-level Commons metadata'}]
  }).slice(0,limit)
}
async function limitedJson(response) {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('missing Commons response')
  const parts=[]; let n=0
  try { while (true) {const {done,value}=await reader.read(); if(done)break; n+=value.length; if(n>2_000_000){await reader.cancel();throw new Error('Commons metadata response too large')} parts.push(value)} } finally {reader.releaseLock()}
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
async function projectCandidates(root, {query,limit}) {
  let file
  try { file = await projectFile(root,RECEIPT) } catch(e) { if(e.code==='ENOENT')return []; throw e }
  if ((await stat(file)).size > 2_000_000) throw new Error('project SFX receipt too large')
  const d=JSON.parse(await readFile(file,'utf8'))
  if(d.version!==1 || !Array.isArray(d.recordings) || d.recordings.length>1000) throw new Error('invalid SFX receipt')
  const tokens = query.toLowerCase().split(/\s+/)
  const results=[]
  for(const r of d.recordings){
    if(!r || !safeLocal.test(r.file) || !license(r.licenseUrl) || !safeUrl(r.sourcePage,['commons.wikimedia.org','freesound.org','bigsoundbank.com']) ||
       !safeUrl(r.mediaUrl,['upload.wikimedia.org','cdn.freesound.org','bigsoundbank.com']) || !Number.isFinite(r.durationSeconds) || r.durationSeconds <= 0 ||
       !tokens.every(t => [r.title,r.tags,r.file].join(' ').toLowerCase().includes(t))) continue
    const f=await projectFile(root,r.file).catch(()=>null)
    if(!f || (await stat(f)).size!==r.mediaBytes) continue
    results.push({...r,provider:'project',rightsEvidence:'previously curated source receipt; not a fresh web verification'})
    if(results.length>=limit)break
  }
  return results
}
async function packCandidates(root,{query,limit}) {
  let file
  try {file=await projectFile(root,'manifest.json')} catch(e) {if(e.code==='ENOENT')return [];throw e}
  if ((await stat(file)).size>2_000_000)throw new Error('local SFX pack manifest too large')
  const d=JSON.parse(await readFile(file,'utf8'))
  if(d.schemaVersion!==1 || !Array.isArray(d.recordings) || d.recordings.length>200)throw new Error('invalid SFX pack manifest')
  const tokens=query.toLowerCase().split(/\s+/)
  const results=[]
  for(const row of d.recordings){
    const w=row?.wav, o=row?.original
    if(!row || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(row.id) || w?.file!=='wav/'+row.id+'.wav' ||
       !['.wav','.ogg','.flac'].some(ext=>o?.file==='originals/'+row.id+ext) || !/^[a-f0-9]{64}$/.test(w.sha256) ||
       !/^[a-f0-9]{64}$/.test(o.sha256) || w.codec!=='pcm_s24le' || w.sampleRate!==48000 || ![1,2].includes(w.channels) ||
       !license(row.licenseUrl) || !safeUrl(row.sourcePage,['commons.wikimedia.org','bigsoundbank.com']) ||
       !safeUrl(row.originalUrl,['upload.wikimedia.org','bigsoundbank.com']) || !Number.isFinite(w.durationSeconds) || w.durationSeconds<=0 ||
       !tokens.every(t=>[row.id,row.title,row.category,row.suggestedUse,row.sourceDescription].join(' ').toLowerCase().includes(t)))continue
    const f=await projectFile(root,w.file).catch(()=>null), original=await projectFile(root,o.file).catch(()=>null)
    if(!f || !original || (await stat(f)).size!==w.bytes || (await stat(original)).size!==o.bytes) continue
    results.push({title:row.title,creator:row.author,description:row.suggestedUse,category:row.category,sourcePage:row.sourcePage,
      mediaUrl:row.originalUrl,licenseUrl:CC0,licenseEvidence:row.verifiedBy,rightsEvidence:'curated per-file CC0 receipt',
      provider:'pack',durationSeconds:w.durationSeconds,format:w.codec,sampleRate:w.sampleRate,channels:w.channels,
      originalFile:original,originalSha256:o.sha256,readyWav:f,readyWavSha256:w.sha256})
    if(results.length>=limit)break
  }
  return results
}
export function garagebandDiscovery(root,{fetchImpl=globalThis.fetch,now=Date.now,packRoot=LOCAL_PACK}={}){
  let last=-Infinity
  return async args=>{
    const q=validateDiscovery(args)
    if(q.provider==='project')return {provider:'project',receipt:RECEIPT,results:await projectCandidates(root,q),wroteFiles:false}
    if(q.provider==='pack')return {provider:'pack',results:await packCandidates(packRoot,q),wroteFiles:false}
    if(now()-last<1100)throw new Error('wait at least 1.1 seconds between live Commons searches')
    last=now()
    const u=new URL(COMMONS)
    u.search=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'search',gsrnamespace:'6',gsrlimit:'45',maxlag:'5',
      gsrsearch:'filetype:audio incategory:"CC-Zero" intitle:'+q.query.split(/\s+/)[0]+' '+q.query,
      prop:'imageinfo',iiprop:'url|size|mime|mediatype|extmetadata',iiextmetadatafilter:'Artist|ImageDescription|LicenseShortName|LicenseUrl|Restrictions',iiextmetadatalanguage:'en'}).toString()
    const res=await fetchImpl(u,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{'User-Agent':'TrailerStudioSFX/0.4 (https://github.com/Sussy-Studio; local audio discovery)',accept:'application/json'}})
    if(!res.ok)throw new Error('Commons search unavailable: HTTP '+res.status)
    const body=await limitedJson(res)
    if(body.error) throw new Error('Commons API error: '+clean(body.error.code))
    return {provider:'commons',checkedAt:new Date(now()).toISOString(),results:commonsCandidates(body,q.limit),wroteFiles:false}
  }
}
