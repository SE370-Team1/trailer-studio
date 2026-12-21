---
name: roblox-trailer
description: Make or edit a Roblox game trailer with Trailer Studio in this repo (trailer.yaml → voice → Roblox capture → HyperFrames → MP4 + YouTube chapters + SRT), stage by stage with a gate each - brief, story, animatic/timing lock, Studio build, capture, sound, compose, review, hand-over - plus the deliverables (YouTube master, Roblox gameplay preview, vertical cut). Use for any request to plan, build, re-cut, voice, capture, render or publish a trailer for a Roblox game, including "make a trailer", "add a voice line", "capture the scenes", "back up the Studio work", "render the video". Load trailer-story for the script, trailer-shots for Roblox Studio scenes and capture, trailer-camera for fight cameras and camera moves, trailer-animation for R6 moves and the reference packs, trailer-edit for cut rhythm, beat sync and sound, trailer-review before handing over a render, roblox-rpg-trailer for RPG trailer structure, shot lists, camera moves and character animation.
---

# Roblox trailer workflow

Trailer Studio turns one file, `projects/<name>/trailer.yaml`, into an editable timeline; the user then edits it by hand and exports the video themselves. Talk to the user in their language (Vietnamese by default); keep file contents in English unless they ask.

The research behind the rules in these skills (sources, and which numbers are craft defaults) is in `docs/trailer-playbook.md` and `docs/research/`.

## The pieces

| Step | What runs | Output (in `projects/<name>/.trailer/`) |
|---|---|---|
| validate | `src/spec.js` | errors, chapter and craft warnings (list in trailer-review) |
| voice | Kokoro (HyperFrames tts), Mimvox (OpenAI-compatible API) or macOS say; then Whisper word timings | `voice/<hash>.wav` + `manifest.json` |
| capture | per shot: Eclipse scene (realtime screen recording or frame-by-frame screenshots), a file, or a placeholder. A Studio backup runs first | `shots/<id>.mp4`, `frames/<id>/`; `studio/scenes.json` + `studio/backup-<stamp>/` |
| sound | the recorded orchestra writes music to the cut (`score.engine: orchestra`), or beats are read from `music.file` | `audio/score.wav`, `score.mid`, `beats.json` |
| compose | HyperFrames timeline: every shot, title, veil, caption, voice line, sound and the music is its own clip | `hf/` |
| **export** (separate, the user starts it) | renders the timeline as it stands, masters to -14 LUFS with one steady gain | `out/<slug>.mp4` (never overwritten), `.chapters.txt`, `.srt` |

Commands (from the repo root): `node bin/trailer.js <step|build> --project projects/<name>`.

