"""Verify accessor bounds, normals, topology and byte ranges in the two local GLB exports."""
from pathlib import Path
from struct import unpack_from
import math,hashlib,json
D=Path(__file__).resolve().parent
out={}
for path in sorted(D.glob('Gateward_*.glb')):
 d=path.read_bytes()
 assert unpack_from('<4sII',d)==(b'glTF',2,len(d))
 l,t=unpack_from('<I4s',d,12);assert t==b'JSON'
 g=json.loads(d[20:20+l]); b,t=unpack_from('<I4s',d,20+l);assert t==b'BIN\x00';data=d[28+l:];assert len(data)==b
 def fetch(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
  f,size={5123:('H',2),5125:('I',4),5126:('f',4),5121:('B',1)}[a['componentType']]
  count={'VEC3':3,'SCALAR':1}[a['type']]
  step=v.get('byteStride',size*count);offset=v.get('byteOffset',0)+a.get('byteOffset',0)
  end=offset+step*(a['count']-1)+size*count
  assert end<=v.get('byteOffset',0)+v['byteLength']<=len(data)
  return [unpack_from('<'+f*count,data,offset+j*step) for j in range(a['count'])]
 tris=0;mn=[float('inf')]*3;mx=[-x for x in mn]
 for m in g['meshes']:
  for p in m['primitives']:
   assert p.get('mode',4)==4
   pos=fetch(p['attributes']['POSITION']);norm=fetch(p['attributes']['NORMAL'])
   assert len(norm)==len(pos) and all(abs(sum(v*v for v in n)-1)<.002 for n in norm)
   ix=fetch(p['indices']);assert len(ix)%3==0 and max(ix)[0]<len(pos)
   assert all(math.isfinite(q) for v in pos for q in v)
   tris+=len(ix)//3
   for a in range(3):mn[a]=min(mn[a],min(v[a] for v in pos));mx[a]=max(mx[a],max(v[a] for v in pos))
 assert not g.get('images') and not g.get('animations') and tris<12000
 out[path.name]={'sha256':hashlib.sha256(d).hexdigest(),'triangles':tris,'meshes':len(g['meshes']),'materials':[m['name'] for m in g['materials']],'gltf_xyz_dimensions':[round(mx[i]-mn[i],3) for i in range(3)]}
assert len(out)==2
(D/'QA.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
print(json.dumps(out,indent=2,ensure_ascii=False))
