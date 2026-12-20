# The Gate Beneath | Native main-place conform

The **3:00 review cut** is playable in `out/The-Gate-Beneath-3min.mp4`. The editable project is here alongside it. The root HTML is a HyperFrames composition (1920×804, 30 fps). The 21 individually editable audio regions, across seven mixer lanes, are real GarageBand bounces and recorded location ambience. No flattened score is stacked under them. Imported trim and fades are baked **per region only**; the original WAVs are unchanged and reversible via the cue map. The older GarageBand parts are genuinely sparse, not a new continuous performance.

## Current editorial rule
Only footage acquired from the verified actual main Roblox place is admissible to the active timeline. Actual game code, terrain copied from the live branch, or an Eclipse animation set is not proof of the main place. The approved 48-region cut contains 107.77 seconds from 13 newly captured main-game takes on the local `live` revision `254c552d1`, and 72.23 seconds of authenticated secondary coverage from the earlier unmodified main-game build `f432abc0e`. Archive gameplay was staged with the game’s own development tools. None of this is footage from a public server. Every region, source frame range and acquisition record is listed in `coverage.json`. Unverified rehearsal footage is excluded. No title slate replaces missing footage, and not a single selected source range plays twice.

## Open or change clips locally
From the trailer-studio checkout:
```sh
project="$HOME/dev/trailer-studio/projects/gate-beneath-scope/studio/resumed-production/edit"
./node_modules/.bin/hyperframes preview "$project"
# Check independent audio clips via the existing local MCP:
node bin/garageband-mcp.js --project "$project"
```
The second command starts stdio MCP for a configured local client, not a music player. Use `garageband_list_clips` or stage a clip edit to audition before applying. HyperFrames uses `index.html`; MCP reads `trailer.yaml`. An MCP edit changes YAML only. To conform that change without replacing the hand-trimmed picture, run `node sync-audio.mjs --check` here, then `node sync-audio.mjs --apply`. It keeps a timestamped HTML backup, replaces only owned audio elements, and refuses unknown file structures. Back up personal timeline edits before conforming again.

## Cutting and verifying
- `picture.edl.json` is the active EDL. All timestamps (`at`, `source_in`, `duration`) are integer **30 fps** frames; out points are exclusive. Every source needs a documented real game main-place/session identity in `main_place_proof`, a visual inspection note in `proof`, actual source under this local Trailer Studio projects tree, and `native` and `seen` both true. A source reused under another alias must share `raw_take` and `raw_offset`. No duplicate ranges.
- `archive-quarantine.edl.json` is an independently researched source bin, **not** real-space provenance and not approved picture. Leave it disabled unless provenance is positively established.
- For normal edits preserve each video element's independent controls; the only non-game artwork is the studio wordmark and the plainly typeset game title. The separately removable player hurt capsule (02:10.600–02:11.233, 19 frames) is projected from a measured 0.9-stud radius; it is not a sword swing or a hit confirmation. A title may appear over the closing shot without fabricated release dates.
- `python3 assemble.py --rebuild` explicitly rebuilds HTML + YAML from the active EDL and sibling `sound/picture-cues.json`. It replaces both editable text files; it never mutates source media. `coverage.json` summarizes unfilled frame ranges, audio and published-frame source ranges.
- For a new full HyperFrames render, preserve any existing master and run `./gate_render.sh`; this stops instead of rendering authored gaps, checks exact source ranges, uses the actual HyperFrames project, and tests 5400 frames plus an AAC track in the resulting export. Manually inspect picture, music and whole-shot/window provenance before calling it a finished trailer. For the checked native-media conform used in the review MP4, use `python3 assemble.py --gate && python3 review_range.py 0 5400 --master`; this uses the same locked picture ranges, matrices, typography, overlays and sibling printed mix. Edits to individual audio regions must be printed to a new mix or rendered natively in HyperFrames; do not reuse the original printed mix after a remix.

**Capture intake:** A local clean build from the canonical game `game.project.json` is permitted if provenance confirms the native actors/levels and it is labeled *local*, never as capture of an online/published place; a separate recreated map is not. `python3 intake.py receipt.json` copies an inspected file intact, retains SHA-256 and appends reviewed intervals (never silently into the final). Receipt keys: `source_file`, `mode` (actual-published-main / unmodified-canonical-local), `main_place_proof` (name of specific record/manifest and revision), `main_verified`, `picture_verified`, optional `sha256`, and `shots` array (each with `id`, `name`, integer timeline `at`, `source_in`, `duration`, `visual_note`; optional `crop:[width,height,x,y]` or `frame_y`). Do not mark a receipt verified until the source check actually succeeds. An isolated edit-mode, historical, or canon-inspired film by itself is not proof of main-place capture.

## What this cut shows
The native player takes the west path down to the trees; the archival world/airship passage opens the scale; the actual in-game notebook introduces the combat passage; the current player passes from the hub through the real gate into the Fresh Graveyard and engages its inhabitants. New minion/Raider footage closes on an actual encounter, not a claimed boss kill. The final moving native vista answers the night citadel title. No fabricated family prop, success cutscene, victory, online-session claim, electronic score, or unsynchronised attack sound was added.

The first 47.55 s have the separate native GarageBand piano, flute and cajón takes. The second and third minutes intentionally retain a sparse **temporary** edit of earlier GarageBand piano/strings and field ambience; this is not a newly composed three-minute score.

## Playback / delivery files
- `out/The-Gate-Beneath-3min.mp4`: full-resolution local picture and stereo acoustic mix.
- `out/The-Gate-Beneath-3min-chat.mp4`: compact 1280×536 playback copy of the same edit; the originals and editable timeline are unaffected.
- `out/export-metadata.json`: master SHA-256, source coverage, native clip total, and picture/sound transport.
- `review/hyperframes-vs-print.json`: four independently rendered editor views compared to frames from the delivered master.
