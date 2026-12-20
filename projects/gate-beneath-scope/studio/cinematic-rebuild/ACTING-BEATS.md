# The Route Was Below
### The Gate Beneath · 24-second acted opening

**Scene:** A traveler pauses at Windfall to line up Grandpa's sketch with the view. It doesn't fit at eye level. The traveler notices the route below, chooses it, and takes the first step. End before we see where it leads. No dialogue, no HUD, no combat demo.

The objective is **find a way down**. Play the shift from purposeful to briefly uncertain to resolved, not "stand looking mysterious." One existing hero rig, one small prop, one verified Windfall set, four camera setups. The new scene is a trailer dramatization, not a claim that a scripted cutscene exists in the game.

## Canon and staging boundaries

- Checked the SE370 game's local `live` commit `254c552d1`. `src/content/Letters/ClueStorm.luau` says that a **tile from the Storm winch** carries Grandpa's sketch of Windfall from below, and the route starts at the west-edge Dock ledge. `src/content/Quests/GrandpaSketch.luau` names the destination `DockLedge`. The notebook is how the clue is documented; it isn't a canonical book pickup.
- Use the actual tile model if available. For rehearsal only, a plain small slate silhouette is sufficient. Do not fabricate readable marks or a book-page artwork; drop an insert that depends on markings the asset doesn't have.
- The landform route `DockBellFront → DockLedge` is named in `src/features/Landform/Shared/Paths.json`; the ledge node is **(-684.0, 291.2, 240.0)**. The camera team scouted an approach westward, cameras on the south side, with the descent on screen-right. This is a scene anchor, not permission to add geometry if the picture misses it.
- If the exact Dock ledge cannot be identified and seen from an actual playable set, frame a nearby real descent and leave it unnamed. No invented passage, portal behavior, relative map proximity, or set. No claim that the performer found the tile here.
- `ClueFarm.luau` ties a landing stitch and drawn arch to the route toward Ruin court; `ClueRuin.luau` establishes the Brute strikes on four and its back opens on beat three; `ClueDock.luau` names the S gate and describes what is learned there. These are later payoffs; don't reveal Grandpa behind the gate in the opener or show the game going beyond this chapter.

## In-Studio proof · 1920×804, 30 fps, 24.0 seconds

| Time | Performance | Camera / coverage |
| --- | --- | --- |
| **0:00–0:04 — Stop** | Enter frame left, already walking with a low-held tile. Eyes fixed ahead. Take the last step, plant the lead foot and let the chest carry just a little forward before settling. Don't snap upright or face camera. | **A / medium-wide.** One actual path, one foreground frame edge, Windfall beyond; stable camera. Use only the small handwritten **Sussy Studio** overlay during 0:00–0:01.5 over live-rendered action, no card or sound cue. |
| **0:04–0:08 — Test** | Raise the tile to mid-chest, tilt it toward the horizon, not toward the camera. Divide attention twice: tile, then the skyline. Hold the second look long enough to show the mismatch. | **B / tight three-quarter medium.** Eye to readable prop in the same frame; foreground hand stays on a consistent edge. Optional 12–18 frame insert taken on the same pose only if the real prop texture adds information. |
| **0:08–0:12 — Notice** | Eyes/head search ahead once. Stop. Lower the chin and look down camera-right; neck first, upper body follows a fraction later. Hold this look instead of reaching for the next gesture. Static Roblox face is fine; neck, shoulders and weight do the acting. | **B held.** Let the decision begin before showing the cause. End on the fixed eyeline, not a random cutaway. |
| **0:12–0:17 — Reveal** | No new action from the performer; the audience sees what caught the look. | **C / eyeline reverse.** Existing ground line leads down and away screen-right. Keep a bit of the near edge and the real lower path visible together: vertical separation must read. Reveal the route, not a flying establishing shot or a glowing object. |
| **0:17–0:24 — Commit** | Same lowered look, same grip at the cut back. Lower the tile, rotate toward that descent, commit weight to the forward foot and take one visible, planted step. Keep the destination out of view beyond the turn. | **D / medium side or three-quarter match.** Same side of the movement axis as A/B, no jump in body position. Cut after the weight lands and while the direction still reads. |

**Blocking marks:** A0 entry → A1 plant at safe stand-off from edge → A2 first step toward the confirmed path. Establish a single descent side in the scout; if mirrored by terrain, mirror all cameras and actor eyelines together. Camera B should see the tilt of both tile and head, and D should include the foot below the 2.39:1 crop line. Capture 12 frames of handles on either end of each setup. No flying camera, orbit, perpetual push, idle loop, nameplates, or public Studio edits.

**Sound:** Keep the studio lettering silent. Sparse acoustic piano only after the opening beat if it serves the pause. A nearly still pocket at 0:08–0:12; the string phrase answers *after* the landscape is readable. No synthetic reveal. Real wind on its own lane if useful. Only spot a step once filming confirms the material and a planted foot, and no paper Foley for a stone tile. Piano and bowed strings remain separate GarageBand tracks.

## Reference: what we actually checked

[CLOVER RPG – GAME TRAILER, posted by Hundred](https://www.youtube.com/watch?v=qcWRpr_GneU). The official YouTube storyboard sheets were examined at one frame per second, not full-motion playback or audio. Around 0:03–0:04 the warm interior includes a figure at frame edge; around 0:19–0:20 an architectural opening frames the visual point; around 0:37–0:40 a low actor pose and the purple source share the set. The useful lessons are scale changes, established sets, and preserving a reaction before the reveal. The four-shot staging above is our own; no borrowed footage, effects, timing or audio.

## How the opening earns a three-minute trailer

| Time | Dramatic job |
| --- | --- |
| **0:00–0:24** | Cold open: make the audience want to know why going down matters. Establish the tile and a choice with no lore card. |
| **0:24–0:58** | Show what the traveler has to follow. Use actual Windfall and the Farm stitch/arch clue to motivate the route; one airship or village shot earns its place by showing how the character gets somewhere. Don't turn this into a landmarks montage. |
| **0:58–1:43** | Pay off Grandpa's lesson with one uninterrupted Brute exchange: wait through the preparation, recognize the opening on three, make a deliberate move. Stage and capture the in-game action without HUD; don't pretend newly authored cinematic choreography is shipped gameplay. |
| **1:43–2:20** | Show the Storm winch clue and return to the same tile/eyeline from the opening. Reuse the composition, not the duration of the old shot; now the viewer knows what the route costs. |
| **2:20–2:48** | At the verified Dock ledge, turn the tile over and show only supported detail from the S-gate clue. Use the actual gate as the payoff without revealing Grandpa or showing a chapter-two descent. End on intent, not a win pose. |
| **2:48–3:00** | Plain title over a real plate, then let the acoustic chord decay. Hold the remaining question; no last-second blast. |

## Pass/fail before expanding production

1. With no sound, a fresh viewer can say, “They were looking for a route, saw something below, and chose to go there.”
2. Revealed path is actual game geometry; the actor's head turn, cutting axis, hand grip, and next step lead to that same place. No sliding, pinging pose jumps, clipping, debug overlays, gameplay controls or viewport borders.
3. The silhouette, glance and planted foot survive the 2.39:1 crop at 1920×804. If the tile cannot be read, tighten the hand/face relationship rather than add explaining text.
4. The opener shows a performed action in a real set. The old short clips are only references for what to remove: static spawn shot, overlays, and combat without a character objective.
