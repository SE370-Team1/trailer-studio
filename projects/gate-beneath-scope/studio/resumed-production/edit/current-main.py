"""Frame-accurate source-approved main captures only; repeated frame ranges prohibited."""
import json
from pathlib import Path
from assemble import D,P,j,dump,check,sha
MC=D.parent/'main-capture'
def shot(take,at,source_in,duration,id,label,note):
 p=MC/(take+'.mp4');r=j(MC/(take+'.provenance.json'))
 assert r['project']=='SE370-Team1/game/game.project.json'and r['branch']=='live'and r['commit'] and r['isPublishedCapture'] is False
 return {'id':'main-'+id,'name':label,'at':round(at*30),'source':str(p.relative_to(P)),'source_in':round(source_in*30),'duration':round(duration*30),'frame_y':.5,'proof':note,'main_place_proof':f"Original local canonical game.project.json commit {r['commit']} build {r['build_sha256']}; Studio recording {r['recording_id']} ({r['gameFile']}). Not online footage. Inspect sibling {take}.provenance.json.",'native':True,'seen':True,'raw_take':sha(p,p.stat().st_mtime_ns),'acquisition_mode':'unmodified-canonical-local'}

# The actual west-edge descent, seconds expressed as exact 30fps edits. Keep a clean
# down-screen geography and only a brief stop, without reshowing the same motion.
core=[]
seconds=0
for take,raw,frames,id,label,note in [
 ('MAIN-02-WestwardApproach',4.03,95,'leave','Walk west · the lamps fall behind','Native keyboard movement across real road; nearly all spawn blocks already passed. No HUD/text or capture window.'),
 ('MAIN-02-WestwardApproach',11.90,145,'plant','Approach the west bank','The body advances to the fence line; the pose resolves. No fake prop.'),
 ('MAIN-01-SpawnAndRidge',22.60,55,'ridge','An eyeline over the railing','Separate actual canonical scene, cut before any long idle. Real distant cyan marker is geographically present.'),
 ('MAIN-02-WestwardApproach',27.30,76,'down','Commit to the downhill path','Short native advance already in motion.'),
 ('MAIN-03-DescentAndLookBack',.65,149,'front','The figure approaches from the high ground','Front-on uninterrupted keyboard traversal; no rehearsal rig.'),
 ('MAIN-03-DescentAndLookBack',9.10,200,'ravine','The lower route · a jump among the trees','Clean true rear movement; landing in actual main-place terrain, no inserted impact.')
]:
 core.append(shot(take,seconds/30,raw,frames/30,id,label,note));seconds+=frames
assert seconds==720
for at,raw,n,id,label,note in [
 (54.70,3,96,'grove','Under the amber trees','Distant real figure walking through long shadows; end before camera enters foliage.'),
 (57.90,9.63,63,'rocks','Crossing the grey rock','Same genuine trip, a change of ground and scale, no additive effects.'),
 (134.4,17.82,111,'lake','The trees part; lower water is visible','Native descent to the shore; both real distance and the player remain apparent, no route name claimed.'),
 (138.1,22.45,69,'shore-line','A pause at the lower water','A short native, nearly still hold; deliberately end before the long idle portion.'),
]:
 core.append(shot('MAIN-04-ShorelineRun',at,raw,n/30,id,label,note))
for at,raw,n,id,label,note in [
 (147.7,0.55,48,'bank','Across from the citadel · the last lip of land','Native shoulder approach; the island profile is recognizable across the quiet water.'),
]:
 core.append(shot('MAIN-05-RoadToLakeWatch',at,raw,n/30,id,label,note))
