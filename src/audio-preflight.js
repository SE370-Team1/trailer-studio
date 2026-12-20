// Optional evidence check for a hand-bounced soundtrack. This inspects audio;
// it can't determine which DAW created a file. A silent project is valid unless
// the caller explicitly requires a named stem.
import path from 'node:path'
import { realpath, stat } from 'node:fs/promises'
import { run } from './exec.js'

const quiet = { quiet: true }
const input = file => ['-protocol_whitelist', 'file', '-f', 'wav', '-i', file]
const folded = s => String(s).trim().toLowerCase()
const inside = (root, file) => { const r = path.relative(root, file); return !!r && !r.startsWith('..' + path.sep) && r !== '..' && !path.isAbsolute(r) }

async function measure(file, span) {
  const a = span ? [`atrim=start=${span.offset}:duration=${span.duration}`] : []
  a.push('astats=reset=0:measure_perchannel=none:measure_overall=Peak_level+Number_of_samples+Number_of_NaNs+Number_of_Infs')
  const { out } = await run('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-xerror', ...input(file), '-map', '0:a:0', '-af', a.join(','), '-f', 'null', '-'], quiet)
  const count = Number(out.match(/Number of samples:\s*(\d+)/)?.[1])
  const raw = out.match(/Peak level dB:\s*(\S+)/)?.[1]
  if (!Number.isFinite(count) || !count) throw new Error('no decoded audio samples in the selected range')
  const silent = raw === '-inf'
  if (!silent && !Number.isFinite(Number(raw))) throw new Error('cannot measure a finite sample peak')
  if (/(?:Number of NaNs|Number of Infs):\s*[1-9]/.test(out)) throw new Error('invalid floating-point samples')
  return { samples: count, peakDbFS: silent ? null : Number(raw), silent }
}

async function inspect(file) {
  const { out } = await run('ffprobe', ['-v', 'error', ...input(file), '-show_entries', 'stream=codec_type,codec_name,sample_rate,channels', '-of', 'json'], quiet)
  const { streams = [] } = JSON.parse(out), [audio] = streams
  if (streams.length !== 1 || audio?.codec_type !== 'audio' || !audio.codec_name?.startsWith('pcm_')) throw new Error('expected a PCM WAV bounce')
  const sampleRate = Number(audio.sample_rate)
  if (!(sampleRate > 0)) throw new Error('invalid WAV sample rate')
  const signal = await measure(file)
  return { ...signal, sampleRate, channels: audio.channels, duration: signal.samples / sampleRate }
}

export async function audioPreflight(p, { enabled = false, requiredStems = [] } = {}) {
  const report = { enabled: enabled === true, sources: [], errors: [], warnings: [] }
  if (!report.enabled) return report
  const selected = [], activeStems = new Set(), full = new Map(), trimmed = new Map()
  const select = (role, ref, key, start = 0) => {
    if (!ref || ref.volume === 0 || ref.mute === true || ref.muted === true) return
    if (role === 'music' && ref.generated) { report.errors.push('music: generated score selected; choose a bounced WAV or leave the music lane empty'); return }
    if (ref.kit) { report.errors.push(`${key}: kit effect selected; choose a bounced WAV or leave this cue silent`); return }
    const stemName = ref.name || ref.label || (typeof ref.file === 'string' ? path.parse(ref.file).name : key)
    if (role === 'stem') activeStems.add(folded(stemName))
    selected.push({ role, file: ref.file, key, ...(role === 'stem' ? {name: stemName, duration: ref.duration} : {}), offset: ref.offset ?? 0, start, align: ref.align })
  }
  if (p.music?.file || p.music?.generated) select('music', p.music, 'music')
  for (const [i, st] of (p.stems ?? []).entries()) select('stem', st, `stems[${i}]`, st.at ?? 0)
  for (const s of p.segments ?? []) for (const [i, fx] of (s.sfx ?? []).entries())
    select('sfx', fx, `${s.id}/sfx[${i}]`, (s.start ?? 0) + (fx.at ?? 0))
  for (const name of requiredStems) if (!activeStems.has(folded(name))) report.errors.push(`required stem "${name}" is missing or muted`)
  if (!selected.length) return report
  const root = await realpath(p.dir).catch(() => null)
  for (const {role, file, key, name, offset, start, align, duration} of selected) {
    const evidence = { role, file, key, ...(name ? {name} : {}) }; report.sources.push(evidence)
    try {
      if (!root) throw new Error('project directory not found')
      if (typeof file !== 'string' || !/\.wav$/i.test(file)) throw new Error('use a local PCM WAV bounce')
      const candidate = path.resolve(root, file)
      if (!inside(root, candidate)) throw new Error('audio must be inside the project')
      const actual = await realpath(candidate)
      if (!inside(root, actual) || !(await stat(actual)).isFile()) throw new Error('audio must be a regular file inside the project')
      if (!full.has(actual)) full.set(actual, inspect(actual))
      const info = await full.get(actual)
      Object.assign(evidence, info)
      if (info.silent) throw new Error('WAV is digitally silent')
      if (!Number.isFinite(offset) || offset < 0 || offset >= info.duration) throw new Error('source offset leaves no playable audio')
      const remaining = info.duration - offset
      const cut = p.duration
      // Hit-aligned cues may shift earlier to land their peak on the marker.
      // Without resolving that edit we can certify the file, not the slice.
      const canCheckSpan = cut > 0 && !(role === 'sfx' && align === 'hit')
      const room = cut - start
      if (canCheckSpan && room <= 0) throw new Error('cue begins outside the cut')
      const played = canCheckSpan ? Math.min(remaining, room, duration ?? Infinity) : remaining
      if (offset > 0 || remaining - played > 1 / info.sampleRate) {
        const id = JSON.stringify([actual, offset, played])
        if (!trimmed.has(id)) trimmed.set(id, measure(actual, { offset, duration: played }))
        const used = await trimmed.get(id)
        if (used.silent) throw new Error('selected timeline range is digitally silent')
      }
      if (info.peakDbFS >= -0.1) report.warnings.push(`${key}: peak ${info.peakDbFS.toFixed(2)} dBFS is near full scale; listen for clipping`)
      if (role !== 'sfx' && duration === undefined && cut > 0 && Math.abs(remaining - room) > 0.5)
        report.warnings.push(`${key}: ${remaining.toFixed(2)}s after offset vs ${room.toFixed(2)}s at timeline position; confirm intended duration`)
    } catch (err) {
      const reason = err.code === 'ENOENT' ? 'file or audio tool not found' : err.message.split('\n')[0]
      report.errors.push(`${key} (${file ?? 'no file'}): ${reason}`)
    }
  }
  return report
}
