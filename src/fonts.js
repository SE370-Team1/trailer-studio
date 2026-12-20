import { readFileSync } from 'node:fs'
import path from 'node:path'
import { STUDIO_ROOT } from './exec.js'

// Title fonts that ship with the studio (fonts/, open licences) plus the families HyperFrames bundles.
// advance = average capital width in em, measured; it sizes a title so wide and narrow faces look equally big.
export const FONTS_DIR = path.join(STUDIO_ROOT, 'fonts')
const catalog = JSON.parse(readFileSync(path.join(FONTS_DIR, 'catalog.json'), 'utf8'))
export const VENDORED = catalog.fonts
export const BUNDLED_FONTS = catalog.bundled.map(f => f.family)
const byName = new Map([...catalog.bundled.map(f => [f.family, { caps: true, genres: [], ...f }]), ...catalog.fonts.map(f => [f.family, f])])
export const font = family => byName.get(family) ?? null
export const FONT_NAMES = [...byName.keys()]

// Script faces fall apart in all capitals, so they keep the text as typed.
export const upper = family => (font(family)?.caps === false ? 'none' : 'uppercase')
// A line typed in capitals becomes "One Oath Remained" in those faces: script and swash capitals cannot be read in a row.
export const typed = (text, family) => (text && upper(family) === 'none' && /\p{L}{4}/u.test(text) && text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : text)
export const fontAsset = family => { const f = font(family); return f?.file ? `assets/brand/${f.file}` : null }
export const fontFace = families => [...new Set(families)].map(f => { const a = fontAsset(f); return a ? `@font-face { font-family: "${f}"; src: url("${a}"); font-weight: 100 900; }\n    ` : '' }).join('')

// Title size in px: share of the frame height, corrected for the face's width, then shrunk until the text fits.
// The families older films use (bundled with HyperFrames) keep their size, so a re-cut does not change their titles.
export function fitSize({ text, family, share, reference, width, height, frame, scale = 1, tracking = 0, wrap = true, lines = 3 }) {
  const adv = (font(family)?.advance ?? reference) + tracking
  let size = frame * share * scale * (font(family)?.file ? Math.min(1.3, (reference / font(family).advance) ** 0.6) : 1)
  const rows = String(text || ' ').split('\n')
  const longest = Math.max(1, ...(wrap ? rows.flatMap(r => r.split(/\s+/)) : rows).map(w => w.length))
  size = Math.min(size, width / (longest * adv * 1.06))
  if (wrap) for (let i = 0; i < 24; i++) {
    const used = rows.reduce((a, r) => a + Math.max(1, Math.ceil((r.length * adv * size * 1.08) / width)), 0)
    if (used <= lines && used * size <= height) break
    size *= 0.94
  }
  return Math.round(size)
}

// Characters the vendored files cannot draw (they hold the Latin set, which is what English trailers need).
export const missingGlyphs = (text, family) => (font(family)?.file ? [...new Set([...String(text)].filter(c => c.codePointAt(0) > 0xff && !'–—‘’“”…•™€'.includes(c)))] : [])
