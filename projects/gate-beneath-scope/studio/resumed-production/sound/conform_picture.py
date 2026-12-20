"""Conform acoustic ambience to visually verified shots; preserve authored score as editable regions."""
from pathlib import Path
import json
D=Path(__file__).resolve().parent
project=D.parents[2]
base=json.loads((D/'cues.json').read_text())
edl=json.loads((D.parent/'edit/picture.edl.json').read_text())
shots={v['id']:v for v in edl}
clips=[c for c in base['clips'] if c['track_index']!=13]
# Clock frame units at 30 fps; planned title piano attack has 0.5 seconds of source lead.
for c in clips:
    if c['id']=='piano-phrase-06':
        c.update(start_s=173.25)
    if c['id']=='piano-phrase-02':
        c['notes']+=' Held at the end of its only verified adjacent visual (soul exit); mute or re-spot once the unfinished sequence has picture.'
wind='audio/cc0/ambience/wind-in-trees-samuelgremaud-547472-preview.mp3'
leaf='audio/cc0/ambience/leaves-rustling-lunchmoney-378725-preview.mp3'
field='audio/cc0/ambience/falling-leaves-wilfredor-commons.wav'
def place(id,start,end,file,src,gain,fi,fo,notes,ids,track=13):
    for key in ids:
        assert key in shots and shots[key]['seen'] and shots[key]['native'],key
    assert end>start
    clips.append(dict(id=id,source=file,start_s=round(start,6),source_in_s=src,duration_s=round(end-start,6),gain_db=gain,fade_in_s=fi,fade_out_s=fo,notes=notes,verified_visuals=ids,track_index=track,track_name={13:'Exterior · field air',14:'Exterior · near foliage'}[track]))
def start(id):return shots[id]['at']/30
def end(id):return (shots[id]['at']+shots[id]['duration'])/30
place('opening-approach-air',0,end('main-ravine'),field,7,-9,.25,1.25,
      'Real forest air, not a footsteps replacement; carry both road and open ravine.',
      ['main-leave','main-down','main-ravine'])
place('foreground-ravine-leaves',start('main-ravine')+.6,end('main-ravine')-.2,leaf,6.1,-7,.9,1.0,
      'Low natural foliage while the near trees enter frame; no step or impact added.',
      ['main-ravine'],14)
place('village-wind-continuity',start('canon-farm'),end('canon-water'),wind,3.0,-3.2,1.0,1.8,
      'Open-air daylight heard as a low bed across village and outward view; not village activity.',
      ['canon-farm','canon-water'])
place('crossing-high-air',start('canon-airship'),end('canon-deck'),field,113,-10,1.3,1.1,
      'Natural wind texture only; no claims about ropes/mechanical audio.',
      ['canon-airship','canon-deck'])
place('forest-on-arrival',start('canon-dusk'),end('main-rocks'),field,32,-7,.9,2.0,
      'Distant trees in the dusk shot to open grove/rock; fades before the interior letter and fight.',
      ['canon-dusk','main-grove','main-rocks'])
place('shoreline-into-world-reveal',start('main-lake'),end('canon-below'),wind,8.8,-0.5,1.0,2.1,
      'Natural open air only; lake shore into wide underside reveal. No water contact, movement or mystical accent claimed.',
      ['main-lake','main-shore-line','canon-below'])
place('distant-title-air',start('canon-night-title'),180,field,143,-13,1.0,2.5,
      'A very low distant air floor under the already-authored piano release at main title, outdoors in picture. No portal tone.',
      ['canon-night-title'])
base.update(clips=clips,description='Conformed acoustic audio pass. Verified location-only natural ambience, no action Foley or in-game capture audio; no sound built to imply completion of pending visuals. Native acoustic opening; sparse existing bowed/piano materials later pending performance or picture lock.')
(D/'picture-cues.json').write_text(json.dumps(base,indent=2)+'\n')
