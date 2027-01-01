#!/usr/bin/env python3
"""Write the HOM65 footprints that KiCad's libraries lack: MX hot-swap socket and PCB-mount stabilisers."""
import os
from layout import STAB, STAB_FLIPPED_ROWS, ROWS
LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "kicad", "HOM65.pretty")
def line(pts, layer, w):
    return "".join(f'\t(fp_line (start {a[0]} {a[1]}) (end {b[0]} {b[1]}) (stroke (width {w}) (type solid)) (layer "{layer}"))\n' for a, b in zip(pts, pts[1:]))
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
def hole(x, y, d): return f'\t(pad "" np_thru_hole circle (at {x} {y}) (size {d} {d}) (drill {d}) (layers "*.Cu" "*.Mask"))\n'
def head(name, descr, tags, ref_layer, value, extra=""):
    m = " (justify mirror)" if ref_layer.startswith("B") else ""
    return (f'(footprint "{name}" (version 20241229) (generator "hom65_gen") (layer "F.Cu")\n\t(descr "{descr}") (tags "{tags}")\n'
            f'\t(property "Reference" "REF**" (at 0 3.2 0) (layer "{ref_layer}") (effects (font (size 0.9 0.9) (thickness 0.14)){m}))\n{value}{extra}')

# Kailh CPG151101S11: barrels 3.0 mm, pads 2.55 x 2.5 on the back. Y is down, as in KiCad.
t = head("MX_Hotswap", "MX switch with Kailh CPG151101S11 hot-swap socket on the back, 5-pin PCB mount", "MX Kailh hotswap", "B.Fab",
         '\t(property "Value" "MX_Hotswap" (at 0 7.9 0) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))\n', "\t(attr smd)\n")
t += line(rect(-7, -7, 7, 7), "F.Fab", .1) + line(rect(-7, -7, 7, 7), "F.CrtYd", .05)
t += line([(-6.1, -4.7), (-4.1, -6.9), (5, -6.9), (5, -2.9), (0, -2.9), (-1.2, -.9), (-6.1, -.9), (-6.1, -4.7)], "B.Fab", .1)
t += line([(-5.9, -4.7), (-3.9, -6.9), (4.2, -6.9)], "B.SilkS", .15) + line([(.6, -2.7), (4.2, -2.7)], "B.SilkS", .15)
t += line(rect(-8.6, -7.1, 7.4, -.7), "B.CrtYd", .05)
for h in ((0, 0, 3.9878), (-5.08, 0, 1.7018), (5.08, 0, 1.7018), (-3.81, -2.54, 3), (2.54, -5.08, 3)): t += hole(*h)
for n, x, y in (("2", -7.085, -2.54), ("1", 5.842, -5.08)):
    t += f'\t(pad "{n}" smd roundrect (at {x} {y}) (size 2.55 2.5) (layers "B.Cu" "B.Paste" "B.Mask") (roundrect_rratio 0.1))\n'
open(f"{LIB}/MX_Hotswap.kicad_mod", "w").write(t + ")\n")

for r, row in enumerate(ROWS):
    for _, w, _ in row:
        if w in STAB:
            flip = r in STAB_FLIPPED_ROWS
            name, s = f"MX_Stab_{w:g}u" + ("_Flipped" if flip else ""), -1 if flip else 1
            t = head(name, f"Cherry-style PCB-mount stabiliser holes, {w:g}u", "MX stabilizer", "F.Fab",
                     f'\t(property "Value" "{name}" (at 0 5 0) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))\n',
                     "\t(attr board_only exclude_from_pos_files exclude_from_bom)\n")
            for x in (-STAB[w], STAB[w]): t += hole(x, s * -6.985, 3.048) + hole(x, s * 8.255, 3.9878)
            open(f"{LIB}/{name}.kicad_mod", "w").write(t + ")\n")
