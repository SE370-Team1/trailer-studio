#!/usr/bin/env python3
"""Validate an H.264/AAC delivery, not its storytelling, likeness, or source rights.
Only writes JSON to stdout; --thumb emits CONTACT SHEET to provided QA path.
Expect ffmpeg, ffprobe. Usage: check_print.py foo.mp4 [--seconds 180] [--thumb sheet.jpg]
"""
import argparse, hashlib, json, math, pathlib, re, subprocess, sys
from fractions import Fraction as F
def run(args): return subprocess.run(args,capture_output=True,text=True,check=True)
def ffprobe(*opts): return json.loads(run(['ffprobe','-v','error',*opts,'-of','json',str(args.media)]).stdout)
def flt(obj,key,d=None):
 try: return float(obj[key])
 except (KeyError,ValueError): return d
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('media',type=pathlib.Path); p.add_argument('--seconds',type=F,default=F(180))
p.add_argument('--times', help='comma-separated presentation times for contact sheet');p.add_argument('--thumb',type=pathlib.Path); p.add_argument('--silent-picture',action='store_true',help='for labeled preview picture only; NOT a release pass')
args=p.parse_args(); want=args.seconds; steps=want*30
if not args.media.is_file() or args.media.stat().st_size==0 or steps.denominator!=1 or want<=0: sys.exit('A finished local file and positive integer 30fps frame count are required.')
stat_before=args.media.stat()
m=ffprobe('-show_streams','-show_format'); v=next(x for x in m['streams'] if x['codec_type']=='video'); a=next((x for x in m['streams'] if x['codec_type']=='audio'),{})
packets=ffprobe('-select_streams','v:0','-show_packets','-show_entries','packet=pts')['packets']; pts=sorted(int(x['pts']) for x in packets if x.get('pts') not in (None,'N/A'))
accept={}; notice=[]; xw=1920; xh=804
accept['1920x804 square pixels']=(v['width'],v['height'])==(xw,xh) and v.get('sample_aspect_ratio','1:1') in ('1:1','N/A')
accept['30fps'] = F(v['avg_frame_rate'])==30 and F(v['r_frame_rate'])==30
accept['frame count'] = len(pts)==steps and len(packets)==len(pts)
ticks=F(v['time_base']); bad=[i for i,x in enumerate(pts) if abs(x*ticks-F(i,30))>ticks/2]
accept['contiguous presentation times starting zero'] = not bad and bool(pts)
accept['exact picture duration'] = F(v['duration_ts'])*ticks==want
accept['container duration within one frame'] = abs(F(m['format']['duration'])-want)<=F(1,30)
accept['compatible h264 yuv420p'] = v.get('codec_name')=='h264' and v.get('pix_fmt')=='yuv420p'
audio={}; picture_flags=[]; audio_flags=[]
if a:
 audio={'codec':a.get('codec_name'),'channels':a.get('channels'),'rate':a.get('sample_rate'),'start':a.get('start_time'),'duration':a.get('duration')}
 accept['AAC stereo and covers picture'] = a.get('codec_name')=='aac' and a['channels']==2 and abs(F(a.get('duration','0'))-want)<=F(1,30) and abs(F(a.get('start_time','0')))<=F(1,30)
else:
 accept['audio present for delivery']=bool(args.silent_picture)
if a:
 result=run(['ffmpeg','-hide_banner','-nostdin','-nostats','-v','info','-i',str(args.media),'-map','0:a:0','-vn','-af','silencedetect=n=-48dB:d=2,loudnorm=I=-16:TP=-1:LRA=11:print_format=json','-f','null','-']).stderr
 block=re.findall(r'{\s*"input_i"[^}]+}',result,re.S); levels=json.loads(block[-1]) if block else {}
 audio.update(levels={k:levels[k] for k in ('input_i','input_tp','input_lra') if k in levels})
 tp=flt(levels,'input_tp',math.inf); integ=flt(levels,'input_i',-math.inf)
 accept['audible finite programme']=math.isfinite(integ)
 accept['true peak below digital full scale']=tp<0
 if tp> -1: notice.append('Master true peak has <1 dB headroom; lossy transcodes may overshoot.')
 if not -23<=integ<=-12: notice.append('Programme loudness outside broad -23 to -12 LUFS review band; listen before release.')
 audio_flags=re.findall(r'silence_(start|end): (-?[\d.]+)',result)
# Fully decode picture. Downscale before expensive visual diagnostics to avoid monopolising the machine.
result=run(['ffmpeg','-hide_banner','-nostdin','-nostats','-v','info','-xerror','-threads','2','-i',str(args.media),'-map','0:v:0','-an','-vf','scale=320:-2,blackdetect=d=0.6:pic_th=0.98:pix_th=0.05,freezedetect=n=-50dB:d=1.6','-f','null','-']).stderr
picture_flags=[x.split(']')[-1].strip() for x in result.splitlines() if 'black_start:' in x or 'lavfi.freezedetect.' in x]
accept['full picture decodes']=True
if args.thumb:
 if args.thumb.exists(): sys.exit('Refusing to overwrite a contact sheet. Choose a new output filename.')
 times=tuple(float(x) for x in args.times.split(',')) if args.times else (0.30,2.4,4.5,6.0,8.5,11.,13.,15.5,19.,21.7,23.6,30.,42.,55.,70.,85.,103.,120.,140.,157.,171.,178.)
 valid=sorted(set(int(t*30) for t in times if t<min(float(want),len(pts)/30)))
 if not valid: valid=[0]
 expr='+'.join(f'eq(n\\,{f})' for f in valid); cols=min(4,len(valid)); rows=math.ceil(len(valid)/cols)
 run(['ffmpeg','-hide_banner','-nostdin','-v','error','-n','-threads','2','-i',str(args.media),'-vf',f'select={expr},scale=384:-2,tile={cols}x{rows}:padding=3:color=white','-frames:v','1','-q:v','3',str(args.thumb)])
else: valid=[]
digest=hashlib.file_digest(args.media.open('rb'),'sha256').hexdigest()
stat_after=args.media.stat()
if (stat_before.st_ino,stat_before.st_size,stat_before.st_mtime_ns)!=(stat_after.st_ino,stat_after.st_size,stat_after.st_mtime_ns): sys.exit('Input changed during inspection. Snapshot a finished export before testing.')
r={'filename':args.media.name,'sha256':digest,'wanted_seconds':str(want),'picture_frames':len(pts),'size':[v['width'],v['height']],'timestamps_offgrid_total':len(bad),'first_offgrid':bad[:5],
   'audio':audio,'technical_checks':accept,'technical_pass':all(accept.values()),'needs_visual_review_for_black_or_freeze':picture_flags,'needs_audio_review_for_silence':audio_flags,'advisories':notice,'contact_sheet_timecodes_seconds':[round(x/30,3) for x in valid],
   'editorial_status':'NOT AUTOMATED: human/model picture inspection and source/rights reconciliation still required.'}
print(json.dumps(r,indent=2,ensure_ascii=False)); sys.exit(0 if r['technical_pass'] else 2)
