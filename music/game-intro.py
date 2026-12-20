"""Game intro: a world wakes, the hero's tune from rpg-journey grows, one held breath, then the title lands in D major.

  .venv/bin/python music/game-intro.py        writes game-intro.wav, .mid and logo-sting.wav
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

E = 1 / 3; BAR = 2.0  # 6/8, two slow beats a bar: every bar is two seconds, so cuts are easy to place
for k, pan in dict(harp=.15, violins=-.15, violin=.02, flute=-.12, horn=-.12, cello=.1, bass=.04, trombone=.1, tuba=.06, trumpet=.08, vibes=0).items(): SEAT[k] = (pan, SEAT[k][1])
BAL.update(harp=.4, violin=1.0)
# chord: bass, pad voicing, harp notes
CH = {'D5': (38, (57, 62), (50, 57, 62, 64, 69, 74)), 'Dm': (38, (57, 62, 65), (50, 57, 62, 65, 69, 74)), 'F': (41, (57, 60, 65), (53, 57, 60, 65, 69, 72)),
      'Bb': (34, (58, 62, 65), (46, 53, 58, 62, 65, 70)), 'C': (36, (60, 64, 67), (48, 55, 60, 64, 67, 72)), 'Gm': (31, (58, 62, 67), (43, 50, 55, 58, 62, 67)),
      'A': (33, (57, 61, 64), (45, 52, 57, 61, 64, 69)), 'D': (38, (57, 62, 66), (50, 57, 62, 66, 69, 74)), 'G/D': (38, (59, 62, 67), (50, 55, 59, 62, 67, 71))}
DAWN = [[(None, 3), (69, 3)], [(74, 5), (76, 1)], [(77, 4), (76, 1), (74, 1)], [(76, 6)]]
HERO = [[(74, 3), (77, 2), (76, 1)], [(81, 5), (79, 1)], [(77, 3), (76, 2), (74, 1)], [(76, 6)],
        [(74, 2), (77, 1), (79, 3)], [(81, 3), (84, 3)], [(82, 2), (81, 1), (79, 2), (77, 1)], [(76, 4), (None, 2)]]
TITLE = [[(78, 3), (81, 3)], [(79, 3), (84, 3)], [(83, 3), (86, 3)], [(86, 12)]]
LAST = [[(None, 2), (81, 2), (78, 2)], [(74, 9)]]
ARC = [(0, .82), (.4, 1), (1, .8)]; BANK = Bank(os.path.join(ROOT, 'refs', 'orchestra'))

def stage(seconds, seed):
    S = Stage(BANK, seconds, seed, 3.4); rng = S.rng
    def solo(line, t, vel, gain, inst='violin'):
        prev = None
        for m, d in line:
            d *= E; t0 = t; t += d
            if m is None: prev = None; continue
            lead = .06 if prev else .02; rel = .18; n = int((d + lead + rel) * SR); x = np.arange(n) / SR - lead; jump = m - prev if prev else 1.5
            u = np.clip((x + lead) / (.09 + .013 * min(abs(jump), 9)), 0, 1); bend = -jump * (1 - u * u * (3 - 2 * u))
            vib = .18 * np.clip((x - .3) / .6, 0, 1) * np.sin(2 * np.pi * 5.3 * x + rng.uniform(0, 6)); r = BANK.pick(inst, m, vel); a = BANK.audio(r)
            pos = np.minimum(np.cumsum(2 ** ((m + bend + vib - r['midi']) / 12)) + (.06 * SR if prev else 0), len(a) - 2); i = pos.astype(int); f = (pos - i)[:, None]
            e = np.interp(x, [-lead, -lead + .1, d * .45, d, d + rel], [0, .85, 1, .82, 0]); F = np.fft.rfft((a[i] * (1 - f) + a[i + 1] * f) * e[:, None], axis=0)
            y = np.fft.irfft(F / np.sqrt(1 + (np.fft.rfftfreq(n, 1 / SR)[:, None] / 2200) ** 2), n, axis=0); p, w = SEAT[inst]
            S.put(y, max(0, t0 - lead), .085 * (.18 + vel ** 1.5) * BAL[inst] / max(r['rms'], 1e-4) * gain, p, w + .1); S.midi.append((inst, m, t0, d, vel)); prev = m
    def sing(inst, line, t, vel, gain, up=0, atk=.07):
        for m, d in line:
            if m is not None: S.note(inst, m + up, t, d * E * 1.01, vel, gain, atk=atk, rel=.4, curve=ARC)
            t += d * E
    def pad(inst, notes, t, d, vel, gain, atk=.4, rel=1., curve=ARC):
        for m in notes: S.note(inst, m, t, d, vel, gain, atk=atk, rel=rel, curve=curve)
    return S, solo, sing, pad

def title(S, solo, sing, pad, t0, bars):
    """The logo lands on the first beat of 'bars': a hit, then the tune climbs to a high D and rings."""
    def hit(t, g):
        S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t, g); S.hit('bigdrum', 'Mallet_hit_ff', t, .8 * g, pitch=-3); S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t, .6 * g); S.note('timpani', 50, t, 3, .9, .6 * g)
    for k, (c, line) in enumerate(bars):
        t = t0 + k * BAR; b, v, h = CH[c]; end = k == len(bars) - 1; L = 2.3 * BAR if end else BAR; cv = [(0, 1), (.35, .7), (1, .3)] if end else [(0, .9), (.4, .85), (1, 1)]; a = .02
        if k == 0 or end: hit(t, 1.7 if k == 0 else 1.4); S.hit('gong', 'hit_ff\\.', t, .28); S.note('bell', 74, t, 5, .8, .7)
        for inst, ms, vel, g in (('bass', [b, 38 if b == 38 else b + 12], .9, .8), ('tuba', [b if b > 35 else b + 12], .75, .7), ('cello', [b + 12, v[0]], .9, .8), ('trombone', [v[0] - 7 if c == 'C' else 50, v[0]], .75, .8), ('horn', v, .8, .5), ('viola', [m + 12 for m in v[:2]], .85, .7)):
            pad(inst, ms, t, L, vel, g, a, 1.6 if end else .35, cv)
        for m in v: S.note('violins-trem', m + 12, t, L, .7, .28, atk=.04, rel=1.2 if end else .2, curve=cv)
        ln = [(line[0][0], 14)] if end else line
        sing('violins', ln, t, 1., 1.5, atk=.03); sing('violins', ln, t, .9, .85, up=-12, atk=.03); sing('trumpet', ln, t, .8, .75, up=-12, atk=.03); sing('horn', ln, t, .9, .8, up=-24 if line[0][0] > 82 else -12, atk=.03)
        for j in range(12 if not end else 0): S.note('harp', (h + tuple(m + 12 for m in h))[j], t + j * E / 2, 1.5, .7, .7, rel=1)
        if not end:
            for j, g in ((0, .9), (3, .6), (5, .5)): (k or j) and S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f', t + j * E, .8 * g, pitch=-2, pan=.2 * (-1) ** j); (k and j == 0) and S.hit('bassdrum', 'bdrum_ff_|bdrum_f_', t, .7)
        else:
            for j, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90)): S.note('harp', m, t + .5 + j * .085, 3, .5, .7, rel=2)

def swell(S, t, d, g, choke=.0):
    S.note('timpani-roll', 45, t - d, d - choke, .85, g, atk=.4, rel=.06, curve=[(0, .03), (.6, .28), (1, 1)]); S.hit('cymbal', 'softmall_roll2_cresc', t - d, .7 * g, dur=d - choke, atk=.5, rel=.08, curve=[(0, .06), (.6, .35), (1, 1)])

def intro():
    S, solo, sing, pad = stage(19 * BAR + 4.5, 12)
    S.hit('ocean', 'Sus_1', 0, .2, dur=15, atk=3, rel=6, pitch=-4, wet=.5); S.hit('chimes', 'windchimes_slowAsc1', 1.2, .1); S.note('bell', 62, .05, 6, .5, .5)
    for i, c in enumerate(('D5', 'D5', 'Bb', 'A')):  # the world, before anyone is in it
        t = i * BAR; b, v, h = CH[c]
        pad('bass', [b], t, BAR, .22, .55, .9, 1.4); pad('cello', [b + 12 if b > 33 else b + 12, v[0]], t, BAR, .25, .42, .9, 1.4); i > 1 and pad('viola', v[1:], t, BAR, .3, .42, .8, 1.4)
        for j, m in enumerate(h): S.note('harp', m, t + j * E, 2, .35, .7, rel=1.2)
        S.note('vibes-bowed', (81, 81, 77, 76)[i], t, BAR, .4, .3, atk=.8, rel=1.5); solo(DAWN[i], t, .45, .85)
    for i, c in enumerate(('Dm', 'F', 'Bb', 'C')):  # someone sets out: horn and cello
        t = (4 + i) * BAR; b, v, h = CH[c]; g = .55 + .07 * i
        pad('bass', [b], t, BAR, .4, g); pad('cello', [b + 12], t, BAR, .4, .7 * g); pad('viola', v[:2], t, BAR, .45, .8 * g); pad('violins', [v[1] + 12, v[2] + 12], t, BAR, .4, .6 * g, .5)
        sing('horn', HERO[i], t, .6, 1.05, up=-12); sing('cello', HERO[i], t, .55, .7, up=-12); i % 2 and sing('flute', [(None, 3), (v[1] + 24, 1), (v[2] + 24, 2)], t, .5, .5)
        for j, m in enumerate(h): S.note('harp', m, t + j * E, 1.6, .45, .75, rel=1)
        S.hit('bassdrum', 'bdrum_mp|bdrum_mf', t, .45 + .06 * i); S.hit('framedrum', 'HDrumL_Hit_v2', t + 3 * E, .26 + .04 * i, pitch=-4); S.hit('framedrum', 'HDrumL_Hit_v2', t + 5 * E, .18 + .04 * i, pitch=-3)
    swell(S, 8 * BAR, BAR, .45)
    for i, c in enumerate(('Dm', 'F', 'Gm', 'A')):  # an army of them
        t = (8 + i) * BAR; b, v, h = CH[c]; g = .78 + .07 * i; cut = BAR - .62 if i == 3 else BAR; r = .06 if i == 3 else .4
        pad('bass', [b], t, cut, .7, g, .06, r); pad('tuba', [b if b > 35 else b + 12], t, cut, .5, .55 * g, .08, r); pad('trombone', [v[0]] if i < 3 else v[:2], t, cut, .6, .7 * g, .08, r); pad('viola', v[:2], t, cut, .65, .7 * g, .1, r)
        sing('violins', HERO[4 + i], t, .85, 1.15); sing('violins', HERO[4 + i], t, .7, .7, up=-12); sing('horn', HERO[4 + i], t, .8, .9, up=-12); sing('trumpet', HERO[4 + i], t, .5, .4, up=-12)
        for j in range(6):
            if i == 3 and j > 3: break
            ac = (1, .5, .6, .85, .55, .7)[j]; m = (b + 12 if b < 36 else b, v[0], v[1], b + 12 if b < 36 else b, v[1], v[0])[j]
            for h2 in (0, .5): S.note('cello-short', m, t + (j + h2) * E, .15, g * ac, .75 * ac * g, rel=.1); S.note('viola-short', m + 12, t + (j + h2) * E, .15, g * ac, .5 * ac * g, rel=.1)
            S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if ac > .6 else 'Hand_hit_mp', t + j * E, .75 * ac * g, vel=ac * .95, pitch=-2, pan=.25 * (-1) ** j)
        S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .75 * g); S.note('timpani', (50, 53, 43, 45)[i], t, 1.6, .7, .5 * g)
    T = 12 * BAR; swell(S, T, 1.5 * BAR, .85, .6); S.gaps.append((T - .58, T - .03))  # one held breath before the name
    title(S, solo, sing, pad, T, [('D', TITLE[0]), ('C', TITLE[1]), ('G/D', TITLE[2]), ('D', TITLE[3])])
    t = T + 5.2 * BAR
    solo(LAST[0], t, .5, 1.05); solo(LAST[1], t + BAR, .45, 1.); pad('cello', [50, 57], t - .5, 2 * BAR, .25, .7, 1, 2.2); S.hit('ocean', 'Sus_2', t - 1, .12, dur=8, atk=3, rel=4, pitch=-4, wet=.5); S.hit('chimes', 'windchimes_slowDesc1', t + BAR, .06)
    return S, T

def sting():
    S, solo, sing, pad = stage(13, 5); T = 2 * BAR
    for i, c in enumerate(('Bb', 'C')):
        b, v, h = CH[c]; t = i * BAR
        for inst, ms, g in (('bass', [b], .9), ('cello', [b + 12, v[0]], .7), ('horn', v, .7), ('viola', v[:2], .6), ('violins', [m + 12 for m in v], .6), ('trombone', [v[0]], .7)):
            for m in ms: S.swell(inst, m, t, BAR, .12 + .35 * i, .5 + .5 * i, g, rel=.12)
        for j, m in enumerate(h + tuple(m + 12 for m in h)): S.note('harp', m, t + j * E / 2, 1.5, .6, .8, rel=.8)
    swell(S, T, 1.6 * BAR, .85); title(S, solo, sing, pad, T, [('D', TITLE[3])]); return S, T

S, T = intro(); out = lambda n: os.path.join(HERE, n); x = S.master(-1.2, .9); save(out('game-intro.wav'), x, trim=False, fade=2.5)
mid = out('game-intro.mid'); midi(mid, S.midi, [(0, 90)]); raw = open(mid, 'rb').read(); sig = b'\x00\xff\x58\x04\x06\x03\x24\x08'
open(mid, 'wb').write(raw[:18] + (int.from_bytes(raw[18:22], 'big') + len(sig)).to_bytes(4, 'big') + sig + raw[22:])
L, t = sting(); y = L.master(-1.2, .9); save(out('logo-sting.wav'), y, fade=2.5)
print(json.dumps(dict(seconds=round(len(x) / SR, 2), titleAt=T, sting=round(len(y) / SR, 2), stingTitleAt=t, notes=len(S.midi), sections=dict(dawn=0, setout=8, army=16, title=24, ring=30, last=34.4))))
