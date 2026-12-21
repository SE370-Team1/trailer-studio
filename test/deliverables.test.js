import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { parseProject } from '../src/spec.js'
import { run, STUDIO_ROOT } from '../src/exec.js'
import { deliver, focusMap, frameStats, lintPreview, pickPreviewRange, pickThumbs, previewAudio, probeVideo, promoWords, rejectReason, verticalFilter } from '../src/deliverables.js'

const YAML = `title: Test Game
size: [640, 360]
fps: 30
letterbox: 2.39
score: { engine: orchestra }
segments:
  - id: open
    title: { text: NEW best sale here now, at: 0.5, length: 2 }
    shots:
      - { id: o1, file: assets/a.mp4, length: 3 }
      - { id: o2, file: assets/b.mp4, length: 3, in_game: false }
  - id: fight
    shots:
      - { id: f1, file: assets/c.mp4, length: 3 }
      - { id: f2, scene: Duel, length: 3 }
  - id: end
    title: { text: Test Game, style: logo }
    shots:
      - { id: e1, file: assets/d.mp4, length: 2 }
`
const project = (text = YAML) => parseProject(text, '/tmp/x')

test('promoWords finds promotional words, prices and percentages', () => {
  assert.deepEqual(promoWords('The BEST new update'), ['best', 'new'])
  assert.deepEqual(promoWords('50% off, #1 game, free-to-play'), ['50%', '#1', 'free'])
  assert.deepEqual(promoWords('Only $5'), ['$5'])
  assert.deepEqual(promoWords('Renewed freedom of the newest realm'), [])
})

test('pickPreviewRange starts on the shot boundary with the most in-game footage', () => {
  const p = project()
  assert.deepEqual(p.errors, [])
  const r = pickPreviewRange(p)
  assert.equal(r.from, 6)
  assert.equal(r.length, 8)
  assert.equal(pickPreviewRange(p, { length: 4 }).from, 6)
})

test('lintPreview fails staged shots, voice-over and promotional or long titles, but keeps the logo', () => {
  const p = project()
  const all = lintPreview(p, { from: 0, length: 14 })
  assert.equal(all.errors.length, 3)
  assert.match(all.errors.join('\n'), /o2.*in_game: false/)
  assert.match(all.errors.join('\n'), /promotional words \(new, best, sale\)/)
  assert.match(all.errors.join('\n'), /5 words/)
  assert.deepEqual(lintPreview(p, { from: 6, length: 8 }), { errors: [], warnings: [] })
  assert.match(lintPreview(p, { from: 6, length: 31 }).errors[0], /30 s at most/)
  const vo = project(YAML.replace('  - id: fight\n', '  - id: fight\n    vo: Steel answers steel\n'))
  assert.match(lintPreview(vo, { from: 6, length: 8 }).errors[0], /voice-over/)
  const short = project(YAML.replace('NEW best sale here now', 'The Duel'))
  assert.match(lintPreview(short, { from: 0, length: 6 }).warnings[0], /baked into the export/)
})

test('previewAudio keeps sound only for the orchestra score without voice-over', () => {
  const p = project()
  assert.equal(previewAudio(p, { from: 6, length: 8 }).keep, true)
  const vo = project(YAML.replace('  - id: fight\n', '  - id: fight\n    vo: Steel answers steel\n'))
  assert.equal(previewAudio(vo, { from: 6, length: 8 }).keep, false)
  assert.equal(previewAudio(vo, { from: 12, length: 2 }).keep, true)
  const song = project(YAML.replace('score: { engine: orchestra }', 'music: { file: assets/song.mp3 }'))
  assert.match(previewAudio(song, { from: 6, length: 8 }).why, /lyrics/)
})

test('verticalFilter crops a 9:16 window inside the letterbox, moving at each cut', () => {
  const p = project()
  const { focus } = focusMap(p, { o1: 0, f2: 1 })
  const vf = verticalFilter({ width: 640, height: 360 }, p, focus)
  assert.equal(vf.bar, 46)
  assert.equal(vf.h, 268)
  assert.equal(vf.w, 150)
  assert.deepEqual(vf.spans, [{ end: 3, x: 0 }, { end: 9, x: 245 }, { end: 12, x: 490 }, { end: 14, x: 245 }])
  assert.equal(vf.filter, "crop=w=150:h=268:x='if(lt(t,3.000),0,if(lt(t,9.000),245,if(lt(t,12.000),490,245)))':y=46,scale=1080:1920:flags=lanczos,setsar=1")
  const plain = verticalFilter({ width: 1920, height: 1080 }, project(YAML.replace('letterbox: 2.39', 'letterbox: false')), () => 0.5)
  assert.equal(plain.filter, 'crop=w=608:h=1080:x=' + "'656'" + ':y=0,scale=1080:1920:flags=lanczos,setsar=1')
})

test('focusMap validates studio/vertical.json', () => {
  const p = project()
  assert.throws(() => focusMap(p, { o1: 2 }), /0 to 1/)
  assert.throws(() => focusMap(p, { o1: '0.5;drawtext' }), /0 to 1/)
  assert.throws(() => focusMap(p, [0.5]), /map a shot id/)
  const { focus, warnings } = focusMap(p, { nope: 0.2 }, 0.4)
  assert.equal(focus('o1'), 0.4)
  assert.match(warnings[0], /no shot "nope"/)
})

const frame = (w, h, px) => {
  const b = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(px(x, y), (y * w + x) * 3)
  return b
}

