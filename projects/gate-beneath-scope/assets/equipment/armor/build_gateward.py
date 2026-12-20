"""Original trailer wardrobe, Gateward. Rebuild with Blender 5.x -b -P build_gateward.py."""
import bpy, os, math, sys, json
from pathlib import Path
from mathutils import Vector
from math import cos,sin,pi
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def coll(n):
 c=bpy.data.collections.new(n);scene.collection.children.link(c);return c
CC=coll('01 • Gateward | cuirass'); HH=coll('02 • Gateward | sallet'); SS=coll('03 • Portrait lighting | not exported')
active=CC
def mat(n,c,metal,rough):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
steel=mat('01 Basalt | blue gunmetal',(.132,.212,.245),.75,.35)
edge=mat('02 Scraped | brushed pewter',(.35,.41,.42),.78,.31)
brass=mat('03 Old brass | gatekeeper mark',(.48,.287,.105),.72,.42)
iron=mat('04 Tempered | dark underplate',(.058,.091,.104),.63,.40)
hide=mat('05 Oxhide | dark cordovan',(.136,.053,.033),.07,.64)
rivet=mat('06 Brass | polished edges',(.48,.322,.13),.77,.30)
black=mat('07 Felt | shadow',(.021,.026,.029),.01,.90)
def mesh(n,v,f,m,bev=0):
 me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(n,me);active.objects.link(o);me.materials.append(m)
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
 if bev:
  mod=o.modifiers.new('Edge catch • editable','BEVEL');mod.width=bev;mod.segments=1 if bev<=.008 else 2;mod.affect='EDGES';mod.harden_normals=True
  no=o.modifiers.new('Face-weighted normals','WEIGHTED_NORMAL');no.keep_sharp=True
 return o
def rect(w,d,cut=.22):
 return [(w-cut,-d),(w,-d+cut*.65),(w,d-cut*.65),(w-cut,d),(-w+cut,d),(-w,d-cut*.65),(-w,-d+cut*.65),(-w+cut,-d)]
def hollow(n,rows,m,th=.05,bev=.012):
 # input list rings CCW. solid band, empty interior. Shrink around own center.
 L=len(rows);N=len(rows[0]);outer=sum(rows,[]);inner=[(x*(1-th),y*(1-th),z) for x,y,z in outer];f=[]
 for j in range(L-1):
  for i in range(N):
   a=j*N+i;b=j*N+(i+1)%N;c=b+N;d=a+N;f += [(a,b,c,d),(a+L*N,d+L*N,c+L*N,b+L*N)]
 for j in (0,L-1):
  for i in range(N):
   a=j*N+i;b=j*N+(i+1)%N;f.append((a,a+L*N,b+L*N,b))
 return mesh(n,outer+inner,f,m,bev)
def boxring(n,levels,m):
 return hollow(n,[[(x,y,z) for x,y in rect(w,d,cut)] for z,w,d,cut in levels],m)
def sheet(n,rows,m,sign=1,th=.06,bev=.014):
 L=len(rows);N=len(rows[0]);v=sum(rows,[]);k=len(v);f=[]
 for j in range(L-1):
  for i in range(N-1):
   a=j*N+i;f.append((a,a+1,a+1+N,a+N));f.append((a+k,a+k+N,a+k+1+N,a+k+1))
 idx=list(range(N))+[j*N+N-1 for j in range(1,L)]+[(L-1)*N+i for i in reversed(range(N-1))]+[j*N for j in reversed(range(1,L-1))]
 for i,a in enumerate(idx):
  b=idx[(i+1)%len(idx)];f.append((a,b,b+k,a+k))
 return mesh(n,v+[(x,y+th*sign,z) for x,y,z in v],f,m,bev)
# Bend a panel across five planes; shoulder relief and central ridge cast legible shadows.
ts=[-1,-.73,-.34,0,.34,.73,1]
def prismrow(w,z,dep,drop=0,sw=0,back=False):
 return [(w*t,(1 if back else -1)*(dep-.175*abs(t)**1.12),z-drop*(1-abs(t)) + sw*abs(t)**3) for t in ts]
def bandfrom(n,row,m,height=.035,dy=-.013):
 return sheet(n,[[(x,y+dy,z) for x,y,z in row],[(x,y+dy,z+height) for x,y,z in row]],m,1 if dy<0 else -1,.025,.006)
boxring('Arming doublet | binding', [(-.92,1.007,.515,.035),(-.24,1.017,.521,.038),(.68,1.011,.522,.035),(.87,.97,.508,.034)],hide)
for z,w in [(-.90,1.017),(-.79,1.028)]:
 boxring('Flank binding',[(z,w,.54,.055),(z+.038,w,.54,.055)],iron)
