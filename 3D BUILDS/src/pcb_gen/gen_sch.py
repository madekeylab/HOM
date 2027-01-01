#!/usr/bin/env python3
"""Write the HOM65 KiCad 9 schematic (root + 3 sheets) from layout.py."""
import os, re, sys, uuid
from layout import keys, GPIO

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "kicad")
SYM = "/usr/share/kicad/symbols"
NS = uuid.UUID("6f0c3e0a-65ab-4c00-9d00-0000000000a1")
uid = lambda *a: str(uuid.uuid5(NS, "/".join(map(str, a))))
ROOT = uid("root")
f = lambda v: f"{round(v, 4):g}"
q = lambda s: '"' + str(s).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n") + '"'


def block(text, start):
    """The balanced s-expression that starts at `start`."""
    depth, i, instr = 0, start, False
    while True:
        c = text[i]
        if instr:
            if c == "\\": i += 1
            elif c == '"': instr = False
        elif c == '"': instr = True
        elif c == "(": depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0: return text[start:i + 1]
        i += 1


_cache = {}
def libsym(lib_id):
    """Library symbol text, with any `extends` flattened, plus its pins {number: (x, y)}."""
    if lib_id in _cache: return _cache[lib_id]
    lib, name = lib_id.split(":")
    t = open(f"{SYM}/{lib}.kicad_sym").read()
    get = lambda n: block(t, t.index(f'(symbol "{n}"\n'))
    b = child = get(name)
    while (e := re.search(r'\(extends "([^"]+)"\)', b)):
        parent = e.group(1)
        b = get(parent)
        b = b.replace(f'(symbol "{parent}_', f'(symbol "{name}_').replace(f'(symbol "{parent}"', f'(symbol "{name}"', 1)
        if "(extends" not in b:
            # the child's own properties replace the parent's
            own = [block(child, m.start()) for m in re.finditer(r'\(property "', child)]
            while (m := re.search(r'\(property "', b)): b = b.replace(block(b, m.start()), "", 1)
            at = re.search(rf'\(symbol "{re.escape(name)}_\d+_\d+"', b).start()
            b = b[:at] + "\n\t\t".join(own + [""]) + b[at:]
    pins = {}
    for m in re.finditer(r'\(pin \w+ \w+\s', b):
        p = block(b, m.start())
        x, y = map(float, re.search(r'\(at ([-\d.]+) ([-\d.]+)', p).groups())
        pins[re.search(r'\(number "([^"]*)"', p).group(1)] = (x, y)
    power = "(power)" in b or "(power " in b
    b = b.replace(f'(symbol "{name}"', f'(symbol "{lib_id}"', 1)
    _cache[lib_id] = (b, pins, power)
    return _cache[lib_id]


