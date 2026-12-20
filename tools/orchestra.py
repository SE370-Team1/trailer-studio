"""Plays the CC0 orchestra in refs/orchestra: a kit of acoustic trailer sounds, and a score written to the cut.

  orchestra.py index <dir>                     measure pitch, level and attack of every recording
  orchestra.py kit   <dir> <out> <spec.json>   render the sound-effect kit (spec: key, seed)
  orchestra.py score <dir> <out.wav> <spec.json>   render music (+ .mid beside it) for timed sections

Every sound starts as a recording of a person playing an instrument in a room. Notes are placed with small
human errors in time, tuning and force, and share one hall reverb. No oscillators are used anywhere.
"""
import json, os, re, sys
import numpy as np
import soundfile as sf

SR = 48000
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
DYN = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff']
UNPITCHED = {'bassdrum', 'bigdrum', 'cymbal', 'gong', 'chimes', 'metal', 'anvil', 'rub', 'ocean', 'framedrum'}
SCIENTIFIC = {'violin', 'piano'}  # files named with C4 = middle C; the rest call it C3
db = lambda x: 10 ** (x / 20)


# ---------- index ----------
def label(inst, name):
    for tok in re.split(r'[_ ]', name):
        m = re.fullmatch(r'([A-G])(s?)(-?\d)', tok)
        if m: return 12 * (int(m[3]) + (1 if inst in SCIENTIFIC else 2)) + PC[m[1]] + bool(m[2])
    return None

def dynamic(name):
    for tok in re.split(r'[_ ]', name):
        m = re.fullmatch(r'v(\d)', tok)
        if m: return int(m[1])
        if tok.lower() in DYN: return DYN.index(tok.lower())
    return 4

def spectrum(x):
    F = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 18))
    return F, SR / (1 << 18)

def pitch(x, guess):
    """Measured midi note near the labelled one, trying the octaves either side (libraries disagree on octave names)."""
    F, hz = spectrum(x)
    best = (0, guess)
    for shift in (0, -12, 12):
        for c in np.arange(-.6, .61, .02):
            f0 = 440 * 2 ** ((guess + shift + c - 69) / 12)
            # odd harmonics included, so an octave-down guess scores only every other line
            idx = [int(round(f0 * h / hz)) for h in range(1, 11) if f0 * h < SR / 2 - 100]
            s = sum(np.sqrt(F[i - 1:i + 2].max()) for i in idx) / len(idx)
            if s > best[0] * (1.12 if shift else 1): best = (s, guess + shift + c)
    return round(float(best[1]), 2)

