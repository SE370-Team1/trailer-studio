// Index installed files by name/location only. Never read, extract, or duplicate their contents.
// The MCP accepts no filesystem path; tests exercise a caller-owned temporary fixture.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const media = new Set(['.aif', '.aiff', '.aifc', '.caf', '.wav', '.wave', '.mp3', '.m4a', '.aac', '.flac', '.ogg']);
const knownPackages = new Set(['.patch', '.exs', '.aupreset', '.pst', '.acp', '.cst']);
const ignorePackages = new Set(['.band', '.logicx', '.logic', '.app', '.component', '.bundle']);
const normalize = x => String(x ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const bump = (counter, k) => {counter[k] = (counter[k] ?? 0) + 1;};
const sorted = obj => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => cmp(a,b)));
const dictionary = () => Object.create(null);
const instrumentGroups = {instrument:'instrument_patch',audio:'audio_patch',aux:'aux_patch',output:'output_patch',master:'output_patch'};
const sfxHints = [
  ['effect collection', /\b(sound effects?|transition effects?|foley|sfx)\b/i],
  ['named physical event or ambience', /\b(footsteps?|footfalls?|rustl(?:e|es|ing)|swish(?:es)?|whoosh(?:es)?|swoosh(?:es)?|metal clash(?:es)?|gusts?|wind in trees|wind blowing|howling wind|wind gusts?|ambien(?:t noise|ce)|birdsongs?|door creaks?|thunderclaps?|rainfall|sword clash(?:es)?|sword swings?)\b/i],
];
const spec = (id, label, root, mode) => ({id,label,root,mode});
export function installedGaragebandRoots(home = os.homedir()) {
  const app='/Applications/GarageBand.app/Contents/Resources';
  const gb='/Library/Application Support/GarageBand';
  const logic='/Library/Application Support/Logic';
  const user=path.join(home,'Music','Audio Music Apps');
  const roots = [
    ['garageband_patches','GarageBand factory patches',app+'/Patches','patches'],
    ['garageband_defaults','GarageBand defaults',app+'/Default Patches','defaults'],
    ['garageband_lesson_settings','GarageBand lesson channel settings',app+'/LTP Track Settings','channels'],
    ['garageband_drummer','GarageBand Drummer',app+'/GI/Drummer.glibb','drummer'],
    ['garageband_impulses','GarageBand reverb responses',app+'/Impulse Responses','impulses'],
    ['garageband_instruments','GarageBand instrument library',gb+'/Instrument Library','gb'],
    ['logic_patches','Shared Logic patches',logic+'/Patches','patches'],
    ['logic_sampler','Shared Logic sampler definitions',logic+'/Sampler Instruments','sampler'],
    ['logic_plugins','Shared Logic plug-in presets',logic+'/Plug-In Settings','plugins'],
    ['logic_channels','Shared Logic channel settings',logic+'/Channel Strip Settings','channels'],
    ['logic_sampler_files','Shared Logic sampler source files',logic+'/EXS Factory Samples','samples'],
    ['logic_alchemy_files','Shared Logic Alchemy source files',logic+'/Alchemy Samples','samples'],
    ['logic_ultrabeat_files','Shared Logic Ultrabeat source files',logic+'/Ultrabeat Samples','samples'],
    ['apple_loops','System Apple Loops','/Library/Audio/Apple Loops','loops'],
    ['au_factory','Apple Audio Unit presets','/Library/Audio/Presets/Apple','plugins'],
    ['user_patches','User instrument and audio patches',user+'/Patches','patches'],
    ['user_plugins','User plug-in presets',user+'/Plug-In Settings','plugins'],
    ['user_channels','User channel strip settings',user+'/Channel Strip Settings','channels'],
    ['user_sampler','User sampler definitions',user+'/Sampler Instruments','sampler'],
    ['user_legacy_gb','User GarageBand instrument library',path.join(home,'Library/Application Support/GarageBand/Instrument Library'),'gb'],
    ['user_legacy_logic','User Logic support',path.join(home,'Library/Application Support/Logic/Sampler Instruments'),'sampler'],
    ['user_loops','User Apple Loops',path.join(home,'Library/Audio/Apple Loops'),'loops'],
    ['user_au','User Apple AU presets',path.join(home,'Library/Audio/Presets/Apple'),'plugins'],
  ];
  return roots.map(args=>spec(...args));
}

