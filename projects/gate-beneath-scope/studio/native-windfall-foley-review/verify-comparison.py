"""Verify the independent 15-second A/B review export and its original assets."""
from pathlib import Path
from hashlib import sha256
from array import array
import subprocess as s
import math
import json

def result(args):
    return s.check_output(args)

def info(p):
    return json.loads(result(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))

def video_hash(p):
    return result(['ffmpeg','-v','error','-i',str(p),'-map','0:v','-c','copy','-f','hash','-hash','sha256','-']).decode().strip()

def samples(p):
    audio = array('f')
    audio.frombytes(result(['ffmpeg','-v','error','-i',str(p),'-map','0:a','-ac','2','-ar','48000','-f','f32le','-']))
    return audio

def db(x):
    return round(20*math.log10(max(x,1e-12)),2)

def byteshash(p):
    return sha256(p.read_bytes()).hexdigest()

pair = sorted(Path('out').glob('original-combat-baseline*.mp4'))
assert len(pair) == 2
reports = []
for p in pair:
    k = info(p)
    v, a = k['streams']
    assert v['codec_type'] == 'video' and a['codec_type'] == 'audio'
    assert (v['width'], v['height'], v['r_frame_rate'], int(v['nb_frames'])) == (1920,804,'30/1',450),v
    assert abs(float(k['format']['duration'])-15)<.001,k['format']
    assert (a['channels'],a['sample_rate']) == (2,'48000'),a
    s.run(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','null','-'],check=True)
    reports.append({'name':p.name,'picture':video_hash(p),'frames':450,'audio':'48kHz stereo','duration':15})
assert reports[0]['picture'] == reports[1]['picture']
verified = {}
for n in ['piano-sketch.wav','bowed-strings-sketch.wav','shot-01.mp4','shot-02.mp4','shot-03.mp4','shot-04.mp4','studio-name-alpha.mov']:
    assert byteshash(Path('assets')/n) == byteshash(Path('../native-windfall-review/assets')/n),n
    verified[n] = True

base, foley = map(samples,pair)
samples_per_second = 48000 * 2
N = 15 * samples_per_second
assert min(len(base), len(foley)) >= N

def residual(a,b):
    lo = int(a*samples_per_second)
    hi = int(b*samples_per_second)
    r = [(base[i]-foley[i])**2 for i in range(lo,hi)]
    return db((sum(r)/len(r))**.5)

peak_index = max(range(int(7.30*samples_per_second),int(7.8*samples_per_second)),key=lambda i:abs(base[i]-foley[i]))
effects = {'render_B_sample_peak_dbfs':db(max(abs(i) for i in foley[:N])),
           'wind_only_4s_to_6s_A_minus_B_rms_dbfs':residual(4,6),
           'swish_7_38s_to_7_56s_A_minus_B_rms_dbfs':residual(7.38,7.56),
           'strongest_A_minus_B_during_swish_s':round(peak_index/samples_per_second,4)}
assert effects['render_B_sample_peak_dbfs'] < -1.0,effects
assert 7.37 < effects['strongest_A_minus_B_during_swish_s'] < 7.57,effects
assert effects['swish_7_38s_to_7_56s_A_minus_B_rms_dbfs'] > effects['wind_only_4s_to_6s_A_minus_B_rms_dbfs']+7,effects
(Path('evidence')/'validation.json').write_text(json.dumps({
    'review_label':'Original combat animation baseline (not final or v3)',
    'media_comparison':reports,
    'copy_sha256_unchanged':verified,
    'local_mix_checks':effects,
},indent=2)+'\n')
print(json.dumps(effects, indent=2))
print(reports[0]['picture'],450,'frames each; byte-identical encoded H.264 stream')