class Sheet:
    def __init__(s, name, title, paper, page, comment):
        s.name, s.title, s.paper, s.page, s.comment = name, title, paper, page, comment
        s.items, s.libs, s.n, s.wires, s.dots = [], {}, 0, [], []
        s.uuid = ROOT if name == "HOM65" else uid("file", name)
        s.sheet_uuid = uid("sheet", name)
        s.path = f"/{ROOT}" if name == "HOM65" else f"/{ROOT}/{s.sheet_uuid}"
        s.pwr = 0

    def u(s):
        s.n += 1
        return uid(s.name, s.n)

    def sym(s, lib, ref, value, x, y, rot=0, fp="", fields=None, rp=(0, 0), vp=(0, 0), just="left", hide_value=False, hide_ref=False):
        body, pins, power = libsym(lib)
        s.libs[lib] = body
        out = [f'(symbol (lib_id {q(lib)}) (at {f(x)} {f(y)} {rot}) (unit 1) (exclude_from_sim no) (in_bom {"no" if power or ref.startswith(("H", "TP")) else "yes"}) (on_board yes) (dnp no) (uuid {q(uid("sym", ref))})']
        def prop(k, v, dx, dy, hide, size=1.27):
            # text angle is relative to the symbol, so 90 keeps it level on a turned one
            a = 90 if rot in (90, 270) else 0
            j = "" if just == "center" else f" (justify {just})"
            out.append(f'(property {q(k)} {q(v)} (at {f(x + dx)} {f(y + dy)} {a}) (effects (font (size {size} {size})){j}{" (hide yes)" if hide else ""}))')
        prop("Reference", ref, *rp, hide_ref or ref.startswith("#"))
        prop("Value", value, *vp, hide_value)
        prop("Footprint", fp, 0, 0, True)
        prop("Datasheet", "", 0, 0, True)
        for k, v in (fields or {}).items(): prop(k, v, 0, 0, True)
        out.append(f'(instances (project "HOM65" (path {q(s.path)} (reference {q(ref)}) (unit 1)))))')
        s.items.append("\n\t\t".join(out))
        res = {}
        for num, (px, py) in pins.items():
            c, sn = {0: (1, 0), 90: (0, 1), 180: (-1, 0), 270: (0, -1)}[rot]
            res[num] = (round(x + px * c - py * sn, 4), round(y - (px * sn + py * c), 4))
        return res

    def wire(s, *pts):
        s.wires += [(tuple(round(v, 4) for v in a), tuple(round(v, 4) for v in b)) for a, b in zip(pts, pts[1:])]

    def split_wires(s):
        """Write the wires, broken at every junction: KiCad joins a T only at wire ends."""
        for (x1, y1), (x2, y2) in s.wires:
            on = {(x, y) for x, y in s.dots if min(x1, x2) - 1e-6 <= x <= max(x1, x2) + 1e-6 and min(y1, y2) - 1e-6 <= y <= max(y1, y2) + 1e-6}
            pts = sorted({(x1, y1), (x2, y2)} | on)
            for a, b in zip(pts, pts[1:]): s._wire(*a, *b)

    def _wire(s, x1, y1, x2, y2):
            s.items.append(f'(wire (pts (xy {f(x1)} {f(y1)}) (xy {f(x2)} {f(y2)})) (stroke (width 0) (type default)) (uuid {q(s.u())}))')

    def dot(s, x, y):
        x, y = round(x, 4), round(y, 4)
        s.dots.append((x, y))
        s.items.append(f'(junction (at {f(x)} {f(y)}) (diameter 0) (color 0 0 0 0) (uuid {q(s.u())}))')

    def nc(s, x, y):
        s.items.append(f'(no_connect (at {f(x)} {f(y)}) (uuid {q(s.u())}))')

    def label(s, name, x, y, ang=0, shape="bidirectional"):
        """Global label. ang: 0 text to the right, 180 to the left, 90 up, 270 down."""
        j = "right" if ang in (180, 270) else "left"
        s.items.append(f'(global_label {q(name)} (shape {shape}) (at {f(x)} {f(y)} {ang}) (fields_autoplaced yes) (effects (font (size 1.27 1.27)) (justify {j})) (uuid {q(s.u())}) (property "Intersheetrefs" "${{INTERSHEET_REFS}}" (at 0 0 0) (effects (font (size 1.27 1.27)) (hide yes))))')

    def local(s, name, x, y, ang=0):
        s.items.append(f'(label {q(name)} (at {f(x)} {f(y)} {ang}) (effects (font (size 1.27 1.27)) (justify {"right" if ang == 180 else "left"} bottom)) (uuid {q(s.u())}))')

    def power(s, name, x, y, rot=0):
        s.pwr += 1
        ref = f"#PWR{s.page}{s.pwr:02d}" if name != "PWR_FLAG" else f"#FLG{s.page}{s.pwr:02d}"
        down = (name == "GND") != (rot == 180)
        s.sym(f"power:{name}", ref, name, x, y, rot, vp=(0, 5.08 if down else -4.445), just="center")

    def text(s, t, x, y, size=1.5, bold=False):
        s.items.append(f'(text {q(t)} (exclude_from_sim no) (at {f(x)} {f(y)} 0) (effects (font (size {size} {size}){" (bold yes)" if bold else ""}) (justify left top)) (uuid {q(s.u())}))')

    def box(s, x0, y0, x1, y1, title):
        s.items.append(f'(rectangle (start {f(x0)} {f(y0)}) (end {f(x1)} {f(y1)}) (stroke (width 0.2) (type dash) (color 120 120 120 1)) (fill (type none)) (uuid {q(s.u())}))')
        s.text(title, x0 + 2, y0 + 2, 2, True)

    def save(s, extra=""):
        s.split_wires()
        libs = "\n".join(s.libs.values())
        t = f'''(kicad_sch (version 20250114) (generator "hom65_gen") (generator_version "9.0") (uuid {q(s.uuid)}) (paper {q(s.paper)})
	(title_block (title {q(s.title)}) (rev "A") (company "HOM65") (comment 1 {q(s.comment)}))
	(lib_symbols
{libs}
	)
	''' + "\n\t".join(s.items) + extra + "\n)\n"
        open(os.path.join(OUT, s.name + ".kicad_sch"), "w").write(t)