| Command | Does |
|---|---|
| `new <dir> --length 45 --genre rpg --title "My Game"` | plans a first cut of any length with every cut on a beat |
| `animatic` | silent timing preview of the cut (text card per shot) |
| `build` | every step up to the timeline; makes no video |
| `capture <shot-or-segment-id...> [--force]` | captures only those shots |
| `backup` | copies the Studio-side work into `studio/` (also automatic before each capture run) |
| `review` | shot board `out/shot-review.html` |
| `export --quality draft\|looks\|delivery [--max-mb 20]` | renders the MP4 |
| `shotlist [--force]` | SHOTLIST.md generated from trailer.yaml, so the list and the cut never drift |
| `check <video.mp4>` | review aids for a render: contact sheet, first 6 s, microtrailer strip, loudness, flashes, frozen stretches (trailer-review §2) |
| `studio [--project <dir>]` | the local UI (http://localhost:4180); `--project` opens that project from any checkout |

Don't export a delivery file for the user unless they ask: they edit first (tab Chỉnh sửa), then press Xuất video. Steps cache by content: change a shot and only that shot is captured again; change a line and only that line is spoken again.

`trailer studio`: browser-blocked ports (4190 and the rest of Chrome's unsafe-port list) are refused; when the port is taken, the message names the studio that holds it. Without `--project` it lists `projects/` of the checkout whose code runs, so a project in another worktree needs `--project`.

## Work loop: stages and gates

Do the stages in order. A gate is what must be true before the next stage starts; say which gate you are at when you report to the user. Going back is normal (a capture note can reopen the Studio build), but don't skip a gate.

| # | Stage | Gate |
|---|---|---|
| 1 | Brief | `brief:` written; the user agreed to it |
| 2 | Story | the user approved the segment table (titles, lines, shot labels) |
| 3 | Animatic / timing lock | lengths locked on the music; validate shows no timing warnings left unexplained |
| 4 | Studio build | every scene shot has a beat sheet, `action` and `hit`; scenes previewed; `trailer backup` ran; the user saved the place |
| 5 | Capture | every shot `ready`; capture warnings read and answered |
| 6 | Sound | score shaped, SFX on the `hit` times, levels measured |
| 7 | Compose | `build` clean; the timeline opens in tab Chỉnh sửa |
| 8 | Review | validate warnings fixed or explained; trailer-review checks pass |
| 9 | Hand-over | the user exports; deliverables listed |

### 1. Brief

Ask for what is missing: length (no default; most game trailers run 30–90 s), genre, trailer type, audience, and what the film must prove. With trailer-story (§1 Brief, §2 Trailer types: what each type must contain and its length range), agree the brief and write it at the top of trailer.yaml:

```yaml
brief:
  type: teaser            # teaser | announce | gameplay | launch | update | cinematic
  message: "They stole Grandpa's moves. Go take them back."   # one sentence a viewer should repeat (<= 20 words)
  pillars: [sword combat, a sky-island world, the gate]       # 2-3 short phrases: what the film proves, in order
  audience: "13+ action RPG players on Roblox"
```

`trailer genres` lists what a genre brings (fonts, colour, look, letterbox, score mood, kit sounds); `trailer fonts --genre <g>` lists title fonts. Trailers are in English unless told otherwise; the vendored fonts hold Latin letters only. Decide now which deliverables the film feeds (below): a Roblox gameplay preview needs in-game shots filmed for it.

**Gate:** the user agreed to the brief; `validate` no longer warns "no brief".

### 2. Story

With trailer-story, agree the storyline, segment list, titles and voice lines with the user before any Studio work. The hook rule (genre by ~2 s, first action by 5 s, the hook by 10–15 s, the RPG cold open) lives in trailer-story §3. Write the plan into trailer.yaml with `source: placeholder` shots whose `label` says what to film; `trailer new` gives a first layout.

**Gate:** the user approved the segment table.

### 3. Animatic and timing lock

Choose the music approach first (orchestra score, `music.file`, or a GarageBand bounce): trailers are cut to music. Then `trailer animatic` (silent timing cards) or `build` + `export --quality draft` on placeholders, and fix what `validate` reports about timing: voice lines that run past their segment, chapters under 10 s, off-beat cuts, a late hook, short titles, runs of equal shot lengths, a short end card, the film length for `brief.type`. Rhythm choices are in trailer-edit.

Lock the beat count and the shot lengths here. After the lock, only what is inside a shot changes; a length change reopens this gate (and moves the score's hit points).

**Gate:** the user accepted the timing; remaining warnings are deliberate and said out loud.

### 4. Studio build

Per scene shot, with trailer-shots (build, beat sheet, capture settings) and trailer-animation (the moves):

1. Write the beat sheet first: every rig in frame with its clips and times, every VFX, the camera move, the hit time. It is mandatory (format in trailer-shots). Nothing stands still unless the shot is about stillness.
2. Put its summary in the shot: `action` (what moves) and `hit` (the key moment, seconds or beats from the shot start). Mark staging the live game cannot produce with `in_game: false`.
3. Build with the Eclipse MCP (`save_scene`), preview contacts with `preview_scene`.
4. Keep Studio-side code in the project, not only in the place: Luau modules in `studio/*.luau`, installed by `capture.modules` before each capture.
5. After each working session in Studio: `trailer backup`, then ask the user to save the place (File > Save to File, or Cmd+S). The MCP cannot save the place; the backup keeps the trailer parts (scenes, rigs and their clips, Trailer*/Eclipse* folders, project modules), not the whole map.

**Gate:** every scene shot has a beat sheet, `action` and `hit` (`validate` lists scene shots without `action`); contacts checked in preview; backup done; the user confirmed the place is saved.

### 5. Capture

Preflight (trailer-shots has the details):
- Studio open and connected (`trailer doctor`); Studio Edit mode, no dialog open.
- Frames mode: the Studio window may sit behind others but must not be minimized. Realtime mode: Studio in front, mouse off the viewport.
- `capture.crop` matches the viewport (`trailer calibrate`); resizing the Studio window moves it.
- Every scene the shots name exists (Eclipse `list_scenes`).
- Budget: about 3 s per frame in frames mode with a frame hook (a 3 s shot at 30 fps ≈ 4.5 min; a 60 s film ≈ 75 min). Tell the user before a long run.

Run `trailer capture <ids>` per segment. Frames capture is resumable: a run that stops keeps its frames, and the next run continues. Read every warning:

| Capture says | Means | Do |
|---|---|---|
| `shot <id> barely moves` | frozen poses (Eclipse track leak), a stuck camera, or a hold that ran out | look at the frames; fix the driver or the scene; `capture <id> --force` |
| `frame N failed … Is the Studio window minimized …` | Studio minimized, closed, busy or showing a dialog | restore Studio, run capture again (frames are kept) |
| `frame took …, longer than the …s hold` | a slow hook or screenshot; the frame is retaken | raise `capture.hold_s` if it repeats |
| `N shot(s) not captured` | listed shots failed; others finished | fix the cause, rerun capture |
| `! backup failed` | the automatic backup did not complete | run `trailer backup` by hand before going on |

**Gate:** every shot is `ready` (the studio's Storyboard and `trailer review` show it), no unexplained "barely moves", placeholders replaced or accepted as known gaps.

### 6. Sound

With trailer-edit: the score shape per segment (`music`, `energy`), silences, kit SFX. Line SFX up on the shots' `hit` times: a segment's `sfx[].at` counts from the segment start, so `at` = the shot's start inside the segment + its `hit`. You cannot hear: measure, and ask the user to listen.

**Gate:** the climax is the loudest section, no voice line under a big hit, the user listened.

### 7. Compose

`build`. Compose keeps the user's hand edits in HyperFrames Studio clip by clip; never `--reset` without asking.

**Gate:** build has no errors; the timeline opens in tab Chỉnh sửa.

### 8. Review

`validate` warnings first (each one with its fix is in trailer-review), then the trailer-review checks on a draft export. Give fixes as trailer.yaml edits, `build`, re-check.

**Gate:** warnings fixed or explained to the user; trailer-review passes.

### 9. Hand-over

Tell the user to open tab Chỉnh sửa, make their own edits and export (`delivery`). After an export, point to the MP4, the chapters text and the SRT. List the manual follow-ups from Deliverables that apply.

## Deliverables

| Deliverable | Spec | How |
|---|---|---|
| YouTube master | 16:9 1920×1080, 30 or 60 fps, H.264 + AAC 48 kHz; -14 LUFS ±1, true peak ≤ -1 dBTP; chapters (first 0:00, ≥ 3, each ≥ 10 s); SRT | `export --quality delivery`, started by the user |
| Roblox gameplay preview | ≤ 30 s (safe default; check Creator Hub when uploading), 1920×1080 60 fps, gameplay only | `trailer deliver roblox-preview` (rules below), or a separate project cut |
| Vertical 9:16 cut | 1080×1920, 15–30 s, for Shorts, TikTok and Roblox Moments | `trailer deliver vertical` makes a draft re-frame of the export (per-shot window, bars dropped); the final is re-framed from the source footage with its own hook in the first second, captions burned in and text inside the 9:16 safe zone (clear of top 288 px, bottom 672 px, sides 48/192 px). A project copy with `size: [1080, 1920]` and a 9:16 `capture.crop` is untested, so check every frame |
| Thumbnails | 1920×1080, 2–5 visually different (Roblox Home needs a custom one), one subject, ≤ 4 words, readable at 168×94, no text in the bottom 15 % | `trailer deliver thumbs` picks 5 candidate frames + a contact sheet; add text later |

**Roblox has two videos with two rule sets.** The trailer (YouTube, socials) may use cinematic staging, voice-over and title cards. The video on the experience page is a *gameplay preview*: Roblox removed YouTube embeds from game pages (new ones off since Nov 2025, existing ones removed from 30 Sep 2026) and reviews direct uploads (Creator Hub → Configure → Places → Videos) against these rules:
- only real, current gameplay: in trailer.yaml terms, only shots without `in_game: false`, of content live today, nothing removed from the game;
- no added voice-over, narration or voice chat; no music with lyrics (instrumental from a licence-safe or Roblox-catalog source);
- no promotional or subjective text ("best", "new", "free", prices); a logo overlay and in-game UI text are allowed;
- no graphics beyond what players see (no Blender renders, no added effects the game lacks); minor brightness/contrast grading is fine;
- 3 uploads a month, rejections included; review can take about a day.

Make it as its own project folder (copy the project, keep only in-game shots, drop `vo` and every title but the logo, keep the music instrumental), and run the preview lint in trailer-review before the user uploads. Show the core loop in the first seconds.

### `trailer deliver` (the user starts it, after an export)

Works from the newest MP4 in the project's `out/` (or `--from out/<file>.mp4`); never writes over a file (`-2`, `-3` ...); never runs from build or export.
- `deliver roblox-preview [--from-sec 12] [--length 30] [--force]`: picks the 30 s with the most in-game scene/file footage (starting on a shot) unless a range is given, and lints it from trailer.yaml: `in_game: false` shots, segment `vo`, titles other than the logo/game name with promo words (new, best, free, %, price, sale, limited, #1) or over 4 words, more than 30 s. Broken rules: no cut (`--force` cuts a draft anyway). The export can't be unmixed, so sound is kept only for the orchestra score with no VO in the range; otherwise the cut is silent and says so. Writes `out/<name>.roblox-preview.mp4` (1920×1080).
- `deliver vertical [--focus 0..1]`: a 1080×1920 draft; each shot gets a 9:16 window (centre by default, `--focus` for all, `studio/vertical.json` `{ "<shot id>": 0.3 }` per shot), letterbox bars dropped. Titles and captions baked into the export get cropped: re-compose them for 9:16. Writes `out/<name>.vertical.mp4`.
- `deliver thumbs`: samples the middle of every scene/file shot, skips frames with titles or captions on screen, black, white, flash and flat frames, scores sharpness, contrast and saturation, and keeps the best frame of 5 different shots (different segments first). Writes `out/<name>.thumb-1..5.png` (1920×1080, bars cropped) and `out/<name>.thumbs.jpg` (contact sheet, bottom row at 168×94).

## trailer.yaml essentials

- Top level: `brief` (above), `length` (only checked, never re-cuts), `genre`, `look` (also per segment/shot), `letterbox: 2.39`, `score: { engine: orchestra, mood: lament|dread|warm, key, bpm, battle, seed }` (another seed = another tune).
- `segments[].music: lament|build|drive|climax|breath|resolve` and `energy: 0..1` steer the score; a shot with `silence: true` stops all music before the next hit.
- Times: `2.5` / `"2.5s"` seconds, `"8b"` beats at `music.bpm` (or `score.bpm`). Cut on beats: shot lengths in beats keep cuts on the music.
- `segments[].shots[]`: `{ id, source: scene|file|placeholder|black, scene, file, from, length, rate, capture: realtime|frames, lighting, camera, label, action, hit, in_game }`. `camera` is a move or `{ move, hits, energy }` (trailer-camera).
  - `action`: what moves in frame, per rig and VFX, e.g. `"Hero LightAttack1 into SpringA; SpringA flinch + knockback; sword smear"`. `validate` warns about scene shots without it.
  - `hit`: the key contact or moment, from the shot start (`1.2` or `"2b"`). Used for the hook check and to line SFX up.
  - `in_game: false`: staging the live game cannot produce (Blender, cinematic-only effects or moves). Left out of a Roblox gameplay preview.
- `segments[].vo`: `{ text, at, voice?, speed? }`. Speech marks (`[whisper] [shout] [sad] [slow]`) work in Mimvox only; other engines get them stripped.
- `segments[].sfx`: `[{ kit: impact-grand, at, volume }]` from the orchestra kit (`at` is when it peaks) or `[{ file, at, volume, align? }]`.
- `trailer beats` detects the music's beats; `validate` then warns about cuts > 3 frames off a beat.
- `segments[].title`: `{ text, kicker?, style: impact|feature|cta|card|slam|chapter|logo|type, font?, at, length }`; `titles: [...]` for several in one segment. `transition: cut|flash|white|fade`.
- `chapter: <name>` names the YouTube chapter; `chapter: false` merges the segment into the previous chapter.
- `capture:` (details and when to use each in trailer-shots):

```yaml
capture:
  mode: frames                 # default for scene shots without their own capture:
  crop: [704, 0, 2026, 1140]   # the Studio viewport region (trailer calibrate)
  full_size: true              # full-size viewport screenshots
  settle_ms: 350               # wait after Eclipse holds a frame
  hook_settle_ms: 250          # wait after the frame hook
  hold_s: 30                   # Eclipse hold per frame; a frame that outlives it is retaken
  retries: 3                   # tries per frame
  backup: true                 # trailer backup before each capture run
  modules:                     # project Luau pushed into ServerStorage.<name> before a capture (skipped when unchanged)
    - { name: TrailerDriver, file: studio/TrailerDriver.luau, values: { Scenes: studio/trailer-scenes.json } }
  setup_hook: 'return require(game.ServerStorage.TrailerDriver).setup()'                 # once per capture run
  frame_hook: 'return require(game.ServerStorage.TrailerDriver).frame({scene}, {t}, {i})' # every held frame
```

## Voice engines

- `kokoro` (default): Apache-2.0 model, fine for a commercial trailer; English and a few other languages, **no Vietnamese**.
- `mimvox`: the user's own cloned voice, 70 languages incl. Vietnamese, needs the Mimvox app with Settings > API on. **PolyForm Noncommercial + CC BY-NC weights**: remind the user once that a game-promo upload needs a commercial licence from its author, or switch to kokoro for the release.
- `say`: macOS draft voice while writing.
- Whisper (local, via `hyperframes transcribe`) times the captions; for non-English set `voice.language`.

## Roblox Studio connection

The studio starts its own clients of the `eclipse-animator` and `robloxstudio` MCP servers (config read from `studio.config.json`, then ~/.claude.json). Building scenes is your job through the Eclipse MCP tools in this session; capturing them is the studio's. If Studio is not connected, say so and continue with placeholders or files.

## Don't

- Don't edit `.trailer/hf/` files yourself: that is where the user's own timeline edits live (compose keeps them, clip by clip). Change trailer.yaml, or extend `src/compose.js`. Never `--reset` without asking.
- Don't leave Studio-side code only in the place: it goes in `studio/` and `capture.modules`.
- Don't commit `studio/backup-*` or `.rbxm`/`.rbxl` files: rigs and clip folders can hold paid animation packs.
- Don't recreate another game's trailer, characters or music; borrow structure only.
- Don't upload, publish or post anywhere: give the user the files.
