# Trailer Studio

Roblox trailer pipeline: `projects/<name>/trailer.yaml` → voice (Kokoro / Mimvox / say + Whisper timings) → shots (Eclipse Animator scenes captured from Roblox Studio, gameplay files, placeholders) → orchestra score → HyperFrames timeline (one clip per shot, title, sound). `build` ends there. `export`, started by the user, makes the MP4 + YouTube chapters + SRT.

- Use the project skills: `roblox-trailer` (workflow), `trailer-story`, `trailer-shots`, `trailer-camera` (fight cameras, shot camera moves), `trailer-animation` (R6 moves, reference packs), `trailer-edit`, `trailer-review`, `roblox-rpg-trailer` (RPG trailer structure, shot library, camera and animation).
- Animation packs (`.rbxm`) are read into `refs/anim/` with `trailer anim import`; that folder is git-ignored because the packs are paid assets. Never commit or upload them. The global `motion-design` skill covers title/caption motion.
- Talk to the user in Vietnamese.
- Code: plain Node ESM, no build step. `src/` pipeline modules, `src/server.js` + `ui/` the local studio (127.0.0.1 only), `bin/trailer.js` CLI. Tests: `npm test`.
- Generated files live in `projects/<name>/.trailer/` and `out/`; never edit `.trailer/hf` by hand.
- Values that reach ffmpeg filter graphs are validated in `src/spec.js`; keep it that way when adding fields.
- Mimvox is PolyForm Noncommercial: fine for drafts, not for a commercial release without its author's licence.
- Film length is the user's choice; `src/plan.js` plans any length in whole beats, `src/genres.js` holds genre defaults (fonts, look, score, kit sounds). Title fonts are vendored in `fonts/` (Latin only, open licences).
- Orchestra: `tools/orchestra.py` renders the score and the effect kit from CC0 recordings in git-ignored `refs/orchestra` (`trailer sfx setup`). No synthesis. GarageBand's loops, effects and instruments are never sampled, catalogued or copied out (its licence allows them only inside GarageBand, to make your own soundtrack); `trailer audio import` refuses Apple Loops folders. Use them through `trailer garageband` (guide.wav + cue sheet), and bring the user's GarageBand bounce back as `stems:`.
- Camera: `src/fight-camera.js` (pure geometry) plans a fight's scene keys, `src/camera-studio.js` runs it against Studio (`trailer camera check|plan|moves`, always saved under a new scene name); `src/shot-camera.js` draws a shot's `camera:` onto a copy (`<id>.cam.mp4`), so the footage is never filmed again for it.
- Sound library: `trailer audio import|find|show|use` (catalog in git-ignored `refs/audio/`). Music: `trailer music brief|generate`. Prefer organic/orchestral sound; electronic textures only when asked (see `trailer-edit`).
- Studio API lives under `/ts/api/`; every other path is proxied to HyperFrames Studio (port + 1) so it can be embedded same-origin. Hand edits made in HyperFrames Studio are kept by compose, clip by clip (`src/merge.js` against `.trailer/compose-base.html`); `--reset` / `reset: true` drops them.
- Edit plain segment fields through `PUT /ts/api/segment` (YAML document API, comments survive). The UI shows a banner when `trailer.yaml` changes on disk, so edits you make to it appear live.
- Trailer craft lessons (sourced research, distilled): `docs/trailer-playbook.md`; raw reports in `docs/research/`. `validate` warns on the craft rules (brief, shot `action`/`hit`, hook timing, title read time, accents, rhythm, end card); `trailer check <video>` gives review aids for a render.
- Studio-side code (frame-hook drivers) lives in the project's `studio/` and reaches Studio through `capture.modules`; `trailer backup` (automatic before capture) copies scenes, rigs and modules into `studio/`, because the MCP cannot save the place.
- UI design context: `PRODUCT.md`, `.impeccable/surfaces/`, `DESIGN.md` (impeccable skill).
