i=0; for r in "0 117" "117 234" "234 351" "351 468" "468 585" "585 702" "702 819" "819 938"; do echo "$i $r"; i=$((i+1)); done | xargs -P4 -L1 sh -c 'node render.js v $1 $2 seg/$0.mp4'
for i in 0 1 2 3 4 5 6 7; do echo "file seg/$i.mp4"; done > l.txt
ffmpeg -v error -y -f concat -i l.txt -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart final.mp4
