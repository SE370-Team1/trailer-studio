# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A small Roblox game team making trailers for their own R6 game. The developer sets the studio up; teammates who are not technical (artists, marketing) use it too and must get work done without reading or writing YAML. The team speaks Vietnamese; the interface is in Vietnamese.

## Product Purpose

Trailer Studio turns a trailer plan into a finished YouTube video (16:9, any length the team asks for): script and voice-over, footage captured from Roblox Studio (Eclipse Animator scenes, gameplay files), music and sound, titles and captions, rendered with HyperFrames to MP4 plus YouTube chapters and subtitles. Success: the team goes from idea to an uploadable trailer in one place, can fix any part by hand, and every rebuild keeps what they fixed.

## Positioning

A trailer pipeline made for Roblox games: it drives Roblox Studio through the Eclipse Animator and robloxstudio MCP servers, reads the team's own R6 animation packs and sound library, and embeds HyperFrames Studio as the hand-editing surface, with Claude working on the same project files.

## Operating Context

Runs locally on a Mac (127.0.0.1 only) next to Roblox Studio and Claude Code. Jobs, all frequent and equally important:
- edit the script (segments, voice lines, titles) and run Build, which lays the film out on the timeline;
- edit by hand in HyperFrames Studio (timeline, text, effects), embedded in the app, then export the video when happy;
- pick resources from the libraries: R6 animation clips, SFX, voice lines, vocal efforts, music;
- follow what Claude is doing, review and correct its results.

## Capabilities and Constraints

- Pipeline steps: validate, voice, capture, sound, compose; export is separate and started by the user; cached by content; one job at a time; live log over SSE.
- Source of truth is `projects/<name>/trailer.yaml`; generated files live in `.trailer/` and `out/`. HyperFrames Studio edits are kept across rebuilds unless reset.
- Libraries: `refs/anim` (R6 KeyframeSequences from paid .rbxm packs; never shared), `refs/audio` (the team's sound folder, measured and transcribed).
- Music: the studio's recorded orchestra (CC0) writes a score to the cut; or a Suno brief (manual paste) or a local ACE-Step server; acoustic/orchestral by default, electronic sounds kept rare.
- Voice engines: Kokoro (default, commercial OK), Mimvox (non-commercial licence), macOS say.
- Plain HTML/CSS/JS, no build step, served by `src/server.js`.

## Brand Commitments

Name: Trailer Studio. Interface language: Vietnamese. Trailer brand colour per project comes from `brand.color` in trailer.yaml (default #ffd400); it belongs to the video, not necessarily to the app.

## Evidence on Hand

Demo project `projects/demo` (16 s) and `projects/full-3min` (3-minute template) with renders; 416 reference animation clips; 187 sounds. No user testimonials or metrics exist; do not invent any.

## Product Principles

1. Non-technical teammates can finish every job without touching YAML or a terminal.
2. Every automatic step is visible and reversible: show what ran, what changed, and what was kept.
3. Hand edits win over regeneration.
4. One project, one place: script, footage, sound, editing and render live in the same app.

## Accessibility & Inclusion

WCAG 2.2 AA as the floor. Clear Vietnamese labels without jargon, readable text sizes, full keyboard operation with shortcuts, high contrast that also holds on dim screens and tired eyes, and no meaning carried by colour alone.
