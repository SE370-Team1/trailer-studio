#!/usr/bin/env python3
"""Render one already acquired contiguous interval for internal picture QC. Does not fill holes or advertise as final."""
import argparse,json,subprocess,hashlib
from pathlib import Path
from assemble import D,S,FPS,check,j
a=argparse.ArgumentParser();a.add_argument('lo',type=int);a.add_argument('hi',type=int);a.add_argument('--master',action='store_true');a.add_argument('--prewarm',action='store_true',help='Encode all vetted single-source pieces without rendering gaps');x=a.parse_args()
assert 0<=x.lo<x.hi<=5400 and (x.hi-x.lo<5400 or x.prewarm or x.master)
if x.master:assert x.lo==0 and x.hi==5400 and not x.prewarm
m=j(D/'coverage.json');assert check(j(D/'picture.edl.json'))==m['missing_intervals_frames']
window=[r for r in m['shots'] if max(x.lo,r['at'])<min(x.hi,r['at']+r['duration'])]
assert x.prewarm or sum(min(x.hi,r['at']+r['duration'])-max(x.lo,r['at']) for r in window)==x.hi-x.lo,'Missing required approved picture in range'
scratch=D/'review'/'conform-pieces';scratch.mkdir(parents=True,exist_ok=True);parts=[]
for r in window:
 lo=max(x.lo,r['at']);hi=min(x.hi,r['at']+r['duration']);n=hi-lo;si=(r['source_in']+lo-r['at'])/FPS;src=D/r['local'];fy=r['frame_y'];stamp=hashlib.sha256(str([src.stat().st_mtime_ns,src,si,n,fy,lo==0,r.get('overlay'),lo>=5220,'v2']).encode()).hexdigest()[:16];p=scratch/(stamp+'.mp4')
 if not p.exists():
  cmd=['ffmpeg','-hide_banner','-v','error','-nostdin','-ss',str(si),'-i',str(src)]
  fit=f'fps=30,scale=1920:804:force_original_aspect_ratio=increase,crop=1920:804:(iw-1920)/2:(ih-804)*{fy},setsar=1,format=yuv420p'
  if lo==0:
   cmd+=['-i',str(S/'assets/studio-name-overlay/studio-name-alpha.mov'),'-filter_complex',f'[0:v]{fit}[stage];[stage][1:v]overlay=x=0:y=0:eof_action=pass[out]','-map','[out]']
  elif r.get('overlay') and max(lo,r['overlay']['at_frame'])<min(hi,r['overlay']['at_frame']+r['overlay']['duration_frames']):
   o=r['overlay'];a0=o['at_frame']-lo;b0=a0+o['duration_frames']-1
   cmd+=['-loop','1','-framerate','30','-i',str(D/o['local']),'-filter_complex',f"[0:v]{fit}[stage];[1:v]scale=1920:804:force_original_aspect_ratio=increase,crop=1920:804:(iw-1920)/2:(ih-804)*{fy},format=rgba[ol];[stage][ol]overlay=0:0:enable='between(n,{a0},{b0})'[out]",'-map','[out]']
  elif lo>=5220:
   cmd+=['-loop','1','-framerate','30','-i',str(D/'assets/title/title.png'),'-filter_complex',f'[0:v]{fit}[stage];[1:v]format=rgba,fade=t=in:d=0.6:alpha=1[ol];[stage][ol]overlay=0:0[out]','-map','[out]']
  else:cmd+=['-vf',fit]
  cmd+=['-an','-frames:v',str(n),'-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-g','60','-pix_fmt','yuv420p','-video_track_timescale','30000','-movflags','+faststart',str(p)]
  subprocess.run(cmd,check=True)
 parts.append(p)
if x.prewarm:print(f'{len(parts)} independently admissible pieces preconformed. No video created for gaps.');raise SystemExit(0)
f=D/'review'/f'playlist-{x.lo}-{x.hi}.ffconcat'
f.write_text('ffconcat version 1.0\n'+''.join("file '"+str(z).replace("'","'\\''")+"'\n" for z in parts))
out=D/'review'/f'INTERNAL-canonical-{x.lo}-{x.hi}.mp4'
if x.master:
 assert not m['missing_intervals_frames'] and m['covered_frames']==5400 and len(m['sound'])>=3
 out=D/'out'/'The-Gate-Beneath-3min.mp4';out.parent.mkdir(exist_ok=True)
 if out.exists():raise SystemExit('Master exists. Move it before producing another pass.')
n=x.hi-x.lo;cmd=['ffmpeg','-hide_banner','-v','error','-nostdin','-y','-f','concat','-safe','0','-i',str(f),'-ss',str(x.lo/FPS),'-t',str(n/FPS),'-i',str(D.parent/'sound/picture-mix-180.wav'),'-map','0:v:0','-map','1:a:0','-vf','settb=expr=1/30000,setpts=N*1000','-fps_mode','cfr','-r','30','-video_track_timescale','30000','-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart',str(out)]
if x.master:
 # Concatenated pieces can signal different color metadata; a setpts=N re-encode
 # may reset N when its filter graph reinitializes. Keep the encoded picture
 # packets, including B-frame reorder, and snap actual PTS and DTS to 30 fps.
 # Every cached piece already has the same 30k clock and target dimensions.
 cmd=['ffmpeg','-hide_banner','-v','error','-nostdin','-n','-f','concat','-safe','0','-i',str(f),'-i',str(D.parent/'sound/picture-mix-180.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-bsf:v','setts=pts=round(PTS/1000)*1000:dts=round(DTS/1000)*1000:duration=1000:time_base=1/30000','-video_track_timescale','30000','-c:a','aac','-b:a','256k','-movflags','+faststart',str(out)]
subprocess.run(cmd,check=True)
if x.master:
 pts=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_packets','-show_entries','packet=pts','-of','json',out]))['packets']
 assert sorted(int(q['pts']) for q in pts)==list(range(0,n*1000,1000)),'Missing or repeated picture PTS'
meta=j(D/'coverage.json');v=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',out]))['streams'];assert int(v[0]['nb_frames'])==n and v[0]['width']==1920 and v[0]['height']==804 and v[1]['codec_name']=='aac'
print(str(out),f'({n} frames)')
