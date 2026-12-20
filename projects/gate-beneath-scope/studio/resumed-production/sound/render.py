"""Conform existing recordings only. No oscillators, synthetic instruments, programmatic MIDI or generated sounds."""
from pathlib import Path
from decimal import Decimal
import json, subprocess, hashlib, argparse
here=Path(__file__).resolve().parent
project=here.parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('--cues',default='cues.json')
parser.add_argument('--out',default='mix-180.wav')
parser.add_argument('--sources',default='sources.json')
opts=parser.parse_args()
spec=json.loads((here/opts.cues).read_text())
rate=spec['sample_rate']
args=['ffmpeg','-v','error','-nostdin','-y']
layers=[];meta={};probes={}
for i,c in enumerate(spec['clips']):
 src=project/c['source'];k=c['source'];assert src.is_file(),src
 if k not in probes:
  pr=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=sample_rate,channels,codec_name,duration:format=duration','-of','json',str(src)]))
  probes[k]=pr;meta[k]=dict(sha256=hashlib.file_digest(src.open('rb'),'sha256').hexdigest(),stream=pr['streams'][0])
 assert c['source_in_s']+c['duration_s']<=float(probes[k]['format']['duration'])+.00001,c
 assert c['start_s']+c['duration_s']<=180.00001,c
 args+=['-i',str(src)]
 n=lambda t:round(t*rate)
 f=[f'[{i}:a]aresample={rate}', 'aformat=sample_fmts=fltp:channel_layouts=stereo',f"atrim=start_sample={n(c['source_in_s'])}:end_sample={n(c['source_in_s']+c['duration_s'])}",'asetpts=PTS-STARTPTS']
 if c['fade_in_s']: f += [f"afade=t=in:ss=0:ns={n(c['fade_in_s'])}"]
 if c['fade_out_s']: f += [f"afade=t=out:ss={n(c['duration_s']-c['fade_out_s'])}:ns={n(c['fade_out_s'])}"]
 f += [f"volume={c['gain_db']}dB",f"adelay={n(c['start_s'])}S:all=1[a{i}]"]
 layers.append(','.join(f))
N=len(spec['clips']);labels=''.join(f'[a{i}]' for i in range(N));D=rate*180
layers.append(f"{labels}amix=inputs={N}:duration=longest:normalize=0,volume={spec['master_gain_db']}dB,apad=whole_len={D},atrim=end_sample={D}[master]")
args+=['-filter_complex_threads','2','-filter_complex',';'.join(layers),'-map','[master]','-c:a','pcm_s24le',str(here/opts.out)]
subprocess.run(args,check=True)
(here/opts.sources).write_text(json.dumps(meta,indent=2)+'\n')
