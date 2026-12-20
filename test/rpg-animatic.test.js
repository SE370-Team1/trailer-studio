import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject } from '../src/spec.js'
import { storyboardCards } from '../src/animatic.js'
import { assetInventory, releaseIssues } from '../src/delivery.js'
import { cues } from '../src/garageband.js'

test('long RPG preset has an exact three-minute cut, seven act markers, and honest missing-footage checks', async () => {
  const p = await loadProject('templates/rpg-3min')
  assert.deepEqual(p.errors, [])
  const cards = storyboardCards(p)
  assert.equal(p.duration, 180)
  assert.equal(cards.length, 20)
  assert.deepEqual(p.segments.map(x => x.start), [0, 10, 35, 70, 110, 145, 173])
  assert.equal(cards.reduce((sum, c) => sum + c.frames, 0), 180 * 30)
  assert.equal(releaseIssues(p, await assetInventory(p)).length, 19)
  assert.match(cues(p, [])[0].what, /first consequence/)
})
