"""Only visual ranges specifically reviewed and attributed to the unmodified main project."""
from pathlib import Path
from assemble import check,j,dump,D
def a(n,at,key,i,length,label,y=.5,crop=None,note=''):
    r=dict(id='canon-'+n,name=label,at=round(at*30),source=f'the-gate-beneath-story/footage/{key}.mp4',source_in=round(i*30),duration=round(length*30),frame_y=y,proof='Native captured view inspected on 3 sampled frames and source-provenance team’s range review. '+note,seen=True,native=True,acquisition_mode='unmodified-canonical-local (older build)',main_place_proof='Dec 16 15:10–15:45 Studio build/trailer-151042.rbxl, project:game; original shot batch the-gate-beneath-story/trailer.yaml identifies canonical game.project.json and git f432abc0e. Local capture, PlaceId=0; no published session is claimed.')
    if crop:r['crop']=crop
    return r
core=[
 a('farm',24,'v1',.5,5.2,'Earlier · village in daylight',.60),
 a('water',29.2,'v3',.7,5.8,'Departure · water beyond the roofs',.60),
 a('airship',35,'sh1',.4,6.4,'Crossing · blue rigging and hull',.50),
 a('deck',41.4,'sh2',.4,6.9,'Crossing · from the deck, the island moves',.45),
 a('dusk',48.3,'v5',.45,6.4,'At dusk · towers above the treeline',.45),
 a('count',60,'p2',3.65,3.60,'A lesson hidden in a letter · the Brute’s count',.50,[1480,620,58,180],"Original in-game text only, cropped away menu controls; don't claim this alone establishes AI timing."),
 a('below',140.4,'v2',.5,6.17,'The view changes · islands from underneath',.50),
]
core += [
 a('brute-tell',63.60,'k1',.7,3.8,'The encounter · a Brute readies its arm',.57,note='Earlier staged native Brute/playable actual game moves, not a claim of a landed hit.'),
 a('brute-response',67.40,'k4',.55,5.4,'The answer · the player shifts and takes a swing',.6,note='Complete sword motion and opponent remain in frame; no fake outgoing damage or chapter-clear claim.'),
 a('raiders',78.00,'m2',1.35,2.9,'The odds change · Raiders approach in depth',.56),
 a('soul',82.00,'s7',2,3.65,'An answer in the air · the native soul departs',.58,note='Native soul-rip progression, not fabricated loot.'),
 a('night-title',174,'v6',.65,6,'The Gate Beneath · title over the dark citadel',.48,note='Same land is distinctly different after nightfall; ends the film uninterrupted. Plain typography, no CTA or spoiler.'),
 a('threshold',85.666667,'g6',.65,3.7,'The threshold · the real gate opens beside the player',.5,note='Actual earlier main-place S gate; withhold the outcome entirely.'),
]
core.extend([
 a('brute-follow',2184/30,'k5',1.0,82/30,'A lower line · waist-level response',.57,note='Distinct visible response, not a claim of victory.'),
 a('launch',2266/30,'f1',1.64,74/30,'Thrown upward · a real launch',.55,note='Visible blade movement then a native opponent lifted from the ground. A game telegraph, not an added hitbox.'),
 a('counter',2427/30,'f2',3.64,33/30,'The player answers with an arc',.55,note='Actual bright sword arc and red creatures. No kill sound or inferred damage.'),
])
old=j(D/'picture.edl.json');old=[r for r in old if not r['id'].startswith('canon-')]
allr=sorted(old+core,key=lambda q:q['at']);check(allr);dump(D/'picture.edl.json',allr)
