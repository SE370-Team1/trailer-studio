// A scene's `time` keys slow it down or speed it up. film(t): seconds of film from scene time 0 to t; scene(s): the way back.
export function sceneClock(keys = []) {
  const steps = [{ t: 0, film: 0, rate: 1 }]
  for (const k of keys ?? []) {
    const last = steps.at(-1)
    if (k.t <= last.t) last.rate = k.rate
    else steps.push({ t: k.t, film: last.film + (k.t - last.t) / last.rate, rate: k.rate })
  }
  const step = (field, v) => steps.findLast(s => s[field] <= v) ?? steps[0]
  return {
    film: t => { const s = step('t', t); return s.film + (t - s.t) / s.rate },
    scene: x => { const s = step('film', x); return s.t + (x - s.film) * s.rate },
  }
}
