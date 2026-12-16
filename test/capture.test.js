import test from 'node:test'
import assert from 'node:assert/strict'
import { lightingLua } from '../src/capture.js'

test('lightingLua quotes the preset name and fails loudly when it is missing', () => {
  const lua = lightingLua('gate_night')
  assert.match(lua, /FindFirstChild\("gate_night"\)/)
  assert.match(lua, /error\("no lighting preset/)
})
