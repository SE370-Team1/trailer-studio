import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ensure } from './paths.js'
import { allShots } from './spec.js'
import * as roblox from './roblox.js'

// Work that lives only in the open Studio place (Eclipse scenes, rigs and their clips, lighting presets, project
// modules) is lost when Studio quits without saving, and the MCP cannot save the place. This copies it into the
// project: scene definitions as JSON (studio/scenes.json, safe to commit) and the instances as .rbxm files in
// studio/backup-<stamp>/ (git-ignored: rigs and clip folders can hold paid animation packs).

// Instances worth keeping: the Trailer* and Eclipse folders in ServerStorage, the project modules, and every rig
// a scene casts. Returns their full names as Studio reports them.
export const backupTargetsLua = (modules, rigs) => `
local out = {}
local SS = game:GetService("ServerStorage")
for _, c in ipairs(SS:GetChildren()) do
  if string.match(c.Name, "^Trailer") or string.match(c.Name, "^Eclipse") then table.insert(out, c:GetFullName()) end
end
for _, name in ipairs(${JSON.stringify(modules).replace(/^\[/, '{').replace(/\]$/, '}')}) do
  local m = SS:FindFirstChild(name)
  if m and not table.find(out, m:GetFullName()) then table.insert(out, m:GetFullName()) end
end
for _, name in ipairs(${JSON.stringify(rigs).replace(/^\[/, '{').replace(/\]$/, '}')}) do
  local r = workspace:FindFirstChild(name, true)
  if r and r:IsA("Model") then table.insert(out, r:GetFullName()) end
end
return game:GetService("HttpService"):JSONEncode(out)`

// Scenes by name: the ones read from Studio replace older copies, the rest are kept.
export function mergeScenes(old, fresh) {
  const byName = new Map((Array.isArray(old) ? old : []).filter(s => s?.name).map(s => [s.name, s]))
  for (const s of fresh) byName.set(s.name, s)
  return [...byName.values()]
}

const safe = s => s.replace(/[^\w.-]+/g, '_').slice(0, 80)

export async function backupStudio(p, { log = () => {} } = {}) {
  const studioDir = path.join(p.dir, 'studio')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-')
  const dir = path.join(studioDir, `backup-${stamp}`)
  await ensure(dir)
  // Scenes the trailer uses, plus every other scene in the place.
  const listed = await roblox.eclipse('list_scenes', {}, 30_000)
  const names = [...new Set([...(Array.isArray(listed.json) ? listed.json.map(s => s.name) : []), ...allShots(p).filter(s => s.source === 'scene').map(s => s.scene)])]
  const scenes = []
  const rigs = new Set()
  for (const name of names) {
    const s = await roblox.eclipse('get_scene', { name }, 30_000).catch(e => ({ json: null, error: e.message }))
    if (!s.json) { log(`  ! scene ${name}: ${s.error ?? 'not found'}`); continue }
    scenes.push(s.json)
    for (const c of s.json.cast ?? s.json.scene?.cast ?? []) if (c.rig) rigs.add(String(c.rig))
  }
  // studio/scenes.json is merged, never replaced: a fresh or different place that lacks some scenes must not erase them.
  const kept = mergeScenes(await readFile(path.join(studioDir, 'scenes.json'), 'utf8').then(JSON.parse, () => []), scenes)
  if (scenes.length) {
    await writeFile(path.join(dir, 'scenes.json'), JSON.stringify(scenes, null, 1))
    await writeFile(path.join(studioDir, 'scenes.json'), JSON.stringify(kept, null, 1))
  }
  log(`  ${scenes.length} scene(s) read from Studio; studio/scenes.json holds ${kept.length}`)
  if (names.length && !scenes.length) log('  ! Studio has none of the trailer\'s scenes: is this the right place? Nothing was overwritten.')
  const targets = JSON.parse(await roblox.luau(backupTargetsLua((p.capture.modules ?? []).map(m => m.name), [...rigs]), 30_000))
  const files = []
  for (const t of targets) {
    const out = path.join(dir, `${safe(t)}.rbxm`)
    try {
      await roblox.callTool('robloxstudio', 'export_rbxm', { instance_paths: [t], output_path: out }, 120_000)
      files.push(out)
    } catch (e) { log(`  ! ${t}: ${e.message.split('\n')[0]}`) }
  }
  log(`  ${files.length} instance file(s) → ${path.relative(p.dir, dir)}/`)
  log('  Save the place in Studio as well (File > Save to File, or Cmd+S): the backup keeps the trailer parts, not the whole map.')
  return { dir, scenes: scenes.length, files }
}
