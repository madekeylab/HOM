# 클로드로 영상 편집

세팅 4단계면 끝.

1. **OPEN CLAUDE CODE** — 데스크탑 앱을 내려받고 이 폴더를 클로드 코드로 엽니다.
2. **CREATE FOLDERS** — 이미 준비됨: `영상편집/원본` · `참고` · `완성본` (+ `배경음`)
3. **INSTALL 4 TOOLS** — 클로드에게 **"준비해 줘"** (FFmpeg · Whisper · HyperFrames · Remotion 설치·점검)
4. **MY STYLE** — `참고/`에 영상 3개를 넣고 **"베끼지 말고 영감만 받아서 내 스타일 기준 3가지로 요약해 줘"**

이제 촬영본을 `영상편집/원본/`에 넣고 **"편집해 줘"**.
무음 구간 자르기 → 자막 → 배경음까지 정리해서 `영상편집/완성본/`에 담아 줍니다.
수정은 **"자막 크게 해 줘"**처럼 채팅으로 말하면 끝.

직접 실행하려면:

```bash
bash scripts/setup.sh          # 도구 설치 + 점검
python3 scripts/edit.py        # 원본 폴더 전체 편집
python3 scripts/edit.py --reuse-subs   # 설정만 바꿔서 다시 내보내기
```
