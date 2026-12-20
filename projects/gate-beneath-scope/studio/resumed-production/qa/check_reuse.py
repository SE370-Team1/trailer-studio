#!/usr/bin/env python3
"""Heuristic: detect 1+ sec near-identical rejected opening footage. Review matches; no-match is not proof of origin."""
import argparse, collections, json, math, pathlib, statistics as st, subprocess
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('candidate',type=pathlib.Path); p.add_argument('--seconds',type=float,default=25); p.add_argument('--reference',type=pathlib.Path,action='append')
a=p.parse_args(); root=pathlib.Path(__file__).resolve().parents[3]; refs=a.reference or [root/'out'/s for s in ['retired/reused-footage-opening.mp4','the-gate-beneath-illustrated-opening.mp4','the-gate-beneath-native-windfall-rough-review.mp4']]
# Center crop excludes HUD edges and subtitles; block/luma test survives minor transcoding, title overlay or global brightness change.
W,H=18,10
def signatures(fname):
 raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-i',str(fname),'-t',str(a.seconds),'-an','-vf',f'fps=2,crop=iw*0.86:ih*0.82,scale={W}:{H}:flags=area,format=gray','-f','rawvideo','pipe:'],check=True,stdout=subprocess.PIPE).stdout
 out=[]
 for i in range(0,len(raw),W*H):
  v=raw[i:i+W*H]; dev=st.pstdev(v); avg=st.fmean(v)
  out.append(([int(round((x-avg)*32/dev)) for x in v],avg,dev) if dev>=11 else None)
 return out
cand=signatures(a.candidate)
results={}
for r in refs:
 if not r.exists(): continue
 ref=signatures(r); pairs=collections.defaultdict(list)
 for i,u in enumerate(cand):
  if u is None:continue
  for j,v in enumerate(ref):
   if v is None:continue
   if abs(u[1]-v[1])>18: continue
   err=sum((x-y)**2 for x,y in zip(u[0],v[0]))/(W*H)
   if err<60: pairs[j-i].append((i,j))
 runs=[]
 for d,pair in pairs.items():
  run=[]
  for ij in pair+[(999999,999999)]:
   if run and ij[0]!=run[-1][0]+1:
    if len(run)>=3:runs.append([run[0][0]*.5,(run[-1][0]+1)*.5,run[0][1]*.5,(run[-1][1]+1)*.5])
    run=[]
   run.append(ij)
 results[r.name]=sorted(runs,key=lambda s:s[1]-s[0],reverse=True)[:4]
print(json.dumps({'candidate':a.candidate.name,'window_s':a.seconds,'half_second_sequence_matches_candidate_then_reference':results,'interpretation':'Review evidence, do not infer originality or rights from no match.'},indent=2))
