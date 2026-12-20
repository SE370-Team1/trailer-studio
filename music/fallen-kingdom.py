"""Fallen kingdom: a lament for an old realm in F minor, an erhu-like violin over zither, the army rises, one held breath, then the title lands Db - Eb - F major and the violin mourns once more.

  .venv/bin/python music/fallen-kingdom.py     writes fallen-kingdom.wav and .mid
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

BAR = 1.5; E = BAR / 6  # 6/8 at 80 dotted-quarter: every bar is 1.5 s
SEAT['violin'] = (.05, .45); SEAT['zither'] = (-.3, .5); BAL.update(violin=1.0, zither=.75)
# chord: bass, pad voicing, arpeggio notes
CH = {'F5': (41, (53, 60), (41, 48, 53, 60, 65, 72)), 'Fm': (41, (60, 65, 68), (41, 48, 53, 56, 60, 65)), 'Db': (37, (61, 65, 68), (37, 44, 49, 53, 56, 61)),
      'Bbm': (34, (61, 65, 70), (46, 53, 58, 61, 65, 70)), 'C': (36, (60, 64, 67), (48, 55, 60, 64, 67, 72)), 'Eb': (39, (63, 67, 70), (39, 46, 51, 55, 58, 63)),
      'Cm': (36, (60, 63, 67), (48, 55, 60, 63, 67, 72)), 'F': (41, (60, 65, 69), (41, 48, 53, 57, 60, 65))}
LAMENT = [[(72, 3), (75, 2), (77, 1)], [(80, 4), (77, 1), (75, 1)], [(77, 3), (73, 2), (72, 1)], [(72, 6)],
          [(72, 2), (75, 1), (77, 3)], [(80, 3), (82, 2), (84, 1)], [(82, 3), (80, 2), (77, 1)], [(77, 4), (None, 2)]]
RISE = [[(77, 3), (80, 3)], [(79, 3), (82, 3)], [(84, 4), (82, 1), (79, 1)], [(80, 6)],
        [(80, 2), (82, 1), (84, 3)], [(87, 3), (85, 2), (84, 1)], [(85, 3), (84, 2), (82, 1)], [(79, 3), (76, 2), (None, 1)]]
TITLE = [[(77, 3), (80, 3)], [(79, 3), (82, 3)], [(81, 6)]]
ECHO = [[(None, 2), (72, 2), (75, 2)], [(77, 3), (75, 1), (72, 2)], [(72, 9)]]
ARC = [(0, .82), (.4, 1), (1, .8)]; BANK = Bank(os.path.join(ROOT, 'refs', 'orchestra'))
S = Stage(BANK, 28 * BAR + 3, 21, 3.6); rng = S.rng
_note = S.note
def note(inst, m, t, dur, vel=.6, gain=1., atk=.004, rel=.22, curve=None, **k):
    """Keep every note close to a real recording: no note is pitched more than 3 semitones from what was played
    (move it an octave instead), and no note outlasts its recording (a new bow stroke takes over, as a player would)."""
    rows = [r for r in BANK.by[inst] if 'midi' in r]
    near = lambda p: min(abs(r['midi'] - p) for r in rows)
    if near(m) > 3: m = min((m - 12, m + 12, m - 24, m + 24), key=lambda p: (near(p) > 3, abs(p - m)))
    best = min(near(m) + .7, 99); room = min(r['dur'] for r in rows if abs(r['midi'] - m) <= best) / 2 ** (max(0, m - min(rows, key=lambda r: abs(r['midi'] - m))['midi']) / 12)
    if dur + rel <= room * .85: return _note(inst, m, t, dur, vel, gain, atk=atk, rel=rel, curve=curve, **k)
    c = curve or [(0, 1), (1, 1)]; cv = lambda f: float(np.interp(f, [p[0] for p in c], [p[1] for p in c]))
    step = room * .6; ov = .45; a = 0.
    while a < dur - .05:
        b = min(dur, a + step); fa, fb = a / dur, b / dur; last = b >= dur
        sub = [(0, cv(fa))] + [((p[0] - fa) / (fb - fa), p[1]) for p in c if fa < p[0] < fb] + [(1, cv(fb))]
        _note(inst, m, t + a, b - a + (0 if last else ov), vel, gain, atk=atk if a == 0 else ov, rel=rel if last else ov, curve=sub, log=a == 0, **k); a = b
S.note = note

def solo(line, t, vel, gain, inst='violin'):
    """An erhu-like line: every jump slides in from the last note; the vibrato is the player's own."""
    prev = None
    for m, d in line:
        d *= E; t0 = t; t += d
        if m is None: prev = None; continue
        lead = .08 if prev else .03; rel = .25; n = int((d + lead + rel) * SR); x = np.arange(n) / SR - lead; jump = m - prev if prev else 2
        u = np.clip((x + lead) / (.09 + .012 * min(abs(jump), 9)), 0, 1); bend = -jump * (1 - u * u * (3 - 2 * u))
        vib = 0; r = BANK.pick(inst, m, vel); a = BANK.audio(r)
        pos = np.minimum(np.cumsum(2 ** ((m + bend + vib - r['midi']) / 12)) + (.06 * SR if prev else 0), len(a) - 2); i = pos.astype(int); f = (pos - i)[:, None]
        e = np.interp(x, [-lead, -lead + .12, d * .4, d, d + rel], [0, .8, 1, .78, 0]); F = np.fft.rfft((a[i] * (1 - f) + a[i + 1] * f) * e[:, None], axis=0)
        y = np.fft.irfft(F / np.sqrt(1 + (np.fft.rfftfreq(n, 1 / SR)[:, None] / 2600) ** 2), n, axis=0); p, w = SEAT[inst]
        S.put(y, max(0, t0 - lead), .085 * (.18 + vel ** 1.5) * BAL[inst] / max(r['rms'], 1e-4) * gain, p, w + .1); S.midi.append((inst, m, t0, d, vel)); prev = m

