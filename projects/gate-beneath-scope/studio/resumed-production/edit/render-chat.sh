#!/bin/sh
set -eu
cd "$(dirname "$0")"
m=out/The-Gate-Beneath-3min.mp4
o=out/The-Gate-Beneath-3min-chat.mp4
[ ! -e "$o" ] || { echo 'Existing chat render preserved'; exit 1; }
f=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$m")
[ "$f" = 5400 ] || exit 2
l=$(mktemp -d review/chat-rate.XXXXXX)/fit
ffmpeg -v error -nostdin -i "$m" -map 0:v:0 -an -vf scale=1280:536 -c:v libx264 -threads 3 -preset veryfast -b:v 735k -pix_fmt yuv420p -pass 1 -passlogfile "$l" -f null /dev/null
ffmpeg -v error -nostdin -i "$m" -map 0:v:0 -map 0:a:0 -vf scale=1280:536 -c:v libx264 -threads 3 -preset veryfast -b:v 735k -pix_fmt yuv420p -pass 2 -passlogfile "$l" -c:a aac -b:a 110k -video_track_timescale 30000 -movflags +faststart "$o"
python3 - "$o" <<'PY'
import json,sys,subprocess
from pathlib import Path
p=Path(sys.argv[1])
d=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(p)]))
v,a=d['streams'];assert v['nb_frames']=='5400' and v['duration_ts']==5400000 and v['avg_frame_rate']=='30/1' and v['width']==1280 and v['height']==536 and a['codec_name']=='aac' and p.stat().st_size<20*1024**2 and float(d['format']['duration'])==180
print(p.resolve(),p.stat().st_size)
PY
