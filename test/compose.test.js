import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/spec.js'
import { indexHTML, segmentHTML, captionsHTML } from '../src/compose.js'
import { groupWords, filmCaptions, srt } from '../src/captions.js'
import { mixArgs } from '../src/audio.js'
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

test('index mounts one host per segment with matching ids and escapes the title', () => {
  const html = indexHTML(p, true)
  assert.match(html, /id="hook" data-composition-id="hook" data-composition-src="compositions\/hook.html" data-start="0" data-duration="3"/)
  assert.match(html, /id="cta" data-composition-id="cta"[^>]+data-start="3" data-duration="4"/)
  assert.match(html, /data-track-kind="captions"/)
  assert.match(html, /Tom &amp; &lt;Jerry&gt;/)
  assert.match(html, /window.__timelines\["main"\]/)
})

test('segment scene is a template with clips, escaped text and its own timeline', () => {
  const html = segmentHTML(p, p.segments[0], null)
  assert.ok(html.startsWith('<template>'))
  assert.match(html, /<video id="hook-shot-a" class="clip shot" src="assets\/shots\/a.mp4" muted playsinline/)
  assert.match(html, /A &lt; B/)
  assert.match(html, /window.__timelines\["hook"\]/)
  assert.match(html, /PLACEHOLDER/)
})

test('chapter, slam and logo titles render with echo, veils and the display font', () => {
  const q = parseProject('title: "Gate & Co"\nbrand: { display: League Gothic }\nsegments:\n  - id: c\n    transition: white\n    out: black\n    shots: [{ id: a, length: 3 }]\n    title: { text: "ONE <DAY>", style: chapter, echo: "1 DAY", sub: S, at: 0, length: 3 }\n  - id: l\n    shots: [{ id: b, length: 3 }]\n    title: { style: logo, sub: SOON, at: 0, length: 3 }')
  assert.deepEqual(q.errors, [])
  const c = segmentHTML(q, q.segments[0], null)
  assert.match(c, /<div class="echo">1 DAY<\/div>/)
  assert.match(c, /ONE &lt;DAY&gt;/)
  assert.match(c, /veil white/)
  assert.match(c, /veil black/)
  assert.match(c, /font-family: "League Gothic"/)
  assert.doesNotMatch(c, /letterSpacing/)
  const l = segmentHTML(q, q.segments[1], null)
  assert.match(l, /Gate &amp; Co/)
  assert.match(l, /SOON/)
})

test('captions group words and stay inside their segment', () => {
  const words = evenWords('One two three. Four', 2)
  const groups = groupWords(words)
  assert.equal(groups.length, 2)
  assert.equal(groups[0].words.at(-1).text, 'three.')
  const caps = filmCaptions(p, { hook: { words, duration: 2 } })
  assert.ok(caps.every(c => c.end <= 3 + 1e-9))
  assert.match(srt(caps), /^1\n00:00:00,500 --> /)
  assert.match(captionsHTML(p, caps), /id="cap-0"/)
})

test('mix ducks music under voice and masters to -14 LUFS', () => {
  const args = mixArgs({ duration: 7, music: { offset: 1, volume: 0.8 }, musicFile: 'm.wav', lines: [{ file: 'v.wav', at: 1.5 }], out: 'o.wav' })
  const graph = args[args.indexOf('-filter_complex') + 1]
  assert.match(graph, /adelay=1500\|1500/)
  assert.match(graph, /sidechaincompress/)
  assert.match(graph, /loudnorm=I=-14/)
  assert.match(graph, /atrim=start=1/)
  const silent = mixArgs({ duration: 2, music: null, musicFile: null, lines: [], out: 'o.wav' })
  assert.ok(silent.includes('anullsrc=r=48000:cl=stereo'))
})