R0402, C0402 = "Resistor_SMD:R_0402_1005Metric", "Capacitor_SMD:C_0402_1005Metric"


# Values that come from the standard range: maker's number and LCSC number.
STOCK = {"5.1k 1%": ("0402WGF5101TCE", "C25905"), "27": ("0402WGF270JTCE", "C25100"), "10k": ("0402WGF1002TCE", "C25744"), "1k": ("0402WGF1001TCE", "C11702"),
         "1uF": ("CL05A105KA5NQNC", "C52923"), "10uF": ("CL21A106KAYNNNE", "C15850"), "100nF": ("CL05B104KO5NNNC", "C1525"), "15pF C0G": ("0402CG150J500NT", "C1548")}
stock = lambda val: dict(zip(("MPN", "LCSC"), STOCK[val]))


def res(s, ref, val, x, y, rot=0, **k):
    if rot in (0, 180): return s.sym("Device:R", ref, val, x, y, rot, R0402, stock(val), rp=(2.032, -1.016), vp=(2.032, 1.524), **k)
    return s.sym("Device:R", ref, val, x, y, rot, R0402, stock(val), rp=(0, -2.54), vp=(0, 2.794), just="center", **k)


def cap(s, ref, val, x, y, fp=C0402):
    return s.sym("Device:C", ref, val, x, y, 0, fp, stock(val), rp=(1.778, -2.286), vp=(1.778, 2.54), just="left")


