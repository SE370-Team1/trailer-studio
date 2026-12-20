"""The Gate Beneath: the game's own theme, for the 3:00 trailer (2026-12-18).

Two ideas run through it. The Gate motif is D - A - Bb: a fifth up, then a half step that leans on it and will not
resolve. Grandpa's theme is a slow cello song built from the same three notes. Only at the title does the gate open:
the Bb turns to B natural and the motif lands in D major. Then the cello sings Grandpa's theme alone, and the minor
gate comes back once - he is still behind it.

Real recordings only (CC0 orchestra in refs/orchestra), plus the game's own combat and airship sounds
from se370/game/assets/sound as accents. 4/4 at 80 bpm: a beat is 0.75 s, a bar 3 s, 60 bars = 3:00.

  .venv/bin/python music/the-gate-beneath.py     writes the-gate-beneath.wav and .mid
"""
import json, os, sys
import numpy as np
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

Q = .75; BAR = 4 * Q
GAME = os.path.expanduser(os.environ.get('GATE_SOUNDS', '~/dev/se370/game/assets/sound'))
SEAT['violin'] = (.0, .45); BAL.update(violin=1.0)
CH = {'Dm': (38, (62, 65, 69), (38, 45, 50, 53, 57, 62)), 'Bb': (34, (62, 65, 70), (46, 53, 58, 62, 65, 70)),
      'F': (41, (60, 65, 69), (41, 48, 53, 57, 60, 65)), 'C': (36, (60, 64, 67), (48, 55, 60, 64, 67, 72)),
      'Gm': (43, (62, 67, 70), (43, 50, 55, 58, 62, 67)), 'A': (45, (61, 64, 69), (45, 52, 57, 61, 64, 69)),
      'D': (38, (62, 66, 69), (38, 45, 50, 54, 57, 62)), 'Eb': (39, (63, 67, 70), (39, 46, 51, 55, 58, 63))}
GATE = [(62, 1), (69, 1), (70, 2)]           # the gate: D A Bb, leaning, unresolved
OPEN = [(62, 1), (69, 1), (71, 2)]           # the gate opened: D A B
THEME = [[(69, 2), (70, 1), (69, 1)], [(65, 3), (62, 1)], [(67, 2), (65, 1), (67, 1)], [(69, 4)],
         [(69, 2), (72, 1), (70, 1)], [(74, 3), (72, 1)], [(70, 2), (69, 1), (67, 1)], [(69, 3), (None, 1)]]
THEME_CH = ('Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A')
SKY = [[(69, 2), (72, 2)], [(72, 3), (67, 1)], [(69, 2), (74, 2)], [(72, 4)],
       [(69, 2), (72, 1), (74, 1)], [(76, 3), (74, 1)], [(74, 2), (72, 1), (70, 1)], [(72, 4)]]
SKY_CH = ('F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C')
ARC = [(0, .82), (.4, 1), (1, .8)]
BANK = Bank(os.path.join(ROOT, 'refs', 'orchestra'))
S = Stage(BANK, 60 * BAR, 37, 2.9)
bar = lambda b, beat=0: b * BAR + beat * Q

_note = S.note
def note(inst, m, t, dur, vel=.6, gain=1., atk=.004, rel=.22, curve=None, **k):
    """Stay within 3 semitones of a real recording (else move an octave) and never loop a held note: a new bow takes over."""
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

USED = {}
def game(name, t, gain, pan=0., wet=.3):
    """One of the game's own sounds, as recorded in the game (resampled to 48 kHz only)."""
    x, sr = sf.read(os.path.join(GAME, name + '.wav'), dtype='float32', always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    if sr != SR:
        p = np.arange(0, len(x) - 1, sr / SR); x = np.stack([np.interp(p, np.arange(len(x)), x[:, c]) for c in range(2)], 1)
    S.put(x / (np.abs(x).max() or 1), t, .5 * gain, pan, wet); USED[name] = USED.get(name, 0) + 1

def sing(inst, line, t, vel, gain, up=0, atk=.07, rel=.4):
    for m, d in line:
        if m is not None: S.note(inst, m + up, t, d * Q * 1.01, vel, gain, atk=atk, rel=rel, curve=ARC)
        t += d * Q

def pad(inst, notes, t, d, vel, gain, atk=.4, rel=1., curve=ARC):
    for m in notes: S.note(inst, m, t, d, vel, gain, atk=atk, rel=rel, curve=curve)

def harp(c, t, vel, gain, step=.5, up=12, n=8):
    h = CH[c][2] + tuple(m + 12 for m in CH[c][2])
    for j in range(n): S.note('harp', h[j] + up - 12, t + j * Q * step, 1.8, vel, gain, rel=1.2)

def swell(t, d, g, choke=0.):
    S.note('timpani-roll', 38, t - d, d - choke, .85, g, atk=.4, rel=.06, curve=[(0, .03), (.6, .28), (1, 1)])
    S.hit('cymbal', 'softmall_roll2_cresc', t - d, .7 * g, dur=d - choke, atk=.5, rel=.08, curve=[(0, .06), (.6, .35), (1, 1)])

def boom(t, g, root=38):
    S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t, g); S.hit('bigdrum', 'Mallet_hit_ff', t, .8 * g, pitch=-3)
    S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t, .5 * g); S.note('timpani', root + 12 if root < 40 else root, t, 3, .9, .6 * g)

