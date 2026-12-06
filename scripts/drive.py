#!/usr/bin/env python3
"""구글 드라이브에 영상편집 폴더를 만들고, 편집 스크립트가 그 폴더를 쓰도록 연결합니다.

  python3 scripts/drive.py              # 드라이브 자동 찾기
  python3 scripts/drive.py "경로"        # 드라이브 안의 원하는 위치를 직접 지정
  python3 scripts/drive.py --off        # 연결 해제 (다시 저장소 안 폴더 사용)
"""
import shutil
import string
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
POINTER = REPO / ".영상폴더"
TEMPLATE = REPO / "영상편집"
SUBDIRS = ["원본", "참고", "완성본", "배경음"]
MY_DRIVE_NAMES = ["My Drive", "내 드라이브"]


def candidates():
    home = Path.home()
    # macOS: ~/Library/CloudStorage/GoogleDrive-계정/My Drive
    for acct in sorted((home / "Library" / "CloudStorage").glob("GoogleDrive-*")):
        yield from (acct / n for n in MY_DRIVE_NAMES)
    # 바탕화면에 동기화한 경우 (예: ~/Desktop/Google Drive, ~/Desktop/구글드라이브)
    desktops = [home / "Desktop", home / "바탕 화면", home / "바탕화면",
                home / "OneDrive" / "Desktop", home / "OneDrive" / "바탕 화면"]
    for desk in desktops:
        if not desk.is_dir():
            continue
        for child in sorted(desk.iterdir()):
            if not child.is_dir():
                continue
            name = child.name.lower().replace(" ", "")
            if any(n in name for n in ["googledrive", "구글드라이브", "구글", "mydrive", "내드라이브"]):
                yield from (child / n for n in MY_DRIVE_NAMES)
                yield child
    # 예전 macOS 버전 / 일부 설정
    for base in [Path("/Volumes/GoogleDrive"), home / "Google Drive", home / "GoogleDrive"]:
        yield base
        yield from (base / n for n in MY_DRIVE_NAMES)
    # Windows: G:\My Drive 등 (드라이브 문자는 사람마다 다름)
    if sys.platform.startswith("win"):
        for letter in string.ascii_uppercase[3:]:
            yield from (Path(f"{letter}:/") / n for n in MY_DRIVE_NAMES)


def find_drive():
    for p in candidates():
        if p.is_dir():
            return p
    return None


def main():
    if "--off" in sys.argv:
        POINTER.unlink(missing_ok=True)
        print("연결 해제: 이제 저장소 안의 영상편집 폴더를 씁니다.")
        return
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        target = Path(args[0]).expanduser()
        if target.name != "영상편집":
            target = target / "영상편집"
    else:
        drive = find_drive()
        if not drive:
            sys.exit("구글 드라이브 폴더를 찾지 못했어요.\n"
                     "1) Google Drive 데스크톱 앱이 설치·로그인되어 있는지 확인하고\n"
                     "2) Finder/탐색기에서 드라이브 폴더 경로를 복사해서\n"
                     '   python3 scripts/drive.py "그 경로" 로 실행해 주세요.')
        target = drive / "영상편집"

    for d in SUBDIRS:
        (target / d).mkdir(parents=True, exist_ok=True)
    # 설정·스타일 파일은 드라이브에 없을 때만 복사 (기존 내용 보존)
    for f in ["설정.json", "스타일.md"]:
        if (TEMPLATE / f).exists() and not (target / f).exists():
            shutil.copy2(TEMPLATE / f, target / f)
    POINTER.write_text(str(target), encoding="utf-8")
    print(f"✅ 구글 드라이브 연결 완료: {target}")
    for d in SUBDIRS:
        print(f"   - {d}/")
    print("이제 촬영본을 드라이브의 원본 폴더에 넣고 '편집해 줘' 하면 됩니다.")


if __name__ == "__main__":
    main()
