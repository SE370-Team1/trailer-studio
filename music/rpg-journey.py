"""RPG battle-march: 6/8 at 126, war drums, a sliding solo violin, a new key every eight bars. D minor to D major.

Takes its form from refs/remix/248843027-2 (metre, tempo, phrase length, break before the last hit). Tune and harmony are new.
  .venv/bin/python music/rpg-journey.py       writes music/rpg-journey.wav and .mid
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

E = 60 / 252; BAR = 6 * E  # an eighth note, a bar of 6/8
for k, pan in dict(harp=.15, violins=-.2, violin=.04, flute=-.12, horn=-.15, cello=.12, bass=.06, trombone=.1, tuba=.08, vibes=-.05).items(): SEAT[k] = (pan, SEAT[k][1])
BAL.update(harp=.4, violin=1.0)
PC = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
KIND = {'': (4, 7), 'm': (3, 7), 'sus': (5, 7), '5': (12, 7)}
near = lambda pc, c: pc + 12 * round((c - pc) / 12)
def chord(name):
    m, _, b = name.partition('/'); r = m[:2] if m[:2] in PC else m[:1]; a, c = KIND[m[len(r):]]
    return PC[b or r], PC[r], PC[r] + a, PC[r] + c

# tunes: bars of (midi note, eighths); None is a rest
CALL = [[(74, 5), (72, 1)], [(69, 6)], [(74, 2), (76, 1), (77, 3)], [(76, 5), (None, 1)]]
MARCH = [[(74, 3), (77, 2), (76, 1)], [(81, 5), (79, 1)], [(77, 3), (76, 2), (74, 1)], [(76, 6)],
         [(74, 2), (77, 1), (79, 3)], [(81, 3), (84, 3)], [(82, 2), (81, 1), (79, 2), (77, 1)], [(76, 4), (73, 2)]]
SOAR = [[(77, 3), (80, 3)], [(82, 4), (79, 1), (80, 1)], [(84, 6)], [(82, 2), (80, 1), (75, 3)],
        [(77, 2), (79, 1), (80, 3)], [(82, 3), (87, 3)], [(84, 4), (82, 1), (79, 1)], [(76, 6)]]
OPEN = [[(81, 3), (84, 2), (83, 1)], [(86, 5), (83, 1)], [(83, 3), (79, 3)], [(81, 3), (76, 2), (79, 1)],
        [(81, 2), (79, 1), (77, 3)], [(79, 3), (83, 3)], [(81, 6)], [(85, 6)]]
HUSH = [[(62, 3), (65, 2), (64, 1)], [(62, 4), (65, 1), (69, 1)], [(70, 3), (67, 3)], [(69, 2), (73, 4)]]
CROWN = [[(78, 3), (81, 2), (79, 1)], [(79, 3), (76, 2), (79, 1)], [(83, 4), (81, 1), (79, 1)], [(81, 6)],
         [(82, 3), (86, 3)], [(84, 3), (88, 3)], [(86, 6)], [(86, 6)]]
HOME = [[(86, 6)], [(81, 4), (None, 2)], [(81, 4), (79, 1), (78, 1)], [(74, 6)], [(72, 2), (74, 1), (76, 3)], [(74, 6)], [(69, 6)], [(74, 6)], [(74, 6)]]
#       name     chords                                        tune   level
PARTS = [('call', 'D5 D5 Bb A5', CALL, .3), ('march', 'Dm F Bb C Dm F Gm A', MARCH, .58), ('horns', 'Dm Dm/C Bb C Dm/F F Gm A', MARCH, .7),
         ('soar', 'Db Eb Fm Ab/C Db Eb Csus C', SOAR, .78), ('open', 'F G Em Am F G Asus A', OPEN, .93), ('hush', 'Dm Bb Gm A', HUSH, .25),
         ('storm', 'Dm Bb F C Dm F Gm A', MARCH, .95), ('crown', 'D C G/B D Bb C D D', CROWN, 1.), ('hits', 'D5 D5 D5 D5', None, 1.), ('home', 'D5 D5 G/D D5 C/D D5 D5 D5 D5', HOME, .22)]
total = sum(len(p[1].split()) for p in PARTS); END = total * BAR + 3.5
S = Stage(Bank(os.path.join(ROOT, 'refs', 'orchestra')), END, 23, 3.1); rng = S.rng
ARC = [(0, .85), (.4, 1), (1, .82)]

def solo(line, t0, vel, gain, up=0, inst='violin', scoop=2.):
    """One player, one bow: each note slides in from the last, then the vibrato opens as it is held."""
    notes = []; t = t0
    for m, d in line:
        if m is not None: notes.append([m + up, t, d * E])
        t += d * E
    prev = None
    for m, t, d in notes:
        joined = prev is not None and abs(prev[1] + prev[2] - t) < .01; gap = abs(m - prev[0]) if joined else 0
        lead = .05 if joined else .02; rel = .1; n = int((d + lead + rel) * SR); x = np.arange(n) / SR - lead
        src = m - prev[0] if joined else scoop  # how far below (or above) the slide starts
        slide = .07 + .012 * min(gap, 9) if joined else .13; u = np.clip((x + lead) / slide, 0, 1); bend = -src * (1 - u * u * (3 - 2 * u))
        vib = .2 * np.clip((x - .22) / .5, 0, 1) * np.sin(2 * np.pi * (5.4 + .25 * np.sin(x * 1.7)) * x + rng.uniform(0, 6))
        r = S.b.pick(inst, m, vel); a = S.b.audio(r); pos = np.cumsum(2 ** ((m + bend + vib - r['midi']) / 12)) + int((.06 if joined else 0) * SR)
        pos = np.minimum(pos, len(a) - 2); i = pos.astype(int); f = (pos - i)[:, None]; y = a[i] * (1 - f) + a[i + 1] * f
        e = np.interp(x, [-lead, -lead + (.06 if joined else .09), d * .45, d, d + rel], [0, .88, 1, .86, 0]); p, w = SEAT[inst]
        F = np.fft.rfft(y * e[:, None], axis=0); hz = np.fft.rfftfreq(n, 1 / SR)[:, None]; y = np.fft.irfft(F / np.sqrt(1 + (hz / 2400) ** 2), n, axis=0)  # close-miked strings are sharp: step back from the bow
        S.put(y, max(0, t - lead + rng.normal(0, .006)), .085 * (.18 + vel ** 1.5) * BAL[inst] / max(r['rms'], 1e-4) * gain, p, w + .08)
        S.midi.append((inst, m, t, d, vel)); prev = (m, t, d)

def sing(inst, line, t, vel, gain, up=0, atk=.05):
    for m, d in line:
        if m is not None: S.note(inst, m + up, t, d * E * 1.01, vel, gain, atk=atk, rel=.3, curve=ARC)
        t += d * E

def pad(inst, notes, t, d, vel, gain, atk=.25, rel=.7, curve=ARC):
    for m in notes: S.note(inst, m, t, d, vel, gain, atk=atk, rel=rel, curve=curve)

def drums(t, lv, bar, fill=False):
    """War drums in 6/8: weight on one, a push from three to five. Two bars alternate so the loop never shows."""
    w = [1, .16, .56, .62, .72, .36] if bar % 2 == 0 else [.95, .3, .5, .85, .3, .66]
    for j in range(12):
        acc = w[j // 2] if j % 2 == 0 else (.2 if lv > .7 and j in (5, 7, 9, 11) else 0)
        if fill and j >= 4: acc = .45 + .05 * j
        if not acc: continue
        tt = t + j * E / 2; g = acc * lv
        S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if acc > .55 else 'Hand_hit_mp|Sticks_hit_m', tt, 1. * g, vel=min(.99, acc), pitch=-2 if acc > .8 else 0, pan=(-.3, .28, -.12, .18)[j % 4])
        if acc > .5: S.hit('framedrum', 'HDrumL_Hit_v' + ('3' if acc > .8 else '2'), tt, .42 * g, pitch=-4)
    S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .8 * lv); S.hit('bassdrum', 'bdrum_mf|bdrum_f_|bdrum_mp', t + (3 if bar % 2 else 4) * E, .45 * lv)

def strike(t, g, gong=False):
    S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t, g); S.hit('bigdrum', 'Mallet_hit_ff', t, .8 * g, pitch=-3)
    S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t, .62 * g)
    if gong: S.hit('gong', 'hit_ff\\.', t, .32 * g)

def rise(t, d, root, g):
    S.note('timpani-roll', near(root, 45), t - d, d, .85, g, atk=.3, rel=.05, curve=[(0, .04), (.6, .3), (1, 1)])
    S.hit('cymbal', 'softmall_roll2_cresc', t - d, .5 * g, dur=d, atk=.5, rel=.1, curve=[(0, .08), (.6, .35), (1, 1)])

n0 = 0; marks = {}
for q, (name, chords, tune, lv) in enumerate(PARTS):
    chords = chords.split(); N = len(chords); marks[name] = round(n0 * BAR, 2); big = name in ('open', 'storm', 'crown')
    nxt = PARTS[q + 1] if q + 1 < len(PARTS) else None; moving = name in ('march', 'horns', 'soar', 'open', 'storm', 'crown')
    if moving or name == 'hits': strike(n0 * BAR, .55 + .45 * lv, name in ('storm', 'crown', 'hits'))
    if nxt and nxt[0] in ('march', 'horns', 'soar', 'open', 'storm', 'crown', 'hits'): rise((n0 + N) * BAR, 2 * BAR if name in ('call', 'hush') else BAR, chord(nxt[1].split()[0])[0], .5 + .4 * nxt[3])
    for i, c in enumerate(chords):
        t = (n0 + i) * BAR; b, r, a, f = chord(c); line = tune[i] if tune else []; up = lv * (.9 + .1 * i / N)
        if name in ('call', 'home'):
            if i % 2 == 0 and not (name == 'home' and i == 8): pad('bass', [near(b, 37)], t, 2 * BAR, .25, .62, .8, 1.5); pad('cello', [near(2 if name == 'home' else r, 50), near(9 if name == 'home' else f, 57)], t, 2 * BAR, .28, .5, .8, 1.5)
            if c not in ('D5', 'A5'): pad('viola', [near(a, 62), near(f, 66)], t, BAR, .35, .5, .5, 1.2)
            if i % 2 == 0: S.hit('bassdrum', 'bdrum_pp|bdrum_p_', t, .4)
            solo(line, t, .55 if name == 'call' else .5, 1.05 if name == 'call' else .85 - .03 * i)
            if name == 'home':
                for j, m in enumerate((near(r, 50), near(f, 57), near(r, 62), near(f, 69))): i < 8 and S.note('harp', m, t + j * E * 1.5, 1.6, .35, .7, rel=1)
                if i == 1: sing('horn', [(57, 2), (62, 10)], t, .3, .6, atk=.15)
                if i == 7: S.note('vibes-bowed', 81, t, 4, .4, .3, atk=.8, rel=2); S.note('bell', 74, t, 4, .2, .3)
            continue
        if name == 'hush':
            pad('cello', [near(b, 46)], t, BAR, .25, .5, .5, 1); pad('viola', [near(a, 60), near(f, 64)], t, BAR, .3, .42, .5, 1)
            for j, m in enumerate((near(r, 50), near(f, 57), near(r, 62), near(a, 65), near(f, 69), near(r, 74))): S.note('harp', m, t + j * E, 1.4, .4, .75, rel=1)
            solo(line, t, .5, 1.0, up=0); sing('flute', line, t, .4, .3, up=12)
            S.hit('bassdrum', 'muted_mp', t, .5, pitch=-3); S.hit('bassdrum', 'muted_pp', t + 1.2 * E, .3, pitch=-4)
            continue
        if name == 'hits':
            if i in (0, 2):
                if i: strike(t, 1., True)
                S.note('timpani', 50, t, 2.5, .95, .9); L = 1.6 * BAR if i == 0 else 2.4 * BAR
                for inst, m, g in (('tuba', 38, .8), ('trombone', 50, .9), ('trombone', 57, .8), ('horn', 62, .9), ('horn', 57, .8), ('bass', 38, 1), ('cello', 50, .9), ('viola', 69, .7), ('violins', 74, .8), ('violins', 81, .75), ('violins', 86, .6)):
                    S.note(inst, m, t, L, .92, g, atk=.015, rel=1.2, curve=[(0, 1), (.3, .6), (1, .28)])
            if i == 1: [S.hit('bigdrum', 'Sticks_hit_f|Mallet_hit_f', t + j * E, .34 + .09 * j, vel=.8, pan=(-1) ** j * .3) for j in range(1, 6)]; rise(t + BAR, .9 * BAR, 2, .8)
            continue
        # --- moving sections: string engine, drums, harmony, tune
        drums(t, up, i, fill=i == N - 1)
        S.hit('bassdrum', 'roll_long1|roll_quieter', t, .2 * up, dur=BAR, atk=.2, rel=.3)  # the rumble under everything
        pat = (near(b, 45), near(f, 52), near(r, 50), near(b, 45), near(a, 53), near(f, 52))
        for j, m in enumerate(pat):
            acc = (1, .55, .62, .9, .6, .68)[j]
            S.note('cello-short', m, t + j * E, E * .9, min(1, up * acc + .1), .95 * acc * (.45 + .5 * up), rel=.1)
            if name != 'march' or i >= 4: S.note('viola-short', m + 12, t + j * E, E * .85, up * acc, .72 * acc * up, rel=.1)
            if big:
                for h in (0, .5): S.note('violins-short', near((r, f)[(j + int(h * 2)) % 2], 74), t + (j + h) * E, E * .42, up * acc, .34 * acc * up, rel=.08)
        pad('bass', [near(b, 34)], t, BAR, up, .72 * (.5 + .5 * up), .03, .3)
        pad('viola', [near(a, 61), near(f, 65)], t, BAR, .5 * up + .1, .55 * (.5 + .5 * up)); pad('cello', [near(f, 55)], t, BAR, .5, .45 * up)
        wall = {'march': .3, 'horns': .5, 'soar': .62, 'open': .8, 'storm': .95, 'crown': 1.}[name]
        pad('trombone', [near(b, 46), near(f, 51)], t, BAR * .97, .25 + .5 * wall, .55 * wall, .05, .3, [(0, .8), (.3, .7), (1, .95)]); pad('horn', [near(a, 57)], t, BAR * .97, .3 + .4 * wall, .5 * wall, .06, .3)
        if wall > .6: pad('tuba', [near(b, 35)], t, BAR * .97, .6 * wall, .5 * wall, .05, .3)
        if i % 2 == 0: S.note('timpani', near(b, 47), t, 1.6, up, .62 * up)
        if name == 'march': solo(line, t, .65, 1.05, up=-12 if i < 4 else 0); i >= 4 and sing('violins', line, t, .5, .42, up=-12)
        if name == 'horns': sing('horn', line, t, .75, 1.05, up=-12); sing('cello', line, t, .7, .75, up=-12); i % 2 and solo([(None, 2), (near(f, 81), 1), (near(r + 12, 85) if abs(near(r, 85) - near(f, 81)) > 7 else near(r, 85), 3)], t, .55, .5)
        if name == 'soar': solo(line, t, .85, 1.25); sing('violins', line, t, .6, .55, up=-12); i in (2, 5, 7) and sing('horn', [(near(r, 58), 2), (near(a, 60), 1), (near(f, 63), 3)], t, .6, .7)
        if name == 'open': sing('violins', line, t, .85, 1.1); sing('violins', line, t, .7, .6, up=-12); sing('trumpet', line, t, .45, .4, up=-12); sing('flute', line, t, .5, .4); i in (1, 3, 5, 7) and sing('horn', [(near(r, 57), 1), (near(a, 60), 2), (near(f, 64), 3)], t, .75, .9)
        if name == 'storm': sing('violins', line, t, .95, 1.1); sing('violins', line, t, .8, .7, up=-12); sing('horn', line, t, .85, 1.0, up=-12); sing('trumpet', line, t, .6, .5, up=-12); i % 2 and solo([(near(f, 86), 3), (near(a, 88), 2), (near(f, 86), 1)], t, .8, .6)
        if name == 'crown':
            sing('violins', line, t, 1., 1.15); sing('violins', line, t, .9, .8, up=-12); solo(line, t, .9, .9); sing('trumpet', line, t, .7, .6, up=-12); sing('horn', line, t, .85, .85, up=-12 if line[0][0] < 80 else -24)
            if i == 4: strike(t, .8); S.note('bell', 70, t, 4, .7, .5)
    n0 += N

out = os.path.join(HERE, 'rpg-journey.wav'); x = S.master(-1.2, 1.15); save(out, x, fade=2.5)
mid = os.path.join(HERE, 'rpg-journey.mid'); midi(mid, S.midi, [(0, 126)])
raw = open(mid, 'rb').read(); sig = b'\x00\xff\x58\x04\x06\x03\x24\x08'; size = int.from_bytes(raw[18:22], 'big')  # mark the metre as 6/8
open(mid, 'wb').write(raw[:18] + (size + len(sig)).to_bytes(4, 'big') + sig + raw[22:])
print(json.dumps(dict(seconds=round(len(x) / SR, 2), bars=total, notes=len(S.midi), sections=marks)))
