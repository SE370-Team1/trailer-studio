"""Author, pack and verify the Lintel shield, for the trailer rehearsal only.
Run: Blender -b -t 4 -P author_shield.py ; no external artwork or models.
Units are trailer scale. Front -Y, up +Z, grip and subject near origin."""
import bpy, math, random, os, json, struct
import bmesh
import numpy as np
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
A=bpy.data.collections.new("LINTEL | Shield only"); S.collection.children.link(A)
P=bpy.data.collections.new("PRESENTATION | excluded from GLB"); S.collection.children.link(P)
def mat(name,c,m,r):
    a=bpy.data.materials.new(name); a.diffuse_color=(*c,1); a.use_nodes=True
    p=a.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*c,1)
    p.inputs["Metallic"].default_value=m;p.inputs["Roughness"].default_value=r
    return a
shell=mat("01 | Worn slate-blue steel",(.095,.158,.209),.65,.44)
edge=mat("02 | Smoked rolled steel",(.074,.095,.108),.74,.37)
brass=mat("03 | Aged muted brass",(.32,.213,.106),.75,.36)
brite=mat("04 | Burnished fasteners",(.55,.35,.151),.76,.33)
black=mat("05 | Oxide in recess",(.03,.043,.047),.62,.52)
back=mat("06 | Protective backing",(.062,.075,.083),.53,.58)
leather=mat("07 | Oxblood grip leather",(.111,.044,.026),.08,.66)
thread=mat("08 | Worn saddle cord",(.23,.102,.047),.1,.61)
# Packed, original painted PBR colour field. Noise is deliberately restrained to preserve the broad silhouette.
N=384
rng=np.random.default_rng(148)
yy,xx=np.mgrid[0:N,0:N]; u=xx/(N-1); v=yy/(N-1)
def field(k):
    a=rng.normal(0,1,(k+1,k+1)); U=u*(k-.00001);V=v*(k-.00001);i,j=U.astype(int),V.astype(int)
    fu,fv=U-i,V-j;fu=fu*fu*(3-2*fu);fv=fv*fv*(3-2*fv)
    return (1-fu)*((1-fv)*a[j,i]+fv*a[j+1,i])+fu*((1-fv)*a[j,i+1]+fv*a[j+1,i+1])
