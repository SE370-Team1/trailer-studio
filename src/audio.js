import path from 'node:path'
import { run } from './exec.js'
import { paths, ensure } from './paths.js'

// ffmpeg args for the soundtrack: music (trimmed, faded, ducked under voice) + voice lines at their times, mastered to -14 LUFS for YouTube.
export function mixArgs({ duration, music, musicFile, lines, sfx = [], out }) {
  const inputs = []
  const filters = []
  const ms = s => Math.max(0, Math.round(s * 1000))
  lines.forEach(l => inputs.push('-i', l.file))
  const fadeOut = Math.min(3, duration / 4)
  if (lines.length) {
    lines.forEach((l, i) => filters.push(`[${i}:a]adelay=${ms(l.at)}|${ms(l.at)},aformat=sample_rates=48000:channel_layouts=stereo[v${i}]`))
    filters.push(lines.length === 1 ? '[v0]anull[vo]' : `${lines.map((_, i) => `[v${i}]`).join('')}amix=inputs=${lines.length}:normalize=0:dropout_transition=0[vo]`)
  }
  if (musicFile) {
    const mi = lines.length
    inputs.push('-i', musicFile)
    filters.push(`[${mi}:a]atrim=start=${music.offset ?? 0},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${music.volume ?? 0.8},afade=t=out:st=${(duration - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}[mus]`)
  }
  let last
  if (lines.length && musicFile) {
    if (music.duck !== false) {
      // Pad the voice to the film length, or the compressor stops (and the music with it) when the last line ends.
      filters.push(`[vo]apad=whole_dur=${duration},asplit=2[vo1][vo2]`)
      filters.push('[mus][vo1]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=350:makeup=1[duck]')
      filters.push('[duck][vo2]amix=inputs=2:normalize=0:dropout_transition=0[pre]')
    } else filters.push('[mus][vo]amix=inputs=2:normalize=0:dropout_transition=0[pre]')
    last = 'pre'
  } else if (lines.length) last = 'vo'
  else if (musicFile) last = 'mus'
  else {
    // Silent bed; it is the first input because there are no lines and no music.
    inputs.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo')
    filters.push('[0:a]anull[pre]')
    last = 'pre'
  }
  // Sound effects sit on top of the ducked bed: they mark actions, so music never pushes them down.
  if (sfx.length) {
    const base = inputs.filter(x => x === '-i').length
    sfx.forEach((s, i) => {
      inputs.push('-i', s.file)
      filters.push(`[${base + i}:a]adelay=${ms(s.at)}|${ms(s.at)},aformat=sample_rates=48000:channel_layouts=stereo,volume=${s.volume ?? 1}[x${i}]`)
    })
    filters.push(`[${last}]${sfx.map((_, i) => `[x${i}]`).join('')}amix=inputs=${sfx.length + 1}:normalize=0:dropout_transition=0[withfx]`)
    last = 'withfx'
  }
  const silent = !lines.length && !musicFile && !sfx.length
  filters.push(`[${last}]apad,atrim=0:${duration},${silent ? 'anull' : 'loudnorm=I=-14:TP=-1:LRA=11'},aresample=48000[out]`)
  return ['-y', '-v', 'error', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-ac', '2', '-ar', '48000', '-t', String(duration), out]
}

export async function buildMix(p, voices, { log = () => {} } = {}) {
  const pp = paths(p)
  await ensure(pp.audio)
  const lines = p.segments.filter(s => s.vo && voices[s.id]).map(s => ({ file: voices[s.id].file, at: s.start + s.vo.at }))
  const musicFile = p.music?.file ? path.resolve(p.dir, p.music.file) : null
  const sfx = p.segments.flatMap(s => (s.sfx ?? []).map(x => ({ file: path.resolve(p.dir, x.file), at: s.start + x.at, volume: x.volume })))
  log(`mix: ${lines.length} voice line(s), ${sfx.length} sfx${musicFile ? ', music ' + path.basename(musicFile) : ', no music'}`)
  await run('ffmpeg', mixArgs({ duration: p.duration, music: p.music, musicFile, lines, sfx, out: pp.mix }), { log })
  return pp.mix
}