# ------------------------------------------------------------------ USB and power
def usb_power():
    s = Sheet("usb_power", "USB-C input, ESD and 3.3 V supply", "A4", 2, "5 V from USB-C, 500 mA resettable fuse, 3.3 V 600 mA LDO")
    s.box(12.7, 15.24, 167.64, 109.22, "USB-C receptacle, ESD protection")
    j = s.sym("Connector:USB_C_Receptacle_USB2.0_16P", "J1", "TYPE-C-31-M-12", 40.64, 58.42, 0,
              "Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12", {"MPN": "HRO TYPE-C-31-M-12", "LCSC": "C165948"}, rp=(-10.16, -19.05), vp=(-2.54, -19.05))
    # VBUS, fuse
    x, y = j["A4"]
    s.wire((x, y), (76.2, y))
    s.local("VBUS", 62.23, y)
    s.power("PWR_FLAG", 71.12, y); s.dot(71.12, y)
    p = s.sym("Device:Polyfuse_Small", "F1", "500mA / 6V", 78.74, y, 90, "Fuse:Fuse_1206_3216Metric",
              {"MPN": "1206L050YR", "LCSC": "C163512", "Note": "PTC resettable, hold 0.5 A"}, rp=(0, -3.302), vp=(0, 3.302), just="center")
    xr = max(p.values())[0]
    s.wire((xr, y), (104.14, y)); s.power("+5V", 91.44, y); s.dot(91.44, y)
    s.power("PWR_FLAG", 104.14, y)
    # CC pull-downs
    for ref, pin, xx in (("R1", "A5", 71.12), ("R2", "B5", 88.9)):
        x, y = j[pin]
        s.wire((x, y), (xx, y), (xx, 55.88))
        s.local({"R1": "CC1", "R2": "CC2"}[ref], 60.96, y)
        r = res(s, ref, "5.1k 1%", xx, 59.69)
        s.power("GND", *r["2"])
    # data pairs: both orientations joined, then through the ESD array
    for a, b, n in (("A7", "B7", "USB_CONN_D-"), ("A6", "B6", "USB_CONN_D+")):
        (x, y1), (_, y2) = j[a], j[b]
        s.wire((x, y1), (58.42, y1), (58.42, y2), (x, y2))
    dm, dp = j["A7"][1], j["B6"][1]
    s.wire((58.42, dm), (60.96, dm)); s.dot(58.42, dm)
    s.wire((58.42, dp), (60.96, dp)); s.dot(58.42, dp)
    ey = 86.36
    e = s.sym("Power_Protection:USBLC6-2SC6", "U2", "USBLC6-2SC6", 109.22, ey, 0, "Package_TO_SOT_SMD:SOT-23-6",
              {"MPN": "USBLC6-2SC6", "LCSC": "C7519"}, rp=(3.81, -7.62), vp=(3.81, 11.43))
    s.wire((60.96, dp), (66.04, dp), (66.04, e["1"][1]), e["1"]); s.local("USB_CONN_D+", 71.12, e["1"][1])
    s.wire((60.96, dm), (63.5, dm), (63.5, e["3"][1]), e["3"]); s.local("USB_CONN_D-", 71.12, e["3"][1])
    s.power("GND", *e["2"]); s.power("+5V", *e["5"])
    for pin, r, n, dy in (("6", "R3", "USB_D+", 0), ("4", "R4", "USB_D-", 5.08)):
        x, y = e[pin]
        k = y + dy
        rr = res(s, r, "27", 132.08, k, 90)
        l, rt = min(rr.values()), max(rr.values())
        s.wire((x, y), (120.65, y), (120.65, k), l) if dy else s.wire((x, y), l)
        s.wire(rt, (142.24, k)); s.label(n, 142.24, k)
    for p_ in ("A8", "B8"): s.nc(*j[p_])
    g, sh = j["A1"], j["S1"]
    s.wire(sh, (sh[0], sh[1] + 2.54), (g[0], sh[1] + 2.54), g); s.power("GND", g[0], g[1] + 2.54); s.dot(g[0], g[1] + 2.54)

    s.box(172.72, 15.24, 284.48, 109.22, "3.3 V regulator")
    r = s.sym("Regulator_Linear:AP2112K-3.3", "U3", "AP2112K-3.3", 226.06, 50.8, 0, "Package_TO_SOT_SMD:SOT-23-5",
              {"MPN": "AP2112K-3.3TRG1", "LCSC": "C51118"}, rp=(-5.08, -6.35), vp=(0, -6.35))
    vi, en, vo, gd = r["1"], r["3"], r["5"], r["2"]
    s.wire(vi, (187.96, vi[1])); s.power("+5V", 187.96, vi[1])
    s.wire(en, (213.36, en[1]), (213.36, vi[1])); s.dot(213.36, vi[1])
    c = cap(s, "C1", "1uF", 198.12, 55.88); s.wire(c["1"], (198.12, vi[1])); s.dot(198.12, vi[1]); s.power("GND", *c["2"])
    s.power("GND", *gd); s.nc(*r["4"])
    s.wire(vo, (269.24, vo[1])); s.power("+3V3", 269.24, vo[1])
    for ref, v, xx, fp in (("C2", "1uF", 243.84, C0402), ("C3", "10uF", 256.54, "Capacitor_SMD:C_0805_2012Metric")):
        c = cap(s, ref, v, xx, 55.88, fp); s.wire(c["1"], (xx, vo[1])); s.dot(xx, vo[1]); s.power("GND", *c["2"])
    s.power("GND", 187.96, 78.74); s.wire((187.96, 78.74), (187.96, 76.2)); s.power("PWR_FLAG", 187.96, 76.2)
    s.text("PWR_FLAG marks the nets that the cable feeds,\nso the electrical check knows they are powered.", 193.04, 73.66, 1.27)
    s.text("CC1 and CC2 each have their own 5.1k to GND (sink, 5 V).\nD+ and D- each join both sides of the plug, so it works either way up.", 15.24, 101.6, 1.27)
    s.save()


