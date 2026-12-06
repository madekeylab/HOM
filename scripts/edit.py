#!/usr/bin/env python3
"""원본 폴더의 촬영본을 자동 편집해서 완성본 폴더에 저장합니다.

  1) 무음 구간 자르기 (FFmpeg silencedetect)
  2) 자막 만들기 (Whisper) → .srt 저장 + 영상에 입히기
  3) 배경음 깔기 (배경음 폴더의 첫 파일, 말할 때는 자동으로 작아짐)

설정은 영상편집/설정.json 에서 바꿉니다. ("자막 크게 해 줘" → 자막.크기 값을 올리고 다시 실행)

사용:
  python3 scripts/edit.py                  # 원본 폴더의 모든 영상
  python3 scripts/edit.py 원본파일.mp4       # 특정 파일만
  python3 scripts/edit.py --no-bgm --no-cut  # 단계 끄기
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
POINTER = REPO / ".영상폴더"   # scripts/drive.py 가 구글 드라이브 경로를 여기에 적어 둠


def video_root() -> Path:
    """작업 폴더 위치: 환경변수 VIDEO_DIR > .영상폴더 파일 > 저장소 안의 영상편집/"""
    env = os.environ.get("VIDEO_DIR")
    if env:
        return Path(env).expanduser()
    if POINTER.exists():
        p = Path(POINTER.read_text(encoding="utf-8").strip()).expanduser()
        if p.is_dir():
            return p
        print(f"⚠️  .영상폴더에 적힌 경로를 찾을 수 없어요: {p}\n   구글 드라이브 앱이 켜져 있는지 확인해 주세요. 지금은 저장소 안 폴더를 씁니다.")
    return REPO / "영상편집"


ROOT = video_root()
SRC, OUT, BGM_DIR = ROOT / "원본", ROOT / "완성본", ROOT / "배경음"
CONFIG = ROOT / "설정.json"
VIDEO_EXT = {".mp4", ".mov", ".mkv", ".m4v", ".webm", ".avi"}
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}

DEFAULTS = {
    "무음자르기": {"켜기": True, "기준_dB": -35, "최소무음_초": 0.6, "여유_초": 0.15},
    "자막": {
        "켜기": True, "언어": "ko", "모델": "small",
        "폰트": "NanumSquareRound", "굵게": True,
        "크기": 5.5,            # 영상 높이 대비 % (5.5 = 1080p에서 약 59px)
        "색": "#FFFFFF", "테두리색": "#000000", "테두리": 0.35,  # 테두리 = 크기 대비 비율
        "위치": "하단",          # 하단 / 중앙 / 상단
        "여백": 8,              # 화면 가장자리에서 % 거리
        "한줄_최대글자": 16,
    },
    "배경음": {"켜기": True, "볼륨": 0.15, "말할때_줄이기": True, "페이드_초": 1.5},
    "내보내기": {"crf": 20, "preset": "medium", "오디오_kbps": 192},
}


# ---------- 공통 ----------
def run(cmd: list[str], capture=False) -> str:
    r = subprocess.run(cmd, stdout=subprocess.PIPE if capture else None,
                       stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        sys.exit(f"명령 실패: {' '.join(cmd[:6])} ...\n{r.stderr[-2000:]}")
    return (r.stdout or "") + (r.stderr or "")


def merge(base: dict, over: dict) -> dict:
    out = dict(base)
    for k, v in over.items():
        out[k] = merge(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


def load_config() -> dict:
    if not CONFIG.exists():
        CONFIG.write_text(json.dumps(DEFAULTS, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return DEFAULTS
    return merge(DEFAULTS, json.loads(CONFIG.read_text(encoding="utf-8")))


def probe(path: Path) -> dict:
    info = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format",
                           "-of", "json", str(path)], capture=True))
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    w, h = (int(v["width"]), int(v["height"])) if v else (1920, 1080)
    rot = 0
    if v:
        rot = int(v.get("tags", {}).get("rotate", 0) or 0)
        for sd in v.get("side_data_list", []):
            rot = int(sd.get("rotation", rot) or rot)
    if abs(rot) in (90, 270):
        w, h = h, w
    return {"w": w, "h": h, "dur": float(info["format"]["duration"]), "audio": a is not None}


# ---------- 1) 무음 자르기 ----------
def speech_segments(path: Path, dur: float, c: dict) -> list[tuple[float, float]]:
    log = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn",
               "-af", f"silencedetect=noise={c['기준_dB']}dB:d={c['최소무음_초']}",
               "-f", "null", "-"], capture=True)
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: (-?[\d.]+)", log)]
    pad = c["여유_초"]
    keep, cur = [], 0.0
    for i, s in enumerate(starts):
        e = ends[i] if i < len(ends) else dur
        if s + pad > cur:
            keep.append((max(0.0, cur - pad if cur else 0.0), min(dur, s + pad)))
        cur = e
    if cur < dur:
        keep.append((max(0.0, cur - pad), dur))
    # 겹치는 구간 합치고 너무 짧은 조각 제거
    merged: list[list[float]] = []
    for a, b in keep:
        if b - a < 0.2:
            continue
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return [(a, b) for a, b in merged] or [(0.0, dur)]


def cut_silence(src: Path, dst: Path, segs: list[tuple[float, float]], has_audio: bool, enc: dict):
    expr = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b in segs)
    script = dst.with_suffix(".filter.txt")
    f = f"[0:v]select='{expr}',setpts=N/FRAME_RATE/TB[v]"
    if has_audio:
        f += f";[0:a]aselect='{expr}',asetpts=N/SR/TB[a]"
    script.write_text(f, encoding="utf-8")
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src),
           "-filter_complex_script", str(script), "-map", "[v]"]
    if has_audio:
        cmd += ["-map", "[a]", "-c:a", "aac", "-b:a", f"{enc['오디오_kbps']}k"]
    cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", str(dst)]
    run(cmd)


# ---------- 2) 자막 ----------
def ts_srt(t: float) -> str:
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def ts_ass(t: float) -> str:
    cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02}:{cs // 100 % 60:02}.{cs % 100:02}"


def transcribe(path: Path, c: dict) -> list[tuple[float, float, str]]:
    from faster_whisper import WhisperModel
    import numpy as np
    # 오디오는 FFmpeg로 직접 디코딩 (PyAV 버전 차이로 인한 오류 방지)
    pcm = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(path),
                          "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         stdout=subprocess.PIPE, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    model = WhisperModel(c["모델"], device="auto", compute_type="int8")
    segments, _ = model.transcribe(audio, language=c["언어"] or None,
                                   vad_filter=True, word_timestamps=True)
    limit = c["한줄_최대글자"]
    cues: list[tuple[float, float, str]] = []
    for seg in segments:
        words = seg.words or []
        if not words:
            cues.append((seg.start, seg.end, seg.text.strip()))
            continue
        buf, start = "", words[0].start
        for w in words:
            piece = w.word
            if buf and len((buf + piece).strip()) > limit:
                cues.append((start, prev_end, buf.strip()))
                buf, start = "", w.start
            buf += piece
            prev_end = w.end
        if buf.strip():
            cues.append((start, prev_end, buf.strip()))
    return cues


def write_srt(cues, path: Path):
    path.write_text("\n".join(f"{i}\n{ts_srt(a)} --> {ts_srt(b)}\n{t}\n"
                              for i, (a, b, t) in enumerate(cues, 1)), encoding="utf-8")


def ass_color(hex_: str) -> str:
    h = hex_.lstrip("#")
    return f"&H00{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def write_ass(cues, path: Path, w: int, h: int, c: dict):
    size = round(h * c["크기"] / 100)
    align = {"하단": 2, "중앙": 5, "상단": 8}.get(c["위치"], 2)
    margin = round(h * c["여백"] / 100)
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{c['폰트']},{size},{ass_color(c['색'])},&H000000FF,{ass_color(c['테두리색'])},&H80000000,{-1 if c['굵게'] else 0},0,0,0,100,100,0,0,1,{max(1, round(size * c['테두리'] / 4))},0,{align},{round(w * 0.06)},{round(w * 0.06)},{margin},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    body = "".join(f"Dialogue: 0,{ts_ass(a)},{ts_ass(b)},Default,,0,0,0,,{t}\n" for a, b, t in cues)
    path.write_text(head + body, encoding="utf-8")


# ---------- 3) 마무리: 자막 입히기 + 배경음 + 내보내기 ----------
def finalize(src: Path, dst: Path, info: dict, ass: Path | None, bgm: Path | None, b: dict, enc: dict):
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src)]
    if bgm:
        cmd += ["-stream_loop", "-1", "-i", str(bgm)]
    vf = "[0:v]" + (f"subtitles='{ass.as_posix()}'" if ass else "null") + "[v]"
    parts = [vf]
    amap = None
    if bgm:
        fade_out = max(0.0, info["dur"] - b["페이드_초"])
        music = (f"[1:a]volume={b['볼륨']},atrim=0:{info['dur']:.3f},"
                 f"afade=t=in:d={b['페이드_초']},afade=t=out:st={fade_out:.3f}:d={b['페이드_초']}[m]")
        parts.append(music)
        if info["audio"]:
            if b["말할때_줄이기"]:
                parts.append("[0:a]asplit=2[voice][key]")
                parts.append("[m][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck]")
                parts.append("[voice][duck]amix=inputs=2:duration=first:normalize=0[a]")
            else:
                parts.append("[0:a][m]amix=inputs=2:duration=first:normalize=0[a]")
        else:
            parts.append("[m]anull[a]")
        amap = "[a]"
    cmd += ["-filter_complex", ";".join(parts), "-map", "[v]"]
    if amap:
        cmd += ["-map", amap]
    elif info["audio"]:
        cmd += ["-map", "0:a"]
    cmd += ["-c:v", "libx264", "-preset", enc["preset"], "-crf", str(enc["crf"]),
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", f"{enc['오디오_kbps']}k",
            "-movflags", "+faststart", "-t", f"{info['dur']:.3f}", str(dst)]
    run(cmd)


def process(src: Path, cfg: dict, args) -> Path:
    print(f"\n▶ {src.name}")
    info = probe(src)
    work = Path(tempfile.mkdtemp(prefix="edit_"))
    try:
        cur = src
        if cfg["무음자르기"]["켜기"] and not args.no_cut and info["audio"]:
            segs = speech_segments(src, info["dur"], cfg["무음자르기"])
            kept = sum(b - a for a, b in segs)
            print(f"  ✂️  무음 자르기: {info['dur']:.1f}초 → {kept:.1f}초 ({len(segs)}개 구간)")
            cur = work / "cut.mp4"
            cut_silence(src, cur, segs, info["audio"], cfg["내보내기"])
            info = probe(cur)

        ass = None
        stem = src.stem
        if cfg["자막"]["켜기"] and not args.no_subs and info["audio"]:
            srt = OUT / f"{stem}_자막.srt"
            if args.reuse_subs and srt.exists():
                cues = parse_srt(srt)
                print(f"  💬 자막: 기존 {srt.name} 사용 ({len(cues)}줄)")
            else:
                print(f"  💬 자막 만드는 중 (Whisper {cfg['자막']['모델']})...")
                cues = transcribe(cur, cfg["자막"])
                write_srt(cues, srt)
                print(f"     {len(cues)}줄 → {srt.name}")
            ass = work / "subs.ass"
            write_ass(cues, ass, info["w"], info["h"], cfg["자막"])

        bgm = None
        if cfg["배경음"]["켜기"] and not args.no_bgm:
            bgm = args.bgm or next((p for p in sorted(BGM_DIR.iterdir())
                                    if p.suffix.lower() in AUDIO_EXT), None)
            print(f"  🎵 배경음: {bgm.name}" if bgm else "  🎵 배경음: 없음 (배경음 폴더가 비어 있음)")

        dst = OUT / f"{stem}_완성.mp4"
        print("  🎬 내보내는 중...")
        finalize(cur, dst, info, ass, bgm, cfg["배경음"], cfg["내보내기"])
        print(f"  ✅ {dst}  ({info['dur']:.1f}초)")
        return dst
    finally:
        shutil.rmtree(work, ignore_errors=True)


def parse_srt(path: Path):
    cues = []
    for block in re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip()):
        lines = block.strip().splitlines()
        if len(lines) < 3:
            continue
        a, b = [x.strip() for x in lines[1].split("-->")]
        conv = lambda s: sum(float(x) * m for x, m in zip(s.replace(",", ".").split(":"), (3600, 60, 1)))
        cues.append((conv(a), conv(b), " ".join(lines[2:])))
    return cues


def main():
    p = argparse.ArgumentParser(description="원본 → 완성본 자동 편집")
    p.add_argument("files", nargs="*", type=Path)
    p.add_argument("--no-cut", action="store_true", help="무음 자르기 끄기")
    p.add_argument("--no-subs", action="store_true", help="자막 끄기")
    p.add_argument("--no-bgm", action="store_true", help="배경음 끄기")
    p.add_argument("--bgm", type=Path, help="배경음 파일 직접 지정")
    p.add_argument("--reuse-subs", action="store_true",
                   help="완성본 폴더의 기존 _자막.srt를 그대로 사용 (자막 수정 후 다시 입힐 때)")
    args = p.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    cfg = load_config()
    files = [f if f.exists() else SRC / f for f in args.files] or \
            sorted(f for f in SRC.iterdir() if f.suffix.lower() in VIDEO_EXT)
    if not files:
        sys.exit(f"원본 폴더({SRC})에 영상이 없어요. 촬영본을 넣고 다시 실행해 주세요.")
    for f in files:
        process(f, cfg, args)


if __name__ == "__main__":
    main()