def ostinato(c, t, g, beats=8):
    b, v, h = CH[c]
    for j in range(beats):
        ac = (1, .5, .7, .5, .85, .5, .7, .6)[j % 8]; m = (b + 12, v[0] - 12, b + 12, v[1] - 12)[j % 4]
        S.note('cello-short', m, t + j * Q / 2, .14, g * ac, .65 * ac * g, rel=.1)
        S.note('viola-short', m + 12, t + j * Q / 2, .14, g * ac, .4 * ac * g, rel=.1)

# 0. bumper (bar 0): picture only; the sea of the hall rises under the last second
S.hit('ocean', 'Sus_1', 1.8, .16, dur=14, atk=2.2, rel=4, pitch=-5, wet=.6)

# 1. the gate (bars 1-5): a pedal D, the low horn names the gate, and something answers below
for i in range(5):
    t = bar(1 + i)
    pad('bass', [38], t, BAR, .2, .5, 1.2, 1.4); pad('cello-trem', [50], t, BAR, .2, .25 + .05 * i, 1.2, 1.4)
S.note('bell', 74, bar(1), 7, .5, .45); S.hit('gong', r'hit_p\.', bar(1), .25)
sing('horn', GATE, bar(2), .45, .8, up=-12); sing('horn', GATE, bar(4), .6, .9, up=-12)
S.note('vibes-bowed', 70, bar(2, 2), 2.4, .35, .25, atk=.6, rel=1.4); S.note('vibes-bowed', 70, bar(4, 2), 2.4, .4, .3, atk=.6, rel=1.4)
pad('viola', [62, 65], bar(3), 2 * BAR, .25, .35, 1.4, 1.6)
swell(bar(6), BAR, .7, .25); S.gaps.append((bar(6) - .25, bar(6) - .02))
boom(bar(6), 1.0); game('ImpactShockwave01', bar(6), .55, 0, .45)

# 2. grandpa (bars 6-13): the cello sings his song; harp and soft strings, no drums
for i, c in enumerate(THEME_CH):
    t = bar(6 + i); b, v, h = CH[c]; g = .45 + .03 * i
    pad('bass', [b], t, BAR, .25, g, .7); pad('viola', v[:2], t, BAR, .25, .5 * g, .8)
    i >= 4 and pad('violins', [v[1] + 12, v[2] + 12], t, BAR, .22, .35 * g, .9)
    harp(c, t, .4, .45 + .02 * i)
    sing('cello', THEME[i], t, .55 + .03 * i, 1.05, up=-12, atk=.09)
S.note('bell', 69, bar(13, 2), 3, .4, .3); game('CuePerfect01', bar(13, 3), .18, -.3, .6)

