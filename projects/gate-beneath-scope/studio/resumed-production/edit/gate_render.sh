#!/bin/sh
# Keep all generated cuts separate from original projects. Fails closed.
set -eu
cd "$(dirname "$0")"
python3 assemble.py --gate
python3 - <<'PY'
from pathlib import Path
from html.parser import HTMLParser
import json
p=Path.cwd()
class Audit(HTMLParser):
 def handle_starttag(self,name,attrs):
  a=dict(attrs)
  if a.get('src'):
   assert not a['src'].startswith(('https:','http:')) and (p/a['src']).is_file(),a['src']
  if a.get('data-timeline-label','').startswith('CAPTURE NEEDED'):raise ValueError('Rebuild index after closing all picture gaps')
Audit().feed((p/'index.html').read_text());edl=json.loads((p/'picture.edl.json').read_text());r=json.loads((p/'coverage.json').read_text())
assert len(edl)==len(r['shots']) and r['covered_frames']==5400 and len(r['sound'])>=3
for c,q in zip(sorted(edl,key=lambda x:x['at']),r['shots']):
 for k in c:
  if k=='overlay':
   assert all(q[k].get(name)==value for name,value in c[k].items()), 'overlay changed since conform'
  else:assert q[k]==c[k],f'{k}: edits have changed since conform' 
PY
TSD="$(cd ../../../../.. && pwd)"; HF="$TSD/node_modules/.bin/hyperframes"
"$HF" lint .
mkdir -p out
if [ -e out/The-Gate-Beneath-3min.mp4 ]; then echo 'Existing export preserved; move it before rendering a new pass.' >&2; exit 1; fi
"$HF" render . --workers 1 --fps 30 --quality delivery --output out/The-Gate-Beneath-3min.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,r_frame_rate:format=duration -of json out/The-Gate-Beneath-3min.mp4 > out/export-metadata.json
python3 - <<'PY'
import json
x=json.load(open('out/export-metadata.json'));v=next(s for s in x['streams'] if s['codec_name']=='h264')
assert (v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==(1920,804,'30/1',5400)
assert abs(float(x['format']['duration'])-180)<.04 and any(s['codec_name']=='aac' for s in x['streams'])
PY
