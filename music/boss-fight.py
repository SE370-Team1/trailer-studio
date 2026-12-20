"""Boss fight: 4/4 at 150, D minor. The boss (low brass, a half-step and a tritone) against the hero's tune from rpg-journey.

  .venv/bin/python music/boss-fight.py        writes boss-fight.wav, .mid and boss-fight-loop.wav (phase one to the duel, seamless)
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from orchestra import BAL, SEAT, Bank, Stage, save, midi, SR

BPM = 150; E = 30 / BPM; BAR = 8 * E  # an eighth note, a bar of 4/4
for k, pan in dict(harp=.15, violins=-.2, violin=.04, horn=-.15, cello=.1, bass=.04, trombone=.12, tuba=.06, trumpet=.1).items(): SEAT[k] = (pan, SEAT[k][1])
BAL.update(harp=.4, violin=1.0)
PC = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
KIND = {'': (4, 7), 'm': (3, 7), 'dim': (3, 6), '5': (12, 7)}
near = lambda pc, c: pc + 12 * round((c - pc) / 12)
def chord(name):
    m, _, b = name.partition('/'); r = m[:2] if m[:2] in PC else m[:1]; a, c = KIND[m[len(r):]]
    return PC[b or r], PC[r], PC[r] + a, PC[r] + c

# bars of (midi note, eighths); None is a rest. Almost everything leans 3+3+2.
BOSS = [[(50, 3), (51, 3), (50, 2)], [(56, 6), (55, 2)], [(50, 3), (51, 3), (53, 2)], [(49, 8)],
        [(50, 3), (51, 3), (50, 2)], [(56, 3), (57, 3), (58, 2)], [(57, 3), (56, 3), (53, 2)], [(52, 4), (49, 4)]]
HERO = [[(74, 3), (77, 3), (76, 2)], [(81, 6), (79, 2)], [(77, 3), (76, 3), (74, 2)], [(76, 8)],
        [(74, 3), (77, 3), (79, 2)], [(81, 4), (84, 4)], [(82, 3), (81, 3), (79, 2)], [(76, 4), (73, 4)]]
FLASH = [[(None, 2), (74, 1), (76, 1), (77, 4)], [(82, 3), (81, 3), (77, 2)], [(None, 2), (79, 1), (81, 1), (82, 4)], [(81, 3), (79, 3), (76, 2)],
         [(None, 2), (77, 1), (79, 1), (81, 4)], [(84, 3), (81, 3), (79, 2)], [(None, 2), (82, 1), (79, 1), (75, 4)], [(79, 8)]]
GRIEF = [[(65, 3), (68, 3), (67, 2)], [(72, 6), (70, 2)], [(68, 3), (67, 3), (65, 2)], [(67, 8)],
         [(77, 4), (80, 4)], [(77, 5), (74, 3)], [(79, 3), (77, 3), (74, 2)], [(76, 4), (73, 4)]]
DM = 'Dm Ddim Eb A/Db Dm Bb/D Dm/F A'; FM = 'Fm Fdim Gb C/E Fm Db/F Fm/Ab C'
#        name     chords                        level
PARTS = [('wake', 'D5 D5 D5 D5', .3), ('phase1', DM, .78), ('grip', DM, .85), ('chase', 'Dm Bb Gm A Dm F Eb C', .74), ('phase2', FM, .92),
         ('grief', 'Fm Db Bbm C Db Bb Gm A', .26), ('rise', 'Dm Ebm Em A', .6), ('rage', DM, 1.), ('duel', 'Dm Bb F C Dm F Gm A', 1.), ('kill', 'D5 Eb D5 D5 D5 D5', 1.)]
MOVING = ('phase1', 'grip', 'chase', 'phase2', 'rise', 'rage', 'duel')
ARC = [(0, .85), (.4, 1), (1, .82)]; BRAAM = [(0, .9), (.12, 1), (.5, .72), (1, .8)]
BANK = Bank(os.path.join(ROOT, 'refs', 'orchestra'))

def play(parts, seed, tail=4.):
    total = sum(len(p[1].split()) for p in parts); S = Stage(BANK, total * BAR + tail, seed, 2.7); rng = S.rng

    def solo(line, t, vel, gain, inst='violin'):
        """One bow: each note slides in from the last, then the vibrato opens as it is held."""
        prev = None
        for m, d in line:
            d = d * E; t0 = t; t += d
            if m is None: prev = None; continue
            lead = .045 if prev else .02; rel = .1; n = int((d + lead + rel) * SR); x = np.arange(n) / SR - lead
            jump = m - prev if prev else 1.5; u = np.clip((x + lead) / (.06 + .01 * min(abs(jump), 9)), 0, 1); bend = -jump * (1 - u * u * (3 - 2 * u))
            vib = .2 * np.clip((x - .18) / .4, 0, 1) * np.sin(2 * np.pi * 5.7 * x + rng.uniform(0, 6))
            r = BANK.pick(inst, m, vel); a = BANK.audio(r); pos = np.minimum(np.cumsum(2 ** ((m + bend + vib - r['midi']) / 12)) + (.06 * SR if prev else 0), len(a) - 2)
            i = pos.astype(int); f = (pos - i)[:, None]; e = np.interp(x, [-lead, -lead + .07, d * .45, d, d + rel], [0, .9, 1, .86, 0])
            F = np.fft.rfft((a[i] * (1 - f) + a[i + 1] * f) * e[:, None], axis=0); hz = np.fft.rfftfreq(n, 1 / SR)[:, None]
            y = np.fft.irfft(F / np.sqrt(1 + (hz / 2400) ** 2), n, axis=0); p, w = SEAT[inst]
            S.put(y, max(0, t0 - lead + rng.normal(0, .005)), .085 * (.18 + vel ** 1.5) * BAL[inst] / max(r['rms'], 1e-4) * gain, p, w + .08)
            S.midi.append((inst, m, t0, d, vel)); prev = m
    def sing(inst, line, t, vel, gain, up=0, atk=.04, curve=ARC, hold=1.01):
        for m, d in line:
            if m is not None: S.note(inst, m + up, t, d * E * hold, vel, gain, atk=atk, rel=.25, curve=curve)
            t += d * E
    def pad(inst, notes, t, d, vel, gain, atk=.2, rel=.5, curve=ARC):
        for m in notes: S.note(inst, m, t, d, vel, gain, atk=atk, rel=rel, curve=curve)
    def strike(t, g, gong=False):
        S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t, g); S.hit('bigdrum', 'Mallet_hit_ff', t, .85 * g, pitch=-3); S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t, .6 * g)
        if gong: S.hit('gong', 'hit_ff\\.', t, .34 * g)
    def swell(t, d, root, g):
        S.note('timpani-roll', near(root, 45), t - d, d, .9, g, atk=.3, rel=.05, curve=[(0, .04), (.6, .3), (1, 1)])
        S.hit('cymbal', 'softmall_roll2_cresc', t - d, .6 * g, dur=d, atk=.4, rel=.08, curve=[(0, .08), (.6, .35), (1, 1)])
    def drums(t, lv, bar, mode, fill):
        """3+3+2 on the big drums. 'rage' fills every sixteenth; a fill ends each eight bars."""
        acc = {0: 1, 6: .86, 12: .78, 3: .4, 8: .46, 10: .36, 14: .55} if bar % 2 == 0 else {0: 1, 4: .42, 6: .86, 9: .4, 12: .8, 14: .62, 15: .4}
        if mode == 'rage': acc = {j: {0: 1, 3: .7, 6: .92, 9: .7, 12: .9, 14: .75}.get(j, .34) for j in range(16)}
        if mode == 'rise': acc = {j: .3 + .04 * j for j in range(0, 16, 4 if bar == 0 else 2 if bar < 3 else 1)}
        if fill: acc = {**{j: v for j, v in acc.items() if j < 8}, **{j: .5 + .06 * (j - 8) for j in range(8, 16)}}
        for j, a in acc.items():
            tt = t + j * E / 2; g = a * lv
            S.hit('bigdrum', 'Mallet_hit_f|Sticks_hit_f' if a > .6 else 'Hand_hit_mp|Sticks_hit_m', tt, 1.05 * g, vel=min(.99, a), pitch=-3 if a > .85 else 0, pan=(-.32, .3, -.1, .2)[j % 4])
            if a > .5: S.hit('framedrum', 'HDrumL_Hit_v' + ('3' if a > .75 else '2'), tt, .42 * g, pitch=-4)
            if a > .75 and mode != 'rise': S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', tt, .78 * g)
    def engine(t, lv, c, dark, high):
        """Sixteenths in the strings; the accents spell the chord, and the last one is the boss's half-step."""
        b, r, a, f = chord(c); base = near(b, 38); tones = {3: near(f, 46), 6: base + 12, 9: near(f, 46), 12: near(a, 50), 14: base + (13 if dark else 12)}
        for j in range(16):
            m = tones.get(j, base); ac = 1 if j in (0, 6, 12) else .8 if j in tones else .5; tt = t + j * E / 2
            S.note('cello-short', m, tt, E * .45, min(1, lv * ac + .08), .95 * ac * (.45 + .5 * lv), rel=.08)
            if j % 2 == 0 or ac > .6: S.note('bass-short', near(b, 33) if ac < .9 else near(b, 33), tt, E * .45, lv * ac, .7 * ac * lv, rel=.08)
            S.note('viola-short', m + 12, tt, E * .42, lv * ac, .62 * ac * lv, rel=.08)
            if high: S.note('violins-short', near((r, f, a, f)[j % 4], 76), tt, E * .42, lv * ac, .4 * ac * lv, rel=.07)

    n0 = 0; marks = {}
    for q, (name, cs, lv) in enumerate(parts):
        cs = cs.split(); N = len(cs); T0 = n0 * BAR; marks.setdefault(name, round(T0, 2)); nxt = parts[q + 1] if q + 1 < len(parts) else None
        if name in MOVING and name != 'rise': strike(T0, 1. if name == 'phase1' else .6 + .4 * lv, name in ('phase1', 'phase2', 'rage', 'duel'))
        if nxt and nxt[0] in MOVING and name != 'wake': swell(T0 + N * BAR, BAR * (2 if name in ('grief', 'rise') else 1), chord(nxt[1].split()[0])[0], .45 + .4 * nxt[2])
        for i, c in enumerate(cs):
            t = T0 + i * BAR; b, r, a, f = chord(c); up = lv * (.92 + .08 * i / N)
            if name == 'wake':  # something moves in the dark
                if i == 0:
                    pad('bass-trem', [38], t, 3 * BAR, .3, .7, 1.2, .3); pad('cello-trem', [38, 45], t, 3 * BAR, .3, .5, 1.5, .3, [(0, .3), (1, 1.2)])
                    S.hit('gong', 'scrape_2', t + .3, .3); S.note('bell', 62, t, 6, .8, 1.1); S.hit('gong', 'hit_p\\.', t, .4)
                if i in (0, 1): S.hit('bassdrum', 'muted_mp', t + 4 * E, .8, pitch=-3); S.hit('bassdrum', 'muted_pp', t + 5.4 * E, .5, pitch=-4)
                if i == 1: sing('tuba', [(38, 3), (39, 3), (38, 2)], t, .5, .8, atk=.1); sing('trombone', [(50, 3), (51, 3), (50, 2)], t, .35, .6, atk=.12)
                if i == 2:
                    for m, g in ((32, .8), (44, .9), (50, .7), (56, .7)): S.swell('tuba' if m < 40 else 'trombone' if m < 51 else 'horn', m, t, BAR, .2, 1, g, rel=.06)
                    for k, m in enumerate((74, 75, 80, 81)): S.swell('violins-trem', m, t, BAR, .05, .9, .5, rel=.05)
                    swell(t + BAR, BAR, 2, .8)
                if i == 3: S.gaps.append((t + .02, t + BAR - .5 * E)); S.hit('bassdrum', 'muted_mp', t + 4 * E, 1.6, pitch=-3)
                continue
            if name == 'grief':  # the hero is down: one cello, then one violin, over a heartbeat
                pad('bass', [near(b, 34)], t, BAR, .25, .55, .4, .9); pad('cello', [near(f, 50)], t, BAR, .25, .4, .5, .9); pad('viola', [near(a, 60), near(f, 64)], t, BAR, .3, .48, .5, .9)
                solo(GRIEF[i], t, .6, 1.15 if i < 4 else 1.05, 'cello' if i < 4 else 'violin')
                for j, m in enumerate((near(r, 50), near(f, 57), near(a, 62), near(f, 69))): S.note('harp', m, t + j * 2 * E, 1.3, .35, .7, rel=1)
                S.hit('bassdrum', 'muted_mp', t, .7, pitch=-3); S.hit('bassdrum', 'muted_pp', t + 1.3 * E, .45, pitch=-4)
                if i >= 4: sing('horn', [(near(r, 57), 8)], t, .35, .4, atk=.3)
                continue
            if name == 'kill':
                stabs = {0: (0, 3, 6), 1: (0, 3, 6), 2: (0,), 3: (0,)}.get(i, ())
                for s in stabs:
                    tt = t + s * E; end = i == 3; long = i == 3; L = 2.6 * BAR if long else 1.6 * E
                    strike(tt, 1. if end or s == 0 else .8, end)
                    S.note('timpani', near(r, 50), tt, 2.5 if long else .6, .95, .5); v = [('tuba', near(r, 38), .9), ('trombone', near(r, 50), .95), ('trombone', near(f, 45), .8), ('horn', near(r, 62), .9), ('horn', near(f, 57), .8), ('bass', near(r, 38), 1), ('cello', near(r, 50), .9), ('viola', near(f, 69), .7), ('violins', near(r, 74), .9), ('violins', near(f, 81), .8)]
                    for inst, m, g in v:
                        if not long and inst in ('tuba', 'trombone', 'horn', 'bass', 'cello', 'viola', 'violins'): inst += '-short'
                        S.note(inst, m, tt, L, .95, g, atk=.01, rel=1.4 if long else .12, curve=[(0, 1), (.3, .55), (1, .22)] if long else None)
                if i == 2: S.gaps.append((t + 2.2 * E, t + BAR - .03))
                if i == 3: S.note('bell', 62, t, 5, .9, .9)
                if i == 4: solo([(None, 2), (69, 3), (72, 1), (74, 10)], t, .5, .75)
                continue
            fill = i == N - 1 and name != 'rise'; dark = name in ('phase1', 'grip', 'phase2', 'rage')
            drums(t, up * (.85 if name == 'chase' else 1), i, name, fill)
            if name == 'rise': up = .45 + .16 * i
            engine(t, up, c, dark, name in ('rise', 'rage', 'duel') or name == 'grip' and i >= 4)
            S.hit('bassdrum', 'roll_long1|roll_quieter', t, .2 * up, dur=BAR, atk=.15, rel=.3)
            if i % 2 == 0 or name in ('rage', 'duel'): S.note('timpani', near(b, 46), t, 1.4, up, .5 * up); S.note('timpani', near(f, 46), t + 6 * E, .8, up * .8, .38 * up)
            if dark:
                k = 3 if name == 'phase2' else 0; line = [(m + k, d) for m, d in BOSS[i]]; g = {'phase1': .85, 'grip': .95, 'phase2': 1.1, 'rage': 1.15}[name]
                sing('trombone', line, t, up, g, atk=.015, curve=BRAAM, hold=.96); sing('tuba', line, t, up, .8 * g, up=-12, atk=.02, curve=BRAAM, hold=.96)
                if name != 'phase1' or i >= 4: sing('horn', line, t, up, .85 * g, up=12 if name in ('phase2', 'rage') else 0, atk=.02, curve=BRAAM, hold=.96)
                if name in ('phase2', 'rage'): sing('cello', line, t, up, .6, atk=.03); S.hit('anvil', 'Hit1_v3|Hit2_v3', t + 4 * E, .34 * up, pitch=-4); S.hit('metal', 'metal_hit(1|6|8)\\.', t, .22 * up, pitch=-6)
                pad('violins-trem', [near(r, 74), near(f, 80)] + ([near(a, 86)] if name in ('phase2', 'rage') else []), t, BAR, up, .42 * up, .04, .2, [(0, 1), (.4, .6), (1, 1)])
                pad('viola', [near(a, 61), near(f, 65)], t, BAR, .5 * up, .5 * up)
                if i in (1, 5) and name != 'phase1': sing('violins', [(None, 4), (near(f, 86), 1), (near(a, 84), 1), (near(r, 80), 2)], t, up, .7 * up, atk=.02)  # strings answer with a scream
                if name == 'rage': sing('trumpet', line, t, .85, .7, up=12, atk=.02, curve=BRAAM, hold=.94)
            if name == 'chase':
                scale = [near(r, 74), near(r, 74) + 2, near(a, 77), near(f, 81)]
                for j in range(16): S.note('violins-short', scale[(0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 2, 3, 2, 1, 2)[j]] - 12, t + j * E / 2, E * .42, up * (1 if j % 4 == 0 else .7), .62 * up, rel=.07)
                solo(FLASH[i], t, .8, 1.2); i % 2 and sing('horn', [(near(r, 58), 3), (near(a, 60), 3), (near(f, 62), 2)], t, .65, .7)
                pad('viola', [near(a, 61), near(f, 65)], t, BAR, .5, .5); pad('trombone', [near(r, 46), near(f, 51)], t, BAR * .95, .45, .42, .05, .2)
            if name == 'rise':
                for m in (r, a, f): S.swell('violins-trem', near(m, 74 + 2 * i), t, BAR, .4 + .1 * i, .6 + .13 * i, .55, rel=.1)
                S.swell('horn', near(r, 58), t, BAR, .3, .6 + .12 * i, .8, rel=.1); S.swell('trombone', near(f, 50), t, BAR, .3, .6 + .12 * i, .8, rel=.1)
            if name == 'duel':
                line = HERO[i]
                sing('violins', line, t, 1., 1.35); sing('violins', line, t, .9, .8, up=-12); sing('horn', line, t, .9, 1.2, up=-12); sing('trumpet', line, t, .8, .75, up=-12); solo(line, t, .85, .6)
                if i in (3, 7): sing('trombone', [(50, 3), (51, 3), (50, 2)] if i == 3 else [(45, 3), (46, 3), (45, 2)], t, .95, 1., atk=.015, curve=BRAAM)  # the boss is still there
                else: pad('trombone', [near(r, 46), near(f, 51)], t, BAR * .96, .8, .75, .03, .2, BRAAM)
                pad('tuba', [near(b, 36)], t, BAR * .96, .75, .6, .03, .2, BRAAM); pad('viola', [near(a, 61), near(f, 65)], t, BAR, .6, .55)
        n0 += N
    return S, marks, total

out = lambda n: os.path.join(HERE, n)
S, marks, total = play(PARTS, 31); x = S.master(-1.2, 1.9); save(out('boss-fight.wav'), x, fade=2.5); midi(out('boss-fight.mid'), S.midi, [(0, BPM)])
# the loop is played twice and the second pass kept, so its first bar already rings with the end of its last one
body = PARTS[1:9]; L, _, nb = play(body + body, 47, 2.); y = L.master(-1.2, 1.2); n = int(round(nb / 2 * BAR * SR)); z = y[n:2 * n].copy(); k = int(.03 * SR); w = np.linspace(0, 1, k)[:, None]
z[-k:] = z[-k:] * np.cos(w * np.pi / 2) ** 2 + y[n - k:n] * np.sin(w * np.pi / 2) ** 2
import soundfile as sf
sf.write(out('boss-fight-loop.wav'), z, SR, subtype='PCM_24')
print(json.dumps(dict(seconds=round(len(x) / SR, 2), loop=round(len(z) / SR, 3), bars=total, notes=len(S.midi), sections=marks)))