def sing(inst, line, t, vel, gain, up=0, atk=.07):
    for m, d in line:
        if m is not None: S.note(inst, m + up, t, d * E * 1.01, vel, gain, atk=atk, rel=.4, curve=ARC)
        t += d * E

def pad(inst, notes, t, d, vel, gain, atk=.4, rel=1., curve=ARC):
    for m in notes: S.note(inst, m, t, d, vel, gain, atk=atk, rel=rel, curve=curve)

def zither(c, t, vel, gain, up=12, step=1):
    for j, m in enumerate(CH[c][2]): S.note('zither', m + up, t + j * E * step, 2.2, vel, gain, rel=1.4)

def swell(t, d, g, choke=0.):
    S.note('timpani-roll', 41, t - d, d - choke, .85, g, atk=.4, rel=.06, curve=[(0, .03), (.6, .28), (1, 1)])
    S.hit('cymbal', 'softmall_roll2_cresc', t - d, .7 * g, dur=d - choke, atk=.5, rel=.08, curve=[(0, .06), (.6, .35), (1, 1)])

def boom(t, g):
    S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t, g); S.hit('bigdrum', 'Mallet_hit_ff', t, .8 * g, pitch=-3); S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t, .55 * g)
    S.note('timpani', 41, t, 3, .9, .6 * g)

# 1. mist (bars 0-3): the ruins before anyone speaks
S.hit('ocean', 'Sus_1', 0, .22, dur=9, atk=2.5, rel=4, pitch=-5, wet=.55); S.hit('gong', 'hit_p\\.', .05, .3); S.note('bell', 65, .05, 6, .55, .55)
S.hit('chimes', 'windchimes_slowDesc1', 2.2, .07)
for i, c in enumerate(('F5', 'F5', 'Db', 'C')):
    t = i * BAR; b, v, h = CH[c]
    pad('bass', [b], t, BAR, .2, .5, 1, 1.4); pad('cello', [b + 12, b + 19], t, BAR, .22, .4, 1, 1.4)
    i % 2 == 0 and zither(c, t, .35, .55, step=1.5)
    S.note('vibes-bowed', (77, 77, 80, 79)[i], t, BAR, .35, .25, atk=.9, rel=1.5)

# 2. lament (bars 4-11): the violin sings for what was lost
for i, c in enumerate(('Fm', 'Db', 'Bbm', 'C', 'Fm', 'Db', 'Eb', 'Fm')):
    t = (4 + i) * BAR; b, v, h = CH[c]; g = .5 + .05 * i
    pad('bass', [b], t, BAR, .3, g, .6); pad('cello', [b + 12], t, BAR, .32, .7 * g, .6); pad('viola', v[:2], t, BAR, .3, .6 * g, .6)
    i >= 4 and pad('violins', [v[1] + 12, v[2] + 12], t, BAR, .3, .45 * g, .7)
    zither(c, t, .4, .5 + .03 * i)
    solo(LAMENT[i], t, .55 + .03 * i, 1.0)
    i >= 4 and sing('cello', [(None, 3), (v[0] - 12, 3)], t, .4, .45)
    if i >= 4:
        S.hit('framedrum', 'HDrumL_Hit_v2', t, .2 + .03 * i, pitch=-4); S.hit('framedrum', 'HDrumS_Hit_v2', t + 3 * E, .14 + .02 * i, pitch=-3)
        S.hit('bassdrum', 'bdrum_mp|bdrum_mf', t, .3 + .04 * i)
swell(12 * BAR, BAR, .55)

