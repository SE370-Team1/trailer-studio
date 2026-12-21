---
name: trailer-animation
description: Animate R6 characters for a Roblox trailer the way game-dev-studio does it - reference clips from the user's own .rbxm packs measured into a catalog (trailer anim), key poses owned by the user, pacing owned by the agent, several takes picked by eye, self-checks and an originality guard - then cast the clips in Eclipse scenes and cut on their hit frames. Use when a trailer shot needs a fight, a move, a pose or a reaction; when choosing which pack clip to show; when an R6 animation looks stiff, floaty or weak; when importing a new animation pack; or when posed rigs freeze or stand still in a frames capture (frame-hook driver).
---

# Trailer animation (R6)

The method comes from game-dev-studio (zAcherttp, MIT): a clip is a story of key poses plus pacing, the pacing is measured from accepted clips rather than guessed, the agent looks at what it made before a person does, and nothing is traced 1:1 from a reference. Eclipse Animator MCP does the posing and playback; `trailer anim` holds the references. Read Eclipse's `guide({name: "r6"})` once per session.

## 1. References first

The user's packs live in `refs/anim/` (git-ignored: they are paid BuiltByBit assets; never commit, upload or paste their files). `refs/anim/CATALOG.md` lists every clip with its timing.

```bash
node bin/trailer.js anim import "<pack>.rbxm"           # once per pack (needs lune: rokit install)
node bin/trailer.js anim find slash --max 1 --tag strike  # words + filters: --tag --pack --max --min
node bin/trailer.js anim show soul-sword/lightattack1     # wind-up, hit, recover, holds, markers, speed strip
node bin/trailer.js anim style --tag strike               # medians: the house timing
node bin/trailer.js anim stage <id...> --rig Hero         # copy clips to Workspace.Hero.AnimSaves (Studio open)
```

Tags: strike, block, dash, reaction, locomotion, cast, emote, finisher, pair. The speed strip is the body's fastest limb over the clip: blank = a hold, `@` = the hit. The measured hit agrees with the packs' own Hit markers (79 of 105 clips within 0.1 s, median 0.03 s), so trust `hit` for cut timing.

Loaded now (4 packs, 416 clips): `mma` (boxing, muay thai, sumo, grabs as User/Victim pairs), `monster-slayer` (greatblade, hunter, claw; Attacker/Target pairs), `soul-sword` (sword combos, parries, criticals, abilities), `movement` (run, roll, slide, vault, land).

**Honesty rule (trailer):** a trailer shows the real game. If the game uses a pack clip, stage that clip, don't re-animate it. A bespoke clip is for cinematic-only beats (hero intro, CTA pose) and must not suggest a move the game doesn't have.

## 2. Who owns what

- **The user owns the story and the key poses**: what happens, in what order, what it means (`push → hit → hold → recover`). Ask for it, or propose it in words and get a yes before posing.
- **The agent owns the pacing**: timing, spacing, arcs, overlap, weight, settle.

## 3. A key is a description, not a list of edits

Each key states what is true at that moment, per part (Torso, Head, arms, legs, HumanoidRootPart), in absolute numbers. Writing it again replaces it; order of writing never matters. Relative nudges ("raise the arm a bit") become absolute values before they are saved. When a pose can't be reached (a foot through the floor, a limb past its range), report what gave way instead of silently bending something else.

## 4. Beats and spacing words

Beats: **push** (anticipation), **contact/hit**, **hold**, **recover**, **settle**. Anchor timing to beats, not seconds, so a retime keeps the motion.

| Word | Means | Eclipse easing |
|---|---|---|
| slow-out | leaves slow, arrives fast (into a hit) | Cubic In |
| slow-in | leaves fast, arrives slow (into a hold) | Cubic Out |
| slow-both | eased both ends | Cubic InOut |
| linear | even | Linear |
| step | holds then jumps | Constant |
| snap | 1-2 frame span, Linear | Linear, span ≤ 0.033 s |

## 5. Pace from the data

Take numbers from `anim style` for the move's tag, not from taste. Measured across the loaded packs: strikes ≈ 1.0 s long with the fast run into the hit ≈ 0.13 s and the body settled ≈ 0.1 s after; dashes ≈ 0.58 s with 0.2 s recovery; locomotion cycles ≈ 1 s with no single hit. The hit is 4-5x the clip's median speed in strikes; under 2x reads as floaty. For trailer camera work add what video needs on top: hit-stop and holds by weight (§6), and slow motion through scene `time` rates rather than slower keys.

## 6. Trailer rules for R6

Frames at 30 fps. Numbers marked *(default)* are craft defaults, not sourced (sources: `docs/trailer-playbook.md`). They sit on top of the measured house timing in §5: use `anim style` for the clip's own pacing, these for what reads on screen in a trailer.

