import http from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, writeFile, readdir, stat, access, realpath, rename } from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { STUDIO_ROOT, HF_BIN } from './exec.js'
import { parseProject, clock, SCORE_FILE } from './spec.js'
import { MOVES } from './shot-camera.js'
import { build, runStep, projectStatus, STEPS } from './pipeline.js'
import { createProject } from './plan.js'
import { GENRES } from './genres.js'
import { LOOKS } from './looks.js'
import { FONTS_DIR, VENDORED, BUNDLED_FONTS } from './fonts.js'
import { QUALITIES } from './export.js'
import * as orchestra from './orchestra.js'
import { paths } from './paths.js'
import { speak } from './voice.js'
import { doctor } from './doctor.js'
import * as roblox from './roblox.js'
import * as anim from './anim.js'
import * as sound from './sound.js'
import * as music from './music.js'
import { watch } from 'node:fs'
import YAML from 'yaml'

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aif': 'audio/aiff', '.aiff': 'audio/aiff', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.srt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.mid': 'audio/midi' }
const exists = f => access(f).then(() => true, () => false)

export async function startServer({ port = 4180, projectsRoot, open = true } = {}) {
  const clients = new Set()
  let job = null
  const history = []
  const emit = (type, data) => {
    const msg = { type, data, t: Date.now() }
    if (type === 'log') { history.push(msg); if (history.length > 2000) history.shift() }
    for (const res of clients) res.write(`data: ${JSON.stringify(msg)}\n\n`)
  }
  let previewProc = null
  const allowedHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`])

  // Project names are folder names under projectsRoot; nothing outside it is reachable.
  const projectDir = name => {
    if (!name || !/^[\w.-]+$/.test(name) || name.startsWith('.')) throw Object.assign(new Error('bad project name'), { status: 400 })
    return path.join(projectsRoot, name)
  }
  // Resolve symlinks too: a link inside a project must not reach files outside it.
  const inside = async (root, rel) => {
    const realRoot = await realpath(root)
    const full = await realpath(path.resolve(root, rel))
    if (!full.startsWith(realRoot + path.sep)) throw Object.assign(new Error('path outside project'), { status: 400 })
    return full
  }
  const yamlPath = async name => {
    const dir = projectDir(name)
    const real = await realpath(dir)
    if (!real.startsWith((await realpath(projectsRoot)) + path.sep)) throw Object.assign(new Error('project outside the projects folder'), { status: 400 })
    return path.join(real, 'trailer.yaml')
  }

  async function body(req) {
    let s = ''
    for await (const c of req) { s += c; if (s.length > 5e6) throw new Error('body too large') }
    return s ? JSON.parse(s) : {}
  }

  function startJob(label, fn) {
    if (job) throw Object.assign(new Error(`busy: ${job.label} is running`), { status: 409 })
    job = { label, started: Date.now() }
    emit('job', { state: 'start', label })
    const log = line => emit('log', String(line))
    fn({ log, progress: d => emit('progress', d) })
      .then(r => emit('job', { state: 'done', label, result: r && typeof r === 'object' ? JSON.parse(JSON.stringify(r, (k, v) => (k === 'p' ? undefined : v))) : r }))
      .catch(e => { log(`✗ ${e.message}`); emit('job', { state: 'error', label, error: e.message }) })
      .finally(() => { job = null })
    return { started: label }
  }

  async function serveFile(req, res, file) {
    const s = await stat(file)
    if (!s.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' })
    const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/)
    if (range && (range[1] || range[2])) {
      // "bytes=-500" means the last 500 bytes.
      const start = range[1] ? Number(range[1]) : Math.max(0, s.size - Number(range[2]))
      const end = range[1] && range[2] ? Math.min(Number(range[2]), s.size - 1) : s.size - 1
      if (start > end || start >= s.size) {
        res.writeHead(416, { 'content-range': `bytes */${s.size}` })
        return res.end()
      }
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${s.size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 })
      createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res)
    } else {
      res.writeHead(200, { 'content-type': type, 'content-length': s.size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' })
      createReadStream(file).on('error', () => res.destroy()).pipe(res)
    }
  }

  const json = (res, code, v) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)) }

  // trailer.yaml written by someone else (Claude, an editor) is announced to the page with what changed.
  const seen = new Map() // target -> last text we know
  const watchers = new Map()
  async function saveYaml(name, target, text) {
    seen.set(target, text)
    await writeFile(target + '.tmp', text)
    await rename(target + '.tmp', target) // a build reading the file never sees half of it
  }
  function segmentNode(doc, id) {
    const seg = doc.get('segments')?.items?.find(it => YAML.isMap(it) && it.get('id') === id)
    if (!seg) throw Object.assign(new Error(`no segment "${id}"`), { status: 404 })
    return seg
  }
  async function editYaml(name, fn) {
    const target = await yamlPath(name)
    const text = await readFile(target, 'utf8')
    const doc = YAML.parseDocument(text)
    await fn(doc, parseProject(text, projectDir(name)))
    const next = keepFormatting(text, doc.toString({ lineWidth: 0 }))
    const parsed = parseProject(next, projectDir(name))
    if (parsed.errors.length) return { saved: false, errors: parsed.errors }
    await saveYaml(name, target, next)
    return { saved: true }
  }
  // The yaml library re-flows the whole file on write (comment columns, long flow maps). Put back the original
  // text everywhere except the top-level entries and segments whose value changed; if that splice would mean
  // something different from the library's output, use the library's output.
  function keepFormatting(before, after) {
    try {
      const A = YAML.parseDocument(before), B = YAML.parseDocument(after)
      const parts = d => {
        const out = []
        for (const pair of d.contents?.items ?? []) {
          const key = String(pair.key?.value ?? pair.key)
          if (key === 'segments' && YAML.isSeq(pair.value)) pair.value.items.forEach((it, i) => out.push(['seg:' + i, it.range[0], it.range[2], it]))
          else out.push(['key:' + key, pair.key.range[0], (pair.value ?? pair.key).range[2], pair.value])
        }
        return out
      }
      const pa = parts(A), pb = parts(B)
      if (pa.length !== pb.length || pa.some((p, i) => p[0] !== pb[i][0])) return after
      let text = before
      for (let i = pa.length - 1; i >= 0; i--) {
        const [, s, e, node] = pa[i], [, s2, e2, node2] = pb[i]
        if (JSON.stringify(node?.toJSON?.() ?? null) === JSON.stringify(node2?.toJSON?.() ?? null)) continue
        let piece = after.slice(s2, e2)
        if (!/\n$/.test(piece) && /\n$/.test(before.slice(s, e))) piece += '\n'
        text = text.slice(0, s) + piece + text.slice(e)
      }
      return JSON.stringify(YAML.parse(text)) === JSON.stringify(YAML.parse(after)) ? text : after
    } catch { return after }
  }
  function watchYaml(name, target, text) {
    if (!seen.has(target)) seen.set(target, text)
    if (watchers.has(target)) return
    let timer = null
    const w = watch(path.dirname(target), (event, file) => {
      if (file && file !== path.basename(target)) return
      clearTimeout(timer)
      timer = setTimeout(async () => {
        const now = await readFile(target, 'utf8').catch(() => null)
        if (now === null || now === seen.get(target)) return
        const before = seen.get(target)
        seen.set(target, now)
        emit('yaml-changed', { p: name, changes: yamlChanges(before, now, path.dirname(target)) })
      }, 250)
    })
    w.on('error', () => watchers.delete(target))
    watchers.set(target, w)
  }
  function yamlChanges(before, after, dir) {
    const a = parseProject(before ?? '', dir), b = parseProject(after, dir)
    const byId = list => new Map((list ?? []).map(s => [s.id, s]))
    const A = byId(a.segments), B = byId(b.segments), out = []
    for (const [id, s] of B) {
      const o = A.get(id)
      if (!o) { out.push({ id, what: 'thêm đoạn' }); continue }
      if ((o.vo?.text ?? '') !== (s.vo?.text ?? '')) out.push({ id, what: 'lời thoại' })
      if ((o.title?.text ?? '') !== (s.title?.text ?? '') || (o.title?.kicker ?? '') !== (s.title?.kicker ?? '')) out.push({ id, what: 'tiêu đề' })
      if (JSON.stringify(o.shots.map(x => [x.id, x.source, x.scene, x.file, x.length])) !== JSON.stringify(s.shots.map(x => [x.id, x.source, x.scene, x.file, x.length]))) out.push({ id, what: 'cảnh quay' })
      if (JSON.stringify(o.sfx) !== JSON.stringify(s.sfx)) out.push({ id, what: 'âm thanh' })
    }
    for (const id of A.keys()) if (!B.has(id)) out.push({ id, what: 'xoá đoạn' })
    if (!out.length) out.push({ id: null, what: 'cài đặt chung' })
    return out
  }
  const routes = {
    'GET /ts/api/anim': async q => {
      const cat = await anim.readCatalog()
      const num = k => (q.get(k) ? Number(q.get(k)) : undefined)
      const clips = anim.find(cat, { q: q.get('q') ?? '', tag: q.get('tag') || undefined, pack: q.get('pack') || undefined, maxLength: num('max'), limit: 300 })
      return { packs: Object.keys(cat.packs), tags: [...new Set(cat.clips.flatMap(c => c.tags))].sort(), total: cat.clips.length, style: anim.style(cat, { q: q.get('q') ?? '', tag: q.get('tag') || undefined, pack: q.get('pack') || undefined, maxLength: num('max') }), clips }
    },
    'GET /ts/api/projects': async () => {
      const names = (await readdir(projectsRoot, { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name)
      const list = []
      for (const name of names) if (await exists(path.join(projectsRoot, name, 'trailer.yaml'))) list.push(name)
      return { root: projectsRoot, projects: list, job: job?.label ?? null, steps: STEPS }
    },
    'POST /ts/api/projects': async (q, b) => {
      const dir = projectDir(b.name)
      if (await exists(dir)) throw Object.assign(new Error('a project with that name exists'), { status: 409 })
      const bad = message => Object.assign(new Error(message), { status: 400 })
      if (b.genre != null && !GENRES[b.genre]) throw bad('unknown genre')
      let seconds = 60
      try { if (b.length != null && b.length !== '') seconds = clock(b.length) } catch (e) { throw bad(e.message) }
      const kit = Object.keys(await orchestra.kitSounds()).length > 0
      const p = await createProject(dir, { title: String(b.title || b.name).slice(0, 80), seconds, genre: b.genre ?? 'cinematic', kit }).catch(e => { throw bad(e.message) })
      return { created: b.name, duration: p.duration }
    },
    // What a film can look and sound like: genres with their defaults, colour looks, title fonts.
    'GET /ts/api/style': async () => ({
      genres: Object.entries(GENRES).map(([id, g]) => ({ id, label: g.label, display: g.display, font: g.font, alts: g.alts, color: g.color, look: g.look, letterbox: g.letterbox ?? false })),
      looks: Object.entries(LOOKS).map(([id, l]) => ({ id, label: l.label })),
      fonts: [...VENDORED.map(f => ({ family: f.family, genres: f.genres, caps: f.caps, url: '/ts/fonts/' + encodeURIComponent(f.file) })), ...BUNDLED_FONTS.map(family => ({ family, genres: [], caps: true, url: null }))],
      orchestra: !!(await orchestra.installed()) && Object.keys(await orchestra.kitSounds()).length > 0,
    }),
    'PUT /ts/api/style': async (q, b) => editYaml(b.p, doc => {
      // New top-level keys go above the segments, where a person would look for them.
      const set = (key, value) => {
        if (doc.has(key)) { doc.set(key, value); return }
        const items = doc.contents.items, at = items.findIndex(x => String(x.key?.value ?? x.key) === 'segments')
        items.splice(at < 0 ? items.length : at, 0, doc.createPair(key, value))
      }
      const g = GENRES[b.genre]
      if ('genre' in b) { if (!g) throw Object.assign(new Error('unknown genre'), { status: 400 }); set('genre', b.genre) }
      if ('length' in b) { if (b.length) set('length', clock(b.length)); else doc.delete('length') }
      if ('look' in b) set('look', String(b.look))
      if ('letterbox' in b) set('letterbox', b.letterbox ? Number(b.letterbox) : false)
      const brand = Object.entries({ display: b.display, font: b.font, color: b.color }).filter(([, v]) => v)
      if (brand.length && !YAML.isMap(doc.get('brand', true))) set('brand', doc.createNode({}))
      for (const [k, v] of brand) doc.setIn(['brand', k], String(v))
      const own = doc.getIn(['score', 'engine']) === 'orchestra'
      if (b.orchestra || (g && own)) {
        const genre = g ?? GENRES[doc.get('genre')] ?? GENRES.cinematic
        set('score', doc.createNode({ engine: 'orchestra', mood: genre.mood, key: genre.mood === 'warm' ? 'D' : genre.key, bpm: doc.getIn(['score', 'bpm']) ?? doc.getIn(['music', 'bpm']) ?? genre.bpm, // kept: lengths may be written in beats
           ...(genre.battle ? { battle: true } : {}), seed: Number(doc.getIn(['score', 'seed'])) || 0 }, { flow: true }))
        if (b.orchestra) doc.deleteIn(['music', 'file'])
      }
      if ('seed' in b) doc.setIn(['score', 'seed'], Math.trunc(Number(b.seed)))
    }),
    'GET /ts/api/project': async q => {
      const s = await projectStatus(projectDir(q.get('p')))
      const target = await yamlPath(q.get('p'))
      const yaml = await readFile(target, 'utf8')
      watchYaml(q.get('p'), target, yaml)
      return { ...s, name: q.get('p'), yaml, cameraMoves: MOVES }
    },
    // Plain-field edits for one segment (voice line, title, kicker, sound effects), written through the YAML
    // document so comments stay. Everything is re-validated by parseProject before the file is replaced.
    'PUT /ts/api/segment': async (q, b) => editYaml(b.p, (doc, current) => {
      const seg = segmentNode(doc, b.id)
      // shots: [{ id, camera }], only the ones whose camera changed. null takes the camera off.
      if ('shots' in b) {
        if (!Array.isArray(b.shots)) throw Object.assign(new Error('shots must be a list'), { status: 400 })
        for (const { id, camera } of b.shots) {
          const node = seg.get('shots')?.items?.[current.segments.find(x => x.id === b.id)?.shots.findIndex(x => x.id === id)]
          if (!YAML.isMap(node)) throw Object.assign(new Error(`no shot "${id}"`), { status: 404 })
          if (!camera) { node.delete('camera'); continue }
          const was = node.toJSON().camera
          node.set('camera', doc.createNode({ ...(was && typeof was === 'object' ? was : {}), move: String(camera.move), hits: camera.hits ?? [] }, { flow: true }))
        }
      }
      const setText = (key, value, extra = {}) => {
        const node = seg.get(key, true)
        if (value == null || value === '') { seg.delete(key); return }
        const keep = Object.fromEntries(Object.entries(extra).filter(([, v]) => v != null && v !== ''))
        if (YAML.isMap(node)) { node.set('text', String(value)); for (const k of Object.keys(extra)) k in keep ? node.set(k, keep[k]) : node.delete(k) }
        else seg.set(key, doc.createNode({ text: String(value), ...keep }))
      }
      if ('vo' in b) setText('vo', b.vo)
      if ('title' in b) setText('title', b.title, 'kicker' in b ? { kicker: b.kicker } : {})
      if ('sfx' in b) {
        if (!Array.isArray(b.sfx)) throw Object.assign(new Error('sfx must be a list'), { status: 400 })
        const list = b.sfx.map(f => ({ ...(f.kit ? { kit: String(f.kit), ...(f.align && f.align !== 'hit' ? { align: String(f.align) } : {}) } : { file: String(f.file), ...(f.align && f.align !== 'start' ? { align: String(f.align) } : {}) }), at: Number(f.at) || 0, ...(f.volume != null && f.volume !== 1 ? { volume: Number(f.volume) } : {}) }))
        if (list.length) seg.set('sfx', doc.createNode(list, { flow: false })); else seg.delete('sfx')
      }
    }),
    'GET /ts/api/audio': async q => {
      const cat = await sound.readLibrary()
      const num = k => (q.get(k) ? Number(q.get(k)) : undefined)
      const list = sound.findSounds(cat, { q: q.get('q') ?? '', role: q.get('role') || undefined, kind: q.get('kind') || undefined, max: num('max'), limit: 300 })
      return { total: cat.sounds.length, libraries: Object.keys(cat.libraries), sounds: list.map(({ file, size, mtime, ...s }) => ({ ...s, url: '/ts/lib/audio/' + encodeURIComponent(s.id) })) }
    },
    // Copies a library sound into the project and, when asked, wires it in: music becomes music.file, anything
    // else is added to one segment's sfx so its loudest moment lands at the segment's title hit (or its start).
    'POST /ts/api/audio/use': async (q, b) => {
      const r = await sound.useSound(await sound.readLibrary(), b.id, projectDir(b.p))
      const s = r.sound
      const out = { rel: r.rel, peakAt: s.peakAt, role: s.role }
      if (s.role === 'music' && b.asMusic) {
        Object.assign(out, await editYaml(b.p, doc => {
          if (!YAML.isMap(doc.get('music', true))) doc.set('music', doc.createNode({ file: r.rel, volume: 1, offset: 0 }))
          else doc.setIn(['music', 'file'], r.rel)
          if (s.bpm) doc.setIn(['music', 'bpm'], s.bpm)
        }), { added: 'music' })
      } else if (b.segment) {
        Object.assign(out, await editYaml(b.p, (doc, current) => {
          const seg = segmentNode(doc, b.segment)
          const parsed = current.segments.find(x => x.id === b.segment)
          const hit = parsed?.title?.at ?? 0
          const at = Math.max(0, Math.round((hit - s.peakAt) * 100) / 100)
          const list = seg.get('sfx', true)
          const item = doc.createNode({ file: r.rel, at })
          if (YAML.isSeq(list)) list.add(item); else seg.set('sfx', doc.createNode([{ file: r.rel, at }], { flow: false }))
          out.at = at
        }), { added: 'segment' })
      }
      return out
    },
    'POST /ts/api/anim/stage': async (q, b) => {
      const ids = (Array.isArray(b.ids) ? b.ids : [b.ids]).map(String)
      return startJob(`anim stage ${ids.join(', ')}`, ({ log }) => anim.stage(ids, { rig: String(b.rig ?? ''), log }))
    },
    'GET /ts/api/music': async q => {
      const p = parseProject(await readFile(await yamlPath(q.get('p')), 'utf8'), projectDir(q.get('p')))
      if (p.errors.length) throw Object.assign(new Error(p.errors[0]), { status: 400 })
      return { brief: music.brief(p), markdown: music.briefMarkdown(p), engine: p.score?.engine ?? 'suno', seed: p.score?.seed ?? 6, file: p.music?.generated ? null : p.music?.file ?? null, written: await exists(path.join(p.dir, SCORE_FILE)), orchestra: !!(await orchestra.installed()) }
    },
    'POST /ts/api/music/generate': async (q, b) => {
      const dir = projectDir(b.p)
      const p = parseProject(await readFile(await yamlPath(b.p), 'utf8'), dir)
      return startJob(`music ${b.p}`, ({ log }) => music.generate(p, { takes: Math.max(1, Math.min(4, Number(b.takes) || 2)), log }))
    },
    'PUT /ts/api/project/yaml': async (q, b) => {
      const dir = projectDir(q.get('p'))
      const parsed = parseProject(b.yaml, dir)
      if (parsed.errors.length && !b.force) return { saved: false, errors: parsed.errors }
      // Write then rename, so a build reading the file never sees half of it.
      await saveYaml(q.get('p'), await yamlPath(q.get('p')), b.yaml)
      return { saved: true, errors: parsed.errors }
    },
    'POST /ts/api/run': async (q, b) => {
      const dir = projectDir(b.p)
      if (b.step === 'export') {
        // The timeline as it stands becomes a video. Nothing is rebuilt first, so hand edits are exactly what comes out.
        const quality = b.quality ?? 'looks', maxMB = b.maxMB == null || b.maxMB === '' ? undefined : Number(b.maxMB)
        if (!QUALITIES.includes(quality) || (maxMB !== undefined && !(maxMB >= 2 && maxMB <= 4000))) throw Object.assign(new Error('bad export settings'), { status: 400 })
        return startJob(`export ${b.p}`, ({ log, progress }) => runStep('export', dir, { quality, maxMB, log, progress }))
      }
      const opts = { force: !!b.force, only: b.only ?? [], reset: b.reset === true }
      if (b.step === 'build') return startJob(`build ${b.p}`, ({ log, progress }) => build(dir, { ...opts, log, progress, until: b.until }))
      if (!STEPS.includes(b.step)) throw Object.assign(new Error('unknown step'), { status: 400 })
      return startJob(`${b.step} ${b.p}`, ({ log, progress }) => runStep(b.step, dir, { ...opts, log, progress }))
    },
    'POST /ts/api/voice/try': async (q, b) => {
      const dir = projectDir(b.p)
      const text = await readFile(await yamlPath(b.p), 'utf8')
      const p = parseProject(text, dir)
      const line = await speak(b.text, { ...p.voice, ...(b.voice ? { voice: b.voice } : {}), ...(b.engine ? { engine: b.engine } : {}) }, path.join(paths(p).voice, 'try'), () => {})
      return { ...line, url: `/files/${b.p}/${path.relative(dir, line.file)}` }
    },
    'GET /ts/api/roblox': async () => roblox.status(),
    'GET /ts/api/doctor': async q => ({ checks: await doctor(projectDir(q.get('p') ?? 'demo')) }),
    'POST /ts/api/preview': async (q, b) => {
      const dir = projectDir(b.p)
      const p = parseProject(await readFile(await yamlPath(b.p), 'utf8'), dir)
      const hf = paths(p).hf
      if (!(await exists(path.join(hf, 'index.html')))) throw Object.assign(new Error('run Compose (or Build) first'), { status: 400 })
      if (!(previewProc && previewProc.exitCode === null && previewFor === hf && (await hfAlive()))) {
        previewProc?.kill()
        previewFor = hf
        previewProc = spawn(HF_BIN, ['preview', hf, '--port', String(hfPort), '--no-open', '--foreground', '--force-new'], { stdio: 'ignore' })
        const until = Date.now() + 25_000
        while (!(await hfAlive())) {
          if (previewProc.exitCode !== null) throw new Error('HyperFrames Studio stopped while starting')
          if (Date.now() > until) throw new Error(`HyperFrames Studio did not start within 25 s (is port ${hfPort} taken? npx hyperframes preview --kill-all)`)
          await new Promise(r => setTimeout(r, 400))
        }
      }
      return { url: '/hf/#project/' + encodeURIComponent(path.basename(hf)), direct: `http://localhost:${hfPort}` }
    },
  }

  const hfPort = port + 1
  let previewFor = null
  // True when HyperFrames Studio answers on hfPort and serves this project's hf folder (any project when hf is omitted).
  const hfAlive = (hf = previewFor) => new Promise(resolve => {
    const r = http.get({ host: '127.0.0.1', port: hfPort, path: '/api/projects', timeout: 1500 }, res => {
      let text = ''
      res.on('data', c => (text += c))
      res.on('end', () => {
        try { resolve(res.statusCode === 200 && (!hf || JSON.parse(text).projects.some(x => path.resolve(x.dir) === path.resolve(hf)))) } catch { resolve(false) }
      })
    })
    r.on('error', () => resolve(false))
    r.on('timeout', () => { r.destroy(); resolve(false) })
  })
  const uiFiles = new Set((await readdir(path.join(STUDIO_ROOT, 'ui'))).map(f => '/' + f))
  const isUiFile = async p => p === '/' || uiFiles.has(p)
  function proxyToHF(req, res, target) {
    const headers = { ...req.headers, host: `127.0.0.1:${hfPort}` }
    // The preview runs in a sandboxed frame (Origin: null); that origin passes through so CORS answers match it.
    if (headers.origin && headers.origin !== 'null') headers.origin = `http://127.0.0.1:${hfPort}`
    if (headers.referer) headers.referer = headers.referer.replace(/^https?:\/\/[^/]+(\/hf(?=\/|$))?/, `http://127.0.0.1:${hfPort}`)
    const up = http.request({ host: '127.0.0.1', port: hfPort, method: req.method, path: target, headers }, r => {
      const h = { ...r.headers }
      if (h.location) h.location = h.location.replace(new RegExp(`^https?://(127\\.0\\.0\\.1|localhost):${hfPort}`), '')
      res.writeHead(r.statusCode ?? 502, h)
      r.pipe(res)
    })
    up.on('error', () => { if (!res.headersSent) json(res, 502, { error: 'HyperFrames Studio is not running: open the Edit view first' }); else res.end() })
    res.on('close', () => { if (!res.writableFinished) up.destroy() })
    req.pipe(up)
  }
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    try {
      // Only this origin may call the API: exact Host, and for changes a JSON body from our own page.
      if (!allowedHosts.has(req.headers.host ?? '')) return json(res, 403, { error: 'local only' })
      // A CORS preflight from HyperFrames' sandboxed preview frame (Origin: null) changes nothing; let HF answer it.
      const hfPreflight = req.method === 'OPTIONS' && !url.pathname.startsWith('/ts/') && !url.pathname.startsWith('/files/')
      if (req.method !== 'GET' && req.method !== 'HEAD' && !hfPreflight) {
        const origin = req.headers.origin
        if (origin && !allowedHosts.has(origin.replace(/^https?:\/\//, ''))) return json(res, 403, { error: 'cross-origin request refused' })
        if (url.pathname.startsWith('/ts/') && !String(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 415, { error: 'send JSON' })
      }
      // HyperFrames Studio, same origin as this page so it can be embedded: /hf/ is its page, and its own
      // absolute paths (/api, /assets, /icons, /favicon.svg) are forwarded when they are not ours.
      if (url.pathname === '/hf' || url.pathname.startsWith('/hf/')) return proxyToHF(req, res, (url.pathname.slice(3) || '/') + url.search)
      if (!url.pathname.startsWith('/ts/') && !url.pathname.startsWith('/files/') && !(await isUiFile(url.pathname))) return proxyToHF(req, res, url.pathname + url.search)
      if (url.pathname === '/ts/api/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' })
        res.write(`data: ${JSON.stringify({ type: 'hello', data: { job: job?.label ?? null, history: history.slice(-300) } })}\n\n`)
        clients.add(res)
        req.on('close', () => clients.delete(res))
        return
      }
      const route = routes[`${req.method} ${url.pathname}`]
      if (route) return json(res, 200, await route(url.searchParams, req.method === 'GET' ? {} : await body(req)))
      if (url.pathname.startsWith('/ts/lib/audio/')) {
        const id = decodeURIComponent(url.pathname.slice('/ts/lib/audio/'.length))
        const s = (await sound.readLibrary()).sounds.find(x => x.id === id)
        if (!s) return json(res, 404, { error: 'not found' })
        return await serveFile(req, res, s.file)
      }
      if (url.pathname.startsWith('/ts/fonts/')) return await serveFile(req, res, await inside(FONTS_DIR, decodeURIComponent(url.pathname.slice('/ts/fonts/'.length))))
      if (url.pathname.startsWith('/files/')) {
        const [, , name, ...rest] = url.pathname.split('/')
        return await serveFile(req, res, await inside(projectDir(name), decodeURIComponent(rest.join('/'))))
      }
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
      return await serveFile(req, res, await inside(path.join(STUDIO_ROOT, 'ui'), rel))
    } catch (e) {
      if (e.code === 'ENOENT') return json(res, 404, { error: 'not found' })
      return json(res, e.status ?? 500, { error: e.message })
    }
  })
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve))
  const link = `http://localhost:${port}`
  console.log(`Trailer Studio: ${link}  (projects: ${projectsRoot})`)
  if (open) spawn('open', [link], { stdio: 'ignore' }).on('error', () => {})
  const stop = () => { previewProc?.kill(); for (const w of watchers.values()) w.close(); roblox.closeAll(); process.exit(0) }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  return server
}