# ------------------------------------------------------------------ MCU
def mcu():
    s = Sheet("mcu", "RP2040 controller, flash, clock, reset", "A3", 3, "Pin map is set in src/pcb_gen/layout.py")
    X, Y = 198.12, 139.7
    p = s.sym("MCU_RaspberryPi:RP2040", "U1", "RP2040", X, Y, 0, "HOM65:RP2040_QFN-56_Via0.3mm",
              {"MPN": "RP2040", "LCSC": "C2040"}, rp=(-21.59, -43.18), vp=(-21.59, -40.64))
    s.power("GND", *p["57"])
    # GPIO
    gp = {0: 2, 1: 3, 2: 4, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 11, 9: 12, 10: 13, 11: 14, 12: 15, 13: 16, 14: 17, 15: 18,
          16: 27, 17: 28, 18: 29, 19: 30, 20: 31, 21: 32, 22: 34, 23: 35, 24: 36, 25: 37, 26: 38, 27: 39, 28: 40, 29: 41}
    for g, pin in gp.items():
        x, y = p[str(pin)]
        if g in GPIO:
            s.wire((x, y), (x + 5.08, y)); s.label(GPIO[g], x + 5.08, y, 0, "output" if GPIO[g].startswith("COL") else "input")
        else: s.nc(x, y)
    # supply pins
    top = p["1"][1]
    rail = top - 7.62
    for pin in ("48", "43", "1", "44"): s.wire(p[pin], (p[pin][0], rail))
    s.wire((p["48"][0], rail), (p["44"][0], rail)); s.power("+3V3", p["1"][0], rail)
    for pin in ("43", "1"): s.dot(p[pin][0], rail)
    s.wire(p["45"], (p["45"][0], rail), (p["23"][0], rail), p["23"])
    s.wire((p["23"][0], rail), (p["23"][0] + 7.62, rail)); s.dot(p["23"][0], rail); s.label("DVDD_1V1", p["23"][0] + 7.62, rail, 0, "passive")
    # USB, SWD
    for pin, n in (("46", "USB_D-"), ("47", "USB_D+")):
        x, y = p[pin]; s.wire((x, y), (x - 5.08, y)); s.label(n, x - 5.08, y, 180)
    tx, ty = p["19"]; s.wire((tx, ty), (tx - 5.08, ty)); s.power("GND", tx - 5.08, ty)
    for i, (pin, n) in enumerate((("24", "SWCLK"), ("25", "SWDIO"))):
        x, y = p[pin]; s.wire((x, y), (x - 5.08, y)); s.label(n, x - 5.08, y, 180)

    # flash
    s.box(25.4, 101.6, 139.7, 172.72, "16 MB flash")
    fl = s.sym("Memory_Flash:W25Q128JVS", "U4", "W25Q128JVSIQ", 73.66, 139.7, 0, "Package_SO:SOIC-8_5.3x5.3mm_P1.27mm",
               {"MPN": "W25Q128JVSIQ", "LCSC": "C97521"}, rp=(3.81, -11.43), vp=(3.81, 11.43))
    for pin, n in (("1", "QSPI_SS"), ("6", "QSPI_SCLK"), ("5", "QSPI_SD0"), ("2", "QSPI_SD1"), ("3", "QSPI_SD2"), ("7", "QSPI_SD3")):
        x, y = fl[pin]; s.wire((x, y), (x - 5.08, y)); s.label(n, x - 5.08, y, 180)
    for pin, n in (("56", "QSPI_SS"), ("52", "QSPI_SCLK"), ("53", "QSPI_SD0"), ("55", "QSPI_SD1"), ("54", "QSPI_SD2"), ("51", "QSPI_SD3")):
        x, y = p[pin]; s.wire((x, y), (x - 5.08, y)); s.label(n, x - 5.08, y, 180)
    s.power("GND", *fl["4"]); x, y = fl["8"]; s.wire((x, y), (x, y - 2.54)); s.power("+3V3", x, y - 2.54)
    c = cap(s, "C4", "100nF", 109.22, 139.7); s.power("+3V3", *c["1"]); s.power("GND", *c["2"])

    # boot and reset
    s.box(25.4, 20.32, 139.7, 96.52, "Reset and BOOT")
    def button(ref, x, y, name):
        b = s.sym("Switch:SW_Push", ref, name, x, y, 0, "Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A",
                  {"MPN": "TS-1187A-B-A-B", "LCSC": "C318884"}, rp=(0, -6.35), vp=(0, -3.81), just="center")
        s.wire(b["2"], (b["2"][0] + 5.08, y)); s.power("GND", b["2"][0] + 5.08, y)
        return b
    b = button("SW68", 99.06, 48.26, "RESET")
    s.wire((60.96, 48.26), b["1"]); s.label("RUN", 60.96, 48.26, 180, "input")
    r = res(s, "R5", "10k", 73.66, 44.45 - 3.81 + 3.81); s.wire(r["2"], (73.66, 48.26)); s.dot(73.66, 48.26); s.power("+3V3", *r["1"])
    b = button("SW69", 99.06, 78.74, "BOOT")
    r = res(s, "R6", "1k", 83.82, 78.74, 90); l, rt = min(r.values()), max(r.values())
    s.wire((60.96, 78.74), l); s.wire(rt, b["1"]); s.label("QSPI_SS", 60.96, 78.74, 180)
    r = res(s, "R7", "10k", 73.66, 74.93); s.dot(73.66, 78.74); s.power("+3V3", *r["1"])
    s.text("Hold BOOT and tap RESET to load firmware over USB.", 27.94, 90.17, 1.27)
    x, y = p["26"]; s.wire((x, y), (x - 5.08, y)); s.label("RUN", x - 5.08, y, 180, "input")

    # crystal
    s.box(25.4, 177.8, 139.7, 243.84, "12 MHz crystal")
    y = 205.74
    xt = s.sym("Device:Crystal_GND24", "Y1", "12MHz 10pF", 81.28, y, 0, "Crystal:Crystal_SMD_3225-4Pin_3.2x2.5mm",
               {"MPN": "ABM8-272-T3", "LCSC": "C20625731"}, rp=(0, -8.89), vp=(0, -6.35), just="center")
    s.power("GND", *xt["2"])
    for ref, pin, xx in (("C5", "1", 66.04), ("C6", "3", 99.06)):
        c = cap(s, ref, "15pF C0G", xx, 213.36); s.power("GND", *c["2"]); s.wire(c["1"], (xx, y), xt[pin])
    s.wire((66.04, y), (53.34, y)); s.dot(66.04, y); s.label("XIN", 53.34, y, 180)
    r = res(s, "R8", "1k", 110.49, y, 90); l, rt = min(r.values()), max(r.values())
    s.wire((99.06, y), l); s.dot(99.06, y); s.wire(rt, (116.84, y)); s.label("XOUT", 116.84, y)
    for pin, n in (("20", "XIN"), ("21", "XOUT")):
        x, yy = p[pin]; s.wire((x, yy), (x - 5.08, yy)); s.label(n, x - 5.08, yy, 180)

    # decoupling
    s.box(152.4, 210.82, 365.76, 259.08, "Decoupling, one 100 nF beside each supply pin")
    yt, yb, xs = 226.06, 243.84, 162.56
    col = lambda i: xs + 12.7 * i
    def bank(first, caps):
        for i, (ref, v) in enumerate(caps):
            x = col(first + i); c = cap(s, ref, v, x, 234.95)
            s.wire((x, yt), c["1"]); s.wire(c["2"], (x, yb))
            if i: s.dot(x, yt) if i < len(caps) - 1 else None
            if 0 < i < len(caps) - 1: s.dot(x, yb)
        s.wire((col(first), yt), (col(first + len(caps) - 1), yt)); s.wire((col(first), yb), (col(first + len(caps) - 1), yb))
        s.power("GND", col(first), yb)
    bank(0, [(f"C{n}", "100nF") for n in range(7, 15)] + [("C15", "1uF")]); s.power("+3V3", col(0), yt)
    bank(11, [("C16", "1uF"), ("C17", "100nF"), ("C18", "100nF")]); s.label("DVDD_1V1", col(11), yt, 180, "passive")
    s.text("C7-C12 IOVDD, C13 USB_VDD, C14 ADC_AVDD, C15 VREG_VIN, C16 VREG_VOUT, C17-C18 DVDD", 154.94, 253.0, 1.27)

    # debug pads
    s.box(256.54, 20.32, 365.76, 60.96, "SWD debug pads")
    for i, n in enumerate(("SWCLK", "SWDIO", "GND")):
        x = 279.4 + 25.4 * i
        t = s.sym("Connector:TestPoint", f"TP{i + 1}", n, x, 38.1, 0, "TestPoint:TestPoint_Pad_D1.5mm", rp=(2.54, -3.81), vp=(2.54, -1.27), hide_value=True)
        x, y = t["1"]
        if n == "GND": s.power("GND", x, y)
        else: s.wire((x, y), (x, y + 5.08)); s.label(n, x, y + 5.08, 270)
    s.box(256.54, 66.04, 365.76, 205.74, "Pin map")
    lines = [f"GPIO{g:<2}  {n}" for g, n in GPIO.items()]
    s.text("\n".join(lines[:11]), 264.16, 76.2, 1.8); s.text("\n".join(lines[11:]), 312.42, 76.2, 1.8)
    s.text("GPIO5-GPIO12 are free.", 264.16, 124.46, 1.8)
    s.save()