| Rule | Number | Why |
|---|---|---|
| Anticipation before every big action, against the direction of the move | 4–8 frames *(default)* | the eye needs the wind-up to read the hit |
| Hit pose held | ≥ 3 frames *(default)* | shorter vanishes on a phone |
| Hit-stop (attacker and target freeze, small shake that decays) | light 3, heavy 6–8, finisher ≤ 15 frames *(default)*; longer for stronger hits | the freeze sells weight (Sakurai; Smash uses ~0.1 s base, capped at 0.5 s) |
| Follow-through, then settle | ≥ 6 frames *(default)* | a move that stops dead reads as a pose swap |
| Crossfade into an attack clip | ≤ 0.1 s (3 frames) *(default)* | a long fade eats the anticipation frames |
| Torso turns | counter-rotate arms and legs | in R6, turning the Torso drags the limbs with it |
| Twinning | no mirrored left/right keys | symmetric poses look stiff |
| Silhouette | the hit pose reads as a black silhouette at 320×180, limbs apart from the torso *(default)* | R6 has no elbows or knees; readability comes from the outline |
| Exaggerate | push shoulder and hip angles 30–60° at 3/4 view; lean the Torso for weight *(default)* | realistic amounts look weak on screen |
| Secondary motion | hair, cape, accessories 2–4 frames behind the body *(default)* | overlap makes it alive |
| Background rigs | never frozen: an idle or breathing loop at minimum, phase-offset per rig | a statue in the back of a fight shot reads as a bug |
| Same as the game | moves look like the game's own (rig, speed, moves) | §1 honesty rule; the Roblox preview must not misrepresent gameplay |

Where each one lives in a shot: the beat sheet in trailer-shots names the clip, its hit time and the hit-stop per rig. When the cut lands on a hit, start the shot 6–12 frames before contact (trailer-shots → Camera).

Silhouette test: in Studio, add a `Highlight` to the rig (FillColor black, FillTransparency 0, OutlineTransparency 1), `preview_scene({at: <hit>})`, `capture_screenshot`, and look at it scaled to 320×180. Remove the Highlight after.

## 7. Several takes, picked by eye

Same key poses, different pacing: write **heavy** (longer push, harder slow-out, longer hold), **snappy** (short push, snap into hit) and **floaty** (slow-both, long settle) as drafts (`draft: true`, then `save_animation_draft`). Preview each and let the user pick; the pick sets the style for the rest of the trailer.

## 8. Look at it before showing it

After every save: fix Eclipse's audit notes, then grab frames with `preview_scene({at})` + `capture_screenshot` at the push start, the hit, and the settle (a pose sheet). Check, with game-dev-studio's limits:

- floor: no part below the floor by more than 0.1 stud; no unintended float over 0.15 stud;
- pops: a turn over 150° between frames, or over 90° between neighbouring keys, outside the hit;
- speed: limbs over 1500°/s or 30 studs/s outside the hit frames;
- slide: a planted foot moving more than 1.5 studs/s; a limb sliding out of its socket more than 0.05 stud unless it is a deliberate slide;
- readability: the hit pose reads as a silhouette from the shot's camera.

## 9. Originality guard

A new clip must not be a retouched pack clip. Export it (robloxstudio `export_rbxm` on `Workspace.<Rig>.AnimSaves.<clip>`) and run `node bin/trailer.js anim nearest <file.rbxm>`: under 8° mean per part means it is a copy; change the poses, not only the timing. Using a pack clip as itself, staged, is fine within the pack's licence (the user's BuiltByBit EULA); claiming it as new work is not.

## 10. Into the trailer

- **Paired clips** (`- Attacker`/`- Target`, `User`/`Victim`): cast both in one `save_scene` at the same `start`, on two rigs facing each other; tune spacing in the scene, not in the clips.
- **Cut on the hit**: to land a hit on beat `B` (seconds), start the clip at `B - hit / rate` on the scene clock; put Eclipse `Impact`/`Flash`/`Shake` events and the trailer's `sfx` at the same time.
- **Cut points**: cut inside holds (blank stretches of the strip) or right on the hit; never mid wind-up.
- **Combos for a montage**: chain clips whose strips end and start calm; 3-4 hits per 2 beats reads clearly at 120 bpm.

## 11. In a frames capture: the frame-hook driver

In frames mode, Eclipse's own playback can freeze poses (the plugin leaks AnimationTracks), and in Edit mode `Motor6D.Transform` doesn't move parts. So poses come from a project driver run on every held frame (`capture.frame_hook`; setup and example in trailer-shots → Frames capture in practice; example file `projects/gate-beneath-60/studio/TrailerDriver.luau`). The driver samples each cast rig's AnimSaves clip and places the parts by forward kinematics. The rules above then map like this:

| Rule | In the driver (example) |
|---|---|
| Background rigs never frozen | every cast entry has a `clip` (an idle loop at minimum); a rig without one stands still. Different `start` offsets put crowd loops out of phase |
| Anticipation, short crossfade into the attack | a clip change is an `act` (`{ rig, t, clip, speed, until }`) and switches instantly, with no blend: start the attack act from a stance that matches the outgoing pose, and start it early enough that its own wind-up plays (act `t` = hit time − the clip's `hit` / speed) |
| Hit-stop | a scene `time` key with a very low rate for 3–8 frames around contact: the driver samples clips at content time, so the poses hold. Reactions and smears in the example run on the raw scene clock, so check they stay in step |
| Hit reaction | `hits` (`{ rig, t, fall }`) push the target away from the hero (1.6 studs, 3 on a killing blow), flash it and throw sparks; `fall: true` on the last hit topples it |
| Follow-through | let the attack clip finish before the next act; don't cut the act at the contact |

`acts` and `hits` are the example project's own fields in `studio/trailer-scenes.json`, not Eclipse fields. A new project copies the pattern and keeps its driver in `studio/` (installed by `capture.modules`), never only in the place.

Check after capture: capture warns when a finished shot "barely moves"; also look at the pose sheet (§8) from captured frames at the push start, the hit and the settle.
