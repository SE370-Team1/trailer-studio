# Windfall R6 rehearsal (local backup)

Use only in a separate local Edit-mode copy after finishing any save dialogs or unsaved work. This is a 24-second **Eclipse Animator** rehearsal, not a captured player outfit, final in-game build, or new render.

1. Open `out/The Route Was Below - Windfall Edit - R6 Rehearsal.rbxlx` in the one intended Studio Edit window.
2. **Plugins → AI Status → Scenes → The Route Was Below - R6 Rehearsal → Play**. The original `The Route Was Below` camera-only scene remains available separately.
3. Check 5.8s (slate), 10.2s (gaze), 13.5s (DockLedge), and 19.2s (hesitation). Then preview 0–24s with the same selected Studio session. Do not publish this rehearsal.

The camera, game map, terrain, actor-root path, and all 721 animation keys are inherited without changing the earlier camera-only file. The only cast is an offline R6 reconstruction: the existing local mechanical joint set, the exact five native limb meshes and SmoothPlastic neutral RGB 163/162/165 from SE370's source, and an approximate stock head/face. The native player gets per-account body colors at runtime; the existing small playtest still shows blue and white, so this is **not** that player. The plain unlettered slate follows the saved right-arm motion and is visibly labeled as a rehearsal proxy in the Explorer; it is not Grandpa's original tile or the DockLedge SkillShard.

No engine session was opened to build this. The animation and slate clocks pass the actual Eclipse scene validator, but note that face readability, lighting, foot contact, 2.39 framing, and final grip still need visual QC in Studio. The earlier Camera Lock reel remains unchanged for reference.

```sh
# Rebuild with or without the openly labeled proxy, in a fresh local directory.
PYTHONDONTWRITEBYTECODE=1 python3 build.py --out /path/to/new/rehearsal
PYTHONDONTWRITEBYTECODE=1 python3 build.py --body-only --out /path/to/new/rehearsal-body-only
```
