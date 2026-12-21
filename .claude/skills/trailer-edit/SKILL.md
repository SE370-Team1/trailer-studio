---
name: trailer-edit
description: Editing grammar for Roblox trailers in Trailer Studio - energy arc, cut rhythm on the beat, cold-open bumper, hit-stop/impact accents, speed ramps, holds and breathing room, title motion timing, and sound design (music bed, ducking, SFX riser→impact). Use when timing cuts, laying out a segment's shots, adding SFX, choosing transitions or title motion, or when a cut feels rushed, flat or noisy.
---

# Trailer editing grammar

Adapted from video-shotcraft (Apache-2.0, github.com/Vincentwei1021/video-shotcraft: rhythm cards, aesthetic rules, music-beat-sync, sound-design) and the LottieFiles motion-design skill (MIT; installed globally as `motion-design`, load it for title/caption motion detail). Translated to trailer.yaml terms.

## Energy arc (whole film)

| Part | Share | Energy | Job |
|---|---|---|---|
| Cold open / hook | 5–10 % | high | the strongest 3 shots, then a beat of black, then the title |
| Title | 4–5 % | low → hit | logo/name lands on a music hit and **holds ≥ 1 s** |
| Features | 55–65 % | alternate mid-high ⇄ low | one feature per chapter; one signature technique per chapter, never repeated |
| Climax | 12–15 % | highest | the biggest moment; the only place for the heaviest accent |
| CTA | 8–10 % | settle | name + "play free" held ≥ 4 s |

Alternate energy inside the features: a fast montage chapter, then a calmer one (exploration, building). Back-to-back high energy reads as noise.

## Cutting rules

1. **Cuts land on beats.** Write shot lengths in beats (`4b`, `2b`); set `music.offset` so 0:00 is a beat (`trailer beats` tells you). Planned projects with the orchestra score are already on the beat: keep whole beats when re-timing. `validate` warns about any cut more than 3 frames off a detected beat — the threshold where viewers feel it.
2. **The beat sets timing, not amplitude.** Full-frame accents (flash, shake, impact frame, crash zoom) are big slams: **≤ 3 in the whole film**, on the strongest hits, ≥ 16 beats apart. Other beats get plain cuts. A camera kick on a blow (trailer-camera skill) is part of the action, not a full-frame accent: every contact may have one, scaled to its power.
3. **Slow is safer than fast.** Every piece of feedback in the source projects asked for more time, never less. Give a hero action ≥ 3 s; let a landed title or key image sit still ≥ 1 s; after a burst of fast cuts, hold twice as long as usual.
4. **Speed comes from acceleration, not constant speed.** Montage cuts that tighten (2b → 1b → ½b) build; even spacing plateaus.
5. **One technique once.** A flash-cut burst, a freeze-frame, a crash zoom: each appears at most once or twice per film, or it stops meaning anything.

## Recipes in trailer.yaml