# 3. rise (bars 12-19): the banners go up, the whole hall takes the tune
for i, c in enumerate(('Db', 'Eb', 'Cm', 'Fm', 'Db', 'Eb', 'Bbm', 'C')):
    t = (12 + i) * BAR; b, v, h = CH[c]; g = .78 + .035 * i; last = i == 7; cut = BAR - .55 if last else BAR; r = .06 if last else .4
    if i in (0, 4): boom(t, 1.15 if i == 0 else 1.0)
    pad('bass', [b], t, cut, .7, g, .06, r); pad('tuba', [b if b > 35 else b + 12], t, cut, .55, .55 * g, .08, r)
    pad('trombone', [v[0] - 12, v[0]], t, cut, .6, .6 * g, .08, r); pad('viola', v[:2], t, cut, .65, .65 * g, .1, r)
    sing('violins', RISE[i], t, .85, 1.15); sing('violins', RISE[i], t, .7, .7, up=-12); sing('horn', RISE[i], t, .8, .95, up=-12); sing('cello', RISE[i], t, .7, .55, up=-24)
    for j in range(6):
        if last and j > 3: break
        ac = (1, .5, .6, .85, .5, .7)[j]; m = (b + 12, v[0], v[1], b + 12, v[1], v[0])[j]
        for h2 in (0, .5): S.note('cello-short', m - 12 if m > 55 else m, t + (j + h2) * E, .13, g * ac, .7 * ac * g, rel=.1); S.note('viola-short', m + 12 if m < 55 else m, t + (j + h2) * E, .13, g * ac, .45 * ac * g, rel=.1)
        S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if ac > .6 else 'Hand_hit_mp', t + j * E, .75 * ac * g, vel=ac * .95, pitch=-2, pan=.25 * (-1) ** j)
    S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .7 * g); S.note('timpani', b + 12 if b < 38 else b, t, 1.4, .7, .45 * g)
    i % 2 and zither(c, t, .6, .45, up=24, step=.5)
T = 20 * BAR; swell(T, 1.5 * BAR, .9, .55); S.gaps.append((T - .55, T - .03))  # one held breath before the name

# 4. title (bars 20-23): Db, Eb, then F major - the dawn after the lament
for k, c in enumerate(('Db', 'Eb', 'F')):
    t = T + k * BAR; b, v, h = CH[c]; end = k == 2; L = 3 * BAR if end else BAR; cv = [(0, 1), (.35, .7), (1, .25)] if end else [(0, .9), (.4, .85), (1, 1)]
    if k != 1: boom(t, 1.7 if k == 0 else 1.45); S.hit('gong', 'hit_ff\\.', t, .3)
    end and S.note('bell', 77, t, 6, .85, .7)
    for inst, ms, vel, g in (('bass', [b, b + 12], .9, .8), ('tuba', [b if b > 35 else b + 12], .75, .7), ('cello', [b + 12, v[0]], .9, .8), ('trombone', [v[0] - 12, v[0]], .75, .8), ('horn', v, .8, .55), ('viola', [m + 12 for m in v[:2]], .85, .7)):
        pad(inst, ms, t, L, vel, g, .02, 1.8 if end else .35, cv)
    for m in v: S.note('violins-trem', m + 12, t, L, .7, .28, atk=.04, rel=1.4 if end else .2, curve=cv)
    ln = [(TITLE[k][0][0], 18)] if end else TITLE[k]
    sing('violins', ln, t, 1., 1.5, atk=.03); sing('violins', ln, t, .9, .85, up=-12, atk=.03); sing('trumpet', ln, t, .8, .75, up=-12, atk=.03); sing('horn', ln, t, .9, .85, up=-12, atk=.03)
    if not end:
        for j in range(12): S.note('harp', (h + tuple(m + 12 for m in h))[j], t + j * E / 2, 1.5, .7, .7, rel=1)
        for j, gg in ((3, .7), (5, .55)): S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f', t + j * E, .8 * gg, pitch=-2, pan=.2 * (-1) ** j)
        k == 1 and S.hit('bassdrum', 'bdrum_ff_', t, 1.0)
    else:
        for j, m in enumerate((53, 60, 65, 69, 72, 77, 81, 84, 89)): S.note('harp', m, t + .4 + j * .09, 3, .5, .7, rel=2)
        zither('F', t + 1.2, .45, .4, up=24, step=.6)

# 5. echo (bars 24-27): the hall rings out; the violin returns to the minor, alone
t = 24 * BAR + .4
S.hit('ocean', 'Sus_2', t - 1, .13, dur=7, atk=2.5, rel=3.5, pitch=-5, wet=.55); pad('cello', [41, 48], t - .6, 3 * BAR, .22, .6, 1, 2.4)
for i, line in enumerate(ECHO): solo(line, t + i * BAR, .45, .95)
S.hit('chimes', 'windchimes_slowDesc1', t + 2 * BAR, .05); S.note('bell', 65, t + 2 * BAR, 5, .4, .35)

out = lambda n: os.path.join(HERE, n); x = S.master(-1.2, .9); save(out('fallen-kingdom.wav'), x, trim=False, fade=2.5)
mid = out('fallen-kingdom.mid'); midi(mid, S.midi, [(0, 120)]); raw = open(mid, 'rb').read(); sig = b'\x00\xff\x58\x04\x06\x03\x24\x08'
open(mid, 'wb').write(raw[:18] + (int.from_bytes(raw[18:22], 'big') + len(sig)).to_bytes(4, 'big') + sig + raw[22:])
print(json.dumps(dict(seconds=round(len(x) / SR, 2), titleAt=T, notes=len(S.midi), sections=dict(mist=0, lament=4 * BAR, rise=12 * BAR, title=T, echo=24 * BAR))))
