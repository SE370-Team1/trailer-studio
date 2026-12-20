#!/bin/sh
set -eu
cd "$(dirname "$0")"
for n in 1 2 3 4; do
 case "$n" in 1) f=126; a=0.00046; x=0.12;; 2) f=111; a=0.00055; x=0.65;; 3) f=126; a=0.00068; x=0.52;; 4) f=87; a=0.00002; x=0.5;; esac
 ffmpeg -nostdin -y -v error -i "plate-0$n.png" -vf "scale=2560:-1,zoompan=z='1.014+$a*on':x='(iw-iw/zoom)*($x+0.001*on)':y='(ih-ih/zoom)*0.5':d=${f}:s=1920x804:fps=30,format=yuv420p" -frames:v "$f" -an -threads 4 -c:v libx264 -preset veryfast -crf 18 "shot-0$n.mp4" &
done
wait
printf "file 'shot-01.mp4'\nfile 'shot-02.mp4'\nfile 'shot-03.mp4'\nfile 'shot-04.mp4'\n" > assembly.txt
mkdir -p ../../out
ffmpeg -nostdin -y -v error -f concat -safe 1 -i assembly.txt -c copy -movflags +faststart ../../out/the-gate-beneath-illustrated-opening.mp4
