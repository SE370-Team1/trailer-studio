"""Approved historical native build selects. Times in frames on a 30 fps NLE."""
from pathlib import Path
import json
D=Path(__file__).resolve().parent
rows=[]
def put(start,station,seq):
    cursor=start*30
    for game,key,f,n,fy,label,*extra in seq:
        project='the-gate-beneath-'+('story' if game=='s' else 'freestyle');src=f'{project}/footage/{key}.mp4'
        row=dict(id=(station+'-'+game+'-'+key).lower(),name=label,at=int(cursor),source=src,source_in=round(f*30),duration=round(n*30),frame_y=fy,proof='QUARANTINE until main-place session verified. Native original footage • reviewed contact sheet; source-identity and start/end checked; earlier build '+('f432abc0e' if game=='s' else 'live (exact SHA unavailable)'),native=True,seen=True)
        if extra: row['crop']=extra[0]
        rows.append(row);cursor+=row['duration']
    print(station,cursor/30)
# Keep chapters distinct; the archive has different outfits from the new acted Dock hero.
put(24,'farm',[
('s','v1',.5,4.5,.65,'Farm · houses beside the departure path'),
('s','p1',2.8,4.5,.5,'A stitch on the sail · actual notebook page',(1480,620,58,192)),
('f','s3',.45,3.2,.46,'Airship · departure profile'),
('s','sh2',.5,6.5,.46,'Aboard · looking over the bow'),
('s','v3',.7,4.8,.45,'Across Windfall · a basin beyond the settlement'),
('s','sh1',.5,4,.52,'Hull and rigging · crossing the basin'),
('f','v3',.35,2.8,.52,'Where the airship leads · spires'),
('s','v5',.55,5.7,.48,'Arrival at the citadel · dusk'),
])
put(60,'lesson',[
('s','p2',2.75,5,.5,'The Brute’s count · original letter',(1480,620,58,180)),
('s','k1',.25,4.5,.58,'The Brute · both figures share the frame'),
('s','k4',.55,5.7,.56,'Change of position · continuous exchange'),
('s','s6',.45,4.45,.60,'At daybreak · the soul lifts clear of the body'),
('s','f1',.95,3.75,.58,'The launch · player and opponents in one shot'),
('f','c3',1,4.50,.60,'Outnumbered · attackers converge from left'),
('s','f2',2.15,3.85,.59,'The player answers · keeping arms and opponents in frame'),
])
put(98,'keep',[
('f','g2',.32,3.1,.51,'The keep · light from an open doorway'),
('f','b4',.45,3.25,.57,'In the ruin · sword at the shoulder as the opponent closes'),
('f','d1',1.30,6.1,.59,'Inside the chamber · an uninterrupted sword exchange'),
('f','b3',.3,2.25,.56,'Reverse on the close swing'),
])
put(135,'return',[
('s','p3',2.9,5.4,.5,'The view from below · Grandpa’s text, not an invented tile',(1500,628,47,179)),
('s','v2',.55,6.05,.50,'Past the lower edge · island hanging in fog'),
])
put(156,'gate',[
('s','v6',.65,4.45,.48,'The citadel at night · settle before the gate'),
('s','g1',.60,3.75,.54,'At the threshold · the hero looks up'),
('s','g6',.40,4.25,.5,'The gate opens · a real S-gate sequence'),
('f','cine_outro_03',.40,3.65,.5,'Inside the threshold · cut away before the reveal'),
])
base=Path(D/'archive-quarantine.edl.json')
prior=json.loads(base.read_text()) if base.exists() else []
prior=[q for q in prior if not any(q['id'].startswith(k+'-') for k in ['farm','lesson','keep','return','gate'])]
base.write_text(json.dumps(sorted(prior+rows,key=lambda q:q['at']),indent=2,ensure_ascii=False)+'\n')
