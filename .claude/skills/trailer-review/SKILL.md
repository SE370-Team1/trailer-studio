---
name: trailer-review
description: Review a rendered Roblox trailer before it ships - watch a contact sheet and key frames, check the hook, pacing, captions, titles, audio loudness, YouTube chapters and licences - then list fixes against trailer.yaml. Use after a render, before a delivery render, or when the user asks "is it good / ready to upload?".
---

# Trailer review

Look at the video, don't assume. From the project folder:

```bash
ffmpeg -v error -i out/<slug>.mp4 -vf "select='not(mod(n\,45))',scale=480:-1,tile=5x8" -frames:v 1 .trailer/sheet.jpg   # one frame every 1.5 s
ffmpeg -hide_banner -i out/<slug>.mp4 -af ebur128 -f null - 2>&1 | grep -A3 Summary                                      # loudness
```

Read the sheet image, then hold specific moments with `npx hyperframes snapshot --at <t,...>` inside `.trailer/hf` (or read frames with ffmpeg `-ss`).

## Checklist

| Area | Pass when |
|---|---|
| Hook | Real game action in the first frame; the main promise readable by 5 s; no logo first |
| Honesty | Everything shown exists in the game today (no cut features, no AI key art) |
| Pacing | No shot over ~4 s in feature segments except a planned breather; a visible change every 3 s |
| Dynamics | Loudness range (LRA) about 8 LU or more: a quiet opening, near silence before the peak, the climax clearly loudest |
| Placeholders | None left (`PLACEHOLDER` tag would show in the frame) |
| Titles | ≤ 5 words, spelled right, inside the title-safe 80 % box, on screen ≥ 1.5 s |
| Captions | Match the voice; don't cover titles or the action; readable on a phone |
| Audio | Integrated loudness about -14 LUFS (YouTube), true peak ≤ -1 dB; voice clearly above music; no clipping |
| Ending | CTA held ≥ 4 s with game name and where to play |
| Chapters | First at 0:00, each ≥ 10 s, ≥ 3 chapters (`out/<slug>.chapters.txt`) |
| Licences | Music licensed for YouTube; voice engine allowed for this use (Mimvox = non-commercial only); Roblox assets are the user's or licensed |
| Specs | 1920×1080, 30 or 60 fps, duration as planned (ffprobe) |

## Report

Give the user a short verdict, then fixes as trailer.yaml edits (segment, shot, field, new value) ordered by impact. `build`, then `export --quality draft` to check fixes; the final `delivery` export is the user's to start, after their own timeline edits. On delivery: the MP4 path, chapters to paste in the description, the SRT to upload as subtitles. Never upload it yourself.
