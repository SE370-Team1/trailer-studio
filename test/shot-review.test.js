import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import { mkdtemp, mkdir, realpath, readFile, writeFile, symlink, rm } from 'node:fs/promises'
import { normalize } from '../src/spec.js'
import { writeShotReview } from '../src/shot-review.js'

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
  assert.match(html,/2 need footage or capture/)
  assert.match(html,/Capture on disk/)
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
