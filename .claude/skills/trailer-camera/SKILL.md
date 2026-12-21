---
name: trailer-camera
description: Make the camera of a Roblox trailer hit - fight cameras for Eclipse scenes (chase, cut on the swing, finisher, slow motion, kick per blow) planned with "trailer camera plan", and camera moves with zoom punches, hit-stop and motion blur on any shot through the shot field camera. Use when a combat shot feels flat, static or weightless, when building or fixing the camera of a scene, or when the user asks for more intense, dynamic or cinematic camera work.
---

# Trailer camera: make every blow land

Two layers. Use the first when the shot is an Eclipse scene, the second on any footage, both on the big hits.

| Layer | Where | What it can do |
|---|---|---|
| Scene camera | `camera.keys`, `time`, `events` of an Eclipse scene | real parallax: chase, orbit, new angles, slow motion |
| Shot camera | `camera:` on a shot in trailer.yaml | zoom punch, hold on the contact frame, tilt, whip, motion blur, on recorded gameplay too |

## 1. Find what is flat

`trailer camera check` reads every scene in the open place (or one name, or a `.json` of scenes). It names tripod shots, contacts the camera ignores, shakes too small to see, level horizons and contacts nobody cut on. Fix those before adding anything.

## 2. Plan the scene camera

```
trailer camera plan <scene> --hits 0.9,1.6:finisher --film 3.4 --preview
```

- Hits are scene seconds: read them off the clip (`trailer anim show <id>` gives `hit`, plus the clip's `start` in the scene). Powers: `light`, `heavy` (default), `finisher`. Without `--hits` it uses the times of the scene's own Impact, Shake, Kick and Flash events.
- The attacker is the first of the cast and the victim whoever stands nearest at the first hit. Say so when that is wrong: `--hero Hero --foe SpringGiant`.
- `--film` is the shot's length in the trailer. Slow motion makes a scene longer than its clock: without `--film` the printed yaml line gives the new length.
- It saves `<scene>_cam` and never touches the scene it read. Point the shot at the new name. `--force` replaces an earlier plan, `--side -1` films from the other side of the line, `--energy 0.6` calms it, `--dry` prints the scene without saving.
- With Studio open it measures the bodies, keeps the camera out of walls and ground, and picks the side with fewer walls. Read the `!` notes: each one is a moment to look at.

What it builds: chase behind the attacker (0.1 s late) → a new angle 0.12 s before each contact, always from one side of the line → low crash zoom and slow-motion walk-round on the finisher → fast pull back to a wide.

Then look: `preview_scene` with `at` on each contact, then once at full speed. The plan knows where bodies are, not what the pose looks like. Move an eye by hand when a limb or a weapon hides the face, and read `guide({name: "camera", topic: "combat"})` for the angles.

## 3. Shot camera

```yaml
- { id: clash, scene: hook_clash_cam, length: 4b, camera: { move: push, hits: [0.45, { at: 1.6, power: finisher }] } }
- { id: raid, source: file, file: assets/raid.mp4, from: 12, length: 3b, camera: whip }
```

- Moves: `still`, `handheld`, `push`, `pull`, `drift`, `tilt`, `crash` (arrives on the first hit), `whip` (into the shot, for a cut on action).
- `hits`: contacts in the shot, in seconds or beats (`1b`) from its start. Each one leans in, holds the contact frame (0.07 s heavy, 0.13 s finisher, given back within 0.45 s so later beats stay put), then kicks and rattles.
- `energy` 0.2-2 scales all of it. `stop: false` keeps the kicks without the holds: use it when the scene already slows down or freezes there.
- Drawn on a copy of the captured file (`shots/<id>.cam.mp4`), so changing it never films again: `trailer capture <id>`, then `trailer compose`. About 4 s of work per second of footage.
- It crops 6 % at rest and up to 40 % at the peak of a crash. Keep titles, health bars and faces off the edges.
- A scene that already has Kick events needs a gentle second layer: `energy: 0.5`, or no hits at all.

## Judgement

- One angle per idea. In a flurry, light hits share a shot; only the blow that changes the fight gets its own cut.
- Contrast sells the hit: something calm or wide before it, a wide with air after it.
- A kick on every contact is fine. Flash, impact frame and crash zoom are not: keep those for the film's few biggest blows (see trailer-edit).
- Test at full speed, small, with sound. If you cannot tell who hit whom, the camera is too close or cut too often, whatever its energy.
