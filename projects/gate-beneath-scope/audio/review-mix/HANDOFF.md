# Gate Beneath | music-only audition

**This is an audition, not a trailer export or a replacement for the editable stems.** The mix contains only the original performed GarageBand Steinway piano and native bowed String Ensemble performances. No sound effects, game audio, mic capture, Apple Loops, new generated notes, or synthetic instruments were added. The editable performance is in `../Gate Beneath - Acoustic Score Review.band`.

| Timeline asset | Start | Source in / duration | Review gain |
| --- | ---: | ---: | ---: |
| `../piano-score-review.wav` | 00:03.000 | 00:00.000 / 02:57.000 | −10 dB |
| `../bowed-strings-score-review.wav` | 00:03.000 | 00:00.000 / 02:57.000 | −14 dB |

GarageBand removed three seconds of common head silence when bouncing. Set each stem's in-point to zero on its own lane, then position both on the trailer at 00:03.000. Do not also play the audition mix or either 12-second sketch over the stems.

## Picture handoff

- Keep the real opening and studio typography clear. First piano attack: 00:03.088; leave the air before the string reply at 00:09.129. The later piano cues at 00:15.123 and 00:22.547 bracket, rather than fill, the early story.
- Give airship, notebook, and quieter Windfall images room to breathe. Strings speak briefly at 00:39.117 and 00:54.106. The audition falls below −50 dBFS from 00:57.237 to 02:09.065; 01:08–02:08 is digital silence, reserved for actual game audio and the approved sound effects.
- Piano returns at 02:09.065, then strings at 02:15.116 and piano at 02:24.052. At the threshold, use strings and genuine game ambience rather than adding an impact. Strings subside by 02:47.912.
- The title's piano enters at 02:54.006, just ahead of the picture cut's 02:54.150 overlay. Keep the click/impact lane completely clear on the title; the piano is below −50 dBFS by 02:56.482 and decays naturally through the end.

## Verification and provenance

`gate-beneath-score-audition.wav`: exactly 180.000 seconds, 7,938,000 samples per channel at 44.1 kHz, stereo PCM 24-bit, −10.1 dBTP and −25.6 LUFS integrated. The audition uses fixed gains to leave headroom for dialogue and native gameplay; it is not normalized to a delivery loudness. Time marks indicate approximate audible boundaries at a −50 dBFS threshold, not MIDI trigger positions.

Reproduce from the `audio/` folder:

```sh
ffmpeg -n -i piano-score-review.wav -i bowed-strings-score-review.wav \
  -filter_complex '[0:a]volume=-10dB,adelay=3000:all=1[p];[1:a]volume=-14dB,adelay=3000:all=1[s];[p][s]amix=inputs=2:duration=longest:normalize=0[out]' \
  -map '[out]' -map_metadata -1 -c:a pcm_s24le review-mix/gate-beneath-score-audition.wav
```
