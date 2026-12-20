from pathlib import Path
from html import escape
import re,sys
p=Path(__file__).parent
s=(p/'before-picture-edit.html').read_text()
rx=re.compile(r'^ +<video [^\n]+</video>\n',re.M)
def clip(id, start, duration, media=0, src=None):
 src=src or id
 off=f' data-media-start="{media}"' if media else ''
 return f'      <video id="shot-{id}" class="clip shot" src="assets/shots/{escape(src)}.mp4" muted playsinline data-start="{start}" data-duration="{duration}"{off} data-track-index="0" style="z-index: 1"></video>\n'
def replace(ids, markup):
 global s
 for n,id in enumerate(ids):
  s,num=re.subn(r'^ +<video id="shot-'+re.escape(id)+r'"[^\n]+</video>\n',lambda _:markup if n==0 else "",s,flags=re.M)
  assert num==1,(id,num)
opening=sys.argv[1:]
if opening:
 lines=[]
 for row in opening:
  id,start,duration=row.split(':')
  assert (p/'assets/shots'/f'{id}.mp4').is_file(), id
  lines.append(clip(id,start,duration))
 lines.append('      <div id="studio-name-only" class="clip" data-composition-id="studio-name-overlay" data-composition-src="assets/studio-name-overlay/index.html" data-start="0" data-duration="1.5" data-track-index="2" style="position:absolute;inset:0;z-index:20;pointer-events:none"></div>\n')
 replace(['studio_bumper','take_01','take_02','take_03','hold_before_story'],''.join(lines))
replace(['take_05'], clip('unseen-windfall-underside',22,4.4)+clip('notebook-cropped-to-purpose',26.4,2.6,.4,'take_05'))
replace(['take_11'],clip('unseen-warm-keep',60,3.2)+clip('unseen-keep-exchange',63.2,2.3)+clip('unseen-red-threshold',65.5,2.5))
# Only the editable primary timeline is shown for delivery.
(p/'index.html').write_text(s)
