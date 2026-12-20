---
name: studio-bumper
description: Make or adapt a three-second studio opening logo for a Trailer Studio project. Use for a bouncing mascot dot that turns to steam and reveals an editable studio wordmark.
---

Run from the Trailer Studio checkout:

```sh
node bin/trailer.js bumper --studio-name "Sussy Studio" --project projects/my-rpg
```

Use the studio credit the project owner approves. The command makes a new
`assets/branding/studio-bumper-*` folder each time. Keep its HTML and local GSAP
file together to revise the motion. The MP4 is picture-only. Record or assemble
original foley in GarageBand and export it as WAV; add it as a separate cue at
time zero. If there is no approved bounce, keep the opener silent. Never generate
a temporary synth effect for it.

The joke is one overshoot and a soft steam pop. Leave the wordmark still and
readable for at least a second. Allow the first gameplay shot to arrive by
three seconds. For a fixed-length cut, reclaim those three seconds elsewhere
instead of speeding up the beat that explains the game. Verify the early
bounce, steam transition and held credit, plus the pop in the mix.
