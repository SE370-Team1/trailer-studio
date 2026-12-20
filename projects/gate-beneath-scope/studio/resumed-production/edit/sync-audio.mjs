#!/usr/bin/env node
// Audio-only conform of a committed GarageBand MCP change. All picture, markers and overlays are kept byte-for-byte.
import {readFile,writeFile,rename,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {garagebandClips} from '../../../../../src/garageband-clips.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const file=path.join(root,'index.html');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const argv=process.argv.slice(2);
if(argv.some(x=>!['--apply','--check'].includes(x)) || (argv.includes('--check')&&argv.includes('--apply'))) throw Error('Use --check (default) or --apply');
const current=await garagebandClips(root).list(), html=await readFile(file,'utf8');
const map=JSON.parse(await readFile(path.join(root,'coverage.json'),'utf8')).sound;
if(current.clips.some(c=>c.warning || !c.editable)) throw Error('Conform refused: resolve unreadable, uneditable or generated audio in the saved plan');
const used=new Set();
const old=map.map(x=>({f:x.local, idx:x.track_index,id:x.id}));
const cues=current.clips.map((c,i)=>{
 if((c.file.startsWith('/') || c.file.split('/').includes('..')))throw Error('Only project-owned sources can be conformed');
 const match=old.find((x,n)=>x.f===c.file&&!used.has(n)); if(match)used.add(old.indexOf(match));
 const id=match?.id ?? 'new-'+i;const idx=match?.idx ?? 20+i;
 const n=(x)=>Number(x).toFixed(6);
 return '<audio id="cue-'+esc(id)+'" class="clip" src="'+esc(c.file)+'" data-start="'+n(c.at)+'" data-duration="'+n(c.duration)+'" data-media-start="'+n(c.from)+'" data-track-index="'+idx+'" data-timeline-label="'+esc(c.name)+'" data-volume="'+n(c.muted?0:c.volume)+'"></audio>';
});
const expr=/^[ \t]*<audio[^>]*\bid="cue-[^"]+"[^>]*><\/audio>\s*$/gm;
const clean=html.replace(expr,''); const needle='</div><script>const tl=';
if(clean.split(needle).length!==2) throw Error('Timeline has changed structure; keep manual edits and conform in HyperFrames instead.');
const next=clean.replace(needle,cues.join('\n')+'\n'+needle);const sha=x=>createHash('sha256').update(x).digest('hex').slice(0,12);
if(!argv.includes('--apply')){console.log(JSON.stringify({revision:current.revision,audioRegions:cues.length,pictureAndMarkersUnchanged:true,apply:false}));}
else{
 const time=new Date().toISOString().replace(/[:.]/g,'-');const backup='index.before-audio-'+time+'.html';
 await copyFile(file,path.join(root,backup));const tmp=path.join(root,'.audio-sync-'+process.pid);await writeFile(tmp,next);
 if(sha(await readFile(file,'utf8'))!==sha(html)){throw Error('HTML changed during sync. Cancelled; original untouched.');}
 await rename(tmp,file);console.log(JSON.stringify({revision:current.revision,audioRegions:cues.length,pictureAndMarkersUnchanged:true,backup}));
}