body=[prismrow(.82,-.01,.748,.22),prismrow(.94,.16,.825,.12),prismrow(1.006,.46,.842,.065),prismrow(.99,.63,.795,-.01),prismrow(.76,.86,.745,.14,.06)]
sheet('Front • vaulted breast & medial keel',body,steel)
bandfrom('Pectoral lower return',body[0],edge)
bandfrom('Collar rolled lip',body[-1],brass,.029)
for j in range(3):
 z=-.76+j*.205;w=.982-.011*j;mid=.761+j*.013
 row=prismrow(w,z,mid,.133)
 sheet('Fauld • suspended lame %02d'%(j+1),[row,prismrow(w*.989,z+.135,mid-.011,.100),prismrow(w*.955,z+.256,mid-.067,.09)],iron if j==0 else steel)
 bandfrom('Rolled lame edge %02d'%j,row,edge if j!=1 else brass,.022)
back=[prismrow(.91,-.65,.657,.06,back=True),prismrow(1.02,.20,.726,.026,back=True),prismrow(.96,.66,.72,.04,back=True),prismrow(.78,.87,.66,.08,back=True)]
sheet('Backplate • four articulating planes',back,steel,-1);bandfrom('Backplate return',back[0],edge,.03,.011)
def plaque(n,outline,m,th=.029,bev=.012):
 # planar or slightly convex extruded face polygon, front toward -Y
 k=len(outline);return mesh(n,outline+[(x,y+th,z) for x,y,z in outline],[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)],m,bev)
def strap_rail(n,points,w,m):
 # shoulder y-z path ribbon with thickness to inside
 rows=[[(x-w/2,y,z),(x+w/2,y,z)] for x,y,z in points];v=sum(rows,[]);k=len(v)
 v+= [(x*.997,y*.944,z-.028) for x,y,z in v]
 f=[]
 for i in range(len(rows)-1):
  a=2*i;f.extend([(a,a+1,a+3,a+2),(a+k,a+2+k,a+3+k,a+1+k),(a,a+2,a+k+2,a+k),(a+1,a+1+k,a+3+k,a+3)])
 f += [(0,k,k+1,1),(k-2,k-1,2*k-1,2*k-2)]
 return mesh(n,v,f,m,.011)
for side in [-1,1]:
 s=side
 st=[(s*.702,-.694,.715),(s*.76,-.615,.89),(s*.772,-.48,1.035),(s*.775,-.27,1.069),(s*.78,.32,1.071),(s*.77,.51,1.024),(s*.751,.599,.83),(s*.703,.643,.71)]
 strap_rail('Leather shoulder bridge',st,.24,hide)
 strap_rail('Lapped shoulder stave',st[1:-1],.19,iron)
 for x,y,z in [st[0],st[-1]]:
  pass
# Front studs, cross-drill nothing, all decorative
def stud(n,x,y,z,rad,m,zscale=1):
 # radial two stage domed molded cap; fixed front
 k=8;v=[]
 for yy,rr in [(y+.014,rad*.93),(y-.004,rad),(y-.027,rad*.67)]:
  for i in range(k):v.append((x+rr*cos(2*pi*i/k),yy,z+zscale*rr*sin(2*pi*i/k)))
 f=[tuple(range(k)),tuple(range(2*k,3*k))]+[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for j in range(2) for i in range(k)]
 return mesh(n,v,f,m,.003)
for s in [-1,1]:
 for x,y,z,r in [(.875,-.68,.38,.039),(.68,-.722,.68,.044),(.845,-.634,-.58,.032),(.85,-.657,-.367,.032),(.85,-.667,-.16,.032)]:
  stud('Hand-set buckle pin',x*s,y,z,r,rivet)
# Gate motif intentionally asymmetric: broken arch with suspended keystone on right chest.
def xycard(n,pts,yfn,m,dep=.012):
 return plaque(n,[(x,yfn(x,z),z) for x,z in pts],m,dep,.004)
