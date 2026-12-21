// Group a line's words into short caption cards: at most 4 words or 1.8 s, breaking after punctuation.
export function groupWords(words, { maxWords = 4, maxSeconds = 1.8 } = {}) {
  const groups = []
  let cur = []
  for (const w of words) {
    cur.push(w)
    const span = cur.at(-1).end - cur[0].start
    if (cur.length >= maxWords || span >= maxSeconds || /[.!?,;:…]$/.test(w.text)) {
      groups.push(cur)
      cur = []
    }
  }
  if (cur.length) groups.push(cur)
  // A lone last word joins the card before it, unless that card ended a phrase.
  const prev = groups.at(-2)
  if (groups.at(-1)?.length === 1 && prev && !/[.,!?;:]$/.test(prev.at(-1).text)) prev.push(...groups.pop())
  return groups.map((g, i) => ({
    words: g,
    start: g[0].start,
    end: Math.min(g.at(-1).end + 0.2, groups[i + 1]?.[0].start ?? Infinity),
  }))
}

// Caption cards for the whole film, in film time.
export function filmCaptions(p, voices) {
  const out = []
  for (const s of p.segments) {
    const v = s.vo && voices[s.id]
    if (!v || !s.captions) continue
    const base = s.start + s.vo.at
    const segEnd = s.start + s.duration
    for (const g of groupWords(v.words)) {
      const start = base + g.start
      const end = Math.min(base + g.end, segEnd)
      if (end - start < 0.05) continue
      out.push({ segment: s.id, start, end, words: g.words.map(w => ({ text: w.text, start: base + w.start })) })
    }
  }
  return out
}

// Reading limits for caption cards (Netflix timed-text guide; Game Accessibility Guidelines): at most 42 characters on a
// line, 20 characters a second, and at least 0.83 s on screen.
export function captionNotes(captions, { maxChars = 42, maxCps = 20, minSeconds = 0.83 } = {}) {
  const out = []
  for (const c of captions) {
    const text = c.words.map(w => w.text).join(' ')
    const span = c.end - c.start
    const at = `${c.start.toFixed(2)}s "${text}"`
    if (text.length > maxChars) out.push(`caption at ${at} has ${text.length} characters; keep ${maxChars} or fewer`)
    else if (span > 0 && text.length / span > maxCps) out.push(`caption at ${at} needs ${Math.round(text.length / span)} characters a second; ${maxCps} is the most a viewer reads (slow the line or cut words)`)
    else if (span < minSeconds) out.push(`caption at ${at} shows for ${span.toFixed(2)}s; under ${minSeconds}s it flickers past`)
  }
  return out
}

export function srt(captions) {
  const ts = s => {
    const ms = Math.round(s * 1000)
    const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`
  }
  return captions.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.words.map(w => w.text).join(' ')}\n`).join('\n')
}
