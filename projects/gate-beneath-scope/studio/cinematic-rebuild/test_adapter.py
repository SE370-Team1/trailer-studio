from pathlib import Path
import base64
import importlib.util
import json
import math
import subprocess
import unittest
import xml.etree.ElementTree as ET

HERE=Path(__file__).resolve().parent
OUT=HERE/'out'
REPO=Path.home()/'dev/se370/game'
ECLIPSE=Path.home()/'dev/Eclipse-Animator-MCP'
LUNE=Path.home()/'.rokit/tool-storage/lune-org/lune/0.11.1/lune'

def read(name): return json.loads((OUT/name).read_text())
def import_py(name):
    spec=importlib.util.spec_from_file_location(name,HERE/(name+'.py'))
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module
b=import_py('build')
bind=import_py('bind-scene')

class Adapter(unittest.TestCase):
    def test_native_grid(self):
        field,rows=b.native_field(REPO)
        xml=ET.parse(OUT/'The Route Was Below - Windfall Edit - Camera Only.rbxlx')
        raw=base64.b64decode(xml.findtext("./Item[@class='Workspace']/Item[@class='Terrain']/Properties/BinaryString[@name='SmoothGrid']"))
        self.assertEqual(b.verify_grid(raw,rows),field['voxels'])
        self.assertEqual(len(rows),1040)
        self.assertEqual(b.sha(raw),read('verification.json')['native_smooth_grid_sha256'])
        self.assertEqual(raw,b.smooth_grid(rows))
        self.assertFalse(list(xml.iterfind(".//Item[@class='Humanoid']")))
        self.assertFalse(any('CaptureProp' in (x.text or '') for x in xml.iter('string') if x.get('name')=='Name'))
    def test_cuts_paths_and_focal_depth(self):
        camera=read('camera-only.scene.json');self.assertEqual(camera['length'],24)
        self.assertEqual(camera['cast'],[])
        keys=camera['camera']['keys']
        self.assertEqual([k['t'] for k in keys if k['cut']],b.CUTS)
        self.assertEqual(keys[-1]['t'],24)
        self.assertTrue(all(keys[i]['t']<=keys[i+1]['t'] for i in range(len(keys)-1)))
        cuts=[k for k in keys if k['cut']]
        self.assertEqual([k['fov'] for k in cuts],[51,35,34,43,39])
        self.assertGreaterEqual(min(math.dist(x['eye'],x['look']) for x in keys),15.99)
        self.assertLessEqual(max(math.dist(x['eye'],x['look']) for x in keys),16.01)
        track=read('animation-tracks.json')
        self.assertEqual(track['root_path'][0]['t'],0);self.assertEqual(track['root_path'][-1]['t'],24)
        self.assertTrue(all(math.isfinite(v) for x in track['root_path']+track['prop_path'] for v in x['pos']))
        self.assertGreater(track['root_path'][0]['pos'][0],track['root_path'][-1]['pos'][0])
    def test_bind_explicit(self):
        # Names are test values only; never injected into the delivered place.
        with self.assertRaises(ValueError): bind.build('Default','',source=OUT)
        result=bind.build('Workspace.ExistingRig','exact-studio-id',source=OUT)
        self.assertFalse(result['overwrite']);self.assertFalse(result['preview'])
        self.assertEqual(result['scene']['cast'][0]['rig'],'Workspace.ExistingRig')
        self.assertNotIn('props',result['scene'])
        result=bind.build('rig:explicit','exact-studio-id','Workspace.ExistingSlate',OUT)
        self.assertEqual(result['scene']['props'][0]['part'],'Workspace.ExistingSlate')
    def test_eclipse_and_clip(self):
        subprocess.run([str(LUNE),'run',str(HERE/'verify.luau'),str(OUT),str(ECLIPSE)],cwd=HERE,check=True)

if __name__=='__main__': unittest.main(verbosity=2)
