---
name: trailer-shots
description: Plan, build and capture the footage for a Roblox trailer shot list - a mandatory per-shot beat sheet (every rig, VFX, camera, hit time), cinematic R6 scenes with the Eclipse Animator MCP (clips, camera, slow motion, impact, VFX cues), real gameplay recordings, and frame-by-frame capture in practice (hooks, project Luau modules, FK driver, resume, still-shot warnings) - wired into trailer.yaml as scene/file shots. Use when replacing placeholder shots, building a hook/climax/hero shot in Roblox Studio, writing a shot's action and hit, choosing realtime vs frame-by-frame capture, or when captured characters stand still or frames come out wrong.
---

# Trailer shots: Roblox Studio footage

Read the Eclipse MCP guides once per session before building: `guide({name: "cinematic"})` (topics beats, impact, scene), `guide({name: "camera", topic: "shot-design"})`, `guide({name: "r6"})` for R6 rigs, `guide({name: "vfx"})` for effects. Numbers marked *(default)* are craft defaults, not sourced; sources are in `docs/trailer-playbook.md`.

## Pick the source per shot

| Shot | Source | Why |
|---|---|---|
| Hook, climax, hero/CTA pose, slow-motion hit, character intro | `scene` (Eclipse) | Full control of camera, timing, grade, impact frames |
| Feature proof: real combat, UI, progression, crowds, maps | `file` (gameplay recording) | Honest, fast to get, shows the actual game |
| Not shot yet | `placeholder` | Times the edit before footage exists |

Honesty: shots from the player's camera read as more honest than free-camera shots the game can't produce, and pretty places alone don't sell a game. Every film needs some gameplay-camera shots of the player doing something; a `gameplay`-type film is mostly made of them (≥ 70 % of the runtime *(default)*). A shot whose staging the live game cannot produce (Blender, an effect or a move the game doesn't have, a debug camera inside a wall) gets `in_game: false`; the Roblox gameplay preview uses none of them (rules in roblox-trailer → Deliverables).

Gameplay recording tips: record at 1920×1080 60 fps; as the place owner, Shift+P gives a free camera in a playtest (lower its stiffness for eased moves); Ctrl/⌘+Shift+G / C / B / N hide CoreGui, ScreenGuis, BillboardGuis and nameplates; the top-left Roblox icon can stay visible, so crop ≥ 64 px or frame around it. Keep the HUD only when it makes the shot's idea clearer. Record long takes and pick ranges with `from` + `length`; for multiplayer moments ask friends to play while you film.

## Beat sheet first (mandatory)

Before any `save_scene`, write a beat sheet for the shot and show it to the user with the shot list. A scene without one is how the first cut of gate-beneath-60 ended up with characters standing still, no kills and no VFX.

Rules:
1. **Every rig in frame** has a line per beat: idle or locomotion (idle, walk, run, jump) for rigs that aren't acting, attack / kill / reaction for rigs that are, each with clip names and scene times.
2. **Every hit has a reaction**: the target flinches, is knocked back or falls on the same frame; a kill reads as a kill.
3. **VFX** per beat: smear, sparks, dust, impact, flash (Eclipse `add_vfx_cues` or the frame-hook driver), with times.
4. **One camera move** per shot, with its easing and times (rules under Camera below).
5. **The hit time**: the one moment the shot is about. Start the shot 6–12 frames before it *(default)* and never cut into a strike after it lands.
6. **Nothing stands still** unless the shot is about stillness, and then it breathes: idle/breathing loop, hair or cloth, particles drifting, a slow push-in.
7. Background rigs get an idle loop at different start offsets, so a crowd doesn't move in unison. Frame counts for anticipation, hit-stop and follow-through: trailer-animation §6.

