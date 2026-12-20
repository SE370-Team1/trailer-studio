#!/usr/bin/env python3
"""Local-only Eclipse edit adapter. Writes solely to --out or this local cinematic folder."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
HOME = Path.home()
COMMIT = '254c552d1'
SOURCE_SHA = '14bae2c7655240d48a0bf9a00bce075f1c6a4d991164025f89df8b8752d3e4bc'
BASE_SHA = '98f3c1b308183d810e9bf65ac15e0d2d242aa9966a5f61cad6f7dc23d20f8263'
FIELD = 'src/features/Landform'
CUTS = [0, 4, 8, 12, 17]
CLIP = 'DockLedge_TheRouteWasBelow_24s'
SHOT_SOURCE = 'The Gate Beneath - The Route Was Below - Windfall Live 254c552d1 - Camera Lock.rbxl'

def sha(blob): return hashlib.sha256(blob).hexdigest()
def git(repo, path):
    return subprocess.check_output(['git', '-C', str(repo), 'show', f'{COMMIT}:{path}'])
def cells(runs):
    i=0
    while i<len(runs):
        head=runs[i]; i+=1
        kind=head&63
        fill=(255 if kind else 0)
        if head&64: fill=runs[i]; i+=1
        count=1
        if head&128: count=runs[i]+1; i+=1
        yield kind,fill,count

def native_field(repo):
    meta=json.loads(git(repo,f'{FIELD}/Shared/Field.json'))
    data=base64.b64decode(b''.join(
        re.search(rb'\breturn "([^"]+)"\s*',git(repo,f'{FIELD}/Server/Field/Part{n}.luau')).group(1)
        for n in range(1,meta['parts']+1)),validate=True)
    assert data[:3]==b'LF1' and len(data)==meta['bytes'] and sha(data)==meta['sha256']
    n=struct.unpack_from('<I',data,3)[0]; i=7; rows={}
    for _ in range(n):
        x,y,z,size=struct.unpack_from('<hhhI',data,i); i+=10
        assert (x,y,z) not in rows
        rows[x,y,z]=data[i:i+size]; i+=size
    assert n==meta['chunks']==len(rows) and i==len(data)
    return meta,rows

def smooth_grid(rows):
    data=bytearray((1,5)); old=(0,0,0)
    for key,runs in sorted(rows.items()):
        columns=[struct.pack('>i',a-b) for a,b in zip(key,old)]
        data.extend(c for group in zip(*columns) for c in group)
        data.extend(runs); old=key
    return bytes(data)

def verify_grid(data,rows):
    assert data[:2]==bytes((1,5))
    i=2; pos=(0,0,0); count=0; total=0
    while i<len(data):
        inter=data[i:i+12]; i+=12
        delta=tuple(struct.unpack('>i',inter[x::3])[0] for x in range(3))
        pos=tuple(a+b for a,b in zip(pos,delta))
        runs=rows[pos]
        assert data[i:i+len(runs)]==runs
        voxels=sum(r[2] for r in cells(runs)); assert voxels==32768
        count+=1; total+=voxels; i+=len(runs)
    assert i==len(data) and count==len(rows)
    return total

def ground_columns(rows):
    result={}
    for (cx,cy,cz),runs in rows.items():
        if not (-6<=cx<=-5 and cz in (1,2) and cy==2): continue
        i=0
        for kind,fill,n in cells(runs):
            if kind>1 and fill:
                for j in range(i,i+n):
                    y,z,x=j//1024,(j//32)%32,j%32
                    if 68<=cy*32+y<=87:
                        key=f'{cx*32+x},{cz*32+z}'
                        h=(cy*32+y)*4+4*fill/255
                        result[key]=max(h,result.get(key,0))
            i+=n
    return result

def save(path,obj):
    path.write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
def name_of(inst):
    return inst.findtext("./Properties/string[@name='Name']")
def prop(owner,tag,key,value):
    node=owner.find(f"./{tag}[@name='{key}']")
    if node is None: node=ET.SubElement(owner,tag,{'name':key})
    node.text=value

def attach_edit_terrain(base_xml,output,grid,scene):
    root=ET.parse(base_xml).getroot()
    world=root.find("./Item[@class='Workspace']")
    assert world is not None
    islands=next(x for x in world.findall("Item") if name_of(x)=='Islands')
    ledge=next(x for x in islands.iter("Item") if name_of(x)=='DockLedge')
    assert ledge.findtext("./Properties/CoordinateFrame[@name='CFrame']/X")=='-684'
    assert ledge.findtext("./Properties/CoordinateFrame[@name='CFrame']/Z")=='240'
    for old in world.findall("./Item[@class='Terrain']"): world.remove(old)
    terrain=ET.SubElement(world,'Item',{'class':'Terrain','referent':'TRAILER_CANONICAL_WINDFALL_254'})
    ps=ET.SubElement(terrain,'Properties')
    prop(ps,'string','Name','Terrain')
    prop(ps,'bool','Decoration','true')
    prop(ps,'BinaryString','SmoothGrid',base64.b64encode(grid).decode())
    # Native Landform material overrides paint Grass, Slate, Rock and LeafyGrass white over real terrain textures.
    palette=bytearray.fromhex("000000 000000 96bc57 455574 828282 8a5749 e1cb99 916d4c 788698 9bc3d5 e2e5e8 bca16d 71513e 473f4a 896342 714339 555555 777777 9cc1db d6b758 eae6d7 c6bfa8 95908b")
    for i in (2,3,8,19): palette[3*i:3*i+3]=b'\xff\xff\xff'
    prop(ps,'BinaryString','MaterialColors',base64.b64encode(palette).decode())
    water=ET.SubElement(ps,'Color3',{'name':'WaterColor'})
    for k,v in zip('RGB',('0.15','0.71','0.78')): ET.SubElement(water,k).text=v
    for k,v in {'WaterReflectance':'0.18','WaterTransparency':'0.32','WaterWaveSize':'0.13','WaterWaveSpeed':'6'}.items():
        prop(ps,'float',k,v)
    light=root.find("./Item[@class='Lighting']/Properties")
    if light is not None:
        prop(light,'string','TimeOfDay','08:21:00');prop(light,'float','ExposureCompensation','-0.22')
    storage=root.find("./Item[@class='ServerStorage']")
    assert storage is not None
    assert not [i for i in storage.findall("./Item[@class='Folder']") if name_of(i)=='EclipseAnimatorScenes']
    store=ET.SubElement(storage,'Item',{'class':'Folder','referent':'TRAILER_EOL_SCENES_254'})
    prop(ET.SubElement(store,'Properties'),'string','Name','EclipseAnimatorScenes')
    item=ET.SubElement(store,'Item',{'class':'StringValue','referent':'TRAILER_EOL_CAMERA_254'})
    ip=ET.SubElement(item,'Properties')
    prop(ip,'string','Name',scene['name'])
    prop(ip,'string','Value',json.dumps(scene,separators=(',',':')))
    ET.ElementTree(root).write(output,encoding='utf-8',xml_declaration=False)
    saved=ET.parse(output).getroot()
    t=saved.find("./Item[@class='Workspace']/Item[@class='Terrain']/Properties/BinaryString[@name='SmoothGrid']")
    assert base64.b64decode(t.text)==grid
    assert not list(saved.iterfind(".//Item[@class='Humanoid']")), 'Do not ship a dummy or uncited actor.'

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,default=HERE/'out')
    p.add_argument('--repo',type=Path,default=HOME/'dev/se370/game')
    p.add_argument('--eclipse',type=Path,default=HOME/'dev/Eclipse-Animator-MCP')
    p.add_argument('--lune',type=Path,default=HOME/'.rokit/tool-storage/lune-org/lune/0.11.1/lune')
    p.add_argument('--base',type=Path,default=Path('/private/tmp/gate-live-studio.9WIaMj/The Gate Beneath - live 254c552d1.rbxl'))
    p.add_argument('--source',type=Path,default=HERE.parent/'capture/dockledge-performance'/SHOT_SOURCE)
    p.add_argument('--marks',type=Path,help='Optional actual Studio downward-ray mark readbacks in JSON.')
    a=p.parse_args(); a.out=a.out.resolve(); a.out.mkdir(parents=True,exist_ok=True)
    assert sha(a.base.read_bytes())==BASE_SHA and sha(a.source.read_bytes())==SOURCE_SHA
    field,rows=native_field(a.repo); grid=smooth_grid(rows)
    voxels=verify_grid(grid,rows); assert voxels==field['voxels']==34_078_720
    ground=ground_columns(rows)
    def rough(x,z): return ground[f'{int(x//4)},{int(z//4)}']
    if a.marks: marks=json.loads(a.marks.read_text()); units='provided Studio terrain rays'
    else:
        marks={'approach':[-654,rough(-654,242),242],'stop':[-665,rough(-665,241.7),241.7],
               'step':[-669,rough(-669,241.55),241.55],'ledge':[-684,289.55,240]}
        units='three offline occupancy-derived blocking-height estimates; ledge 289.55 from native Studio log'
    assert set(marks)=={'approach','stop','step','ledge'} and all(len(x)==3 and 260<x[1]<335 for x in marks.values())
    assert abs(marks['ledge'][0]+684)<0.01 and abs(marks['ledge'][2]-240)<.01
    with tempfile.TemporaryDirectory(prefix='windfall-eclipse-') as work:
        work=Path(work)
        for n in ('MannequinIdleR6','MannequinStrideR6'):
            (work/f'{n}.luau').write_bytes(git(a.repo,f'src/shared/Modules/Bakes/{n}.luau'))
        cfg={'out':str(a.out),'work':str(work),'ground':ground,'marks':marks,'eclipse':str(a.eclipse),'cinematic_source':str(a.source)}
        save(work/'config.json',cfg)
        subprocess.run([str(a.lune),'run',str(HERE/'generate.luau'),str(work/'config.json')],cwd=work,check=True)
        base_xml=work/'base.rbxlx'
        subprocess.run([str(a.lune),'run',str(a.repo/'tools/landform/toxml.luau'),str(a.base),str(base_xml)],cwd=work,check=True)
        scene=json.loads((a.out/'camera-only.scene.json').read_text())
        assert scene['length']==24 and scene['cast'] in ({},[]) and 'props' not in scene
        scene['cast']=[]
        save(a.out/'camera-only.scene.json',scene)
        assert [k['t'] for k in scene['camera']['keys'] if k['cut']]==CUTS
        assert scene['camera']['keys'][-1]['t']==24
        place=a.out/'The Route Was Below - Windfall Edit - Camera Only.rbxlx'
        attach_edit_terrain(base_xml,place,grid,scene)
    save(a.out/'verification.json',{'live_commit':COMMIT,'base_sha256':BASE_SHA,'runtime_take_source_sha256':SOURCE_SHA,
        'canonical_field_sha256':field['sha256'],'native_smooth_grid_sha256':sha(grid),'native_chunks':len(rows),
        'native_voxels':voxels,'world_marker':'Workspace.Islands … DockLedge; X=-684, Z=240','edited_game_repo':False,
        'approximation':units,'mark_targets':marks,'eclipse_camera_cut_frames_30fps':[int(x*30) for x in CUTS],
        'scene_seconds':24,'embedded_actor':False,'embedded_tile':False,
        'must_bind_in_edit_mode':['actual R6 actor with clothing/appearance','original slate tile, if a real asset is available']})
    print(place,'\n',len(rows),'verbatim voxel runs verified; no stand-ins.')
if __name__=='__main__': main()
