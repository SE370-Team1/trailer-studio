#!/usr/bin/env node
import path from 'node:path'
import { lstat, realpath } from 'node:fs/promises'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { garagebandKit } from '../src/garageband.js'
import { importGarageband, importGaragebandBatch, placeGaragebandFoley, projectFile } from '../src/garageband-import.js'
import { AUDIO_CLIP_ROLES, loadProject } from '../src/spec.js'
import { readVoices } from '../src/voice.js'
import { garagebandClips } from '../src/garageband-clips.js'

import { garagebandDiscovery } from '../src/garageband-discovery.js'

const [flag, folder, ...extra] = process.argv.slice(2)
if (flag !== '--project' || !folder || extra.length) throw new Error('garageband-mcp.js --project <trailer folder>')
const root = await realpath(folder)
await projectFile(root, 'trailer.yaml')
const clips = garagebandClips(root)
const discover = garagebandDiscovery(root)
let libraryCache
async function inventory(refresh = false) {
  if (!libraryCache || refresh) {
    const { scanGaragebandInventory } = await import('../src/garageband-inventory.js')
    libraryCache = await scanGaragebandInventory()
  }
  return libraryCache
}
function libraryArgs(args, allowed) {
  if (Object.keys(args).some(k => !allowed.includes(k))) throw new Error('unexpected library parameter')
  if ('refresh' in args && typeof args.refresh !== 'boolean') throw new Error('refresh must be boolean')
  if ('query' in args && (typeof args.query !== 'string' || args.query.length > 100)) throw new Error('query must be at most 100 characters')
  if ('kind' in args && (typeof args.kind !== 'string' || args.kind.length > 64)) throw new Error('invalid library kind')
  if ('offset' in args && (!Number.isSafeInteger(args.offset) || args.offset < 0)) throw new Error('offset must be a nonnegative integer')
  if ('limit' in args && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 100)) throw new Error('limit must be 1–100')
}
const libraryTools = [
  {name:'garageband_library_inventory',description:'Scan installed GarageBand-compatible Sound Library content using local metadata only. Return coverage, categories and counts, not the raw samples. Pass refresh:true after installing packs. No network or writes.', inputSchema:{type:'object',properties:{refresh:{type:'boolean'}},additionalProperties:false}},
  {name:'garageband_library_search',description:'Browse/search the installed GarageBand library in pages. Omit query to enumerate all entries. A preset is not a recording or reusable CC0 SFX. No exports, copies or writes.', inputSchema:{type:'object',properties:{query:{type:'string',maxLength:100},kind:{type:'string',maxLength:64},offset:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:100}},additionalProperties:false}},
  {name:'garageband_find_sfx',description:'Find recorded Foley by words. Default: selected project’s curated local CC0 receipts. Provider=pack searches the separate playable Sussy Foley CC0 pack. Explicit provider=commons sends the plain words to Wikimedia Commons and returns CC0 audio candidates with item-level evidence. No media downloaded or added to the timeline.',inputSchema:{type:'object',required:['query'],properties:{query:{type:'string',minLength:1,maxLength:80},provider:{type:'string',enum:['project','pack','commons']},limit:{type:'integer',minimum:1,maximum:25}},additionalProperties:false}}
]
const clipFields = {
  name: { type: 'string', minLength: 1, maxLength: 64 },
  at: { type: 'number', minimum: 0, description: 'Timeline position in seconds' },
  from: { type: 'number', minimum: 0, description: 'Source WAV in-point in seconds, independent of at' },
  duration: { type: 'number', minimum: 0.021, description: 'Length of the selected source range in seconds' },
  gainDb: { type: 'number', minimum: -60, maximum: 12 },
  muted: { type: 'boolean' },
  role: { type: 'string', enum: AUDIO_CLIP_ROLES }
}
const revision = { type: 'string', pattern: '^[a-f0-9]{64}$', description: 'Exact trailer.yaml revision returned by list or preview' }
const tools = [
  ...libraryTools,
  { name: 'garageband_status', description: 'Read project scope, adapter boundaries and availability of local audio helpers. No GUI or files are changed.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'garageband_preview_stem_set', description: 'Stage a common-start set of exported music stems as separate editable lanes. Requires exact same sample rate and sample count, NOT full trailer length. Audition or approve with the returned previewId. No writes.',
    inputSchema: { type: 'object', required: ['revision','stems'], properties: {
      revision, at:clipFields.at, from:clipFields.from, duration:clipFields.duration,
      stems: { type:'array', minItems:1,maxItems:16,items:{ type:'object',required:['name','file'],additionalProperties:false,
        properties:{ name:clipFields.name,file:{type:'string'},gainDb:clipFields.gainDb,muted:clipFields.muted,role:clipFields.role } } }
    }, additionalProperties: false } },
  { name: 'garageband_audition', description: 'Write a new portable stereo WAV of a 0.021–60s stem-only excerpt. Pass previewId to hear staged edits before apply; pass ids to isolate lanes. Never plays on your speakers, edits sources, or changes the YAML.',
    inputSchema: { type: 'object', required:['revision'],properties:{
      revision, previewId:{type:'string'},start:{type:'number',minimum:0},duration:{type:'number',minimum:0.021,maximum:60},
      ids:{type:'array',minItems:1,maxItems:16,uniqueItems:true,items:{type:'string',pattern:'^stem:[0-9]+$'}}
    },additionalProperties:false } },
  { name: 'garageband_prepare', description: 'Create a guide WAV and cue sheet for the selected Trailer Studio project. Copy the local score MIDI if available. Does not control GarageBand.',
    inputSchema: { type: 'object', properties: { replaceMusic: { type: 'boolean', description: 'Omit the current music from the guide when writing its replacement.' } }, additionalProperties: false } },
  { name: 'garageband_import', description: 'Check a GarageBand PCM WAV already placed under project assets/. Set apply=true only when authorized to edit trailer.yaml. Does not publish or render.',
    inputSchema: { type: 'object', required: ['file'], properties: { file: { type: 'string' }, role: { type: 'string', enum: ['music', 'stem'], default: 'music' }, apply: { type: 'boolean', default: false } }, additionalProperties: false } },
  { name: 'garageband_import_stems', description: 'Check or apply a batch of separate full-cut WAV bounces under project assets/. Validates all files before making one trailer.yaml edit. Preview is the default.',
    inputSchema: { type: 'object', required: ['stems'], properties: {
      stems: { type: 'array', minItems: 1, maxItems: 32, items: { type: 'object', required: ['name', 'file'], properties: { name: { type: 'string' }, file: { type: 'string' } }, additionalProperties: false } },
      apply: { type: 'boolean', default: false }
    }, additionalProperties: false } },
  { name: 'garageband_place_foley', description: 'Check or place a recorded short WAV at an absolute cue time. Preview is the default.',
    inputSchema: { type: 'object', required: ['file', 'at'], properties: { file: { type: 'string' }, at: { type: 'number', minimum: 0 }, apply: { type: 'boolean', default: false } }, additionalProperties: false } },
  { name: 'garageband_list_clips', description: 'Inspect the intended trailer audio lanes (not the open GarageBand or live HyperFrames UI). Returns editable stem IDs, time ranges, gain/mute, source WAV, and a revision.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'garageband_preview_clip_edit', description: 'Preview exactly one clip edit (id + patch), remove one lane without deleting its WAV (id + remove:true), or add 1–16 named PCM WAV clips together. No files are written. Use at=3 and from=0 to align a bounce with 3 seconds of missing leading silence.',
    inputSchema: { type: 'object', required: ['revision'], properties: {
      revision, id: { type: 'string', pattern: '^stem:[0-9]+$' },
      remove: { type: 'boolean', const:true, description:'Remove this lane from the timeline only. Keep its source WAV.' },
      patch: { type: 'object', minProperties: 1, properties: clipFields, additionalProperties: false },
      add: { type: 'array', minItems: 1, maxItems: 16, items: { type: 'object', required: ['file', 'name'], properties: { ...clipFields, file: { type: 'string' } }, additionalProperties: false } }
    }, additionalProperties: false } },
  { name: 'garageband_apply_clip_edit', description: 'Apply the exact approved preview once against its unchanged revision and WAVs. Writes a backup and atomically updates trailer.yaml. Does not compose, render, or publish.',
    inputSchema: { type: 'object', required: ['previewId', 'revision'], properties: { previewId: { type: 'string' }, revision }, additionalProperties: false } }
]
const server = new Server({ name: 'trailer-studio-garageband', version: '0.4.0' }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }))
let queue = Promise.resolve()
server.setRequestHandler(CallToolRequestSchema, request => {
  const execute = async () => {
    try {
      const { name, arguments: args = {} } = request.params
      let data
      if (name === 'garageband_library_inventory') {
        libraryArgs(args, ['refresh'])
        const {entries, ...report} = await inventory(args.refresh)
        data = {...report,totalEntries:entries.length,rawSamplesExported:false}
      } else if (name === 'garageband_library_search') {
        libraryArgs(args, ['query','kind','offset','limit'])
        const { queryGaragebandInventory } = await import('../src/garageband-inventory.js')
        data = queryGaragebandInventory(await inventory(),{...args,offset:args.offset ?? 0,limit:args.limit ?? 25})
      } else if (name === 'garageband_find_sfx') {
        data = await discover(args)
      } else if (name === 'garageband_status') {
        if (Object.keys(args).length) throw new Error('status takes no arguments')
        const { run } = await import('../src/exec.js')
        const helpers = Object.fromEntries(await Promise.all(['ffmpeg','ffprobe'].map(async cmd => {
          try { await run(cmd, ['-version'], {quiet:true}); return [cmd,true] } catch { return [cmd,false] }
        })))
        data = { project:root, version:'0.4.0', helpers, nativeRegionControl:false, readsOrWritesBand:false,
          discovery:['garageband_library_inventory','garageband_library_search','garageband_find_sfx'],
          playback:'renders a local audition WAV; no device playback',
          workflow:['garageband_list_clips','garageband_preview_stem_set or garageband_preview_clip_edit','garageband_audition','garageband_apply_clip_edit'] }
      } else if (name === 'garageband_preview_stem_set') {
        data = await clips.previewStemSet(args)
      } else if (name === 'garageband_audition') {
        data = await clips.audition(args)
      } else if (name === 'garageband_prepare') {
        if (args.replaceMusic !== undefined && typeof args.replaceMusic !== 'boolean') throw new Error('replaceMusic must be boolean')
        await projectFile(root, 'trailer.yaml')
        for (const part of ['.trailer', '.trailer/garageband', '.trailer/garageband/guide.wav', '.trailer/garageband/score.mid', '.trailer/garageband/cues.md', '.trailer/garageband/cues.json']) {
          const entry = await lstat(path.join(root, part)).catch(error => { if (error.code !== 'ENOENT') throw error })
          if (entry?.isSymbolicLink()) throw new Error(`refusing to write through link: ${part}`)
        }
        const p = await loadProject(root)
        if (p.errors.length) throw new Error(p.errors.join('; '))
        data = await garagebandKit(p, await readVoices(p), { replaceMusic: args.replaceMusic })
      } else if (name === 'garageband_import') {
        if (typeof args.file !== 'string') throw new Error('file must be a project-relative WAV path')
        data = await importGarageband(root, args.file, { role: args.role, apply: args.apply })
      } else if (name === 'garageband_import_stems') {
        data = await importGaragebandBatch(root, args.stems, { apply: args.apply })
      } else if (name === 'garageband_place_foley') {
        data = await placeGaragebandFoley(root, args.file, { at: args.at, apply: args.apply })
      } else if (name === 'garageband_list_clips') {
        data = await clips.list(args)
      } else if (name === 'garageband_preview_clip_edit') {
        data = await clips.preview(args)
      } else if (name === 'garageband_apply_clip_edit') {
        data = await clips.apply(args)
      } else throw new Error(`unknown tool: ${name}`)
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
    } catch (error) { return { isError: true, content: [{ type: 'text', text: error.message }] } }
  }
  const next = queue.then(execute)
  queue = next.catch(() => {})
  return next
})
await server.connect(new StdioServerTransport())
