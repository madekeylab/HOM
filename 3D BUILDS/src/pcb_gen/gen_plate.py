#!/usr/bin/env python3
"""Switch plate as a bare circuit board, so a PCB maker can route it from FR4. Reads the 3D part so both stay the same.

  gen_plate.py PLATE.part.txt OUT.kicad_pcb
"""
import math, re, sys
import pcbnew
from pcbnew import VECTOR2I, FromMM

src, out = sys.argv[1:]
t = open(src).read()
num = lambda s: float(s.replace("mm", ""))
pair = lambda s: tuple(num(v) for v in s.split(","))
pts = lambda s: [pair(m) for m in re.findall(r"\[([^\[\]]+)\]", s)]
P = lambda x, y: VECTOR2I(FromMM(200 + x), FromMM(150 - y))


def rect(w, h, cx=0, cy=0, r=0):
    p = pcbnew.SHAPE_POLY_SET(); p.NewOutline()
    if not r:
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p.Append(P(cx + a * w / 2, cy + b * h / 2))
        return p
    for a, b, s in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(9):
            q = math.radians(s + k * 11.25)
            p.Append(P(cx + a * (w / 2 - r) + r * math.cos(q), cy + b * (h / 2 - r) + r * math.sin(q)))
    return p


cut = float(re.search(r"param cutout = ([\d.]+)", t)[1])
body = re.search(r"body = rect\(([\d.]+) mm, ([\d.]+) mm, center: \[([^\]]+)\], corner: ([\d.]+) mm\)", t)
poly = rect(float(body[1]), float(body[2]), *pair(body[3]), r=float(body[4]))
line = re.search(r"outline = body \+ (.*) - holes", t)[1]
tabs = re.findall(r"rect\(([\d.]+) mm, ([\d.]+) mm, center: \[([^\]]+)\]\)", line)
for w, h, c in tabs: poly.BooleanAdd(rect(float(w), float(h), *pair(c)))
m = re.search(r"holes = repeat\(rect\(cutout, cutout, corner: ([\d.]+) mm\), at: \[(.*?\])\]\)", t); keys = pts(m[2])
for x, y in keys: poly.BooleanSubtract(rect(cut, cut, x, y, float(m[1])))
m = re.search(r"stabs = repeat\(rect\(([\d.]+) mm, ([\d.]+) mm, corner: ([\d.]+) mm\), at: \[(.*?\])\]\)", t); stabs = pts(m[4])
for x, y in stabs: poly.BooleanSubtract(rect(float(m[1]), float(m[2]), x, y, float(m[3])))
m = re.search(r"encoder = rect\(([\d.]+) mm, ([\d.]+) mm, center: \[([^\]]+)\], corner: ([\d.]+) mm\)", t)
poly.BooleanSubtract(rect(float(m[1]), float(m[2]), *pair(m[3]), r=float(m[4])))
poly.Simplify()
assert poly.OutlineCount() == 1 and (len(tabs), len(keys), len(stabs)) == (12, 66, 8), (poly.OutlineCount(), len(tabs), len(keys), len(stabs))

b = pcbnew.NewBoard(out)
b.GetDesignSettings().SetBoardThickness(FromMM(1.6))
for c in [poly.Outline(0)] + [poly.Hole(0, i) for i in range(poly.HoleCount(0))]:
    n = c.PointCount()
    for i in range(n):
        s = pcbnew.PCB_SHAPE(b); s.SetShape(pcbnew.SHAPE_T_SEGMENT); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(FromMM(0.05))
        s.SetStart(c.CPoint(i)); s.SetEnd(c.CPoint((i + 1) % n)); b.Add(s)
m = re.search(r"standoff_holes = hole\(plate.top, at: \[(.*?\])\], d: ([\d.]+) mm", t)
for i, (x, y) in enumerate(pts(m[1])):
    f = pcbnew.FOOTPRINT(b); f.SetReference(f"H{i + 1}"); f.Reference().SetVisible(False); f.Value().SetVisible(False); f.SetPosition(P(x, y))
    p = pcbnew.PAD(f); p.SetAttribute(pcbnew.PAD_ATTRIB_NPTH); d = FromMM(float(m[2])); p.SetSize(VECTOR2I(d, d)); p.SetDrillSize(VECTOR2I(d, d))
    p.SetShape(pcbnew.PAD_SHAPE_CIRCLE); p.SetLayerSet(p.UnplatedHoleMask()); p.SetPosition(P(x, y)); f.Add(p); b.Add(f)
w = pcbnew.PCB_TEXT(b); w.SetText("HOM65 plate  TOP  countersink 8 holes from this side"); w.SetLayer(pcbnew.F_SilkS); w.SetPosition(P(-20, 56.5)); w.SetTextSize(VECTOR2I(FromMM(1.5), FromMM(1.5))); w.SetTextThickness(FromMM(0.2)); b.Add(w)
pcbnew.SaveBoard(out, b)
bb = b.GetBoardEdgesBoundingBox(); print("plate", bb.GetWidth() / 1e6, "x", bb.GetHeight() / 1e6, "mm,", poly.HoleCount(0), "cutouts")
