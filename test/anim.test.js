import test from 'node:test'
import assert from 'node:assert/strict'
import { timing, tagsOf, pairOf, clipDistance, sample, catalogEntries, cleanName } from '../src/anim.js'

const pose = rot => ({ rot, pos: [0, 0, 0], easing: 'Linear', direction: 'In' })
// a punch: still, a fast swing of the right arm at 0.3 s, then still again
const punch = {
  name: 'Test Punch_KeyframeSequence', group: 'g', loop: false, priority: 'Action', length: 0.6,
  keys: [0, 0.2, 0.3, 0.6].map((t, i) => ({ t, poses: { Torso: pose([0, 0, 0]), 'Right Arm': pose([0, 0, [0, 10, 100, 100][i]]) } })),
}

test('timing finds the hit at the fastest span', () => {
  const t = timing(punch)
  assert.ok(t.hit >= 0.2 && t.hit <= 0.3, `hit ${t.hit}`)
  assert.ok(t.peak > 500)
  assert.equal(t.strip.length, 48)
  assert.ok(t.holds.some(([a]) => a >= 0.3), 'the end is a hold')
})

test('tags and pairs come from the clip name', () => {
  assert.deepEqual(tagsOf('Greatblade Splitting Cut'), ['strike'])
  assert.ok(tagsOf('Burst Step - Left').includes('dash'))
  assert.deepEqual(pairOf('Claw Snare - Attacker'), { move: 'Claw Snare', role: 'attacker' })
  assert.equal(pairOf('Boxing Swing1'), null)
  assert.equal(cleanName('Boxing Swing1_KeyframeSequence'), 'Boxing Swing1')
})

test('a clip is a copy of itself and not of a different move', () => {
  const a = sample(punch, 15)
  assert.ok(clipDistance(a, a) < 1e-3)
  const other = { ...punch, keys: punch.keys.map(k => ({ ...k, poses: { ...k.poses, 'Left Leg': pose([60, 0, 0]), 'Right Arm': pose([0, 0, -90]) } })) }
  assert.ok(clipDistance(a, sample(other, 15)) > 8)
})

test('duplicate names get distinct ids and keep their order', () => {
  const ids = catalogEntries('p', { clips: [punch, punch] }).map(c => [c.id, c.nth])
  assert.deepEqual(ids, [['p/test-punch', 1], ['p/test-punch-2', 2]])
})
