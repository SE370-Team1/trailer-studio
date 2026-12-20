-- Read actual packaged place and run the Eclipse validation entry point offline.
local fs=require("@lune/fs")
local p=require("@lune/process")
local r=require("@lune/roblox")
local serde=require("@lune/serde")
local ll=require("@lune/luau")
local stage=r.deserializePlace(fs.readFile(p.args[1]))
local editor=p.args[2]
local source=p.args[3]
local slate=p.args[4]=="true"
local workspace=stage:GetService("Workspace")
local rig=assert(workspace.WindfallR6Reconstruction)
local studio=stage:GetService("ServerStorage").EclipseAnimatorScenes
local original=serde.decode("json",fs.readFile(source.."/camera-only.scene.json"))
local saved=serde.decode("json",studio["The Route Was Below"].Value)
local inScene=serde.decode("json",studio["The Route Was Below - R6 Rehearsal"].Value)
local desc=serde.decode("json",fs.readFile(source.."/animation-tracks.json"))
assert(rig:IsA("Model") and rig:FindFirstChildOfClass("AnimationController") and rig.PrimaryPart.Name=="HumanoidRootPart")
assert(rig:GetAttribute("RehearsalReconstruction")==true and not rig:FindFirstChildWhichIsA("Humanoid"))
local function equal(a,b)
    if type(a)~=type(b) then return false end
    if type(a)~="table" then return a==b end
    for k,v in a do if not equal(v,b[k]) then return false end end
    for k in b do if a[k]==nil then return false end end
    return true
end
assert(equal(saved,original) and equal(inScene.camera,saved.camera))
assert(equal(inScene.cast[1].path,desc.root_path))
local canonical=r.deserializeModel(fs.readFile(source.."/DockLedge_TheRouteWasBelow_24s.rbxm"))[1]
local clip=rig.AnimSaves[canonical.Name]
assert(clip:IsA("KeyframeSequence") and #clip:GetChildren()==721 and not clip.Loop)
local markers={}
local exact={}
for _,k in canonical:GetChildren() do exact[k.Time]=k end
for _,k in clip:GetChildren() do
    local torso=k.HumanoidRootPart.Torso
    local ref=assert(exact[k.Time]); assert(k.Name==ref.Name and torso.CFrame==ref.HumanoidRootPart.Torso.CFrame)
    for _,bone in torso:GetChildren() do assert(bone.CFrame==ref.HumanoidRootPart.Torso[bone.Name].CFrame) end
    if k.Name~="Keyframe" then markers[k.Name]=k.Time end
end
assert(markers.Approach==0 and markers.End==24 and markers.FreeHandHesitates<markers.Step)
local count=0;local skin=r.Color3.fromRGB(163,162,165); local found={}
for _,d in rig:GetDescendants() do
    assert(not d:IsA("BaseScript") and not d:IsA("Accessory") and not d:IsA("Clothing"))
    if d:IsA("BasePart") then
        assert(d.Color==skin and d.Material==r.Enum.Material.SmoothPlastic and not d.CanCollide)
        assert(d.Anchored==(d==rig.PrimaryPart))
        assert(d.Name~="Trailer blade silhouette")
        local mesh=d:FindFirstChildOfClass("SpecialMesh")
        if mesh and mesh.MeshType==r.Enum.MeshType.FileMesh then found[d.Name]=assert(tostring(mesh.MeshContent):match("Uri=([^%)]+)")) end
    elseif d:IsA("Motor6D") then
        count+=1
        assert(d.Part0:IsDescendantOf(rig) and d.Part1:IsDescendantOf(rig))
        local rest=d.Part0.CFrame*d.C0*d.C1:Inverse()
        assert((rest.Position-d.Part1.CFrame.Position).Magnitude<1e-4)
    end
end
assert(count==6)
local num=0; for _,uri in found do assert(uri:match("^rbxasset://fonts/"));num+=1 end
assert(num==5)
local Scene=ll.load(fs.readFile(editor.."/plugin/Scene.luau"))()
-- Lune instances expose tree data and references but not the Roblox-only
-- keyframe convenience methods. Wrap those cached node lists for the validator.
local function nodes(parent,kind)
    local t={}
    for _,d in parent:GetChildren() do if d:IsA(kind) then table.insert(t,d) end end
    return t
end
local plugin=ll.load(fs.readFile(editor.."/plugin/ScenePlayer.luau"),{
    environment={require=function() return Scene end,script={Parent={Scene=true}},workspace=workspace}
})()
local loaded,errors,warnings,bound=plugin.validate(inScene,{
    findRig=function(path)
        assert(path=="Workspace."..rig.Name)
        return rig
    end,
    getSequence=function(actor,name)
        local seq=actor.AnimSaves:FindFirstChild(name)
        assert(seq==clip)
        return {GetKeyframes=function()
            local all={}
            for _,k in nodes(seq,"Keyframe") do
                table.insert(all,{Name=k.Name,Time=k.Time,GetMarkers=function() return nodes(k,"KeyframeMarker") end})
            end
            return all
        end}
    end,
})
assert(loaded,table.concat(errors,"; "))
assert(#errors==0 and #warnings==0 and loaded.length==24 and #loaded.cast==1)
assert(bound.rigs[inScene.cast[1].rig]==rig)
if slate then
    local tile=workspace.NeutralSlateRehearsalProxy
    assert(tile:GetAttribute("RehearsalProxy")==true and not tile.CanCollide and #tile:GetChildren()==0)
    assert(#loaded.props==1 and #loaded.props[1].path==721 and loaded.props[1].path[721].t==24)
    assert(bound.parts[loaded.props[1].part]==tile)
else
    assert(loaded.props==nil and not workspace:FindFirstChild("NeutralSlateRehearsalProxy"))
end
assert(workspace.Islands:FindFirstChild("DockLedge",true))
local cuts={}
for _,k in loaded.camera.keys do if k.cut then table.insert(cuts,k.t) end end
assert(table.concat(cuts,",")=="0,4,8,12,17")
print("OK Eclipse ScenePlayer validates real authored camera + bound R6 root and pose tracks; six intact joints, 24 s, five shots, preserved camera-only scene")
