#!/usr/bin/env python3
"""Author a 34-second Eclipse scene on verified SE370 MainRelief ground, with no Studio launch."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from xml.sax.saxutils import escape

HERE=Path(__file__).resolve().parent
BASE=HERE.parent
sys.path.insert(0,str(BASE))
from build import native_field, ground_columns, git
OUTNAME='The Gate Beneath - MainRelief - Landing Stitch and The Count.rbxlx'
TITLE='Landing Stitch and The Count - MainRelief'
COMMIT='254c552d1'
HOME=Path.home()
LUNE=HOME/'.rokit/tool-storage/lune-org/lune/0.11.1/lune'
SOURCE=BASE/'out'/'The Route Was Below - Windfall Edit - Camera Only.rbxlx'
BRIDGE=BASE/'r6-reconstruction'/'out'/'The Route Was Below - Windfall Edit - R6 Rehearsal.rbxlx'
CLIP='MainRelief_LandingStitch_TheCount_34s.rbxm'
def sha(data): return hashlib.sha256(data).hexdigest()

def build(out,repo,eclipse):
    out.mkdir(parents=True,exist_ok=True)
    files=[OUTNAME,CLIP,'main-relief.scene.json','framing-audit.json','verification.json']
    if any((out/f).exists() for f in files): raise FileExistsError('Use an empty output path; no earlier take will be replaced.')
    base=SOURCE.read_bytes()
    meta,rows=native_field(repo)
    ground=ground_columns(rows)
    ground={k:v for k,v in ground.items() if -160<=int(k.split(',')[0])<=-125 and 32<=int(k.split(',')[1])<=62}
    g=ground['-146,40']
    assert abs(g-302.49)<.03
    with tempfile.TemporaryDirectory(prefix='main-relief-') as tmp:
        tmp=Path(tmp)
        for q in ['MannequinIdleR6','MannequinStrideR6']:
            (tmp/(q+'.luau')).write_bytes(git(repo,'src/shared/Modules/Bakes/'+q+'.luau'))
        marks={'marker':[-584,314,160],'authoredGround':[-584,304,160],'nativeVoxelGroundApprox':g,
               'tower':[-614,329.98822,180],'ruinDirectionReference':[-204,280,372]}
        cfg={'bridge':str(BRIDGE),'work':str(tmp),'eclipse':str(eclipse),'marks':marks,'ground':ground,
             'xml':str(tmp/'fixture.xml'),'scene':str(tmp/files[2]),'animation':str(tmp/CLIP),'qc':str(tmp/files[3])}
        cfg_path=tmp/'config.json'
        cfg_path.write_text(json.dumps(cfg))
        subprocess.run([str(LUNE),'run',str(HERE/'author.luau'),str(cfg_path)],cwd=tmp,check=True)
        model=(tmp/'fixture.xml').read_bytes()
        inner=re.search(rb'<roblox\b[^>]*>(.*)</roblox\s*>',model,re.S).group(1)
        assert b'<SharedStrings' not in inner and b'<Meta' not in inner
        inner=re.sub(rb'(referent="|<Ref name="[^"]+">)(\d+)(?=[<"])',rb'\g<1>MainReliefRehearsal_\2',inner)
        service_at=re.search(rb'\n  <Item class="Workspace"[^>]*>\s*<Properties>.*?</Properties>',base,re.S).end()
        scenes_desc=base.index(b'<string name="Name">EclipseAnimatorScenes</string>')
        scenes_at=base.index(b'</Properties>',scenes_desc)+len(b'</Properties>')
        descriptor=(f'\n<Item class="StringValue" referent="MainReliefRehearsal_Scene"><Properties>'
          f'<string name="Name">{TITLE}</string><string name="Value">{escape((tmp/files[2]).read_text())}</string>'
          '</Properties></Item>').encode()
        assert scenes_at<service_at and b'MainReliefRehearsal_' not in base
        place=base[:scenes_at]+descriptor+base[scenes_at:service_at]+inner+base[service_at:]
        assert place.replace(inner,b'',1).replace(descriptor,b'',1)==base
        # The shot-specific warm/cool grades are stored in Eclipse, not baked
        # into the pre-existing level Lighting or camera-only scene.
        candidate=tmp/OUTNAME
        candidate.write_bytes(place)
        subprocess.run([str(LUNE),'run',str(HERE/'verify.luau'),str(candidate),str(eclipse),str(tmp/CLIP)],cwd=tmp,check=True)
        receipt={'baseline_sha256':sha(base),'source_R6_reconstruction_sha256':sha(BRIDGE.read_bytes()),
                 'scene_sha256':sha(place),'se370_live_commit':COMMIT,'native_terrain_source_sha256':meta['sha256'],
                 'scene_name':TITLE,'native_marker':'Workspace.Islands.Markers.MainRelief',
                 'native_marker_center':marks['marker'],'native_author_floor_reference':marks['authoredGround'],
                 'native_voxel_ground_estimate':g,'visible_geography_landmark':'Workspace.Hub.HubTower (not the relief)',
                 'timing_seconds':34,'trailer_range_seconds':[24,58],'cut_in_local_seconds':[0,2.8,10.1,16,21.3,28.2],
                 'prop_art':'Neutral fabric and folded-paper motion proxies only; no canonical detailed asset or graphics',
                 'studio_played':False,'team_edited':False,
                 'unverified':['Studio sculpted Terrain foot contact','face/render fidelity','authentic prop models','2.39 capture']}
        with (tmp/files[4]).open('x') as f: json.dump(receipt,f,indent=2);f.write('\n')
        for name in files:
            with (out/name).open('xb') as dest: dest.write((tmp/name).read_bytes())
    print(out/OUTNAME)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,default=HERE/'out')
    p.add_argument('--repo',type=Path,default=HOME/'dev/se370/game')
    p.add_argument('--eclipse',type=Path,default=HOME/'dev/Eclipse-Animator-MCP')
    a=p.parse_args()
    build(a.out.resolve(),a.repo,a.eclipse)
if __name__=='__main__': main()
