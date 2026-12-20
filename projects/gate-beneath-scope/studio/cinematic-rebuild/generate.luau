-- Offline translator for the existing DockLedge Camera Lock take. No Studio APIs run.
local fs=require("@lune/fs")
local process=require("@lune/process")
local serde=require("@lune/serde")
local lua=require("@lune/luau")
local rb=require("@lune/roblox")
local cf,v3=rb.CFrame,rb.Vector3
local config=serde.decode("json",fs.readFile(assert(process.args[1])))
local sourcePlace=rb.deserializePlace(fs.readFile(config.cinematic_source))
local source=sourcePlace:GetService("StarterPlayer").StarterPlayerScripts.Client.Features.Pose.System.Source
local function find(from,to)
  local a=assert(source:find(from,1,true),from)
  local b=assert(source:find(to,a+#from,true),to)
  return source:sub(a,b-1)
end
local native=table.concat({
  find("local function dockEasing","local function dockTime"),
  find("local function dockRoot","local function dockMakePaper"),
  find("local function dockCamera","local function dockAudit"),
},"\n")
local function ground(x,z)
  local key=string.format("%d,%d",math.floor(x/4),math.floor(z/4))
  local y=config.ground[key]
  return if y then v3.new(x,y,z) else nil
end
local authored=lua.load(native.."\nreturn {root=dockRoot,camera=dockCamera,beat=dockBeat}",
  {environment={Vector3=v3,CFrame=cf,dockGround=ground}})()
local function vec(x) return {x.X,x.Y,x.Z} end
local marks=config.marks
local function point(a) return v3.new(a[1],a[2],a[3]) end
local set={approach=point(marks.approach),stop=point(marks.stop),step=point(marks.step),
  ledge=point(marks.ledge),height=3.02}
local ROOT_YAW=91.718
local clock={{0,4},{4,8},{8,12},{12,17},{17,24}}
local scene={name="The Route Was Below",length=24,cast={},camera={keys={}},events={
  {t=0,type="Grade",fade=0,tint={253,247,235},saturation=-0.09,contrast=0.045,brightness=-0.025},
}}
local camera=scene.camera.keys
for index,span in clock do
  local a,b=span[1],span[2]
  local s=authored.camera(set,a,b-a,index)
  for n=0,(b-a)*12 do
    local t=n/12
    local fr,fov=s.pose(t)
    table.insert(camera,{t=a+t,eye=vec(fr.Position),look=vec(fr.Position+fr.LookVector*16),fov=fov,cut=n==0})
  end
end
local function decodeBake(name)
  local raw=lua.load(fs.readFile(config.work.."/"..name..".luau"))()
  local bank={}
  for part,row in raw.Frames do
    local list={}
    local words=string.split(row,",")
    local num={}
    for i, value in words do num[i]=assert(tonumber(value)) end
    for i=1,#words,7 do
      table.insert(list,cf.new(table.unpack(num,i,i+6)))
    end
    bank[part]=list
  end
  return {frames=bank,fps=raw.Fps}
end
local function at(bake,part,t)
  local frames=bake.frames[part]
  if not frames then return cf.identity end
  local n=t*bake.fps
  local i=math.floor(n)
  return frames[i%#frames+1]:Lerp(frames[(i+1)%#frames+1],n-i)
end
local beat=authored.beat
local bakes={idle=decodeBake("MannequinIdleR6"),walk=decodeBake("MannequinStrideR6")}
local limbs={"Head","Right Arm","Left Arm","Right Leg","Left Leg"}
local sequence=rb.Instance.new("KeyframeSequence")
sequence.Name="DockLedge_TheRouteWasBelow_24s"
sequence.Loop=false
sequence.Priority=rb.Enum.AnimationPriority.Action
local rootPath,propPath={},{}
local markerAt={
  [0]="Approach",[120]="ReadSlate",[240]="Search",[278]="NoticeBelow",[291]="ShouldersFollow",
  [360]="LedgeEyeline",[510]="Return",[560]="SlateLowers",[576]="FreeHandHesitates",[645]="Decision",
  [654]="Step",[709]="Plant",[720]="End",
}
local function pose(parent,name,frame,weight)
  local p=rb.Instance.new("Pose");p.Name=name;p.CFrame=frame;p.Weight=weight or 1;p.Parent=parent
  return p
end
for sample=0,720 do
  local t=sample/30
  local root=authored.root(set,t)
  local gait=if t<3.69 then .86*beat(t,0,.41)*(1-beat(t,3.17,3.69))
    elseif t>21.76 then .90*beat(t,21.76,22.14)*(1-beat(t,23.36,24)) else 0
  local pace=if t<4 then t*1.1 else math.max(0,(t-21.76)*.94)
  local frame={}
  for _,limb in {"Torso",table.unpack(limbs)} do
    frame[limb]=at(bakes.idle,limb,t):Lerp(at(bakes.walk,limb,pace),gait)
  end
  local up=beat(t,3.43,4.45)*(1-beat(t,17.68,18.85))
  local read=beat(t,4.03,4.78)*(1-beat(t,7.61,8.29))
  local search=beat(t,7.42,8.31)*(1-beat(t,9.44,10.05))
  local noticed=beat(t,9.22,9.87)*(1-beat(t,21.56,22.29))
  local follow=beat(t,9.69,10.63)*(1-beat(t,21.82,22.48))
  local settle=beat(t,3.06,3.62)*(1-beat(t,3.62,4.08))
  local dent=math.sin(t*3.1)*math.rad(.85)
  frame.Torso*=cf.Angles(math.rad(-3.7*read+3.5*follow+3*settle)+dent,math.rad(-5*follow),math.rad(2.6*follow))
  frame.Head*=cf.Angles(math.rad(-16*read-21*noticed+3*search),math.rad(9*search-8*noticed),math.rad(3*read-4*noticed))
  -- Port the on-rig two-hand aim onto the standard R6 shoulder axes.
  -- The selected actual avatar still needs an in-editor grip and shoe/ground check.
  local hold=beat(t,3.68,4.24)*(1-beat(t,18.20,18.97))
  frame["Right Arm"]=frame["Right Arm"]:Lerp(cf.Angles(math.rad(-16),math.rad(-8),math.rad(65)),hold*.89)
  frame["Left Arm"]=frame["Left Arm"]:Lerp(cf.Angles(math.rad(15),math.rad(3),math.rad(-65)),hold*.89)
  -- The free hand approaches the slate/pocket, aborts halfway, and only then do the hips commit.
  local reach=beat(t,18.62,19.31)*(1-beat(t,20.29,21.06))
  local doubt=beat(t,19.3,19.58)*(1-beat(t,19.82,20.02))
  frame["Left Arm"]=frame["Left Arm"]:Lerp(cf.Angles(math.rad(16-5*doubt),math.rad(7),math.rad(-24+8*doubt)),.58*reach)
  if sample%2==0 or markerAt[sample] then
    table.insert(rootPath,{t=t,pos=vec(root.Position),yaw=ROOT_YAW})
    local stow=beat(t,18.69,19.29)*.24+beat(t,20.56,21.4)*.76
    local p=root*v3.new(.57*stow,-.46+.75*up-.22*stow,-.78-1.08*up+.28*stow)
    table.insert(propPath,{t=t,pos=vec(p),yaw=ROOT_YAW,pitch=-56*up+10*stow,roll=8*up-14*stow})
  end
  local k=rb.Instance.new("Keyframe"); k.Time=t
  k.Name=markerAt[sample] or "Keyframe"; k.Parent=sequence
  if markerAt[sample] then local marker=rb.Instance.new("KeyframeMarker");marker.Name=markerAt[sample];marker.Parent=k end
  local torso=pose(pose(k,"HumanoidRootPart",cf.identity,0),"Torso",frame.Torso)
  for _,limb in limbs do pose(torso,limb,frame[limb]) end
end
fs.writeFile(config.out.."/DockLedge_TheRouteWasBelow_24s.rbxm",rb.serializeModel({sequence}))
local asset={length=24,clip=sequence.Name,root_path=rootPath,prop_path=propPath,camera=scene.camera}
-- Camera reference is playable offline; actor and slate are never fabricated.
fs.writeFile(config.out.."/camera-only.scene.json",serde.encode("json",scene,true))
fs.writeFile(config.out.."/animation-tracks.json",serde.encode("json",asset,true))
local eclipse=lua.load(fs.readFile(config.eclipse.."/plugin/Scene.luau"))()
local parsed,errors,warnings=eclipse.decode(scene)
assert(parsed and #errors==0,table.concat(errors,"; "))
assert(parsed.length==24 and #warnings==0)
print(string.format("Eclipse parser accepts camera-only scene; %d camera keys, 721 native/hand-keyed actor frames.",#camera))
