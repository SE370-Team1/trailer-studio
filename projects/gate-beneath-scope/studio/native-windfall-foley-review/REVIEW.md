# The Gate Beneath: original combat animation baseline

A reversible 15-second sound check, not a final cut or a newer animation build. The edit comes from the adjacent `native-windfall-review`. The capture's existing UI/debug indicators and character animations are unchanged.

## A/B review

| Version | What to listen for |
| --- | --- |
| A: `out/original-combat-baseline-A-score.mp4` | Original GarageBand Steinway and bowed strings only. |
| B: `out/original-combat-baseline-B-score-plus-cc0-foley.mp4` | Same picture and score, with quiet trees and a single Claymore swish. |

### Editable HyperFrames lanes

| Lane | Cue and timing | Reason |
| --- | --- | --- |
| 4 · `cc0-tree-wind-stereo` | **00.000–15.000**. Stereo source from 2.400 s; gain 0.45, fades 0.42 s in and 0.60 s out. | One continuous low outdoor bed across the village and its wooded fight cut. |
| 5 · `cc0-claymore-air-swish` | **07.333–07.796**. Gain 0.16. The strongest pulse lands at **07.464**, cut frame **224**, during the blade changing direction in shot 03. | The blade's motion is visible, but its contact material isn't confirmed. A swish reads without inventing a hit. |

No metal clash, footsteps, fake impact, native game audio, or additional music. Tracks 2–3 are the original unmodified GarageBand WAVs with the original volumes. Muting/removing lanes 4–5 restores the score-only picture edit. No changes to the original folder or full trailer.

## Provenance

- Wind: SamuelGremaud, [WIND - 1 (CC0)](https://freesound.org/people/SamuelGremaud/sounds/547472/), [public HQ player audio](https://cdn.freesound.org/previews/547/547472_8031303-hq.mp3). Exact local copy from `audio/cc0/ambience`.
- Swish: Joseph Sardin, [Sword Through the Air (CC0)](https://bigsoundbank.com/sword-through-the-air-s0128.html), [official WAV](https://bigsoundbank.com/UPLOAD/bwf-en/0128.wav). Exact local copy from `audio/cc0/combat`.
- [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

`evidence/attack-first-12-frames.jpg`: frame-by-frame timing check; shot 03 starts at 7.233 s. Rebuild the two temporary exports with `sh render-comparison.sh`. Edit `index.html` for HyperFrames.