core.extend([
 shot('MAIN-06-GateApproach',149.3,.47,4.6,'gate-run','Town road · the real gate approach','Natural camera on the actual player running past the lamps and village. Exclude the long static land at black blocks. No textual travel screen.'),
 shot('MAIN-06-GateApproach',153.9,22.0,1.6,'gate-destination','The actual destination · stone underfoot','The same unguided trip reaches the playable graveyard. Omit the loading words. This is not the historic S-gate at dusk.'),
])
core.extend([
 shot('MAIN-07-GateInterior',155.5,.55,2.8,'stone-entry','Fresh Graveyard · dark stone and sparks','Genuine arrival; geometry not a studio-built stand-in.'),
 shot('MAIN-07-GateInterior',158.3,7.7,2.5,'enter-graveyard','Enter the graveyard','Actual player takes the next steps into the stone chamber. No HUD or loading words.'),
 shot('MAIN-07-GateInterior',160.8,17.02,1.5,'ready','A blade at the ready','A genuine native sword read, not contact or a parry. No opponent visible.'),
])
core.extend([
 shot('MAIN-08-GraveGatePassage',162.3,13.13,4.7,'arch-reveal','The cemetery arch comes into view','Real player clears the stone wall and warm light appears under the arch. All earlier frames stuck inside the wall have been dropped.'),
 shot('MAIN-08-GraveGatePassage',167.0,18.33,4.55,'up-stairs','At the stairs · approach','The camera follows the native player between the masonry; no teleport or scripted battle asserted.'),
])
# The learned-moves passage leads back to the current street; establish the real
# portal crossing before any tomb shots. No S-gate/Barrow identity is asserted.
for r in core:
 if '/MAIN-06-' in r['source'] or '/MAIN-07-' in r['source'] or '/MAIN-08-' in r['source']:r['at']-=1798
cursor=max(r['at']+r['duration'] for r in core if '/MAIN-08-' in r['source'])
for raw,n,id,label,note in [
 (.35,71,'stair-to-torch','The stairs narrow','Warm light becomes visible as the real player climbs.'),
 (3.05,89,'torch-passage','Between the lamps','A forward move with a change in scale, the doorway becomes legible.'),
 (8.42,123,'pass-through','Through the second arch','Native character clears the shadow and enters the open graveyard court.'),
 (13.12,148,'draw-ready','Movement between the tombs','Sword and actual foot placement; no implied confirmed hit or outcome.'),
 (21.85,115,'barrow','The size of the barrow','The camera lifts above the actual gravestones; cut before extended static.'),
]:
 core.append(shot('MAIN-09-BarrowEntry',cursor/30,raw,n/30,id,label,note));cursor+=n
r=shot('MAIN-10-HurtVolumeClean',129.8,.7,2.25,'hurt-capsule','The player’s vulnerable space · a measured hurt capsule','Close native hero in the Graveyard. Exact server-derived 0.9-stud target capsule projected via matching fixed viewport, not a swing volume, damage demo or inferred pixel box.')
r['overlay']={'file':'MAIN-10-HurtVolume.overlay.png','relative_to':'main-capture','label':'Player hurt capsule · real 0.9-stud radius','source_at_frame':45,'duration_frames':19,'proof':'MAIN-10-HurtVolume.projection.json','kind':'player hurt capsule, not an attack volume'}
core.append(r)
for at,raw,n,id,label,note in [
 (149.3,.35,57,'court','Return to the court · an opponent is within reach','Wide enough to read real brickwork and the native player. No dead-wall pan.'),
 (151.2,2.35,91,'approach-opponent','Closing distance','Native enemy approaches; no fabricated parry or target graphic.'),
 (154.233333,8.83,129,'exchange','The exchange · both actors in motion','A continuous native sword exchange in the true playable room, not an archive or training dummy.'),
 (158.533333,14.53,105,'recovery','The result stays in frame','Actual native reaction in the room, cut before the camera hits the brick wall.'),
]:
 core.append(shot('MAIN-11-GraveyardEncounter',at,raw,n/30,id,label,note))
core.extend([
 shot('MAIN-07-GateInterior',3962/30,4.04,70/30,'step-back','The blade falls still in the stone court','Native blade between two movements; no cut to a dummy, no enemy outcome implied.'),
 shot('MAIN-03-DescentAndLookBack',4397/30,18.04,34/30,'shore-shoulder','The shore · a shoulder in the foreground','A short native actor cutaway recalls the actual walk; not voiceover or a supposed face reaction.'),
])
core.extend([
 shot('MAIN-12-RaiderExchange',4861/30,10.4,244/30,'last-exchange','The Raider · stand your ground','One unbroken native camera encounter. Real cut, red rake, separating combatants and return as the native game plays it. A defeat is not relabeled as victory.'),
])
core.extend([
 shot('MAIN-13-CitadelRelease',5105/30,3.2,115/30,'citadel-release','Release · the distant citadel over rooftops and water','Actual native wide-moving view of inhabited terrain, rooftops and lake with citadel; after the fight this releases scale before the night title rather than inventing a victory.'),
])
old=j(D/'picture.edl.json');old=[r for r in old if not r['id'].startswith('main-')]
allr=sorted(old+core,key=lambda q:q['at']);check(allr);dump(D/'picture.edl.json',allr)
