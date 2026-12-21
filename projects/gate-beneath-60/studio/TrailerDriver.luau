--!nonstrict
-- TrailerDriver: runs once per captured frame, after Eclipse has held the scene.
-- Poses every cast rig by forward kinematics from its AnimSaves clip (Studio's Edit mode does not move limbs from
-- joint transforms), draws the sword smear, monster hit reactions and sparks, and keeps the gate rift at film speed.
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local M = {}

local defs
local function sceneOf(name)
	if not defs then
		defs = {}
		for _, s in ipairs(HttpService:JSONDecode(script.Scenes.Value)) do
			defs[s.name] = s
		end
	end
	return defs[name]
end

local function resolve(path)
	local node = game
	for part in string.gmatch(path, "[^%.]+") do
		node = node and node:FindFirstChild(part)
	end
	return node
end

local STYLES = { sine = "Sine", quad = "Quad", cubic = "Cubic", quart = "Quart", quint = "Quint", expo = "Exponential", back = "Back", circ = "Circular" }
local function ease(name, a)
	if not name or name == "linear" then return a end
	local style, dir = string.match(name, "^(%l+)(%u%a*)$")
	local es = style and STYLES[style]
	if not es or (dir ~= "In" and dir ~= "Out" and dir ~= "InOut") then return a end
	return TweenService:GetValue(a, Enum.EasingStyle[es], Enum.EasingDirection[dir])
end

local function poseEase(style, dir, w)
	local s = style.Name
	if s == "Constant" then return 0 end
	if s == "Linear" then return w end
	local es = (s == "Cubic" or s == "CubicV2") and "Cubic" or (s == "Elastic" and "Elastic") or (s == "Bounce" and "Bounce")
	if not es then return w end
	local d = dir.Name
	if d ~= "In" and d ~= "Out" and d ~= "InOut" then d = "InOut" end
	return TweenService:GetValue(w, Enum.EasingStyle[es], Enum.EasingDirection[d])
end

