import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/spec.js'
import { indexHTML, titleHTML, captionBlocks, captionsHTML, duckPoints, veils, LANES } from '../src/compose.js'
import { groupWords, filmCaptions, srt } from '../src/captions.js'
import { clips } from '../src/merge.js'
import { evenWords } from '../src/voice.js'

const p = parseProject(`
title: "Tom & <Jerry>"
segments:
  - id: hook
    shots: [{ id: a, length: 3 }]
    vo: { text: "One two three. Four", at: 0.5 }
    title: { text: "A < B", style: impact, at: 0.5, length: 2 }
  - id: cta
    shots: [{ id: b, length: 4 }]
    title: { style: cta, at: 0, length: 4 }
`)

test('every shot, title and placeholder note is its own clip at its own time', () => {
  const html = indexHTML(p)
  const at = id => clips(html).find(c => c.id === id)
  assert.equal(at('shot-a')['data-start'], '0')
  assert.equal(at('shot-b')['data-start'], '3')
  assert.equal(at('shot-b')['data-duration'], '4')
  assert.equal(at('title-hook')['data-start'], '0.5')
  assert.equal(at('title-hook')['data-composition-src'], 'compositions/title-hook.html')
  assert.ok(at('tag-a'))
  assert.match(html, /Tom &amp; &lt;Jerry&gt;/)
  assert.match(html, /window.__timelines\["main"\]/)
})

test('footage keeps its in point and speed on the clip, and takes the look; black shots do not', () => {
  const q = parseProject('title: L\nlook: epic\nletterbox: 2.39\nsegments:\n  - id: s\n    transition: flash\n    out: black\n    shots: [{ id: a, length: 2 }, { id: k, source: black, length: 1 }]')
  assert.deepEqual(q.errors, [])
  const html = indexHTML(q, { media: { a: { in: 1.5, rate: 0.5 } } })
  const a = clips(html).find(c => c.id === 'shot-a'), k = clips(html).find(c => c.id === 'shot-k')
  assert.equal(a['data-media-start'], '1.5')
  assert.equal(a['data-playback-rate'], '0.5')
  assert.ok(JSON.parse(a['data-color-grading']).adjust.contrast > 0)
  assert.equal(k['data-color-grading'], undefined)
  assert.ok(clips(html).some(c => c.id === 'letterbox'))
  assert.deepEqual(veils(q.segments[0]).map(v => [v.id, v.start]), [['fx-s-in', 0], ['fx-s-out', 2.2]])
})

test('sounds that overlap sit on separate rows', () => {
  const html = indexHTML(p, { audio: [1, 2, 3].map(i => ({ id: 'sfx-' + i, kind: 'sfx', src: 'x.wav', start: i === 3 ? 5 : i, duration: 2, volume: 1 })) })
  const row = i => Number(clips(html).find(c => c.id === 'sfx-' + i)['data-track-index'])
  assert.deepEqual([row(1), row(2), row(3)], [LANES.sfx, LANES.sfx + 1, LANES.sfx])
})

test('titles are templates with escaped text, the chosen font and their own timeline', () => {
  const html = titleHTML(p, p.segments[0].title, 'title-hook', null)
  assert.ok(html.startsWith('<template>'))
  assert.match(html, /A &lt; B/)
  assert.match(html, /window.__timelines\["title-hook"\]/)
  const q = parseProject('title: "Gate & Co"\nbrand: { display: Cinzel }\nsegments:\n  - id: c\n    shots: [{ id: a, length: 3 }]\n    titles: [{ text: "ONE <DAY>", style: chapter, echo: "1 DAY", sub: S, at: 0, length: 1 }, { style: logo, sub: SOON, at: 1, length: 2, font: Nosifer }]')
  assert.deepEqual(q.errors, [])
  const [a, b] = q.segments[0].titles.map((t, i) => titleHTML(q, t, 't' + i, null))
  assert.match(a, /<div class="echo">1 DAY<\/div>/)
  assert.match(a, /ONE &lt;DAY&gt;/)
  assert.match(a, /Cinzel/)
  assert.match(b, /Gate &amp; Co/)
  assert.match(b, /Nosifer/)
})

test('captions group words and stay inside their segment', () => {
  const words = evenWords('One two three. Four', 2)
  const groups = groupWords(words)
  assert.equal(groups.length, 2)
  assert.equal(groups[0].words.at(-1).text, 'three.')
  const caps = filmCaptions(p, { hook: { words, duration: 2 } })
  assert.ok(caps.every(c => c.end <= 3 + 1e-9))
  assert.match(srt(caps), /^1\n00:00:00,500 --> /)
  const [block] = captionBlocks(p, { hook: { words, duration: 2 } })
  assert.equal(block.id, 'cap-hook')
  assert.equal(block.start, 0.5)
  assert.match(captionsHTML(p, block), /three/)
})

test('music steps back under a line and stops in a silent shot', () => {
  const q = parseProject('title: D\nmusic: { file: m.wav }\nsegments:\n  - id: a\n    shots: [{ id: s, length: 8 }, { id: k, source: black, length: 1, silence: true }]')
  const points = duckPoints(q, [{ start: 2, duration: 2 }], 9)
  const at = t => points.find(x => x.t === t).v
  assert.equal(at(1.7), 1)
  assert.equal(at(2), 0.36)
  assert.equal(at(4), 0.36)
  assert.equal(at(4.7), 1)
  assert.equal(at(8), 0)
})
