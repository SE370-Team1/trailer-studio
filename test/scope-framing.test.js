import test from 'node:test'
import assert from 'node:assert/strict'
import { fileFrameFilter } from '../src/capture.js'
import { parseProject } from '../src/spec.js'

const spec = y => parseProject(`title: Scope
size: [1920, 804]
segments:
  - id: hook
    shots:
      - { id: clip, file: clip.mp4, length: 3, frame_y: ${y} }
`)

test('scope reframe fills the actual raster and honors the selected vertical anchor', () => {
  const p = spec(.64)
  assert.deepEqual(p.errors, [])
  assert.equal(p.segments[0].shots[0].frameY, .64)
  assert.match(fileFrameFilter(p, p.segments[0].shots[0]), /increase.*crop=1920:804:.*\*0\.64/)
  assert.match(fileFrameFilter(p, {}), /decrease.*pad=1920:804/)
  assert.match(spec(2).errors.join(), /frame_y must be a number between 0 and 1/)
})
