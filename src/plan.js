import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { GENRES } from './genres.js'
import { clock, parseProject, readTime } from './spec.js'

// A first cut for any length and genre: the same arc whether it runs 15 seconds or 5 minutes (a quiet pull, the name,
// proof, near silence, the peak, a way in), with as many parts as the time can hold. Every shot starts as a labelled
// placeholder, so the rhythm can be watched before anything is filmed.

const sum = a => a.reduce((x, y) => x + y, 0)
const q = s => JSON.stringify(s)

// Cut a stretch into shots near a wanted length, in whole beats. accelerate: later shots get shorter.
export function cuts(total, want, accelerate = false) {
  const count = Math.max(1, Math.min(total, Math.round(total / want)))
  const weight = Array.from({ length: count }, (_, i) => (accelerate ? (1.5 - i / Math.max(1, count - 1)) * (i % 2 ? 0.88 : 1.12) : i % 2 ? 0.85 : 1.15))
  const out = weight.map(w => Math.max(1, Math.round((total * w) / sum(weight))))
  for (let i = 0, d = total - sum(out); d !== 0 && i < 10000; i++) {
    const k = accelerate ? i % count : count - 1 - (i % count)
    if (d > 0) { out[k]++; d-- } else if (out[k] > 1) { out[k]--; d++ }
  }
  // Rounding can leave a run of equal lengths, which plateaus; nudge pairs inside it apart (the total stays).
  for (let i = 0; i + 1 < count; i++) {
    let j = i
    while (j + 1 < count && out[j + 1] === out[i]) j++
    if (j - i >= 3 && out[i] >= 2) for (let k = i; k + 1 <= j; k += 2) { out[k]++; out[k + 1]-- }
    i = j
  }
  return out
}

// Lengths below are whole beats. The tempo is nudged so the film holds a whole number of them: every cut lands on the
// music and the film still lasts exactly as long as asked.
export function outline(seconds, genreName = 'cinematic') {
  const g = GENRES[genreName]
  if (!g) throw new Error(`genre must be one of ${Object.keys(GENRES).join(', ')}`)
  const T = clock(seconds)
  if (T < 8) throw new Error('a planned trailer needs at least 8 seconds')
  const N = Math.round((T * g.bpm) / 60), bpm = +((N * 60) / T).toFixed(4), beat = T / N
  const beats = s => Math.max(1, Math.round(s / beat))
  const atLeast = s => Math.max(1, Math.ceil(s / beat - 1e-9)) // whole beats covering s seconds
  const within = (lo, s, hi) => beats(Math.min(hi, Math.max(lo, s)))
  const pace = (g.battle ? 1.4 : g.mood === 'warm' ? 1.8 : 2.8) / beat
  const seg = (id, length, o) => ({ id, length, ...o })
  const hook = Math.max(within(1.5, T * (T < 20 ? 0.2 : 0.13), 14), atLeast(readTime(g.text.hook)))
  const title = T >= 20 ? within(2.5, T * 0.06, 5) : 0
  const story = g.story && T >= 45 ? within(0, T * 0.17, 40) : 0
  const end = within(T < 15 ? 2 : 3.5, T * 0.1, 10)
  const breath = beats(T >= 90 ? 1.5 : T >= 25 ? 1 : 0.5)
  const climax = within(2, T * 0.18, 35)
  const rest = N - hook - title - story - end - breath - climax
  const count = T < 25 ? 1 : T < 45 ? 2 : T < 80 ? 3 : T < 130 ? 4 : T < 220 ? 5 : 6
  const each = cuts(rest, rest / count)
  const parts = [seg('hook', hook, { music: 'lament', energy: 0.3, pace: pace * 1.3, shots: g.shots.hook, title: 'hook' })]
  if (title) parts.push(seg('title', title, { music: 'build', energy: 0.55, pace: title, shots: ['the logo, or the one picture that sells the game'], title: 'title' }))
  if (story) parts.push(seg('story', story, { music: 'lament', energy: 0.4, pace: pace * 1.25, shots: g.shots.story, title: 'story' }))
  each.forEach((d, i) => parts.push(seg(`feature_${i + 1}`, d, { music: i === 0 && each.length > 1 ? 'build' : 'drive', energy: +(0.5 + 0.3 * (i / Math.max(1, each.length - 1 || 1))).toFixed(2), pace, shots: g.shots.feature, title: 'feature', index: i + 1 })))
  parts.push(seg('climax', climax + breath, { music: 'climax', energy: 1, pace: pace * 0.6, breath, shots: g.shots.climax, title: 'climax' }))
  parts.push(seg('end', end, { music: 'resolve', energy: 0.9, pace: end, shots: ['wide, still: behind the end card'], title: 'end' }))
  return { T, N, bpm, beat, beats, atLeast, genre: genreName, g, parts }
}

