import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdtemp, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseDocument } from 'yaml'
import { renderStemWindow } from './garageband-audition.js'
import { projectFile } from './garageband-import.js'
import { run } from './exec.js'
import { AUDIO_CLIP_ROLES, parseProject } from './spec.js'

const revisionOf = text => createHash('sha256').update(text).digest('hex')
const round = n => +n.toFixed(6)
const normalizeName = name => name.trim().normalize('NFC')
const fold = name => normalizeName(name).toLowerCase()
const stemId = i => `stem:${i}`
const labelOf = s => s.label ?? s.name ?? path.parse(s.file).name
const gains = volume => volume === 0 ? null : +(20 * Math.log10(volume)).toFixed(2)
const patchKeys = ['name', 'at', 'from', 'duration', 'gainDb', 'muted', 'role']
const own = (obj, key) => Object.hasOwn(obj, key)
const MAX_PENDING = 32
const TTL = 20 * 60 * 1000
function shape(obj, keys, why) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => !keys.includes(k))) throw new Error(why)
}
function num(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${name} must be between ${min} and ${max}`)
  return value
}
function setPatch(input, old = {}) {
  const next = { ...old }
  if (own(input, 'name')) {
    if (typeof input.name !== 'string' || !normalizeName(input.name) || [...normalizeName(input.name)].length > 64 || /[\u0000-\u001f\u007f]/u.test(input.name)) {
      throw new Error('name must contain 1–64 printable characters')
    }
    next.name = normalizeName(input.name)
    if (own(old, 'label')) next.label = next.name
  }
  for (const [key, target, min] of [['at', 'at', 0], ['from', 'offset', 0], ['duration', 'duration', 0.021]]) {
    if (own(input, key)) next[target] = round(num(input[key], key, min, Number.MAX_SAFE_INTEGER))
  }
  if (own(input, 'gainDb')) next.volume = +(10 ** (num(input.gainDb, 'gainDb', -60, 12) / 20)).toFixed(6)
  if (own(input, 'muted')) {
    if (typeof input.muted !== 'boolean') throw new Error('muted must be boolean')
    next.mute = input.muted
  }
  if (own(input, 'role')) {
    if (!AUDIO_CLIP_ROLES.includes(input.role)) throw new Error(`role must be one of ${AUDIO_CLIP_ROLES.join(', ')}`)
    next.role = input.role
  }
  return next
}

async function signature(root, ref) {
  const file = await projectFile(root, ref)
  const s = await lstat(file, { bigint: true })
  if (!s.isFile() || s.isSymbolicLink()) throw new Error('use a regular WAV inside the project')
  return [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(':')
}
async function bounce(root, ref) {
  if (typeof ref !== 'string' || !/\.wav$/i.test(ref) || path.isAbsolute(ref) ||
    ref.includes('\\') || ref.split('/').some(p => p === '..') || !/^(assets|audio)\//.test(ref)) {
    throw new Error('use a relative WAV under this project’s assets/ or audio/ folder')
  }
  const file = await projectFile(root, ref)
  const stat = await signature(root, ref)
  const { out } = await run('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'wav', '-show_entries',
    'format=duration:stream=codec_type,codec_name,sample_rate,channels,duration_ts,time_base', '-of', 'json', file], { quiet: true })
  const { streams, format } = JSON.parse(out), a = streams?.[0], duration = Number(format?.duration)
  if (streams?.length !== 1 || a?.codec_type !== 'audio' || !a.codec_name?.startsWith('pcm_') ||
    ![44100, 48000].includes(Number(a.sample_rate)) || ![1, 2].includes(a.channels) || !(duration > 0)) {
    throw new Error('expected a mono or stereo PCM WAV at 44.1 or 48 kHz')
  }
  if (await signature(root, ref) !== stat) throw new Error('WAV changed during inspection; preview again')
  const sampleRate = Number(a.sample_rate)
  const frames = a.time_base === '1/' + sampleRate && Number.isSafeInteger(a.duration_ts) ? a.duration_ts : null
  return { file: path.relative(root, file).split(path.sep).join('/'), duration: frames == null ? duration : frames / sampleRate, stat, sampleRate, frames }
}

function clip(stem, index, media, cut, strict = false) {
  const at = stem.at ?? 0, from = stem.offset ?? 0
  const room = Math.min(media.duration - from, cut - at)
  const duration = stem.duration ?? room
  if (strict && (!(room >= 0.021) || duration > room + 0.000001)) {
    throw new Error(`${labelOf(stem)}: selected range exceeds the WAV or the cut; set a shorter duration, earlier at, or smaller from`)
  }
  const played = round(Math.max(0, Math.min(duration, room)))
  const volume = stem.volume ?? 1
  return { id: stemId(index), editable: true, name: labelOf(stem), role: stem.role ?? 'stem', file: media.file,
    at, from, duration: played, end: round(at + played), sourceDuration: media.duration, volume,
    gainDb: gains(volume), muted: stem.mute === true }
}

async function editState(root) {
  const spec = await projectFile(root, 'trailer.yaml')
  const original = await readFile(spec, 'utf8'), project = parseProject(original, root)
  if (project.errors.length) throw new Error(project.errors.join('; '))
  return { original, revision: revisionOf(original), project, spec }
}

export function garagebandClips(root) {
  const pending = new Map()
  const prune = () => {
    for (const [id, plan] of pending) if (Date.now() - plan.created > TTL) pending.delete(id)
  }

  const api = {
    async list(args = {}) {
      shape(args, [], 'list takes no arguments')
      const { revision, project: p } = await editState(root)
      const clips = []
      for (const [i, stem] of p.stems.entries()) {
        try { clips.push(clip(stem, i, await bounce(root, stem.file), p.duration)) }
        catch (error) {
          clips.push({ id: stemId(i), editable: false, name: labelOf(stem), role: stem.role ?? 'stem',
            file: stem.file, at: stem.at ?? 0, from: stem.offset ?? 0, volume: stem.volume,
            gainDb: gains(stem.volume), muted: stem.mute === true, warning: error.message.split('\n')[0] })
        }
      }
      if (p.music?.file) clips.push({ id: 'music', editable: false, name: 'Master music', role: 'music', file: p.music.file,
        at: 0, from: p.music.offset, volume: p.music.volume, gainDb: gains(p.music.volume), muted: p.music.volume === 0 })
      for (const segment of p.segments) for (const [i, fx] of segment.sfx.entries()) clips.push({
        id: `sfx:${segment.id}:${i}`, editable: false, name: fx.kit ?? path.basename(fx.file ?? ''),
        role: 'sfx', ...(fx.file ? { file: fx.file } : {}), at: round(segment.start + fx.at),
        timing: fx.align === 'hit' ? 'hit cue' : 'clip start', volume: fx.volume, gainDb: gains(fx.volume), muted: fx.volume === 0
      })
      return { revision, duration: p.duration, clips, scope: 'trailer.yaml; hand edits in HyperFrames are not read or overwritten' }
    },

    async previewStemSet(args) {
      shape(args, ['revision', 'at', 'from', 'duration', 'stems'], 'unknown stem set fields')
      if (!Array.isArray(args.stems) || !args.stems.length || args.stems.length > 16) throw new Error('provide 1–16 named stems')
      const add = args.stems.map(lane => {
        shape(lane, ['file', 'name', 'role', 'gainDb', 'muted'], 'each stem has a name, file and optional gainDb, muted, role; specify timing once')
        return { role: 'music', ...lane, at: args.at ?? 0,
          ...(own(args, 'from') ? { from: args.from } : {}), ...(own(args, 'duration') ? { duration: args.duration } : {}) }
      })
      return api.preview({ revision: args.revision, add }, true)
    },

    async audition(args) {
      shape(args, ['revision', 'previewId', 'start', 'duration', 'ids'], 'unknown audition fields')
      prune()
      const state = await editState(root)
      if (args.revision !== state.revision) throw new Error('stale or missing revision; list clips and preview again')
      const plan = own(args, 'previewId') ? pending.get(args.previewId) : null
      if (own(args, 'previewId') && (!plan || plan.revision !== state.revision)) throw new Error('preview not found or stale; preview again')
      const p = plan ? parseProject(plan.next, root) : state.project
      const start = num(args.start ?? 0, 'start', 0, p.duration)
      const duration = num(args.duration ?? Math.min(10, p.duration-start), 'duration', 0.021, 60)
      if (start + duration > p.duration + 0.000001) throw new Error('audition extends past end of cut')
      const all = p.stems.map((_, i) => stemId(i))
      const ids = own(args, 'ids') ? args.ids : all
      if (!Array.isArray(ids) || !ids.length || ids.length > 16 || new Set(ids).size !== ids.length || ids.some(id => !all.includes(id))) {
        throw new Error('select 1–16 distinct stem IDs from list or preview')
      }
      const signatures = new Map(plan?.sources ?? [])
      const recheck = async () => {
        if ((await editState(root)).revision !== state.revision) throw new Error('trailer.yaml changed; list again')
        for (const [file, stat] of signatures) if (await signature(root, file) !== stat) throw new Error('WAV changed; preview again')
      }
      await recheck()
      const regions = []
      for (const id of ids) {
        const i = Number(id.slice(5)), s = p.stems[i], b = await bounce(root, s.file)
        if (signatures.has(b.file) && signatures.get(b.file) !== b.stat) throw new Error('WAV changed; preview again')
        signatures.set(b.file, b.stat)
        const c = clip(s, i, b, p.duration), a = Math.max(start, c.at), z = Math.min(start+duration, c.end)
        if (!c.muted && c.volume > 0 && z > a) regions.push({ id, name:c.name, file:b.file, volume:c.volume, sourceStart:c.from+a-c.at, length:z-a, delay:a-start })
      }
      const output = await renderStemWindow(root, regions, duration, recheck)
      return { ...output, start, duration, end:round(start+duration), applied:false, revision:state.revision, staged:!!plan,
        lanes: regions.map(r => ({ id:r.id, name:r.name })), scope:'exported stem lanes only; no master, effects, or native GarageBand mix' }
    },

    async preview(args, sameRange = false) {
      shape(args, ['revision', 'id', 'patch', 'remove', 'add'], 'provide revision and either add, id + patch, or id + remove:true')
      const { original, revision, project: p } = await editState(root)
      if (args.revision !== revision) throw new Error('stale or missing revision; list clips again')
      const adding = own(args, 'add')
      const removing = own(args, 'remove')
      if (adding ? own(args, 'id') || own(args, 'patch') || removing :
        !own(args, 'id') || (removing ? args.remove !== true || own(args, 'patch') : !own(args, 'patch'))) {
        throw new Error('choose add, id + patch, or id + remove:true')
      }
      const doc = parseDocument(original), raw = doc.toJS().stems ?? [], changes = [], sources = new Map()
      const normalizePath = ref => path.resolve(root, ref)
      function unique(next, index) {
        for (const [j, st] of raw.entries()) {
          if (index === j) continue
          const rawStem = typeof st === 'string' ? { file: st } : st
          if (normalizePath(rawStem.file) === normalizePath(next.file)) throw new Error(`${next.file} is already on another lane`)
          if (fold(labelOf(rawStem)) === fold(labelOf(next)) || rawStem.name && next.name && fold(rawStem.name) === fold(next.name)) {
            throw new Error(`duplicate clip name: ${labelOf(next)}`)
          }
        }
        if (p.music?.file && normalizePath(p.music.file) === normalizePath(next.file)) {
          throw new Error('same WAV is already master music; do not layer it over its own stem')
        }
      }
      let alignment
      if (adding) {
        if (!Array.isArray(args.add) || !args.add.length || args.add.length > 16) throw new Error('add takes 1–16 named clip entries')
        if (!doc.get('stems', true)) doc.set('stems', doc.createNode([]))
        for (const item of args.add) {
          shape(item, ['file', ...patchKeys], 'invalid new clip fields')
          if (!own(item, 'name')) throw new Error('name is required for new clips')
          const media = await bounce(root, item.file)
          const index = raw.length, next = setPatch(item, { file: media.file, volume: 1 })
          if (sameRange) {
            if (media.frames == null) throw new Error('sample count unavailable; re-export as PCM WAV')
            if (alignment && (alignment.sampleRate !== media.sampleRate || alignment.sampleFrames !== media.frames)) {
              throw new Error('stem WAVs must have identical sample rate and frame count; export the same cycle range or pad only a verified tail')
            }
            alignment = { sampleRate: media.sampleRate, sampleFrames: media.frames, sourceDuration: media.duration }
            if (!own(next, 'duration') && media.duration - (next.offset ?? 0) > p.duration - (next.at ?? 0) + 0.000001) {
              throw new Error('stem set does not fit this cut; specify duration explicitly to trim all lanes')
            }
          }
          unique(next, index)
          const after = clip(next, index, media, p.duration, true)
          doc.addIn(['stems'], doc.createNode(next)); raw.push(next)
          sources.set(media.file, media.stat); changes.push({ before: null, after })
        }
      } else if (removing) {
        const match = typeof args.id === 'string' && args.id.match(/^stem:(0|[1-9]\d*)$/), i = match && Number(match[1])
        if (!match || !p.stems[i]) throw new Error('choose an existing stem ID')
        const s = p.stems[i]
        // Removal is an edit to the layout only; an offline source can still be removed.
        doc.deleteIn(['stems', i])
        changes.push({ before: { id: args.id, name: labelOf(s), file: s.file }, after: null })
      } else {
        shape(args.patch, patchKeys, 'unsupported clip edit fields')
        if (!Object.keys(args.patch).length) throw new Error('set at least one clip field')
        const match = typeof args.id === 'string' && args.id.match(/^stem:(0|[1-9]\d*)$/), i = match && Number(match[1])
        if (!match || !p.stems[i]) throw new Error('choose an editable stem ID from garageband_list_clips')
        const st = p.stems[i], current = raw[i], media = await bounce(root, st.file)
        const before = clip(st, i, media, p.duration)
        const next = setPatch(args.patch, typeof current === 'string' ? { file: current } : current)
        // Moving or slipping keeps the reviewed clip length unless the user explicitly trims.
        if (!own(args.patch, 'duration') && (own(args.patch, 'at') || own(args.patch, 'from'))) next.duration = before.duration
        if (own(args.patch, 'name')) unique(next, i)
        const after = clip(next, i, media, p.duration, true)
        if (JSON.stringify(before) === JSON.stringify(after)) return { revision, changes: [{ before, after }], applied: false, unchanged: true }
        if (typeof current === 'string') doc.setIn(['stems', i], doc.createNode(next))
        else for (const [field, value] of Object.entries(next)) if (current[field] !== value) doc.setIn(['stems', i, field], value)
        sources.set(media.file, media.stat); changes.push({ before, after })
      }
      const next = doc.toString(), issues = parseProject(next, root).errors
      if (issues.length) throw new Error(issues.join('; '))
      prune()
      while (pending.size >= MAX_PENDING) pending.delete(pending.keys().next().value)
      const previewId = randomUUID()
      pending.set(previewId, { created: Date.now(), revision, original, next, changes, sources })
      return { previewId, revision, expiresInSeconds: TTL / 1000, changes, ...(alignment ? { alignment } : {}), applied: false }
    },

    async apply(args) {
      shape(args, ['previewId', 'revision'], 'apply takes only previewId and revision')
      prune()
      const plan = pending.get(args.previewId)
      if (!plan || args.revision !== plan.revision) throw new Error('preview not found, expired, or revision differs; preview again')
      const lockPath = path.join(root, '.garageband-import.lock')
      let lock, work
      try { lock = await open(lockPath, 'wx', 0o600) }
      catch (e) {
        if (e.code === 'EEXIST') throw new Error('GarageBand import is locked; retry when it finishes')
        throw e
      }
      try {
        const state = await editState(root)
        if (state.revision !== plan.revision) throw new Error('trailer.yaml changed; list and preview again')
        for (const [file, stat] of plan.sources) if (await signature(root, file) !== stat) throw new Error('WAV changed; preview again')
        work = await mkdtemp(path.join(root, '.garageband-import-'))
        const backup = path.join(work, 'trailer.before.yaml'), staged = path.join(work, 'trailer.new.yaml')
        const mode = (await lstat(state.spec)).mode & 0o777
        await writeFile(backup, plan.original, { mode, flag: 'wx' })
        await writeFile(staged, plan.next, { mode, flag: 'wx' })
        if ((await editState(root)).revision !== plan.revision) throw new Error('trailer.yaml changed during apply; preview again')
        await rename(staged, state.spec)
        pending.delete(args.previewId)
        return { applied: true, revision: revisionOf(plan.next), previousRevision: plan.revision,
          backup: path.relative(root, backup), changes: plan.changes, composeRequired: true }
      } catch (error) {
        if (work) await rm(work, { recursive: true, force: true })
        throw error
      } finally {
        try { await lock.close() } finally { await rm(lockPath, { force: true }) }
      }
    },
  }
  return api
}
