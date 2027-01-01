#!/usr/bin/env python3
"""Place the HOM65 board from the schematic netlist. Run with the system Python that has pcbnew.

  gen_pcb.py place NETLIST OUT.kicad_pcb OUT.dsn     footprints, outline, rules, Specctra file to route
  gen_pcb.py finish OUT.kicad_pcb ROUTED.ses         bring the tracks back, pour ground, stitch
  gen_pcb.py fields NETLIST OUT.kicad_pcb            part numbers only, tracks untouched
"""
import math, re, sys, os
import pcbnew
from pcbnew import VECTOR2I, FromMM, EDA_ANGLE, DEGREES_T, F_Cu, B_Cu
from complete import complete
from layout import keys, PCB, STANDOFFS, STAB, STAB_FLIPPED_ROWS

HERE = os.path.dirname(os.path.abspath(__file__))
LIBS = "/usr/share/kicad/footprints"
P = lambda x, y: VECTOR2I(FromMM(round(x + 200, 4)), FromMM(round(130 - y, 4)))

# Parts on the back, in the strip behind the keys: ref -> (x, y, rotation as seen from the top)
BACK = {
    "J1": (0, 57.95, 0), "U2": (0, 49.0, 270), "R1": (-5.0, 50.4, 90), "R2": (5.0, 50.4, 90),
    "F1": (-9.5, 55.2, 90), "U3": (-16.0, 54.6, 180), "C1": (-12.6, 54.0, 90), "C2": (-19.4, 54.0, 90), "C3": (-22.2, 54.6, 90),
    "U4": (10.8, 55.5, 180), "C4": (10.8, 59.5, 0), "R7": (16.8, 58.6, 90),
    "U1": (24.0, 52.8, 270),
    "C7": (21.2, 58.5, 90), "C8": (25.0, 58.5, 90), "C9": (29.9, 51.7, 0), "C10": (25.0, 47.2, 90), "C11": (21.4, 47.2, 90),
    "C12": (18.5, 52.45, 180), "C13": (16.3, 51.9, 180), "C18": (16.5, 53.05, 180), "C17": (29.9, 50.7, 0),
    "R3": (18.5, 51.45, 0), "R4": (18.5, 50.45, 0), "C15": (18.5, 49.45, 180), "C16": (18.5, 48.45, 180), "C14": (18.5, 47.45, 180),
    "R8": (30.3, 53.0, 180), "Y1": (34.4, 53.6, 0), "C5": (34.4, 56.4, 0), "C6": (34.4, 50.8, 0),
    "SW68": (42, 55, 0), "SW69": (52, 55, 0), "R5": (42, 50.6, 0), "R6": (48.6, 50.6, 0),
    "TP1": (60, 55, 0), "TP2": (64, 55, 0), "TP3": (68, 55, 0),
}


def netlist(path):
    """{ref: (footprint, value, sheet path, fields, {pin: net})}"""
    t = open(path).read()
    comps = {}
    for c in re.split(r'\n\s+\(comp\b', t[:t.index("(libparts")])[1:]:
        g = lambda k: (re.search(rf'\({k} "((?:[^"\\]|\\.)*)"\)', c) or [0, ""])[1]
        sp = re.search(r'\(sheetpath\s+\(names "([^"]*)"\)\s+\(tstamps "([^"]+)"\)', c)
        ts = re.findall(r'\(tstamps "([^"]+)"\)', c)[-1]
        comps[g("ref")] = [g("footprint"), g("value").replace('\\\\', '\\'), sp.group(2) + ts, {}, sp.group(1)]
        for m in re.finditer(r'\(field\s+\(name "([^"]+)"\)\s*"([^"]*)"\)', c): comps[g("ref")][3][m.group(1)] = m.group(2)
    nets = {}
    for n in re.split(r'\n\s+\(net\b', t[t.index("(nets"):])[1:]:
        name = re.search(r'\(name "([^"]+)"\)', n).group(1)
        for r, p in re.findall(r'\(ref "([^"]+)"\)\s+\(pin "([^"]+)"\)', n): nets.setdefault(r, {})[p] = name
    return comps, nets


def load(fpid):
    lib, name = fpid.split(":")
    d = os.path.join(HERE, "..", "kicad", "HOM65.pretty") if lib == "HOM65" else f"{LIBS}/{lib}.pretty"
    fp = pcbnew.FootprintLoad(d, name)
    assert fp, fpid
    fp.SetFPID(pcbnew.LIB_ID(lib, name))
    return fp


