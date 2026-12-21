#!/usr/bin/env node
import path from 'node:path'
import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { build, runStep, STEPS } from '../src/pipeline.js'
import { loadProject } from '../src/spec.js'
import { calibrate } from '../src/capture.js'
import { backupStudio } from '../src/studio-backup.js'
import { checkVideo } from '../src/review-check.js'
import { doctor } from '../src/doctor.js'
import { closeAll } from '../src/roblox.js'
import { STUDIO_ROOT } from '../src/exec.js'
import * as anim from '../src/anim.js'
import * as sound from '../src/sound.js'
import * as music from '../src/music.js'
import * as orchestra from '../src/orchestra.js'
import { tonic, renderScore } from '../src/score.js'
import { createProject } from '../src/plan.js'
import { GENRES } from '../src/genres.js'
import { VENDORED } from '../src/fonts.js'
import { importGarageband, importGaragebandBatch, placeGaragebandFoley } from '../src/garageband-import.js'
import { garagebandKit } from '../src/garageband.js'
import { readVoices } from '../src/voice.js'
import { assetInventory, releaseIssues, verifyVideo } from '../src/delivery.js'
import { createAnimatic } from '../src/animatic.js'
import { renderBumper } from '../src/bumper.js'
import { checkScenes, parseHits, planCamera } from '../src/camera-studio.js'
import { MOVES, POWERS } from '../src/shot-camera.js'
import { deliver } from '../src/deliverables.js'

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

  trailer studio [--port 4180] [--projects ./projects | --project <dir>]   open the studio in your browser
  trailer new <folder> [--length 45|1:30] [--genre rpg] [--title "My Game"]   plan a first cut of any length
  trailer new <folder> --preset gameplay|rpg-3min [--title "My Game"]  capture-ready trailer
  trailer bumper --studio-name "Sussy Studio" --project <dir>  render a reusable studio intro
  trailer animatic                                       make a timing-only MP4 from the shot list
  trailer assets [--json]                                 inventory referenced local files
  trailer review                                         write a local shot review board
  trailer release [--timeline] [--capture-scenes] [--max-mb 20]  check, build and verify a delivery MP4
                  [--garageband-only] [--require-stems Bass,Percussion]   validate authored audio before build
  trailer inspect <video.mp4> [--max-mb 20]                check an existing export
  trailer check <video.mp4>                              review aids: contact sheet, first 6 s, loudness, flashes, frozen stretches
  trailer deliver roblox-preview [--from out/<file>.mp4] [--from-sec 12] [--length 30] [--force]   lint + a ≤30 s Roblox gameplay-preview cut
  trailer deliver vertical [--from out/<file>.mp4] [--focus 0.5]   draft 1080x1920 re-frame (per shot: studio/vertical.json)
  trailer deliver thumbs [--from out/<file>.mp4]          5 distinct 1920x1080 thumbnail candidates and a contact sheet
  trailer genres | trailer fonts [--genre horror]        what each genre brings; the title fonts
  trailer build [--until <step>]                         everything up to the editable timeline (no video is made)
  trailer export [--quality draft|looks|delivery] [--max-mb 20]   make the MP4 from the timeline as it stands
  trailer <step> [shot or segment ids...]                one step: ${STEPS.join(', ')}
  trailer beats                                          detect the music's beats; warns about off-beat cuts
  trailer calibrate                                      grab one screen frame to set capture.crop
  trailer shotlist [--force]                             write SHOTLIST.md from trailer.yaml (brief, times, action, hit)
  trailer backup                                         copy the Studio-side work (scenes, rigs, lighting, modules) into studio/
  trailer doctor                                         check ffmpeg, HyperFrames, Kokoro, Studio, Mimvox

  trailer audio import <folder> [--name <lib>] [--no-whisper] [--lang en]   measure a sound folder (SFX/VO/VOX/music)
  trailer audio find [words] [--role sfx|vo|vox|music] [--kind hit|boom|whoosh|riser|sting|ambience] [--max 2]
  trailer audio use <id> --project <dir>                 copy a sound into the project's assets, print the yaml line
  trailer sfx setup                                      install the recorded orchestra (CC0, about 1.4 GB to download) and its sound kit
  trailer sfx kit [--key Dm]                             render the kit again, in the key of your score
  trailer score                                          write this film's music again; also makes score.mid for GarageBand
  trailer garageband [--replace-music]                   guide.wav, cue sheet, and optional MIDI for GarageBand
  trailer garageband import <assets/bounce.wav> [--role music|stem] [--apply]  validate, then use your WAV
  trailer garageband stems <stems.json> [--apply]        batch import named full-length WAV bounces
  trailer garageband foley <assets/cue.wav> --at 1.32 [--apply]  place a short recorded cue

  trailer camera check [scene|scene.json]                what keeps a scene's camera flat (every scene when none is named)
  trailer camera plan <scene> [--hits 0.9,1.6:finisher] [--hero Hero] [--foe Boss]   film a fight: chase, cuts on the swing, finisher
                  [--film 3.4] [--from 0] [--energy 1] [--side 1|-1] [--as <name>] [--force] [--preview] [--dry]   saved as <scene>_cam
  trailer camera moves                                   camera moves for any shot (shots: camera: in trailer.yaml)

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

