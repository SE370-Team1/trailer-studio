import { parse, parseFragment, serialize } from 'parse5'

// The timeline (index.html) belongs to two authors: the script, and the person cutting in the editor. When the
// script changes, compose joins them clip by clip and attribute by attribute: anything touched by hand stays.

const attrs = el => Object.fromEntries((el.attrs ?? []).map(a => [a.name, a.value]))
const kids = el => el.childNodes ?? []
const isEl = x => !!x.tagName
const find = (el, fn) => { for (const c of kids(el)) { if (isEl(c) && fn(c)) return c; const r = find(c, fn); if (r) return r } return null }
const idOf = el => attrs(el).id ?? null
const rootOf = doc => find(doc, e => attrs(e)['data-composition-id'] === 'main')

// The editor rewrites a file in its own style (attribute order, spacing, ids of its own), which is not an edit.
const tidy = (name, v) => {
  if (name === 'style') return v.split(';').map(s => s.replace(/\s+/g, ' ').replace(/\s*:\s*/, ':').trim()).filter(Boolean).sort().join(';')
  if (/^\s*[[{]/.test(v)) { try { return JSON.stringify(JSON.parse(v)) } catch {} }
  return v.trim() !== '' && Number.isFinite(Number(v)) ? String(+Number(v).toFixed(3)) : v.trim()
}
const IGNORE = new Set(['data-hf-id'])
const same = (a, b, name) => (a === undefined || b === undefined ? a === b : tidy(name, a) === tidy(name, b))
function canon(node) {
  if (node.nodeName === '#text') return node.value.replace(/\s+/g, ' ').trim()
  if (node.nodeName === '#comment' || node.nodeName === '#documentType') return ''
  const body = (node.content ? kids(node.content) : kids(node)).map(canon).join('')
  if (!isEl(node)) return body
  const at = Object.entries(attrs(node)).filter(([k]) => !IGNORE.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => ` ${k}="${tidy(k, v)}"`).join('')
  return `<${node.tagName}${at}>${body}</${node.tagName}>`
}
export const canonical = html => canon(/^\s*<!doctype|<html/i.test(html) ? parse(html) : parseFragment(html))
const inner = el => kids(el).map(canon).join('')

export function clips(html) {
  const root = rootOf(parse(html))
  return root ? kids(root).filter(isEl).map(el => ({ id: idOf(el), tag: el.tagName, ...attrs(el) })) : []
}

// Which clips a person changed, added or removed since compose last wrote the file.
export function changes(base, mine) {
  const index = html => new Map(kids(rootOf(parse(html)) ?? {}).filter(isEl).map(e => [idOf(e) ?? canon(e), e]))
  const b = index(base), m = index(mine)
  const out = []
  for (const [id, e] of m) if (!b.has(id)) out.push({ id, what: 'added' }); else if (canon(b.get(id)) !== canon(e)) out.push({ id, what: 'changed' })
  for (const id of b.keys()) if (!m.has(id)) out.push({ id, what: 'removed' })
  return out
}

export function merge(base, mine, theirs) {
  const B = parse(base), M = parse(mine), T = parse(theirs)
  const rb = rootOf(B), rm = rootOf(M), rt = rootOf(T)
  if (!rb || !rm || !rt) return { html: theirs, kept: [], dropped: [] }
  const map = r => new Map(kids(r).filter(isEl).filter(idOf).map(e => [idOf(e), e]))
  const b = map(rb), m = map(rm), t = map(rt)
  const kept = [], dropped = []
  const blend = (mb, mm, mt, inside) => {
    const ab = attrs(mb), am = attrs(mm), at = attrs(mt)
    const out = []
    for (const k of new Set([...Object.keys(am), ...Object.keys(at)])) {
      if (same(am[k], ab[k], k)) { if (at[k] !== undefined) out.push({ name: k, value: at[k] }); else if (IGNORE.has(k)) out.push({ name: k, value: am[k] }); continue }
      if (am[k] === undefined) continue
      // A clip moved by hand keeps its distance from where the script puts it, so edits earlier in the film don't strand it.
      const shift = k === 'data-start' && [ab[k], am[k], at[k]].every(v => Number.isFinite(Number(v)))
      out.push({ name: k, value: shift ? String(+Math.max(0, Number(at[k]) + Number(am[k]) - Number(ab[k])).toFixed(3)) : am[k] })
    }
    const el = { ...mm, attrs: out }
    if (inside && inner(mm) === inner(mb)) el.childNodes = kids(mt)
    return el
  }
  const line = { nodeName: '#text', value: '\n      ' }
  const out = []
  for (const [id, mm] of m) {
    const mb = b.get(id), mt = t.get(id)
    if (!mb) { out.push(mm); kept.push(id) }                       // added by hand
    else if (mt) { if (canon(mm) !== canon(mb)) kept.push(id); out.push(blend(mb, mm, mt, true)) }
    else if (canon(mm) !== canon(mb)) dropped.push(id)             // hand-edited, but the script no longer has it
  }
  for (const [id, mt] of t) if (!m.has(id)) { if (b.has(id)) kept.push(id); else out.push(mt) }  // removed by hand stays removed
  const extra = kids(rm).filter(isEl).filter(e => !idOf(e))
  const root = blend(rb, rm, rt, false)
  rm.attrs = root.attrs
  rm.childNodes = [...out, ...extra].flatMap(e => [line, e]).concat({ nodeName: '#text', value: '\n    ' })
  for (const e of rm.childNodes) e.parentNode = rm
  // Outside the timeline (styles, page script): take the new text wherever the old one was left alone.
  for (const tag of ['style', 'title', 'script']) {
    const pickAll = doc => { const r = []; const walk = n => { for (const c of kids(n)) { if (c === rm || c === rb || c === rt) continue; if (c.tagName === tag) r.push(c); else walk(c) } }; walk(doc); return r }
    const lb = pickAll(B), lm = pickAll(M), lt = pickAll(T)
    lb.forEach((e, i) => { const now = lm.find(x => canon(x) === canon(e)); if (now && lt[i]) { now.attrs = lt[i].attrs; now.childNodes = kids(lt[i]) } })
  }
  return { html: serialize(M), kept: [...new Set(kept)], dropped }
}
