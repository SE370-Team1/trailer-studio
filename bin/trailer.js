#!/usr/bin/env node
import path from 'node:path'
import { cp, access } from 'node:fs/promises'
import { build, runStep, STEPS } from '../src/pipeline.js'
import { loadProject } from '../src/spec.js'
import { calibrate } from '../src/capture.js'
import { doctor } from '../src/doctor.js'
import { closeAll } from '../src/roblox.js'
import { STUDIO_ROOT } from '../src/exec.js'
import * as anim from '../src/anim.js'
import * as sound from '../src/sound.js'
import * as music from '../src/music.js'

const argv = process.argv.slice(2)
const flags = {}
const pos = []
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a.startsWith('--')) {
    const [k, v] = a.slice(2).split('=')
    flags[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true)
  } else pos.push(a)
}
const [cmd = 'help', ...rest] = pos
const dir = path.resolve(flags.project ?? flags.p ?? '.')
const log = line => console.log(line)

const HELP = `trailer — Roblox trailer studio

  trailer studio [--port 4180] [--projects ./projects]   open the studio in your browser
  trailer new <folder>                                   start a project from the template
  trailer build [--until <step>] [--quality draft|looks|delivery]
  trailer <step> [shot or segment ids...]                one step: ${STEPS.join(', ')}
  trailer beats                                          detect the music's beats; warns about off-beat cuts
  trailer calibrate                                      grab one screen frame to set capture.crop
  trailer doctor                                         check ffmpeg, HyperFrames, Kokoro, Studio, Mimvox

  trailer audio import <folder> [--name <lib>] [--no-whisper] [--lang en]   measure a sound folder (SFX/VO/VOX/music)
  trailer audio find [words] [--role sfx|vo|vox|music] [--kind hit|boom|whoosh|riser|sting|ambience] [--max 2]
  trailer audio use <id> --project <dir>                 copy a sound into the project's assets, print the yaml line
  trailer music brief                                    write .trailer/music-brief.md: Suno prompt timed to the segments
  trailer music generate [--takes 2]                     render the score with a local ACE-Step server (score.engine: acestep)

  trailer anim import <pack.rbxm...> [--name <pack>]     read R6 KeyframeSequences into the reference catalog (refs/anim)
  trailer anim find [words] [--tag strike] [--pack mma] [--max 1.2]   search the catalog
  trailer anim show <id>                                 timing of one clip: wind-up, hit, recover, holds, speed strip
  trailer anim style [--tag strike] [--pack mma]         measured timing (median) to pace new animations
  trailer anim nearest <clip.rbxm|json>                  how close a new clip is to the references (under 8 deg = a copy)
  trailer anim stage <id...> --rig <Rig>                 copy reference clips into Workspace.<Rig>.AnimSaves in Studio

  --project <dir>  project folder (default: current folder)
  --force          capture shots again even when nothing changed
  --reset          compose over edits made in HyperFrames Studio (they are kept by default)`

const num = v => (v == null || v === true ? undefined : Number(v))

