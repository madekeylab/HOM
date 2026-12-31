#!/usr/bin/env python3
"""기판 데이터(viewer.html)에서 QMK 키보드 정의와 VIA 정의를 만든다. 실행: python3 make_firmware.py"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); U, KX, KY = 19.05, 5.0, 29.0
D = json.loads(re.search(r'^const D = (.*?);\s*//', open(f'{HERE}/../viewer.html', encoding='utf-8').read(), re.M)[1])
keys = D['keys']; assert len(keys) == 108
for k in keys:
    k['ux'] = round((k['x']-KX)/U-k['w']/2, 2) + 0.0; k['uy'] = round((k['y']-KY)/U-k['h']/2, 2) + 0.0
keys.sort(key=lambda k: (k['uy'], k['ux']))
KC = {'Esc':'KC_ESC','PrtSc':'KC_PSCR','ScrLk':'KC_SCRL','Pause':'KC_PAUS','Mute':'KC_MUTE','Vol-':'KC_VOLD','Vol+':'KC_VOLU','Calc':'KC_CALC',
 '`':'KC_GRV','-':'KC_MINS','=':'KC_EQL','Backspace':'KC_BSPC','Ins':'KC_INS','Home':'KC_HOME','PgUp':'KC_PGUP','Num':'KC_NUM','Num/':'KC_PSLS','Num*':'KC_PAST','Num-':'KC_PMNS',
 'Tab':'KC_TAB','[':'KC_LBRC',']':'KC_RBRC','\\':'KC_BSLS','Del':'KC_DEL','End':'KC_END','PgDn':'KC_PGDN','Num+':'KC_PPLS','Caps':'KC_CAPS',';':'KC_SCLN',"'":'KC_QUOT','Enter':'KC_ENT',
 'LShift':'KC_LSFT',',':'KC_COMM','.':'KC_DOT','/':'KC_SLSH','RShift':'KC_RSFT','Up':'KC_UP','NumEnter':'KC_PENT','LCtrl':'KC_LCTL','LWin':'KC_LGUI','LAlt':'KC_LALT','Space':'KC_SPC',
 'RAlt':'KC_RALT','RWin':'KC_RGUI','Menu':'LT(1, KC_APP)','RCtrl':'KC_RCTL','Left':'KC_LEFT','Down':'KC_DOWN','Right':'KC_RGHT','Num.':'KC_PDOT'}
KC.update({c:f'KC_{c}' for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'}); KC.update({f'F{i}':f'KC_F{i}' for i in range(1,13)}); KC.update({f'Num{i}':f'KC_P{i}' for i in range(10)})
FN = {'Esc':'QK_BOOT','N':'NK_TOGG','F5':'KC_MPRV','F6':'KC_MPLY','F7':'KC_MNXT','F8':'KC_MSTP','RAlt':'KC_LNG1','RCtrl':'KC_LNG2','LWin':'GU_TOGG','Menu':'_______'}
Q = f'{HERE}/qmk/keyboards/hom108'; os.makedirs(f'{Q}/keymaps/default', exist_ok=True)
def lay(k):
    d = dict(label=k['n'], matrix=[k['r'], k['c']], x=k['ux'], y=k['uy'])
    if k['w'] != 1: d['w'] = k['w']
    if k['h'] != 1: d['h'] = k['h']
    return d
info = dict(keyboard_name='HOM108', manufacturer='HOM', maintainer='madekeylab', processor='RP2040', bootloader='rp2040', diode_direction='COL2ROW',
    matrix_pins=dict(cols=[f'GP{p}' for p in D['cg']], rows=[f'GP{p}' for p in D['rg']]),
    usb=dict(vid='0xFEED', pid='0x0108', device_version='1.0.0'),
    features=dict(bootmagic=True, extrakey=True, mousekey=True, nkro=True), host=dict(default=dict(nkro=True)),
    indicators=dict(caps_lock='GP25'))
def dump(o, key):                                    # 배열 한 줄에 키 하나
    body = json.dumps({**o, 'layouts': '@@'}, indent=4, ensure_ascii=False)
    body = re.sub(r'\[\s+("GP[^\]]*?)\s+\]', lambda m: '['+re.sub(r'\s+', ' ', m[1])+']', body)
    return body.replace('"@@"', '{\n        "LAYOUT": {\n            "layout": [\n'+',\n'.join('                '+json.dumps(lay(k), ensure_ascii=False) for k in keys)+'\n            ]\n        }\n    }')+'\n'
open(f'{Q}/keyboard.json','w',encoding='utf-8').write(dump(info,'layouts'))
def layer(f):
    rows = {}; [rows.setdefault(k['uy'], []).append(f(k)) for k in keys]; return ',\n'.join('        '+', '.join(r) for r in rows.values())
open(f'{Q}/keymaps/default/keymap.c','w',encoding='utf-8').write(f'''// make_firmware.py가 만든 파일입니다.
#include QMK_KEYBOARD_H

const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {{
    // 기본 배열. Menu 키는 짧게 누르면 Menu, 누르고 있으면 Fn
    [0] = LAYOUT(
{layer(lambda k: KC[k['n']])}
    ),
    // Fn 층
    [1] = LAYOUT(
{layer(lambda k: FN.get(k['n'], '_______'))}
    ),
}};
''')
open(f'{Q}/keymaps/default/rules.mk','w').write('VIA_ENABLE = yes\n')
open(f'{Q}/readme.md','w').write('# HOM108\n\n108-key hotswap keyboard with a Raspberry Pi Pico.\n\n* Build: `make hom108:default`\n* Bootloader: hold Esc while plugging in USB, or hold BOOTSEL on the Pico\n')
# VIA 정의 (KLE 형식)
rows=[]; cy=0; cx=0; last=None
for k in keys:
    o={}
    if k['uy']!=last:
        rows.append([]); cx=0
        dy=round(k['uy']-cy,2)
        if dy: o['y']=dy
        cy=k['uy']+1; last=k['uy']
    dx=round(k['ux']-cx,2)
    if dx: o['x']=dx
    if k['w']!=1: o['w']=k['w']
    if k['h']!=1: o['h']=k['h']
    if o: rows[-1].append(o)
    rows[-1].append(f"{k['r']},{k['c']}"); cx=k['ux']+k['w']
json.dump(dict(name='HOM108',vendorId='0xFEED',productId='0x0108',matrix=dict(rows=6,cols=20),layouts=dict(keymap=rows)),open(f'{HERE}/hom108-via.json','w'),indent=1)
print('키', len(keys), '열', D['cg'], '행', D['rg'])
