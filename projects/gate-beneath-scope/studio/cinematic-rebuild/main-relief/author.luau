-- MainRelief: one offline Eclipse scene, two visits, no game-state Changes.
local fs,p,r,s,L = require("@lune/fs"),require("@lune/process"),require("@lune/roblox"),require("@lune/serde"),require("@lune/luau")
local D = s.decode("json",fs.readFile(p.args[1]))
local I, E, v3, cf, C = r.Instance,r.Enum,r.Vector3,r.CFrame,r.Color3
local marks, world = D.marks, r.deserializePlace(fs.readFile(D.bridge))
local template=world:GetService("Workspace").WindfallR6Reconstruction
local actor=I.new("Model")
actor.Name="MainReliefR6Reconstruction"
for key,val in template:GetAttributes() do actor:SetAttribute(key,val) end
local actorParts={}
for _,old in template:GetChildren() do
 if old:IsA("BasePart") then
  local b=I.new("Part")
  b.Name,b.Size,b.Color,b.Material,b.CFrame=old.Name,old.Size,old.Color,old.Material,old.CFrame
  b.Anchored,b.Transparency,b.CastShadow=old.Anchored,old.Transparency,old.CastShadow
  b.CanCollide,b.CanTouch,b.CanQuery,b.Massless=false,false,false,true
  b.Parent=actor; actorParts[b.Name]=b
  for _,c in old:GetChildren() do
   if c:IsA("SpecialMesh") then
    local m=I.new("SpecialMesh");m.MeshType=c.MeshType
    if c.MeshType==E.MeshType.FileMesh then m.MeshContent=c.MeshContent else m.Scale=c.Scale end
    m.Parent=b
   elseif c:IsA("Decal") then
    local d=I.new("Decal");d.Name,d.Face,d.Texture,d.Parent=c.Name,c.Face,"rbxasset://textures/face.png",b
   end
  end
 end
end
actor.PrimaryPart=actorParts.HumanoidRootPart
for _, old in template:GetDescendants() do
 if old:IsA("Motor6D") then
  local m=I.new("Motor6D")
  m.Name,m.C0,m.C1,m.Part0,m.Part1=old.Name,old.C0,old.C1,actorParts[old.Part0.Name],actorParts[old.Part1.Name]
  m.Parent=actorParts[old.Parent.Name]
 end
end
local controller=I.new("AnimationController");controller.Name,controller.Parent="ReelActorController",actor
local animator=I.new("Animator");animator.Parent=controller
local saves=I.new("Folder");saves.Name,saves.Parent="AnimSaves",actor
local castPath,clothPath,rubbingPath = {},{},{}
local scene={
 name="Landing Stitch and The Count - MainRelief",
 length=34, cast={{rig="Workspace."..actor.Name,clip="MainRelief_LandingStitch_TheCount_34s",start=0,path=castPath}},
 props={{part="Workspace.FabricBoltMotionProxy",path=clothPath},{part="Workspace.FoldedRubbingMotionProxy",path=rubbingPath}},
 camera={keys={}},
 events={
  {t=0,type="Grade",fade=0,tint={255,247,232},saturation=-.11,contrast=.04,brightness=.005},
  {t=16,type="Grade",fade=0,tint={238,245,254},saturation=-.15,contrast=.06,brightness=-.025}
 },
}
local eclipse=L.load(fs.readFile(D.eclipse.."/plugin/Scene.luau"))()
local function V(a) return v3.new(table.unpack(a)) end
local function vec(v) return {v.X,v.Y,v.Z} end
local function turn(n) return math.rad(n) end
local function ramp(t,a,b)
 local x=math.clamp((t-a)/(b-a),0,1)
 return x*x*(3-2*x)
end
local function envelope(t,a,b,c,d) return ramp(t,a,b)*(1-ramp(t,c,d)) end
local function pulse(t,a,p,b) return envelope(t,a,p,p,b) end
local function sampleGround(x,z)
 local key=string.format("%d,%d",math.floor(x/4),math.floor(z/4))
 return assert(D.ground[key],key)
