# Gateward field set

Original, trailer-only R6 costume for *The Gate Beneath*. The small broken-arch mark on the breast and hand-set bronze pins identify this set. Front plates and the helmet's open eye line remain readable without decals. Nothing was copied from a catalog or published. Materials are solid PBR factors; no image maps or code-synthesized textures are required.

- **Gateward_atelier.blend**: editable beveled geometry grouped into cuirass, sallet, and a separate studio lighting collection.
- **Gateward_Cuirass.glb** and **Gateward_Sallet.glb**: independent wearable models. The exports contain meshes and PBR materials only; no camera, lights, mannequin or animation.
- **Gateward_portrait.png**: three-quarter Blender studio view, not an in-game screenshot.
- **QA.json**: export-specific content hashes, mesh and triangle counts, material names, and assembled dimensions.
- **build_gateward.py**, **verify.py**: local authoring source and independent binary glTF checks.

## Rehearsal use

Cuirass pivot is the center of a nominal R6 Torso (2 wide × 2 high × 1 deep); helmet pivot is at the Head center. Blender faces −Y; glTF uses Y-up/+Z forward. Regard exported units as studs for the local rehearsal rather than physical meters; match width using QA.json instead of relying on an importer's unit default. Seat the shells above the original body to preserve its joints. Stock head avatars may need separate scale tuning; use a fitted/rounded R6 head rather than an unmodified cuboid that protrudes through the cheek edges. The studio portrait raises the helmet 1.54 units for display; the standalone helmet GLB does not contain that offset. Keep costume parts noncolliding and massless if attached to a moving rig. Compare head turns, shoulder swings and the 2.39:1 combat camera before swapping the draft wardrobe; the mesh tests do not prove an in-game fit.

To rebuild in this folder: run Blender background with `--factory-startup --python-exit-code 1 -P build_gateward.py`, then `python3 verify.py`. Rebuilding regenerates this folder’s outputs; the live game and the original assets are never read or edited by either script.