def shape(board, kind, layer, w, *pts):
    s = pcbnew.PCB_SHAPE(board, kind)
    s.SetLayer(layer); s.SetWidth(FromMM(w))
    if kind == pcbnew.SHAPE_T_ARC: s.SetArcGeometry(*pts)
    else: s.SetStart(pts[0]); s.SetEnd(pts[1])
    board.Add(s)


def text(board, t, x, y, layer, size=1.0, mirror=False):
    o = pcbnew.PCB_TEXT(board)
    o.SetText(t); o.SetPosition(P(x, y)); o.SetLayer(layer)
    o.SetTextSize(VECTOR2I(FromMM(size), FromMM(size))); o.SetTextThickness(FromMM(size * 0.15)); o.SetMirrored(mirror)
    board.Add(o)


def place(net_path, out, dsn):
    comps, nets = netlist(net_path)
    board = pcbnew.NewBoard(out)
    board.SetCopperLayerCount(2)
    ds = board.GetDesignSettings()
    ds.m_MinClearance = FromMM(0.15); ds.m_TrackMinWidth = FromMM(0.15)
    ds.m_ViasMinSize = FromMM(0.5); ds.m_MinThroughDrill = FromMM(0.3); ds.m_ViasMinAnnularWidth = FromMM(0.1)
    ds.m_CopperEdgeClearance = FromMM(0.3); ds.m_HoleClearance = FromMM(0.2); ds.m_HoleToHoleMin = FromMM(0.25)
    ds.m_MinSilkTextHeight = FromMM(0.7)
    nc = ds.m_NetSettings.GetDefaultNetclass()
    nc.SetClearance(FromMM(0.15)); nc.SetTrackWidth(FromMM(0.15)); nc.SetViaDiameter(FromMM(0.6)); nc.SetViaDrill(FromMM(0.3))
    for name, w, pats in (("Power5V", 0.5, ("+5V", "/USB and power/VBUS")), ("Power3V3", 0.3, ("+3V3",))):
        c = pcbnew.NETCLASS(name)
        c.SetClearance(FromMM(0.15)); c.SetTrackWidth(FromMM(w)); c.SetViaDiameter(FromMM(0.6)); c.SetViaDrill(FromMM(0.3))
        ds.m_NetSettings.SetNetclass(name, c)
        for p in pats: ds.m_NetSettings.SetNetclassPatternAssignment(p, name)
    made = {}
    for d in nets.values():
        for n in d.values():
            if n not in made:
                made[n] = pcbnew.NETINFO_ITEM(board, n); board.Add(made[n])
    pos = dict(BACK)
    front = {"ENC1"} | {f"H{i}" for i in range(1, 9)}
    K = keys()
    label = {}
    for k in K:
        if k["ref"]:
            pos[k["ref"]] = (k["x"], k["y"], 0); front.add(k["ref"]); label[k["ref"]] = k["label"]
            pos[k["diode"]] = (k["x"] - 5.5, k["y"] - 5.2, 180)
        else:
            pos["ENC1"] = (k["x"] - 7.5, k["y"] + 2.5, 0)
            pos[k["diode"]] = (k["x"], k["y"], 180)
    for i, (x, y) in enumerate(STANDOFFS): pos[f"H{i + 1}"] = (x, y, 0)
    assert set(pos) == set(comps), set(pos) ^ set(comps)
    for ref, (fpid, value, path, fields, sheet) in comps.items():
        x, y, rot = pos[ref]
        fp = load(fpid)
        board.Add(fp)
        fp.SetReference(ref); fp.SetValue(value)
        fp.SetPath(pcbnew.KIID_PATH(path)); fp.SetSheetname(sheet)
        for k, v in fields.items():
            if k in ("Footprint", "Datasheet", "Description"): continue
            fp.SetField(k, v)
            fp.GetFieldByName(k).SetVisible(False)
        fp.SetPosition(P(x, y))
        if ref not in front: fp.Flip(P(x, y), pcbnew.FLIP_DIRECTION_LEFT_RIGHT)
        fp.SetOrientation(EDA_ANGLE(rot, DEGREES_T))
        for pad in fp.Pads():
            n = nets.get(ref, {}).get(pad.GetNumber())
            if n: pad.SetNet(made[n])
        r, v = fp.Reference(), fp.Value()
        if ref in label:
            v.SetVisible(True)
            if ref == "SW4": v.SetPosition(v.GetPosition() + VECTOR2I(FromMM(3), 0))   # clear of a standoff hole
        else:
            v.SetVisible(False)
            small = ref not in ("U3", "ENC1")
            r.SetTextSize(VECTOR2I(FromMM(0.8), FromMM(0.8))); r.SetTextThickness(FromMM(0.12))
            if small: r.SetLayer(pcbnew.F_Fab if ref in front else pcbnew.B_Fab)
    # stabiliser holes
    n = 0
    for k in K:
        if k["w"] in STAB:
            n += 1
            fp = load(f"HOM65:MX_Stab_{k['w']:g}u" + ("_Flipped" if k["row"] in STAB_FLIPPED_ROWS else ""))
            fp.SetReference(f"ST{n}")
            board.Add(fp); fp.SetPosition(P(k["x"], k["y"]))
    # outline
    x0, x1, y0, y1, r = (PCB[k] for k in ("x0", "x1", "y0", "y1", "r"))
    E, S, A = pcbnew.Edge_Cuts, pcbnew.SHAPE_T_SEGMENT, pcbnew.SHAPE_T_ARC
    for a, b in (((x0 + r, y0), (x1 - r, y0)), ((x1, y0 + r), (x1, y1 - r)), ((x1 - r, y1), (x0 + r, y1)), ((x0, y1 - r), (x0, y0 + r))):
        shape(board, S, E, 0.1, P(*a), P(*b))
    q = r * (1 - math.sqrt(0.5))
    for cx, cy, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x1, y1, -1, -1), (x0, y1, 1, -1)):
        shape(board, A, E, 0.1, P(cx, cy + sy * r), P(cx + sx * q, cy + sy * q), P(cx + sx * r, cy))
    text(board, "HOM65 rev A", -130, 55, pcbnew.F_SilkS, 2.5)
    text(board, "HOM65 rev A", -130, 55, pcbnew.B_SilkS, 2.5, True)
    for t, x in (("RESET", 42), ("BOOT", 52), ("SWCLK", 60), ("SWDIO", 64.6), ("GND", 69)):
        text(board, t, x, 58.7 if t in ("RESET", "BOOT") else 53.2, pcbnew.B_SilkS, 0.8, True)
    # VBUS sits on both sides of the USB-C plug: join them under the connector, before the router fills the gap
    vbus = made["/USB and power/VBUS"]
    for pts, layer in ((((-2.45, 53.9), (-2.45, 52.3)), B_Cu), (((-2.45, 52.3), (2.45, 52.3)), F_Cu), (((2.45, 52.3), (2.45, 53.9)), B_Cu)):
        tr = pcbnew.PCB_TRACK(board)
        tr.SetStart(P(*pts[0])); tr.SetEnd(P(*pts[1])); tr.SetLayer(layer); tr.SetWidth(FromMM(0.5)); tr.SetNet(vbus); tr.SetLocked(True)
        board.Add(tr)
    for x in (-2.45, 2.45):
        v = pcbnew.PCB_VIA(board)
        v.SetPosition(P(x, 52.3)); v.SetDrill(FromMM(0.3)); v.SetWidth(FromMM(0.6)); v.SetNet(vbus); v.SetLocked(True)
        board.Add(v)
    pcbnew.SaveBoard(out, board)
    assert pcbnew.ExportSpecctraDSN(board, dsn)
    # freerouting trips over key names such as \\ and ", and has no use for values
    d = re.sub(r'\(PN (?:"[^"\n]*"|[^\n]*?)\)\)$', "(PN x))", open(dsn).read(), flags=re.M)
    open(dsn, "w").write(d)
    print("placed", len(comps), "parts,", len(made), "nets")


