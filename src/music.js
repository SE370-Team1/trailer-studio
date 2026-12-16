import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { paths, ensure } from './paths.js'

// Music for the trailer: a timed brief for Suno (paste into Custom mode) or a direct render with a local
// ACE-Step 1.5 server (MIT, commercial use allowed). The default palette is acoustic/orchestral on purpose:
// trailer music made of stock EDM drops and synth risers sounds generic, so electronic textures are opt-in.

export const DEFAULT_STYLE = 'cinematic hybrid orchestral, live taiko and frame drums, low string ostinato, brass swells, wordless choir, solo cello, acoustic percussion, organic textures, dynamic build, big final hit'
export const DEFAULT_AVOID = 'EDM, dubstep, trap, 808, synthwave, chiptune, electro house, synth lead, wobble bass, autotune, electronic drops'

// Section words per segment: from segments[].cue when given, else from the segment's place in the film.
export function cueOf(seg, i, n) {
  if (seg.cue) return seg.cue
  const id = seg.id.toLowerCase()
  if (i === 0) return 'cold open: sparse, one bold motif, sudden hit at the end'
  if (/title|logo/.test(id) || seg.title?.style === 'impact') return 'big hit, then a held breath of near silence'
  if (/climax|boss|finale|final/.test(id)) return 'peak: full orchestra and choir, fastest drums'
  if (/cta|outro|end|play/.test(id) || i === n - 1) return 'resolve: main theme once more, final hit and ring out'
  const pos = i / Math.max(1, n - 1)
  return pos < 0.45 ? 'build: add percussion and strings layer by layer' : 'drive: steady pulse, rising intensity, brass answers'
}

const tag = s => s.replace(/[\[\]]/g, '')
const mmss = t => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`

export function brief(p) {
  const score = p.score ?? {}
  const bpm = score.bpm ?? p.music?.bpm ?? 100
  const style = [score.style ?? DEFAULT_STYLE, score.mood, `${bpm} bpm`, 'instrumental'].filter(Boolean).join(', ')
  const avoid = score.avoid ?? DEFAULT_AVOID
  const n = p.segments.length
  const sections = p.segments.map((s, i) => ({ id: s.id, start: s.start, length: s.duration, cue: cueOf(s, i, n) }))
  // Suno reads bracketed section tags in the lyrics box; with an instrumental track the tags steer structure.
  const merged = sections.filter((s, i) => i === 0 || s.cue !== sections[i - 1].cue)
  const lyrics = merged.map(s => `[${tag(s.cue).replace(/^./, c => c.toUpperCase())}]`).join('\n') + '\n[End]'
  const duration = Math.ceil(p.duration + 6)
  return { bpm, style, avoid, lyrics, duration, sections, key: score.key ?? null }
}

export function briefMarkdown(p, b = brief(p)) {
  return `# Music brief: ${p.title}

Length: ${b.duration}s (film ${Math.round(p.duration)}s + tail) · ${b.bpm} bpm${b.key ? ` · ${b.key}` : ''} · instrumental

## Suno (Custom mode)

1. Turn **Instrumental** on.
2. **Style of Music**:

\`\`\`
${b.style}
\`\`\`

3. **Exclude styles** (More options):

\`\`\`
${b.avoid}
\`\`\`

4. **Lyrics** box (section tags steer the structure; Suno won't hit these times exactly):

\`\`\`
${b.lyrics}
\`\`\`

5. Generate several takes, keep the one whose big hits land closest to the times above, download WAV into \`assets/\`, then set \`music.file\` and run \`trailer beats\` to align \`music.offset\`.

Licence: commercial use of Suno output needs a paid plan and an official download (check Suno's current terms before release).

## Section plan

| time | segment | music |
|---|---|---|
${b.sections.map(s => `| ${mmss(s.start)} | ${s.id} | ${s.cue} |`).join('\n')}
`
}

export async function writeBrief(p) {
  const b = brief(p)
  await ensure(paths(p).work)
  const file = path.join(paths(p).work, 'music-brief.md')
  await writeFile(file, briefMarkdown(p, b))
  return { file, brief: b }
}

// ACE-Step 1.5 REST API (uv run acestep-api, default http://localhost:8001): release_task, poll query_result, download.
export async function generate(p, { takes = 2, log = () => {}, signal } = {}) {
  const score = p.score ?? {}
  const base = (score.base_url ?? 'http://127.0.0.1:8001').replace(/\/$/, '')
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) throw new Error('score.base_url must be a local ACE-Step server (http://127.0.0.1:<port>)')
  const b = brief(p)
  const headers = { 'content-type': 'application/json', ...(process.env.ACESTEP_API_KEY ? { authorization: `Bearer ${process.env.ACESTEP_API_KEY}` } : {}) }
  const post = async (route, body) => {
    const res = await fetch(base + route, { method: 'POST', headers, body: JSON.stringify(body), signal })
    const j = await res.json().catch(() => null)
    if (!res.ok || !j || (j.code && j.code !== 200)) throw new Error(`ACE-Step ${route}: ${j?.error ?? res.status}`)
    return j.data
  }
  const caption = `${b.style}. Avoid: ${b.avoid}.`
  const lyrics = '[Instrumental]\n' + b.lyrics
  const task = await post('/release_task', { prompt: caption, lyrics, audio_duration: Math.min(600, Math.max(10, b.duration)), bpm: Math.round(b.bpm), ...(b.key ? { key_scale: b.key } : {}), time_signature: '4', thinking: true, batch_size: Math.max(1, Math.min(8, takes)), audio_format: 'wav' })
  const id = task.task_id ?? task.taskId ?? task.id
  if (!id) throw new Error('ACE-Step returned no task id')
  log(`music: ACE-Step task ${id}`)
  const started = Date.now()
  let results
  for (;;) {
    await new Promise(r => setTimeout(r, 3000))
    const [row] = await post('/query_result', { task_id_list: [id] })
    if (row?.status === 2) throw new Error('ACE-Step generation failed')
    if (row?.status === 1) { results = typeof row.result === 'string' ? JSON.parse(row.result) : row.result; break }
    if (Date.now() - started > 20 * 60_000) throw new Error('ACE-Step took longer than 20 minutes')
  }
  const dir = path.join(p.dir, 'assets', 'music')
  await mkdir(dir, { recursive: true })
  const files = []
  for (const [i, r] of results.entries()) {
    const url = r.file.startsWith('http') ? r.file : base + r.file
    if (!url.startsWith(base + '/')) throw new Error('ACE-Step returned a file outside its server')
    const res = await fetch(url, { headers, signal })
    if (!res.ok) throw new Error(`ACE-Step download ${res.status}`)
    const rel = path.join('assets', 'music', `score-${Date.now()}-${i + 1}.wav`)
    await writeFile(path.join(p.dir, rel), Buffer.from(await res.arrayBuffer()))
    files.push(rel)
    log(`music: ${rel}`)
  }
  return { files, brief: b }
}
