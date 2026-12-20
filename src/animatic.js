import path from 'node:path'
import os from 'node:os'
import { mkdir, mkdtemp, rm, writeFile, copyFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { run } from './exec.js'
import { verifyVideo } from './delivery.js'
import { freeName } from './export.js'

const esc = v => String(v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c])
const time = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`
function wrap(s, n) {
  const lines = ['']
  for (const word of s.split(/\s+/)) {
    if (lines.at(-1).length + word.length + 1 > n && lines.at(-1)) lines.push('')
    lines[lines.length - 1] += `${lines.at(-1) ? ' ' : ''}${word}`
  }
  return lines.slice(0, 3)
}
export function storyboardCards(p) {
  return p.segments.flatMap((s, act) => s.shots.map(sh => {
    const start = Math.round((s.start + sh.start) * p.fps)
    const end = Math.round((s.start + sh.start + sh.length) * p.fps)
    return { act, chapter: typeof s.chapter === 'string' ? s.chapter : s.id, shot: sh.id, label: sh.label || sh.id, start, frames: end - start }
  })).filter(card => card.frames > 0)
}
function cardSvg(card, index, p) {
  const x = 72, color = '#e6b872', at = card.start / p.fps, duration = card.frames / p.fps
  const text = (value, xx, yy, size, fill, weight = 400) => `<text x="${xx}" y="${yy}" font-size="${size}" fill="${fill}" font-weight="${weight}">${esc(value)}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <rect width="1280" height="720" fill="#10161c"/><rect x="72" y="109" width="1136" height="1" fill="#38424c"/>
    <g font-family="Helvetica, sans-serif">
    ${text('TRAILER STUDIO  /  TIMING PREVIEW', x, 82, 24, color, 700)}
    ${text(`ACT ${String(card.act + 1).padStart(2, '0')}  /  ${time(at)}–${time(at + duration)}`, x, 201, 26, '#a8b7c3')}
    ${wrap(card.chapter, 35).map((l, i) => text(l, x, 279 + 60*i, 57, '#f7f2e9', 700)).join('')}
    ${wrap(card.label, 60).map((l, i) => text(l, x, 462 + 42*i, 35, '#f7f2e9')).join('')}
    ${text(`SHOT ${String(index + 1).padStart(2, '0')}  ·  ${card.shot}  ·  ${duration.toFixed(1)}s`, x, 630, 22, '#a8b7c3')}
    <rect x="72" y="666" width="1136" height="4" fill="#34414b"/><rect x="72" y="666" width="${1136 * Math.min(1, (at + duration) / p.duration)}" height="4" fill="${color}"/>
    </g></svg>`
}
export async function createAnimatic(p, { log = () => {} } = {}) {
  const cards = storyboardCards(p)
  if (!cards.length) throw new Error('no shots to preview')
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'trailer-animatic-'))
  const outputDir = path.join(p.dir, 'out')
  await mkdir(outputDir, { recursive: true })
  const result = path.join(outputDir, (await freeName(outputDir, 'rpg-animatic')) + '.mp4')
  try {
    const list = []
    for (const [i, c] of cards.entries()) {
      const svg = path.join(scratch, `card-${i}.svg`), png = path.join(scratch, `card-${i}.png`), mp4 = path.join(scratch, `card-${i}.mp4`)
      await writeFile(svg, cardSvg(c, i, p))
      try { await run('rsvg-convert', ['-o', png, svg], { quiet: true }) }
      catch (e) { if (e.code === 'ENOENT') throw new Error('animatic needs rsvg-convert (Homebrew package: librsvg)'); throw e }
      await run('ffmpeg', ['-v', 'error', '-loop', '1', '-framerate', String(p.fps), '-i', png, '-frames:v', String(c.frames), '-c:v', 'libx264', '-threads', '4', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', mp4], { quiet: true })
      list.push(`file 'card-${i}.mp4'`)
      if (i === cards.length - 1 || cards[i + 1].act !== c.act) log(`animatic: finished act ${c.act + 1}`)
    }
    await writeFile(path.join(scratch, 'clips.txt'), list.join('\n') + '\n')
    const part = path.join(scratch, 'preview.mp4')
    await run('ffmpeg', ['-v', 'error', '-f', 'concat', '-i', path.join(scratch, 'clips.txt'), '-c', 'copy', '-movflags', '+faststart', part], { quiet: true })
    const checked = await verifyVideo(part, { expected: { width: 1280, height: 720, fps: p.fps, duration: p.duration } })
    if (checked.errors.length) throw new Error(checked.errors.join('; '))
    await copyFile(part, result, constants.COPYFILE_EXCL)
    return result
  } finally { await rm(scratch, { recursive: true, force: true }) }
}
