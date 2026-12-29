#!/bin/sh
# GLB 경량화(정점 병합 + 양자화). 별도 디코더 없이 Three.js가 바로 읽는다.
# 사용: npm i -g @gltf-transform/cli  후  sh tools/blender/optimize.sh
cd "$(dirname "$0")/../../assets/models" || exit 1
ls districts/*.glb props/*.glb | xargs -P 4 -I{} sh -c 'gltf-transform weld {} {} >/dev/null && gltf-transform quantize {} {} --quantize-position 16 --quantize-normal 8 --quantize-color 8 --quantize-texcoord 12 >/dev/null || echo "실패 {}"'
du -sh districts props
