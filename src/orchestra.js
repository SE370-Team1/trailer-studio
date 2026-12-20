import { spawn } from 'node:child_process'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { STUDIO_ROOT } from './exec.js'

// Real recorded orchestra for sound effects and music: a chosen part of two public-domain (CC0) sample
// libraries by Versilian Studios. Kept as FLAC in git-ignored refs/orchestra; tools/orchestra.py plays them.
// Nothing here is synthesised, which is the point: the sounds breathe and ring like instruments in a hall.

export const ORCHESTRA = path.join(STUDIO_ROOT, 'refs', 'orchestra')
const PYTHON = path.join(STUDIO_ROOT, '.venv', 'bin', 'python')
const ENGINE = path.join(STUDIO_ROOT, 'tools', 'orchestra.py')

const SOURCES = [
  {
    repo: 'sgossner/VSCO-2-CE', sha: '440300901dfe9275fd84e0b7763af1f8443ae62e',
    // [instrument, files in the repository]
    pick: [
      ['horn', /^Brass\/F Horn\/sus\//], ['horn-short', /^Brass\/F Horn\/stac\//],
      ['trombone', /^Brass\/Tenor Trombone\/sus\//], ['trombone-short', /^Brass\/Tenor Trombone\/stac\//],
      ['tuba', /^Brass\/Tuba\/sus\//], ['tuba-short', /^Brass\/Tuba\/stac\/.*rr[12]_/],
      ['trumpet', /^Brass\/Trumpet\/sus\//],
      ['cello', /^Strings\/Cello Section\/susvib\//], ['cello-trem', /^Strings\/Cello Section\/trem\//], ['cello-short', /^Strings\/Cello Section\/spic\//], ['cello-pizz', /^Strings\/Cello Section\/pizzT\//],
      ['bass', /^Strings\/Solo Contrabass\/SusVib\//], ['bass-trem', /^Strings\/Solo Contrabass\/Trem\//], ['bass-short', /^Strings\/Solo Contrabass\/Spic\//],
      ['viola', /^Strings\/Viola Section\/susvib\//], ['viola-short', /^Strings\/Viola Section\/spic\//],
      ['violins', /^Strings\/Violin Section\/susVib\//], ['violins-trem', /^Strings\/Violin Section\/Trem\//], ['violins-short', /^Strings\/Violin Section\/Spic\//],
      ['violin', /^Strings\/Solo Violin\/Arco Vib\//], ['flute', /^Woodwinds\/Flute\/susvib\//], ['harp', /^Strings\/Harp\//],
      ['piano', /^Keys\/Upright Nr1\/.*_(pp|mf)_RR[12]/],
      ['timpani', /^Percussion\/Timpani\/Timpani/], ['timpani-roll', /^Percussion\/Timpani\/Rolls\//],
      ['bassdrum', /^VSCO 1 Percussion\/drums\/bass\//], ['bigdrum', /^VSCO 1 Percussion\/drums\/other\/ethnic\/giant\//],
      ['cymbal', /^VSCO 1 Percussion\/varMetal\/Cymbals\/(susp|clash)\//],
      ['gong', /^VSCO 1 Percussion\/varMetal\/Gong\/gong_(hit_(f|ff|fff|ff_hard|mf|p|pp)|roll_|scrape|smack)/],
      ['chimes', /^VSCO 1 Percussion\/varMetal\/various\/(windchimes|bell_tree|brake)/],
      ['metal', /^Miscellania Raw\/Misc 1\/(metal_hit|chain_|brick_)/],
    ],
  },
  {
    repo: 'sgossner/VCSL', sha: 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e',
    pick: [
      ['bell', /Struck Idiophones\/Tubular Bells 1\//], ['vibes-bowed', /Vibraphone\/Bowed\//], ['anvil', /Struck Idiophones\/Anvil\//],
      ['rub', /Bass Drum 2\/bassdrum_rub/], ['ocean', /Ocean Drum\//], ['framedrum', /Frame Drum\//],
      ['zither', /Dan Tranh\/(Vibrato|Gliss)\//],
    ],
  },
]

export const KIT = path.join(ORCHESTRA, 'kit')

// The rendered acoustic sound effects: name -> { file, kind, text, hitAt }. hitAt is when a riser or pass arrives.
export async function kitSounds() {
  try {
    const { sounds } = JSON.parse(await readFile(path.join(KIT, 'sfx', 'sounds.json'), 'utf8'))
    return Object.fromEntries(Object.entries(sounds).map(([f, s]) => [f.replace(/\.wav$/, ''), { ...s, file: path.join(KIT, 'sfx', f) }]))
  } catch { return {} }
}

// Play the kit. key: tonic as semitones above C, so impacts and braams sit in the same key as the score.
export async function buildKit({ key = 2, seed = 7, log = () => {}, signal } = {}) {
  await mkdir(KIT, { recursive: true })
  const spec = path.join(KIT, 'spec.json')
  await writeFile(spec, JSON.stringify({ key, seed }))
  await engine(['kit', ORCHESTRA, path.join(KIT, 'sfx'), spec], { log: l => log(`kit: ${l}`), signal })
  return kitSounds()
}

export async function installed() {
  try { return JSON.parse(await readFile(path.join(ORCHESTRA, 'index.json'), 'utf8')) } catch { return null }
}

function run(cmd, args, { signal, log } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { signal })
    let out = '', err = ''
    p.stdout.on('data', d => (out += d))
    p.stderr.on('data', d => { err += d; if (log) for (const l of String(d).split('\n')) if (l.trim()) log(l.trim()) })
    p.on('error', reject)
    p.on('close', code => (code ? reject(new Error(err.trim().split('\n').pop() || `${path.basename(cmd)} exited ${code}`)) : resolve(out)))
  })
}
export const engine = (args, opts) => run(PYTHON, [ENGINE, ...args], opts)

// Download the chosen recordings (about 1 GB of WAV, kept as roughly half that in FLAC). Safe to run again: finished files are skipped.
export async function setup({ log = () => {}, signal } = {}) {
  await mkdir(ORCHESTRA, { recursive: true })
  const jobs = []
  for (const src of SOURCES) {
    const res = await fetch(`https://api.github.com/repos/${src.repo}/git/trees/${src.sha}?recursive=1`, { signal })
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${src.repo}`)
    const { tree } = await res.json()
    for (const f of tree) {
      if (f.type !== 'blob' || !/\.wav$/i.test(f.path)) continue
      const hit = src.pick.find(([, re]) => re.test(f.path))
      if (!hit) continue
      const out = path.join(ORCHESTRA, hit[0], path.basename(f.path).replace(/\.wav$/i, '.flac').replace(/#/g, 's'))
      jobs.push({ url: `https://raw.githubusercontent.com/${src.repo}/${src.sha}/${f.path.split('/').map(encodeURIComponent).join('/')}`, out, size: f.size })
    }
  }
  log(`orchestra: ${jobs.length} recordings, ${Math.round(jobs.reduce((a, j) => a + j.size, 0) / 1e6)} MB to fetch`)
  let next = 0, done = 0
  const one = async job => {
    if (await stat(job.out).catch(() => null)) return
    await mkdir(path.dirname(job.out), { recursive: true })
    const tmp = job.out + '.part.wav', enc = job.out + '.part.flac'
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(job.url, { signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        await writeFile(tmp, Buffer.from(await res.arrayBuffer()))
        break
      } catch (e) { if (signal?.aborted || attempt >= 4) throw new Error(`${path.basename(job.out)}: ${e.message}`); await new Promise(r => setTimeout(r, 800 * attempt)) }
    }
    await run('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-ar', '48000', '-ac', '2', '-c:a', 'flac', enc], { signal })
    await rename(enc, job.out)
    await rm(tmp, { force: true })
  }
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (next < jobs.length) { await one(jobs[next++]); if (++done % 100 === 0) log(`orchestra: ${done}/${jobs.length}`) }
  }))
  log('orchestra: measuring pitch and attack of every recording…')
  await engine(['index', ORCHESTRA], { log, signal })
  return { count: jobs.length }
}