test('frameStats measures sharpness, contrast and saturation; rejectReason drops black, flash and flat frames', () => {
  const sharp = frameStats(frame(32, 18, (x, y) => ((x + y) % 2 ? [250, 40, 40] : [20, 20, 200])), 32, 18)
  const soft = frameStats(frame(32, 18, x => [x * 8, x * 8, x * 8]), 32, 18)
  assert.ok(sharp.sharpness > soft.sharpness)
  assert.ok(sharp.saturation > soft.saturation)
  assert.ok(soft.contrast > 10)
  assert.equal(rejectReason(frameStats(frame(8, 8, () => [5, 5, 5]), 8, 8)), 'black')
  assert.equal(rejectReason(frameStats(frame(8, 8, () => [120, 120, 120]), 8, 8)), 'flat')
  assert.equal(rejectReason({ luma: 150, contrast: 40 }, 60, 70), 'flash')
  assert.equal(rejectReason({ luma: 150, contrast: 40 }, 140, 160), null)
  // Letterbox rows are left out of the measure.
  const boxed = frameStats(frame(8, 8, (x, y) => (y < 2 || y > 5 ? [0, 0, 0] : [200, 200, 200])), 8, 8, 2, 6)
  assert.equal(Math.round(boxed.luma), 200)
})

test('pickThumbs keeps one frame per shot and spreads over segments first', () => {
  const c = (t, shot, segment, sharpness, extra = {}) => ({ t, shot, segment, sharpness, contrast: sharpness, saturation: 0.3, ...extra })
  const picks = pickThumbs([
    c(1, 'a1', 'A', 90), c(1.5, 'a1', 'A', 99), c(3, 'a2', 'A', 95), c(5, 'b1', 'B', 10),
    c(7, 'c1', 'C', 50), c(9, 'c2', 'C', 100, { reject: 'flash' }),
  ], 3)
  assert.deepEqual(picks.map(p => p.shot), ['a1', 'c1', 'b1'])
  assert.equal(picks[0].t, 1.5)
  assert.deepEqual(pickThumbs([c(1, 'a1', 'A', 9), c(2, 'a2', 'A', 8)], 5).map(p => p.shot), ['a1', 'a2'])
})

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0

test('deliver cuts a preview, a vertical draft and thumbnails from an export, never overwriting', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'deliver-'))
  try {
    await writeFile(path.join(dir, 'trailer.yaml'), YAML)
    await mkdir(path.join(dir, 'out'))
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=14', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=14',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(dir, 'out', 'test-game.mp4')], { quiet: true })
    const lines = []
    const log = l => lines.push(l)

    // The default range skips the staged shot and the promo title; the orchestra score keeps its sound.
    const pre = await deliver('roblox-preview', dir, { log })
    assert.equal(pre.ok, true, lines.join('\n'))
    assert.deepEqual(pre.range, { from: 6, length: 8, score: 8 })
    assert.equal(path.basename(pre.out), 'test-game.roblox-preview.mp4')
    const pv = await probeVideo(pre.out)
    assert.deepEqual([pv.width, pv.height, pv.audio], [1920, 1080, true])
    assert.ok(Math.abs(pv.duration - 8) < 0.2)
    assert.ok(lines.some(l => /3 uploads a month/.test(l)))
    // A second run gets a new name; the newest MP4 is still the export, not the preview.
    const again = await deliver('roblox-preview', dir, { log })
    assert.equal(path.basename(again.out), 'test-game.roblox-preview-2.mp4')
    // A range that breaks the rules is not cut.
    const bad = await deliver('roblox-preview', dir, { fromSec: '0', log })
    assert.equal(bad.ok, false)
    assert.equal(bad.out, undefined)
    await assert.rejects(deliver('roblox-preview', dir, { fromSec: '1;x', log }), /from-sec must be a number/)

    await mkdir(path.join(dir, 'studio'))
    await writeFile(path.join(dir, 'studio', 'vertical.json'), JSON.stringify({ f1: 0.2 }))
    const vert = await deliver('vertical', dir, { log })
    const vv = await probeVideo(vert.out)
    assert.deepEqual([vv.width, vv.height, vv.audio], [1080, 1920, true])
    assert.ok(Math.abs(vv.duration - 14) < 0.2)
    assert.ok(lines.some(l => /bottom 672 px/.test(l)))
    assert.ok(lines.some(l => /titles baked into the export get cropped/.test(l)))

    // Titles cover o1 and e1, so three shots are left; none of the picks has a title on screen.
    const th = await deliver('thumbs', dir, { log })
    assert.equal(th.thumbs.length, 3)
    assert.deepEqual(th.chosen.map(c => c.shot).sort(), ['f1', 'f2', 'o2'])
    for (const f of th.thumbs) {
      const t = await probeVideo(f)
      assert.deepEqual([t.width, t.height], [1920, 1080])
    }
    const sheet = await probeVideo(th.sheet)
    assert.deepEqual([sheet.width, sheet.height], [384 * 3, 216 + 120])
    const th2 = await deliver('thumbs', dir, { log })
    assert.match(path.basename(th2.thumbs[0]), /^test-game-2\.thumb-1\.png$/)
    const names = await readdir(path.join(dir, 'out'))
    assert.ok(names.includes('test-game.mp4') && names.includes('test-game.vertical.mp4') && names.includes('test-game.thumbs.jpg'))

    // The CLI: a broken range exits 1 and says why.
    const cli = spawnSync('node', [path.join(STUDIO_ROOT, 'bin', 'trailer.js'), 'deliver', 'roblox-preview', '--project', dir, '--from-sec', '0', '--length', '10'], { encoding: 'utf8' })
    assert.equal(cli.status, 1)
    assert.match(cli.stdout, /not cut/)
    await assert.rejects(deliver('square', dir, { log }), /one of roblox-preview, vertical, thumbs/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