end
local function decodeBake(name)
 local source=L.load(fs.readFile(D.work.."/"..name..".luau"))()
 local out={}
 for part,row in source.Frames do
  local list, str={},string.split(row,",")
  local n={}; for i,v in str do n[i]=assert(tonumber(v)) end
  for i=1,#n,7 do table.insert(list,cf.new(table.unpack(n,i,i+6))) end
  out[part]=list
 end
 return {fps=source.Fps,parts=out}
end
local idle,walk=decodeBake("MannequinIdleR6"),decodeBake("MannequinStrideR6")
local function sample(bake,name,t)
 local k=bake.parts[name]; if not k then return cf.identity end
 local i=math.floor(t*bake.fps); return k[i%#k+1]:Lerp(k[(i+1)%#k+1],t*bake.fps-i)
end
local parts={"Torso","Head","Right Arm","Left Arm","Right Leg","Left Leg"}
local motors={}
for _,d in actor:GetDescendants() do if d:IsA("Motor6D") then motors[d.Part1.Name]=d end end
local seq = I.new("KeyframeSequence")
seq.Name, seq.Priority, seq.Loop, seq.Parent=scene.cast[1].clip,E.AnimationPriority.Action,false,actor.AnimSaves
local endSlate=34
local tags={
 [0]="ReturnWithCloth", [69]="ShortPlant", [119]="ClothSags", [155]="LeftPalmCatches",
 [211]="RotateIntoSideLight", [249]="TraceTheStitch", [337]="CheckRuinDirection",
 [401]="TuckTheBolt", [448]="LeaveWithIntent", [480]="ReturnWithRubbing",
 [646]="CountOne", [696]="CountTwo", [743]="UncertainBeforeThree",
 [786]="CountThree", [841]="HoldInsteadOfStriking", [923]="SettleIntoGuard", [1020]="CutToRealBruteWindUp",
}
local function put(parent,name,frame,w)
 local pose=I.new("Pose");pose.Name,pose.CFrame,pose.Weight,pose.Parent=name,frame,w or 1,parent
 return pose
end
local function joint(ref,basis,delta) return basis*ref.C0*delta*ref.C1:Inverse() end
local function aim(ref,basis,goal)
 local socket=basis*ref.C0
 local y=-(goal-socket.Position).Unit
 local x=y:Cross(basis.ZVector).Unit
 local z=x:Cross(y)
 local limb=cf.fromMatrix(v3.zero,x,y,z)
 return socket.Rotation:Inverse()*limb*ref.C1.Rotation
end
local function mark(t,pos,orient,cut)
 if orient then
  local p,y,r=orient:ToOrientation()
  return {t=t,pos=vec(pos),pitch=math.deg(p),yaw=math.deg(y),roll=math.deg(r),cut=cut or nil}
 end
 return {t=t,pos=vec(pos),cut=cut or nil}
end
local function root(t)
 -- Exit goes SE toward authored RuinCourt, not to Portal UI. Second visit
 -- cuts cleanly back to the shared ground after the authored prop swap.
 local first=t<16
 local open=1-ramp(t,0,2.30)
 local exit=ramp(t,14.74,16.05)
 local approach=if first then open else 0
 local base=v3.new(marks.marker[1]-.7,0,marks.marker[3]+.45)
 local point=if first then base+v3.new(-2.36*approach+1.09*exit,0,.80*approach+.62*exit) else base+v3.new(-.36,0,.15)
 local y=sampleGround(point.X,point.Z)+3.05
 local count=if first then 0 else pulse(t,24.5,26.2,28.4)
 local yaw=if first then -42-15*envelope(t,10.9,11.8,13.6,14.4)-38*exit else -36+5*count-16*ramp(t,28.8,31.2)
 return cf.new(point.X,y,point.Z)*cf.Angles(0,turn(yaw),0),yaw
end
local hidden=cf.new(marks.marker[1]-2.5, marks.authoredGround[2]-35, marks.marker[3]+.5)
local evidence={}
for n=0,1020 do
 local t=n/30
 local worldRoot,yaw=root(t)
 local first=n<480
 local stop=if first then pulse(t,1.82,2.33,2.92) else 0
 local cloth=if first then .93-.38*ramp(t,13.3,14.6) else 0
 local sag=if first then pulse(t,3.1,3.96,5.25) else 0
 local catch=if first then envelope(t,4.24,5.17,9.55,10.32) else 0
 local turnCloth=if first then envelope(t,5.17,7.02,12.05,13.55) else 0
 local readStitch=if first then envelope(t,6.65,7.95,10.18,10.85) else 0
 local seeRuin=if first then envelope(t,10.82,11.62,14.7,15.8) else 0
 local one=pulse(t,21.12,21.53,22.22)
 local two=pulse(t,22.76,23.20,24.03)
 local unsure=envelope(t,24.08,24.73,25.43,26.05)
 local three=envelope(t,25.55,26.20,28.30,28.95)
 local guard=ramp(t,28.28,30.76)
 local count=one+two+three
 local gait=if first then .82*(1-ramp(t,1.68,2.3))+.58*ramp(t,14.92,15.94) else 0
 local frame={}
 for _,name in parts do frame[name]=sample(idle,name,t):Lerp(sample(walk,name,t*(if first then 1.13 else 1)),gait) end
 frame.Torso*=cf.Angles(turn(stop*5+2*readStitch-1.5*three),turn(-9*seeRuin+3*two-4*three),turn(4*sag-2*catch+2*count))
 frame.Head*=cf.Angles(turn(-13*readStitch-9*(if first then 0 else 1-guard)+4*seeRuin-4*unsure+2*three),turn(-18*seeRuin+3*readStitch+3*one-4*two),turn(5*readStitch+3*unsure-3*three))
 frame["Right Leg"]*=cf.Angles(turn(6*guard),turn(5*guard),turn(3*guard))
 frame["Left Leg"]*=cf.Angles(turn(-5*guard),turn(-5*guard),turn(-3*guard))
 local torso=joint(motors.Torso,worldRoot,frame.Torso)
 local focus=(if first then cloth else 1-.7*guard)
 local rightAim=torso*v3.new(0.55+.33*guard, -.45-.42*sag+.08*catch+.26*count-.2*unsure,-1.53+.62*guard)
 local leftAim=torso*v3.new(-.22-.57*guard,-.46-.19*sag+.27*count-.23*unsure,-1.28+.43*guard+.32*(1-catch)*(if first then 1 else 0))
 frame["Right Arm"]=frame["Right Arm"]:Lerp(aim(motors["Right Arm"],torso,rightAim),focus)
 frame["Left Arm"]=frame["Left Arm"]:Lerp(aim(motors["Left Arm"],torso,leftAim),if first then .37+.59*catch else .84-.18*guard)
 local rightArm=joint(motors["Right Arm"],torso,frame["Right Arm"])
 local hand=rightArm*v3.new(0,-.90,-.36)
 local front=worldRoot.Rotation*cf.Angles(turn(-27-32*turnCloth+17*sag+14*guard),turn(-15*guard),turn(-14*sag+10*catch+9*one-4*two+4*three))
 local activeTransform=cf.new(hand)*front
 table.insert(castPath,{t=t,pos=vec(worldRoot.Position),yaw=yaw,cut=n==480 or nil})
 local clothFrame=if first then activeTransform else hidden
 local rubbingFrame=if first then hidden else activeTransform
 table.insert(clothPath,mark(t,clothFrame.Position,clothFrame,n==480))
 table.insert(rubbingPath,mark(t,rubbingFrame.Position,rubbingFrame,n==480))
 evidence[n]={root=worldRoot,eye=joint(motors.Head,torso,frame.Head).Position,hand=hand}
 local key=I.new("Keyframe")
 key.Name,key.Time,key.Parent=tags[n] or "Keyframe",t,seq
 if tags[n] then local marker=I.new("KeyframeMarker");marker.Name,marker.Parent=key.Name,key end
 local rigSample=put(put(key,"HumanoidRootPart",cf.identity,0),"Torso",frame.Torso)
 for _,name in parts do if name~="Torso" then put(rigSample,name,frame[name]) end end
end
local function prop(name,size,color,material,path,shape)
 local part=I.new("Part")
 part.Name,part.Size,part.Color,part.Material,part.Shape=name,size,color,material,shape
 local k=path[1]
 part.CFrame=cf.new(V(k.pos))*cf.fromOrientation(turn(k.pitch),turn(k.yaw),turn(k.roll))
 part.Anchored,part.CanCollide,part.CanTouch,part.CanQuery=true,false,false,false
 part:SetAttribute("RehearsalProxy",true)
 part:SetAttribute("AppearanceProvenance","Story motion stand-in only; no verified original prop or canon graphics.")
 return part
end
local cloth=prop("FabricBoltMotionProxy",v3.new(1.12,.53,.53),C.fromRGB(126,98,72),E.Material.Fabric,clothPath,E.PartType.Cylinder)
local rubbing=prop("FoldedRubbingMotionProxy",v3.new(1.08,.69,.075),C.fromRGB(175,162,129),E.Material.SmoothPlastic,rubbingPath,E.PartType.Block)
-- Single screen axis, northeast side. Move only between deliberate anchors.
-- Real HubTower lies diagonally behind the marker; never call it the relief.
local shots={
 {0, 2.8,  9.4, 3.2,-5.0,.15, .24, .10, 36,"cloth","MatchOnCarry"},
 {2.8,10.1, 18.2,6.4,-10.3,.17,.30,.14, 43,"both","StitchSetReveal"},
 {10.1,16, 11.2,3.3,-6.1,.21,.25,.13, 39,"both","SeeWayOut"},
 {16,21.3, 14.8,4.3,-8.7,.13,.27,.13, 40,"both","ReturnWithRubbing"},
 {21.3,28.2, 8.3,2.1,-5.3,.15,.25,.16, 35,"both","CountByTouch"},
 {28.2,34, 13.3,4.4,-7.2,.06,.20,.14, 41,"both","HoldTheDecision"},
}
local frameQC={}
local function camera(t,i)
 local a,b,x,y,z,dx,dy,dz,fov,target,name=table.unpack(shots[i])
 local f=ramp(t,a,b)
 local sample=evidence[math.round(math.clamp(t*30,0,1020))]
 local base=sample.root.Position
 local eye=base+v3.new(x+f*dx,y-f*dy,z+f*dz)
 local focus=if target=="cloth" then (sample.hand:Lerp(sample.eye,.45)) else base+v3.new(-.1,.42,0)
 return eye,focus,fov,name
end
local function scope(point,eye,look,fov)
 local lens=cf.lookAt(eye,look);local p=lens:PointToObjectSpace(point);local d=-p.Z
 local unit=math.tan(turn(fov)*.5)
 return {0.5+p.X/(2*d*unit*2.39),0.5-p.Y/(2*d*unit),d}
end
for i,row in shots do
 local a,b=row[1],row[2]
 local count=math.ceil((b-a)*12)
 for j=0,count do
   local t=a+(b-a)*(j/count)
   local eye,look,fov=camera(t,i)
   assert(eye.Y>sampleGround(eye.X,eye.Z)+.65,"camera ground safety")
   table.insert(scene.camera.keys,{t=t,eye=vec(eye),look=vec(look),fov=fov,cut=j==0})
 end
 local t=(a+b)*.5
 local evidenceRow=evidence[math.round(t*30)]
 local eye,look,fov,nickname=camera(t,i)
 local face, hand=scope(evidenceRow.eye,eye,look,fov),scope(evidenceRow.hand,eye,look,fov)
 for _,p in {face,hand} do assert(p[1]>.05 and p[1]<.95 and p[2]>.08 and p[2]<.92 and p[3]>0,nickname) end
 local tower=scope(V(marks.tower),eye,look,fov)
 table.insert(frameQC,{shot=nickname,at=t,face=face,hand=hand,tower=tower})
end
local first=root(0)
local old = actor.PrimaryPart.CFrame
for _, d in actor:GetDescendants() do if d:IsA("BasePart") then d.CFrame = first*old:ToObjectSpace(d.CFrame) end end
local decoded,errs,warnings=eclipse.decode(scene)
assert(decoded and #errs==0 and #warnings==0,table.concat(errs,";"))
fs.writeFile(D.xml,r.serializeModel({actor,cloth,rubbing},true))
fs.writeFile(D.animation,r.serializeModel({seq}))
fs.writeFile(D.scene,s.encode("json",scene,true))
fs.writeFile(D.qc,s.encode("json",frameQC,true))
