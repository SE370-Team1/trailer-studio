# Record and export the studio opener's sound in GarageBand

The three-second opener needs two contacts and a puff, not a score. Record three short takes on separate audio tracks. Use a quiet room; leave the metronome and guide out of the exports.

| Picture cue (from the start of the opener) | Try this |
| --- | --- |
| 0.46 s · first landing | Tap a hollow cardboard box with two fingertips for a low, dry knock. |
| 1.02 s · rebound | Tap the same box more lightly with one fingertip. Use a second take, not a pitched copy. |
| 1.32 s · steam reveal | Record a short breath across, not into, the microphone. Let it fade before the lettering holds. |

## Export one sound without the music

1. In GarageBand, click **Solo** (headphones) on just the effect track. Play it back: listen for the impact and its full decay, with no guide or score.
2. Turn **Cycle** on. Drag the yellow area in the ruler from just before the sound through the end of its decay.
3. Choose **Share → Export Song to Disk**, set the format to **WAVE**, and tick the option to export the cycle area. Save under the trailer project's `assets/foley/` folder. Repeat for each take.
4. In the opening segment of `trailer.yaml`, place the files on separate cues. These times assume each WAV starts at its sound; if a take has a long lead-in, trim it in GarageBand first. Keep other existing cues when editing:

   ```yaml
   sfx:
     - { file: assets/foley/landing.wav, at: 0.46 }
     - { file: assets/foley/rebound.wav, at: 1.02 }
     - { file: assets/foley/puff.wav, at: 1.32 }
   ```

Rebuild the timeline and watch the first three seconds. If the landing feels late, align the **first knock** with contact, not the loudest part of the waveform.

For a full-length bass or percussion layer, solo that track and export the whole cut from zero. Use the [GarageBand bridge](garageband-mcp.md) in stem mode, not music-replacement mode. Apple notes that export can trim silence at the edges: verify both the length and the first audible cue before using the stem. A short one-shot does not need a three-minute silent tail.

Apple allows bundled loops in original soundtracks, including commercial videos, but not as standalone downloads or repackaged sound effects. For reusable WAVs, use your own recordings or material licensed for that purpose. No system-library extraction is needed.

[Apple: Export songs to disk](https://support.apple.com/guide/garageband/export-songs-to-disk-or-icloud-gbnd7cbf5ed9/mac) · [Apple: Using GarageBand loops in commercial work](https://support.apple.com/en-us/102034)
