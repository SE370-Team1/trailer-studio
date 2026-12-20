#!/bin/sh
# Both A/B picks reference the identical newly rendered picture; only CC0 lanes differ.
set -eu
cd "$(dirname "$0")"
mkdir -p out
ffmpeg -hide_banner -loglevel error -y -safe 0 -f concat -i concat.txt -i assets/studio-name-alpha.mov \
    -filter_complex_threads 2 -filter_complex '[0:v]settb=1/30,setpts=N[base];[1:v]settb=1/30,setpts=N[ink];[base][ink]overlay=0:0:eof_action=pass:repeatlast=0:alpha=straight[out]' \
    -map '[out]' -frames:v 450 -an -c:v libx264 -preset veryfast -threads 4 -crf 18 -pix_fmt yuv420p out/.review-picture.mp4
score='[1:a]aresample=48000,volume=0.355,apad=whole_dur=15[piano];[2:a]aresample=48000,volume=0.200,apad=whole_dur=15[strings]'
ffmpeg -hide_banner -loglevel error -y -i out/.review-picture.mp4 -i assets/piano-sketch.wav -i assets/bowed-strings-sketch.wav \
    -filter_complex_threads 2 -filter_complex "$score;[piano][strings]amix=inputs=2:normalize=0:duration=first[review]" \
    -map 0:v -map '[review]' -map_metadata -1 -map_chapters -1 -dn -c:v copy -c:a aac -b:a 192k -movflags +faststart -t 15 out/original-combat-baseline-A-score.mp4
ffmpeg -hide_banner -loglevel error -y -i out/.review-picture.mp4 -i assets/piano-sketch.wav -i assets/bowed-strings-sketch.wav \
    -i assets/cc0/wind-in-trees-samuelgremaud-547472-preview.mp3 -i assets/cc0/bigsoundbank-0128-sword-through-the-air.wav \
    -filter_complex_threads 2 -filter_complex "$score;[3:a]atrim=start=2.4:duration=15,asetpts=PTS-STARTPTS,volume=0.45,afade=t=in:d=0.42,afade=t=out:st=14.4:d=0.6[wind];[4:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.16,adelay=352000S:all=1,apad=whole_dur=15[swish];[piano][strings][wind][swish]amix=inputs=4:normalize=0:duration=first[review]" \
    -map 0:v -map '[review]' -map_metadata -1 -map_chapters -1 -dn -c:v copy -c:a aac -b:a 192k -movflags +faststart -t 15 out/original-combat-baseline-B-score-plus-cc0-foley.mp4
