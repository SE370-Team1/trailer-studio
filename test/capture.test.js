import test from 'node:test'
import assert from 'node:assert/strict'
import { lightingLua } from '../src/capture.js'

test('lightingLua quotes the preset name and fails loudly when it is missing', () => {
  const lua = lightingLua('gate_night')
  assert.match(lua, /FindFirstChild\("gate_night"\)/)
  assert.match(lua, /error\("no lighting preset/)
})

import { moduleLua, frameHookLua } from '../src/capture.js'
import { parseProject } from '../src/spec.js'

test('moduleLua embeds source in a long string that cannot be closed by the source', () => {
  const lua = moduleLua({ name: 'TrailerDriver', source: 'local s = "]]" .. "]=]"\nreturn {}', values: { Scenes: '[{"a":1}]' } })
  assert.match(lua, /mod\.Source = \[==\[local s = "\]\]" \.\. "\]=\]"/)
  assert.match(lua, /sv\.Name = "Scenes"; sv\.Value = \[\[\[\{"a":1\}\]\]\]/)
  assert.match(lua, /GetAttribute\("TrailerHash"\) == "[0-9a-f]{16}" then return "kept"/)
  assert.notEqual(moduleLua({ name: 'M', source: 'a', values: {} }), moduleLua({ name: 'M', source: 'b', values: {} }))
})

test('frameHookLua fills in the scene, time and frame index', () => {
  assert.equal(frameHookLua('D.frame({scene}, {t}, {i})', 'gb60_f2', 1.5, 7), 'D.frame("gb60_f2", 1.5, 7)')
})

test('capture modules must stay inside the project and have Luau names', () => {
  const ok = parseProject('title: T\ncapture: { mode: frames, modules: [{ name: TrailerDriver, file: studio/D.luau, values: { Scenes: studio/s.json } }] }\nsegments:\n  - id: s\n    shots: [{ id: a, length: 1 }]')
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.capture.modules[0].values.Scenes, 'studio/s.json')
  const bad = parseProject('title: T\ncapture: { hold_s: 1, retries: 0, modules: [{ name: "a b", file: ../x.luau, values: { Scenes: /etc/passwd } }] }\nsegments:\n  - id: s\n    shots: [{ id: a, length: 1 }]')
  const all = bad.errors.join('\n')
  assert.match(all, /modules\[0\]\.name must be a Luau name/)
  assert.match(all, /modules\[0\]\.file must be a \.luau or \.lua path inside the project/)
  assert.match(all, /values\.Scenes must be a path inside the project/)
  assert.match(all, /capture\.hold_s must be a number between 5 and 600/)
  assert.match(all, /capture\.retries must be a whole number/)
})
