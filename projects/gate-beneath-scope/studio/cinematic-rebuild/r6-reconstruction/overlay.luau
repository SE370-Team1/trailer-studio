-- Build only the explicitly labeled rehearsal overlay; no Studio APIs, engine input or network.
local fs = require("@lune/fs")
local p = require("@lune/process")
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local luau = require("@lune/luau")
local cf, v3, I, E = r.CFrame, r.Vector3, r.Instance, r.Enum
local cfg = serde.decode("json", fs.readFile(p.args[1]))
local stage = r.deserializePlace(fs.readFile(cfg.template))
local starter = assert(stage:GetService("Workspace").TrailerCombatStage.Hero)
local rig = I.new("Model")
rig.Name = "WindfallR6Reconstruction"
rig:SetAttribute("RehearsalReconstruction", true)
rig:SetAttribute("AppearanceProvenance", "SE370 254c552d1 Blocky neutral fallback; not a captured player avatar")
local keys = serde.decode("json", fs.readFile(cfg.tracks))
local scene = serde.decode("json", fs.readFile(cfg.camera))
local Scene = luau.load(fs.readFile(cfg.eclipse .. "/plugin/Scene.luau"))()
local function frame(key)
    return cf.new(v3.new(table.unpack(key.pos))) * cf.fromOrientation(math.rad(key.pitch or 0), math.rad(key.yaw or 0), math.rad(key.roll or 0))
end
local RGB = r.Color3.fromRGB(table.unpack(cfg.rgb))
local parts, motors = {}, {}
local rootName = "HumanoidRootPart"
local names = {rootName, "Torso", "Head", "Right Arm", "Left Arm", "Right Leg", "Left Leg"}
local rootFrame = frame(keys.root_path[1])
for _, name in names do
    local template = assert(starter:FindFirstChild(name))
    local b = I.new("Part")
    b.Name, b.Size, b.Color, b.Material = name, template.Size, RGB, E.Material[cfg.material]
    b.CFrame = rootFrame * starter.PrimaryPart.CFrame:ToObjectSpace(template.CFrame)
    b.Anchored, b.Transparency, b.CastShadow = name == rootName, name == rootName and 1 or 0, name ~= rootName
    b.CanCollide, b.CanTouch, b.CanQuery, b.Massless = false, false, false, true
    b.Parent = rig
    parts[name] = b
end
rig.PrimaryPart = parts[rootName]
for _, template in starter:GetDescendants() do
    if template:IsA("Motor6D") and parts[template.Part0.Name] and parts[template.Part1.Name] then
        local motor = I.new("Motor6D")
        motor.Name, motor.C0, motor.C1 = template.Name, template.C0, template.C1
        motor.Part0, motor.Part1 = parts[template.Part0.Name], parts[template.Part1.Name]
        motor.Parent = parts[template.Parent.Name]
        motors[motor.Part1.Name] = motor
    end
end
for name, url in cfg.meshes do
    local mesh = I.new("SpecialMesh")
    mesh.MeshType, mesh.MeshId, mesh.Parent = E.MeshType.FileMesh, url, assert(parts[name])
end
-- The engine creates the default head from a fresh HumanoidDescription. Reconstruct
-- its classic presentation only; do not imply a runtime capture or exact head.
local head = I.new("SpecialMesh")
head.MeshType = E.MeshType.Head
head.Scale = v3.new(1.25, 1.25, 1.25)
head.Parent = parts.Head
local face = I.new("Decal")
face.Name, face.Face, face.Texture = "DefaultFaceReconstruction", E.NormalId.Front, "rbxasset://textures/face.png"
face.Parent = parts.Head
local controller = I.new("AnimationController")
controller.Name, controller.Parent = "ReelActorController", rig
local animator = I.new("Animator"); animator.Parent = controller
local saves = I.new("Folder"); saves.Name, saves.Parent = "AnimSaves", rig
local clip = r.deserializeModel(fs.readFile(cfg.clip))[1]; clip.Parent = saves
assert(clip:IsA("KeyframeSequence") and clip.Name == keys.clip and #clip:GetChildren() == 721)
scene.cast = {{rig = "Workspace." .. rig.Name, clip = clip.Name, start = 0, path = keys.root_path}}
scene.name = "The Route Was Below - R6 Rehearsal"

-- The canonical slate asset is absent. This optional small neutral slate
-- never enters the original place and cannot be confused with the SkillShard.
-- Its world path comes from the actual saved shoulder pose, sampled each frame.
local fixture = {rig}
if cfg.slate then
    local prop = I.new("Part")
    prop.Name, prop.Size, prop.Material = "NeutralSlateRehearsalProxy", v3.new(0.76,0.53,0.10), E.Material.Slate
    prop.Color = r.Color3.fromRGB(92, 89, 82)
    prop.Anchored, prop.CanCollide, prop.CanTouch, prop.CanQuery = true, false, false, false
    prop:SetAttribute("RehearsalProxy", true)
    prop:SetAttribute("AppearanceProvenance", "Unlettered neutral slate proxy; not the original Storm winch tile")
    local poses = clip:GetChildren()
    table.sort(poses, function(a,b) return a.Time < b.Time end)
    local path, previous = {}, nil
    local function join(m, base, anim)
        return base * m.C0 * anim * m.C1:Inverse()
    end
    for n,k in poses do
        local t = (n-1)/30
        local w = frame(Scene.sampleTrack(keys.root_path, t))
        local tp = k.HumanoidRootPart.Torso
        local arm = join(motors["Right Arm"],join(motors.Torso,w,tp.CFrame),tp["Right Arm"].CFrame)
        local drafted = Scene.sampleTrack(keys.prop_path,t)
        local align = cf.fromOrientation(math.rad(drafted.pitch), math.rad(drafted.yaw), math.rad(drafted.roll))
        -- Rest close to the wrist, with a thin perpendicular offset to keep
        -- its edge discoverable from the hero camera; not exact finger IK.
        local point = arm * v3.new(0.08, -0.92, -0.44)
        local f = cf.new(point)*align
        if n==1 then prop.CFrame=f end
        assert((point - arm.Position).Magnitude < 1.1)
        if previous then assert((point-previous).Magnitude < 1.0) end
        previous=point
        table.insert(path, {t=t,pos={point.X,point.Y,point.Z},yaw=drafted.yaw,pitch=drafted.pitch,roll=drafted.roll})
    end
    scene.props = {{part = "Workspace." .. prop.Name, path = path}}
    table.insert(fixture,prop)
end
assert(#fixture == (cfg.slate and 2 or 1))
fs.writeFile(cfg.xml,r.serializeModel(fixture,true))
fs.writeFile(cfg.scene,serde.encode("json",scene,true))