async function audioCommand([sub, ...args]) {
  const row = s => `${s.id.padEnd(30)} ${s.role.padEnd(5)} ${String(s.duration + 's').padEnd(7)} ${(s.kind ?? (s.bpm ? s.bpm + ' bpm' : '')).padEnd(9)} |${s.strip}| ${s.text ? JSON.stringify(s.text).slice(0, 70) : ''}`
  switch (sub) {
    case 'import': {
      if (!args[0]) throw new Error('trailer audio import <folder>')
      await sound.importLibrary(path.resolve(args[0]), { name: flags.name, transcribe: !flags['no-whisper'], lang: flags.lang ?? 'en', log })
      break
    }
    case 'find': {
      const list = sound.findSounds(await sound.readLibrary(), { q: args.join(' '), role: flags.role, kind: flags.kind, library: flags.library, min: num(flags.min), max: num(flags.max), limit: num(flags.limit) ?? 40 })
      for (const s of list) console.log(row(s))
      console.log(`${list.length} sound(s)`)
      break
    }
    case 'show': {
      const s = (await sound.readLibrary()).sounds.find(x => x.id === args[0])
      if (!s) throw new Error(`no sound "${args[0]}"`)
      console.log(JSON.stringify(s, null, 2))
      break
    }
    case 'use': {
      const r = await sound.useSound(await sound.readLibrary(), args[0], dir)
      const s = r.sound
      console.log(`✓ ${path.join(dir, r.rel)}\n  ${s.role === 'music' ? `music: { file: ${r.rel}${s.bpm ? `, bpm: ${s.bpm}` : ''} }` : `sfx: [{ file: ${r.rel}, at: 0 }]   # peak is ${s.peakAt}s into the file: set at = (hit time - ${s.peakAt})`}`)
      break
    }
    default:
      throw new Error('trailer audio import|find|show|use')
  }
}

async function animCommand([sub, ...args]) {
  const cat = sub === 'import' ? null : await anim.readCatalog()
  if (cat && !cat.clips.length && sub !== 'nearest') throw new Error('the catalog is empty: trailer anim import <pack.rbxm>')
  const row = c => `${c.id.padEnd(46)} ${String(c.length + 's').padEnd(7)} hit ${String(c.hit + 's').padEnd(6)} ${c.tags.join(',').padEnd(18)} |${c.strip}|`
  switch (sub) {
    case 'import':
      if (!args.length) throw new Error('trailer anim import <pack.rbxm...>')
      for (const f of args) await anim.importPack(path.resolve(f), { name: args.length === 1 ? flags.name : undefined, log })
      break
    case 'find': {
      const list = anim.find(cat, { q: args.join(' '), tag: flags.tag, pack: flags.pack, maxLength: num(flags.max), minLength: num(flags.min), limit: num(flags.limit) ?? 40 })
      for (const c of list) console.log(row(c))
      console.log(`${list.length} clip(s)`)
      break
    }
    case 'show': {
      const c = cat.clips.find(x => x.id === args[0])
      if (!c) throw new Error(`no clip "${args[0]}"`)
      console.log(`${c.name}  (${c.pack}, ${c.length}s, ${c.keys} keys${c.loop ? ', loop' : ''}, ${c.priority})
  tags     ${c.tags.join(', ') || '-'}${c.pair ? `\n  pair     ${c.pair.move} as ${c.pair.role}` : ''}
  wind-up  ${c.windup}s fast run into the hit
  hit      ${c.hit}s, ${c.peak} deg/s (${c.snap}x the median speed)
  recover  ${c.recover}s until the body settles
  holds    ${c.holds.map(([a, b]) => `${a}-${b}s`).join(', ') || 'none'}
  markers  ${c.markers.map(m => `${m.name}@${m.t}`).join(', ') || 'none'}
  speed    |${c.strip}|`)
      break
    }
    case 'style':
      console.log(JSON.stringify(anim.style(cat, { tag: flags.tag, pack: flags.pack }), null, 2))
      break
    case 'nearest':
      for (const r of await anim.nearest(await anim.readRbxm(path.resolve(args[0]), log))) {
        console.log(`${r.nearCopy ? '!' : '✓'} ${r.clip}: nearest ${r.nearest.map(n => `${n.id} ${n.degrees}°`).join(', ')}`)
      }
      break
    case 'stage':
      await anim.stage(args, { rig: flags.rig, log })
      break
    default:
      throw new Error('trailer anim import|find|show|style|nearest|stage')
  }
}

try {
  switch (cmd) {
    case 'help':
      console.log(HELP)
      break
    case 'new': {
      const target = path.resolve(rest[0] ?? 'my-trailer')
      if (await access(target).then(() => true, () => false)) throw new Error(`${target} already exists`)
      await cp(path.join(STUDIO_ROOT, 'templates', 'starter'), target, { recursive: true })
      console.log(`✓ ${target}\n  edit trailer.yaml, then: trailer build --project ${path.relative(process.cwd(), target) || '.'}`)
      break
    }
    case 'studio': {
      const { startServer } = await import('../src/server.js')
      await startServer({ port: Number(flags.port ?? 4180), projectsRoot: path.resolve(flags.projects ?? path.join(STUDIO_ROOT, 'projects')), open: !flags['no-open'] })
      break
    }
    case 'build':
      await build(dir, { log, until: flags.until, quality: flags.quality, force: !!flags.force, reset: !!flags.reset })
      break
    case 'calibrate': {
      const r = await calibrate(await loadProject(dir), log)
      console.log(`✓ ${r.file} (${r.size}). Open it, find the Studio viewport, and set capture.crop: [x, y, width, height] in trailer.yaml.`)
      break
    }
    case 'anim':
      await animCommand(rest)
      break
    case 'audio':
      await audioCommand(rest)
      break
    case 'music': {
      const p = await loadProject(dir)
      if (rest[0] === 'brief') {
        const r = await music.writeBrief(p)
        console.log(`✓ ${r.file}\n\nStyle:   ${r.brief.style}\nExclude: ${r.brief.avoid}`)
      } else if (rest[0] === 'generate') {
        const r = await music.generate(p, { takes: num(flags.takes) ?? 2, log })
        console.log(`✓ ${r.files.length} take(s). Listen, then set music.file to one of them and run: trailer beats`)
      } else throw new Error('trailer music brief|generate')
      break
    }
    case 'doctor':
      for (const c of await doctor(dir)) console.log(`${c.ok ? '✓' : '✗'} ${c.name}: ${c.detail}`)
      break
    default:
      if (!STEPS.includes(cmd) && cmd !== 'beats') throw new Error(`unknown command "${cmd}"\n\n${HELP}`)
      const r = await runStep(cmd, dir, { log, only: rest, force: !!flags.force, quality: flags.quality, reset: !!flags.reset })
      if (cmd === 'validate' && r.errors.length) process.exitCode = 1
  }
} catch (error) {
  console.error(`✗ ${error.message}`)
  process.exitCode = 1
} finally {
  if (cmd !== 'studio') await closeAll()
}
