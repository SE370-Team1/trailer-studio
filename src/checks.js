import { access } from 'node:fs/promises'
import path from 'node:path'
import { probeDuration } from './exec.js'
import { allShots } from './spec.js'
import { kitSounds } from './orchestra.js'

const exists = f => access(f).then(() => true, () => false)
const lengths = new Map()
async function lengthOf(file) {
  if (!lengths.has(file)) lengths.set(file, await probeDuration(file).catch(() => null))
  return lengths.get(file)
}

// Files the script points at: missing ones, and footage that ends before its shot does. Found here, before any work.
export async function fileErrors(p) {
  const out = []
  const need = async (rel, where) => { if (typeof rel === 'string' && !(await exists(path.resolve(p.dir, rel)))) out.push(`${where}: file not found: ${rel}`) }
  if (p.music?.file && !p.music.generated) await need(p.music.file, 'music.file')
  for (const [i, st] of (p.stems ?? []).entries()) await need(st.file, `stems[${i}].file`)
  if (p.brand.logo) await need(p.brand.logo, 'brand.logo')
  if (p.brand.display_file) await need(p.brand.display_file, 'brand.display_file')
  for (const [i, m] of (p.capture?.modules ?? []).entries()) {
    await need(m.file, `capture.modules[${i}].file`)
    for (const [k, f] of Object.entries(m.values ?? {})) await need(f, `capture.modules[${i}].values.${k}`)
  }
  for (const shot of allShots(p)) {
    if (shot.source !== 'file' || !shot.file) continue
    const file = path.resolve(p.dir, shot.file)
    if (!(await exists(file))) { out.push(`shot ${shot.id}: file not found: ${shot.file}`); continue }
    const has = await lengthOf(file), needs = shot.from + shot.length * shot.rate
    if (has && needs > has + 0.05) out.push(`shot ${shot.id}: ${shot.file} is ${has.toFixed(1)}s long, but the shot needs it up to ${needs.toFixed(1)}s`)
  }
  let kit = null
  for (const s of p.segments) for (const x of s.sfx) {
    if (!x.kit) { await need(x.file, `segments[${s.id}].sfx`); continue }
    kit ??= await kitSounds()
    if (!kit[x.kit]) out.push(Object.keys(kit).length ? `segments[${s.id}].sfx: the kit has no sound "${x.kit}"; it has ${Object.keys(kit).join(', ')}` : `segments[${s.id}].sfx: the orchestra kit is not installed yet: run "trailer sfx setup"`)
  }
  return out
}
