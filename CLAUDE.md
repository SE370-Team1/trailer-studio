# Trailer Studio

Roblox trailer pipeline: `projects/<name>/trailer.yaml` → voice (Kokoro / Mimvox / say + Whisper timings) → shots (Eclipse Animator scenes captured from Roblox Studio, gameplay files, placeholders) → ffmpeg mix → HyperFrames composition → MP4 + YouTube chapters + SRT.

- Use the project skills: `roblox-trailer` (workflow), `trailer-story`, `trailer-shots`, `trailer-animation` (R6 moves, reference packs), `trailer-edit`, `trailer-review`.
- Animation packs (`.rbxm`) are read into `refs/anim/` with `trailer anim import`; that folder is git-ignored because the packs are paid assets. Never commit or upload them. The global `motion-design` skill covers title/caption motion.
- Talk to the user in Vietnamese.
- Code: plain Node ESM, no build step. `src/` pipeline modules, `src/server.js` + `ui/` the local studio (127.0.0.1 only), `bin/trailer.js` CLI. Tests: `npm test`.
- Generated files live in `projects/<name>/.trailer/` and `out/`; never edit `.trailer/hf` by hand.
- Values that reach ffmpeg filter graphs are validated in `src/spec.js`; keep it that way when adding fields.
- Mimvox is PolyForm Noncommercial: fine for drafts, not for a commercial release without its author's licence.
- Sound library: `trailer audio import|find|show|use` (catalog in git-ignored `refs/audio/`). Music: `trailer music brief|generate`. Prefer organic/orchestral sound; electronic textures only when asked (see `trailer-edit`).
- Studio API lives under `/ts/api/`; every other path is proxied to HyperFrames Studio (port + 1) so it can be embedded same-origin. Hand edits made in HyperFrames Studio are kept by compose (`.trailer-generated.json` hashes); `--reset` / `reset: true` drops them.
- Edit plain segment fields through `PUT /ts/api/segment` (YAML document API, comments survive). The UI shows a banner when `trailer.yaml` changes on disk, so edits you make to it appear live.
- UI design context: `PRODUCT.md`, `.impeccable/surfaces/`, `DESIGN.md` (impeccable skill).
