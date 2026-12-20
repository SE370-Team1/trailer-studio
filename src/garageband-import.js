import { constants } from 'node:fs'
import { copyFile, lstat, mkdtemp, open, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseDocument } from 'yaml'
import { parseProject } from './spec.js'
import { run } from './exec.js'

export async function projectFile(project, candidate) {
  const root = await realpath(project)
  const file = path.resolve(root, candidate)
  const actual = await realpath(file)
  if (actual !== file || !actual.startsWith(root + path.sep) || !(await lstat(actual)).isFile()) {
    throw new Error('use a regular file inside the selected trailer project, not a link')
  }
  return actual
}

async function loadEdit(project) {
  const root = await realpath(project)
  const spec = await projectFile(root, 'trailer.yaml')
  const original = await readFile(spec, 'utf8')
  const p = parseProject(original, root)
  if (p.errors.length) throw new Error(p.errors.join('; '))
  return { root, spec, original, p, doc: parseDocument(original) }
}

async function probeBounce(root, bounce, cutDuration) {
  if (typeof bounce !== 'string' || !/\.wav$/i.test(bounce)) throw new Error('export a WAV from GarageBand into this project first')
  const source = await projectFile(root, bounce)
  const rel = path.relative(root, source).split(path.sep).join('/')
  if (!rel.startsWith('assets/')) throw new Error('put the bounced WAV under assets/ (not the generated guide folder)')
  const { out } = await run('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'wav', '-show_entries', 'format=format_name,duration:stream=codec_type,codec_name,sample_rate,channels', '-of', 'json', source], { quiet: true })
  const { streams = [], format = {} } = JSON.parse(out)
  const a = streams[0], duration = Number(format.duration)
  if (format.format_name !== 'wav' || streams.length !== 1 || a?.codec_type !== 'audio' || !a.codec_name?.startsWith('pcm_') || ![1, 2].includes(a.channels) || ![44100, 48000].includes(Number(a.sample_rate))) {
    throw new Error('use a mono or stereo PCM WAV at 44.1 or 48 kHz')
  }
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('WAV duration must be positive')
  if (cutDuration !== undefined && Math.abs(duration - cutDuration) > 0.5) {
    throw new Error(`WAV is ${duration.toFixed(2)}s; the cut is ${cutDuration.toFixed(2)}s. Export from the first frame through the end of the cut.`)
  }
  return { file: rel, duration, sampleRate: Number(a.sample_rate) }
}

// Build and validate the whole YAML in memory. One rename publishes the edit.
async function saveEdit({ root, spec, original, doc }, result, apply) {
  const next = doc.toString()
  const issues = parseProject(next, root).errors
  if (issues.length) throw new Error(issues.join('; '))
  if (!apply || next === original) return result
  // Serialize cooperating CLI/MCP imports; an optimistic content check also
  // detects ordinary edits made while probing the bounces.
  const lockPath = path.join(root, '.garageband-import.lock')
  let lock
  try { lock = await open(lockPath, 'wx', 0o600) }
  catch (e) {
    if (e.code === 'EEXIST') throw new Error('GarageBand import is locked; retry after any running import finishes (if interrupted, inspect .garageband-import.lock).')
    throw e
  }
  let work
  try {
    if (await readFile(spec, 'utf8') !== original) throw new Error('trailer.yaml changed during import; try again')
    work = await mkdtemp(path.join(root, '.garageband-import-'))
    const backup = path.join(work, 'trailer.before.yaml')
    await copyFile(spec, backup, constants.COPYFILE_EXCL)
    const newFile = path.join(work, 'trailer.new.yaml')
    await writeFile(newFile, next, { flag: 'wx', mode: (await lstat(spec)).mode & 0o777 })
    if (await readFile(spec, 'utf8') !== original) throw new Error('trailer.yaml changed during import; try again')
    await rename(newFile, spec)
    return { ...result, applied: true, backup }
  } catch (error) {
    if (work) await rm(work, { recursive: true, force: true })
    throw error
  } finally {
    try { await lock.close() } finally { await rm(lockPath, { force: true }) }
  }
}

export async function importGarageband(project, bounce, { role = 'music', apply = false } = {}) {
  if (!['music', 'stem'].includes(role) || typeof apply !== 'boolean') throw new Error('role must be music or stem; apply must be boolean')
  const edit = await loadEdit(project)
  const { p, doc } = edit
  const info = await probeBounce(edit.root, bounce, p.duration)
  const rel = info.file
  if (role === 'music') {
    if (!doc.get('music', true)) doc.set('music', doc.createNode({}))
    doc.setIn(['music', 'file'], rel)
    doc.setIn(['music', 'offset'], 0)
    if (p.music?.bpm == null && p.score?.bpm != null) doc.setIn(['music', 'bpm'], p.score.bpm)
  } else if (!p.stems.some(s => s.file === rel)) {
    if (!doc.get('stems', true)) doc.set('stems', doc.createNode([]))
    doc.addIn(['stems'], doc.createNode({ file: rel, volume: 1 }))
  }
  return saveEdit(edit, { role, ...info, previousMusic: p.music?.generated ? null : p.music?.file ?? null, applied: false }, apply)
}

const key = name => name.trim().normalize('NFC').toLowerCase()

function stemName(name) {
  if (typeof name !== 'string' || !name.trim() || [...name.trim()].length > 64 || /[\u0000-\u001f\u007f]/u.test(name)) {
    throw new Error('each stem needs a printable name of 1 to 64 characters')
  }
  return name.trim().normalize('NFC')
}

/** Import a set of full-length bounces as independent, named mixer lanes. */
export async function importGaragebandBatch(project, stems, { apply = false } = {}) {
  if (typeof apply !== 'boolean' || !Array.isArray(stems) || !stems.length || stems.length > 32) {
    throw new Error('provide 1–32 named stems and a boolean apply')
  }
  const edit = await loadEdit(project)
  const { doc, p, root } = edit
  const files = new Set(), names = new Set(), result = { applied: false, stems: [] }
  const lanes = doc.toJS().stems ?? []
  const canonFile = f => path.relative(root, path.resolve(root, f)).split(path.sep).join('/')
  const named = new Map(), owned = new Map()
  for (const [i, lane] of lanes.entries()) {
    const id = canonFile(typeof lane === 'string' ? lane : lane.file)
    if (owned.has(id)) throw new Error(`ambiguous existing lanes for ${id}; resolve them before importing`)
    owned.set(id, i)
    if (lane?.name != null) {
      const n = key(stemName(lane.name))
      if (named.has(n)) throw new Error(`ambiguous existing stem name: ${lane.name}`)
      named.set(n, i)
    }
  }
  // Validate all WAVs first, including unchanged bounces that might have been replaced on disk.
  const verified = []
  for (const item of stems) {
    const name = stemName(item?.name), n = key(name), file = item?.file
    if (typeof file !== 'string' || path.isAbsolute(file) || file.split(/[\/\\]/).includes('..')) throw new Error(`${name}: use a project-relative WAV under assets/`)
    const info = await probeBounce(root, file, p.duration)
    if (names.has(n)) throw new Error(`duplicate stem name: ${name}`)
    if (files.has(info.file)) throw new Error(`duplicate stem file: ${info.file}`)
    if (p.music?.file && canonFile(p.music.file) === info.file) throw new Error(`${info.file} is already the master music track; do not layer a master over its stems`)
    files.add(info.file); names.add(n)
    verified.push({ name, n, ...info })
  }
  if (!doc.get('stems', true)) doc.set('stems', doc.createNode([]))
  for (const { n, ...stem } of verified) {
    const byName = named.get(n), byFile = owned.get(stem.file)
    if (byFile !== undefined && (byName !== undefined ? byName !== byFile : lanes[byFile]?.name != null)) {
      throw new Error(`${stem.file} is already assigned to another named lane`)
    }
    const i = byName ?? byFile
    let action
    if (i === undefined) {
      doc.addIn(['stems'], doc.createNode({ name: stem.name, file: stem.file, volume: 1 }))
      action = 'add'
    } else if (lanes[i]?.name === stem.name && lanes[i].file === stem.file) {
      action = 'unchanged'
    } else {
      if (typeof lanes[i] === 'string') doc.setIn(['stems', i], doc.createNode({ name: stem.name, file: stem.file, volume: 1 }))
      else {
        doc.setIn(['stems', i, 'file'], stem.file)
        doc.setIn(['stems', i, 'name'], stem.name)
      }
      action = 'update'
    }
    result.stems.push({ ...stem, action })
  }
  if (result.stems.every(st => st.action === 'unchanged')) return result
  return saveEdit(edit, result, apply)
}

// Short recorded one-shots stay independent from full-cut stem bounces.
export async function placeGaragebandFoley(project, file, { at, apply = false } = {}) {
  if (typeof at !== 'number' || !Number.isFinite(at) || at < 0 || typeof apply !== 'boolean') throw new Error('provide a nonnegative cue time in seconds')
  const edit = await loadEdit(project)
  const { doc, p, root } = edit
  const index = p.segments.findIndex(s => at >= s.start && at < s.start + s.duration)
  if (index < 0) throw new Error('cue time must be inside the cut')
  const info = await probeBounce(root, file)
  if (at + info.duration > p.duration + 0.05) throw new Error('trim the sound tail so it ends by the end of the cut')
  const segment = p.segments[index], offset = Math.round((at - segment.start) * 1000) / 1000
  const result = { ...info, segment: segment.id, at, offset, applied: false }
  if (segment.sfx.some(x => x.file === info.file && Math.abs(x.at - offset) < 0.0005)) return result
  if (!doc.getIn(['segments', index, 'sfx'], true)) doc.setIn(['segments', index, 'sfx'], doc.createNode([]))
  doc.addIn(['segments', index, 'sfx'], doc.createNode({ file: info.file, at: offset, volume: 1 }))
  return saveEdit(edit, result, apply)
}
