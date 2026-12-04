#!/usr/bin/env python3
"""메이드키 홍보영상 빌드 스크립트.

원본: 유령서점 V-log "유령서점의 키캡 만들기 with 앙우 작가님 & 메이드키"
사용법: python3 promo/build.py <원본.mp4> [출력폴더]
결과: madekey_promo_16x9.mp4 (유튜브/웹), madekey_promo_9x16.mp4 (릴스/쇼츠)
"""
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FONT_BLACK = os.path.join(HERE, "fonts", "Pretendard-Black.otf")
FONT_BOLD = os.path.join(HERE, "fonts", "Pretendard-Bold.otf")
FONT_MED = os.path.join(HERE, "fonts", "Pretendard-Medium.otf")

ACCENT = "0xFFD23F"  # 키캡 옐로우 포인트 컬러

# (시작, 길이, 작은 라벨, 큰 카피, 원본 오디오 볼륨)
# 컷은 "오는 길 → 가게 소개 → 그리기 → 타건 → 축 고르기 → 전사 → 키캡깡" 흐름.
SEGMENTS = [
    (82.5, 2.6, "MORAN · SEONGNAM", "오늘, 메이드키에 왔다", 1.0),
    (88.0, 4.4, "KEYBOARD CUSTOM SHOP", "국내 유일, 커스텀 전용 키보드 샵", 1.0),
    (124.0, 4.0, "STEP 01 · DRAW", "그리고 싶은 대로, 마음껏", 1.0),
    (219.0, 3.2, "", "", 1.0),
    (241.0, 3.0, "STEP 02 · TYPE", "직접 쳐보고", 1.0),
    (262.0, 4.5, "", "(키보드 ASMR)", 1.4),
    (308.0, 3.6, "STEP 03 · PICK", "내 취향의 소리와 촉감을 고르고", 1.0),
    (333.0, 3.2, "", "", 1.0),
    (401.0, 4.0, "STEP 04 · PRINT", "전사로 찍어내면", 1.0),
    (484.0, 3.6, "", "", 1.0),
    (499.0, 4.5, "STEP 05 · OPEN", "세상에 하나뿐인 키캡", 1.0),
]
END_CARD_SEC = 3.6


def esc(text):
    return text.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace("%", "\\%")


def fade_alpha(delay, dur):
    return f"if(lt(t,{delay}),0,if(lt(t,{delay}+0.35),(t-{delay})/0.35,if(gt(t,{dur}-0.25),max(0,({dur}-t)/0.25),1)))"


def captions(label, copy, dur, vertical):
    """하단 좌측(가로) / 하단 중앙(세로) 타이포. 라벨 → 카피 순 시차 페이드."""
    f = []
    if vertical:
        x, size_l, size_c, y_l, y_c = "(w-text_w)/2", 34, 64, "h*0.74", "h*0.74+58"
    else:
        x, size_l, size_c, y_l, y_c = "96", 26, 58, "h-210", "h-170"
    if label:
        f.append(
            f"drawtext=fontfile='{FONT_BOLD}':text='{esc(label)}':fontsize={size_l}:"
            f"fontcolor={ACCENT}:x={x}:y={y_l}:alpha='{fade_alpha(0.15, dur)}'"
        )
    if copy:
        f.append(
            f"drawtext=fontfile='{FONT_BLACK}':text='{esc(copy)}':fontsize={size_c}:"
            f"fontcolor=white:shadowcolor=black@0.55:shadowx=0:shadowy=3:"
            f"x={x}:y={y_c}:alpha='{fade_alpha(0.3, dur)}'"
        )
    return f


def grade():
    # 살짝 따뜻하고 선명하게 + 비네팅 + 미세 그레인으로 필름 톤
    return [
        "eq=contrast=1.07:saturation=1.12:gamma=0.98",
        "colorbalance=rs=0.03:bs=-0.03:rh=0.02:bh=-0.02",
        "vignette=PI/5",
        "noise=alls=5:allf=t",
    ]


