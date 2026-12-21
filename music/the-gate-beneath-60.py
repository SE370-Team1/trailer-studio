"""The Gate Beneath: 60-second RPG teaser score (2026-12-21), same theme as music/the-gate-beneath.py.

The Gate motif (D - A - Bb, unresolved) opens and closes it; Grandpa's theme drives the fight; at the logo the
Bb turns to B natural and the gate opens in D major. Real recordings only (CC0 orchestra in refs/orchestra) plus the
game's own combat sounds from se370/game/assets/sound. No synthesis. 4/4 at 80 bpm: a bar is 3 s, 20 bars = 60 s.

Sections (bars): hook 0-2, take them back 3-7, climax 8-9, title 10, the S gate 11-13, black 14, logo 15-17, coming soon 18-19.

  .venv/bin/python music/the-gate-beneath-60.py     writes the-gate-beneath-60.wav and .mid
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
S = Stage(BANK, 20 * BAR, 37, 2.9)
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


# 1. hook (bars 0-2): a pedal D and a far sea; the low horn names the gate; the solo violin asks as the eyes open
S.hit('ocean', 'Sus_1', 0, .14, dur=10, atk=2.5, rel=4, pitch=-5, wet=.6)
for i in range(3):
    t = bar(i)
    pad('bass', [38], t, BAR, .2, .5, 1.2, 1.4); pad('cello-trem', [50], t, BAR, .2, .25 + .05 * i, 1.2, 1.4)
S.note('bell', 74, bar(0, .5), 7, .45, .4); S.hit('gong', r'hit_p\.', bar(0, .5), .22)
sing('horn', GATE, bar(1), .45, .8, up=-12)
S.note('vibes-bowed', 70, bar(1, 2), 2.4, .35, .25, atk=.6, rel=1.4)
pad('viola', [62, 65], bar(1), 2 * BAR, .25, .35, 1.4, 1.6)
sing('violin', [(None, 2), (69, 1), (70, 1)], bar(2), .35, .55)
swell(bar(3), 2., .75, .25); S.gaps.append((bar(3) - .25, bar(3) - .02))
boom(bar(3), 1.0); game('ImpactShockwave01', bar(3), .5, 0, .45)

# 2. take them back (bars 3-7): the bows cut, Grandpa's theme in the violins, a stolen strike on beat 4 of every bar
for i, c in enumerate(THEME_CH[:5]):
    t = bar(3 + i); b, v, h = CH[c]; g = .76 + .035 * i
    pad('bass', [b], t, BAR, .5, g, .1, .4); pad('viola', v[:2], t, BAR, .45, .5 * g, .2, .5)
    ostinato(c, t, g)
    sing('violins', THEME[i], t, .78, 1.15); sing('cello', THEME[i], t, .65, .7, up=-12)
    i % 2 == 0 and sing('horn', GATE, t, .6, .55, up=-12)
    S.hit('framedrum', 'HDrumL_Hit_v2', t, .3 + .03 * i, pitch=-4); S.hit('framedrum', 'HDrumS_Hit_v2', t + 2 * Q, .2 + .02 * i, pitch=-3)
    S.hit('bassdrum', 'bdrum_mp|bdrum_mf', t, .4 + .04 * i)
    game('SwingBlade0%d' % (1 + i % 5), t + 3 * Q, .4, -.25, .25); game('HitBlade0%d' % (1 + i % 5), t + 3.5 * Q, .45, .2, .25)
    if i in (2, 4): game('HitImpact0%d' % (1 + i // 2), t, .4, 0, .3)

# 3. climax (bars 8-9): the whole orchestra, drums on every beat; ends dead on the white flash, then a held breath
for k, i in enumerate((6, 7)):
    t = bar(8 + k); c = THEME_CH[i]; b, v, h = CH[c]; g = .95; last = k == 1
    cut = BAR - .5 if last else BAR; r = .06 if last else .4
    boom(t, 1.15 if k == 0 else 1.0)
    pad('bass', [b], t, cut, .8, g, .05, r); pad('tuba', [b if b > 35 else b + 12], t, cut, .6, .55 * g, .06, r)
    pad('trombone', [v[0] - 12, v[1] - 12], t, cut, .65, .6 * g, .06, r); pad('viola', v[:2], t, cut, .7, .6 * g, .08, r)
    sing('violins', THEME[i], t, .9, 1.25, atk=.04); sing('violins', THEME[i], t, .75, .75, up=-12, atk=.04)
    sing('trumpet', THEME[i], t, .7, .55, up=-12, atk=.04); sing('horn', GATE, t, .85, .9, up=-12, atk=.04)
    ostinato(c, t, g, 8 if not last else 6)
    for j in range(4 if not last else 3):
        S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if j % 2 == 0 else 'Hand_hit_mp', t + j * Q, (.85 if j % 2 == 0 else .6) * g, pitch=-2, pan=.2 * (-1) ** j)
    S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', t, .7 * g)
    game('HitImpact0%d' % (3 + k), t + 2 * Q, .55, .15, .3); game('SwingHeft0%d' % (1 + k), t + 1.6 * Q, .35, -.2, .25)
    last and S.note('violins-trem', v[2] + 12, t, cut, .7, .35, atk=.05, rel=r)
S.gaps.append((bar(10) - .5, bar(10) - .02))

# 4. title (bar 10): one blow in D minor under GO TAKE THEM BACK, left ringing
boom(bar(10), 1.35); S.hit('gong', r'hit_ff\.', bar(10), .28); game('ImpactSlam01', bar(10), .55, 0, .35)
b, v, h = CH['Dm']
for inst, ms, vel, gg in (('bass', [b, b + 12], .85, .7), ('cello', [b + 12, v[0]], .8, .7), ('trombone', [v[0] - 12], .7, .7), ('horn', v, .7, .5)):
    pad(inst, ms, bar(10), BAR, vel, gg, .02, 1.6, [(0, 1), (.4, .6), (1, .3)])
sing('horn', GATE, bar(10), .8, .9, up=-12, atk=.03)

# 5. the S gate (bars 11-13): low strings and harp; the cello sings Grandpa's first phrases, quietly - he is down there
for i, c in enumerate(('Dm', 'Bb', 'A')):
    t = bar(11 + i); b, v, h = CH[c]
    pad('bass', [b], t, BAR, .25, .5, .8, 1.2); pad('viola', v[:2], t, BAR, .22, .3, .9, 1.2)
    harp(c, t, .35, .4)
sing('cello', THEME[0] + THEME[1] + THEME[3], bar(11), .45, .95, up=-12, atk=.1)
S.hit('ocean', 'Sus_2', bar(11), .1, dur=9, atk=2, rel=2.5, pitch=-5, wet=.6)

# 6. black (bar 14): silence but for the gate's question on one violin
sing('violin', [(None, 1), (62, 1), (69, 1), (70, 1)], bar(14), .3, .6)
swell(bar(15), 1.6, .9, .4); S.gaps.append((bar(15) - .4, bar(15) - .02))

# 7. logo (bars 15-17): Bb, C, then D major - the gate opens: its Bb becomes B
T = bar(15)
for k, c in enumerate(('Bb', 'C', 'D')):
    t = T + k * BAR; b, v, h = CH[c]; end = k == 2; L = 3 * BAR if end else BAR
    cv = [(0, 1), (.3, .75), (1, .25)] if end else [(0, .9), (.4, .85), (1, 1)]
    if k != 1: boom(t, 1.5 if k == 0 else 1.4, b); S.hit('gong', r'hit_ff\.', t, .3)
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

# 8. coming soon (bars 18-19): the hall rings out; one last minor gate on the violin - not yet
S.note('bell', 70, bar(18, 2), 5, .35, .28); sing('violin', GATE, bar(18, 1), .3, .6)
S.hit('chimes', 'windchimes_slowDesc1', bar(18, 3), .04)

out = lambda n: os.path.join(HERE, n); x = S.master(-1.2, .9); save(out('the-gate-beneath-60.wav'), x, trim=False, fade=2.5)
midi(out('the-gate-beneath-60.mid'), S.midi, [(0, 80)])
print(json.dumps(dict(seconds=round(len(x) / SR, 2), bpm=80, notes=len(S.midi), game_sounds=USED,
    sections=dict(hook=bar(0), fight=bar(3), climax=bar(8), title=bar(10), gate=bar(11), black=bar(14), logo=T, soon=bar(18)))))