function describe(mode, rel, directory) {
  const p=rel.split('/'), base=p.at(-1), ext=path.extname(base).toLowerCase(), name=ext ? base.slice(0,-ext.length) : base;
  if (directory && !knownPackages.has(ext)) return null;
  let kind, pack, category=p.length > 1 ? p[0] : 'Uncategorized';
  if (ext==='.patch') {
    kind=mode==='defaults'?'default_patch':Object.hasOwn(instrumentGroups,p[0].toLowerCase())?instrumentGroups[p[0].toLowerCase()]:'other_patch';
    if (mode!=='defaults') category=p.length>2?p[1]:p[0];
  } else if (ext==='.exs') {kind='sampler_instrument'; if (mode==='gb') category='Sampler Instruments';}
  else if (ext==='.acp') kind='alchemy_preset';
  else if (ext==='.pst' || ext==='.aupreset') kind='plugin_preset';
  else if (ext==='.cst') kind='channel_setting';
  else if (mode==='drummer' && ext==='.dpst') kind='drummer_pattern';
  else if (mode==='impulses' && ext==='.sdir') kind='impulse_response';
  else if (mode==='loops' && media.has(ext)) {
    kind='apple_loop';
    pack=p[0]==='Apple' && p.length>=3?p[1]:p.length>=2?p[0]:'Unsorted'; category=pack;
  }
  else if ((mode==='samples' || mode==='gb') && (media.has(ext) || ext==='.aaz' || ext==='.sd2')) {
    kind='sample_asset'; if (mode==='gb' && p[1]==='Sampler Files') category=p.length>3?p[2]:'Sampler Files';
  }
  // Legacy extensionless files may be sampler data but names alone cannot establish media type.
  else if ((mode==='gb' && p[1]==='Sampler Files' || mode==='samples') && ext==='') kind='untyped_sample_folder_file';
  else return null;
  const searchable=rel.replace(/[_-]/g,' ');
  const sfxReason=sfxHints.find(([,rx])=>rx.test(searchable))?.[0];
  return {name,kind,category,...(pack?{pack}:{}),...(sfxReason?{sfxCandidate:true,sfxReason}:{}),relativePath:rel};
}

export async function scanGaragebandInventory() {
  return scanInventoryRoots(installedGaragebandRoots());
}

// Not an MCP input; used for isolated tests, including incomplete scans and aliases.
export async function scanInventoryRoots(specs, {maxNodes=350000,maxDepth=32}={}) {
  const roots=[], entries=[], warnings=[], canonical=new Set();
  let complete=true, visited=0, skippedLinks=0;
  for (const def of specs) {
    const record={id:def.id,label:def.label,mode:def.mode,root:def.root,status:'unscanned',entries:0,skippedLinks:0};
    roots.push(record);
    const root=path.resolve(def.root);
    try {
      const stat=await fs.lstat(root);
      if (stat.isSymbolicLink() || await fs.realpath(root)!==root) {record.status='skipped_link';record.skippedLinks++;skippedLinks++;complete=false;continue;}
      if (!stat.isDirectory()) {record.status='not_directory';complete=false;continue;}
      if (canonical.has(root)) {record.status='duplicate';continue;}
      canonical.add(root);
    } catch (e) {
      record.status=e.code==='ENOENT'?'not_installed':'unreadable';
      if(record.status==='unreadable') {warnings.push({library:def.id,code:e.code||'READ_ERROR'});complete=false;}continue;
    }
    if(visited>=maxNodes) {record.status='limit';complete=false;continue;}
    record.status='indexed';
    const walk=async(rel,level)=>{
      const absolute=path.join(root,rel);
      let dir;
      try {
        if(await fs.realpath(absolute)!==absolute) {record.skippedLinks++;skippedLinks++;complete=false;return;}
        dir=await fs.readdir(absolute,{withFileTypes:true});
      } catch(e) {record.status='partial';complete=false;warnings.push({library:def.id,relativePath:rel,code:e.code||'READ_ERROR'});return;}
      for(const d of dir.sort((a,b)=>cmp(a.name,b.name))) {
        if (d.name.startsWith('.')) continue;
        if (++visited>maxNodes) {record.status='limit';complete=false;return;}
        if (d.isSymbolicLink()) {record.skippedLinks++;skippedLinks++;complete=false;continue;}
        if (!d.isDirectory() && !d.isFile()) continue;
        const file=rel?rel+'/'+d.name:d.name, ext=path.extname(d.name).toLowerCase();
        const row=describe(def.mode,file,d.isDirectory());
        if(row){entries.push({library:def.id,...row});record.entries++;continue;}
        if(d.isDirectory() && !ignorePackages.has(ext) && !knownPackages.has(ext)) {
          if(level>=maxDepth){record.status='partial';complete=false;warnings.push({library:def.id,relativePath:file,code:'DEPTH_LIMIT'});continue;}
          await walk(file,level+1);
          if(visited>maxNodes)return;
        }
      }
    };
    await walk('',0);
  }
  entries.sort((a,b)=>cmp(a.library,b.library)||cmp(a.relativePath,b.relativePath));
  const byKind=dictionary(),byLibrary=dictionary(),instrumentCategories=dictionary(),loopPacks=dictionary(); let sfxCandidates=0;
  for (const row of entries) {
    bump(byKind,row.kind);bump(byLibrary,row.library);
    if(row.kind==='instrument_patch')bump(instrumentCategories,row.category);
    if(row.kind==='apple_loop')bump(loopPacks,row.pack);
    if(row.sfxCandidate)sfxCandidates++;
  }
  return {schemaVersion:1,scannedAt:new Date().toISOString(),complete,roots,counts:{total:entries.length,byKind:sorted(byKind),byLibrary:sorted(byLibrary),instrumentCategories:sorted(instrumentCategories),loopPacks:sorted(loopPacks),sfxCandidates,skippedLinks},warnings,entries};
}