wear=.030*field(4)+.015*field(12)+.008*field(47)+.003*rng.normal(size=(N,N))
for _ in range(145):
    a,b=rng.random(2);dx=rng.uniform(.002,.027);dy=dx*rng.uniform(-2.3,-.45)
    t=np.clip(((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy),0,1);d=(u-a-t*dx)**2+(v-b-t*dy)**2
    wear+=rng.uniform(.009,.046)*np.exp(-d/(2*(.00075**2)))
buf=np.ones((N,N,4),np.float32)
for i,val in enumerate([.281,.373,.426]): buf[:,:,i]=np.clip(val+wear*(1-i*.1),.055,.7)
im=bpy.data.images.new("Lintel | original steel patina",width=N,height=N,alpha=False)
im.colorspace_settings.name='sRGB'; im.pixels.foreach_set(buf.ravel());im.update()
im.filepath_raw=str(D/'lintel-steel.png');im.file_format='PNG';im.save();im.pack()
nt=shell.node_tree;n=nt.nodes.new("ShaderNodeTexImage");n.image=im;nt.links.new(n.outputs['Color'],nt.nodes['Principled BSDF'].inputs['Base Color'])
def move(o,col):
    for c in list(o.users_collection):c.objects.unlink(o)
    col.objects.link(o)
def mesh(name,V,F,M,smooth=False,col=A):
    m=bpy.data.meshes.new(name);m.from_pydata(V,[],F);m.update();m.materials.append(M)
    bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(m);bm.free()
    o=bpy.data.objects.new(name,m);col.objects.link(o)
    if smooth:
        for f in m.polygons:f.use_smooth=True
    return o
def sweep(name,path,rads,M,side=8,closed=False):
    V=[];F=[];path=[Vector(p) for p in path];L=len(path)
    if not isinstance(rads,list):rads=[rads]*L
    for i,p in enumerate(path):
        prev=path[(i-1)%L] if closed or i else p
        nex=path[(i+1)%L] if closed or i<L-1 else p
        d=(nex-prev).normalized(); n=Vector((0,1,0)); n-=d*n.dot(d)
        if n.length<.15:
            n=Vector((0,0,1)); n-=d*n.dot(d)
        n.normalize();s=d.cross(n).normalized();rx,ry=rads[i] if isinstance(rads[i],tuple) else (rads[i],rads[i])
        for j in range(side):
            a=2*pi*j/side;V.append(p+s*rx*cos(a)+n*ry*sin(a))
    for i in range(L if closed else L-1):
        for j in range(side): F.append((i*side+j,((i+1)%L)*side+j,((i+1)%L)*side+(j+1)%side,i*side+(j+1)%side))
    if not closed:F.extend([tuple(range(side)),tuple(range((L-1)*side,L*side))])
    return mesh(name,V,F,M,True)
def surface(x,z):
    return -.155-.235*(1-min(1,abs(x)/1.1)**1.42)*max(0,.99-(abs(z+.03)/1.68)**2*.72)
# z, halfwidth. Five outer corners define the shield and recurve into the lower shoe.
st=[(-1.50,.043),(-1.40,.156),(-1.13,.434),(-.82,.651),(-.45,.836),(-.04,.962),(.40,1.032),(.84,1.048),(1.025,1.021),(1.088,.797),(1.184,.555),(1.313,.292),(1.43,.056)]
q=[-1.,-.83,-.59,-.31,0,.31,.59,.83,1.];K=len(q);R=len(st);V=[]
for off in [0,.080]:
    for z,w in st:
        for t in q:
            x=w*t;V.append((x,surface(x,z)+off,z))
F=[];layer=R*K
for h in [0,layer]:
 for i in range(R-1):
    for j in range(K-1):
        k=h+i*K+j;F.append((k,k+1,k+1+K,k+K))
loop=[*range(K)]+[i*K+K-1 for i in range(1,R)]+[(R-1)*K+j for j in reversed(range(K-1))]+[i*K for i in reversed(range(1,R-1))]
for a,b in zip(loop,loop[1:]+loop[:1]):F.append((a,b,b+layer,a+layer))
body=mesh("01 | Deep formed kite",V,F,shell,True);body.data.materials.append(back)
uv=body.data.uv_layers.new(name="Plate XY (front projection)")
for f in body.data.polygons:
 if min(f.vertices)>=layer:f.material_index=1
 for l in f.loop_indices:
    x,y,z=V[body.data.loops[l].vertex_index];uv.data[l].uv=((x+1.1)/2.2,(z+1.53)/3.)
# Keep the formed rim continuous, with muzzle-like tiny edges avoided at the pinched tip.
rim=[(st[0][1],st[0][0])]+[(w,z) for z,w in st[1:]]+[(-w,z) for z,w in reversed(st)]
def rimpath(fac,y=0):return [(x*fac,surface(x*fac,z*fac)+y,z*fac) for x,z in rim]
sweep("02 | Turned brass rim",rimpath(.985,.015),(.049,.052),brass,9,True)
sweep("03 | Blackened inner welt",rimpath(.929,-.005),(.024,.021),black,7,True)
sweep("04 | Inside brass half-bead",rimpath(.912,-.007),(.010,.013),brass,7,True)
# Shaped, tapered front ribs, not a printed heraldic decal.
def ribbon(name,xzs,widths,rise,M):
    V=[];F=[]
    for i,(x,z) in enumerate(xzs):
        a=xzs[max(0,i-1)];b=xzs[min(len(xzs)-1,i+1)]
        dx=b[0]-a[0];dz=b[1]-a[1];d=(dx*dx+dz*dz)**.5;nx,nz=dz/d,-dx/d;w=widths[i]
        for t,h in [(-1,.002),(0,-rise), (1,.002),(0,.013)]:
            X=x+nx*w*t;Z=z+nz*w*t;V.append((X,surface(X,Z)+h,Z))
    for i in range(len(xzs)-1):
        for j in range(4):
            F.append((4*i+j,4*(i+1)+j,4*(i+1)+(j+1)%4,4*i+(j+1)%4))
    F.extend([(0,1,2,3),tuple(range(len(V)-4,len(V)))])
    return mesh(name,V,F,M)
for sig in [-1,1]:
    ribbon("05 | Portal reveal "+str(sig),[(sig*x,z) for x,z in [(.61,-.39),(.61,.135),(.50,.56),(.25,.87),(.015,1.10)]],[.009,.04,.029,.027,.015],.033,edge)
    ribbon("06 | Portal dentil "+str(sig),[(sig*x,z) for x,z in [(.475,.575),(.26,.84),(.023,1.05)]],[.008,.015,.005],.018,brass)
ribbon("07 | Lower keel",[(0,-1.36),(0,-1.10),(0,-.64),(0,-.09)],[.012,.065,.073,.033],.092,edge)
def boss(name,x,y,z,rad,depth,M,ry=1,steps=24):
    prof=[(1,0),(.995,.23),(.86,.53),(.56,.84),(.25,.97),(.040,1.)];V=[];F=[]
    for r,t in prof:
        for j in range(steps):
            a=2*pi*j/steps;V.append((x+rad*r*cos(a),y-depth*t,z+rad*ry*r*sin(a)))
    for k in range(len(prof)-1):
        for j in range(steps):
            a=k*steps+j;b=k*steps+(j+1)%steps;F.append((a,b,b+steps,a+steps))
    F.extend([tuple(range(steps)),tuple(range(len(V)-steps,len(V)))])
    return mesh(name,V,F,M,True)
cz=.04;yc=surface(0,cz)
boss("08 | Boss washer",0,yc+.022,cz,.335,.042,black)
boss("09 | Boss retaining flange",0,yc+.012,cz,.315,.051,brass)
boss("10 | Hammered steel umbo",0,yc-.017,cz,.25,.150,edge)
for i in range(8):
    a=2*pi*i/8;x=.283*cos(a);z=cz+.283*sin(a)
    boss("11 | Flange pin %02d"%i,x,yc-.005,z,.020,.024,brite,steps=12)
for sign in [-1,1]:
    for i,(x,z) in enumerate([(.28,-1.06),(.67,-.55),(.84,.0),(.923,.65),(.77,.98),(.32,1.18)]):
        x*=sign;boss("12 | Rim stud %s:%02d"%(sign,i),x,surface(x,z)+.006,z,.03,.023,brite,steps=12)
# Reverse: the open stand-off handle and replaceable leather straps shadow the bracing ribs.
for z in [-.51,.51]:
    xs=[-.61,-.37,0,.37,.61];ps=[(x,surface(x,z)+.103,z) for x in xs]
    sweep("13 | Rear brace %.1f"%z,ps,(.074,.035),edge,8)
    for sign in [-1,1]:
        x=sign*.54;boss("14 | Peened mounting pin",x,surface(x,z)+.136,z,.043,-.022,brass,steps=12)
gp=[(0,surface(0,-.50)+.125,-.50),(0,-.102,-.47),(0,.015,-.40),(0,.062,-.30),(0,.065,.30),(0,.015,.40),(0,-.102,.47),(0,surface(0,.50)+.125,.50)]
sweep("15 | Stand-off grip irons",gp,(.069,.064),brass,12)
sweep("16 | Leather grip",[(0,.062,-.34),(0,.068,-.295),(0,.069,0),(0,.068,.295),(0,.062,.34)],[(.077,.073),(.085,.082),(.079,.079),(.085,.082),(.077,.073)],leather,14)
Pth=[] 
for i in range(125):
    a=i*2*pi*7/124;Pth.append((.082*cos(a),.068+.079*sin(a),-.296+.592*i/124))
sweep("17 | Spiral hand binding",Pth,.0067,thread,6)
# Back-side small off-centre wrist brace, preformed on the curvature.
for x in [-.44]:
    ps=[(x,surface(x,z)+.122+gap,z) for z,gap in [(-.47,0),(-.43,.016),(-.34,.10),(-.18,.18),(.02,.205),(.25,.125),(.39,.041),(.47,0)]]
    sweep("18 | Weathered leather enarme",ps,(.090,.018),leather,8)
    for v in [-.055,.055]:
        sweep("19 | Enarme embossed edge",[(x+v,y+.013,z) for x,y,z in ps],.0055,thread,6)
for o in A.objects:o['asset_scope']="The Gate Beneath trailer rehearsal, never game-live"
# Origin empty at handle, named import hints.
root=bpy.data.objects.new("LintelShield_grip",None);A.objects.link(root);root.location=(0,.069,0)
for o in list(A.objects):
    if o!=root:o.parent=root;o.location.y-=.069
bpy.context.view_layer.update()
world=bpy.data.worlds.new('Soft cool skylight');S.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.37,.438,.55,1);world.node_tree.nodes['Background'].inputs[1].default_value=.48
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,loc,power,size,color):
    a=bpy.data.lights.new(name,'AREA');a.energy=power;a.shape='DISK';a.size=size;a.color=color
    o=bpy.data.objects.new(name,a);P.objects.link(o);o.location=loc;aim(o,(0,0,0))