# ------------------------------------------------------------------ matrix
def matrix():
    ks = keys()
    s = Sheet("matrix", "5 x 15 key matrix and rotary encoder", "A2", 4, "66 MX hot-swap sockets, one diode per key, current flows column to row")
    X0, Y0, DX, DY = 45.72, 50.8, 33.02, 45.72
    for c in range(15):
        x = X0 + c * DX
        rows = [k["row"] for k in ks if k["col"] == c and k["ref"]]
        s.label(f"COL{c}", x, Y0 - 10.16, 90, "input")
        s.wire((x, Y0 - 10.16), (x, Y0 + rows[0] * DY))
        for a, b in zip(rows, rows[1:]): s.wire((x, Y0 + a * DY), (x, Y0 + b * DY))
        for r in rows[:-1]: s.dot(x, Y0 + r * DY)
    for r in range(5):
        cs = sorted(k["col"] for k in ks if k["row"] == r)
        y = Y0 + r * DY + 20.32
        xs = [X0 - 12.7] + [X0 + c * DX + 15.24 for c in cs]
        s.label(f"ROW{r}", xs[0], y, 180, "output")
        for a, b in zip(xs, xs[1:]): s.wire((a, y), (b, y))
        for x in xs[1:-1]: s.dot(x, y)
    for k in ks:
        x, y = X0 + k["col"] * DX, Y0 + k["row"] * DY
        dx = x + 15.24
        if k["ref"]:
            w = f"{k['w']:g}u"
            b = s.sym("Switch:SW_Push", k["ref"], f"{k['label']}", x + 10.16, y, 0, "HOM65:MX_Hotswap",
                      {"MPN": "CPG151101S11-16", "LCSC": "C41430893", "Key": f"{k['label']} {w}"}, rp=(0, -6.35), vp=(0, 3.048), just="center")
            s.wire((x, y), b["1"])
        else:
            s.wire((dx - 5.08, y), (dx, y)); s.label("ENC_SW", dx - 5.08, y, 180, "passive")
        d = s.sym("Device:D", k["diode"], "1N4148W", dx, y + 10.16, 90, "Diode_SMD:D_SOD-123", {"MPN": "1N4148W", "LCSC": "C81598"},
                  rp=(2.54, 0), vp=(2.54, 1.27), hide_value=True, just="right")
        s.wire((dx, y), d["2"]); s.wire(d["1"], (dx, y + 20.32))
    # encoder
    bx, by = 38.1, 289.56
    s.box(bx, by, 220.98, 345.44, "Rotary encoder with push switch")
    e = s.sym("Device:RotaryEncoder_Switch", "ENC1", "EC11E", 104.14, 320.04, 0, "Rotary_Encoder:RotaryEncoder_Alps_EC11E-Switch_Vertical_H20mm",
              {"MPN": "EC11E18244A5", "LCSC": "C255515"}, rp=(0, -10.16), vp=(0, -7.62), just="center")
    for pin, n in (("A", "ENC_A"), ("B", "ENC_B")):
        x, y = e[pin]; s.wire((x, y), (x - 7.62, y)); s.label(n, x - 7.62, y, 180, "output")
    x, y = e["C"]; s.wire((x, y), (x - 22.86, y), (x - 22.86, y + 7.62)); s.power("GND", x - 22.86, y + 7.62)
    x, y = e["S1"]; s.wire((x, y), (x + 7.62, y)); s.label("COL14", x + 7.62, y, 0, "input")
    x, y = e["S2"]; s.wire((x, y), (x + 7.62, y)); s.label("ENC_SW", x + 7.62, y, 0, "passive")
    s.text("A and B use the RP2040's internal pull-ups.\nThe push switch is the matrix key at ROW0, COL14.", 142.24, 332.74, 1.5)
    s.box(228.6, by, 381, 345.44, "Plate standoff holes, M2")
    for i in range(8):
        s.sym("Mechanical:MountingHole", f"H{i + 1}", "M2", 241.3 + 17.78 * i, 320.04, 0, "MountingHole:MountingHole_2.2mm_M2",
              rp=(0, -5.08), vp=(0, 5.08), just="center")
    s.save()