export function queryGaragebandInventory(inventory,{query='',kind='',offset=0,limit=50}={}) {
  if(typeof query!=='string'||typeof kind!=='string'||query.length>512||kind.length>64||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new TypeError('Invalid query, kind, offset, or limit (1–100).');
  const terms=normalize(query).trim().split(/\s+/).filter(Boolean), target=normalize(kind);
  const hits=inventory.entries.filter(e=>{
    if (target && target!=='all' && (target==='sfx_candidate'?!e.sfxCandidate:e.kind!==target))return false;
    if (!terms.length)return true;
    const label=normalize([e.kind,e.name,e.category,e.pack,e.library,e.relativePath,e.sfxReason].filter(Boolean).join(' '));
    return terms.every(t=>label.includes(t));
  });
  return {total:hits.length,offset,limit,entries:hits.slice(offset,offset+limit)};
}

// Optional local snapshot for the owner: no writes are performed by scanning or searching.
export async function writeInstalledSnapshot() {
  const {fileURLToPath}=await import('node:url');
  const {randomUUID}=await import('node:crypto');
  const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const folder=path.join(repo,'refs','audio','garageband-library');
  let parent=repo;
  if(await fs.realpath(repo)!==repo)throw new Error('Refusing to write through a linked project root.');
  for (const part of ['refs','audio','garageband-library']) {
    parent=path.join(parent,part);
    await fs.mkdir(parent,{recursive:true});
    if(await fs.realpath(parent)!==parent)throw new Error('Refusing to write through a symbolic link.');
  }
  const inv=await scanGaragebandInventory();
  const {entries,...summary}=inv;
  const csv=x=>{
    let s=String(x??'');if (/^[=+@-]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  const columns=['kind','name','category','library','relativePath'];
  const table=[columns.join(','),...entries.filter(e=>e.kind==='instrument_patch'||e.kind==='sampler_instrument').map(e=>columns.map(k=>csv(e[k])).join(','))];
  const write=async(name,data)=>{
    const tmp=path.join(folder,'.'+randomUUID()+'.tmp');
    try{await fs.writeFile(tmp,data,{flag:'wx',mode:0o600});await fs.rename(tmp,path.join(folder,name));}
    finally{await fs.unlink(tmp).catch(()=>{});}
  };
  // Write the receipt last. catalog.json and summary.json share the same scan timestamp.
  await write('catalog.json',JSON.stringify(inv)+'\n');await write('instruments.csv',table.join('\r\n')+'\r\n');
  await write('summary.json',JSON.stringify({...summary,scope:'Installed metadata in roots listed below. A patch is a selectable sound definition, not a separate acoustic instrument. Shared sampler definitions can back multiple patches. Loops and raw samples are separate, not additional instruments. Names/locations nominate possible effects; no preview was played or rated. Database placeholders, downloads, external aliases and .band projects are not indexed. This is not proof every dependent sample can be played.'},null,2)+'\n');
  return {folder,scannedAt:inv.scannedAt,complete:inv.complete,counts:inv.counts};
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length!==3 || process.argv[2]!=='--write-local') {
    console.error('Usage: node src/garageband-inventory.js --write-local');process.exitCode=2;
  } else {
    const result=await writeInstalledSnapshot();
    console.log(JSON.stringify({folder:result.folder,complete:result.complete,total:result.counts.total,byKind:result.counts.byKind,sfxCandidates:result.counts.sfxCandidates}));
  }
}
