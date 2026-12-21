import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import { mkdtemp, mkdir, realpath, readFile, writeFile, symlink, rm } from 'node:fs/promises'
import { normalize } from '../src/spec.js'
import { writeShotReview, shotHealth, sortWarnings } from '../src/shot-review.js'

async function fixture(t, segments) {
  const box = await mkdtemp(path.join(os.tmpdir(), 'shot-review-'))
  t.after(() => rm(box, {recursive:true,force:true}))
  const dir = path.join(box, 'project')
  await mkdir(dir)
  const p = normalize({title:'<Review> & RPG', segments}, dir)
  assert.deepEqual(p.errors, [])
  return {box, dir, p}
}
test('offline board links only declared footage and exact same-stem takes; global clocks match the cut', async t => {
  const {dir, p} = await fixture(t, [
    {id:'intro',shots:[{id:'opening',source:'black',length:2}]},
    {id:'work',chapter:'Act <2>',shots:[
      {id:'duel',file:'shots/café #1.mp4',label:'Cut <A> & <B>',length:2.5,from:1,rate:2},
      {id:'return',file:'shots/return.mp4',length:1},
      {id:'temp',source:'placeholder',length:1},
    ]},
  ])
  await mkdir(path.join(dir,'shots'))
  for (const name of ['café #1.mp4','café #1.take-2.mov','café #1-old.mp4','different.take-1.mov','return.take-1.webm']) await writeFile(path.join(dir,'shots',name),'fixture')
  const result = await writeShotReview(p)
  assert.equal(path.relative(await realpath(dir), result), 'out/shot-review.html')
  const html = await readFile(result,'utf8')
  assert.match(html,/4 shots · 2 need footage or capture/)
  assert.match(html,/00:02:00 → 00:04:15/)
  assert.match(html,/Cut &lt;A&gt; &amp; &lt;B&gt;/)
  assert.match(html,/Act &lt;2&gt;/)
  assert.match(html,/\.\.\/shots\/caf%C3%A9%20%231\.mp4#t=1,6/)
  assert.match(html,/Alternate · café #1.take-2.mov/)
  assert.match(html,/Alternate · return.take-1.webm/)
  assert.doesNotMatch(html,/different\.take|#1-old/)
  assert.equal(await writeShotReview(p), result)
})
test('does not follow media outside the project and marks scene readiness honestly', async t => {
  const {box,dir,p} = await fixture(t, [
    {id:'act',shots:[{id:'wrong',file:'outlet/private.mp4',length:2},{id:'cam',scene:'Camera A',length:2},{id:'other',scene:'Camera B',length:2}]}
  ])
  const elsewhere = path.join(box,'elsewhere')
  await mkdir(elsewhere)
  await writeFile(path.join(elsewhere,'private.mp4'),'fixture')
  await writeFile(path.join(elsewhere,'private.take-2.mov'),'fixture')
  await symlink(elsewhere,path.join(dir,'outlet'),'dir')
  await mkdir(path.join(dir,'.trailer','shots'),{recursive:true})
  await writeFile(path.join(dir,'.trailer','shots','cam.mp4'),'fixture')
  const html = await readFile(await writeShotReview(p),'utf8')
  assert.doesNotMatch(html,/src="[^"]*outlet|private\.take-2\.mov|elsewhere/)
  // cam.mp4 has no meta, so its key is unknown: it is stale, not ready.
  assert.match(html,/3 need footage or capture/)
  assert.match(html,/Capture stale/)
  assert.match(html,/Capture needed/)
})
test('refuses a symlinked output folder or a user-authored review file', async t => {
  const {box,dir,p} = await fixture(t,[{id:'act',shots:[{id:'slate',source:'black',length:2}]}])
  const out = path.join(dir,'out')
  const external = path.join(box,'external')
  await mkdir(external); await symlink(external,out,'dir')
  await assert.rejects(writeShotReview(p), /symlinked output/)
  await rm(out); await mkdir(out)
  const target = path.join(out,'shot-review.html')
  await writeFile(target,'my notes')
  await assert.rejects(writeShotReview(p), /non-generated/)
  assert.equal(await readFile(target,'utf8'),'my notes')
})

test('shot health reads state, motion and frames; the board flags still shots and shows action and hit', async t => {
  const {dir,p} = await fixture(t, [
    {id:'act',shots:[{id:'cam',scene:'Camera A',length:2,action:'Hero slashes <Giant>',hit:0.5},{id:'other',scene:'Camera B',length:2},{id:'temp',source:'placeholder',length:1}]}
  ])
  const shots = path.join(dir,'.trailer','shots')
  await mkdir(shots,{recursive:true})
  await writeFile(path.join(shots,'cam.mp4'),'fixture')
  await writeFile(path.join(shots,'cam.json'),JSON.stringify({key:'old',motion:0.12,frames:60}))
  const h = await shotHealth(p)
  assert.deepEqual(h.cam,{state:'stale',motion:0.12,still:true,frames:60})
  assert.deepEqual(h.other,{state:'missing',motion:null,still:false,frames:null})
  // A board for a fresh capture that moves.
  const ready = await readFile(await writeShotReview(p,{health:{...h,cam:{state:'ready',motion:3.2,still:false,frames:60}}}),'utf8')
  assert.match(ready,/Capture ready/)
  assert.match(ready,/motion 3\.2 · 60 frames/)
  assert.match(ready,/Action: Hero slashes &lt;Giant&gt; · hit at 0\.5s/)
  assert.doesNotMatch(ready,/barely moves/)
  assert.match(ready,/2 need footage or capture/)
  const still = await readFile(await writeShotReview(p,{health:h}),'utf8')
  assert.match(still,/Capture stale · barely moves\?/)
  assert.match(still,/3 need footage or capture/)
})
test('warnings are grouped and point at the segments and shots they name', async t => {
  const {p} = await fixture(t, [
    {id:'hook',shots:[{id:'h1',scene:'A',length:2},{id:'h2',scene:'A',length:2}]},
    {id:'fight',shots:[{id:'f1',scene:'B',length:2}]},
  ])
  const notes = sortWarnings([
    'no brief: add brief { type, message, pillars, audience } so the film has one message to prove',
    '2 scene shot(s) have no action (what moves in frame: clips, reactions, VFX): h1, f1',
    'segments[fight].title "GO" is on screen 0.5s; 1 word(s) need about 1.2s to read',
    '5 shots in a row are about 2s long (h2 to f1); vary the lengths so the cut builds',
    'cut into f1 at 4s is 3 frames off the beat (4.1s)',
    '1 shot(s) were captured from older inputs and will be captured again: h2',
    'something new',
  ], p, {h1:{still:true,motion:0.1},f1:{still:false,motion:2}})
  assert.deepEqual(notes.map(n => n.group), ['story','shots','titles','rhythm','rhythm','capture','other','capture'])
  assert.deepEqual(notes[0].targets, [])
  assert.deepEqual(notes[1].targets, [{segment:'hook',shot:'h1'},{segment:'fight',shot:'f1'}])
  assert.deepEqual(notes[2].targets, [{segment:'fight',shot:null}])
  assert.deepEqual(notes[3].targets, [{segment:'hook',shot:'h2'},{segment:'fight',shot:'f1'}])
  assert.deepEqual(notes[4].targets, [{segment:'fight',shot:'f1'}])
  assert.deepEqual(notes[5].targets, [{segment:'hook',shot:'h2'}])
  assert.match(notes[7].text, /^shot h1 barely moves \(motion 0\.1 < 0\.4\)/)
  assert.deepEqual(notes[7].targets, [{segment:'hook',shot:'h1'}])
})