Template (times on the scene clock; `hit` in the yaml counts from the shot's `from`):

```text
shot fight_3 · scene gb60_f3 · from 0.0 · 4b (3.0 s at 80 bpm) · hit 2b (1.5 s)
t     | Hero                         | SpringA (target)            | SpringB (bg)        | VFX                 | Camera
0.00  | soul-sword/stance → run      | gameidle, turns to hero     | gameidle (offset .4)| dust at feet        | MS 3/4, truck left, sineInOut 0.0–1.2
1.10  | lightattack1 starts (hit +.4)| guard up                    | steps back          | —                   | push in 0.5 stud, quartOut
1.50  | contact, hit-stop 4 frames   | flinch + knockback 1.6 stud | flinch small        | smear, sparks, Impact 0.1 s | shake 0.2 s, ≤ 1.5°
2.20  | follow-through → stance      | stagger, falls (kill)       | gameidle            | dust on the fall    | hold
```

Then the shot in trailer.yaml carries the summary:

```yaml
- { id: fight_3, source: scene, scene: gb60_f3, from: 0, length: 4b, capture: frames, hit: 2b,
    action: "Hero run into LightAttack1 on SpringA; SpringA flinch, knockback, falls; SpringB idle + steps back; smear, sparks, dust" }
```

`validate` warns about scene shots without `action`; `hit` drives the hook check and lines SFX up (roblox-trailer → Sound).

## Build a scene for a shot

Pick or make the moves first with the trailer-animation skill: `trailer anim find` searches the user's packs, `trailer anim stage` copies clips into a rig's AnimSaves, and each clip's `hit` time tells you where to cut.

1. `list_rigs` → find or place the R6 rigs. Name scenes after the shot: `<segment>_<beat>` (e.g. `hook_clash`), so trailer.yaml reads `scene: hook_clash`.
2. Clips: `import_r6_kit` for stance/run/jab/hook/kick/dash/hit/land; `save_r6_animation` for signature moves; `smooth_r6_animation` if stiff. Put markers (`Hit`, `Land`) on contacts.
3. From the beat sheet, `save_scene` with `cast`, `path`, `camera.keys`, `time` and `events`. Use `look_at` on moving subjects; `cut: true` keys for new angles. Give the scene ≥ 1 s *(default)* of lead-in before the shot's `from` (see Warm-up).
   For a fight, let `trailer camera plan <scene> --hits ...` write the camera, slow motion and kicks (trailer-camera skill), then adjust.
4. Check contacts with `preview_scene` `at:<time>`, then at full speed. Fix, `save_scene` with `overwrite: true`.
5. VFX on rigs: `list_vfx`, then `add_vfx_cues` on the clip markers.
6. `trailer backup`, and ask the user to save the place (the MCP can't).

Trailer recipes (adapt times to the music; one main accent per beat, ≤ 2 flashes/impacts per second):

| Recipe | Length | Build |
|---|---|---|
| Hook clash | 3–5 s | wide hold → dash (path) → cut mid-swing → contact: `time` rate 0.25 for ~0.2 s, `Flash` 2 frames, `Shake`, `Impact` 0.1 s → wide aftermath |
| Hero reveal | 4–6 s | low angle, slow push-in (`sineInOut`), `Letterbox` 0.11, warm `Grade`, idle → pose clip at the music hit |
| Ability showcase | 3–4 s per ability | medium 3/4 view, VFX cue on the cast marker, small shake on release |
| Boss intro | 5–7 s | high wide angle (scale), dolly toward the boss, cut to low close on the boss's face at the hit |
| Flyover | 6–10 s | camera-only scene: 3–4 keys along a spline over the map, `cubicInOut`, fov 60–70; still put life in it (players, creatures, particles) |
| CTA background | 12–15 s | slow orbit around the hero, low contrast so the CTA text reads |

## Camera

| Rule | Number |
|---|---|
| Subject's head | inside the middle 60 % of a 16:9 frame (Eclipse camera guide) |
| No accidental jumps | outside a planned cut, ≤ 3 studs, 25° or 8° FOV per frame (Eclipse camera guide); 0.3 studs clearance from walls |
| Ease in and out | ≥ 12 frames at each end *(default)*; Sine or Quad InOut for beauty moves, Quart/Expo Out into an impact |
| Move or cut | a move lasts ≥ 1.0 s, otherwise make it a hard cut *(default)* |
| Speed | ≤ about 1 screen width per second, except a whip pan *(default)* |
| FOV | 70 for gameplay-like shots, 30–50 hero close-ups, 80–90 scale wides *(default)* |
| Shake | ≤ 1.5°, ≤ 0.3 s, decaying, on impacts only *(default)* |
| Impact shots | start 6–12 frames before contact *(default)*; never cut into a strike after it lands |

## Capture into the trailer

In trailer.yaml: `{ id, scene: <name>, from: <scene seconds>, length, capture, action, hit }`.

| Capture | Speed | Use when |
|---|---|---|
| `realtime` (default) | real time | most shots, and anything that should look like gameplay; particles and physics run naturally. Needs Screen Recording permission for the terminal, Studio in front, and `capture.crop` set to the Studio viewport (`trailer calibrate`). |
| `frames` | about 3 s per frame with a frame hook (measured: a 90-frame shot ≈ 4.5 min; a 60 s film of about 1,500 frames ≈ 75 min) | hero shots that must be exact, and scenes posed by a frame-hook driver; `capture.motion_blur: true` doubles frames and blends them; a number from 2 to 8 shoots that many per frame for smoother blur. |

Capture rules:
- **Warm-up** *(default)*: streaming, LOD, particles and physics need time to settle. Put ≥ 1 s (30 frames) of scene before `from`; realtime capture also pre-rolls 0.5 s. In frames mode, prime particles and driver state in `setup_hook` or at frame `{i} == 0` (the example driver re-emits its rift there).
- **Hide UI**: no selection, gizmos, SpawnLocations, Output overlay, nameplates or ScreenGuis in frame, unless a gameplay shot keeps the real HUD on purpose.
- Graphics: Studio Editor Quality 21, Mesh Detail Level00; in a playtest, Graphics Mode Manual at maximum.
- Capture each shot so it can feed more than one deliverable: keep the subject near the centre so a 9:16 re-frame is possible.

Lighting per shot: `lighting: <preset>` on a shot (or its segment) copies `ServerStorage.TrailerLighting.<preset>` onto Lighting before the capture. A preset's attributes are Lighting properties (ClockTime, Ambient, ExposureCompensation...) and its children are the Sky, Atmosphere and post effects to use. Use it when one scene file cuts between sets (street by day, graveyard at dusk) or when a close-up needs a brighter variant of the same look (`projects/the-gate-beneath` uses `gate_night` and `gate_night_close`).

Realtime sync: capture starts the scene 0.5 s before the shot (`from`) and lets it run 0.3 s past the end, then lines the recording up on the moment Studio leaves the scene and snaps to a camera cut within 3 frames; a cut that comes up to 4 frames early is covered by holding the last clean frame. `TRAILER_SYNC_DEBUG=1 trailer capture <id>` prints the view changes it found. Keep Studio in front and the mouse off the viewport while it records (hover outlines show up in the footage). The crop only needs to be 16:9 inside the viewport: a centred 16:9 crop of a wider viewport keeps the same vertical framing.

Before capturing: resize the Studio window so the viewport is 16:9 (or wider, with a centred 16:9 crop), deselect everything, hide SpawnLocations and editor gizmos, close the Output panel overlay. `trailer capture <shot-or-segment-id>` captures only those; `--force` redoes them.

Slow motion: prefer the scene's `time` rates (keeps the camera smooth); both capture modes follow them, so `length` is seconds of film, not of the scene's clock. `rate` on a shot plays the scene at that speed in realtime mode, or slows a `file` shot in ffmpeg.

## Frames capture in practice

What happens per frame: Eclipse holds the scene at the frame's time (`preview_scene`, `capture.hold_s` long), capture waits `settle_ms`, runs `frame_hook` and waits `hook_settle_ms`, then screenshots the viewport (`full_size: true` for the full-size viewport) and crops it.

Before the run (per capture run, not per shot):
1. **Backup**: `trailer backup` runs automatically (`capture.backup: true`): `studio/scenes.json` (every Eclipse scene, safe to commit) and `studio/backup-<stamp>/*.rbxm` (Trailer*/Eclipse* folders in ServerStorage, the project modules, every cast rig; git-ignored; newest 5 kept). Then remind the user to save the place.
2. **Modules**: each `capture.modules` entry is installed as `ServerStorage.<name>` (a ModuleScript from `file`, with a StringValue child per `values` entry). It is skipped when unchanged (`TrailerHash` attribute), so state a module keeps survives a second run. Keep all Studio-side code here, in `studio/*.luau`: a driver that lives only in the place is lost when Studio quits unsaved.
3. **Setup hook**: `capture.setup_hook` runs once after the modules (open a rift, reset props, prime emitters).

The hook text gets `{scene}` (scene name), `{t}` (film time from the start of the scene: apply the scene's `time` rates yourself, as the example driver does) and `{i}` (frame index) filled in. Module code, hooks, `full_size` and `settle_ms` are part of the shot's cache key, so changing the driver recaptures the frames shots that use it.

Known Studio behaviour and what to do:

| Fact | Do |
|---|---|
| Frames mode takes about 3 s per frame with a hook | plan the run; capture a segment at a time; tell the user the time |
| Studio may sit behind other windows but must not be minimized | leave it open, unminimized, no modal dialog; don't quit Studio during a run |
| Runs are resumable: frames are kept per shot key, each frame is tried `capture.retries` times (3), other shots go on after a failure, the remaining Studio shots are skipped once Studio fails | fix the cause and run `trailer capture` again; it continues where it stopped |
| Eclipse puts the editor camera back when a hold ends | a frame that took longer than `capture.hold_s` (30) is retaken; raise `hold_s` if it keeps happening |
| The Eclipse plugin can leak AnimationTracks, so frame-by-frame poses freeze | don't rely on Eclipse playback for poses in frames mode; drive them in a frame hook (below). Capture warns when a finished shot "barely moves" |
| In Edit mode, `Motor6D.Transform` does not move parts | pose rigs by forward kinematics in a frame-hook module |
| Particles render in Edit mode only with `Camera.CameraType = Scriptable` | set it in the setup or frame hook before relying on emitters |

**FK driver pattern** (example: `projects/gate-beneath-60/studio/TrailerDriver.luau`, installed with `values: { Scenes: studio/trailer-scenes.json }`): `frame(scene, t, i)` reads the scene definition from the `Scenes` StringValue, finds each cast rig's clip in its `AnimSaves`, samples the KeyframeSequence at the scene's content time (scene `time` rates applied), disables the rig's Motor6Ds and sets every part's CFrame by walking the joints from the root (`C0 * pose * C1:Inverse()`), with the root kept on the Eclipse path. On top it draws the sword smear, the targets' hit reactions and sparks, and steps the rift. `setup()` resets the effects; `release()` turns the Motor6Ds back on. Its `acts` (timed clip changes per rig) and `hits` (reaction times per target) are the project's own fields in `trailer-scenes.json`, not Eclipse fields. Copy the pattern for a new project; the animation rules it must respect are in trailer-animation.

After the run, read capture's output (what each warning means and what to do: roblox-trailer → Capture), and look at a few frames of each shot before composing.