def root():
    s = Sheet("HOM65", "HOM65 65% mechanical keyboard", "A4", 1, "RP2040, USB-C, 5 x 15 matrix, 66 hot-swap keys + encoder")
    s.text("HOM65  65% hot-swap keyboard", 25.4, 22.86, 5, True)
    s.text("66 keys + rotary encoder / RP2040 / USB-C / 2-layer PCB 304 x 108.75 mm", 25.4, 33.02, 2)
    extra = ""
    for i, (n, t, d) in enumerate((("usb_power", "USB and power", "USB-C input\nESD array, 500 mA fuse\n3.3 V regulator\n\nNets out: +5V, +3V3, USB_D+, USB_D-"),
                                   ("mcu", "Controller", "RP2040 + 16 MB flash\n12 MHz crystal\nRESET, BOOT, SWD pads\n\nNets: USB_D+/-, ROW0-4,\nCOL0-14, ENC_A/B"),
                                   ("matrix", "Key matrix", "66 MX hot-swap sockets\n67 diodes, column to row\nEC11 encoder with push\n\nNets: ROW0-4, COL0-14,\nENC_A/B"))):
        x, y, w, h = 25.4 + i * 83.82, 63.5, 68.58, 50.8
        su = uid("sheet", n)
        extra += f'''
	(sheet (at {f(x)} {f(y)}) (size {w} {h}) (exclude_from_sim no) (in_bom yes) (on_board yes) (dnp no) (stroke (width 0.25) (type solid)) (fill (color 245 243 235 1)) (uuid {q(su)})
		(property "Sheetname" {q(t)} (at {f(x)} {f(y - 1)} 0) (effects (font (size 2 2) (bold yes)) (justify left bottom)))
		(property "Sheetfile" {q(n + ".kicad_sch")} (at {f(x)} {f(y + h + 1)} 0) (effects (font (size 1.27 1.27)) (justify left top)))
		(instances (project "HOM65" (path {q("/" + ROOT)} (page "{i + 2}")))))'''
        s.text(d, x + 3.81, y + 6.35, 1.8)
    s.text("The sheets connect through global labels: the same name is the same net on every sheet.", 25.4, 127, 1.5)
    s.save(extra + f'\n\t(sheet_instances (path "/" (page "1")))')


if __name__ == "__main__":
    usb_power(); mcu(); matrix(); root()
    print("schematic written")
