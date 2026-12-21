import test from 'node:test'
import assert from 'node:assert/strict'
import { flashCount, stillStretches } from '../src/review-check.js'

test('flashCount counts opposite luminance swings per second', () => {
  const fps = 30
  const strobe = Array.from({ length: 60 }, (_, i) => (Math.floor(i / 3) % 2 ? 235 : 16)) // 5 Hz on/off
  assert.ok(flashCount(strobe, fps).worst > 3)
  const oneFlash = [...Array(30).fill(40), 230, 230, ...Array(28).fill(40)]
  assert.equal(flashCount(oneFlash, fps).worst, 1)
  const fade = Array.from({ length: 60 }, (_, i) => i * 4) // a slow fade up is not a flash
  assert.equal(flashCount(fade, fps).worst, 0)
})

test('stillStretches finds frozen picture but not black', () => {
  const fps = 10
  const diff = [...Array(10).fill(3), ...Array(30).fill(0.05), ...Array(30).fill(0)]
  const luma = [...Array(40).fill(120), ...Array(30).fill(2)]
  assert.deepEqual(stillStretches(diff, luma, fps), [{ from: 1, to: 4 }])
})