fy=lambda x,z: -.835+.180*abs(x) - .020
X,Z=.421,.415
def mark(n,pts):return xycard(n,[(X+x,Z+z) for x,z in pts],fy,brass)
mark('Mark | ruined arch left',[(-.103,-.101),(-.071,-.091),(-.071,.022),(-.008,.087),(-.008,.130),(-.103,.047)])
mark('Mark | ruined arch right',[(.103,-.050),(.072,-.060),(.072,.025),(.022,.081),(.022,.123),(.103,.047)])
mark('Mark | key',[(0,.039),(.021,.012),(.015,-.044),(-.001,-.067),(-.013,-.037),(-.015,.01)])
# Two adjustable oxhide closures, with side planes wrapping the R6 flank.
def sideplate(n,s,outline,m,th=.033,detail=.007):
 # each tuple is depth/height/outer-X. outward face, outer-X may vary.
 v=[(s*x,y,z) for y,z,x in outline];k=len(v)
 return mesh(n,v+[(x-s*th,y,z) for x,y,z in v],[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)],m,detail)
for side in [-1,1]:
 sideplate('Flank | inset guard',side,[(-.405,-.49,1.028),(-.37,.43,1.029),(-.26,.60,1.024),(.22,.44,1.032),(.377,.12,1.033),(.346,-.47,1.029),(.04,-.651,1.025)],iron,.036,.017)
 for j,z in enumerate([-.38,.24]):
  # a wide strap across the underplate; one restrained buckle near the back.
  sideplate('Harness | flank strap',side,[(-.50,z-.04,1.035),(-.42,z+.093,1.047),(.44,z+.122,1.044),(.46,z-.012,1.045)],hide,.046)
  def rectside(n,y0,y1,z0,z1,m,x=1.065):
   sideplate(n,side,[(y0,z0,x),(y1,z0,x),(y1,z1,x),(y0,z1,x)],m,.024,.005)
  y=.12
  rectside('Flank buckle | top',y,y+.15,z+.106,z+.126,brass)
  rectside('Flank buckle | return',y,y+.15,z-.026,z-.005,brass)
  rectside('Flank buckle | bow',y-.007,y+.016,z-.014,z+.116,brass)
  rectside('Flank buckle | bow',y+.138,y+.157,z-.014,z+.116,brass)
  rectside('Flank buckle | pin',y-.015,y+.092,z+.033,z+.052,rivet,1.08)
active=HH
# Front of the helmet is -Y. A short ridge runs fore-to-aft above the brow.
n=24
def hr(w,d,z,tail=0,fac=.66):
 # soft square superellipse clears blocky cheek sides. Visor below retains continuous clear space.
 pts=[]
 for i in range(n):
  a=i*2*pi/n;t,u=sin(a),-cos(a)
  pts.append((w*math.copysign(abs(t)**fac,t), d*math.copysign(abs(u)**fac,u),z+tail*max(0,u)))
 return pts
dome=[hr(.994,.565,.055,-.18,.64),hr(1.039,.608,.18,-.09),hr(1.027,.591,.366,-.02),hr(.933,.554,.495),hr(.711,.473,.613),hr(.418,.375,.704),hr(.125,.234,.761),hr(.039,.135,.781)]
hollow('Sallet | planished crown',dome,steel,.041,.014)
mesh('Crown seal',dome[-1],[tuple(range(n))],steel,.0)
hollow('Blackened brim socket',[hr(1.018,.603,.076,-.17),hr(1.039,.623,.16,-.12)],iron,.025,.01)
hollow('Crown circlet • antique brass',[hr(1.038,.625,.155,-.117),hr(1.04,.628,.18,-.111)],brass,.027,.004)
def cheek(s):
 p=[(.996,-.38,.16),(.877,-.53,.072),(.724,-.576,-.09),(.612,-.579,-.341),(.691,-.475,-.542),(.945,-.271,-.473),(1.022,-.038,-.227),(1.029,-.065,.096)]
 q=[(s*x,y+.025,z) for x,y,z in p];k=len(q);v=q+[(x*.955,y+.038,z+.002) for x,y,z in q]+[(s*.951,-.494,-.165)]
 f=[(i,(i+1)%k,2*k) for i in range(k)]+[tuple(range(k,2*k))]+[(i,i+k,k+(i+1)%k,(i+1)%k) for i in range(k)]
 mesh('Sallet | floating cheek '+str(s),v,f,steel,.011)
for s in [-1,1]:cheek(s)
# Braced projecting visor with a swept brow and genuine negative-space eyes beneath.
rows=[prismrow(.938,.046,.756,.014,.036),prismrow(.987,.126,.795,.053,.04),prismrow(.936,.206,.72,.039,.015)]
sheet('Brow • forward swept peak',rows,steel,th=.081,bev=.014);bandfrom('Peak • honed leading edge',rows[0],edge,.022)
# ridged nasal shape, wide at root, narrow at bridge, then rounded diamond tip 
nose=[]
for z,w,dep in [(-.337,.025,.702),(-.277,.113,.738),(-.163,.097,.759),(-.003,.082,.768),(.093,.126,.792)]:
 nose.append([(-w,-dep+.046,z),(0,-dep-.046,z-.006),(w,-dep+.046,z)])