def frame(vertical):
    if not vertical:
        # 시네마틱 레터박스 바
        return ["scale=1920:1080", "drawbox=x=0:y=0:w=iw:h=54:color=black:t=fill",
                "drawbox=x=0:y=ih-54:w=iw:h=54:color=black:t=fill"]
    return []


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def render_segment(src, out, start, dur, label, copy, vol, vertical):
    # 살짝 줌인(1.00→1.04)으로 정적인 컷에도 움직임을 준다
    zoom = f"scale=w='1920*(1+0.04*t/{dur})':h=-2:eval=frame,crop=1920:1080"
    if vertical:
        vf = (
            f"[0:v]setpts=PTS-STARTPTS,{zoom},split[a][b];"
            f"[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:2,eq=brightness=-0.12[bg];"
            f"[b]scale=1080:-2[fg];"
            f"[bg][fg]overlay=(W-w)/2:(H-h)/2-80,{','.join(grade())}"
        )
    else:
        vf = f"[0:v]setpts=PTS-STARTPTS,{zoom},{','.join(grade() + frame(False))}"
    vf += "," + ",".join(captions(label, copy, dur, vertical)) if (label or copy) else ""
    vf += ",fps=30,format=yuv420p[v]"
    af = f"[0:a]asetpts=PTS-STARTPTS,volume={vol},afade=t=in:d=0.08,afade=t=out:st={dur - 0.12}:d=0.12,aresample=48000[a]"
    run(["ffmpeg", "-y", "-ss", str(start), "-t", str(dur), "-i", src,
         "-filter_complex", vf + ";" + af, "-map", "[v]", "-map", "[a]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "192k",
         "-ac", "2", out])


def render_endcard(out, vertical):
    w, h = (1080, 1920) if vertical else (1920, 1080)
    d = END_CARD_SEC
    cy = "h/2"
    vf = ",".join([
        f"drawtext=fontfile='{FONT_BLACK}':text='MADEKEY':fontsize={150 if vertical else 170}:fontcolor=white:"
        f"x=(w-text_w)/2:y={cy}-text_h-20:alpha='{fade_alpha(0.1, d + 1)}'",
        f"drawbox=x=(iw-120)/2:y=ih/2+10:w=120:h=6:color={ACCENT}:t=fill",
        f"drawtext=fontfile='{FONT_BOLD}':text='{esc('키보드 커스텀 샵 메이드키')}':fontsize={52 if vertical else 48}:"
        f"fontcolor=white:x=(w-text_w)/2:y={cy}+50:alpha='{fade_alpha(0.45, d + 1)}'",
        f"drawtext=fontfile='{FONT_MED}':text='{esc('나만의 소리, 나만의 키캡  ·  madekey.kr')}':fontsize={36 if vertical else 32}:"
        f"fontcolor=white@0.75:x=(w-text_w)/2:y={cy}+130:alpha='{fade_alpha(0.8, d + 1)}'",
        f"drawtext=fontfile='{FONT_MED}':text='{esc('영상 · 유령서점 Ghost Bookstore  with 앙우 작가님')}':fontsize={26 if vertical else 22}:"
        f"fontcolor=white@0.45:x=(w-text_w)/2:y=h-{160 if vertical else 90}:alpha='{fade_alpha(1.0, d + 1)}'",
        "fade=t=out:st=%.2f:d=0.5" % (d - 0.5),
        "format=yuv420p",
    ])
    run(["ffmpeg", "-y", "-f", "lavfi", "-i", f"color=c=0x111111:s={w}x{h}:r=30:d={d}",
         "-f", "lavfi", "-i", f"anullsrc=r=48000:cl=stereo", "-t", str(d),
         "-vf", vf, "-c:v", "libx264", "-crf", "18", "-c:a", "aac", "-b:a", "192k", out])


def build(src, outdir, vertical):
    tag = "9x16" if vertical else "16x9"
    with tempfile.TemporaryDirectory() as tmp:
        parts = []
        for i, (start, dur, label, copy, vol) in enumerate(SEGMENTS):
            p = os.path.join(tmp, f"s{i:02d}.mp4")
            render_segment(src, p, start, dur, label, copy, vol, vertical)
            parts.append(p)
            print(f"  [{tag}] seg {i + 1}/{len(SEGMENTS)}")
        end = os.path.join(tmp, "end.mp4")
        render_endcard(end, vertical)
        parts.append(end)
        lst = os.path.join(tmp, "list.txt")
        with open(lst, "w") as f:
            f.writelines(f"file '{p}'\n" for p in parts)
        out = os.path.join(outdir, f"madekey_promo_{tag}.mp4")
        # 전체 오디오 라우드니스 정규화(-14 LUFS, SNS 기준) + 시작 페이드인
        run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", lst,
             "-vf", "fade=t=in:d=0.4", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,afade=t=in:d=0.3",
             "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-c:a", "aac", "-b:a", "192k",
             "-movflags", "+faststart", out])
        print("->", out)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    outdir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "out")
    os.makedirs(outdir, exist_ok=True)
    build(src, outdir, vertical=False)
    build(src, outdir, vertical=True)
