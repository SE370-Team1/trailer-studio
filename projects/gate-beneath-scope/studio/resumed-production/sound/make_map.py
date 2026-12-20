from pathlib import Path
import json
P=Path(__file__).resolve().parent
clips=[]
def clip(id, idx,name,file,start,src,dur,gain,fi,fo,notes):
 clips.append(dict(id=id,track_index=idx,track_name=name,source=file,start_s=start,source_in_s=src,duration_s=dur,gain_db=gain,fade_in_s=fi,fade_out_s=fo,notes=notes))
for i,name,file,gain in [(8,'Steinway','01-piano.wav',-1.6),(9,'Flute','02-flute.wav',-3.6),(10,'Cajon','03-cajon-aligned.wav',-11.4)]:
 clip('opening-'+file[:2],i,name,'audio/acted-opening/stems/'+file,0,0,47.551474,gain,0,0,'Separate solo bounce of the same native GarageBand cue; shared sample-zero, natural release. Never play its full mix underneath.')
pname='Native piano phrases';sp='audio/piano-score-review.wav';sname='Native bowed strings';ss='audio/bowed-strings-score-review.wav'
# All regions are complete recorded phrases including attack and tail, once each; not newly sequenced MIDI.
for i,(t,src,dur) in enumerate([(61.1,18.9,4.1),(85.5,11.55,4.5),(115.2,0,3.8),(128.4,125.6,6.2),(144.6,140.45,5.8),(172.1,170.5,6.5)]):
 clip('piano-phrase-%02d'%(i+1),11,pname,sp,t,src,dur,-5.5,.04,.4,'Single intact authored piano phrase; reposition as one region only.')
for i,(t,src,dur) in enumerate([(49.2,50.35,6),(73.8,5.55,4.3),(100.2,35.55,6),(135.3,131.65,6.5),(157.4,158.3,8.8)]):
 clip('bowed-phrase-%02d'%(i+1),12,sname,ss,t,src,dur,-9,.05,.45,'Single intact authored bowed-ensemble phrase; not a cello solo.')
wind='audio/cc0/ambience/wind-in-trees-samuelgremaud-547472-preview.mp3'
leaf='audio/cc0/ambience/leaves-rustling-lunchmoney-378725-preview.mp3'
field='audio/cc0/ambience/falling-leaves-wilfredor-commons.wav'
clip('wind-before-first-note',13,'Exterior · field air',wind,0,1.3,19.7,-2,.2,2.2,'Established exterior. Drawn studio name is silent; air belongs to the world.')
clip('opening-trail-edge',13,'Exterior · field air',leaf,42.8,4.7,18.7,0,1.7,1.75,'Provisional exterior transition; turn off if cut indoors.')
clip('open-air-after-release',13,'Exterior · field air',field,62.0,14,31.5,-4,1.6,3,'Provisional: single quiet stretch of real forest air; pull at moment of entering an interior.')
clip('field-on-return',13,'Exterior · field air',field,103.0,70,23.6,-13,3,1.2,'Provisional: second distinct section, movement in real leaves. Leave the reveal itself dry.')
clip('distant-trees-return',13,'Exterior · field air',leaf,150.4,24.5,10.9,-2,1.3,1.7,'Provisional exterior return; no wood/stone footstep implied.')
clip('title-air-release',13,'Exterior · field air',field,166.3,133,13.7,-11,1.8,4.1,'Provisional exterior tail; acoustic piano resolves before the actual end.')
obj=dict(version=1,duration_s=180,sample_rate=48000,channels=2,master_gain_db=-2.2,description='Audio edit, not a 180-second newly composed score. Preserve opening stems and selective intact existing GarageBand phrases. Location beds after first beat require conform to final picture; no hard sync action Foley enabled.',clips=clips)
(P/'cues.json').write_text(json.dumps(obj,indent=2)+'\n')
