#!/usr/bin/env python3
"""Admit reviewed canonical main-place footage only. Never publishes or updates Studio."""
import argparse,hashlib,json,shutil
from pathlib import Path
from assemble import D,P,check,dump,j
parser=argparse.ArgumentParser()
parser.add_argument('receipt',help='JSON receipt created from actual inspected local take; file fields documented in README.')
args=parser.parse_args()
x=j(args.receipt);src=Path(x['source_file']).expanduser().resolve(strict=True)
if not (x.get('main_place_proof') and len(x['main_place_proof'])>15 and x.get('mode') in ('actual-published-main','unmodified-canonical-local') and x.get('main_verified') and x.get('picture_verified')): raise SystemExit('Receipt is missing independent main-place identity or visual review.')
if not x['shots'] or any(s.get('rehearsal') for s in x['shots']):raise SystemExit('Empty or staged duplicate place is not usable')
h=hashlib.file_digest(src.open('rb'),'sha256').hexdigest()
target=D/'acquisitions'/f'{h[:16]}{src.suffix.lower()}'
target.parent.mkdir(exist_ok=True); edl=j(D/'picture.edl.json')
if x.get('sha256') and x['sha256']!=h:raise SystemExit('Source SHA does not match receipt.')
if not target.exists():shutil.copy2(src,target)
rel=str(target.relative_to(P))
for s in x['shots']:
 edl.append({'id':s['id'],'name':s['name'],'at':s['at'],'source':rel,'source_in':s['source_in'],'duration':s['duration'],'frame_y':s.get('frame_y',.5),'raw_take':h,'seen':True,'native':True,'proof':s['visual_note'],'main_place_proof':x['main_place_proof'],'acquisition_mode':x['mode'],**({'crop':s['crop']} if 'crop' in s else {})})
check(edl)
out=D/'receipts';out.mkdir(exist_ok=True);file=out/f'{h[:16]}-{edl[-1]["at"]}.json';dump(file,{**x,'sha256':h,'local_copy':rel});dump(D/'picture.edl.json',sorted(edl,key=lambda q:q['at']))
print(f'Accepted {len(x["shots"])} independently editable shots; retained SHA receipt {file.name}. Run python3 assemble.py --rebuild for conform.')
