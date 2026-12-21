import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { captureAll, cutFile, shotFile, shotState } from '../src/capture.js'
import { parseHits, planCamera, sceneHits, withPlan } from '../src/camera-studio.js'
import { cameraAt, checkCamera, hidden, lostHits, pathAt, planFight, project } from '../src/fight-camera.js'
import { sceneClock } from '../src/scene-clock.js'
import { heldTime, hitStops } from '../src/shot-camera.js'
import { allShots, parseProject } from '../src/spec.js'

const film = camera => `title: T
fps: 30
width: 640
height: 360
music: { file: a.mp4, bpm: 120 }
segments:
  - id: a
    shots:
      - { id: s1, source: file, file: a.mp4, length: 1, camera: ${camera} }`

test('a shot takes a camera: a move, or contacts in seconds or beats', () => {
  const one = c => { const p = parseProject(film(c)); return [allShots(p)[0].camera, p.errors] }
  assert.deepEqual(one('push'), [{ move: 'push', hits: [], energy: 1, stop: true }, []])
  assert.deepEqual(one('{ move: whip, hits: [{ at: 0.7, power: finisher }, 1b], stop: false }')[0], { move: 'whip', hits: [{ at: 0.5, power: 'heavy' }, { at: 0.7, power: 'finisher' }], energy: 1, stop: false })
  for (const bad of ['spin', '{ hits: [1.5] }', '{ hits: [-1] }', '{ hits: 0.4 }', '{ hits: ["0;movie=x"] }', '{ energy: 9 }', '{ energy: "1" }', '{ stop: 1 }', '{ hits: [{ at: 0.2, power: huge }] }']) assert.ok(one(bad)[1].length, bad)
  assert.equal(allShots(parseProject(film('push').replace(', camera: push', '')))[0].camera, undefined)
})

test('scene clock turns slow motion into film time and back', () => {
  const c = sceneClock([{ t: 1, rate: 0.25 }, { t: 1.5, rate: 1 }])
  assert.deepEqual([c.film(1), c.film(1.5), c.film(2)], [1, 3, 3.5])
  for (const t of [0, 0.7, 1.2, 1.5, 4]) assert.ok(Math.abs(c.scene(c.film(t)) - t) < 1e-9)
  assert.equal(sceneClock().film(2.5), 2.5)
})

test('a hold gives the time back before the next hit, and never runs backwards', () => {
  const stops = hitStops({ hits: [{ at: 0.3, power: 'finisher' }, { at: 0.5, power: 'heavy' }] }, 1.5)
  assert.ok(stops[0].hold <= 0.2 * 0.4 + 1e-9)
  assert.equal(heldTime(stops, 0.2), 0.2)
  let last = 0
  for (let t = 0; t <= 1.5; t += 0.01) { const h = heldTime(stops, t); assert.ok(h >= last - 1e-9); last = h }
  assert.ok(Math.abs(heldTime(stops, 1.4) - 1.4) < 1e-9)
})

const fighters = { hero: { target: 'H', at: t => pathAt([{ t: 0, pos: [0, 3, 16] }, { t: 0.8, pos: [0, 3, 4] }], t) }, foe: { target: 'F', at: t => pathAt([{ t: 1.6, pos: [0, 3, 0] }, { t: 2, pos: [0, 3, -6] }], t) } }

test('project puts the look point in the middle and roll turns the frame', () => {
  const cam = { eye: [0, 0, 10], look: [0, 0, 0], fov: 60, roll: 0 }
  assert.deepEqual(project(cam, [0, 0, 0]).map(v => +v.toFixed(6) + 0), [0, 0])
  assert.ok(project(cam, [2, 0, 0])[0] > 0 && project(cam, [0, 2, 0])[1] > 0)
  assert.equal(project(cam, [0, 0, 20]), null)
})