sheet('Visor • medial bar',nose,steel,th=.073,bev=.011)
def yzstrip(n,prof,m):
 p=[];f=[]
 for y,z,w in prof:p += [(-w,y,z),(0,y,z+.026),(w,y,z)]
 k=len(p);p+= [(x,y,z-.046) for x,y,z in p]
 for j in range(len(prof)-1):
  a=j*3
  for i in [a,a+1]:f.extend([(i,i+1,i+4,i+3),(i+k,i+3+k,i+4+k,i+1+k)])
  for i in [a,a+2]:f.append((i,i+3,i+3+k,i+k))
 f.extend([(0,1,2,2+k,1+k,k),(k-3,k-2,k-1,2*k-1,2*k-2,2*k-3)])
 return mesh(n,p,f,m,.008)
ridge=[(-.624,.162,.085),(-.622,.209,.071),(-.605,.370,.067),(-.564,.501,.064),(-.483,.622,.061),(-.383,.710,.058),(-.242,.771,.055),(-.139,.790,.053),(.0,.793,.051),(.139,.790,.053),(.242,.772,.055),(.384,.711,.058),(.483,.623,.060),(.564,.503,.063),(.603,.36,.067),(.622,.18,.069)]
yzstrip('Crown • brow-to-nape spine',ridge,iron)
yzstrip('Crown • crest wire',[(y,z+.024,.014) for y,z,w in ridge[1:-1]],brass)
# Nape retains its open front and falls away to a shallow tail.
for j in range(3):
 z=.033-.112*j;ar=[pi*.33+(pi*1.34)*k/18 for k in range(19)]
 def nr(w,d,h):return [(w*sin(a),-d*cos(a),h-.135*max(0,-cos(a))) for a in ar]
 a=nr(1.033-.023*j,.65+j*.064,z);b=nr(1.045-.017*j,.686+j*.066,z-.122)
 sheet('Nape • swept tail lame %d'%(j+1),[a,b],iron if j==2 else steel,-1,.054,.014)
for s in [-1,1]:
 stud('Brow • pivot pin',s*.873,-.619,.124,.040,rivet)
 stud('Cheek • pivot pin',s*.863,-.514,-.072,.027,rivet)
# Each GLB has a local anatomical pivot; named individual pieces remain available.
def export_set(c,n):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.context.view_layer.objects.active=list(c.objects)[0]
 bpy.ops.export_scene.gltf(filepath=str(base/n),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False,export_extras=False)
export_set(CC,'Gateward_Cuirass.glb');export_set(HH,'Gateward_Sallet.glb')
# Joined by display placement ONLY in the lookdev file. Empty opening shows the actor's eyes in Studio.
for o in HH.objects:o.location.z+=1.54
active=SS
def relink(o,c):
 for src in list(o.users_collection):src.objects.unlink(o)
 c.objects.link(o)
def light(n,loc,col,p,size):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=n;o.data.shape='DISK';o.data.size=size;o.data.energy=p;o.data.color=col;o.rotation_euler=(Vector((0,0,.55))-o.location).to_track_quat('-Z','Y').to_euler();relink(o,SS)
light('01 • broad north window',(-3.3,-4.4,4.7),(1,.87,.71),480,4.1)
light('02 • cool fill',(3.6,-2.3,2.8),(.61,.79,1),370,3)
light('03 • brass rim',(1.0,2.4,3.9),(1,.68,.38),700,2.4)
light('04 • vertical softbox',(-2.8,0,.3),(.63,.82,1),135,1.8)
light('05 • warm bounce',(0,-4,-1.1),(1,.66,.42),65,3.2)
floor=mat('Stage | smoked paper',(.045,.052,.057),.05,.86)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.978));o=bpy.context.object;o.name='Cyclorama | preview only';o.data.materials.append(floor);relink(o,SS)
target=Vector((0,0,.63))
bpy.ops.object.camera_add(location=(3.13,-7.6,2.73));cam=bpy.context.object;cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.83;scene.camera=cam;relink(cam,SS)
cam.name='Hero three-quarter'
world=bpy.data.worlds.new('Softbox ambient');scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.29,.32,.36,1);world.node_tree.nodes['Background'].inputs[1].default_value=.38
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=850;scene.render.resolution_y=910;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(base/'Gateward_portrait.png')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Gateward_atelier.blend'))
bpy.ops.render.render(write_still=True)
