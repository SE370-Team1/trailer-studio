import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import {installedGaragebandRoots,scanInventoryRoots,queryGaragebandInventory} from '../src/garageband-inventory.js';

async function fixture(t){
  const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'trailer-studio-gb-inventory-')));
  t.after(()=>fs.rm(temp,{recursive:true,force:true}));
  const root=path.join(temp,'Content');
  await fs.mkdir(root);
  async function file(relative){const p=path.join(root,relative);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,'');}
  return {temp,root,file,spec:(id,mode,sub)=>({id,label:id,mode,root:path.join(root,sub)})};
}
test('count patch bundles once, separate instrument, mixer presets, loops, sampler definitions and source samples',async t=>{
  const {file,spec}=await fixture(t);
  for(const name of ['patch/Instrument/Orchestral/Woodwinds/Flûte Solo.patch/#Root.cst','patch/Audio/Guitar/Quiet.patch/#Root.cst','patch/Output/Film/Standard.patch/#Root.cst','sampler/Orchestral/Orchestra Flute.exs','raw/Strings/Cello A.aif','raw/Strings/A3','loops/Apple/Forest/Ambience Wind Gust.caf','loops/Apple/Rock/Riff.caf','plugins/Alchemy/Pads/Flute Winds.acp','plugins/Phaser/Noon.pst','.notes','patch/MyLesson.band/Audio/hidden.patch'])await file(name);
  const specs=[spec('patch','patches','patch'),spec('sampler','sampler','sampler'),spec('raw','samples','raw'),spec('loops','loops','loops'),spec('plugins','plugins','plugins')];
  const inv=await scanInventoryRoots(specs);
  assert.equal(inv.complete,true);
  assert.deepEqual(inv.counts.byKind,{alchemy_preset:1,apple_loop:2,audio_patch:1,instrument_patch:1,output_patch:1,plugin_preset:1,sample_asset:1,sampler_instrument:1,untyped_sample_folder_file:1});
  assert.deepEqual(inv.counts.loopPacks,{Forest:1,Rock:1});
  assert.deepEqual(inv.counts.instrumentCategories,{Orchestral:1});
  assert.deepEqual(inv.counts.sfxCandidates,1);
  assert.equal(queryGaragebandInventory(inv,{query:'flute orch',kind:'instrument_patch'}).entries[0].name,'Flûte Solo');
  assert.equal(queryGaragebandInventory(inv,{kind:'sfx_candidate'}).entries[0].pack,'Forest');
  const b=queryGaragebandInventory(inv,{query:'flute',limit:1,offset:1});assert.equal(b.total,3);assert.equal(b.entries.length,1);
  assert.deepEqual(inv.entries,(await scanInventoryRoots(specs)).entries);
  assert.throws(()=>queryGaragebandInventory(inv,{limit:101}));assert.throws(()=>queryGaragebandInventory(inv,{offset:-1}));assert.throws(()=>queryGaragebandInventory(inv,{query:{}}));
});
test('missing optional roots are explicit; duplicate roots do not double-count',async t=>{
  const {file,spec}=await fixture(t);await file('presets/Orch/Viola.exs');
  const a=spec('p','sampler','presets');
  const result=await scanInventoryRoots([a,{...a,id:'dup'},spec('nope','samples','notHere')]);
  assert.equal(result.complete,true);assert.deepEqual(result.roots.map(r=>r.status),['indexed','duplicate','not_installed']);assert.equal(result.entries.length,1);
});
test('symlinked roots, parent components and nested links never escape allowed roots',async t=>{
  const {file,temp,root,spec}=await fixture(t);await file('templates/Instrument/Keys/Piano.patch/#Root.cst');
  const external=path.join(temp,'Outside');await fs.mkdir(path.join(external,'Sub'),{recursive:true});await fs.writeFile(path.join(external,'Sub','Secret.exs'),'');
  await fs.symlink(external,path.join(root,'linked'));
  await fs.symlink(path.join(external,'Sub'),path.join(root,'templates','other'));
  const result=await scanInventoryRoots([spec('templates','patches','templates'),spec('link','sampler','linked'),spec('within','sampler','linked/Sub')]);
  assert.equal(result.complete,false);assert.equal(result.counts.skippedLinks,3);
  assert.deepEqual(result.entries.map(e=>e.name),['Piano']);assert.deepEqual(result.roots.map(r=>r.status),['indexed','skipped_link','skipped_link']);
});
test('limits cannot masquerade as complete coverage; known local roots exclude projects and remote catalogs',async t=>{
  const {file,spec}=await fixture(t);
  for (const tree of ['x/A/a/a.exs','x/B/b/b.exs'])await file(tree);
  const result=await scanInventoryRoots([spec('x','sampler','x')],{maxNodes:1});
  assert.equal(result.complete,false);assert.equal(result.roots[0].status,'limit');
  assert.equal((await scanInventoryRoots([spec('x','sampler','x')],{maxDepth:0})).complete,false);
  const roots=installedGaragebandRoots('/User/Example');assert(roots.every(r=>path.isAbsolute(r.root)));assert(!roots.some(r=>r.root.includes('AppleLoopsIndex')||r.root.endsWith('Music')||r.root.endsWith('Projects')));
});
