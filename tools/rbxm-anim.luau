-- Read R6 KeyframeSequences from .rbxm files into JSON: per clip, keys with each part's pose
-- as rot (degrees, XYZ Euler of Pose.CFrame) and pos (studs), easing and markers.
-- Usage: lune run tools/rbxm-anim.luau <in.rbxm> <out.json>
local fs = require("@lune/fs")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")
local process = require("@lune/process")

local input, output = process.args[1], process.args[2]
assert(input and output, "usage: rbxm-anim.luau <in.rbxm> <out.json>")

local roots = roblox.deserializeModel(fs.readFile(input))
local r = function(n) return math.floor(n * 1000 + 0.5) / 1000 end

local function pathOf(inst, stop)
	local parts = {}
	local cur = inst.Parent
	while cur and cur ~= stop do
		table.insert(parts, 1, cur.Name)
		cur = cur.Parent
	end
	return table.concat(parts, "/")
end

local function readPoses(pose, out)
	for _, child in pose:GetChildren() do
		if child:IsA("Pose") then
			local cf = child.CFrame
			local rx, ry, rz = cf:ToEulerAnglesXYZ()
			local entry = {
				rot = { r(math.deg(rx)), r(math.deg(ry)), r(math.deg(rz)) },
				pos = { r(cf.Position.X), r(cf.Position.Y), r(cf.Position.Z) },
				easing = tostring(child.EasingStyle):gsub("^Enum%.PoseEasingStyle%.", ""),
				direction = tostring(child.EasingDirection):gsub("^Enum%.PoseEasingDirection%.", ""),
			}
			if child.Weight ~= 1 then entry.weight = r(child.Weight) end
			out[child.Name] = entry
			readPoses(child, out)
		end
	end
end

local clips = {}
local other = {}
for _, root in roots do
	local list = { root }
	for _, d in root:GetDescendants() do table.insert(list, d) end
	for _, inst in list do
		if inst:IsA("KeyframeSequence") then
			local keys = {}
			local length = 0
			for _, kf in inst:GetChildren() do
				if kf:IsA("Keyframe") then
					local poses = {}
					readPoses(kf, poses)
					local markers = {}
					for _, m in kf:GetChildren() do
						if m:IsA("KeyframeMarker") then table.insert(markers, { name = m.Name, value = m.Value }) end
					end
					local key = { t = r(kf.Time), poses = poses }
					if kf.Name ~= "Keyframe" and kf.Name ~= "" then key.name = kf.Name end
					if #markers > 0 then key.markers = markers end
					table.insert(keys, key)
					if kf.Time > length then length = kf.Time end
				end
			end
			table.sort(keys, function(a, b) return a.t < b.t end)
			table.insert(clips, {
				name = inst.Name,
				group = pathOf(inst, nil),
				loop = inst.Loop,
				priority = tostring(inst.Priority):gsub("^Enum%.AnimationPriority%.", ""),
				length = r(length),
				keys = keys,
			})
		elseif inst:IsA("CurveAnimation") then
			table.insert(other, { name = inst.Name, group = pathOf(inst, nil), class = "CurveAnimation" })
		end
	end
end

fs.writeFile(output, serde.encode("json", { source = input, clips = clips, skipped = other }, false))
print(string.format("%d clips, %d curve animations skipped", #clips, #other))
