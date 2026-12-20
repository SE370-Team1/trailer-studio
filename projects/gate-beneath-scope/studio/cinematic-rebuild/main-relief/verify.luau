local fs,p,r,serde,L=require("@lune/fs"),require("@lune/process"),require("@lune/roblox"),require("@lune/serde"),require("@lune/luau")
local dm=r.deserializePlace(fs.readFile(p.args[1]))
local W,S=dm:GetService("Workspace"),dm:GetService("ServerStorage").EclipseAnimatorScenes
local clip=r.deserializeModel(fs.readFile(p.args[3]))[1]
local actor=W.MainReliefR6Reconstruction
local seq=actor.AnimSaves[clip.Name]
assert(seq and actor.PrimaryPart and clip:IsA("KeyframeSequence"))
assert(#seq:GetChildren()==1021 and #clip:GetChildren()==1021)
local function markerTable(seq)
    local m={}
    for _, k in seq:GetChildren() do if k.Name~="Keyframe" then m[k.Name]=k.Time end end
    return m
end
local marks=markerTable(seq)
local other=markerTable(clip)
for k,v in marks do assert(v==other[k]) end
assert(marks.ReturnWithCloth==0 and marks.ReturnWithRubbing==16 and marks.CutToRealBruteWindUp==34)
assert(marks.CountOne<marks.CountTwo and marks.CountTwo<marks.UncertainBeforeThree)
assert(marks.UncertainBeforeThree<marks.CountThree and marks.CountThree<marks.SettleIntoGuard)
assert(marks.LeftPalmCatches<marks.TraceTheStitch and marks.TraceTheStitch<marks.CheckRuinDirection)
assert(W.Islands.Markers.MainRelief.CFrame.Position==r.Vector3.new(-584,314,160))
assert(W.Islands.Markers.MainRelief.Transparency==1 and W.Hub.HubTower.Transparency==0)
assert(W.FabricBoltMotionProxy:GetAttribute("RehearsalProxy") and W.FoldedRubbingMotionProxy:GetAttribute("RehearsalProxy"))
assert(S["The Route Was Below"])
local title="Landing Stitch and The Count - MainRelief"
local src=serde.decode("json",S[title].Value)
local A,B=src.props[1].path,src.props[2].path
assert(A[480].pos[2]>302 and B[480].pos[2]<275 and A[481].pos[2]<275 and B[481].pos[2]>302)
assert(A[481].cut and B[481].cut and A[481].t==16)
local pluginDir=p.args[2].."/plugin/"
local Scene=L.load(fs.readFile(pluginDir.."Scene.luau"))()
local SP=L.load(fs.readFile(pluginDir.."ScenePlayer.luau"),{environment={require=function() return Scene end,script={Parent={Scene=true}},workspace=W}})()
local scene,errors,warnings,bound=SP.validate(src,{
    findRig=function(path)
        assert(path=="Workspace."..actor.Name)
        return actor
    end,
    getSequence=function(rig,name)
        assert(rig==actor and name==seq.Name)
        return {GetKeyframes=function()
            local keys={}
            for _,k in seq:GetChildren() do
                table.insert(keys,{Time=k.Time,Name=k.Name,GetMarkers=function()
                    local children={}
                    for _,m in k:GetChildren() do if m:IsA("KeyframeMarker") then table.insert(children,m) end end
                    return children
                end})
            end
            return keys
        end}
    end
})
assert(scene and #errors==0 and #warnings==0,table.concat(errors,";"))
assert(scene.length==34 and #scene.cast==1 and #scene.props==2 and #scene.events==2)
assert(bound.parts[scene.props[1].part]==W.FabricBoltMotionProxy and bound.parts[scene.props[2].part]==W.FoldedRubbingMotionProxy)
local cuts={}
for _,k in scene.camera.keys do if k.cut then table.insert(cuts,k.t) end end
assert(table.concat(cuts,",")=="0,2.8,10.1,16,21.3,28.2")
assert(scene.camera.keys[#scene.camera.keys].t==34)
print("OK MainRelief canonical marker + real geography; 34 s Eclipse scene, 6 camera shots, 1021 keys and beat order, synchronized proxy swap, preserved Dock camera")
