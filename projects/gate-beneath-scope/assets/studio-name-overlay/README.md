# Sussy Studio — 1.5-second name overlay

One hand-drawn wordmark written over the opening shot. No background, icon, extra illustration, or audio. The overlay sits in the lower middle; it does not delay or replace gameplay.

- **Edit:** `index.html` contains each handwritten SVG stroke and the paused HyperFrames timeline. Each stroke's `data-from` and `data-to` are local seconds. The SVG group's `transform` moves/scales the overlay. Use the existing `vendor/` directory alongside it.
- **Drop in:** `studio-name-alpha.mov` is silent ProRes 4444, 1920×804, 30 fps, straight alpha, 45 frames.
- **Timing:** Overlay from **0.000 to 1.500** over the first shot. First visible ink on frame 1, full name from frame 24 (0.800 s), hold through 1.310 s, fade out over the remainder. The rest of the trailer plays unchanged.
- **Review:** `proof-gameplay-1920x804.png` shows the hold over an existing in-game shot (`../footage/story-v5.mp4`), not the fresh opening edit.

## HyperFrames

Copy this folder into the composition's `assets/` and place the following inside the root, after the first picture element. Use an unused track index above picture and keep the host stacked above footage.

```html
<div id="studio-title-lane" class="clip"
     data-composition-id="studio-name-overlay"
     data-composition-src="assets/studio-name-overlay/index.html"
     data-start="0" data-duration="1.5" data-track-index="1"
     style="position:absolute;inset:0;z-index:20;pointer-events:none"></div>
```

Or use FFmpeg on a 1920×804/30 picture edit. Map the picture edit's audio, not the title; when the title ends the rest of the film passes through unchanged:

```sh
ffmpeg -i picture.mp4 -i studio-name-alpha.mov \
  -filter_complex "[0:v]setpts=PTS-STARTPTS[base];[1:v]setpts=PTS-STARTPTS[ink];[base][ink]overlay=0:0:eof_action=pass:repeatlast=0:alpha=straight[out]" \
  -map "[out]" -map 0:a? -c:v libx264 -pix_fmt yuv420p -c:a copy opening-with-name.mp4
```

To reproduce the alpha file after editing strokes, run `node render-overlay.mjs` from this folder (Trailer Studio's existing Sharp and FFmpeg; no browser or network). The vector timing helper accepts M, C, and l path commands. The first render removes no existing media.