export function planYaml({ title = 'My Game', seconds = 60, genre = 'cinematic', kit = true, font, display } = {}) {
  const { T, bpm, beat, beats, atLeast, g, parts } = outline(seconds, genre)
  const L = []
  const add = (...x) => L.push(...x)
  add(`# ${title}: ${T} second trailer, ${genre}. A starting cut to rewrite, not a finished script.`,
    '# Every placeholder says what to film. Replace one with:  { file: footage/run.mp4, from: 3, length: 2 }  or  { scene: MyEclipseScene, length: 2 }',
    '# Lengths are in beats of the music (4b = 4 beats), so cuts land on it; plain seconds work too.', '# Change the rhythm freely; "length" only checks that the film still lasts what you asked for.', '',
    `title: ${q(title)}`, `length: ${T}`, `genre: ${genre}`, 'fps: 30', 'size: [1920, 1080]',
    `look: ${g.look}              # clean, epic, grief, dread, anime, tactical, neon, candy, warm, none; also per segment or shot`,
    `letterbox: ${g.letterbox ?? false}`, '',
    '# What the film must prove. One message a viewer can repeat; pillars in the order the film shows them.',
    'brief:', `  type: ${T <= 60 ? 'teaser' : T <= 120 ? 'launch' : 'gameplay'}        # teaser, announce, gameplay, launch, update, cinematic`,
    '  message: "Say in one sentence what the player does and why"', '  pillars: [the core verb, what makes it different, the biggest moment]', '  audience: "who plays it"', '',
    'brand:', `  color: "${g.color}"`, `  display: ${q(display ?? g.display)}     # titles; also good here: ${g.alts.join(', ')}`, `  font: ${q(font ?? g.font)}        # small text and captions`, '  cta: "PLAY FREE ON ROBLOX"', '  # logo: assets/logo.png', '',
    '# The orchestra writes music to this cut: every downbeat meets a segment. Remove this and set music.file to use your own track.',
    `score: { engine: orchestra, mood: ${g.mood}, key: ${g.mood === 'warm' ? 'D' : g.key}, bpm: ${bpm}${g.battle ? ', battle: true' : ''}, seed: ${[...title].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 997, 7)} }   # another seed, another tune`, '',
    '# Spoken lines go under a segment as   vo: { text: "...", at: 0.5 }', 'voice: { engine: kokoro, voice: am_adam }', '', 'segments:')
  // YouTube needs chapters of 10 s or more; parts shorter than that join the one before.
  let mark = 0, t = 0
  const chapters = parts.map((s, i) => { const ok = i === 0 || ((t - mark) * beat >= 10 && T - t * beat >= 10); if (ok) mark = t; t += s.length; return ok })
  t = 0
  parts.forEach((s, i) => {
    const sfx = [], S = g.sfx
    const fx = (name, at, volume) => kit && sfx.push(`{ kit: ${name}, at: ${at}b, volume: ${volume} }`)
    const body = s.length - (s.breath ?? 0)
    const list = cuts(body, s.pace, s.title === 'climax')
    add(`  - id: ${s.id}`)
    if (!chapters[i]) add('    chapter: false')
    add(`    music: ${s.music}`, `    energy: ${s.energy}`)
    if (s.title === 'title') add('    transition: flash')
    if (s.title === 'end') add('    transition: white', '    out: black')
    add('    shots:')
    if (s.breath) add(`      - { id: ${s.id}_breath, source: black, length: ${s.breath}b, silence: true }   # near silence makes the next hit bigger`)
    list.forEach((d, j) => add(`      - { id: ${s.id}_${j + 1}, source: placeholder, length: ${d}b, label: ${q(s.shots[j % s.shots.length])} }`))
    const show = (at, length) => `at: ${at}b, length: ${length}b`
    if (s.title === 'hook') {
      const len = Math.min(s.length, Math.max(atLeast(readTime(g.text.hook)), Math.min(beats(3), Math.max(beats(1.5), Math.round(s.length / 2)), s.length - 1))), at = Math.max(0, s.length - len - (s.length - len > 1 ? 1 : 0))
      add(`    title: { text: ${q(g.text.hook)}, style: ${g.mood === 'warm' || g.battle ? 'impact' : 'type'}, ${show(at, len)} }`)
      if (S.bed) fx(S.bed, 0, 0.45)
      fx(S.rise, s.length, 0.55)
    }
    if (s.title === 'title') { add(`    title: { text: ${q(title)}, style: logo, ${show(0, s.length)} }`); fx(S.title, 0, 0.7) }
    if (s.title === 'story') {
      const at = Math.round(s.length * 0.35)
      add(`    title: { text: ${q(g.text.story)}, style: ${g.battle ? 'impact' : 'card'}, ${show(at, Math.max(1, Math.min(Math.max(beats(3), atLeast(readTime(g.text.story))), s.length - at)))} }`)
      fx(S.move, 0, 0.4)
    }
    if (s.title === 'feature') {
      const at = s.length > atLeast(2) + 1 ? 1 : 0
      // A part too short to read a card in shows the footage alone.
      if (s.length >= atLeast(readTime('THREE WORDS HERE'))) add(`    title: { kicker: "Feature ${s.index}", text: "THREE WORDS HERE", style: feature, ${show(at, Math.min(Math.max(beats(3), atLeast(readTime('THREE WORDS HERE Feature 1'))), s.length - at))} }`)
      fx(S.move, 0, 0.5); fx(S.accent, at, 0.45)
    }
    if (s.title === 'climax') {
      fx(S.rise, 0, 0.7); fx(S.hit, s.breath, 0.85)
      // The word slams in on a cut, with the last big hit under it.
      const starts = list.map((d, j) => s.breath + sum(list.slice(0, j)))
      const slamNeed = g.text.climax.trim().split(/\s+/).length <= 2 ? beats(1.2) : atLeast(readTime(g.text.climax))
      const slam = starts.filter(b => s.length - b >= slamNeed).at(-1) ?? starts[0]
      starts.forEach((b, j) => { if (j && (b === slam || (j % 3 === 0 && b < slam))) fx(b === slam ? S.hit : S.accent, b, 0.6) })
      add(`    title: { text: ${q(g.text.climax)}, style: slam, ${show(slam, s.length - slam)} }`)
    }
    if (s.title === 'end') {
      const at = s.length - 1 >= atLeast(3) ? 1 : 0
      add(`    title: { style: cta, text: "PLAY FREE ON ROBLOX", ${show(at, s.length - at)} }`)
      fx(g.mood === 'warm' ? S.hit : 'hit-final', 0, 0.8)
    }
    if (sfx.length) add('    sfx:', ...sfx.map(x => `      - ${x}`))
    add('')
    t += s.length
  })
  return L.join('\n')
}

export async function createProject(target, options) {
  const yaml = planYaml(options)
  const p = parseProject(yaml, target)
  if (p.errors.length) throw new Error(`the plan has errors: ${p.errors.join('; ')}`)
  await mkdir(path.join(target, 'assets'), { recursive: true })
  await mkdir(path.join(target, 'footage'), { recursive: true })
  await writeFile(path.join(target, 'trailer.yaml'), yaml)
  return p
}
