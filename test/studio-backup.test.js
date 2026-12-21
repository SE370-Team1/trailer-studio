import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeScenes } from '../src/studio-backup.js'

test('backup merges scenes and never drops ones Studio does not have', () => {
  const old = [{ name: 'a', v: 1 }, { name: 'b', v: 1 }]
  assert.deepEqual(mergeScenes(old, []), old)
  assert.deepEqual(mergeScenes(old, [{ name: 'b', v: 2 }, { name: 'c', v: 1 }]), [{ name: 'a', v: 1 }, { name: 'b', v: 2 }, { name: 'c', v: 1 }])
})
