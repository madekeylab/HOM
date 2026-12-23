#!/bin/bash
# Full build. Needs: pip install bpy OpenEXR pillow scipy; Pretendard .otf files in $KB_FONT_DIR
# usage: KB_FONT_DIR=/path/to/pretendard ./make.sh WORKDIR OUT.mp4   (finished frames are kept, so it resumes)
set -euo pipefail
cd "$(dirname "$0")"; w=$1; out=$2; mkdir -p "$w"
export KB_FONT_DIR KB_FONT="$KB_FONT_DIR/Pretendard-SemiBold.otf"
python3 scene.py "$w/exr" 16 80 $(seq 0 299)
python3 comp.py "$w/exr" "$w/png" $(seq 0 299)
python3 sound.py "$w/sound.wav"
ffmpeg -v error -y -framerate 30 -i "$w/png/%04d.png" -i "$w/sound.wav" \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 16 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -t 10 "$out"