local clips = {}
local function clipOf(ks)
	local c = clips[ks]
	if c then return c end
	local kfs = ks:GetKeyframes()
	table.sort(kfs, function(a, b) return a.Time < b.Time end)
	c = { len = kfs[#kfs].Time, loop = ks.Loop, parts = {} }
	for _, kf in ipairs(kfs) do
		for _, pose in ipairs(kf:GetDescendants()) do
			if pose:IsA("Pose") and pose.Name ~= "HumanoidRootPart" then
				local list = c.parts[pose.Name]
				if not list then list = {} c.parts[pose.Name] = list end
				table.insert(list, { t = kf.Time, cf = pose.CFrame, style = pose.EasingStyle, dir = pose.EasingDirection })
			end
		end
	end
	clips[ks] = c
	return c
end

local function poseAt(c, t)
	if c.len > 0 then
		if c.loop then t = t % c.len else t = math.clamp(t, 0, c.len) end
	else
		t = 0
	end
	local out = {}
	for name, list in pairs(c.parts) do
		local first, last = list[1], list[#list]
		if t <= first.t then
			out[name] = first.cf
		elseif t >= last.t then
			out[name] = last.cf
		else
			local lo, hi = 1, #list
			while hi - lo > 1 do
				local mid = (lo + hi) // 2
				if list[mid].t <= t then lo = mid else hi = mid end
			end
			local a, b = list[lo], list[hi]
			out[name] = a.cf:Lerp(b.cf, poseEase(a.style, a.dir, (t - a.t) / (b.t - a.t)))
		end
	end
	return out
end

local function content(def, t)
	local keys = def.time
	if not keys or #keys == 0 then return t end
	local acc, last, rate = 0, 0, 1
	for _, k in ipairs(keys) do
		if k.t >= t then break end
		acc += (k.t - last) * rate
		last, rate = k.t, k.rate
	end
	return acc + (t - last) * rate
end

local function pathAt(path, t)
	local yaws, y = {}, 0
	for i, k in ipairs(path) do
		if k.yaw then y = k.yaw end
		yaws[i] = y
	end
	local function at(i) local k = path[i] return Vector3.new(k.pos[1], k.pos[2], k.pos[3]) end
	if t <= path[1].t or #path == 1 then
		return CFrame.new(at(1)) * CFrame.Angles(0, math.rad(yaws[1]), 0)
	end
	for i = 1, #path - 1 do
		local b = path[i + 1]
		if t < b.t then
			if b.cut then return CFrame.new(at(i)) * CFrame.Angles(0, math.rad(yaws[i]), 0) end
			local w = ease(b.ease, (t - path[i].t) / (b.t - path[i].t))
			local dy = ((yaws[i + 1] - yaws[i] + 180) % 360) - 180
			return CFrame.new(at(i):Lerp(at(i + 1), w)) * CFrame.Angles(0, math.rad(yaws[i] + dy * w), 0)
		end
	end
	return CFrame.new(at(#path)) * CFrame.Angles(0, math.rad(yaws[#path]), 0)
end

local rigs = {}
local function rigOf(model)
	local r = rigs[model]
	if r then return r end
	local root = model:FindFirstChild("HumanoidRootPart") or model.PrimaryPart
	local motors = {}
	for _, m in ipairs(model:GetDescendants()) do
		if m:IsA("Motor6D") and m.Part0 and m.Part1 then table.insert(motors, m) end
	end
	local order, placed, grew = {}, { [root] = true }, true
	while grew do
		grew = false
		for _, m in ipairs(motors) do
			if placed[m.Part0] and not placed[m.Part1] then
				placed[m.Part1] = true
				table.insert(order, m)
				grew = true
			end
		end
	end
	local _, size = model:GetBoundingBox()
	r = { root = root, order = order, inv = {}, hip = size.Y / 2 }
	for _, m in ipairs(order) do
		r.inv[m] = m.C1:Inverse()
		m.Enabled = false
	end
	rigs[model] = r
	return r
end

function M.release()
	for _, r in pairs(rigs) do
		for _, m in ipairs(r.order) do m.Enabled = true end
	end
	rigs = {}
end

local function solve(r, rootCF, pose)
	local cf = { [r.root] = rootCF }
	for _, m in ipairs(r.order) do
		local p0 = cf[m.Part0]
		if p0 then cf[m.Part1] = p0 * m.C0 * (pose[m.Part1.Name] or CFrame.identity) * r.inv[m] end
	end
	return cf
end

local function place(cf)
	for part, c in pairs(cf) do part.CFrame = c end
end

-- Effects live in one folder; pooled parts and billboards are hidden when a frame does not use them.
local fx = workspace:FindFirstChild("TrailerFX") or Instance.new("Folder")
fx.Name = "TrailerFX"
fx.Parent = workspace
local wedges, used = {}, 0
local function wedge()
	used += 1
	local w = wedges[used]
	if not w then
		w = Instance.new("WedgePart")
		w.Anchored = true
		w.CanCollide = false
		w.CanQuery = false
		w.CanTouch = false
		w.CastShadow = false
		w.Material = Enum.Material.Neon
		w.Parent = fx
		wedges[used] = w
	end
	return w
end

local function tri(a, b, c, color, tr)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local right = ac:Cross(ab)
	if right.Magnitude < 1e-5 or bc.Magnitude < 1e-4 then return end
	right = right.Unit
	local up = bc:Cross(right).Unit
	local back = bc.Unit
	local height = math.abs(ab:Dot(up))
	local w1, w2 = wedge(), wedge()
	w1.Size = Vector3.new(0.02, height, math.abs(ab:Dot(back)))
	w1.CFrame = CFrame.fromMatrix((a + b) / 2, right, up, back)
	w2.Size = Vector3.new(0.02, height, math.abs(ac:Dot(back)))
	w2.CFrame = CFrame.fromMatrix((a + c) / 2, -right, up, -back)
	w1.Color, w2.Color = color, color
	w1.Transparency, w2.Transparency = tr, tr
end

local boards, boardsUsed = {}, 0
local anchor = fx:FindFirstChild("Anchor") or Instance.new("Part")
anchor.Name = "Anchor"
anchor.Anchored = true
anchor.CanCollide = false
anchor.CanQuery = false
anchor.Transparency = 1
anchor.Size = Vector3.one * 0.1
anchor.CFrame = CFrame.identity
anchor.Parent = fx
local function board(pos, size, image, color, tr, rot)
	boardsUsed += 1
	local b = boards[boardsUsed]
	if not b then
		b = Instance.new("BillboardGui")
		b.LightInfluence = 0
		b.Brightness = 2.5
		b.Adornee = anchor
		b.MaxDistance = 10000
		local img = Instance.new("ImageLabel")
		img.Name = "Img"
		img.BackgroundTransparency = 1
		img.Size = UDim2.fromScale(1, 1)
		img.Parent = b
		b.Parent = fx
		boards[boardsUsed] = b
	end
	b.Enabled = true
	b.StudsOffsetWorldSpace = pos
	b.Size = UDim2.new(size, 0, size, 0)
	b.Img.Image = image
	b.Img.ImageColor3 = color
	b.Img.ImageTransparency = tr
	b.Img.Rotation = rot or 0
end

local STAR = "rbxassetid://80612990468824"
local GLOW = "rbxassetid://87234547939955"
local RING = "rbxassetid://83110282545850"
local SOUL = Color3.fromRGB(140, 215, 255)

local highlights = {}
local function flash(model, on)
	local h = highlights[model]
	if not h then
		h = Instance.new("Highlight")
		h.FillColor = Color3.new(1, 1, 1)
		h.OutlineTransparency = 1
		h.DepthMode = Enum.HighlightDepthMode.Occluded
		h.Adornee = model
		h.Parent = fx
		highlights[model] = h
	end
	h.Enabled = on ~= nil
	h.FillTransparency = on or 1
end

local function heroBlade(def, cast, r, t)
	local ks = cast.model:FindFirstChild("AnimSaves") and cast.model.AnimSaves:FindFirstChild(cast.clip)
	if not ks then return nil end
	local ct = content(def, t)
	local cf = solve(r, pathAt(cast.path, ct), poseAt(clipOf(ks), ct - (cast.start or 0)))
	local held = cast.model:FindFirstChild("RightHeld", true)
	local body = cast.model:FindFirstChild("ClaymoreBody", true)
	if not (held and body and cf[held]) then return nil end
	local weld = body:FindFirstChildOfClass("Weld")
	local bcf = cf[held] * weld.C0 * weld.C1:Inverse()
	local half = body.Size.Y / 2
	local e1, e2 = bcf * Vector3.new(0, half, 0), bcf * Vector3.new(0, -half, 0)
	local hilt = cf[held].Position
	local s = ((e1 - hilt).Magnitude > (e2 - hilt).Magnitude) and 1 or -1
	return bcf * Vector3.new(0, s * half, 0), bcf * Vector3.new(0, -s * half * 0.15, 0)
end

local function smear(def, cast, r, t)
	local N, DT = 9, 0.012
	local tips, bases = {}, {}
	for k = 0, N do
		local tip, base = heroBlade(def, cast, r, t - k * DT)
		if not tip then return end
		tips[k], bases[k] = tip, base
	end
	local speed = (tips[0] - tips[1]).Magnitude / DT
	if speed < 22 then return end
	local strength = math.clamp((speed - 22) / 40, 0.35, 1)
	for k = 0, N - 1 do
		local tr = 1 - strength * (1 - k / N) * 0.85
		local inner = bases[k]:Lerp(tips[k], 0.45)
		local innerNext = bases[k + 1]:Lerp(tips[k + 1], 0.45)
		tri(inner, tips[k], tips[k + 1], SOUL, tr)
		tri(inner, tips[k + 1], innerNext, SOUL, tr)
		tri(bases[k], inner, innerNext, Color3.new(1, 1, 1), math.min(1, tr + 0.25))
		tri(bases[k], innerNext, bases[k + 1], Color3.new(1, 1, 1), math.min(1, tr + 0.25))
	end
end

-- Hit reaction: a push away from the hero, then (on a killing blow) a fall pivoting on the feet.
local function react(def, cast, base, heroPos, t)
	local hits = def.hits or {}
	local mine = {}
	for _, h in ipairs(hits) do
		if h.rig == cast.rig then table.insert(mine, h) end
	end
	if #mine == 0 then return base, nil end
	local out, spark = base, nil
	for i, h in ipairs(mine) do
		local dt = t - h.t
		if dt >= 0 then
			local away = (base.Position - heroPos) * Vector3.new(1, 0, 1)
			away = away.Magnitude > 0.01 and away.Unit or -base.LookVector
			local last = i == #mine
			local push = (last and h.fall) and 3 or 1.6
			local p = ease("quartOut", math.clamp(dt / 0.35, 0, 1)) * push
			local feet = out.Position - Vector3.new(0, cast.r.hip, 0) + away * p
			local fall = 0
			if last and h.fall then fall = math.rad(82) * ease("quadIn", math.clamp((dt - 0.06) / 0.42, 0, 1)) end
			local axis = Vector3.yAxis:Cross(away)
			local tilt = fall > 0 and CFrame.fromAxisAngle(axis, fall) or CFrame.identity
			out = CFrame.new(feet) * tilt * CFrame.new(0, cast.r.hip, 0) * out.Rotation
			if dt < 0.22 then spark = { at = base.Position - away * 1.2 + Vector3.new(0, 0.8, 0), age = dt } end
			if dt < 0.07 then flash(cast.model, 0.15 + dt * 8) end
		end
	end
	return out, spark
end

local function sparks(s)
	local k = s.age / 0.22
	board(s.at, 1.5 + 9 * ease("quartOut", k), STAR, Color3.new(1, 1, 1), k ^ 0.6, 45 * k)
	board(s.at, 1 + 5 * ease("quadOut", k), GLOW, SOUL, 0.1 + 0.9 * k, 0)
	board(s.at, 2 + 12 * ease("quartOut", k), RING, SOUL, 0.35 + 0.65 * k, 0)
end

-- Gate rift: the game's own PortalRift, opened settled, then copied so it no longer runs on the game's
-- real-time loop, and slowed to film speed (one captured frame takes far longer than 1/30 s).
local rifts = {}
M.timeScale = 0.02
function M.openRift(ground, height, door)
	local PR = require(game.StarterPlayer.StarterPlayerScripts.Client.Systems.PortalRift)
	local hold = Instance.new("Folder")
	hold.Parent = workspace
	local handle = PR.open(ground, height, PR.getLook(door), true, hold)
	task.wait(6)
	local copy = handle.root:Clone()
	handle.destroy()
	hold:Destroy()
	copy.Name = "TrailerRift"
	copy.Parent = workspace
	local held, flowing = {}, {}
	for _, e in ipairs(copy:GetDescendants()) do
		if e:IsA("ParticleEmitter") then
			if e.Enabled and e.Rate > 0 then
				table.insert(flowing, e)
			elseif e.Lifetime.Min >= 5 then
				local keys = e.Transparency.Keypoints
				local steady = {}
				for i, key in ipairs(keys) do
					table.insert(steady, NumberSequenceKeypoint.new(key.Time, (i == 1 and keys[2]) and keys[2].Value or key.Value))
				end
				e.Transparency = NumberSequence.new(steady)
				e.Lifetime = NumberRange.new(200)
				table.insert(held, e)
			end
		end
	end
	table.insert(rifts, { root = copy, held = held, flowing = flowing })
	return #held, #flowing
end

function M.resetRifts()
	for _, r in ipairs(rifts) do
		for _, e in ipairs(r.held) do e:Clear() e.TimeScale = 1 e:Emit(1) end
		for _, e in ipairs(r.flowing) do e:Clear() e.TimeScale = 1 end
	end
	if #rifts > 0 then task.wait(2.5) end
	for _, r in ipairs(rifts) do
		for _, e in ipairs(r.held) do e.TimeScale = M.timeScale end
		for _, e in ipairs(r.flowing) do e.TimeScale = M.timeScale end
	end
end

local refs = {}
local function clipNamed(model, name)
	local own = model:FindFirstChild("AnimSaves") and model.AnimSaves:FindFirstChild(name)
	if own then return own end
	if refs[name] == nil then
		refs[name] = false
		local root = game.ServerStorage:FindFirstChild("TrailerAnimRefs")
		local found = root and root:FindFirstChild(name, true)
		if found and found:IsA("KeyframeSequence") then refs[name] = found end
	end
	return refs[name] or nil
end

-- Acts: timed clip changes per rig (attack, flinch, jump), each optionally lifting the body off its path.
local function actOf(def, rig, ct)
	local pick
	for _, a in ipairs(def.acts or {}) do
		if a.rig == rig and a.t <= ct and (not a["until"] or ct < a["until"]) then
			if not pick or a.t >= pick.t then pick = a end
		end
	end
	return pick
end

function M.frame(name, t, i)
	if i == 0 then M.resetRifts() end
	local def = sceneOf(name)
	if not def then return "no scene " .. tostring(name) end
	used, boardsUsed = 0, 0
	for _, h in pairs(highlights) do h.Enabled = false end
	local heroPos
	local casts = {}
	for _, c in ipairs(def.cast or {}) do
		local model = resolve(c.rig)
		if model then
			local entry = { rig = c.rig, model = model, clip = c.clip, start = c.start, path = c.path }
			table.insert(casts, entry)
			if model.Name == "Hero" then heroPos = pathAt(c.path, content(def, t)).Position end
		end
	end
	local ct = content(def, t)
	for _, c in ipairs(casts) do
		local base = pathAt(c.path, ct)
		if base.Position.Y > 250 then
			c.r = rigOf(c.model)
			local act = actOf(def, c.rig, ct)
			local ks = act and clipNamed(c.model, act.clip) or clipNamed(c.model, c.clip)
			local local_t = act and (ct - act.t) * (act.speed or 1) or ct - (c.start or 0)
			local pose = ks and poseAt(clipOf(ks), local_t) or {}
			local root, spark = base, nil
			if c.model.Name ~= "Hero" and heroPos then root, spark = react(def, c, base, heroPos, t) end
			for _, a in ipairs(def.acts or {}) do
				if a.rig == c.rig and a.fall then -- drop in from a.fall.h studs, landing at a.fall.land
					local k = math.clamp(ct / a.fall.land, 0, 1)
					root = root * CFrame.new(0, a.fall.h * (1 - k * k), a.fall.z or 0 * (1 - k))
					if ct >= a.fall.land and ct - a.fall.land < 0.3 then
						local age = (ct - a.fall.land) / 0.3
						board(base.Position - Vector3.new(0, 2.6, 0), 3 + 16 * ease("quartOut", age), RING, SOUL, 0.2 + 0.8 * age, 0)
						board(base.Position - Vector3.new(0, 2.2, 0), 2 + 8 * ease("quartOut", age), GLOW, Color3.new(1, 1, 1), 0.3 + 0.7 * age, 0)
					end
				end
			end
			local cf = solve(c.r, root, pose)
			cf[c.r.root] = base -- the root stays on Eclipse's path, so the scene's per-frame pivot leaves the body where it is
			place(cf)
			if spark then sparks(spark) end
			if c.model.Name == "Hero" then smear(def, c, c.r, t) end
		end
	end
	for k = used + 1, #wedges do wedges[k].Transparency = 1 end
	for k = boardsUsed + 1, #boards do boards[k].Enabled = false end
	return "ok"
end

-- Run once per capture (capture.setup_hook): the gate rift the trailer films, opened fresh at film speed.
function M.setup()
	for _, old in ipairs(workspace:GetChildren()) do
		if old.Name == "TrailerRift" then old:Destroy() end
	end
	table.clear(rifts)
	M.timeScale = 0.014
	local held, flowing = M.openRift(CFrame.new(222, 416.5, -150), 12, "portal_camp_s")
	return ("rift: %d held, %d flowing emitters"):format(held, flowing)
end

return M