lamp("High ivory softbox",(-3.8,-4,5),550,3.8,(1,.899,.762))
lamp("Cool strip",(4,-2.5,2.5),430,3,(.62,.79,1))
lamp("Reverse key",(-2.5,3.6,3.4),440,3.4,(.88,.77,.64))
lamp("Lower bounce",(1,1,-2.6),95,3,(.52,.63,.79))
# Groundless backdrop: visible to camera, neutral reflection lights to metal.
w=world.node_tree;B=w.nodes.new('ShaderNodeBackground');B.inputs[0].default_value=(.027,.036,.046,1);B.inputs[1].default_value=.8
LP=w.nodes.new('ShaderNodeLightPath');mx=w.nodes.new('ShaderNodeMixShader');w.links.new(LP.outputs['Is Camera Ray'],mx.inputs[0]);w.links.new(w.nodes['Background'].outputs[0],mx.inputs[1]);w.links.new(B.outputs[0],mx.inputs[2]);w.links.new(mx.outputs[0],w.nodes['World Output'].inputs[0])
cam=bpy.data.cameras.new('Review camera');C=bpy.data.objects.new('Review camera',cam);P.objects.link(C);S.camera=C;cam.type='ORTHO';cam.ortho_scale=3.55
def view(loc):C.location=loc;aim(C,(0,-.13,-.032))
view((2.05,-6.2,1.15))
S.render.engine='CYCLES';S.cycles.samples=18;S.cycles.use_denoising=True;S.cycles.device='CPU'
S.render.resolution_x=720;S.render.resolution_y=800;S.render.resolution_percentage=100
S.view_settings.view_transform='AgX';S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB'
bpy.ops.object.select_all(action='DESELECT')
for o in A.objects:o.select_set(True)
bpy.context.view_layer.objects.active=body
S.render.filepath=str(D/'lintel-front.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(D/'lintel-shield.blend'))
bpy.ops.export_scene.gltf(filepath=str(D/'lintel-shield.glb'),use_selection=True,export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
bpy.ops.render.render(write_still=True)
view((-3.0,6.1,1.25));S.render.filepath=str(D/'lintel-grip.png');bpy.ops.render.render(write_still=True)
# GLB embedded texture + counts, and re-import into a clean scene for geometry and dimensions check.
blob=(D/'lintel-shield.glb').read_bytes()
assert blob[:4]==b'glTF' and struct.unpack_from('<I',blob,4)[0]==2 and len(blob)==struct.unpack_from('<I',blob,8)[0]
size=struct.unpack_from('<I',blob,12)[0];g=json.loads(blob[20:20+size]);assert not g.get('cameras') and not g.get('lights')
tris=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
images=g.get('images',[]);assert len(images)==1 and 'bufferView' in images[0]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(D/'lintel-shield.glb'))
objs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert objs
coords=[o.matrix_world @ Vector(v) for o in objs for v in o.bound_box]
bounds=[round(max(c[i] for c in coords)-min(c[i] for c in coords),4) for i in range(3)]
assert 1.9<bounds[0]<2.4 and .40<bounds[1]<.88 and 2.8<bounds[2]<3.2 and tris<25000
val={'name':'Lintel shield','use':'Cinematic trailer option, not a live item replacement.','triangle_count':tris,'mesh_parts_reimported':len(objs),'material_count':len(g['materials']),'packed_texture_count':len(images),'dimensions_on_Blender_reimport_XYZ':bounds,'front':'Blender -Y','review_stills':['lintel-front.png','lintel-grip.png'],'Roblox_Studio_playtest':False}
(D/'validation.json').write_text(json.dumps(val,indent=2)+'\n');print('VERIFIED',val)
