import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, writeFile, access, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { run } from './exec.js'
import { SCORE_FILE } from './spec.js'
import { soundClips } from './compose.js'

// GarageBand's loops, effects and instruments may be used only inside GarageBand, to make your own soundtrack
// (Apple's licence, "Digital Materials"). So the film goes to GarageBand instead: a guide track of the cut, the
// score as MIDI and a cue sheet. The user lays loops and effects there, bounces the layer, and it comes back as a stem.

export const GB_DIR = '.trailer/garageband'
const r3 = v => Math.round(v * 1000) / 1000
const exists = f => access(f).then(() => true, () => false)

// Positions in the untrimmed three-second studio bumper, before editorial retiming.
const bumperEvents = [
  { at: 0.46, what: 'First contact', lane: 'Foley - contacts', direction: 'Record a dry tap on wood; line up the attack with the landing.' },
  { at: 1.02, what: 'Second contact', lane: 'Foley - contacts', direction: 'Record a lighter second tap. Leave the air between the two hits.' },
  { at: 1.32, what: 'Vapor reveal', lane: 'Foley - air', direction: 'Record a short breath or air puff. Keep the tail separate from the taps.' },
]
const musicLanes = [
  { name: 'Bass', file: 'assets/garageband/bass.wav', direction: 'Solo the bass instrument, not a low-pass copy of the full mix.' },
  { name: 'Percussion', file: 'assets/garageband/percussion.wav', direction: 'Solo the drum or hand-percussion tracks.' },
  { name: 'Melody', file: 'assets/garageband/melody.wav', direction: 'Solo the melodic or upper-register instruments you want to edit together.' },
]
const foleyLanes = [
  { name: 'Foley - contacts', file: 'assets/garageband/foley-contacts.wav', direction: 'Isolate both recorded prop taps.' },
  { name: 'Foley - air', file: 'assets/garageband/foley-air.wav', direction: 'Isolate the recorded breath or air movement.' },
]
const lanesFor = list => [...musicLanes, ...foleyLanes.filter(l => list.some(c => c.lane === l.name))]

// 4/4 position at the film's tempo, as GarageBand's LCD shows it: bar.beat.(sixteenth)
export function barBeat(t, bpm) {
  const beats = t * bpm / 60
  const bar = Math.floor(beats / 4) + 1, beat = Math.floor(beats % 4) + 1
  const sixteenth = Math.floor((beats % 1) * 4) + 1
  return `${bar}.${beat}.${sixteenth}`
}

export function cues(p, audio) {
  const out = []
  for (const s of p.segments) {
    out.push({ t: s.start, what: `segment ${s.id}${s.cue ? ` — ${s.cue}` : ''}` })
    for (const sh of s.shots) {
      if (sh.start > 0) out.push({ t: s.start + sh.start, what: `cut to ${sh.id}` })
      if (sh.silence) out.push({ t: s.start + sh.start, what: `silence ${r3(sh.length)}s (${sh.id})` })
      if (sh.id === 'studio_bumper' && !sh.silence) {
        for (const event of bumperEvents) {
          const at = (event.at - (sh.from ?? 0)) / (sh.rate ?? 1)
          if (at < 0 || at >= sh.length) continue
          out.push({ t: r3(s.start + sh.start + at), what: event.what, kind: 'foley-cue',
            shotId: sh.id, lane: event.lane, direction: event.direction })
        }
      }
    }
    for (const t of s.titles) out.push({ t: s.start + t.at, what: `title "${t.text}"` })
    if (s.vo) out.push({ t: s.start + s.vo.at, what: `voice: "${s.vo.text}"` })
  }
  for (const a of audio) if (a.kind === 'sfx') out.push({ t: a.start, what: `studio sfx ${a.name}` })
  out.push({ t: p.duration, what: 'end of film' })
  return out.sort((a, b) => a.t - b.t)
}

