local rs=game:GetService("ReplicatedStorage")
local run=game:GetService("RunService")
local stage=workspace:WaitForChild("TrailerCombatStage")
local camera=workspace.CurrentCamera
camera.CameraType=Enum.CameraType.Scriptable
camera.FieldOfView=42
local sequences={}
local function poses(node,out)
 for _,ch in node:GetChildren() do
  if ch:IsA("Pose") then out[ch.Name]=ch.CFrame;poses(ch,out) end
 end
end
for _,clip in rs:WaitForChild("TrailerCombatKeyframes"):GetChildren() do
 local ks={}
 for _,key in clip:GetKeyframes() do
  local v={};poses(key,v);table.insert(ks,{t=key.Time,v=v})
 end
 table.sort(ks,function(a,b)return a.t<b.t end)
 sequences[clip.Name]=ks
end
local function apply(rig,name,t)
 local k=sequences[name]
 local a,b=k[1],k[#k]
 for i=2,#k do if t<=k[i].t then a,b=k[i-1],k[i];break end end
 local alpha=math.clamp((t-a.t)/math.max(.001,b.t-a.t),0,1)
 for _,j in rig:GetDescendants() do if j:IsA("Motor6D") then
  local n=j.Part1.Name
  j.Transform=(a.v[n] or CFrame.identity):Lerp(b.v[n] or a.v[n] or CFrame.identity,alpha)
 end end
end
local origin = Vector3.new(-512, 304.49, 280)
local ray = RaycastParams.new()
ray.FilterType = Enum.RaycastFilterType.Include
ray.FilterDescendantsInstances = {workspace.Terrain}
local function height(x)
 local hit = workspace:Raycast(Vector3.new(origin.X+x, origin.Y+30, origin.Z),Vector3.new(0,-60,0),ray)
 return (hit and hit.Position.Y or origin.Y)+3
end
local start=os.clock()
run:BindToRenderStep("R6 trailer blocking",Enum.RenderPriority.Camera.Value+2,function()
 local reel=(os.clock()-start)%18
 local t=math.clamp(reel-8.7,0,5.9)
 local function v(x,y,z) return Vector3.new(x,y,z) end
 local hero,rival=stage.Hero,stage.Rival
 local x=-3+2.1*math.clamp(t/.85,0,1)
 local rx=3-1.45*math.clamp((t-.5)/1.12,0,1)+2.15*math.clamp((t-3.72)/.44,0,1)
 hero.PrimaryPart.CFrame=CFrame.new(origin.X+x,height(x),origin.Z)*CFrame.Angles(0,-math.pi/2,0)
 rival.PrimaryPart.CFrame=CFrame.new(origin.X+rx,height(rx),origin.Z)*CFrame.Angles(0,math.pi/2,0)
 if t<.85 then apply(hero,"Run",t%.633)
 elseif t<1.35 then apply(hero,"Dodge",t-.85)
 elseif t<2.12 then apply(hero,"Jab",t-1.77)
 elseif t<3.08 then apply(hero,"Counter",t-2.25)
 elseif t<4.60 then apply(hero,"Crimson",t-3.13)
 else apply(hero,"Land",t-4.6) end
 if t<2.2 then apply(rival,"Jab",t-1.42)
 elseif t<3.4 then apply(rival,"Corkscrew",t-2.81)
 else apply(rival,"Knockback",t-3.72) end
 local eye, target, fov
 if reel<4.7 then
  local p=reel/4.7
  eye=v(1+3*p,3.45+1.1*p,18-5*p)
  target=v(-3,3.6,0)
  fov=52
 elseif reel<8.7 then
  local p=(reel-4.7)/4
  eye=v(-6.5+2.1*p,3.8+0.18*p,6.3-1.6*p)
  target=v(-2.6,3.40,0)
  fov=34
 elseif reel<12.15 then
  local p=(reel-8.7)/3.45
  eye=v(2.0-2.8*p,5.0,11.3-2.0*p)
  target=v(-.1,3.65,0)
  fov=45
 else
  local p=math.clamp((reel-12.15)/2.85,0,1)
  eye=v(6.4-1.9*p,3.2+1.1*p,7+2.1*p)
  target=v(.35,3.55,0)
  fov=39
 end
 camera.FieldOfView=fov
 camera.CFrame=CFrame.lookAt(origin+eye,origin+target)
end)
