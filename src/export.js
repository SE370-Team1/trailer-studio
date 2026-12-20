import { access, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { hyperframes, probeDuration, run } from './exec.js'
import { paths, ensure } from './paths.js'
import { chapters } from './spec.js'
import { captionBlocks } from './compose.js'
import { srt } from './captions.js'
import { clips } from './merge.js'
import { loudness, masterFilter } from './audio.js'
import { verifyVideo } from './delivery.js'

const exists = f => access(f).then(() => true, () => false)
export const QUALITIES = ['draft', 'looks', 'delivery']
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trailer'

// Never write over an earlier export: trailer.mp4, trailer-2.mp4, trailer-3.mp4 ...
export async function freeName(dir, name) {
  for (let i = 1; ; i++) {
    const n = i === 1 ? name : `${name}-${i}`
    if (!(await exists(path.join(dir, n + '.mp4')))) return n
  }
}

// Where things are on the timeline now, after any hand edits: chapter times and subtitles follow the clips.
export function fromTimeline(p, voices, html) {
  const all = clips(html)
  const num = v => Number(v) || 0
  const start = {}
  for (const c of all) if (c.tag === 'video' && c['data-segment']) start[c['data-segment']] = Math.min(start[c['data-segment']] ?? Infinity, num(c['data-start']))
  const ends = all.filter(c => c['data-track-index'] !== undefined).map(c => num(c['data-start']) + num(c['data-duration']))
  const duration = Math.max(0, ...ends)
  const segments = p.segments.filter(s => start[s.id] !== undefined).map(s => ({ ...s, start: start[s.id] })).sort((a, b) => a.start - b.start)
  const captions = captionBlocks(p, voices).flatMap(b => {
    const host = all.find(c => c.id === b.id)
    if (!host) return []
    const at = num(host['data-start'])
    return b.cards.map(c => ({ start: at + c.start, end: at + c.end, words: c.words }))
  }).sort((a, b) => a.start - b.start)
  return { segments, duration, captions }
}

// Bits for the picture so the whole file stays under a size, such as an upload limit. 4% is left for the container.
export const videoBitrate = (maxMB, seconds, audioKbps = 192) => Math.floor((maxMB * 8000 * 0.96) / seconds - audioKbps)

// Render the timeline exactly as it stands (hand edits included), finish the sound, and write chapters and subtitles.
export async function exportFilm(p, voices, { quality = 'looks', maxMB, log = () => {}, progress = () => {}, signal, strict = false } = {}) {
  if (!QUALITIES.includes(quality)) throw new Error(`quality must be one of ${QUALITIES.join(', ')}`)
  if (maxMB != null && !(maxMB >= 2 && maxMB <= 4000)) throw new Error('the size limit must be between 2 and 4000 MB')
  const pp = paths(p)
  const html = await readFile(path.join(pp.hf, 'index.html'), 'utf8').catch(() => null)
  if (!html) throw new Error('there is no timeline yet: build the project first')
  await ensure(pp.out, pp.work)
  const left = clips(html).filter(c => String(c.id).startsWith('tag-')).length
  if (left && strict) throw new Error(`timeline still contains ${left} placeholder shot(s); rebuild after replacing them`)
  if (left) log(`! ${left} shot(s) are still placeholders`)
  const name = await freeName(pp.out, slug(p.title))
  const raw = path.join(pp.work, 'export.mp4'), out = path.join(pp.out, `${name}.mp4`), part = path.join(pp.work, 'export-final.mp4')
  progress({ step: 'export', state: 'start' })
  await hyperframes(['lint', pp.hf], { log }).catch(error => log(`! lint: ${error.message.split('\n')[0]}`))
  log(`render (${quality})`)
  await hyperframes(['render', pp.hf, '-o', raw, '--quality', quality, '--fps', String(p.fps)], { log: line => {
    const m = line.match(/(\d{1,3})%/)
    if (m) progress({ step: 'export', frame: Number(m[1]), frames: 100 })
    if (!m && !line.startsWith('@hf-') && !/studio\/download|Framey|hyperframes feedback|^\s*\[(INFO|Browser:WARN)\]/.test(line)) log(line)
  }, signal })
  const seconds = await probeDuration(raw)
  const heard = await loudness(raw).catch(() => ({}))
  const filter = masterFilter(heard)
  if (filter) log(`sound: ${heard.lufs} LUFS, range ${heard.range} LU → -14 LUFS, peaks under -1 dB`)
  const audio = filter ? ['-af', filter, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : ['-c:a', 'copy']
  const size = (await stat(raw)).size / 1e6
  if (maxMB && size > maxMB * 0.97) {
    const kbps = videoBitrate(maxMB, seconds)
    if (kbps < 300) throw new Error(`${Math.round(seconds)}s does not fit in ${maxMB} MB at a watchable quality`)
    log(`fit: ${size.toFixed(1)} MB → under ${maxMB} MB (${kbps} kb/s)`)
    const log2 = path.join(pp.work, 'x264-pass'), v = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 1.8)}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', 'yuv420p', '-passlogfile', log2]
    await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, ...v, '-pass', '1', '-an', '-f', 'null', '-'], { log, signal })
    await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, ...v, '-pass', '2', ...audio, '-b:a', '192k', '-movflags', '+faststart', part], { log, signal })
    for (const f of ['-0.log', '-0.log.mbtree']) await rm(log2 + f, { force: true })
  } else await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-c:v', 'copy', ...audio, '-movflags', '+faststart', part], { log, signal })
  const now = fromTimeline(p, voices, html)
  if (strict) {
    const result = await verifyVideo(part, { expected: { width: p.width, height: p.height, fps: p.fps, duration: now.duration }, maxMB })
    if (result.errors.length) throw new Error(`MP4 verification failed: ${result.errors.join('; ')}`)
    log('✓ MP4 verified: format, resolution, frame rate, runtime and size')
  }
  await run('mv', [part, out], { quiet: true })
  await rm(raw, { force: true })

  const ch = chapters({ segments: now.segments, duration: now.duration })
  for (const w of ch.warnings) log(`! ${w}`)
  await writeFile(path.join(pp.out, `${name}.chapters.txt`), ch.text + '\n')
  if (now.captions.length) await writeFile(path.join(pp.out, `${name}.srt`), srt(now.captions))
  const final = await loudness(out).catch(() => ({}))
  log(`✓ ${out} (${Math.round(seconds)}s, ${((await stat(out)).size / 1e6).toFixed(1)} MB${final.lufs ? `, ${final.lufs} LUFS, peak ${final.peak} dB` : ''})`)
  log(`YouTube chapters (paste in the description):\n${ch.text}`)
  progress({ step: 'export', state: 'done' })
  return { out, chapters: ch.text }
}
