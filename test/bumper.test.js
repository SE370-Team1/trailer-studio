import test from 'node:test'
import assert from 'node:assert/strict'
import { bumperHTML, BUMPER_SECONDS } from '../src/bumper.js'
test('bumper keeps the studio credit as escaped text and does not synthesize or embed sound', () => {
  const html = bumperHTML('A & B <Studio>')
  assert.match(html, /A &amp; B &lt;Studio&gt;/)
  assert.match(html, /data-composition-id="main".*data-duration="3"/)
  assert.doesNotMatch(html, /<audio|bumper-sfx/)
  assert.equal(BUMPER_SECONDS, 3)
  assert.throws(() => bumperHTML(''), /studio name/)
})