def update_fields(net_path, path):
    """Copy part numbers from the schematic to a board that is already routed."""
    comps, _ = netlist(net_path)
    board = pcbnew.LoadBoard(path)
    for ref, (_, _, _, fs, _) in comps.items():
        fp = board.FindFootprintByReference(ref)
        for k, v in fs.items():
            if k in ("Footprint", "Datasheet", "Description"): continue
            fp.SetField(k, v); fp.GetFieldByName(k).SetVisible(False)
    pcbnew.SaveBoard(path, board)


def finish(path, ses):
    board = pcbnew.LoadBoard(path)
    assert pcbnew.ImportSpecctraSES(board, ses)
    joined, failed = complete(board)
    print("joined after routing:", joined, "still open:", failed)
    gnd = board.FindNet("GND")
    for layer in (F_Cu, B_Cu):
        z = pcbnew.ZONE(board)
        z.SetLayer(layer); z.SetNet(gnd)
        o = z.Outline(); o.NewOutline()
        for a, b in ((PCB["x0"], PCB["y0"]), (PCB["x1"], PCB["y0"]), (PCB["x1"], PCB["y1"]), (PCB["x0"], PCB["y1"])):
            p = P(a + (0.5 if a < 0 else -0.5), b + (0.5 if b < 0 else -0.5)); o.Append(p.x, p.y)
        z.SetLocalClearance(FromMM(0.2)); z.SetMinThickness(FromMM(0.2))
        z.SetThermalReliefGap(FromMM(0.25)); z.SetThermalReliefSpokeWidth(FromMM(0.3))
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_NEVER)
        z.SetAssignedPriority(0)
        board.Add(z)
    board.GetDesignSettings().m_MinResolvedSpokes = 1   # each ground pad also has its own track
    fill = lambda: pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    fill()
    # Ground stitching: a via wherever both pours have room for it.
    polys = [z.GetFilledPolysList(z.GetLayer()) for z in board.Zones()]
    vias = []
    holes = [i.GetPosition() for i in list(board.GetPads()) + list(board.GetTracks()) if (i.Type() == pcbnew.PCB_VIA_T or i.Type() == pcbnew.PCB_PAD_T and i.GetDrillSize().x)]
    for iy in range(int((PCB["y1"] - PCB["y0"]) / 6.35)):
        for ix in range(int((PCB["x1"] - PCB["x0"]) / 6.35)):
            for dx, dy in ((0, 0), (1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5)):
                c = P(PCB["x0"] + 3 + ix * 6.35 + dx, PCB["y0"] + 3 + iy * 6.35 + dy)
                ring = [VECTOR2I(c.x + int(FromMM(0.45) * math.cos(a * math.pi / 8)), c.y + int(FromMM(0.45) * math.sin(a * math.pi / 8))) for a in range(16)]
                if all(p.Contains(q) for p in polys for q in ring + [c]):
                    v = pcbnew.PCB_VIA(board)
                    v.SetPosition(c); v.SetDrill(FromMM(0.3)); v.SetWidth(FromMM(0.6)); v.SetNet(gnd)
                    vias.append(v); break
    # A piece of either pour that got no via yet gets one wherever it fits.
    for p in polys:
        for k in range(p.OutlineCount()):
            o = p.Outline(k); bb = o.BBox()
            if o.Area() < 1e12 or any(o.PointInside(v.GetPosition()) for v in vias): continue
            step = FromMM(0.2); at = None
            for x in range(bb.GetLeft(), bb.GetRight(), step):
                for y in range(bb.GetTop(), bb.GetBottom(), step):
                    c = VECTOR2I(x, y)
                    ring = [VECTOR2I(x + int(FromMM(0.27) * math.cos(a * math.pi / 8)), y + int(FromMM(0.27) * math.sin(a * math.pi / 8))) for a in range(16)]
                    if o.PointInside(c) and all(q.Contains(r) for q in polys for r in ring) and not any((c - h).EuclideanNorm() < FromMM(0.6) for h in holes):
                        at = c; break
                if at: break
            if at:
                v = pcbnew.PCB_VIA(board)
                v.SetPosition(at); v.SetDrill(FromMM(0.3)); v.SetWidth(FromMM(0.5)); v.SetNet(gnd); vias.append(v)
            else: print("no room for a ground via in", bb.GetCenter().x / 1e6, bb.GetCenter().y / 1e6, o.Area() / 1e12, "mm2")
    for v in vias: board.Add(v)
    for z in board.Zones(): z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
    fill()
    pcbnew.SaveBoard(path, board)
    print("tracks", len(board.GetTracks()), "stitching vias", len(vias))


if __name__ == "__main__":
    {"place": place, "finish": finish, "fields": update_fields}[sys.argv[1]](*sys.argv[2:])
