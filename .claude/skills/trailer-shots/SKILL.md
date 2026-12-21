---
name: trailer-shots
description: Plan and build the footage for a Roblox trailer shot list - cinematic R6 scenes with the Eclipse Animator MCP (clips, camera, slow motion, impact, VFX cues) and real gameplay recordings - and wire each into trailer.yaml as scene/file shots with the right capture mode. Use when replacing placeholder shots, building a hook/climax/hero shot in Roblox Studio, or deciding realtime vs frame-by-frame capture.
---

# Trailer shots: Roblox Studio footage

Read the Eclipse MCP guides once per session before building: `guide({name: "cinematic"})` (topics beats, impact, scene), `guide({name: "camera", topic: "shot-design"})`, `guide({name: "r6"})` for R6 rigs, `guide({name: "vfx"})` for effects.

## Pick the source per shot

| Shot | Source | Why |
|---|---|---|
| Hook, climax, hero/CTA pose, slow-motion hit, character intro | `scene` (Eclipse) | Full control of camera, timing, grade, impact frames |
| Feature proof: real combat, UI, progression, crowds, maps | `file` (gameplay recording) | Honest, fast to get, shows the actual game |
| Not shot yet | `placeholder` | Times the edit before footage exists |

Gameplay recording tips: record at 1920×1080 60 fps with the Roblox UI hidden where possible; as the place owner, Shift+P gives a free camera in-game; record long takes and pick ranges with `from` + `length`; for multiplayer moments ask friends to play while you film.

## Build a scene for a shot

Pick or make the moves first with the trailer-animation skill: `trailer anim find` searches the user's packs, `trailer anim stage` copies clips into a rig's AnimSaves, and each clip's `hit` time tells you where to cut.

1. `list_rigs` → find or place the R6 rigs. Name scenes after the shot: `<segment>_<beat>` (e.g. `hook_clash`), so trailer.yaml reads `scene: hook_clash`.
2. Clips: `import_r6_kit` for stance/run/jab/hook/kick/dash/hit/land; `save_r6_animation` for signature moves; `smooth_r6_animation` if stiff. Put markers (`Hit`, `Land`) on contacts.
3. Plan the beat sheet (time · rig A · rig B · VFX · camera · treatment), then `save_scene` with `cast`, `path`, `camera.keys`, `time` and `events`. Use `look_at` on moving subjects; `cut: true` keys for new angles.
   For a fight, let `trailer camera plan <scene> --hits ...` write the camera, slow motion and kicks (trailer-camera skill), then adjust.
4. Check contacts with `preview_scene` `at:<time>`, then at full speed. Fix, `save_scene` with `overwrite: true`.
5. VFX on rigs: `list_vfx`, then `add_vfx_cues` on the clip markers.

Trailer recipes (adapt times to the music; one main accent per beat, ≤ 2 flashes/impacts per second):

| Recipe | Length | Build |
|---|---|---|
| Hook clash | 3–5 s | wide hold → dash (path) → cut mid-swing → contact: `time` rate 0.25 for ~0.2 s, `Flash` 2 frames, `Shake`, `Impact` 0.1 s → wide aftermath |
| Hero reveal | 4–6 s | low angle, slow push-in (`sineInOut`), `Letterbox` 0.11, warm `Grade`, idle → pose clip at the music hit |
| Ability showcase | 3–4 s per ability | medium 3/4 view, VFX cue on the cast marker, small shake on release |
| Boss intro | 5–7 s | high wide angle (scale), dolly toward the boss, cut to low close on the boss's face at the hit |
| Flyover | 6–10 s | camera-only scene: 3–4 keys along a spline over the map, `cubicInOut`, fov 60–70 |
| CTA background | 12–15 s | slow orbit around the hero, low contrast so the CTA text reads |

Framing numbers (from the Eclipse camera guide): keep the subject's head inside the middle 60 % of a 16:9 frame; outside a planned cut avoid jumps > 3 studs, 25° or 8° FOV in one frame; keep 0.3 studs of clearance from walls.

## Capture into the trailer

In trailer.yaml: `{ id, scene: <name>, from: <scene seconds>, length, capture }`.

| Capture | Speed | Use when |
|---|---|---|
| `realtime` (default) | real time | most shots; particles and physics run naturally. Needs Screen Recording permission for the terminal and `capture.crop` set to the Studio viewport (`trailer calibrate`). |
| `frames` | ~1 s per frame (a 5 s shot at 30 fps ≈ 2.5 min) | short hero shots that must be exact; `capture.motion_blur: true` doubles frames and blends them; a number from 2 to 8 shoots that many per frame for smoother blur. Particles may not match a held time: check the result. |

Lighting per shot: `lighting: <preset>` on a shot (or its segment) copies `ServerStorage.TrailerLighting.<preset>` onto Lighting before the capture. A preset's attributes are Lighting properties (ClockTime, Ambient, ExposureCompensation...) and its children are the Sky, Atmosphere and post effects to use. Use it when one scene file cuts between sets (street by day, graveyard at dusk) or when a close-up needs a brighter variant of the same look (`projects/the-gate-beneath` uses `gate_night` and `gate_night_close`).

Realtime sync: capture starts the scene 0.5 s before the shot (`from`) and lets it run 0.3 s past the end, then lines the recording up on the moment Studio leaves the scene and snaps to a camera cut within 3 frames; a cut that comes up to 4 frames early is covered by holding the last clean frame. `TRAILER_SYNC_DEBUG=1 trailer capture <id>` prints the view changes it found. Keep Studio in front and the mouse off the viewport while it records (hover outlines show up in the footage). The crop only needs to be 16:9 inside the viewport: a centred 16:9 crop of a wider viewport keeps the same vertical framing.

Before capturing: resize the Studio window so the viewport is 16:9, deselect everything, hide SpawnLocations and editor gizmos, close the Output panel overlay. `trailer capture <shot-or-segment-id>` captures only those; `--force` redoes them.

Slow motion: prefer the scene's `time` rates (keeps the camera smooth); both capture modes follow them, so `length` is seconds of film, not of the scene's clock. `rate` on a shot plays the scene at that speed in realtime mode, or slows a `file` shot in ffmpeg.