export function cueSheet(p, list, bpm) {
  const L = [`# ${p.title}: cue sheet for GarageBand`, '',
    `Film length ${r3(p.duration)} s. ${bpm ? `Set the project to ${bpm} bpm, 4/4, so bars line up with the cuts.` : 'No tempo is set: show the ruler in time (LCD > Time) and place by seconds.'}`, '',
    '1. Start an empty GarageBand project. Put guide.wav at bar 1 / 00:00. Optional: an existing score.mid is a reference, not a required instrument track.',
    '2. Record foley on its own microphone/audio tracks in GarageBand. Zoom in with the LCD set to Time: the seconds column is the sync target; bars are a navigation aid, not a quantize grid.',
    '3. Mute guide.wav and any reference MIDI. Bounce one soloed lane at a time using Share > Export Song to Disk > WAV, starting at 00:00 and ending at the cut end, even for a single hit.',
    '4. Save each PCM WAV under assets/garageband/. Use 44.1 or 48 kHz, mono or stereo. Import the isolated stems instead of layering a full mix over those same stems.',
    '', '| time (s) | bar.beat | cue |', '|---|---|---|']
  for (const c of list) L.push(`| ${r3(c.t).toFixed(3)} | ${bpm ? barBeat(c.t, bpm) : '-'} | ${c.what.replace(/\|/g, '/')} |`)
  const foley = list.filter(c => c.kind === 'foley-cue')
  if (foley.length) {
    L.push('', '## Studio bumper: foley spotting', '')
    for (const c of foley) L.push(`- **${c.t.toFixed(3)} s · ${c.lane} · ${c.what}.** ${c.direction}`)
  }
  L.push('', '## Suggested solo exports', '', 'These are recording and naming suggestions, not generated or imported audio.', '')
  for (const lane of lanesFor(list)) L.push(`- **${lane.name}** → \`${lane.file}\`. ${lane.direction}`)
  return L.join('\n') + '\n'
}

// Additional machine-readable spotting notes, never a claim to have created audio.
function cueManifest(p, list, bpm) {
  return { version: 1, timebase: 'milliseconds from start of cut', durationMs: Math.round(p.duration * 1000),
    bpm, cues: list.map(({ t, ...c }) => ({ timeMs: Math.round(t * 1000), ...c })),
    suggestedStems: lanesFor(list) }
}

// Keep the new JSON destination from being followed if an old output is a link.
async function writeManifest(file, data) {
  const temporary = path.join(path.dirname(file), `.cues-${randomUUID()}.tmp`)
  try {
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
    await rename(temporary, file)
  } finally { await rm(temporary, { force: true }) }
}

// Write guide.wav, optional score.mid, cues.md and cues.json for local use.
export async function garagebandKit(p, voices, { log = () => {}, replaceMusic = false } = {}) {
  const dir = path.join(p.dir, GB_DIR)
  await mkdir(dir, { recursive: true })
  // Stems are left out of the guide, so a new bounce is never laid over the old one.
  const audio = (await soundClips({ ...p, stems: [], ...(replaceMusic ? { music: null } : {}) }, voices)).filter(a => a.duration > 0.02)
  const bpm = p.music?.bpm ?? p.score?.bpm ?? null
  const guide = path.join(dir, 'guide.wav')
  const args = ['-y', '-v', 'error']
  const parts = []
  for (const [i, a] of audio.entries()) {
    args.push('-i', a.file)
    const ms = Math.round(a.start * 1000)
    parts.push(`[${i}:a]atrim=start=${r3(a.from ?? 0)}:duration=${r3(a.duration)},asetpts=PTS-STARTPTS,aresample=48000,volume=${r3(a.volume ?? 1)},adelay=${ms}|${ms}[a${i}]`)
  }
  const len = r3(p.duration)
  if (audio.length) {
    const graph = parts.join(';') + ';' + audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audio.length}:normalize=0,apad,atrim=duration=${len},alimiter=limit=0.89[out]`
    args.push('-filter_complex', graph, '-map', '[out]')
  } else args.push('-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(len))
  args.push('-ac', '2', '-ar', '48000', guide)
  await run('ffmpeg', args, { quiet: true })
  const files = { guide }
  const mid = path.join(p.dir, SCORE_FILE.replace(/\.wav$/, '.mid'))
  if (await exists(mid)) { files.midi = path.join(dir, 'score.mid'); await copyFile(mid, files.midi) }
  files.cues = path.join(dir, 'cues.md')
  const list = cues(p, audio)
  await writeFile(files.cues, cueSheet(p, list, bpm))
  files.cueManifest = path.join(dir, 'cues.json')
  await writeManifest(files.cueManifest, cueManifest(p, list, bpm))
  log(`garageband: guide ${len}s with ${audio.length} sound(s)${bpm ? `, ${bpm} bpm` : ''}`)
  return { dir, bpm, ...files }
}