# 3. steal their moves (bars 14-21): the bows start to cut; every second bar a stolen strike lands on the beat
for i, c in enumerate(THEME_CH):
    t = bar(14 + i); b, v, h = CH[c]; g = .74 + .03 * i
    pad('bass', [b], t, BAR, .5, g, .1, .4); pad('viola', v[:2], t, BAR, .45, .5 * g, .2, .5)
    ostinato(c, t, g)
    sing('violins', THEME[i], t, .75, 1.15); sing('cello', THEME[i], t, .65, .7, up=-12)
    i % 2 == 0 and sing('horn', GATE, t, .55, .5, up=-12)
    S.hit('framedrum', 'HDrumL_Hit_v2', t, .3 + .03 * i, pitch=-4); S.hit('framedrum', 'HDrumS_Hit_v2', t + 2 * Q, .2 + .02 * i, pitch=-3)
    S.hit('bassdrum', 'bdrum_mp|bdrum_mf', t, .35 + .04 * i)
    if i % 2: game('SwingBlade0%d' % (1 + i // 2), t + 3 * Q, .45, -.25, .25); game('HitBlade0%d' % (1 + i // 2), t + 3.5 * Q, .5, .2, .25)
    if i in (2, 6): game('HitImpact0%d' % (1 + i // 4), t, .4, 0, .3)
swell(bar(22), BAR, .8, .35); S.gaps.append((bar(22) - .35, bar(22) - .02))

# 4. the world above (bars 22-29): the airship lifts; the key opens into F, the strings breathe out
boom(bar(22), .85, 41); game('ShipTakeoff01', bar(22) - .3, .55, .1, .45)
for k in range(4): game('ShipEngine01', bar(22 + k), .16 - .03 * k, .3, .5)
for i, c in enumerate(SKY_CH):
    t = bar(22 + i); b, v, h = CH[c]; g = .62 + .03 * i
    pad('bass', [b], t, BAR, .45, g, .3); pad('cello', [b + 12], t, BAR, .4, .5 * g, .3); pad('horn', v[:2], t, BAR, .45, .45 * g, .3)
    pad('viola', v[1:], t, BAR, .4, .45 * g, .3)
    harp(c, t, .55, .55, step=.5, n=8)
    sing('violins', SKY[i], t, .75, 1.05); sing('violins', SKY[i], t, .6, .55, up=-12)
    i >= 4 and sing('flute', SKY[i], t, .6, .6, up=12)
    S.note('timpani', b + 12 if b < 40 else b, t, 1.6, .45, .3)
    i % 2 and S.hit('framedrum', 'HDrumL_Hit_v2', t + 2 * Q, .25, pitch=-3)
game('MoveLandHeavy01', bar(29, 3.5), .3, 0, .3)

# 5. the gates (bars 30-37): back to D minor, darker; low brass names the gate over a heavy pulse, the ground breaks
DREAD = ('Dm', 'Eb', 'Dm', 'Eb', 'Gm', 'A', 'Bb', 'A')
for i, c in enumerate(DREAD):
    t = bar(30 + i); b, v, h = CH[c]; g = .65 + .035 * i
    pad('bass', [b], t, BAR, .6, g, .1, .5); pad('cello-trem', [b + 12], t, BAR, .55, .45 * g, .1, .4)
    pad('violins-trem', [v[0] + 12, v[1] + 12], t, BAR, .45, .22 * g, .3, .5)
    i % 2 == 0 and sing('trombone', GATE, t, .65, .85, up=-12); i % 2 == 0 and sing('tuba', GATE, t, .55, .55, up=-24)
    i % 2 and sing('horn', [(None, 2), (69, 1), (70, 1)], t, .6, .75, up=-12)
    for j in (0, 2): S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if j == 0 else 'Hand_hit_mp', t + j * Q, .7 * g, pitch=-3)
    S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .5 * g); S.note('timpani', b + 12 if b < 40 else b, t + 3.5 * Q, .5, .6, .35 * g)
    i >= 4 and ostinato(c, t, g)
game('ImpactFissure01', bar(32), .55, -.15, .35); S.hit('anvil', 'Hit1_v2', bar(32), .2, pitch=-5)
game('ImpactShockwave02', bar(34), .55, .15, .4); game('ImpactSlam01', bar(36), .6, 0, .35); boom(bar(36), .8)
swell(bar(38), BAR, .75, .6); S.gaps.append((bar(38) - .6, bar(38, 3) + .3))

# 6. one breath (bar 38): silence; the solo violin asks the gate's question once, very quietly
sing('violin', [(None, 2), (69, 1), (70, 1)], bar(38), .35, .6)

# 7. tear the arts back (bars 39-49): the whole orchestra takes Grandpa's theme, the gate motif in the horns, stolen hits on 3
CLIMAX = THEME_CH + ('Bb', 'C', 'A')
for i, c in enumerate(CLIMAX):
    t = bar(39 + i); b, v, h = CH[c]; g = .85 + .012 * i; build = i >= 8; last = i == 10
    cut = BAR - .45 if last else BAR; r = .06 if last else .4
    if i in (0, 4, 8): boom(t, 1.15 if i == 0 else 1.0)
    pad('bass', [b], t, cut, .8, g, .05, r); pad('tuba', [b if b > 35 else b + 12], t, cut, .6, .55 * g, .06, r)
    pad('trombone', [v[0] - 12, v[1] - 12], t, cut, .65, .6 * g, .06, r); pad('viola', v[:2], t, cut, .7, .6 * g, .08, r)
    line = THEME[i] if not build else [(v[2] + (0 if i < 10 else 0), 4)]
    if i == 7: line = [(69, 4)]
    sing('violins', line, t, .9, 1.25, atk=.04); sing('violins', line, t, .75, .75, up=-12, atk=.04)
    sing('cello', line, t, .75, .6, up=-24, atk=.04); sing('trumpet', line, t, .7, .55, up=-12, atk=.04)
    sing('horn', GATE if i % 2 == 0 else [(69, 1), (65, 1), (62, 2)], t, .85, .9, up=-12, atk=.04)
    ostinato(c, t, g, 8 if not last else 6)
    for j in range(4):
        if last and j > 2: break
        S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if j % 2 == 0 else 'Hand_hit_mp', t + j * Q, (.85 if j % 2 == 0 else .55) * g, pitch=-2, pan=.2 * (-1) ** j)
    S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .7 * g)
    if i < 8 and i % 2: game('HitImpact0%d' % (2 + i // 2), t + 2 * Q, .55, .15 * (-1) ** i, .3); game('SwingHeft0%d' % (1 + i // 2), t + 1.6 * Q, .35, -.2, .25)
    if build: S.note('violins-trem', v[2] + 12, t, cut, .7, .35, atk=.05, rel=r)
T = bar(51); swell(T, 2 * BAR, 1.0, .6); S.gaps.append((T - .6, T - .02))  # a held breath before the name (bar 50 is the swell)
for k in range(8): S.note('timpani', 45, bar(50, k / 2), .3, .5 + .05 * k, .4)

# 8. the title (bars 51-55): Bb, C, then D major - the gate opens: its Bb becomes B
for k, c in enumerate(('Bb', 'C', 'D')):
    t = T + k * BAR; b, v, h = CH[c]; end = k == 2; L = 3 * BAR if end else BAR
    cv = [(0, 1), (.3, .75), (1, .25)] if end else [(0, .9), (.4, .85), (1, 1)]
    if k != 1: boom(t, 1.6 if k == 0 else 1.45, b); S.hit('gong', r'hit_ff\.', t, .3)
    k == 0 and game('ImpactShockwave03', t, .5, 0, .45)
    end and S.note('bell', 74, t, 7, .85, .7)
    for inst, ms, vel, gg in (('bass', [b, b + 12], .9, .8), ('tuba', [b if b > 35 else b + 12], .75, .7), ('cello', [b + 12, v[0]], .9, .8),
                              ('trombone', [v[0] - 12, v[0]], .75, .8), ('horn', v, .8, .55), ('viola', [m + 12 for m in v[:2]], .85, .7)):
        pad(inst, ms, t, L, vel, gg, .02, 1.8 if end else .35, cv)
    for m in v: S.note('violins-trem', m + 12, t, L, .7, .26, atk=.04, rel=1.4 if end else .2, curve=cv)
    if not end:
        sing('violins', [(v[2] + 12, 4)], t, 1., 1.3, atk=.03); sing('horn', [(v[2], 4)], t, .85, .8, atk=.03)
        for j in range(12): S.note('harp', (h + tuple(m + 12 for m in h))[j], t + j * Q / 3, 1.5, .7, .65, rel=1)
        k == 1 and S.hit('bassdrum', 'bdrum_ff_', t, 1.0)
    else:
        sing('horn', OPEN + [(74, 8)], t, .95, 1.05, atk=.03); sing('trumpet', OPEN + [(74, 8)], t, .8, .6, atk=.03)
        sing('violins', [(m + 12, d) for m, d in OPEN] + [(86, 8)], t, 1., 1.2, atk=.03)
        for j, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86)): S.note('harp', m, t + .4 + j * .1, 3, .5, .7, rel=2)