test('planFight chases, cuts on the swing, slows the finisher and keeps both fighters in frame on one side of the line', () => {
  for (const side of [1, -1]) {
    const p = planFight({ ...fighters, hits: [{ t: 0.9, power: 'heavy' }, { t: 1.6, power: 'finisher' }], length: 3.4, side })
    assert.deepEqual(p.shots.map(s => s.name), ['chase', 'side', 'finisher'])
    assert.ok(p.shots.slice(1).every((s, i) => Math.abs(p.hits[i].t - s.t - 0.12) < 1e-6))
    assert.deepEqual(lostHits(p, fighters), [])
    for (const h of p.hits) assert.ok(hidden(cameraAt(p.keys, h.t, p.where), fighters, h.t) < 0.5)
    assert.ok(p.keys.filter(k => k.eye).every(k => Math.sign(k.eye[0]) === Math.sign(p.keys.find(x => x.eye).eye[0])))
    assert.ok(p.keys.every((k, i) => i === 0 || k.t > p.keys[i - 1].t || k.cut))
    assert.ok(p.film > 3.4 && p.events.filter(e => e.type === 'Kick').length === 2)
    assert.deepEqual(checkCamera({ camera: { keys: p.keys }, time: p.time, events: p.events, length: p.to }), [])
  }
  const short = planFight({ ...fighters, hits: [{ t: 0.9, power: 'finisher' }], length: 3.4, film: 2 })
  assert.ok(Math.abs(short.film - 2) < 0.01)
  assert.throws(() => planFight({ ...fighters, hits: [], length: 3 }), /no hit/)
})

test('checkCamera names a tripod shot and a contact the camera ignores', () => {
  const flat = { length: 2, camera: { keys: [{ t: 0, eye: [0, 3, 10], look: [0, 3, 0], fov: 50 }] }, events: [{ t: 1, type: 'Shake' }] }
  const out = checkCamera(flat).join('\n')
  assert.match(out, /tripod/)
  assert.match(out, /does not take the blow/)
})

test('a plan replaces camera and contacts, keeps the rest of the scene and leaves the original alone', async () => {
  const scene = { name: 'duel', length: 3, cast: [{ rig: 'Workspace.Hero', clip: 'a', path: [{ t: 0, pos: [0, 3, 4] }] }, { rig: 'Workspace.Far', clip: 'b', path: [{ t: 0, pos: [90, 3, 0] }] }, { rig: 'Workspace.Boss', clip: 'b', path: [{ t: 0, pos: [0, 3, 0] }] }],
    camera: { keys: [{ t: 0, eye: [0, 5, 20], look: [0, 3, 0], fov: 60 }] }, events: [{ t: 1.2, type: 'Shake' }, { t: 1.2, type: 'Impact' }, { t: 2.5, type: 'Flash' }] }
  assert.deepEqual(sceneHits(scene), [{ t: 1.2, power: 'heavy' }, { t: 2.5, power: 'finisher' }])
  assert.deepEqual(parseHits('0.9, 1.6:finisher'), [{ t: 0.9, power: 'heavy' }, { t: 1.6, power: 'finisher' }])
  assert.throws(() => parseHits('soon'), /not a time/)
  const dir = await mkdtemp(path.join(tmpdir(), 'cam-'))
  try {
    const file = path.join(dir, 'duel.json')
    await writeFile(file, JSON.stringify(scene))
    const lines = []
    const r = await planCamera(file, { log: x => lines.push(x) })
    assert.match(lines[0], /Hero against Workspace\.Boss/)
    assert.equal(r.name, 'duel_cam')
    assert.equal(r.saved, false)
    assert.deepEqual(r.scene.cast, scene.cast)
    assert.ok(r.scene.events.some(e => e.type === 'Flash') && r.scene.events.filter(e => e.type === 'Shake').length === 2)
  } finally { await rm(dir, { recursive: true, force: true }) }
  assert.equal(withPlan(scene, { keys: [], time: [], events: [], hits: [] }, 'x').events.length, 3)
})

test('the camera is drawn on a copy: same length, footage untouched, redone only when it changes', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cam-'))
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=1.5', '-pix_fmt', 'yuv420p', path.join(dir, 'a.mp4')])
    const load = camera => parseProject(film(camera), dir)
    const frames = f => Number(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f]).toString().trim())
    let p = load('{ move: crash, hits: [0.4] }'), shot = allShots(p)[0]
    assert.deepEqual(p.errors, [])
    await captureAll(p)
    assert.equal((await shotState(p)).s1, 'ready')
    assert.notEqual(cutFile(p, shot), shotFile(p, shot))
    assert.equal(frames(cutFile(p, shot)), frames(shotFile(p, shot)))
    p = load('push')
    assert.equal((await shotState(p)).s1, 'camera')
    const lines = []
    await captureAll(p, { log: x => lines.push(x) })
    assert.match(lines.join('\n'), /s1: up to date[\s\S]*camera: push/)
    assert.equal((await shotState(p)).s1, 'ready')
  } finally { await rm(dir, { recursive: true, force: true }) }
})
