local fs=require("@lune/fs")
local proc=require("@lune/process")
local rb=require("@lune/roblox")
local json=require("@lune/serde")
local luau=require("@lune/luau")
local root=assert(proc.args[1]);local eclipse=assert(proc.args[2])
local stage=rb.deserializePlace(fs.readFile(root.."/The Route Was Below - Windfall Edit - Camera Only.rbxlx"))
local storage=stage:GetService("ServerStorage"):FindFirstChild("EclipseAnimatorScenes")
local stored=storage:FindFirstChild("The Route Was Below")
local scene=json.decode("json",stored.Value)
local api=luau.load(fs.readFile(eclipse.."/plugin/Scene.luau"))()
local row,errors,warnings=api.decode(scene)
assert(row and #errors==0 and #warnings==0 and row.length==24)
assert(#row.cast==0 and row.props==nil and #row.camera.keys==293)
local marks={}
for _,k in row.camera.keys do if k.cut then table.insert(marks,k.t) end end
assert(table.concat(marks,",")=="0,4,8,12,17" and row.camera.keys[#row.camera.keys].t==24)
assert(stage:GetService("Workspace").Islands:FindFirstChild("DockLedge",true))
for _,x in stage:GetDescendants() do assert(not x:IsA("Humanoid"),"unexpected actor model") end
local clip=rb.deserializeModel(fs.readFile(root.."/DockLedge_TheRouteWasBelow_24s.rbxm"))[1]
assert(clip:IsA("KeyframeSequence") and not clip.Loop and #clip:GetChildren()==721)
local bones={{"Head","Left Arm","Right Arm","Left Leg","Right Leg"}}
local seen={}
local a
for _,k in clip:GetChildren() do
    assert(k.Time>=0 and k.Time<=24.0001)
    local torso=assert(k:FindFirstChild("HumanoidRootPart")):FindFirstChild("Torso")
    for _,part in bones[1] do assert(torso:FindFirstChild(part),part) end
    for _,marker in k:GetChildren() do if marker:IsA("KeyframeMarker") then seen[marker.Name]=k.Time end end
    if k.Name=="FreeHandHesitates" then a=torso["Left Arm"].CFrame end
end
assert(seen.End==24 and math.abs(seen.FreeHandHesitates-19.2)<.0001 and seen.FreeHandHesitates<seen.Step)
assert(a and a~=rb.CFrame.identity)
print("OK Eclipse schema, 5 shot starts, real DockLedge, no actor/prop substitutes, 721 frames/24s, pre-step pause")
