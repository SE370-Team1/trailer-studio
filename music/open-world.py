"""Open-world theme: wide and majestic, but gentle. D major, about two minutes, played by the CC0 orchestra.

  .venv/bin/python music/open-world.py        writes music/open-world.wav and .mid
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

# This piece is thin at the start, so the usual stage seats would leave it leaning left: seat the players closer in.
# (The recordings are already stereo.) The harp sits under the tune, not over it.
for k, pan in dict(harp=.12, violins=-.12, violin=-.1, flute=-.12, horn=-.12, cello=.08, bass=.08, trombone=.05, tuba=.1, vibes=-.05).items(): SEAT[k] = (pan, SEAT[k][1])
BAL.update(harp=.36, piano=.5, flute=.66)

# chord: bass note, pad voicing, colour notes the harp may touch
CH = {
    'D': (38, (57, 62, 66), (50, 57, 62, 64, 66, 69, 74, 78)), 'D/F#': (42, (57, 62, 69), (54, 57, 62, 66, 69, 74, 76, 78)),
    'G': (31, (59, 62, 66), (43, 50, 55, 59, 62, 66, 71, 74)), 'Bm': (35, (59, 62, 66), (47, 54, 59, 62, 66, 69, 74, 78)),
    'A': (33, (57, 61, 64), (45, 52, 57, 61, 64, 69, 73, 76)), 'Asus': (33, (57, 62, 64), (45, 52, 57, 62, 64, 69, 74, 76)),
    'A/C#': (37, (57, 64, 69), (49, 57, 61, 64, 69, 73, 76, 81)), 'Em': (40, (59, 62, 67), (52, 55, 59, 62, 67, 71, 74, 79)),
    'C': (36, (60, 64, 67), (48, 55, 60, 64, 66, 67, 72, 76)), 'Bb': (34, (58, 62, 65), (46, 53, 58, 62, 65, 70, 74, 77)),
}
THEME = [[(74, 1.5), (76, .5), (81, 2)], [(83, 1.5), (81, .5), (78, 2)], [(74, 1.5), (76, .5), (78, 2)], [(76, 3)],
         [(74, 1.5), (76, .5), (81, 2)], [(83, 1), (86, 1.5), (81, 1.5)], [(79, 1.5), (78, .5), (76, 2)], [(74, 1), (76, 3)]]
ROAD = [[(59, 1.5), (61, .5), (62, 2)], [(62, 2), (59, 2)], [(57, 1.5), (62, .5), (66, 2)], [(64, 3), (61, 1)],
        [(59, 1.5), (61, .5), (62, 1), (66, 1)], [(62, 3), (64, 1)], [(64, 1.5), (62, .5), (60, 2)], [(64, 4)]]
PARTS = [  # name, bpm, chords
    ('dawn', 72, ['D', 'G', 'D', 'Asus']),
    ('meadow', 74, ['D', 'G', 'Bm', 'A', 'D/F#', 'G', 'Em', 'Asus']),
    ('road', 76, ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'C', 'A']),
    ('vista', 78, ['D', 'G', 'Bm', 'A/C#', 'D/F#', 'G', 'C', 'Asus']),
    ('summit', 75, ['Bb', 'C', 'D', 'D']),
    ('rest', 68, ['G', 'D/F#', 'Asus', 'D', 'D']),
]
bars = []; t = .4
for name, bpm, chords in PARTS:
    for i, c in enumerate(chords):
        b = bpm - (6 * max(0, i - 1) if name == 'rest' else 4 if name == 'summit' and i == 3 else 0)  # the ending slows down
        bars.append((name, i, c, t, 60 / b)); t += 240 / b
END = t + 5
S = Stage(Bank(os.path.join(ROOT, 'refs', 'orchestra')), END, 11, 3.6); rng = S.rng
ARC = [(0, .8), (.4, 1), (1, .75)]

def sing(inst, notes, t, q, vel, gain, up=0, atk=.09, **k):
    """A legato line: notes overlap a little and each one blooms, so the phrase breathes."""
    b = 0
    for m, d in notes:
        S.note(inst, m + up, t + b * q, d * q * 1.02, vel, gain, atk=atk, rel=.45, curve=ARC, **k); b += d

def pad(inst, notes, t, d, vel, gain, atk=.7, rel=1.3, curve=ARC):
    for m in notes: S.note(inst, m, t, d, vel, gain * 1.4, atk=atk, rel=rel, curve=curve)

def ripple(inst, notes, t, q, gain, order=(0, 2, 3, 4, 6, 5, 4, 3), vel=.35, every=.5):
    for j, o in enumerate(order):
        S.note(inst, notes[o], t + j * every * q, q * 3, vel, gain * (1.15 if j == 0 else .8 + .25 * np.sin(np.pi * j / len(order))), rel=1.2, human=1.8)

def bloom(t, g, d=3.):  # soft-mallet cymbal swelling into a downbeat
    S.hit('cymbal', 'softmall_roll2_cresc', t - d, g, dur=d, atk=.9, rel=.5, curve=[(0, .08), (.6, .35), (1, 1)])

for name, i, c, t, q in bars:
    L = 4 * q; bass, v, arp = CH[c]; low = bass + 12 if bass < 36 else bass
    if name == 'dawn':
        if i == 0:
            S.hit('ocean', 'Sus_1', 0, .16, dur=20, atk=5, rel=8, pitch=-4, wet=.5)  # wind over grass
            S.hit('chimes', 'windchimes_slowAsc1', t + 2 * q, .09)
        pad('bass', [38], t, L, .2, .4, 1.2, 1.6); pad('cello', [50, 57], t, L, .2, .3, 1.2, 1.6)
        if i: pad('viola', v[1:], t, L, .25, .26, 1.2, 1.6)
        ripple('harp', arp, t, q, .62, (0, 2, 4, 6) if i < 2 else (0, 2, 3, 4, 6, 5, 4, 3), every=1 if i < 2 else .5)
        S.note('vibes-bowed', (81, 78, 81, 76)[i], t + q, L, .4, .24, atk=1, rel=1.8)
        if i == 2: sing('horn', [(57, 1), (62, 5)], t, q, .3, .42, atk=.2)  # far-off call
    elif name == 'meadow':
        g = .34 + .02 * i
        pad('bass', [bass], t, L, .22, g * 1.1); pad('cello', [low + 12 if low < 43 else low], t, L, .25, g * .8)
        pad('viola', v[:2], t, L, .3, g * .85); pad('violins', [v[2]] if i < 4 else [v[2], v[1] + 12], t, L, .25, g * .7)
        ripple('harp', arp, t, q, .6)
        sing('flute', THEME[i], t, q, .5, 1.0)
        if i >= 4: sing('violin', THEME[i], t, q, .3, .36, up=-12, atk=.14)
        if i == 7: bloom(t + L, .2)
    elif name == 'road':
        g = .46 + .035 * i
        pad('bass', [bass], t, L, .35, g); pad('viola', v[:2], t, L, .4, g * .8, .4); pad('violins', [v[1] + 12, v[2] + 12], t, L, .35, g * .62, .5)
        ripple('harp', arp, t, q, .5); ripple('piano', [m + 12 for m in arp], t, q, .26, (6, 4, 5, 3, 6, 4, 5, 2), .3)
        for j, m in enumerate((low, low + 7 if c != 'Asus' else low + 7, low + 12, low + 7)): S.note('cello-pizz', m, t + j * q, q, .4, .5, rel=.5)
        sing('horn', ROAD[i], t, q, .45, .82); sing('cello', ROAD[i], t, q, .45, .62, atk=.12)
        if i >= 4: sing('flute', [(v[2] + 12, 2), (v[1] + 24, 2)], t, q, .4, .42)
        S.hit('framedrum', 'HDrumL_Hit_v2', t, .2 + .02 * i, pitch=-4); S.hit('framedrum', 'HDrumL_Hit_v2', t + 2.5 * q, .12 + .015 * i, pitch=-3)
        if i == 7:
            S.note('timpani-roll', 45, t, L, .5, .55, atk=1, rel=.12, curve=[(0, .05), (.6, .35), (1, 1)]); bloom(t + L, .42)
            S.note('harp', 57, t + 3 * q, 2, .5, .5); [S.note('harp', m, t + (3 + k / 8) * q, 2, .5, .5, rel=.8) for k, m in enumerate((61, 64, 66, 69, 71, 73, 76, 78))]
    elif name in ('vista', 'summit'):
        g = .82 if name == 'vista' else (.95, 1.02, 1.08, .8)[i]
        pad('bass', [bass] + ([bass + 12] if bass < 36 else []), t, L, .6, g * .72, .12, .7); pad('cello', [low + 12 if low < 43 else low, v[0]], t, L, .6, g * .55, .15, .7)
        pad('viola', v, t, L, .55, g * .5, .2, .7); pad('horn', [v[0], v[1]], t, L, .5, g * .5, .25, .7)
        pad('trombone', [low + 12 if low < 43 else low, v[0]], t, L, .35, g * .42, .3, .7); pad('tuba', [low], t, L, .35, g * .34, .3, .7)
        ripple('harp', [m + 12 for m in arp], t, q, .55, vel=.6)
        soft = [(0, 1), (2, .6), (3.5, .4)]
        for b, h in soft: S.hit('bassdrum', 'bdrum_mp|bdrum_mf', t + b * q, .34 * g * h); S.hit('framedrum', 'HDrumL_Hit_v2', t + b * q, .22 * g * h, pitch=-4)
        if name == 'vista':
            sing('violins', THEME[i], t, q, .75, 1.0); sing('violins', THEME[i], t, q, .6, .62, up=-12); sing('flute', THEME[i], t, q, .6, .5)
            answer = {1: [(62, 2), (66, 2)], 3: [(57, 1), (61, 1), (64, 2)], 5: [(62, 1.5), (59, .5), (62, 2)], 7: [(62, 2), (64, 2)]}.get(i)  # horns answer the long notes
            if answer: sing('horn', answer, t, q, .6, .95)
            if i in (0, 4): S.hit('cymbal', 'softmall_mp', t, .3); S.note('timpani', 50 if i == 0 else 42, t, 2.5, .5, .5)
            if i == 7: S.note('timpani-roll', 45, t, L, .5, .55, atk=1, rel=.15, curve=[(0, .05), (.6, .35), (1, 1)]); bloom(t + L, .5)
        else:
            line = [[(77, 2), (82, 2)], [(79, 2), (84, 2)], [(81, 1.5), (83, .5), (86, 2)], [(86, 3.6)]][i]
            sing('violins', line, t, q, .85, 1.05, atk=.12); sing('violins', line, t, q, .7, .7, up=-12, atk=.12)
            sing('trumpet', line, t, q, .3, .34, up=-12, atk=.16); sing('horn', [[(62, 4)], [(64, 4)], [(62, 1.5), (64, .5), (66, 2)], [(66, 3.6)]][i], t, q, .6, .85)
            if i < 3: S.note('timpani', (46, 48, 50)[i], t, 2.5, .6, .55)
            if i == 1: bloom(t + L, .5)
            if i == 2: S.hit('cymbal', 'crash_hit_mp_loose', t, .34); S.note('bell', 74, t, 6, .4, .4)
    else:
        last = i == 4
        if last: continue
        g = .4 - .04 * i; hold = L if i < 3 else L * 1.9
        pad('bass', [bass], t, hold, .22, g, .6, 2.2); pad('cello', [low + 12 if low < 43 else low], t, hold, .25, g * .8, .6, 2.2)
        pad('viola', v[:2], t, hold, .3, g * .8, .6, 2.2); pad('violins', [v[2], v[1] + 12], t, hold, .25, g * .62, .8, 2.4)
        ripple('harp', arp, t, q, .55 - .04 * i)
        line = [[(83, 1.5), (81, .5), (78, 2)], [(74, 1.5), (76, .5), (81, 2)], [(79, 1), (76, 3)], [(78, 1), (76, 1), (74, 4)]][i]
        sing('flute', line, t, q, .4, .82)
        if i == 1: sing('horn', [(57, 1), (62, 3)], t, q, .3, .4, atk=.2)
        if i == 3:
            for k, m in enumerate((50, 57, 62, 64, 66, 69, 74, 76, 81, 86)): S.note('harp', m, t + 4 * q + k * .11, 4, .35, .55, rel=2)  # last roll of the harp
            S.note('vibes-bowed', 81, t + 2 * q, 6, .4, .26, atk=1, rel=2.5); S.note('bell', 74, t + 4 * q, 6, .2, .22)
            S.hit('chimes', 'windchimes_slowDesc1', t + 5 * q, .07); S.hit('ocean', 'Sus_2', t - 2, .12, dur=14, atk=4, rel=6, pitch=-4, wet=.5)

out = os.path.join(HERE, 'open-world.wav'); x = S.master(-1.5, .7); save(out, x, fade=3)
midi(os.path.join(HERE, 'open-world.mid'), S.midi, [(b[3], 60 / b[4]) if n else (0, 60 / b[4]) for n, b in enumerate(bars)])
marks = {}
for n, b in enumerate(bars): marks.setdefault(b[0], round(b[3], 2))
print(json.dumps(dict(seconds=round(len(x) / SR, 2), notes=len(S.midi), sections=marks)))
