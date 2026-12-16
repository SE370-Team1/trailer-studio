---
name: roblox-trailer
description: Make or edit a Roblox game trailer with Trailer Studio in this repo (trailer.yaml → voice → Roblox capture → HyperFrames → MP4 + YouTube chapters + SRT). Use for any request to plan, build, re-cut, voice, render or publish a trailer for a Roblox game, including "make a trailer", "add a voice line", "capture the scenes", "render the video". Load trailer-story for the script, trailer-shots for Roblox Studio scenes, trailer-animation for R6 moves and the reference packs, trailer-edit for cut rhythm, beat sync and sound, trailer-review before handing over a render.
---

# Roblox trailer workflow

Trailer Studio turns one file, `projects/<name>/trailer.yaml`, into a finished YouTube video. Talk to the user in their language (Vietnamese by default); keep file contents in English unless they ask.

## The pieces

| Step | What runs | Output (in `projects/<name>/.trailer/`) |
|---|---|---|
| validate | `src/spec.js` | errors, chapter warnings |
| voice | Kokoro (HyperFrames tts), Mimvox (OpenAI-compatible API) or macOS say; then Whisper word timings | `voice/<hash>.wav` + `manifest.json` |
| capture | per shot: Eclipse scene (realtime screen recording or frame-by-frame screenshots), a file, or a placeholder | `shots/<id>.mp4` |
| mix | ffmpeg: music trimmed/faded, ducked under voice, -14 LUFS | `audio/mix.wav` |
| compose | HyperFrames project: one scene per segment, captions track, titles | `hf/` |
| render | `hyperframes render` | `out/<slug>.mp4`, `.chapters.txt`, `.srt` |

Commands (from the repo root): `node bin/trailer.js <step|build> --project projects/<name>`; `build --until compose` stops before the render; `--quality draft` while iterating, `delivery` for the upload. The UI: `npm run studio` → http://localhost:4180. Steps cache by content: change a shot and only that shot is captured again; change a line and only that line is spoken again.

## Work loop

1. **Story first.** With trailer-story, agree the storyline, segment list and voice lines with the user before any capture. Write them into trailer.yaml with `source: placeholder` shots, so timing can be judged before footage exists.
2. **Draft render.** `build --quality draft`. Check `validate` output: every voice line must end inside its segment; chapters need ≥ 10 s.
3. **Footage.** Per shot, pick the source (trailer-shots): an Eclipse scene for cinematic beats, a gameplay recording (`file:`) for real play. Replace placeholders one segment at a time and `capture <segment-id>` just that segment.
4. **Review** (trailer-review), then `build --quality delivery`. Hand over the MP4 path, the chapters text and the SRT.

## trailer.yaml essentials

- Times: `2.5` / `"2.5s"` seconds, `"8b"` beats at `music.bpm`. Cut on beats: shot lengths in beats keep cuts on the music.
- `segments[].shots[]`: `{ id, source: scene|file|placeholder, scene, file, from, length, rate, capture: realtime|frames, label }`.
- `segments[].vo`: `{ text, at, voice?, speed? }`. Speech marks (`[whisper] [shout] [sad] [slow]`) work in Mimvox only; other engines get them stripped.
- `segments[].sfx`: `[{ file, at, volume }]` sound effects on top of the ducked music. `source: black` makes a pure black shot (silence beat).
- `trailer beats` detects the music's beats; `validate` then warns about cuts > 3 frames off a beat.
- `segments[].title`: `{ text, kicker?, style: impact|feature|cta, at, length }`. `transition: cut|flash`.
- `chapter: <name>` names the YouTube chapter; `chapter: false` merges the segment into the previous chapter.

## Voice engines

- `kokoro` (default): Apache-2.0 model, fine for a commercial trailer; English and a few other languages, **no Vietnamese**.
- `mimvox`: the user's own cloned voice, 70 languages incl. Vietnamese, needs the Mimvox app with Settings > API on. **PolyForm Noncommercial + CC BY-NC weights**: remind the user once that a game-promo upload needs a commercial licence from its author, or switch to kokoro for the release.
- `say`: macOS draft voice while writing.
- Whisper (local, via `hyperframes transcribe`) times the captions; for non-English set `voice.language`.

## Roblox Studio connection

The studio starts its own clients of the `eclipse-animator` and `robloxstudio` MCP servers (config read from ~/.claude.json). Building scenes is your job through the Eclipse MCP tools in this session; capturing them is the studio's. If Studio is not connected, say so and continue with placeholders or files.

## Don't

- Don't hand-edit `.trailer/hf/`: compose overwrites it. Change trailer.yaml, or extend `src/compose.js`.
- Don't recreate another game's trailer, characters or music; borrow structure only.
- Don't upload, publish or post anywhere: give the user the files.
