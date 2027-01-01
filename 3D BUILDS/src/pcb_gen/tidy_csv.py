"""Put the position file and the BOM into the shape assembly houses ask for.

tidy_csv.py POS_IN POS_OUT BOM BOARD      (needs KiCad's Python)
"""
import csv, re, sys
import pcbnew

pos_in, pos_out, bom, board = sys.argv[1:]
rows = list(csv.reader(open(pos_in)))[1:]
# Sockets are drawn around the switch and the encoder around pin A; the machine picks a part by its middle.
b = pcbnew.LoadBoard(board)
for r in rows:
    fp = b.FindFootprintByReference(r[0])
    if fp and (r[0] == "ENC1" or "MX_Hotswap" in r[2]):
        at = [p.GetPosition() for p in fp.Pads() if p.GetNumber()]
        mid = [(min(v) + max(v)) / 2e6 for v in ([p.x for p in at], [p.y for p in at])]
        r[3], r[4] = f"{mid[0]:.6f}", f"{-mid[1]:.6f}"
        if r[0] != "ENC1": r[6] = "bottom"   # the footprint belongs to the switch in front, the socket sits behind
with open(pos_out, "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow("Designator,Val,Package,Mid X,Mid Y,Rotation,Layer".split(","))
    w.writerows(r for r in rows if re.fullmatch(r"(C|D|ENC|F|J|R|SW|U|Y)\d+", r[0]))

rows = list(csv.DictReader(open(bom)))
def spell_out(s):   # C7-C14 -> C7,C8,...
    out = []
    for d in s.split(","):
        m = re.fullmatch(r"([A-Z]+)(\d+)-[A-Z]+(\d+)", d)
        out += [f"{m[1]}{n}" for n in range(int(m[2]), int(m[3]) + 1)] if m else [d]
    return ",".join(out)
for r in rows: r["Designator"] = spell_out(r["Designator"])
keys = [r for r in rows if r["Footprint"] == "HOM65:MX_Hotswap"]
nums = sorted(int(r["Designator"][2:]) for r in keys)
sockets = dict(keys[0], Designator=",".join(f"SW{n}" for n in nums), Comment="MX hot-swap socket", Qty=str(len(keys)))
with open(bom, "w", newline="") as f:
    w = csv.DictWriter(f, rows[0].keys(), lineterminator="\n")
    w.writeheader(); w.writerows([r for r in rows if r not in keys] + [sockets])