**Cold-open bumper** (the trailer's first 1–2 s): three of the best shots at 9 frames each, hard cuts, then 6 frames of pure black and silence, then the title.

```yaml
- id: bumper
  chapter: false
  shots:
    - { id: b1, scene: hook_clash, from: 2.4, length: 0.3 }
    - { id: b2, scene: boss_intro, from: 4.0, length: 0.3 }
    - { id: b3, file: footage/ult.mp4, from: 12.1, length: 0.3 }
    - { id: b_black, source: black, length: 0.2 }
  sfx:
    - { file: assets/sfx/hit.wav, at: 0 }
    - { file: assets/sfx/hit.wav, at: 0.3 }
    - { file: assets/sfx/hit.wav, at: 0.6 }
```
Nothing in the black: it is a breath, not another card. Duck the music to silence there (put the music start after it with `music.offset`, or cut the music file).

**Hit-stop / impact** (combat): build it in the Eclipse scene (`time` rate 0.25 around contact, `Flash` 2 frames, `Impact` 0.1 s, `Shake`), not in the edit. Sync an SFX impact to the contact frame. Max 2 flashes/impacts per second.

**Speed ramp into a freeze** (show a key moment): scene `time` rates 1 → 0.2 → 1, or a `file` shot with `rate: 0.5`. Hold the slow part ≥ 1.5 s, then return faster than you left.

**Flash-cut burst** (climax crown, once per film): 3 shots of the same subject getting closer (wide → medium → close), cuts tightening 22f → 18f, `transition: flash` on the segment, then hold the close-up ≥ 2 s.

## Titles and captions

- Enter with ease-out (fast in, soft land), exit with ease-in at ~70 % of the entrance time; impact titles land in 0.2–0.3 s, feature titles in 0.4–0.5 s.
- A title is readable for ≥ 1.5 s after it lands; it never shares the frame with a caption line in the same screen zone.
- Titles say what the footage proves; don't repeat the voice line word for word.
- Cinematic, voice-less trailers tell the story with title cards instead: `card` (lore line + `sub`, slow push), `slam` (one or two words on the biggest hit, once or twice per film), `chapter` (time or place marker; `echo` draws a giant outline word behind it, e.g. `echo: "1 DAY"` under "ONE DAY DOWN HERE"), `logo` (game logo + `sub` such as the release line). They use `brand.display`. Pair them with `transition: white` / `out: white` for burn-to-white cuts and `out: black` before a silence. Example: `projects/the-gate-beneath`.

## Sound

- **Bed first**: music sets the energy shape; voice sits on top (Studio ducks the music automatically under voice).
- **SFX on actions the music doesn't cover**: whoosh on fast camera moves, impact on contacts and title hits, riser into the climax (riser → impact → short shimmer is the dependable phrase). Add them per segment as `sfx: [{ kit: rise-grief, at: 8b, volume: 0.7 }]` (recorded-orchestra kit; `at` is the moment it peaks) or `{ file, at, volume }`. Each one is its own clip on the timeline.
- Don't put an impact on every kick drum; the music already has it.
- Leave 0.3–0.5 s of near-silence before the biggest hit: contrast makes it land.
- Use only sounds you have rights to (CC0 from Freesound, your own Roblox audio, or a licensed library); keep a credits file in the project's `assets/`.

### Sound palette: organic first

Sound is the user's top priority: mournful and grand, like people playing in a hall, never like a machine. The default is the studio's own orchestra: real recordings (VSCO 2 CE and VCSL, both CC0; `trailer sfx setup` once), no synthesis.
- **Score**: `score.engine: orchestra` writes music to the cut each build. Lament (solo cello, piano, low strings) → build → drive → a breath of silence → climax (brass, drums, gong) → resolve. Shape it with `segments[].music` and `energy`; keep the hook quiet (≤ 0.35) or the climax has nowhere to go. It is rebuilt when the cut changes; `score.mid` can be opened in GarageBand to re-orchestrate by hand.
- **Kit** (`trailer sfx kit` lists and renders it): impact-*, braam-*, hit-final, rise-*, whoosh-*, cry-*, stab-*, bell-toll, drone-*. The kit is in D minor: re-render with `--key` for another key; keep chordal ones (braam-grief, rise-grief, hit-final) out of major-key scores.
- **GarageBand's loops, effects and instruments** may only be used inside GarageBand, to make the user's own soundtrack (Apple's licence, "Digital Materials"). Never sample them into the kit, catalogue them or copy a loop file out (`trailer audio import` refuses Apple Loops folders). The route that is allowed: `trailer garageband --project <dir>` writes `.trailer/garageband/guide.wav` (voice, music and studio SFX on the cut), `score.mid` and `cues.md` (every cut, title, line and silence in seconds and bar.beat at the film's bpm). The user lays loops/effects in GarageBand ("Transition Effects", "Cinematic Transition", "Jam Pack Symphony Orchestra"), mutes the guide and exports a WAV of the whole film; it comes back as `stems: [{ file: assets/garageband/sfx.wav, volume: 1, offset: 0 }]`, played from 0, never ducked or cut. Re-run `trailer garageband` after a re-cut; the old stem is left out of the guide. Music made there works as `music.file` too.
- You cannot hear. Measure (loudness per section, range, peaks) and ask the user to listen.

The team wants trailers that do not sound like stock EDM. Default to acoustic and physical sounds; electronic textures are a rare accent, not the bed.

- **Foley over synth**: steel, cloth, wood, stone, footsteps, breath and crowd beat sine sweeps and bit-crushed zaps. A synth riser is fine once per film, before the biggest hit; never as the transition on every cut.
- **Search the library before generating**: `node bin/trailer.js audio find "<words>" --role sfx --kind hit` lists measured sounds with their peak time (`peakAt`), length and an envelope strip. `audio show <id>` gives the details; `audio use <id> --project <dir>` copies the file into the project's `assets/` and prints the line to paste. Put `at` so the sound's peak lands on the hit: `at = hit time - peakAt`.
- Roles in the library: `sfx` (kinds hit, boom, whoosh, riser, sting, ambience, misc), `vo` (whole voice lines, transcribed, so search by the words), `vox` (grunts, shouts, efforts: layer one under a big strike), `music`.
- **Voice lines from the library** are real recordings and usually beat TTS for battle cries; use TTS for narration.
- **Music**: `node bin/trailer.js music brief --project <dir>` writes `.trailer/music-brief.md` with a Style, an Exclude list and bracketed section tags timed to the segments (from `segments[].cue` or the segment's place in the film). Paste it into Suno Custom mode with Instrumental on, make several takes and pick by ear against the section times. Release use needs a paid Suno plan and the official download. With a local ACE-Step 1.5 server (MIT) set `score.engine: acestep` and run `music generate --takes 2`. Then set `music.file` (and `bpm`) and run `trailer beats`.
- Keep `score.avoid` on unless the user asks for an electronic style; tune `score.style` and `score.mood` per game instead.
- Master: export brings the film to -14 LUFS with one steady gain and a -1 dB ceiling, so quiet stays quiet; check SFX peaks after a render (trailer-review).

## When a cut feels wrong

| Feels | Usually | Fix |
|---|---|---|
| Rushed | no holds after landings | add 0.5–1 s holds; lengthen the hero action |
| Flat | even shot lengths, no contrast | vary lengths; a breather before the climax; one silence beat |
| Noisy / shaky | accents on every beat | keep ≤ 3 full-frame accents; plain cuts elsewhere; lower `camera.energy` |
| Disconnected | cuts off the beat | `trailer beats`, fix `music.offset`, lengths in beats |
| Confusing | screen direction flips between shots | keep the 180° line in scenes; one subject per shot |
