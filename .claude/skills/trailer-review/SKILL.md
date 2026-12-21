---
name: trailer-review
description: Review a Roblox trailer before it ships - the automatic gates (trailer validate warnings, capture warnings) and the manual checks on a render (contact sheets, first-6-s promise, 6×1 s microtrailer strip, muted watch, phone-size watch, flash check, still shots, titles and safe areas, captions, loudness, chapters, licences, Roblox gameplay-preview lint) - then list fixes against trailer.yaml. Use after a render, before a delivery render, or when the user asks "is it good / ready to upload?".
---

# Trailer review

Look at the video, don't assume. Two passes: the automatic gates (cheap, run them first), then the manual checks on a draft render. Numbers marked *(default)* are craft defaults, not sourced; sources are in `docs/trailer-playbook.md`.

## 1. Automatic gates

`trailer validate` (also part of `build`) prints these warnings. They are warnings, not errors: a film may break one on purpose, but say which and why.

| Warning | Rule | Usual fix |
|---|---|---|
| no brief / empty `brief.message` | every film has one message to prove | write `brief` (trailer-story §1) |
| hook late | the first shot with `action` or `hit` starts (or hits) by 5 s (10 s for teaser and cinematic); a title alone does not count | move the first action earlier or shorten the cold open (hook rule: trailer-story §3) |
| scene shots without `action` | characters standing still was a real failure | write the beat sheet (trailer-shots), then `action` and `hit` |
| title too short | on screen ≥ 0.5 s + 0.3 s per word, at least 1.2 s (a 1–2 word `slam` needs less) | lengthen the title or cut words |
| title too long | ≤ 6 words per card | split it or cut words |
| more than 3 full-frame accents | flash/white transitions + slam titles ≤ 3 per film | keep the 3 biggest hits, plain cuts elsewhere |
| 5+ consecutive shots of near-equal length | lengths within 10 % plateau | vary lengths; tighten toward the climax (trailer-edit) |
| end card short | end card ≥ 3 s (shorter only in short ad cuts) | hold the CTA/logo longer |
| film length outside the range for `brief.type` | ranges in trailer-story §2 | change the length or the type |
| chapter under 10 s, voice line past its segment, cut off the beat | YouTube chapters; voice fit; cuts within 3 frames of a beat | merge chapters; move or shorten the line; lengths in beats |

Capture warnings are gates too (what each means: roblox-trailer → Capture):
- **Still shots**: "shot <id> barely moves" means frozen poses, a stuck camera or a hold that ran out. Look at that shot's frames; a still shot passes only when it is meant to be still and something in it breathes.
- **Stale or missing shots**: the Storyboard and `trailer review` (shot board, `out/shot-review.html`) show each shot's state; nothing ships with a stale or placeholder shot.

## 2. Look at the render

Start with `node bin/trailer.js check out/<slug>.mp4`. It writes `<slug>.sheet.jpg` (a frame every 1.5 s), `<slug>.first6.jpg` (the first 6 s) and `<slug>.micro.jpg` (6 frames across the first minute) next to the video. It also reports loudness against -14 ±1 LUFS and true peak ≤ -1 dBTP, more than 3 flashes in any second, stretches of 2 s or more where the picture is frozen, and a first 3 s with no movement. Read the three images. The commands below do the same by hand, and add the phone-size strip.

From the project folder, on a draft export (`out/<slug>.mp4`):

```bash
V=out/<slug>.mp4
# whole film: one frame every 1.5 s
ffmpeg -v error -i $V -vf "select='not(mod(n\,45))',scale=480:-1,tile=5x8" -frames:v 1 .trailer/sheet.jpg
# first 6 s: 12 frames (the promise)
ffmpeg -v error -t 6 -i $V -vf "fps=2,scale=480:-1,tile=6x2" -frames:v 1 .trailer/first6.jpg
# microtrailer strip: one frame from each 10 s of the first minute
ffmpeg -v error -ss 5 -t 60 -i $V -vf "fps=1/10,scale=480:-1,tile=6x1" -frames:v 1 .trailer/micro.jpg
# phone size: the first 10 s at 390 px wide, one frame a second
ffmpeg -v error -t 10 -i $V -vf "fps=1,scale=390:-2,tile=5x2" -frames:v 1 .trailer/phone10.jpg
# loudness and true peak
ffmpeg -hide_banner -nostats -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A15 Summary
# flash check: luminance jumps of >= 25/255 (about 10 %); more than 6 in any second = more than 3 flashes
ffmpeg -v error -i $V -vf "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=.trailer/yavg.txt" -f null -
grep -o 'YAVG=[0-9.]*' .trailer/yavg.txt | cut -d= -f2 | awk -v fps=30 '{y[NR]=$1} END{for(i=2;i<=NR;i++){d=y[i]-y[i-1]; t[i]=(d>=25||d<=-25)} bad=0; for(i=2;i<=NR-fps+1;i++){n=0;for(j=i;j<i+fps;j++)n+=t[j]; if(n>6){printf "over 3 flashes/s near %.1fs\n",i/fps; bad=1; i+=fps}} if(!bad) print "flash check ok"}'
```

