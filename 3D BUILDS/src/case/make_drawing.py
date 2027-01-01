#!/usr/bin/env python3
"""Order drawing for the machine shop: what a STEP file cannot say (threads, finish, fits). Needs PyMuPDF.

  make_drawing.py OUT.pdf
The sizes repeat case_top.part.txt and case_bottom.part.txt. Change both together.
"""
import math, sys
import pymupdf as fitz

MM = 72 / 25.4
KOREAN = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"   # any font with Hangul
HOLES = [(-156.4, -51.2), (156.4, -51.2), (-156.4, 64.7), (156.4, 64.7), (-66, -51.6), (66, -51.6), (-66, 65.2), (66, 65.2), (-156.5, 5), (156.5, 5)]
doc = fitz.open()


class Sheet:
    def __init__(s, title):
        s.p = doc.new_page(width=420 * MM, height=297 * MM)
        s.p.draw_rect(fitz.Rect(8 * MM, 8 * MM, 412 * MM, 289 * MM), width=0.8)
        s.text(14, 20, title, 15)
        s.text(300, 20, "Scale 1:1 on A3, mm, rev A", 9)
    def at(s, x, y): return fitz.Point(s.ox * MM + x * MM, s.oy * MM - y * MM)
    def text(s, x, y, t, size=8): s.p.insert_text(fitz.Point(x * MM, y * MM), t, fontsize=size, **(dict(fontname="ko", fontfile=KOREAN) if any(ord(c) > 255 for c in t) else {}))
    def label(s, x, y, t, size=7): s.p.insert_text(s.at(x, y), t, fontsize=size, fontname="helv")
    def line(s, a, b, w=0.5, dash=None, c=(0, 0, 0)): s.p.draw_line(s.at(*a), s.at(*b), width=w, dashes=dash, color=c)
    def box(s, w, h, cx, cy, r, lw=0.9, dash=None):
        R = fitz.Rect(s.at(cx - w / 2, cy + h / 2), s.at(cx + w / 2, cy - h / 2))
        s.p.draw_rect(R, width=lw, dashes=dash, radius=r / min(w, h))
    def circle(s, x, y, d, lw=0.6, dash=None): s.p.draw_circle(s.at(x, y), d / 2 * MM, width=lw, dashes=dash)
    def poly(s, pts, lw=0.9): s.p.draw_polyline([s.at(*q) for q in pts + pts[:1]], width=lw)
    def dim(s, a, b, t, off=(0, 0)):
        s.line(a, b, 0.35, c=(0.2, 0.2, 0.7))
        for p, q in ((a, b), (b, a)):
            n = math.hypot(q[0] - p[0], q[1] - p[1]); u = ((q[0] - p[0]) / n, (q[1] - p[1]) / n)
            for k in (-1, 1): s.line(p, (p[0] + 2 * u[0] - k * 0.6 * u[1], p[1] + 2 * u[1] + k * 0.6 * u[0]), 0.35, c=(0.2, 0.2, 0.7))
        s.label((a[0] + b[0]) / 2 - len(t) * 0.7 + off[0], (a[1] + b[1]) / 2 + 1 + off[1], t, 8)
    def holes(s, d1, d2, extra):
        for i, (x, y) in enumerate(HOLES):
            s.circle(x, y, d1); s.circle(x, y, d2, 0.4, "[2 1] 0"); s.label(x + (3 if x < 0 else -7), y - 1, str(i + 1))
        s.line((0, 3), (0, -3)); s.line((-3, 0), (3, 0)); s.label(1.5, 1.5, "0,0")
        s.text(14, 205, extra, 8)
        for i, (x, y) in enumerate(HOLES): s.text(14 + (i // 5) * 48, 211 + (i % 5) * 5, f"{i + 1}:  X {x:g}   Y {y:g}", 8)
    def notes(s, lines):
        for i, t in enumerate(lines): s.text(190, 200 + i * 5.4, t, 8.5)


s = Sheet("HOM65 top case  /  상부 케이스     Qty 1     STEP: top.step")
s.ox, s.oy = 210, 110
s.box(322, 124.5, 0, 6.75, 6); s.box(305.8, 96.2, 0, 0, 2); s.box(305.8, 24, 0, 50, 3, 0.5, "[3 2] 0")
s.dim((-161, 74), (161, 74), "322"); s.dim((-166, -55.5), (-166, 69), "124.5", (-9, 0)); s.dim((-152.9, -20), (152.9, -20), "305.8 opening"); s.dim((20, -48.1), (20, 48.1), "96.2", (6, 0))
s.holes(2.05, 2.5, "10 x M2.5 tapped, from the underside, seen from above:")
s.ox, s.oy = 300, 262
s.poly([(-55.5, -3.5), (69, -3.5), (69, 12), (45, 12), (22, 8), (-55.5, 8)]); s.label(-20, 1, "side profile (front left)"); s.dim((74, -3.5), (74, 12), "15.5", (7, 0)); s.dim((-60, -3.5), (-60, 8), "11.5", (-7, 0))
s.notes(["Material: aluminium 6061-T6", "Threads: 10 x M2.5x0.45 - 6H, 8 mm deep, blind, from the underside. Hole bottom must not break through.",
         "Finish: break sharp edges 0.2 mm, bead blast, anodize with the bottom case in one batch. Mask the threads.",
         "General tolerance: ISO 2768-m. Hole positions +/-0.1 mm.",
         "Name HOM65 on the rear deck: 0.4 mm deep, needs a 0.5 mm cutter. Laser marking is fine instead.",
         "한국어: M2.5 탭 10곳(깊이 8 mm), 비드 블라스트 후 아노다이징, 상하부 같은 배치로 처리, 나사산은 막음"])

s = Sheet("HOM65 bottom case  /  하부 케이스     Qty 1     STEP: bottom.step")
s.ox, s.oy = 210, 110
t6 = math.tan(math.radians(6)); back = 13 + 124.5 * t6
s.box(322, 124.5, 0, 6.75, 6); s.box(305.8, 110.4, 0, 6.8, 3)
s.dim((-161, 74), (161, 74), "322"); s.dim((-166, -55.5), (-166, 69), "124.5", (-9, 0)); s.dim((-152.9, -20), (152.9, -20), "305.8 cavity"); s.dim((20, -48.4), (20, 62), "110.4", (7, 0))
for x, y in ((42, 55), (52, 55)): s.circle(x, y, 2.5)
s.label(34, 50, "2 x 2.5 through"); s.label(-10, 64.5, "USB-C port 12.8 x 7.2 R2.5")
s.holes(2.8, 4.8, "10 x 2.8 through, 4.8 counterbore from below to 4.5 mm under the joint face:")
s.ox, s.oy = 300, 242
s.poly([(-55.5, -3.5), (69, -3.5), (69, -back), (-55.5, -13)])
s.poly([(-48.4, -3.5), (-48.4, -13 - 7.1 * t6 + 2.5), (62, -13 - 117.5 * t6 + 2.5), (62, -3.5)], 0.5)
s.label(-20, -8, "side profile (front left), floor 2.5"); s.dim((74, -3.5), (74, -back), f"{back - 3.5:.1f}", (7, 0)); s.dim((-60, -3.5), (-60, -13), "9.5", (-7, 0)); s.label(20, -25, "6 deg")
s.notes(["Material: aluminium 6061-T6", "No threads. The underside and the cavity floor lean 6 deg to the joint face: needs a tilted or 3+2 axis setup.",
         "Finish: break sharp edges 0.2 mm, bead blast, anodize with the top case in one batch.",
         "General tolerance: ISO 2768-m. Hole positions +/-0.1 mm.",
         "4 foot recesses on the underside: 12.3 dia, 0.8 deep, square to the underside.",
         "한국어: 바닥이 6도 기울어 있음(3+2축 또는 경사 지그 필요), 비드 블라스트 후 아노다이징"])
doc.subset_fonts()
doc.save(sys.argv[1], garbage=4, deflate=True)
