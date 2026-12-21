---
name: roblox-trailer
description: Make or edit a Roblox game trailer with Trailer Studio in this repo (trailer.yaml → voice → Roblox capture → HyperFrames → MP4 + YouTube chapters + SRT). Use for any request to plan, build, re-cut, voice, render or publish a trailer for a Roblox game, including "make a trailer", "add a voice line", "capture the scenes", "render the video". Load trailer-story for the script, trailer-shots for Roblox Studio scenes, trailer-camera for fight cameras and camera moves, trailer-animation for R6 moves and the reference packs, trailer-edit for cut rhythm, beat sync and sound, trailer-review before handing over a render.
---

# Roblox trailer workflow

Trailer Studio turns one file, `projects/<name>/trailer.yaml`, into an editable timeline; the user then edits it by hand and exports the video themselves. Talk to the user in their language (Vietnamese by default); keep file contents in English unless they ask.

## The pieces

| Step | What runs | Output (in `projects/<name>/.trailer/`) |
|---|---|---|
| validate | `src/spec.js` | errors, chapter warnings |
| voice | Kokoro (HyperFrames tts), Mimvox (OpenAI-compatible API) or macOS say; then Whisper word timings | `voice/<hash>.wav` + `manifest.json` |
| capture | per shot: Eclipse scene (realtime screen recording or frame-by-frame screenshots), a file, or a placeholder | `shots/<id>.mp4` |
| sound | the recorded orchestra writes music to the cut (`score.engine: orchestra`), or beats are read from `music.file` | `audio/score.wav`, `score.mid`, `beats.json` |
| compose | HyperFrames timeline: every shot, title, veil, caption, voice line, sound and the music is its own clip | `hf/` |
| **export** (separate, the user starts it) | renders the timeline as it stands, masters to -14 LUFS with one steady gain | `out/<slug>.mp4` (never overwritten), `.chapters.txt`, `.srt` |

Commands (from the repo root): `node bin/trailer.js <step|build> --project projects/<name>`; `new <dir> --length 45 --genre rpg --title "My Game"` plans a first cut of any length with every cut on a beat; `build` ends at the timeline and makes no video; `export --quality draft|looks|delivery [--max-mb 20]` does. Don't export a delivery file for the user unless they ask: they edit first (tab Chỉnh sửa), then press Xuất video. The UI: `npm run studio` → http://localhost:4180. Steps cache by content: change a shot and only that shot is captured again; change a line and only that line is spoken again.

## Work loop

1. **Ask length and genre** if not given (there is no default length; game trailers mostly run 30–90 s). `trailer genres` lists what a genre brings: fonts, colour, look, letterbox, score mood, kit sounds. `trailer fonts --genre <g>` lists title fonts. Trailers are in English unless told otherwise; the vendored fonts hold Latin letters only.
1. **Story first.** With trailer-story, agree the storyline, segment list and voice lines with the user before any capture. Write them into trailer.yaml with `source: placeholder` shots, so timing can be judged before footage exists.
2. **Draft.** `build`, then `export --quality draft` only when you need to look at frames. Check `validate` output: every voice line must end inside its segment; chapters need ≥ 10 s.
3. **Footage.** Per shot, pick the source (trailer-shots): an Eclipse scene for cinematic beats, a gameplay recording (`file:`) for real play. Replace placeholders one segment at a time and `capture <segment-id>` just that segment.
4. **Review** (trailer-review), then hand over the timeline: tell the user to open tab Chỉnh sửa and export when happy. After an export, point to the MP4, the chapters text and the SRT.

## trailer.yaml essentials

- Top level: `length` (only checked, never re-cuts), `genre`, `look` (also per segment/shot), `letterbox: 2.39`, `score: { engine: orchestra, mood: lament|dread|warm, key, bpm, battle, seed }` (another seed = another tune).
- `segments[].music: lament|build|drive|climax|breath|resolve` and `energy: 0..1` steer the score; a shot with `silence: true` stops all music before the next hit.
- Times: `2.5` / `"2.5s"` seconds, `"8b"` beats at `music.bpm` (or `score.bpm`). Cut on beats: shot lengths in beats keep cuts on the music.
- `segments[].shots[]`: `{ id, source: scene|file|placeholder, scene, file, from, length, rate, capture: realtime|frames, camera, label }`. `camera` is a move or `{ move, hits, energy }` (trailer-camera).
- `segments[].vo`: `{ text, at, voice?, speed? }`. Speech marks (`[whisper] [shout] [sad] [slow]`) work in Mimvox only; other engines get them stripped.
- `segments[].sfx`: `[{ kit: impact-grand, at, volume }]` from the orchestra kit (`at` is when it peaks) or `[{ file, at, volume, align? }]`. `source: black` makes a pure black shot (silence beat).
- `trailer beats` detects the music's beats; `validate` then warns about cuts > 3 frames off a beat.
- `segments[].title`: `{ text, kicker?, style: impact|feature|cta|card|slam|chapter|logo|type, font?, at, length }`; `titles: [...]` for several in one segment. `transition: cut|flash`.
- `chapter: <name>` names the YouTube chapter; `chapter: false` merges the segment into the previous chapter.

## Voice engines

- `kokoro` (default): Apache-2.0 model, fine for a commercial trailer; English and a few other languages, **no Vietnamese**.
- `mimvox`: the user's own cloned voice, 70 languages incl. Vietnamese, needs the Mimvox app with Settings > API on. **PolyForm Noncommercial + CC BY-NC weights**: remind the user once that a game-promo upload needs a commercial licence from its author, or switch to kokoro for the release.
- `say`: macOS draft voice while writing.
- Whisper (local, via `hyperframes transcribe`) times the captions; for non-English set `voice.language`.

## Roblox Studio connection

The studio starts its own clients of the `eclipse-animator` and `robloxstudio` MCP servers (config read from ~/.claude.json). Building scenes is your job through the Eclipse MCP tools in this session; capturing them is the studio's. If Studio is not connected, say so and continue with placeholders or files.

## Don't

- Don't edit `.trailer/hf/` files yourself: that is where the user's own timeline edits live (compose keeps them, clip by clip). Change trailer.yaml, or extend `src/compose.js`. Never `--reset` without asking.
- Don't recreate another game's trailer, characters or music; borrow structure only.
- Don't upload, publish or post anywhere: give the user the files.
