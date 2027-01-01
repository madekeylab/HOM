#!/usr/bin/env python3
"""Write the QMK keyboard folder from layout.py, so the firmware uses the board's own pin map."""
import json, os
from layout import ROWS, GPIO
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "firmware", "hom65")
os.makedirs(f"{OUT}/keymaps/default", exist_ok=True)
pin = {n: f"GP{g}" for g, n in GPIO.items()}
lay = []
for r, row in enumerate(ROWS):
    x = 0
    for label, w, col in row:
        if label:
            k = {"label": "Knob" if label == "ENC" else label, "matrix": [r, col], "x": x, "y": r}
            if w != 1: k["w"] = w
            lay.append(k)
        x += w
info = {
    "manufacturer": "HOM", "keyboard_name": "HOM65", "maintainer": "qmk",
    "usb": {"vid": "0xFEED", "pid": "0x6565", "device_version": "0.0.1"},
    "processor": "RP2040", "bootloader": "rp2040",
    "features": {"bootmagic": True, "mousekey": True, "extrakey": True, "nkro": True, "encoder": True},
    "matrix_pins": {"rows": [pin[f"ROW{r}"] for r in range(5)], "cols": [pin[f"COL{c}"] for c in range(15)]},
    "diode_direction": "COL2ROW",
    # EC11E18244A5: 36 detents and 18 pulses a turn, so two steps of the signal per detent
    "encoder": {"rotary": [{"pin_a": pin["ENC_A"], "pin_b": pin["ENC_B"], "resolution": 2}]},
    "layouts": {"LAYOUT": {"layout": lay}},
}
json.dump(info, open(f"{OUT}/keyboard.json", "w"), indent=4); open(f"{OUT}/keyboard.json", "a").write("\n")
open(f"{OUT}/keymaps/default/rules.mk", "w").write("ENCODER_MAP_ENABLE = yes\n")
names = {"Esc": "KC_ESC", "-": "KC_MINS", "=": "KC_EQL", "Bksp": "KC_BSPC", "ENC": "KC_MUTE", "Tab": "KC_TAB", "[": "KC_LBRC", "]": "KC_RBRC",
         "\\": "KC_BSLS", "Del": "KC_DEL", "Caps": "KC_CAPS", ";": "KC_SCLN", "'": "KC_QUOT", "Enter": "KC_ENT", "PgUp": "KC_PGUP", "LShift": "KC_LSFT",
         ",": "KC_COMM", ".": "KC_DOT", "/": "KC_SLSH", "RShift": "KC_RSFT", "Up": "KC_UP", "PgDn": "KC_PGDN", "LCtrl": "KC_LCTL", "LWin": "KC_LGUI",
         "LAlt": "KC_LALT", "Space": "KC_SPC", "RAlt": "KC_RALT", "Fn": "MO(1)", "Left": "KC_LEFT", "Down": "KC_DOWN", "Right": "KC_RGHT"}
fn = {"Esc": "KC_GRV", "-": "KC_F11", "=": "KC_F12", "Bksp": "QK_BOOT", "PgUp": "KC_HOME", "PgDn": "KC_END", "Del": "KC_INS", "P": "KC_PSCR", "ENC": "KC_MPLY",
      **{str(i % 10): f"KC_F{i}" for i in range(1, 11)}}
def layer(f):
    return ",\n".join("        " + ", ".join(f"{f(l):<7}" for l, _, _ in row if l) for row in ROWS)
open(f"{OUT}/keymaps/default/keymap.c", "w").write(f"""// SPDX-License-Identifier: GPL-2.0-or-later
#include QMK_KEYBOARD_H

// Layer 1 is held with Fn. Fn + Backspace restarts into the USB loader.
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {{
    [0] = LAYOUT(
{layer(lambda l: names.get(l, "KC_" + l))}
    ),
    [1] = LAYOUT(
{layer(lambda l: fn.get(l, "_______"))}
    ),
}};

const uint16_t PROGMEM encoder_map[][NUM_ENCODERS][NUM_DIRECTIONS] = {{
    [0] = {{ ENCODER_CCW_CW(KC_VOLD, KC_VOLU) }},
    [1] = {{ ENCODER_CCW_CW(KC_MPRV, KC_MNXT) }},
}};
""")
open(f"{OUT}/readme.md", "w").write("""# HOM65

65% 핫스왑 키보드, RP2040, 노브 1개. `keyboard.json`은 `src/pcb_gen/gen_qmk.py`가 회로도와 같은 핀 배치로 만듭니다.

빌드: 이 폴더를 `qmk_firmware/keyboards/hom65`에 복사한 뒤 `make hom65:default`

굽기: BOOT를 누른 채 RESET을 한 번 누르면 `RPI-RP2` 드라이브가 나타납니다. 거기에 `.uf2` 파일을 복사합니다.
""")
print("firmware source written")
