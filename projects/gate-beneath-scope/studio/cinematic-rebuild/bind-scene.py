#!/usr/bin/env python3
"""Produce explicit Eclipse save_scene arguments; never send them or open Roblox Studio."""
import argparse
from pathlib import Path
import json

HERE=Path(__file__).resolve().parent
CLIP='DockLedge_TheRouteWasBelow_24s'

def build(rig,studio,tile=None,source=HERE/'out'):
    if not (rig.startswith('Workspace.') or rig.startswith('rig:')) or len(rig)<6:
        raise ValueError('Use the actual rig ID or full Workspace path from list_rigs.')
    if not studio or not studio.strip():
        raise ValueError('Use the exact existing Edit-mode Studio ID from AI Status/list_studio_sessions.')
    if tile and not tile.startswith('Workspace.'):
        raise ValueError('A tile must be the actual asset at a full Workspace path; omit the flag otherwise.')
    scene=json.loads((source/'camera-only.scene.json').read_text())
    keys=json.loads((source/'animation-tracks.json').read_text())
    assert scene['length']==keys['length']==24
    assert scene['camera']==keys['camera'] and CLIP==keys['clip']
    scene['name']='The Route Was Below - Acted'
    scene['cast']=[{'rig':rig,'clip':CLIP,'start':0,'path':keys['root_path']}]
    if tile: scene['props']=[{'part':tile,'path':keys['prop_path']}]
    return {'studio':studio,'scene':scene,'overwrite':False,'preview':False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--studio',required=True);p.add_argument('--rig',required=True)
    p.add_argument('--tile')
    p.add_argument('--source',type=Path,default=HERE/'out')
    p.add_argument('--output',type=Path,default=HERE/'out'/'save_scene.arguments.json')
    a=p.parse_args()
    args=build(a.rig,a.studio,a.tile,a.source)
    with a.output.open('x') as out: json.dump(args,out,indent=2,ensure_ascii=False);out.write('\n')
    print(f'Wrote {a.output}. No command was sent to Studio.')
if __name__=='__main__': main()
