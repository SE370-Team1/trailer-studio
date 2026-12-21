import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/spec.js'
import { releaseIssues } from '../src/delivery.js'
import { captionNotes } from '../src/captions.js'
import { shotlistMarkdown, MARK } from '../src/shotlist.js'

const p = parseProject(`
title: T
brief: { type: teaser, message: "Go take them back", pillars: [world, fights] }
segments:
  - id: a
    shots:
      - { id: s1, scene: x, length: 2, action: "Hero slash; fox falls", hit: 1 }
      - { id: s2, scene: x, length: 2 }
`)

test('release blocks stale scene shots from the timeline and frozen action shots', () => {
  const health = { s1: { state: 'ready', motion: 0.1 }, s2: { state: 'stale', motion: 2 } }
  const issues = releaseIssues(p, [], { useTimeline: true, health }).join('\n')
  assert.match(issues, /s1 barely moves \(0.1\) although it declares action/)
  assert.match(issues, /s2 is stale/)
  assert.deepEqual(releaseIssues(p, [], { useTimeline: true, health: { s1: { state: 'ready', motion: 3 }, s2: { state: 'ready', motion: 0.1 } } }), [])
})

test('caption notes flag long lines, fast reading and flicker', () => {
  const card = (start, end, text) => ({ start, end, words: text.split(' ').map(t => ({ text: t })) })
  const n = captionNotes([card(0, 2, 'a fine line'), card(2, 3, 'this caption line is far too long for anyone to read'), card(3, 3.5, 'quick quick quicker'), card(4, 4.5, 'hi')]).join('\n')
  assert.match(n, /2.00s .* has 52 characters/)
  assert.match(n, /3.00s .* needs 38 characters a second/)
  assert.match(n, /4.00s "hi" shows for 0.50s/)
  assert.doesNotMatch(n, /a fine line/)
})

test('shotlist is generated from the yaml with brief, action and absolute hit time', () => {
  const md = shotlistMarkdown(p)
  assert.ok(md.startsWith(MARK))
  assert.match(md, /\*\*Message:\*\* Go take them back/)
  assert.match(md, /\| 1 \| 0:00.00 \| a \| s1 \| 2s \| scene x @0s \| Hero slash; fox falls \| 1s \(0:01.00\) \|/)
})