Read the images, then hold specific moments with `npx hyperframes snapshot --at <t,...>` inside `.trailer/hf` (or read frames with ffmpeg `-ss`). Set `fps=` in the flash check to the film's frame rate. The flash check is a rough average-luminance test; for a commercial release the user can run a Harding/PSE analyser.

## 3. Manual checks

| Area | Pass when |
|---|---|
| First 6 s vs promise | `first6.jpg` shows the same promise as the thumbnail and the video title, and shows the game being played; no logo, black or slow pan first |
| Microtrailer strip | each of the 6 frames in `micro.jpg` reads alone, out of context: no black, no logo, no half-faded title (Steam cuts 6 × 1 s clips from the first trailer automatically; other feeds sample the same way) |
| Muted watch | with the sound off (read the sheets without the transcript), a viewer can name the genre, the brief's message and the call to action. Every voice line that carries information has a card or a matching picture within 1 s |
| Phone size | in `phone10.jpg` the subject, the action and every word of the first 10 s read at 390 px wide; ask the user to watch the first 10 s on a phone too |
| Flashes | the flash check passes: ≤ 3 flashes in any 1 s, no saturated-red flash (limits: trailer-edit → Flashes) |
| Still shots | no shot looks frozen in the sheet (compare with capture's "barely moves" list) |
| Honesty | everything shown exists in the game today (no cut features, no AI key art); `in_game: false` on every shot the game can't produce |
| Pacing | a visible change about every 3 s in feature segments; shots over ~4 s only as planned breathers *(default)* |
| Dynamics | loudness range (LRA) about 8 LU or more *(default)*: a quiet opening, near silence before the peak, the climax clearly loudest; the music ends on a hit or a held chord, not a limp fade |
| Placeholders | none left (the `PLACEHOLDER` tag would show in the frame) |
| Ending | end card ≥ 3 s with game name and one call to action ("Play free on Roblox", a correct date); no social handles or URLs |
| Chapters | first at 0:00, each ≥ 10 s, ≥ 3 chapters (`out/<slug>.chapters.txt`) |
| Licences | music licensed for YouTube; voice engine allowed for this use (Mimvox = non-commercial only); Roblox assets are the user's or licensed; paid animation packs not published as files |
| Specs | 1920×1080, 30 or 60 fps, H.264 + AAC 48 kHz, duration as planned (ffprobe) |

### Titles and safe areas

| Check | Pass when |
|---|---|
| Reading time | on screen ≥ 0.5 s + 0.3 s per word, at least 1.2 s *(default formula; validate checks it; title timing rules: trailer-edit)*; ≤ 6 words |
| Copy | says something specific about this game; spelled right; dates unambiguous ("February 5"); no generic claims ("epic", "many weapons") |
| Title-safe (16:9) | inside a 5 % margin on each side (90 % box) |
| Roblox surfaces | nothing essential in the bottom 10–15 % of the frame: player-count metadata covers it on Roblox, and the progress bar on YouTube |
| 9:16 safe zone (vertical cut) | on 1080×1920, no text in the top 288 px, bottom 672 px, left 48 px or right 192 px (Google's vertical template; about 840×960 px left) |
| Legibility | stroke, shadow or plate behind text; about 4.5:1 contrast *(default)*; no title shares the frame zone of a caption |

### Captions (SRT and burned-in)

| Check | Pass when |
|---|---|
| Line length | ≤ 42 characters per line (≤ 40 preferred), ≤ 2 lines |
| Speed | ≤ 17–20 characters per second (17 for a young audience) |
| Duration | each caption 0.83–7 s |
| Size (burned-in) | ≥ 46 px text height at 1080p; on a vertical cut, captions are burned in for all voice |
| Content | matches the voice; key non-speech sounds captioned ("[roar]") when captions carry the story |

### Loudness

| Check | Pass when |
|---|---|
| Integrated | -14 LUFS ±1 LU (YouTube turns louder masters down) |
| True peak | ≤ -1 dBTP (≤ -2 dBTP if the master is louder than -14) |
| Voice | clearly above the music; music ducked about 8–12 dB under voice *(default)*; no clipping |

### Roblox gameplay preview lint

Run on the preview cut only (its rules: roblox-trailer → Deliverables). It fails when any of these is true:
- a shot has `in_game: false`, or shows content not live in the game today, or removed content;
- any `vo`, narration or voice chat, or music with lyrics;
- a title other than the logo, or text with promotional or subjective words ("best", "new", "free", "%", a price);
- the cut is longer than 30 s;
- graphics beyond what players see (Blender renders, effects the game doesn't have).

## Report

Give the user a short verdict, then fixes as trailer.yaml edits (segment, shot, field, new value) ordered by impact; work through notes from the end of the film backwards so earlier times stay valid. `build`, then `export --quality draft` to check fixes; the final `delivery` export is the user's to start, after their own timeline edits. On delivery: the MP4 path, chapters to paste in the description, the SRT to upload as subtitles. Never upload it yourself.