async function cameraCommand([sub, source]) {
  switch (sub) {
    case 'check': {
      const list = await checkScenes(source)
      for (const s of list) console.log(s.problems.length ? `! ${s.name}\n${s.problems.map(x => '    ' + x).join('\n')}` : `✓ ${s.name}`)
      break
    }
    case 'plan': {
      if (!source) throw new Error('trailer camera plan <scene> [--hits 0.9,1.6:finisher]')
      const n = (k, lo, hi) => { const v = num(flags[k]); if (flags[k] !== undefined && !(v >= lo && v <= hi)) throw new Error(`--${k} must be a number from ${lo} to ${hi}`); return v }
      const side = n('side', -1, 1)
      if (side === 0) throw new Error('--side must be 1 or -1')
      const r = await planCamera(source, { hero: flags.hero, foe: flags.foe, hits: flags.hits === undefined ? undefined : parseHits(flags.hits), side: side && Math.sign(side),
        energy: n('energy', 0.2, 2), film: n('film', 0.3, 60), from: n('from', 0, 600), as: flags.as, force: !!flags.force, dry: !!flags.dry, preview: !!flags.preview, log })
      for (const s of r.plan.shots) console.log(`  ${String(s.t).padEnd(7)} ${s.name}`)
      for (const x of r.notes) console.log(`  ! ${x}`)
      if (!r.saved) console.log(JSON.stringify(r.scene, null, 2))
      console.log(`${r.saved ? '✓ saved' : 'not saved:'} ${r.name}. In trailer.yaml: { source: scene, scene: ${r.name}, from: ${r.plan.from}, length: ${Math.floor(r.film * 100) / 100} }`)
      break
    }
    case 'moves':
      for (const [k, v] of Object.entries(MOVES)) console.log(`${k.padEnd(10)} ${v.about ?? v.label ?? v}`)
      console.log(`hits: [0.4, { at: 1.2, power: finisher }]   power: ${Object.keys(POWERS).join(', ')}`)
      break
    default:
      throw new Error('trailer camera check|plan|moves')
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
    case 'genres':
      for (const [k, g] of Object.entries(GENRES)) console.log(`${k.padEnd(14)} ${g.display} + ${g.font}, look ${g.look}, ${g.mood} music at ${g.bpm} bpm`)
      break
    case 'fonts':
      for (const f of VENDORED.filter(f => !flags.genre || f.genres.includes(flags.genre))) console.log(`${f.family.padEnd(24)} ${f.genres.join(', ').padEnd(26)} ${f.license}`)
      break
    case 'sfx': {
      if (rest[0] === 'setup') await orchestra.setup({ log })
      else if (rest[0] !== 'kit') throw new Error('trailer sfx setup|kit')
      const kit = await orchestra.buildKit({ key: tonic(flags.key), log })
      await sound.importLibrary(orchestra.KIT, { name: 'orchestra', transcribe: false, log })
      for (const [k, s] of Object.entries(kit)) console.log(`${k.padEnd(16)} ${s.kind.padEnd(9)} ${s.text}`)
      break
    }
    case 'score': {
      const p = await loadProject(dir)
      if (p.score?.engine !== 'orchestra') throw new Error('set score: { engine: orchestra } in trailer.yaml first')
      const f = await renderScore(p, { log, force: true })
      console.log(`✓ ${f}\n  open ${f.replace(/wav$/, 'mid')} in GarageBand to play the same notes with its instruments`)
      break
    }
    case 'garageband': {
      if (rest[0] === 'foley') {
        if (!rest[1] || flags.at === undefined || flags.at === true || (flags.apply !== undefined && flags.apply !== true)) throw new Error('trailer garageband foley <assets/cue.wav> --at <seconds> [--apply]')
        log(JSON.stringify(await placeGaragebandFoley(dir, rest[1], { at: Number(flags.at), apply: !!flags.apply }), null, 2))
        break
      }
      if (rest[0] === 'stems') {
        if (!rest[1] || (flags.apply !== undefined && flags.apply !== true)) throw new Error('trailer garageband stems <stems.json> [--apply]')
        const list = JSON.parse(await readFile(path.resolve(rest[1]), 'utf8'))
        log(JSON.stringify(await importGaragebandBatch(dir, list, { apply: !!flags.apply }), null, 2))
        break
      }
      if (rest[0] === 'import') {
        if (flags.apply !== undefined && flags.apply !== true) throw new Error('use --apply as a switch')
        const result = await importGarageband(dir, rest[1], { role: flags.role, apply: !!flags.apply })
        log(JSON.stringify(result, null, 2))
        break
      }
      if (rest.length) throw new Error('trailer garageband [import <assets/bounce.wav>]')
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      const r = await garagebandKit(p, await readVoices(p), { log, replaceMusic: !!flags['replace-music'] })
      console.log(`✓ ${r.dir}\n  guide.wav${r.midi ? ', score.mid' : ''}, cues.md: open cues.md for the steps. Export a WAV under assets/, then run:\n  trailer garageband import <assets/bounce.wav> --apply`)
      break
    }
    case 'new': {
      const target = path.resolve(rest[0] ?? 'my-trailer')
      if (await access(target).then(() => true, () => false)) throw new Error(`${target} already exists`)
      if (flags.preset !== undefined) {
        if (!['gameplay', 'rpg-3min'].includes(flags.preset) || flags.length !== undefined || flags.genre !== undefined) throw new Error('choose a fixed preset: gameplay (30s) or rpg-3min (3:00); omit --length and --genre')
        const from = path.join(STUDIO_ROOT, 'templates', flags.preset)
        const title = typeof flags.title === 'string' ? flags.title : 'My Roblox Game'
        await mkdir(target)
        await cp(path.join(from, 'SHOTLIST.md'), path.join(target, 'SHOTLIST.md'))
        await mkdir(path.join(target, 'assets', 'footage'), { recursive: true })
        const yaml = await readFile(path.join(from, 'trailer.yaml'), 'utf8')
        await writeFile(path.join(target, 'trailer.yaml'), yaml.replace(/^title:.*$/m, () => `title: ${JSON.stringify(title)}`), { flag: 'wx' })
        console.log(`✓ ${target}: ${flags.preset === 'rpg-3min' ? '3:00 RPG' : '30s gameplay'} cut; follow SHOTLIST.md, then run trailer release`)
        break
      }
      const kit = Object.keys(await orchestra.kitSounds()).length > 0
      const p = await createProject(target, { seconds: flags.length ?? 60, genre: flags.genre ?? 'cinematic', title: typeof flags.title === 'string' ? flags.title : 'My Game', kit })
      console.log(`✓ ${target}: ${p.duration}s, ${p.segments.length} segments, ${p.genre}${kit ? '' : '\n  sound effects are left out until you run: trailer sfx setup'}\n  edit trailer.yaml, then: trailer build --project ${path.relative(process.cwd(), target) || '.'}`)
      break
    }
    case 'studio': {
      const { startServer } = await import('../src/server.js')
      if (flags.projects === true || flags.project === true || flags.p === true) throw new Error('trailer studio [--projects <folder of projects>] [--project <folder with trailer.yaml>]')
      let projectsRoot = path.resolve(flags.projects ?? path.join(STUDIO_ROOT, 'projects')), project
      // --project <dir> opens one project from anywhere: its parent folder becomes the projects root.
      if ((flags.project ?? flags.p) !== undefined) {
        if (!(await access(path.join(dir, 'trailer.yaml')).then(() => true, () => false))) throw new Error(`${dir} has no trailer.yaml; for a folder of projects use --projects ${dir}`)
        if (flags.projects !== undefined && path.dirname(dir) !== projectsRoot) throw new Error(`${dir} is not inside ${projectsRoot}; pass --project or --projects, not both`)
        projectsRoot = path.dirname(dir)
        project = path.basename(dir)
        if (!/^[\w.-]+$/.test(project) || project.startsWith('.')) throw new Error(`rename the folder "${project}": project names use letters, digits, - _ . only`)
      }
      if (!(await access(projectsRoot).then(() => true, () => false))) throw new Error(`projects folder ${projectsRoot} does not exist`)
      await startServer({ port: Number(flags.port ?? 4180), projectsRoot, project, open: !flags['no-open'] })
      break
    }
    case 'review': {
      const { writeShotReview } = await import('../src/shot-review.js')
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      log(`✓ ${await writeShotReview(p)}`)
      break
    }
    case 'assets':
    case 'release': {
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      const inventory = await assetInventory(p)
      if (cmd === 'assets') {
        if (flags.json) console.log(JSON.stringify(inventory, null, 2))
        else for (const a of inventory) log(`${a.ready ? '✓' : '✗'} ${a.file} [${a.roles.join(', ')}] ← ${a.usedBy.join(', ')}`)
        if (inventory.some(a => !a.ready)) process.exitCode = 1
        break
      }
      const maxMB = flags['max-mb'] === undefined ? undefined : Number(flags['max-mb'])
      if (flags['max-mb'] === true || (maxMB !== undefined && !(maxMB >= 2 && maxMB <= 4000))) throw new Error('use --max-mb with a number from 2 to 4000')
      const { shotHealth } = await import('../src/shot-review.js')
      const issues = releaseIssues(p, inventory, { allowScenes: !!flags['capture-scenes'], useTimeline: !!flags.timeline, health: await shotHealth(p) })
      if (issues.length) throw new Error(issues.join('\n'))
      if (flags['garageband-only'] || flags['require-stems'] !== undefined) {
        if (flags.timeline) throw new Error('GarageBand-only release needs a fresh build to validate the actual audio sources; omit --timeline')
        if (flags['require-stems'] === true) throw new Error('provide the required names separated by commas')
        const { audioPreflight } = await import('../src/audio-preflight.js')
        const requiredStems = typeof flags['require-stems'] === 'string' ? flags['require-stems'].split(',').map(x => x.trim()).filter(Boolean) : []
        const audio = await audioPreflight(p, { enabled: true, requiredStems })
        for (const warning of audio.warnings) log(`! ${warning}`)
        if (audio.errors.length) throw new Error(audio.errors.join('\n'))
        log('✓ Authored WAV audio preflight passed')
      }
      if (!flags.timeline) await build(dir, { log })
      await runStep('export', dir, { p, log, quality: 'delivery', maxMB, strict: true })
      break
    }
    case 'bumper': {
      if (typeof flags['studio-name'] !== 'string') throw new Error('pass --studio-name "Your Studio"')
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      const { file, duration } = await renderBumper(flags['studio-name'], p.dir, { log })
      log(`✓ ${file} (${duration}s)\n  Picture only. Add your GarageBand foley as a separate layer.`)
      break
    }
    case 'animatic': {
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      log(`✓ ${await createAnimatic(p, { log })}`)
      break
    }
    case 'check': {
      if (!rest[0]) throw new Error('trailer check <video.mp4>')
      const r = await checkVideo(path.resolve(rest[0]), { log })
      console.log(r.issues.length ? `${r.issues.length} thing(s) to look at; then watch it muted and on a phone.` : '✓ no automatic issues; now watch it muted and on a phone.')
      break
    }
    case 'deliver': {
      const r = await deliver(rest[0], dir, { from: flags.from, fromSec: flags['from-sec'], length: flags.length, focus: flags.focus, force: !!flags.force, log })
      if (!r.ok) process.exitCode = 1
      break
    }
    case 'inspect': {
      if (!rest[0]) throw new Error('trailer inspect <video.mp4>')
      const maxMB = flags['max-mb'] === undefined ? undefined : Number(flags['max-mb'])
      if (flags['max-mb'] === true || (maxMB !== undefined && !(maxMB >= 2 && maxMB <= 4000))) throw new Error('use --max-mb with a number from 2 to 4000')
      const result = await verifyVideo(rest[0], { maxMB })
      log(`${result.width}×${result.height} · ${result.fps} fps · ${result.duration.toFixed(2)}s · ${(result.bytes / 1e6).toFixed(2)} MB · audio: ${result.audio ?? 'none'}`)
      if (result.errors.length) throw new Error(result.errors.join('\n'))
      break
    }
    case 'build':
      await build(dir, { log, until: flags.until, force: !!flags.force, reset: !!flags.reset })
      console.log('✓ the timeline is ready. Open it with "trailer studio" (tab Chỉnh sửa), then export with "trailer export".')
      break
    case 'export':
      await runStep('export', dir, { log, quality: flags.quality, maxMB: num(flags['max-mb']) })
      break
    case 'shotlist': {
      const { writeShotlist } = await import('../src/shotlist.js')
      const p = await loadProject(dir)
      if (p.errors.length) throw new Error(p.errors.join('\n'))
      const r = await writeShotlist(p, { force: !!flags.force })
      console.log(`✓ ${r.file}${r.handWritten ? ' (SHOTLIST.md is hand-written, so it was left alone; --force replaces it)' : ''}`)
      break
    }
    case 'backup': {
      const r = await backupStudio(await loadProject(dir), { log })
      console.log(`✓ ${r.scenes} scene(s) and ${r.files.length} Studio instance file(s) saved in ${r.dir}`)
      break
    }
    case 'calibrate': {
      const r = await calibrate(await loadProject(dir), log)
      console.log(`✓ ${r.file} (${r.size}). Open it, find the Studio viewport, and set capture.crop: [x, y, width, height] in trailer.yaml.`)
      break
    }
    case 'camera':
      await cameraCommand(rest)
      break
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
