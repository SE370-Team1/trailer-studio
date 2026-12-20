#!/usr/bin/env python3
"""Create a distinct, local Edit-mode Eclipse R6 rehearsal. No GUI, checkout change or publish."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
from xml.sax.saxutils import escape

HERE=Path(__file__).resolve().parent
BASE=HERE.parent/'out'
TITLE='The Route Was Below - Windfall Edit - R6 Rehearsal'
NAME='The Route Was Below - R6 Rehearsal'
COMMIT='254c552d1'
TEMPLATE=HERE.parent.parent/'Gate Beneath - combat blocking.rbxl'
LUNE=Path.home()/'.rokit/tool-storage/lune-org/lune/0.11.1/lune'
SOURCE='src/shared/Config/Blocky.luau'
PATHS=[SOURCE,'src/shared/Modules/Blocky/init.luau','src/features/Starter/Server/System.luau','src/features/Pose/Client/Copy.luau']

def checksum(data): return hashlib.sha256(data).hexdigest()

def git(repo,path):
    return subprocess.check_output(['git','-C',str(repo),'show',f'{COMMIT}:{path}'])

def build(out,repo,eclipse,slate,source=BASE):
    out=out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    place=out/(TITLE+'.rbxlx')
    files=[place,out/'rehearsal.scene.json',out/'verification.json']
    if any(f.exists() for f in files): raise FileExistsError('Rehearsal output exists; use a new --out directory.')
    original=(source/'The Route Was Below - Windfall Edit - Camera Only.rbxlx').read_bytes()
    sources=[git(repo,path) for path in PATHS]
    cfg_text=sources[0].decode()
    rgb=re.search(r'Colour\s*=\s*Color3\.fromRGB\((\d+),\s*(\d+),\s*(\d+)\)',cfg_text)
    meshes={
        label or torso: uri for label,torso,uri in re.findall(r'(?:\["([^"]+)"\]|(Torso))\s*=\s*"(rbxasset://fonts/[^"]+)"',cfg_text)
    }
    material=re.search(r'Material\s*=\s*Enum.Material\.(\w+)',cfg_text).group(1)
    rgb=[int(x) for x in rgb.groups()]
    assert rgb==[163,162,165] and set(meshes)=={'Torso','Right Arm','Left Arm','Right Leg','Left Leg'}
    assert material=='SmoothPlastic' and b'Blocky.newDescription(),\n                    Enum.HumanoidRigType.R6' in sources[2]
    assert b'Blocky.addMeshes(copy)' in sources[3] and b'else BlockyConfig.Colour' in sources[2]
    with tempfile.TemporaryDirectory(prefix='eclipse-r6-overlay-') as tmp:
        tmp=Path(tmp)
        cfg={'template':str(TEMPLATE),'clip':str(source/'DockLedge_TheRouteWasBelow_24s.rbxm'),
             'tracks':str(source/'animation-tracks.json'),'camera':str(source/'camera-only.scene.json'),
             'eclipse':str(eclipse),'rgb':rgb,'meshes':meshes,'material':material,'slate':slate,
             'xml':str(tmp/'model.rbxmx'),'scene':str(tmp/'scene.json')}
        path=tmp/'cfg.json'
        path.write_text(json.dumps(cfg))
        subprocess.run([str(LUNE),'run',str(HERE/'overlay.luau'),str(path)],cwd=tmp,check=True)
        x=(tmp/'model.rbxmx').read_bytes()
        inner=re.search(rb'<roblox\b[^>]*>(.*)</roblox\s*>',x,re.S).group(1)
        # Keep base XML verbatim and keep added model-internal referents distinct.
        assert b'<SharedStrings' not in inner and b'<Meta' not in inner
        inner=re.sub(rb'(referent="|<Ref name="[^"]+">)(\d+)(?=[<"])',rb'\g<1>R6Rehearsal_\2',inner)
        assert b'referent="R6Rehearsal_' in inner
        at=re.search(rb'\n  <Item class="Workspace"[^>]*>\s*<Properties>.*?</Properties>',original,re.S).end()
        base_scene=original.index(b'<string name="Name">EclipseAnimatorScenes</string>')
        scene_at=original.index(b'</Properties>',base_scene)+len(b'</Properties>')
        assert scene_at<at and b'R6Rehearsal_' not in original
        scene= (tmp/'scene.json').read_text()
        descriptor=(f'\n<Item class="StringValue" referent="R6Rehearsal_Scene"><Properties>'
          f'<string name="Name">{NAME}</string><string name="Value">{escape(scene)}</string>'
          '</Properties></Item>').encode()
        assembled=original[:scene_at]+descriptor+original[scene_at:at]+inner+original[at:]
        assert assembled.replace(descriptor,b'',1).replace(inner,b'',1)==original
        candidate=tmp/'check.rbxlx'
        candidate.write_bytes(assembled)
        subprocess.run([str(LUNE),'run',str(HERE/'verify.luau'),str(candidate),str(eclipse),str(source),str(slate).lower()],cwd=tmp,check=True)
        # Publish only local artifacts after verifying the candidate.
        with place.open('xb') as f: f.write(assembled)
        with files[1].open('x') as f: f.write(scene)
        receipt={'base_sha256':checksum(original),'output_sha256':checksum(assembled),'base_game_commit':COMMIT,
                 'appearance_source_sha256':dict(zip(PATHS,map(checksum,sources))),
                 'mechanical_template_sha256':checksum(TEMPLATE.read_bytes()),'scene':NAME,
                 'scenes_preserved':['The Route Was Below'],'fixture':'source-derived neutral R6 reconstruction, no captured outfit',
                 'neutral_slate_proxy':slate,'studio_played':False,'paused_review':[5.8,10.2,13.5,19.2],
                 'scene_seconds':24,'shot_starts':[0,4,8,12,17],'body_frames':721}
        with files[2].open('x') as f: json.dump(receipt,f,indent=2);f.write('\n')
        print(place)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,default=HERE/'out')
    p.add_argument('--repo',type=Path,default=Path.home()/'dev/se370/game')
    p.add_argument('--eclipse',type=Path,default=Path.home()/'dev/Eclipse-Animator-MCP')
    p.add_argument('--body-only',action='store_true',help='Omit the clearly named optional local rehearsal slate.')
    a=p.parse_args()
    build(a.out,a.repo,a.eclipse,not a.body_only)

if __name__=='__main__': main()
