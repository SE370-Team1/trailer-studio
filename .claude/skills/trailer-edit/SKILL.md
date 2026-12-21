---
name: trailer-edit
description: Editing grammar for Roblox trailers in Trailer Studio - energy arc, shot lengths per act, cuts on the beat, cutting into hits, drops and stopdowns, riser → near-silence → hit, a suckback and hit into every title card, hit-stop, speed ramps, flash limits, title hold times, and sound (organic score, ducking under voice, SFX on the hit, an ending that doesn't fade out). Use when timing cuts, laying out a segment's shots, adding SFX, choosing transitions or title motion, or when a cut feels rushed, flat, noisy or limp.
---

# Trailer editing grammar

Adapted from video-shotcraft (Apache-2.0, github.com/Vincentwei1021/video-shotcraft: rhythm cards, aesthetic rules, music-beat-sync, sound-design) and the LottieFiles motion-design skill (MIT; installed globally as `motion-design`, load it for title/caption motion detail), checked against the trailer research in `docs/trailer-playbook.md` (sources with URLs). Numbers marked *default* are craft defaults, not sourced. What the story shows and in what order is trailer-story's job; this skill is about time and sound.

## Energy arc (whole film)

| Part | Share | Energy | Job |
|---|---|---|---|
| Hook / Act 1 | ~25 % | starts high or with one strong image | first action by 5 s, genre clear, then the title (rules in trailer-story) |
| Title | 4–5 % | stopdown → hit | the name lands on a music hit after 0.5–1.5 s of near-silence, then holds |
| Features / Act 2 | ~40 % | alternate mid-high ⇄ low | one pillar per stretch; one signature technique per stretch, never repeated |
| Climax / Act 3 | ~25 % | highest | the main drop and the biggest moment; the only place for the heaviest accent |
| End card | ≥ 3 s | settle on a final hit | name + one CTA (trailer-story → Endings) |

Alternate energy inside the features: a fast montage stretch, then a calmer one (exploration, building). Drop the energy for a beat or two now and then so the whole stays high; back-to-back high energy reads as noise.

## Shot lengths

There is no objectively right average shot length (Lieu's samples: Baba Is You 4.25 s, Papers, Please 2.6 s, Call of Duty MWII 1.3 s). Cut at the pace the game needs and keep it legible. Working ranges (*default*):

| Where | Shot length |
|---|---|
| Act 1 (hook, setup, establishing) | 2.5–5 s |
| A mechanic being explained | 2.5–4.5 s |
| Act 2 (features) | 1.5–2.5 s |
| Act 3 (climax montage) | 0.4–1.2 s (12–36 frames at 30 fps); a shot over 2 s here is a planned hold or a mistake |
| Before the main title | one or two holds of 2–4 s |
| Gameplay / store-page cut for viewers who scrub | 3–5 s (sourced: Zukowski) |
| Hero action | ≥ 3 s |

- Never 5 or more shots in a row of near-equal length (`validate` warns). Vary them.
- Never more than 3 cuts in a row under 0.5 s, and no shot under 12 frames except a bumper shot or an impact flash.
- Slow is safer than fast: every round of feedback in the source projects asked for more time, never less. After a burst of fast cuts, hold twice as long as usual.
- Speed comes from acceleration: montage cuts that tighten (2b → 1b → ½b) build; even spacing plateaus.

## Cutting rules

1. **Cuts land on beats.** Write shot lengths in beats (`4b`, `2b`); set `music.offset` so 0:00 is a beat (`trailer beats` tells you). Planned projects with the orchestra score are already on the beat: keep whole beats when re-timing. `validate` warns about any cut more than 3 frames off a detected beat.
2. **Phrases for sections, beats for cuts.** Act changes, the drop, stopdowns and title cards go on 4- or 8-bar phrase boundaries. Single cuts go on beats or half-beats; cutting on every beat is for Act 3 only. In Acts 1–2 some cuts follow the action instead (*default*: at most ~60 % on the beat). A cut up to 2 frames off the beat can feel better than exact sync: trust the eye.
3. **Cut into a hit before it lands.** The shot starts 6–12 frames (0.2–0.4 s at 30 fps) before contact, so the viewer sees the wind-up; never cut in after the strike has landed. Record the contact as the shot's `hit` (seconds or beats from the shot start): `hit` ≥ 0.2 s. Cut out inside the hold after the hit or right on it, never mid wind-up (trailer-animation reads the pack clips' hit times).
4. **The beat sets timing, not amplitude.** Full-frame accents (white flash, `white` transition or `out: white`, slam title, impact frame, crash zoom) are big slams: **≤ 3 in the whole film** (`validate` counts flash/white transitions and slam titles), on the strongest hits, ≥ 16 beats apart (*default*). Other beats get plain cuts. A camera kick on a blow (trailer-camera skill) is part of the action, not a full-frame accent: every contact may have one, scaled to its power.
5. **Straight cuts by default.** Crossfades are exclamation points: at most one dissolve per 30 s outside a deliberate montage (*default*). Step through every transition for stray 1-frame flashes or black frames.
6. **One technique once.** A flash-cut burst, a freeze-frame, a crash zoom: each appears at most once or twice per film, or it stops meaning anything.

## Drop and stopdown

| | Drop | Stopdown |
|---|---|---|
| What | the full track returns after a build: the payoff | music (often the sound design too) cuts out for a moment, then returns with impact: punctuation |
| How many | exactly one main drop (*default*) | 1–3, each one beat to 1.5 s (*default*) |
| Where | late Act 2 or the start of Act 3, at 60–80 % of runtime (*default*); earlier feels flat, later the momentum is spent | before the drop, before the main title, to spotlight one line or one card |
| In trailer.yaml | the segment with `music: climax` starts on it | a `music: breath` segment, a shot with `silence: true` (stops all music until the next hit), or `out: black` into a black shot |

Under a stopdown keep one very low element (a held low string, room tone) so it reads as intent, not as a dropout.

## Riser → near-silence → hit

The dependable phrase for any big moment: a riser (or suckback, a reversed swell) builds, the bed falls away for **0.2–0.5 s of near-silence** (everything ≥ 30 dB under the peak; *default*), then the impact's transient lands on the downbeat with a short tail.

```yaml
- id: climax
  music: climax
  shots:
    - { id: c0, source: black, length: 0.4, silence: true }        # the void
    - { id: c1, scene: gb_clash, from: 1.6, length: 4b, hit: 0.3, action: "Hero Heavy1 into Boss; Boss staggers back; sword smear" }
  sfx:
    - { kit: rise-grief, at: 0 }       # kit "at" is the peak: the riser ends as the silence starts
    - { kit: impact-grand, at: 0.7 }   # 0.4 s black + c1's hit (0.3 s): on the contact frame
```

`sfx[].at` counts from the segment start; for a kit sound (or `align: hit`) it is when the sound peaks. To land a sound on a shot's contact: `at` = the shot's start inside the segment + its `hit`. The SFX transient sits on the contact frame or up to 2 frames after it, never before. Compose cuts a ringing tail at the start of a `silence: true` shot.

## A suckback and a hit into every title card

Every title card, date and end card gets its own sound: a suckback (short reversed swell, or a `whoosh-*`/`rise-*` that peaks on the card) and a hit whose transient lands on the card's first fully visible frame. Title `at` and SFX `at` both count from the segment start, so the hit goes at title `at` + the title's animate-in time.

```yaml
title: { text: "THE GATE IS OPEN", style: slam, at: 2.0, length: 2.2 }
sfx:
  - { kit: whoosh-heavy, at: 2.2 }    # peaks as the card lands (0.2 s slam animate-in)
  - { kit: impact-deep, at: 2.2 }
```

## Recipes in trailer.yaml

**Cold-open bumper** (the trailer's first 1–2 s, for combat and action games; story/RPG openings follow trailer-story's cold-open rule): three of the best shots at 9 frames each, hard cuts, then 6 frames of pure black and silence, then the title.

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

**Hit-stop / impact** (combat): build it in the Eclipse scene, not in the edit: `time` rate 0.25 around contact, `Flash` ≤ 2 frames, `Impact` 0.1 s, a decaying `Shake`. Hit-stop grows with the weight of the hit (frame counts: trailer-animation → hit-stop). Sync an SFX impact to the contact frame.

**Speed ramp**: one per 8-bar phrase at most (*default*). Ramp down to 20–40 % speed over 6–12 frames during the riser or suckback, hold the slow part through the anticipation (≥ 1.5 s for a key moment), then snap back to 100 % (or cut) exactly on the hit: return faster than you left. Use the scene's `time` rates (keeps the camera smooth), or a `file` shot with `rate: 0.5`. Don't ramp every shot.

**Flash-cut burst** (climax crown, once per film): 3 shots of the same subject getting closer (wide → medium → close), cuts tightening 22f → 18f, `transition: flash` on the segment, then hold the close-up ≥ 2 s. It counts as one of the 3 full-frame accents.

## Flashes

- **Hard limit: never more than 3 flashes in any 1 s** (WCAG 2.3.1; delivery trailers are run through a flash analyser). House default: ≤ 2 flashes or impact frames per second, each ≤ 2 frames, and no saturated-red flashes.
- ≤ 3 full-frame accents per film (Cutting rule 4).
- `validate` counts the planned accents; trailer-review has a rough luminance flash check for the render. Step through the climax frame by frame too.

## Titles and captions

Copy rules (≤ 6 words, See-n-Say, specific) are in trailer-story. Timing:

- **Hold** (from the frame it is readable until it starts to leave): ≥ max(1.2 s, 0.5 s + 0.3 s × words). `validate` warns below it. For long words also check ≥ 2 × characters ÷ 17 s ("ENTER THE DEPTHS", 16 characters → 1.9 s) and use the larger. A viewer should be able to read it twice.

  | Words | 1 | 2 | 3 | 4 | 5 | 6 |
  |---|---|---|---|---|---|---|
  | Minimum hold | 1.2 s | 1.2 s | 1.4 s | 1.7 s | 2.0 s | 2.3 s |

- **In**: ease-out (fast in, soft land), 6–12 frames, landing on the beat and the title hit: impact and slam titles in 0.2–0.3 s, feature titles in 0.4–0.5 s. **No motion while it is read. Out**: ease-in at ~70 % of the entrance time on the next downbeat, or a hard cut with the picture.
- Text is the only thing competing for attention while it is up. A title never shares the frame with a caption in the same screen zone. Safe areas, legibility and caption limits are checked in trailer-review.
- Titles say what the footage proves; don't repeat the voice line word for word.
- Cinematic, voice-less trailers tell the story with title cards instead: `card` (lore line + `sub`, slow push), `slam` (one or two words on the biggest hit, once or twice per film), `chapter` (time or place marker; `echo` draws a giant outline word behind it, e.g. `echo: "1 DAY"` under "ONE DAY DOWN HERE"), `logo` (game logo + `sub` such as the release line). They use `brand.display`. Pair them with `transition: white` / `out: white` for burn-to-white cuts (these count as accents) and `out: black` before a silence. Example: `projects/the-gate-beneath`.

## Sound

- **Audio first.** Choose the music approach (orchestra score, `music.file`, GarageBand bounce) before cutting picture; trailers are cut to music. The music must change over time (intro, build, climax, end) and ramp to a big finish. A flat in-game loop flattens the pace; "the music hits too late" is the most common note.
- **Never music alone.** Game sound and ambience sit under it on every shot (ambience about 25–30 dB under the music, *default*), foley on every visible contact (footstep, swing, hit). Music with no SFX feels dry and lifeless.
- **Voice on top, music ducked.** Music sits 8–12 dB lower under VO (*default*), with a ~4-frame attack and a 20–30-frame release. Compose does this automatically: about −9 dB (gain 0.36) under each line, ramping down over the 0.3 s before the first word and back up over 0.7 s (21 frames at 30 fps); lines less than 1.2 s apart share one dip; `music.duck: false` turns it off. No VO on the drop or a big hit; keep the last 20–30 % VO-free except one short line into the title (*default*).
- **SFX on actions the music doesn't cover**: whoosh on fast camera moves, impact on contacts and title hits, riser into the climax. Add them per segment as `sfx: [{ kit: rise-grief, at: 8b, volume: 0.7 }]` (recorded-orchestra kit; `at` is the moment it peaks) or `{ file, at, volume }`. Each one is its own clip on the timeline. Line them up on the shots' `hit` times (above).
- Don't put an impact on every kick drum; the music already has it. Tonal SFX must be in the score's key.
- Power comes from dynamic range: keep the bed soft to medium before a hit. Don't compress the whole mix to reach a loudness number.
- Use only sounds you have rights to (CC0 from Freesound, your own Roblox audio, or a licensed library); keep a credits file in the project's `assets/`. The Roblox gameplay preview takes instrumental music only (no lyrics) and no VO.

### The ending: no plain fade-out

The score resolves on a hit or a held final chord timed to the end card, then rings out; it never just fades under the title. Put `hit-final` (kit) or a last impact on the end card's first frame, and let its tail carry the card. Compose fades the music clip over its last 1 s (orchestra score) or 3 s (`music.file`): the music's own final hit must land before that fade starts, or the ending is a fade after all. This replaces older advice to fade the last 5–7 s.

### Sound palette: organic first

Sound is the user's top priority: mournful and grand, like people playing in a hall, never like a machine. The default is the studio's own orchestra: real recordings (VSCO 2 CE and VCSL, both CC0; `trailer sfx setup` once), no synthesis.
- **Score**: `score.engine: orchestra` writes music to the cut each build. Lament (solo cello, piano, low strings) → build → drive → a breath of silence → climax (brass, drums, gong) → resolve. Shape it with `segments[].music` and `energy`; keep the hook quiet (≤ 0.35) or the climax has nowhere to go. It is rebuilt when the cut changes; `score.mid` can be opened in GarageBand to re-orchestrate by hand.
- **Kit** (`trailer sfx kit` lists and renders it): impact-*, braam-*, hit-final, rise-*, whoosh-*, cry-*, stab-*, bell-toll, drone-*. The kit is in D minor: re-render with `--key` for another key; keep chordal ones (braam-grief, rise-grief, hit-final) out of major-key scores.
- **GarageBand's loops, effects and instruments** may only be used inside GarageBand, to make the user's own soundtrack (Apple's licence, "Digital Materials"). Never sample them into the kit, catalogue them or copy a loop file out (`trailer audio import` refuses Apple Loops folders). The route that is allowed: `trailer garageband --project <dir>` writes `.trailer/garageband/guide.wav` (voice, music and studio SFX on the cut), `score.mid` and `cues.md` (every cut, title, line and silence in seconds and bar.beat at the film's bpm). The user lays loops/effects in GarageBand ("Transition Effects", "Cinematic Transition", "Jam Pack Symphony Orchestra"), mutes the guide and exports a WAV of the whole film; it comes back as `stems: [{ file: assets/garageband/sfx.wav, volume: 1, offset: 0 }]`, played from 0, never ducked or cut. Re-run `trailer garageband` after a re-cut; the old stem is left out of the guide. Music made there works as `music.file` too.
- You cannot hear. Measure (loudness per section, range, peaks) and ask the user to listen.

The team wants trailers that do not sound like stock EDM or a generic hybrid orchestral track. Default to acoustic and physical sounds; electronic textures are a rare accent, not the bed.

- **Foley over synth**: steel, cloth, wood, stone, footsteps, breath and crowd beat sine sweeps and bit-crushed zaps. A synth riser is fine once per film, before the biggest hit; never as the transition on every cut. Organic stand-ins for hybrid sounds: taiko, gran cassa and low strings for sub hits; bowed cymbals and string clusters for risers; brass braams and choir swells.
- **Search the library before generating**: `node bin/trailer.js audio find "<words>" --role sfx --kind hit` lists measured sounds with their peak time (`peakAt`), length and an envelope strip. `audio show <id>` gives the details; `audio use <id> --project <dir>` copies the file into the project's `assets/` and prints the line to paste. Put `at` so the sound's peak lands on the hit: `at = hit time - peakAt` (or `align: hit`).
- Roles in the library: `sfx` (kinds hit, boom, whoosh, riser, sting, ambience, misc), `vo` (whole voice lines, transcribed, so search by the words), `vox` (grunts, shouts, efforts: layer one under a big strike), `music`.
- **Voice lines from the library** are real recordings and usually beat TTS for battle cries; use TTS for narration.
- **Music**: `node bin/trailer.js music brief --project <dir>` writes `.trailer/music-brief.md` with a Style, an Exclude list and bracketed section tags timed to the segments (from `segments[].cue` or the segment's place in the film). Paste it into Suno Custom mode with Instrumental on, make several takes and pick by ear against the section times. Release use needs a paid Suno plan and the official download. With a local ACE-Step 1.5 server (MIT) set `score.engine: acestep` and run `music generate --takes 2`. Then set `music.file` (and `bpm`) and run `trailer beats`.
- Keep `score.avoid` on unless the user asks for an electronic style; tune `score.style` and `score.mood` per game instead.
- **Master**: export brings the film to -14 LUFS integrated with one steady gain and a -1 dB true-peak ceiling, so quiet stays quiet; check SFX peaks after a render (trailer-review).

## When a cut feels wrong

| Feels | Usually | Fix |
|---|---|---|
| Rushed | no holds after landings; titles shorter than the hold formula | add 0.5–1 s holds; lengthen the hero action; fix title lengths |
| Flat | even shot lengths, no contrast, music at one level | vary lengths; a breather before the climax; one stopdown; one clear drop |
| Noisy / shaky | accents on every beat | ≤ 3 full-frame accents; plain cuts elsewhere; lower `camera.energy` |
| Weak hits | cut in after contact; SFX early; no silence before the hit | start 6–12 frames before contact; SFX on the `hit` frame; 0.2–0.5 s of near-silence first |
| Disconnected | cuts off the beat | `trailer beats`, fix `music.offset`, lengths in beats |
| Limp ending | the music fades under the end card | end on `hit-final` on the card's first frame; card ≥ 3 s |
| Confusing | screen direction flips between shots | keep the 180° line in scenes; one subject per shot |