def index(root):
    out = []
    for inst in sorted(os.listdir(root)):
        d = os.path.join(root, inst)
        if not os.path.isdir(d): continue
        rows = []
        for f in sorted(os.listdir(d)):
            if not f.endswith('.flac') or '.part.' in f: continue
            x, sr = sf.read(os.path.join(d, f), dtype='float32', always_2d=True)
            m = x.mean(1)
            env = np.sqrt(np.convolve(m ** 2, np.ones(240) / 240, 'same'))[::48]
            if not len(env) or env.max() < 1e-5: continue
            on = max(0, int(np.argmax(env > env.max() * .03)) * 48 - 240)
            e = env[on // 48:]
            loud = np.sort(e)[-max(1, len(e) // 4):]
            row = dict(file=f, inst=inst, dyn=dynamic(f[:-5]), onset=on, dur=round((len(m) - on) / SR, 3), rms=round(float(np.sqrt((loud ** 2).mean())), 6), peak=round(float(np.abs(x).max()), 5), peakAt=round(float(np.argmax(e)) / 1000, 3))
            if inst in ('timpani', 'timpani-roll'):
                F, hz = spectrum(m[on:on + SR]); lo, hi = int(60 / hz), int(220 / hz)
                row['midi'] = round(69 + 12 * np.log2((lo + int(np.argmax(F[lo:hi]))) * hz / 440), 2)
            elif inst not in UNPITCHED:
                g = label(inst, f[:-5])
                if g is not None:
                    a = on + int(.25 * SR) if len(m) - on > SR else on
                    row['label'] = g; row['midi'] = pitch(m[a:a + SR], g)
            rows.append(row)
        # one octave convention per instrument: follow the majority, so one misread file can't jump an octave
        sh = [round((r['midi'] - r['label']) / 12) for r in rows if 'label' in r]
        if sh:
            o = max(set(sh), key=sh.count) * 12
            for r in rows:
                if 'label' in r:
                    c = r['midi'] - r['label']; c -= 12 * round(c / 12)
                    r['midi'] = round(r.pop('label') + o + (c if abs(c) < .55 else 0), 2)
            print(inst, len(rows), 'octave', o, 'range', min(r['midi'] for r in rows if 'midi' in r), max(r['midi'] for r in rows if 'midi' in r), file=sys.stderr)
        out += rows
    json.dump(dict(version=1, sounds=out), open(os.path.join(root, 'index.json'), 'w'))
    print(json.dumps(dict(count=len(out))))


# ---------- player ----------
GM = {'horn': 60, 'horn-short': 60, 'trombone': 57, 'trombone-short': 57, 'tuba': 58, 'tuba-short': 58, 'trumpet': 56, 'cello': 42, 'cello-trem': 44, 'cello-short': 48, 'cello-pizz': 45, 'bass': 43, 'bass-trem': 44, 'bass-short': 43, 'viola': 41, 'viola-short': 48, 'violins': 48, 'violins-trem': 44, 'violins-short': 48, 'violin': 40, 'flute': 73, 'harp': 46, 'piano': 0, 'timpani': 47, 'timpani-roll': 47, 'bell': 14, 'vibes-bowed': 11, 'zither': 107}
# where each section sits on stage (-1 left .. 1 right) and how far back (reverb send)
SEAT = {'violins': (-.45, .42), 'violin': (-.2, .4), 'viola': (.15, .42), 'cello': (.3, .38), 'bass': (.45, .34), 'horn': (-.3, .6), 'trombone': (.35, .5), 'tuba': (.4, .5), 'trumpet': (.1, .5), 'flute': (-.1, .5), 'harp': (-.5, .45), 'piano': (-.15, .4), 'timpani': (.1, .5), 'bassdrum': (0, .4), 'bigdrum': (0, .42), 'framedrum': (.25, .4), 'cymbal': (-.1, .45), 'gong': (.2, .5), 'bell': (-.25, .6), 'vibes': (.2, .6), 'chimes': (-.35, .5), 'metal': (.1, .5), 'anvil': (.2, .55), 'zither': (-.25, .45)}
BAL = {'horn': 1.15, 'trombone': 1.0, 'tuba': .9, 'trumpet': .7, 'cello': 1.0, 'bass': .95, 'viola': .75, 'violins': .85, 'violin': .8, 'flute': .6, 'harp': .7, 'piano': .65, 'timpani': 1.1, 'bell': .55, 'vibes': .5, 'zither': .6}

class Bank:
    def __init__(s, root):
        s.root = root; s.cache = {}; s.by = {}; s.rr = {}
        for r in json.load(open(os.path.join(root, 'index.json')))['sounds']: s.by.setdefault(r['inst'], []).append(r)
    def audio(s, r):
        k = r['inst'] + '/' + r['file']
        if k not in s.cache: s.cache[k] = sf.read(os.path.join(s.root, r['inst'], r['file']), dtype='float32', always_2d=True)[0][r['onset']:]
        return s.cache[k]
    def pick(s, inst, midi=None, vel=.6, like=None):
        rows = [r for r in s.by.get(inst, []) if (like is None or re.search(like, r['file'])) and (midi is None or 'midi' in r)]
        if not rows: raise SystemExit(f'the orchestra has no recording for {inst} {like or ""}; run: trailer sfx setup')
        if midi is not None:
            near = min(abs(r['midi'] - midi) for r in rows)
            rows = [r for r in rows if abs(r['midi'] - midi) <= near + .7]
        ds = sorted({r['dyn'] for r in rows}); d = ds[min(len(ds) - 1, int(vel * len(ds)))]
        rows = [r for r in rows if r['dyn'] == d]
        k = (inst, rows[0]['file']); s.rr[k] = s.rr.get(k, -1) + 1
        return rows[s.rr[k] % len(rows)]

def hall(rng, rt=2.7, n=None):
    """A concert-hall response: spaced early reflections, then a tail whose highs die sooner than its lows."""
    n = n or int(rt * 1.25 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for c in range(2):
        w = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        for lo, hi, r in ((0, 250, rt * 1.1), (250, 1500, rt), (1500, 4500, rt * .7), (4500, 11000, rt * .38)):
            ir[:, c] += np.fft.irfft(w * np.exp(-.5 * (np.maximum(0, np.maximum(lo - f, f - hi)) / (60 + .08 * hi)) ** 2), n) * 10 ** (-3 * t / r)
        ir[:, c] *= np.clip((t - .022) / .045, 0, 1)
        for d, g in ((.017, .55), (.026, .42), (.038, .36), (.051, .27), (.067, .2)): ir[int((d + c * .0031 + rng.uniform(0, .002)) * SR), c] += g * 9
    return ir / np.sqrt((ir ** 2).sum(0)).mean()

class Stage:
    def __init__(s, bank, seconds, seed=7, rt=2.7):
        s.b = bank; s.n = int(seconds * SR); s.rng = np.random.default_rng(seed); s.rt = rt
        s.dry = np.zeros((s.n, 2)); s.wet = np.zeros((s.n, 2)); s.midi = []; s.gaps = []; s.lift = 1.
    def put(s, x, t, gain, pan, wet):
        i = int(round(t * SR))
        if i < 0: x = x[-i:]; i = 0
        x = x[:max(0, s.n - i)]
        if not len(x): return
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2) * gain * s.lift
        s.dry[i:i + len(x)] += x * g * (1 - wet * .45); s.wet[i:i + len(x)] += x * g * wet
    def shape(s, x, dur, atk, rel, curve):
        n = min(len(x), int((dur + rel) * SR)); x = x[:n].copy(); e = np.ones(n)
        a = min(n, int(atk * SR)); r = min(n, int(rel * SR))
        if a > 1: e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
        if r > 1: e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
        if curve is not None: e *= np.interp(np.linspace(0, 1, n), [c[0] for c in curve], [c[1] for c in curve])
        return x * e[:, None]
    def stretch(s, x, ratio, need):
        """Resample for pitch; if the held note is longer than the recording, cross-fade back into its middle."""
        pos = np.arange(0, len(x) - 1, ratio); i = pos.astype(int); f = (pos - i)[:, None]
        y = x[i] * (1 - f) + x[i + 1] * f
        while len(y) < need:
            a, b = int(len(y) * .35), int(len(y) * .75); k = min(int(.35 * SR), (b - a) // 2)
            if k < 100: break
            w = np.linspace(0, np.pi / 2, k)[:, None]
            y = np.concatenate([y[:b - k], y[b - k:b] * np.cos(w) + y[a:a + k] * np.sin(w), y[a + k:]])
        return y
    def note(s, inst, midi, t, dur, vel=.6, gain=1., atk=.004, rel=.22, curve=None, wet=None, pan=None, human=1., log=True):
        r = s.b.pick(inst, midi, vel); fam = inst.split('-')[0]
        p, w = SEAT.get(fam, (0, .4)); p = p if pan is None else pan; w = w if wet is None else wet
        cents = s.rng.normal(0, 3.5) * human; t2 = max(0, t + s.rng.normal(0, .007) * human)
        x = s.stretch(s.b.audio(r), 2 ** ((midi + cents / 100 - r['midi']) / 12), int((dur + rel) * SR))
        level = .085 * (.18 + vel ** 1.5) * BAL.get(fam, .8) / max(r['rms'], 1e-4)
        s.put(s.shape(x, dur, atk, rel, curve), t2, level * gain * (1 + s.rng.normal(0, .05) * human), p, w)
        if log: s.midi.append((inst, int(round(midi)), t, dur, vel * min(1, gain ** .5)))
    def swell(s, inst, midi, t, dur, v0=.1, v1=1., gain=1., rel=.2, down=False, **k):
        """A player's crescendo: the soft recording gives way to the loud one, so the tone opens up too."""
        up = [(0, v0), (.5, v0 + (v1 - v0) * .28), (1, v1)]; c = up if not down else [(0, v1), (.4, v0 + (v1 - v0) * .35), (1, v0)]
        s.note(inst, midi, t, dur, .15, gain * 1.3, atk=.12, rel=rel, curve=[(a, b * (1 - .6 * b)) for a, b in c], log=False, **k)
        s.note(inst, midi, t, dur, .95, gain, atk=.12, rel=rel, curve=[(a, b ** 1.6) for a, b in c], **k)
    def hit(s, inst, like, t, gain=1., vel=.9, pitch=0, pan=None, wet=None, rev=False, dur=None, rel=.3, curve=None, atk=0):
        r = s.b.pick(inst, None, vel, like); x = s.b.audio(r); p, w = SEAT.get(inst.split('-')[0], (0, .4))
        if pitch or rev: x = s.stretch(x, 2 ** (pitch / 12), 0)
        if dur: x = s.shape(x, dur, atk, rel, curve)
        if rev: x = x[:int((dur or 4) * SR)][::-1].copy(); t -= len(x) / SR
        s.put(x, max(0, t + (0 if rev else s.rng.normal(0, .004))), .5 * gain / s.lift ** .6 / max(r['peak'], 1e-3), p if pan is None else pan, w if wet is None else wet)
        if not rev: s.midi.append((inst, 36 if 'drum' in inst else 49, t, .2, min(1, gain)))
    def master(s, peak=-1.5, drive=1.):
        ir = hall(s.rng, s.rt); n = s.n + len(ir); out = s.dry.copy()
        for c in range(2): out[:, c] += np.fft.irfft(np.fft.rfft(s.wet[:, c], n) * np.fft.rfft(ir[:, c], n), n)[:s.n] * .62
        F = np.fft.rfft(out, axis=0); f = np.fft.rfftfreq(s.n, 1 / SR)[:, None]
        # below 30 Hz is rumble; a little air above 3 kHz keeps bows and cymbals clear next to a voice
        out = np.fft.irfft(F * (1 / np.sqrt(1 + (30 / np.maximum(f, 1)) ** 6)) * (1 + .38 / (1 + (3200 / np.maximum(f, 1)) ** 4)), s.n, axis=0)
        for a, b in s.gaps:  # near silence: the hall is choked, so the next hit comes out of nothing
            i, j = int(a * SR), min(s.n, int(b * SR)); k = min(j - i, int(.3 * SR)); e = np.full(j - i, .03); e[:k] = np.geomspace(1, .03, k)
            out[i:j] *= e[:, None]
        # gentle tape-like rounding of the very top peaks only; quiet passages are untouched
        m = np.abs(out).max() or 1; out = np.tanh(out / m * 1.25 * drive) / np.tanh(1.25 * drive)
        return out * db(peak) / (np.abs(out).max() or 1)

def save(path, x, trim=False, fade=.02):
    if trim:
        e = np.abs(x).max(1); k = np.nonzero(e > e.max() * .0018)[0]; x = x[max(0, k[0] - 48):min(len(x), k[-1] + 480)].copy()
    n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n)[:, None]
    sf.write(path, x, SR, subtype='PCM_24')


# ---------- sound-effect kit ----------
def kit(root, out, spec):
    bank = Bank(root); k = spec.get('key', 2); k = k if k < 6 else k - 12  # tonic, as semitones from C
    D = 38 - 2 + k; seed = spec.get('seed', 7); os.makedirs(out, exist_ok=True); made = {}
    def make(name, kind, text, seconds, fn, rt=2.8, trim=True, fade=.3):
        s = Stage(bank, seconds, seed + len(made), rt); at = fn(s); save(os.path.join(out, name + '.wav'), s.master(drive=2.1 if kind in ('hit', 'boom') else 1.2), trim, fade)
        made[name + '.wav'] = dict(kind=kind, text=text, **({'hitAt': at} if at else {}))
        print(name, file=sys.stderr)
    def boom(s, t, g=1.):
        s.hit('bassdrum', r'bdrum_fff', t, g); s.hit('bigdrum', 'Mallet_hit_ff', t, .8 * g, pitch=-3); s.note('timpani', D, t, 3, .95, 1.1 * g)
    def low_brass(s, t, dur, v=.95, g=1., third=3):
        for i, m in (('tuba', D), ('trombone', D), ('trombone', D + 7), ('horn', D + 12), ('horn', D + 12 + third), ('horn', D + 19)): s.note(i, m, t, dur, v, g, rel=.5)
    def impact_grand(s):
        boom(s, .02); s.hit('gong', 'hit_ff_hard|hit_fff', .02, .55); s.hit('cymbal', 'crash_hit_fff_loose', .02, .4)
        for i, m in (('tuba-short', D), ('trombone-short', D), ('trombone-short', D + 7), ('horn-short', D + 12), ('horn-short', D + 15), ('cello-short', D), ('bass-short', D - 12), ('cello-short', D + 7)): s.note(i, m, .02, .8, 1, 1.2)
    def impact_deep(s): boom(s, .02); s.hit('bassdrum', r'bdrum3_fff', .035, .7, pitch=-4); s.note('bass-short', D - 12, .02, 1, 1, 1.2); s.hit('gong', 'smack_low', .02, .5)
    def impact_metal(s): s.hit('anvil', 'Hit1_v3', .02, .7, pitch=-5); s.hit('metal', 'metal_hit(1|6|8)\\.', .025, .5, pitch=-7); s.hit('gong', 'smack_1', .02, .5); s.hit('bigdrum', 'Sticks_hit_fff', .02, .9, pitch=-2); s.hit('bassdrum', 'bdrum_ff_', .02, .7)
    def impact_wood(s): s.hit('bigdrum', 'Sticks_hit_f', .02, 1); s.hit('framedrum', 'HDrumL_Hit_v3', .025, .6, pitch=-3); s.hit('bassdrum', 'muted_fff', .02, .8)
    def braam(s, third=3, g=1., bend=0):
        boom(s, .05, .55)
        for i, m, v in (('tuba', D - 12, .9), ('tuba', D, 1), ('trombone', D, 1), ('trombone', D + 7, .9), ('trombone', D + bend, .8), ('horn', D + 12, 1), ('horn', D + 12 + third, .8), ('horn', D + 19, .7), ('cello-trem', D, .9), ('bass', D - 12, 1)):
            s.note(i, m, .05, 2.6, .98, v * g, atk=.02, rel=1.6, curve=[(0, .75), (.12, 1), (.55, .7), (1, .25)])
    def rise_strings(s):
        steps = [0, 1, 3, 5, 7, 8, 10, 11]
        for j, st in enumerate(steps):  # section climbs, each desk a step higher, all bowing faster
            t = j * .42; v0, v1 = j / 10, (j + 3) / 10
            for i, o in (('violins-trem', 24), ('violins-trem', 31), ('cello-trem', 12)): s.note(i, D + o + st, t, .5 if j < 7 else .7, v1, .5 + j * .12, atk=.1, rel=.16, curve=[(0, .7), (1, 1)])
        s.swell('bass-trem', D - 12, 0, 3.64, .08, 1, .9, rel=.08); s.hit('cymbal', 'softmall_roll2_cresc', 1.3, .5, dur=2.34, atk=.5, rel=.08, curve=[(0, .2), (1, 1)])
        return 3.64
    def rise_drums(s):
        s.note('timpani-roll', D, 0, 3., .95, 1.2, atk=.3, rel=.06, curve=[(0, .06), (.6, .3), (1, 1)]); s.hit('bassdrum', 'roll_long1', 0, .7, dur=3, atk=.4, rel=.06, curve=[(0, .1), (1, 1)])
        for j in range(16): s.hit('bigdrum', 'Sticks_hit_(f|mf)_', 1.5 + 1.5 * (j / 16) ** .8, .12 + .045 * j, vel=.5, pan=(-1) ** j * .35)
        return 3.
    def rise_metal(s): s.hit('gong', 'hit_f\\.', 3.2, .9, rev=True, dur=3.2, rel=.4); s.hit('cymbal', 'crash_hit_ff_loose', 3.2, .5, rev=True, dur=2.4, rel=.4); s.swell('cello-trem', D, .6, 2.6, .05, .9, .7, rel=.05); return 3.2
    def rise_grief(s):
        for i, m in (('cello', D + 12), ('viola', D + 19), ('violins', D + 27), ('violins', D + 34)): s.swell(i, m, 0, 3.6, .05, 1, .9, rel=.06)
        s.swell('horn', D + 12, .8, 2.8, .05, .9, .7, rel=.06); s.hit('cymbal', 'softmall_roll2_cresc', 1.4, .4, dur=2.2, atk=.6, rel=.06, curve=[(0, .1), (1, 1)]); return 3.6
    def whoosh(s, like, d, p, inst='cymbal', g=1.):
        s.hit(inst, like, d, g, rev=True, dur=d, rel=.1, pitch=p, wet=.25); s.hit(inst, like, d, g * .55, dur=.5, rel=.45, pitch=p, pan=.4, wet=.3); return d
    def rub(s): s.hit('rub', 'rub', 0, 1, dur=1.2, atk=.3, rel=.5, pitch=2, wet=.3); s.hit('ocean', 'Sus_1', 0, .8, dur=1.1, atk=.5, rel=.5, pitch=4, wet=.3)
    def stab(s):
        for i, m in (('bass-short', D - 12), ('cello-short', D), ('cello-short', D + 12), ('viola-short', D + 19), ('violins-short', D + 24), ('violins-short', D + 27), ('violins-short', D + 36)): s.note(i, m, .02, .5, 1, 1.2)
        s.hit('bassdrum', 'muted_fff', .02, .5)
    def stab_brass(s):
        for i, m in (('tuba-short', D), ('trombone-short', D + 7), ('trombone-short', D + 12), ('horn-short', D + 15), ('horn-short', D + 19)): s.note(i, m, .02, .5, 1, 1.2)
        s.hit('bassdrum', 'bdrum_f_', .02, .7)
    def screech(s):  # horror: string clusters, half a step apart
        for j in range(6): s.note('violins-trem', D + 36 + j, s.rng.uniform(0, .05), 1.6, .95, .6, atk=.01, rel=.9, curve=[(0, 1), (1, .4)], human=3)
        s.hit('cymbal', 'scrape_rapid', 0, .4); s.note('bass-short', D - 12, .02, 1, 1, 1)
    def heart(s):
        for j in range(3): s.hit('bassdrum', 'muted_mp', .02 + j * 1.05, .9, pitch=-3, wet=.2); s.hit('bassdrum', 'muted_pp', .3 + j * 1.05, .6, pitch=-4, wet=.2)
    def toll(s): s.note('bell', D + 24, .02, 7, .9, 1.2); s.hit('gong', 'hit_p\\.', .02, .35); s.note('bass', D - 12, 0, 5, .3, .5, atk=.6, rel=2)
    def drone(s):
        for i, m, g in (('bass', D - 12, 1), ('cello', D, .8), ('cello', D + 7, .5), ('viola', D + 12, .35)): s.note(i, m, 0, 13, .25, g, atk=2, rel=3)
        s.note('vibes-bowed', D + 31, 3, 5, .4, .5, atk=.8, rel=2); s.note('vibes-bowed', D + 27, 7.5, 5, .4, .4, atk=.8, rel=2)
    def dread(s):
        for i, m, g in (('bass-trem', D - 12, .9), ('cello-trem', D, .5), ('cello-trem', D + 1, .4), ('cello', D + 6, .3)): s.note(i, m, 0, 13, .3, g, atk=2.5, rel=3)
        s.hit('gong', 'scrape_2', 3, .25); s.hit('cymbal', 'scrape_continuous', 5, .16, dur=6, atk=2, rel=2); s.hit('rub', 'rub12', 8, .35)
    def phrase(s, inst, up, notes):
        t = .1
        for m, d in notes: s.note(inst, D + up + m, t, d * .97, .62, 1.1, atk=.06, rel=.4, curve=[(0, .7), (.4, 1), (1, .72)]); t += d
        for i, m in (('bass', D - 12), ('cello', D + 7 - 12 + 12)): s.note(i, m, 0, t, .2, .4, atk=.8, rel=1.2)
    cry = [(0, .8), (7, 1.6), (8, .5), (7, .5), (5, .6), (3, 1.9)]
    def final(s):
        impact_grand(s); low_brass(s, .02, 3.2, g=.9)
        for i, m in (('violins', D + 24), ('violins', D + 31), ('violins', D + 36), ('viola', D + 15), ('cello', D), ('bass', D - 12)): s.note(i, m, .02, 3.4, .95, .9, rel=1.8, curve=[(0, 1), (.6, .7), (1, .4)])
        s.note('bell', D + 24, .02, 6, 1, .8)
    def fill(s):
        for j, (b, g) in enumerate([(0, 1), (.5, .5), (.75, .6), (1, .9), (1.5, .6), (1.75, .7), (2, .7), (2.25, .75), (2.5, .85), (2.75, .9), (3, 1), (3.25, .9), (3.5, 1), (3.75, 1.05)]):
            s.hit('bigdrum', 'Sticks_hit_ff?f?_|Hand_hit_ff', .02 + b * .46, g * .9, pan=(-1) ** j * .4); s.hit('framedrum', 'HDrum._Hit_v3', .02 + b * .46, g * .35)
        boom(s, .02 + 4 * .46, 1); return 1.86
    make('impact-grand', 'hit', 'full orchestra hit: bass drum, timpani, gong, low brass', 7, impact_grand, 3.2)
    make('impact-deep', 'boom', 'deep drum boom', 5, impact_deep, 3); make('impact-metal', 'hit', 'anvil and gong strike', 5, impact_metal); make('impact-wood', 'hit', 'big war drum, dry', 3, impact_wood, 1.6)
    make('braam-grief', 'sting', 'minor brass braam', 7.5, braam, 3.2); make('braam-dark', 'sting', 'brass braam with a half-step clash', 7.5, lambda s: braam(s, 1, 1, 1), 3.2)
    make('rise-strings', 'riser', 'climbing tremolo strings, stops dead', 5.2, rise_strings); make('rise-drums', 'riser', 'timpani and drum roll build', 4.6, rise_drums); make('rise-metal', 'riser', 'reversed gong and cymbal', 4.6, rise_metal); make('rise-grief', 'riser', 'strings and horns open into a minor chord', 5, rise_grief)
    make('whoosh-air', 'whoosh', 'soft cymbal pass', 2, lambda s: whoosh(s, 'softmall_p', .8, 3), 1.6); make('whoosh-blade', 'whoosh', 'bright cymbal scrape pass', 1.6, lambda s: whoosh(s, 'crash_hit_ff_tight', .45, 5), 1.4); make('whoosh-heavy', 'whoosh', 'low gong pass', 2.4, lambda s: whoosh(s, 'hit_mf\\.', .9, 4, 'gong'), 1.8); make('whoosh-cloth', 'whoosh', 'drum-skin rub and wave', 2, rub, 1.4)
    make('stab-strings', 'hit', 'string chord stab', 3.5, stab); make('stab-brass', 'hit', 'brass chord stab', 3.5, stab_brass); make('stab-horror', 'hit', 'screaming string cluster', 4.5, screech)
    make('heartbeat', 'misc', 'three heartbeats on a muted bass drum', 4, heart, 1.4); make('bell-toll', 'sting', 'funeral bell', 9, toll, 4)
    make('drone-grief', 'ambience', 'low strings and bowed metal, sorrowful bed', 17, drone, 3.5); make('drone-dread', 'ambience', 'trembling low strings, scraped metal', 17, dread, 3.5)
    make('cry-cello', 'sting', 'solo cello lament phrase', 9, lambda s: phrase(s, 'cello', 12, cry), 3.2); make('cry-violin', 'sting', 'solo violin lament phrase', 9, lambda s: phrase(s, 'violin', 24, cry), 3.4); make('cry-horn', 'sting', 'lone horn call', 9, lambda s: phrase(s, 'horn', 12, [(0, .9), (7, 2.2), (5, .5), (3, .5), (0, 2)]), 3.8); make('cry-zither', 'sting', 'plucked zither lament', 8, lambda s: phrase(s, 'zither', 24, cry), 3)
    make('fill-drums', 'misc', 'four-beat war drum fill into a hit', 6, fill); make('hit-final', 'hit', 'last chord of the film, long ring', 10, final, 3.8)
    json.dump(dict(licence='CC0-1.0', source='Versilian Studios VSCO 2 CE and VCSL', sounds=made), open(os.path.join(out, 'sounds.json'), 'w'), indent=1)
    print(json.dumps(dict(count=len(made))))


# ---------- score ----------
# A bar of harmony is (bass, third, fifth) in semitones above the tonic; melodies are (semitone, beats) per bar.
MOODS = {
    'lament': dict(
        calm=([(0, 3, 7), (-1, 2, 7), (-2, 3, 7), (-3, 5, 9), (-4, 0, 3), (5, 8, 0), (7, 0, 2), (7, 11, 2)],
              [[(0, 1), (3, 1), (7, 2)], [(7, 1.5), (5, .5), (2, 2)], [(3, 1), (7, 1), (10, 2)], [(9, 1.5), (7, .5), (5, 2)], [(12, 2), (10, 1), (8, 1)], [(8, 1.5), (7, .5), (5, 2)], [(7, 2), (0, 2)], [(2, 3), (-1, 1)]]),
        full=([(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5), (0, 3, 7), (5, 8, 0), (7, 0, 2), (7, 11, 2)],
              [[(0, 2), (2, 1), (3, 1)], [(3, 1.5), (2, .5), (0, 2)], [(-2, 1), (3, 1), (7, 2)], [(5, 3), (2, 1)], [(3, 1.5), (5, .5), (7, 2)], [(8, 2), (7, 1), (5, 1)], [(7, 2), (0, 1), (2, 1)], [(2, 3), (-1, 1)]])),
    'lament-2': dict(
        calm=([(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5), (0, 3, 7), (5, 8, 0), (-4, 0, 3), (7, 11, 2)],
              [[(7, 3), (3, 1)], [(0, 2), (3, 2)], [(7, 1), (10, 1), (7, 2)], [(5, 3), (2, 1)], [(3, 1.5), (2, .5), (0, 2)], [(8, 2), (5, 2)], [(3, 2), (0, 2)], [(2, 2), (-1, 2)]]),
        full=([(0, 3, 7), (-4, 0, 3), (5, 8, 0), (7, 11, 2), (0, 3, 7), (3, 7, 10), (-4, 0, 3), (7, 11, 2)],
              [[(7, 3), (8, 1)], [(8, 1), (3, 1), (0, 2)], [(5, 1.5), (7, .5), (8, 2)], [(7, 3), (2, 1)], [(3, 1), (7, 1), (12, 2)], [(10, 3), (7, 1)], [(8, 1.5), (7, .5), (3, 2)], [(2, 2), (-1, 2)]])),
    'lament-3': dict(
        calm=([(0, 3, 7), (-1, 2, 7), (-2, 3, 7), (-3, 5, 9), (-4, 0, 3), (5, 8, 0), (7, 0, 2), (7, 11, 2)],
              [[(7, 2), (3, 2)], [(2, 2), (7, 2)], [(10, 1.5), (7, .5), (3, 2)], [(5, 2), (9, 2)], [(8, 2), (3, 2)], [(8, 1), (5, 1), (8, 2)], [(7, 3), (2, 1)], [(-1, 2), (2, 2)]]),
        full=([(0, 3, 7), (7, 10, 2), (-4, 0, 3), (3, 7, 10), (5, 8, 0), (0, 3, 7), (-4, 0, 3), (7, 11, 2)],
              [[(0, 1), (3, 1), (7, 2)], [(2, 3), (5, 1)], [(3, 2), (8, 2)], [(7, 3), (10, 1)], [(8, 1), (7, 1), (5, 2)], [(3, 3), (7, 1)], [(8, 1.5), (7, .5), (3, 2)], [(2, 3), (-1, 1)]])),
    'dread': dict(
        calm=([(0, 3, 7), (1, 5, 8), (0, 3, 7), (-1, 2, 5)] * 2, [[(0, 4)], [(1, 4)], [(3, 2), (2, 2)], [(-1, 4)], [(0, 2), (6, 2)], [(5, 4)], [(3, 2), (1, 2)], [(0, 4)]]),
        full=([(0, 3, 7), (1, 5, 8), (-4, 0, 3), (-1, 2, 5)] * 2, [[(0, 3), (1, 1)], [(1, 2), (5, 2)], [(3, 3), (0, 1)], [(2, 2), (-1, 2)], [(0, 2), (3, 2)], [(8, 3), (5, 1)], [(7, 2), (3, 2)], [(2, 2), (-1, 2)]])),
    'warm': dict(
        calm=([(0, 4, 7), (-1, 2, 7), (-3, 0, 4), (5, 9, 0)] * 2, [[(4, 2), (7, 2)], [(2, 1.5), (4, .5), (7, 2)], [(12, 2), (11, 1), (9, 1)], [(9, 3), (7, 1)], [(7, 2), (4, 2)], [(2, 1), (7, 1), (11, 2)], [(12, 3), (7, 1)], [(9, 2), (5, 2)]]),
        full=([(0, 4, 7), (7, 11, 2), (-3, 0, 4), (5, 9, 0), (0, 4, 7), (5, 9, 0), (7, 11, 2), (7, 11, 2)], [[(4, 2), (7, 2)], [(2, 1.5), (4, .5), (7, 2)], [(12, 2), (11, 1), (9, 1)], [(9, 3), (7, 1)], [(7, 2), (4, 2)], [(5, 1), (9, 1), (12, 2)], [(11, 2), (14, 2)], [(14, 3), (11, 1)]])),
}

def theme(mood, seed):
    # The seed picks the tune, so two films in one mood do not share a melody: three laments; the others start from their second half.
    if mood == 'lament': return MOODS[('lament', 'lament-2', 'lament-3')[seed % 3]]
    m = MOODS[mood]
    return m if seed % 2 == 0 else {k: (c[4:] + c[:4], t[4:] + t[:4]) for k, (c, t) in m.items()}

def score(root, out, spec):
    bank = Bank(root); k = spec.get('key', 2); k = k if k < 6 else k - 12; D = 36 + k
    secs = spec['sections']; end = max(s['start'] + s['dur'] for s in secs); bpm = spec.get('bpm', 84)
    S = Stage(bank, end + 3.5, spec.get('seed', 7), 3.1 if spec.get('mood') != 'warm' else 2.2); M = theme(spec.get('mood', 'lament'), int(spec.get('seed', 7)))
    battle = bool(spec.get('battle')); dread = spec.get('mood') == 'dread'; warm = spec.get('mood') == 'warm'
    tempo = []; grid = []; pos = dict(calm=0, full=0)
    near = lambda pc, centre: pc + 12 * round((centre - pc) / 12)
    for q, sec in enumerate(secs):
        t0, dur, kind, lv = sec['start'], sec['dur'], sec['kind'], sec.get('level', .5)
        nxt = secs[q + 1] if q + 1 < len(secs) else None
        S.lift = {'lament': 1.35, 'build': 1.9, 'drive': 1.45, 'climax': 1.55, 'resolve': 1.25}.get(kind, 1.)  # held notes stay full between the drum hits
        beats = max(2, round(dur * bpm / 60)); spb = dur / beats  # tempo breathes a little so every downbeat meets its cut
        tempo.append((t0, 60 / spb)); grid += [round(t0 + b * spb, 3) for b in range(beats)]; T = lambda b: t0 + b * spb; last = t0 + dur
        hold = lambda t, d: max(.05, min(d, last - t))
        if kind == 'breath':
            if lv <= .05: S.gaps.append((t0, t0 + dur - .03))
            else:
                for b in range(0, beats, 2):
                    if T(b) + .5 < last: S.hit('bassdrum', 'muted_mp', T(b), .35, pitch=-3); S.hit('bassdrum', 'muted_pp', T(b) + .27, .22, pitch=-4)
            continue
        # the cut itself: how hard the music lands depends on how much louder this section is than the one before
        prev = secs[q - 1] if q else None
        lift = lv - (prev['level'] if prev and prev['kind'] != 'breath' else 0)
        if kind in ('drive', 'climax', 'resolve') or (kind == 'build' and lift > .1):
            g = min(1, .25 + lv * .8)
            S.hit('bassdrum', 'bdrum_fff|bdrum_ff_', t0, g); S.note('timpani', D + 2 - 2, t0, 2.5, lv, g)
            if lv > .6: S.hit('cymbal', 'crash_hit_fff_loose|crash_hit_ff_loose', t0, .42 * g); S.hit('bigdrum', 'Mallet_hit_ff', t0, .7 * g, pitch=-2)
            if kind == 'climax': S.hit('gong', 'hit_ff', t0, .4); S.note('bell', near(D, 62), t0, 5, .9, .6)
        table = 'calm' if kind == 'lament' else 'full'
        if kind == 'climax': pos['full'] = 0
        chords, tune = M[table]
        if kind == 'resolve':
            # home: two bars of climb when there is room, then the tonic chord left to ring under one last solo phrase
            land = min(beats, 8 if beats >= 16 else 4 if beats >= 8 else 0)
            for b in range(0, land, 4):
                c = [(-4, 0, 3), (-2, 2, 5)] if not warm else [(5, 9, 0), (7, 11, 2)]; c = c[(b // 4 + (2 - land // 4)) % 2]
                for i, m in (('bass', D - 12 + c[0]), ('cello', D + c[0]), ('trombone', near(D + c[2], 50)), ('horn', near(D + c[1], 57)), ('viola', near(D + c[1], 60)), ('violins', near(D + c[2], 72))): S.swell(i, m, T(b), 4 * spb, .45, 1, .85 * lv + .1)
            t = T(land); r = last - t; third = 4 if warm else 3
            S.hit('bassdrum', 'bdrum_fff', t, .9 * lv + .1); S.note('timpani', D, t, 3, .9, .9); S.hit('cymbal', 'crash_hit_fff_loose', t, .35)
            for i, m, g in (('bass', D - 12, 1), ('tuba', D, .8), ('cello', D, .9), ('trombone', D + 7, .8), ('horn', D + 12, .9), ('horn', D + 12 + third, .8), ('viola', D + 19, .8), ('violins', D + 24, .8), ('violins', D + 31, .7), ('violins', D + 36, .5)):
                S.note(i, m, t, min(r, 4.5), .85, g * (.4 + .6 * lv), atk=.02, rel=1.4, curve=[(0, 1), (.35, .6), (1, .25)])
            S.note('bell', near(D, 62), t, 5, .7, .5)
            if r > 5:
                for m, b in ((7, 0), (3, 1.5), (2, 2), (0, 3)):
                    tt = t + 2.4 + b * min(spb, (r - 3.2) / 5); S.note('cello', D + 12 + (m if not warm or m != 3 else 4), tt, min(1.5 if m else 3, last + 1 - tt), .55, .85, atk=.08, rel=.7)
            continue
        for b0 in range(0, beats, 4):
            bar = pos[table] % 8; c = chords[bar]; pos[table] += 1; n = min(4, beats - b0); t = T(b0); L = n * spb; f = (b0 + 2) / beats
            root_, third, fifth = D + c[0], D + c[1], D + c[2]; grow = min(1, lv * (.72 + .28 * f) * (1.28 if kind == 'build' else 1))
            if kind == 'lament':
                S.note('bass', near(root_, 33), t, L, .22, .62 * (.5 + lv), atk=.35, rel=.8)
                for i, m, g in (('viola', near(third, 57), .5), ('viola', near(fifth, 60), .45), ('cello', near(root_, 45), .42)): S.note(i, m, t, L, .2 + .3 * lv, g, atk=.5, rel=.8, curve=[(0, .75), (.5, 1), (1, .75)])
                if not dread:
                    for j, m in enumerate((near(root_, 50), near(fifth, 57), near(third, 64), near(fifth, 69))):
                        if j < n: S.note('piano' if not warm else 'harp', m, t + j * spb, spb * 2.5, .3, .5, rel=.8)
                elif bar % 2 == 0: S.hit('gong', 'scrape_2|hit_pp', t, .18); S.note('vibes-bowed', near(fifth, 79), t, L, .4, .4, atk=.6, rel=1.2)
                if bar % 4 == 0: S.hit('bassdrum', 'bdrum_pp', t, .3)
                lead, up, g = ('cello', 12, .95) if bar < 4 or beats <= 16 else ('violin', 24, .8)
                if warm: lead, up = ('flute', 24) if bar >= 4 else ('cello', 12)
                bt = 0
                for m, d in tune[bar]:
                    if bt >= n: break
                    tt = t + bt * spb; S.note(lead, D + up + m, tt, hold(tt, d * spb * .98), .45 + .25 * lv, g, atk=.07, rel=.4, curve=[(0, .72), (.45, 1), (1, .78)]); bt += d
                continue
            # moving sections: string engine, drums, brass harmony, theme
            step = .5 if not battle or kind == 'build' else .25; pat = [0, 0, 7, 0, 3 if not warm else 4, 0, 7, 0]
            for j in range(int(n / step)):
                acc = 1.0 if j % int(1 / step) == 0 else .62; tt = t + j * step * spb; r = pat[j % 8]
                m = near(root_, 45) if r == 0 else near(fifth if r == 7 else third, 50)
                S.note('cello-short', m, tt, step * spb * .9, min(1, grow * acc + .1), .75 * acc * (.45 + .7 * grow), rel=.12)
                if kind != 'build' or f > .4: S.note('viola-short', near(third if r else root_, 62), tt, step * spb * .9, grow * acc, .5 * acc * grow, rel=.12)
                if kind == 'climax' or (kind == 'drive' and f > .5): S.note('violins-short', near(fifth if r else root_, 74), tt, step * spb * .9, grow * acc, .4 * acc * grow, rel=.12)
            S.note('bass', near(root_, 33), t, L, grow, .75 * (.4 + grow * .6), atk=.03, rel=.3)
            # drums: from a frame-drum pulse to the whole battery
            hits = [(0, 1), (1.5, .55), (2, .8), (3, .6), (3.5, .7)] if kind != 'build' else [(0, .8), (2, .55), (3.5, .4)]
            if kind == 'climax' or battle: hits = [(0, 1), (.75, .5), (1.5, .75), (2, .85), (2.75, .5), (3, .7), (3.25, .6), (3.5, .8), (3.75, .6)]
            for b, g in hits:
                if b >= n or (warm and kind != 'climax' and b % 1): continue
                tt = t + b * spb
                if kind == 'build': S.hit('framedrum', 'HDrumL_Hit_v' + ('3' if f > .5 else '2'), tt, g * grow * .8, pitch=-2)
                else: S.hit('bigdrum', 'Sticks_hit_f|Mallet_hit_f|Hand_hit_ff', tt, g * grow * .62, pan=(-1) ** int(b * 4) * .25); (b == 0 or b == 2) and S.hit('bassdrum', 'bdrum_f_|bdrum_ff_', tt, g * grow * .6)
            if kind == 'climax': S.note('timpani', near(root_, 41), t, 1.5, .9, .8); n > 2 and S.note('timpani', near(fifth, 41), t + 2 * spb, 1.2, .7, .6)
            # brass: long swells in a build, a wall in the climax
            if kind == 'build':
                if f > .3: [S.swell('horn', near(m, 55), t, L, .2, .75, .55 * grow + .1) for m in (root_, fifth)]
            else:
                wall = 1. if kind == 'climax' else .62
                for i, m in (('trombone', near(root_, 46)), ('trombone', near(fifth, 50)), ('horn', near(third, 58)), ('tuba', near(root_, 36))): S.note(i, m, t, L * .96, grow, wall * (.35 + .6 * grow), atk=.02, rel=.3, curve=[(0, 1), (.3, .72), (1, .85)])
            if kind == 'climax':
                for m in (root_, third, fifth): S.note('violins-trem', near(m, 79), t, L, .8, .3, atk=.05)
                if bar == 4: S.hit('cymbal', 'crash_hit_ff_loose', t, .38)
            lead = [('violins', 12, .5), ('viola', 12, .5)] if kind == 'build' else [('horn', 24 - 12, 1.), ('violins', 24, .7)] if kind == 'drive' else [('horn', 12, 1.1), ('violins', 24, .95), ('violins', 36, .5), ('trumpet', 24, .55)]
            if warm: lead = [('violins', 24, .8), ('flute', 24, .6)] + ([('horn', 12, .7)] if kind != 'build' else [])
            bt = 0
            if kind != 'build' or f > .25 or beats <= 8:
                for m, d in tune[bar]:
                    if bt >= n: break
                    tt = t + bt * spb
                    for i, up, g in lead: S.note(i, D + up + m, tt, hold(tt, d * spb * .97), min(1, grow + .12), g * (.45 + .6 * grow), atk=.03, rel=.28, curve=[(0, .85), (.4, 1), (1, .85)])
                    bt += d
        # hand over to the next section
        if nxt and (nxt['kind'] == 'breath' or nxt.get('level', .5) > lv + .08):
            d = min(dur * .6, 3.2); g = .55 + .45 * (nxt.get('level', .5) if nxt['kind'] != 'breath' else 1)
            S.note('timpani-roll', D, last - d, d, .9, g, atk=.3, rel=.05, curve=[(0, .05), (.6, .3), (1, 1)]); S.hit('cymbal', 'softmall_roll2_cresc|woodmall_roll_cresc', last - min(d, 2.2), .55 * g, dur=min(d, 2.2), atk=.5, rel=.05, curve=[(0, .1), (1, 1)])
            S.swell('cello-trem', D, last - d, d, .05, .9, .6 * g, rel=.05)
    x = S.master(-1.5, 2.2)[:int((end + (2.5 if spec.get('tail', True) else 0)) * SR)]; save(out, x, fade=1.6)
    midi(os.path.splitext(out)[0] + '.mid', S.midi, tempo)
    print(json.dumps(dict(duration=round(len(x) / SR, 3), notes=len(S.midi), tempo=[round(b, 1) for _, b in tempo], beats=grid)))

def midi(path, notes, tempo):
    """Standard MIDI file (one track per section of the orchestra) so the same score can be opened and played in GarageBand."""
    PPQ = 480; tempo = tempo or [(0, 120)]
    starts = [0.]
    for (a, b), (c, _) in zip(tempo, tempo[1:]): starts.append(starts[-1] + (c - a) * b / 60)
    def ticks(t):
        i = max([j for j, (a, _) in enumerate(tempo) if a <= t + 1e-9] or [0]); return max(0, round((starts[i] + (t - tempo[i][0]) * tempo[i][1] / 60) * PPQ))
    def var(n):
        b = [n & 127]; n >>= 7
        while n: b.insert(0, n & 127 | 128); n >>= 7
        return bytes(b)
    def track(ev):
        o = b''; last = 0
        for t, _, d in sorted(ev, key=lambda e: e[:2]): o += var(t - last) + d; last = t
        o += b'\x00\xff\x2f\x00'; return b'MTrk' + len(o).to_bytes(4, 'big') + o
    tr = [track([(round(s * PPQ), 0, b'\xff\x51\x03' + round(6e7 / b).to_bytes(3, 'big')) for s, (_, b) in zip(starts, tempo)])]
    ch = 0
    for inst in sorted({n[0] for n in notes}):
        drum = inst not in GM; c = 9 if drum else ch
        if not drum: ch = (ch + 1) % 16; ch += ch == 9
        nm = inst.replace('-', ' ').title().encode(); ev = [(0, 0, b'\xff\x03' + bytes([len(nm)]) + nm)]
        if not drum: ev.append((0, 1, bytes([0xC0 | c, GM[inst]])))
        for _, m, t, d, v in (n for n in notes if n[0] == inst):
            a = ticks(t); z = max(a + 10, ticks(t + d)); ev += [(a, 3, bytes([0x90 | c, min(127, max(0, m)), min(127, max(1, int(30 + v * 90)))])), (z, 2, bytes([0x80 | c, min(127, max(0, m)), 0]))]
        tr.append(track(ev))
    open(path, 'wb').write(b'MThd' + (6).to_bytes(4, 'big') + (1).to_bytes(2, 'big') + len(tr).to_bytes(2, 'big') + PPQ.to_bytes(2, 'big') + b''.join(tr))

if __name__ == '__main__':
    cmd, root = sys.argv[1:3]
    if cmd == 'index': index(root)
    else: {'kit': kit, 'score': score}[cmd](root, sys.argv[3], json.load(open(sys.argv[4])))
