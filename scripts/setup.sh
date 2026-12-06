#!/usr/bin/env bash
# 4가지 도구 준비: FFmpeg · Whisper · HyperFrames · Remotion (+ 한글 자막 폰트)
# 사용: bash scripts/setup.sh        → 설치
#       bash scripts/setup.sh --check → 설치 여부만 확인
set -u
cd "$(dirname "$0")/.."
ok(){ printf "  ✅ %s\n" "$1"; }; no(){ printf "  ❌ %s\n" "$1"; MISSING=1; }
MISSING=0

install() {
  case "$(uname -s)" in
    Darwin) command -v brew >/dev/null && brew install ffmpeg && brew install --cask font-nanum-gothic 2>/dev/null ;;
    Linux)  command -v ffmpeg >/dev/null || (sudo apt-get update && sudo apt-get install -y ffmpeg)
            fc-list | grep -qi nanum || sudo apt-get install -y fonts-nanum ;;
    *)      command -v ffmpeg >/dev/null || winget install -e --id Gyan.FFmpeg ;;
  esac
  python3 -m pip install -r requirements.txt
  npm install
}

[ "${1:-}" = "--check" ] || install

echo "도구 점검:"
command -v ffmpeg >/dev/null && ok "FFmpeg  — 자르기·내보내기" || no "FFmpeg"
python3 -c "import faster_whisper" 2>/dev/null && ok "Whisper — 자막 (faster-whisper)" || no "Whisper"
[ -d node_modules/hyperframes ] && ok "HyperFrames — HTML로 영상·모션그래픽" || no "HyperFrames"
[ -d node_modules/remotion ] && ok "Remotion — React로 영상·모션그래픽" || no "Remotion"
fc-list 2>/dev/null | grep -qi nanum && ok "한글 폰트 (나눔)" || echo "  ⚠️  한글 폰트(나눔고딕) 없음 — 자막이 깨질 수 있어요"
exit $MISSING