# 9. echo (bars 56-59): the hall rings; the cello sings Grandpa's first phrase alone, and the gate is shut again
t = bar(56) + .3
S.hit('ocean', 'Sus_2', t - 1, .12, dur=10, atk=2.5, rel=3.5, pitch=-5, wet=.6); pad('cello', [38, 45], t - .5, 4 * BAR, .2, .45, 1.2, 2.6)
sing('cello', THEME[0] + THEME[1], t, .45, .9, up=-12, atk=.12)
sing('violin', GATE, bar(58, 1), .35, .7)
S.note('bell', 70, bar(58, 3), 5, .35, .28); S.hit('chimes', 'windchimes_slowDesc1', bar(58, 3), .04)

out = lambda n: os.path.join(HERE, n); x = S.master(-1.2, .9); save(out('the-gate-beneath.wav'), x, trim=False, fade=2.5)
midi(out('the-gate-beneath.mid'), S.midi, [(0, 80)])
print(json.dumps(dict(seconds=round(len(x) / SR, 2), bpm=80, notes=len(S.midi), game_sounds=USED,
    sections=dict(gate=bar(1), grandpa=bar(6), steal=bar(14), sky=bar(22), gates=bar(30), breath=bar(38), climax=bar(39), title=T, echo=bar(56)))))
