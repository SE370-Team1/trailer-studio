# The Route Was Below

A 24-second acted cold open, using Windfall from the local `live` build `254c552d1` and the game's real R6 player render model. The story borrows the later Chapter 1 clue: a slate sketch points to Windfall's west Dock Ledge. This is a staged cold open, not unmodified gameplay or the game's canonical opening. The hand-held slate is an unlettered temporary performance prop, not an in-game pickup model.

## Preview

Open **the Camera Lock RBXL** in Roblox Studio and press **Play** solo. Watch Output for `[DockLedge Reel] READY`. Eight seconds later the native Reel rolls. It hides the game's screens and floating UI, plays a 2.39:1 take with the intended real-map eyeline, then restores the view and lighting. The alternate build without Camera Lock was a diagnostic, not a capture candidate. There are no attacks or spawned actors.

To repeat in the client Command Bar: `workspace:SetAttribute("TrailerDockReelTake", time())`. Set the Boolean Workspace attribute `TrailerDockReelAuto=false` before Play to disable automatic rolling.

| Time | Beat |
| --- | --- |
| 0–4 | Windfall wide: the player walks to the overlook, plants their feet, and gathers their weight. |
| 4–8 | Over the shoulder: the player raises and studies the slate. |
| 8–12 | Face: the eyes/head lead down toward the west. The shoulders follow. |
| 12–17 | Eyeline cut to the real Dock Ledge and the downhill route. |
| 17–24 | Return to medium: the player lowers the slate, shifts and commits to a step. |

The Output records `CUT`, `FRAME` (safe crop, subject depth and FOV) and `END`. A positive frame check verifies the intended focal point, not the entire actor or unobstructed sightline, so review the clips before a final cut.

The map, existing avatar appearance, combat and original live server code are unmodified. No audio was generated and no Roblox publishing was performed.
