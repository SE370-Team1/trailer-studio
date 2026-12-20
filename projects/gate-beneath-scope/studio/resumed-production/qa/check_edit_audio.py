#!/usr/bin/env python3
"""Independent clip-lane null test: compare timeline state to claimed acoustic WAV."""
import hashlib,json,re,subprocess,sys,pathlib,wave
from html.parser import HTMLParser
class Clips(HTMLParser):
 def __init__(self):super().__init__();self.audio=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=='audio':self.audio.append(d)
args=sys.argv[1:]; root=pathlib.Path(__file__).resolve().parent.parent; edit=root/'edit'; sound=root/'sound'; project=root.parents[1]; html=edit/'index.html'; mix=sound/('picture-mix-180.wav' if '--picture' in args else 'mix-180.wav'); src=sound/('picture-sources.json' if '--picture' in args else 'sources.json')
h=Clips(); h.feed(html.read_text())
assert h.audio
cmd=['ffmpeg','-nostdin','-hide_banner','-nostats','-v','info']; chain=[];tr={}
for i,c in enumerate(h.audio):
 s=edit/c['src']; assert s.is_file(); vol=float(c['data-volume']); start=float(c['data-start']); si=float(c['data-media-start']); dur=float(c['data-duration']); tr.setdefault(c['data-track-index'],[]).append(c['id']);cmd+=['-i',str(s)]
 chain+=[f'[{i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=start_sample={round(si*48000)}:end_sample={round((si+dur)*48000)},asetpts=PTS-STARTPTS,volume={vol},adelay={round(start*48000)}S:all=1[c{i}]']
cmd+=['-i',str(mix)]; ref=len(h.audio)
chain+=[(''.join('[c%d]'%i for i in range(ref)))+f'amix=inputs={ref}:normalize=0,apad=whole_len=8640000,atrim=end_sample=8640000[edit]',f'[{ref}:a]volume=-1[ref]','[edit][ref]amix=inputs=2:normalize=0,astats=metadata=0:reset=0[residual]']
cmd+=['-filter_complex_threads','2','-filter_complex',';'.join(chain),'-map','[residual]','-f','null','-']
def ff(c):return subprocess.run(c,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True).stderr
err=ff(cmd); erms=float(re.findall(r'RMS level dB:\s*([^\s]+)',err)[-1]); epk=float(re.findall(r'Peak level dB:\s*([^\s]+)',err)[-1])
err=ff(['ffmpeg','-hide_banner','-nostdin','-nostats','-i',str(mix),'-af','astats=metadata=0:reset=0,loudnorm=I=-16:TP=-1:LRA=11:print_format=json','-f','null','-'])
mrms=float(re.findall(r'RMS level dB:\s*([^\s]+)',err)[-1]); loud=json.loads(re.findall(r'{\s*"input_i"[^}]+}',err,re.S)[-1])
sources=json.loads(src.read_text()); srcok=all(hashlib.file_digest(open(project/p,'rb'),'sha256').hexdigest()==meta['sha256'] for p,meta in sources.items())
with wave.open(str(mix)) as w: meta=(w.getnframes(),w.getframerate(),w.getnchannels(),w.getsampwidth())
r={'timeline_file':str(html.relative_to(project)),'render':str(mix.relative_to(project)),'project_sources_sha256_valid':srcok,'source_files':len(sources),'clips':len(h.audio),'editable_lane_count':len(tr),'lanes':tr,'sample_frames_hz_channels_bytes':meta,'integrated_lufs':loud['input_i'],'true_peak_dbtp':loud['input_tp'],'residual_to_master_db':round(erms-mrms,2),'residual_peak_dbfs':round(epk,2),'meaning':'Cancel file render against timeline clips with their actual start/offset/gain at 48 kHz. Any new timeline change invalidates this receipt.'}
r['technical_pass']=srcok and meta==(8640000,48000,2,3) and erms-mrms < -50 and float(loud['input_tp']) <0 and len(tr)>=4
print(json.dumps(r,indent=2));sys.exit(0 if r['technical_pass'] else 2)
