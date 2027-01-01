"""HOM65 shared definitions: key layout, matrix, MCU pin map and PCB geometry.

Coordinates are in mm, seen from the top, X centred on the key field, +Y to the rear.
This is the single place to change the layout; gen_sch.py and gen_pcb.py read it.
"""
U = 19.05
ROWS = [
    # (label, width in u, matrix column); a None label is a gap
    [("Esc", 1, 0)] + [(c, 1, i + 1) for i, c in enumerate("1234567890-=")] + [("Bksp", 2, 13), ("ENC", 1, 14)],
    [("Tab", 1.5, 0)] + [(c, 1, i + 1) for i, c in enumerate("QWERTYUIOP[]")] + [("\\", 1.5, 13), ("Del", 1, 14)],
    [("Caps", 1.75, 0)] + [(c, 1, i + 1) for i, c in enumerate("ASDFGHJKL;'")] + [("Enter", 2.25, 13), ("PgUp", 1, 14)],
    [("LShift", 2.25, 0)] + [(c, 1, i + 1) for i, c in enumerate("ZXCVBNM,./")] + [("RShift", 1.75, 12), ("Up", 1, 13), ("PgDn", 1, 14)],
    [("LCtrl", 1.25, 0), ("LWin", 1.25, 1), ("LAlt", 1.25, 2), ("Space", 6.25, 6), ("RAlt", 1.25, 10),
     ("Fn", 1.25, 11), (None, 0.5, None), ("Left", 1, 12), ("Down", 1, 13), ("Right", 1, 14)],
]


def keys():
    """Yield dicts: label, w, row, col, x, y, ref (SWn) and diode (Dn). The encoder has ref None."""
    out, n, d = [], 0, 0
    for r, row in enumerate(ROWS):
        u = 0.0
        for label, w, col in row:
            if label is not None:
                d += 1
                if label != "ENC":
                    n += 1
                out.append(dict(label=label, w=w, row=r, col=col, x=-8 * U + (u + w / 2) * U, y=(2 - r) * U,
                                ref=None if label == "ENC" else f"SW{n}", diode=f"D{d}"))
            u += w
        assert abs(u - 16) < 1e-9, (r, u)
    return out


# RP2040 GPIO -> net. Chosen so the tracks leave the chip in the order the columns sit on the board.
GPIO = {0: "ROW0", 1: "ROW1", 2: "ROW2", 3: "ROW3", 4: "ROW4",
        13: "ENC_A", 14: "ENC_B", 15: "COL14", 16: "COL13", 17: "COL12",
        18: "COL11", 19: "COL10", 20: "COL9", 21: "COL8", 22: "COL7", 23: "COL6", 24: "COL5",
        25: "COL4", 26: "COL3", 27: "COL2", 28: "COL1", 29: "COL0"}

PCB = dict(x0=-152.0, x1=152.0, y0=-47.625, y1=61.125, r=2.0)
STANDOFFS = [(sx, 28.575) for sx in (-133.35, -85.725, 0, 85.725, 133.35)] + [(sx, -9.525) for sx in (-85.725, 0, 85.725)]
STAB = {2: 11.938, 2.25: 11.938, 6.25: 50.0}
STAB_FLIPPED_ROWS = {4}   # the spacebar stabiliser is turned round, to keep its big holes on the board
