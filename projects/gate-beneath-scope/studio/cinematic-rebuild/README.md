# The Route Was Below: Eclipse authoring adapter

This offline conversion leaves the working Play-mode Reel and the game checkout untouched. It uses the same 24-second shot plan, sampled directly from the Camera Lock Reel, with camera eye, facing, ease, FOV and boundaries on Eclipse's scene clock.

| Artifact | Contents |
| --- | --- |
| `out/The Route Was Below - Windfall Edit - Camera Only.rbxlx` | A separate local Edit-mode place with Windfall's **actual terrain** and an already-saved Eclipse camera scene. |
| `out/DockLedge_TheRouteWasBelow_24s.rbxm` | A 24-second standard-R6 KeyframeSequence: native idle/stride mixed with the authored head, shoulder and hands. A free hand starts to stow the slate, hesitates, and relaxes before the first downhill step. No rig or slate asset is inside. |
| `out/animation-tracks.json` | Offline actor-root and original-slate binding tracks; standard R6 grip is an approximation until fitted on the actual rig. |
| `out/verification.json` | Source and terrain digests, native voxel counts, shot starts, and the unbound roles. |

## See the camera in one existing Studio window

Save any unsaved work in that window before changing files. Open this **separate** file in its Edit mode only; don't publish. **Plugins → AI Status → Scenes → The Route Was Below → Play** shows the camera over real Windfall. It does not claim to show a finished character take. No dummy, stand-in terrain, camera helper blocks or review overlays were added. The Eclipse editor viewport does not guarantee a 2.39 crop at every window aspect; frame for 2.39 when capturing rather than burning bars into the file.

For a timed preview through Eclipse MCP, match the window using `list_studio_sessions` and the full ID in **AI Status**, then use `preview_scene({studio: ID, name: "The Route Was Below", at: 12.6})` or a 0–24 play range. Same-window mode matters: Eclipse ScenePlayer explicitly requires **Edit** mode, not Play.

## Bind the real cast and tile when available

1. The base live place has no saved actor. Bring the actual clothed R6 actor into this copy, and put the imported `.rbxm` KeyframeSequence under that actor's `AnimSaves`. Confirm the real rig in `list_rigs({studio: ID})`. The existing runtime clone is not an edit-mode rig.
2. If you have the actual Storm-winch slate, put it in the same place and note its full Workspace path. The ledge SkillShard and the StormWinch marker are **not** the slate. Omit the prop binding if the actual tile model isn't available.
3. Generate, inspect, and only then submit the Eclipse `save_scene` arguments with the **same** explicit Studio session. The helper never sends a command; generated arguments have `overwrite:false` and `preview:false`.

```sh
python3 bind-scene.py --studio 'FULL_EXISTING_STUDIO_ID' \
  --rig 'ACTUAL_RIG_ID_OR_WORKSPACE_PATH'
# Add --tile 'ACTUAL_SLATE_WORKSPACE_PATH' only if that asset exists.
```

Use `at: 5.8`, `10.2`, `13.5`, and `19.2` for grip, eye line, the ledge, and the free-hand hesitation. Validate hand-to-tile fit, feet on the sloped terrain, foreground occlusion, and scoped framing on the actual actor before capturing. No timed contact or apparel delivery is claimed without that check.

## Provenance and verification

The native map groups and remaining original place instances came from the real local live build, not a mock set. The committed `254c552d1` LF1 data was SHA-verified, converted to the native Terrain SmoothGrid format used by the team's unpacker, and read back against **all 1,040 original runs (34,078,720 cells including air)**. The saved map has the original DockLedge marker at X −684/Z 240. Runtime-populated props, material appearance subject to Roblox asset access, avatar details and exact smooth-terrain contact were not simulated offline. Three staging heights are native voxel estimates; the Dock Ledge height comes from the actual Studio ray diagnostic. Rebuild with `--marks` if exact Studio terrain ray readbacks are available.

Run `PYTHONDONTWRITEBYTECODE=1 python3 test_adapter.py` from this directory for terrain integrity, 24-second bounds, five shot starts (four internal cuts), body frames, timing, and explicit binding checks. Original team sources are read through `git show`; `build.py` writes only to its output folder. No Studio session was started to make this adapter.
