// Builds a keyboard mesh from a layout and a colourway. Local frame: x right, z towards the typist, y up, metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
export const U = .01905;

// "code:label:width" tokens; _n is a gap of n units
const L = s => [...s].map(c => `${/\d/.test(c) ? 'Digit' : 'Key'}${c}:${c}`).join(' ');
const F = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `F${a + i}:F${a + i}`).join(' ');
const NUM = `${L('1234567890')} Minus:- Equal:=`;
const R1 = `Backquote:\` ${NUM} Backspace:Back:2`, R2 = `Tab:Tab:1.5 ${L('QWERTYUIOP')} BracketLeft:[ BracketRight:] Backslash:\\:1.5`,
  R3 = `CapsLock:Caps:1.75 ${L('ASDFGHJKL')} Semicolon:; Quote:' Enter:Enter:2.25`, R4 = `ShiftLeft:Shift:2.25 ${L('ZXCVBNM')} Comma:, Period:. Slash:/ ShiftRight:Shift:2.75`,
  R5 = 'ControlLeft:Ctrl:1.25 MetaLeft:Win:1.25 AltLeft:Alt:1.25 Space::6.25 AltRight:Alt:1.25 MetaRight:Win:1.25 Fn:Fn:1.25 ControlRight:Ctrl:1.25';
const T = [`Escape:Esc _1 ${F(1, 4)} _.5 ${F(5, 8)} _.5 ${F(9, 12)} _.25 PrintScreen:Prt ScrollLock:Scr Pause:Pau`, `${R1} _.25 Insert:Ins Home:Home PageUp:PgUp`, `${R2} _.25 Delete:Del End:End PageDown:PgDn`, R3, `${R4} _1.25 ArrowUp:↑`, `${R5} _.25 ArrowLeft:← ArrowDown:↓ ArrowRight:→`];
const LAYOUTS = {
  tkl: [T, [0, 1.25, 2.25, 3.25, 4.25, 5.25]],
  full: [[T[0], `${T[1]} _.25 NumLock:Num NumpadDivide:/ NumpadMultiply:* NumpadSubtract:-`, `${T[2]} _.25 Numpad7:7 Numpad8:8 Numpad9:9 NumpadAdd:+:1:2`, `${T[3]} _3.5 Numpad4:4 Numpad5:5 Numpad6:6`, `${T[4]} _1.25 Numpad1:1 Numpad2:2 Numpad3:3 NumpadEnter:Ent:1:2`, `${T[5]} _.25 Numpad0:0:2 NumpadDecimal:.`], [0, 1.25, 2.25, 3.25, 4.25, 5.25]],
  k75: [[`Escape:Esc _.15 ${F(1, 4)} _.15 ${F(5, 8)} _.15 ${F(9, 12)} _.05 Delete:Del`, `${R1} _.15 Home:Home`, `${R2} _.15 PageUp:PgUp`, `${R3} _.15 PageDown:PgDn`, `ShiftLeft:Shift:2.25 ${L('ZXCVBNM')} Comma:, Period:. Slash:/ ShiftRight:Shift:1.75 _.07 ArrowUp:↑ _.08 End:End`, 'ControlLeft:Ctrl:1.25 MetaLeft:Win:1.25 AltLeft:Alt:1.25 Space::6.25 AltRight:Alt Fn:Fn ControlRight:Ctrl _.07 ArrowLeft:← ArrowDown:↓ ArrowRight:→'], [0, 1.2, 2.2, 3.2, 4.2, 5.2]],
  k60: [[`Escape:Esc ${NUM} Backspace:Back:2`, R2, R3, R4, R5], [0, 1, 2, 3, 4]],
  l65: [[`Escape:Esc ${NUM} Backspace:Back:2 _.5 Insert:Ins`, `${R2} _.5 Delete:Del`, R3, `ShiftLeft:Shift:2.25 ${L('ZXCVBNM')} Comma:, Period:. Slash:/ ShiftRight:Shift:2.25 ArrowUp:↑`, 'ControlLeft:Ctrl:1.25 MetaLeft:Win:1.25 AltLeft:Alt:1.25 Space::6.25 AltRight:Alt:1.25 ControlRight:Ctrl:1.25 Fn:Fn ArrowLeft:← ArrowDown:↓ ArrowRight:→'], [0, 1, 2, 3, 4]],
  hhkb: [[`Escape:Esc ${NUM} Backslash:\\ Backquote:\``, `Tab:Tab:1.5 ${L('QWERTYUIOP')} BracketLeft:[ BracketRight:] Backspace:Del:1.5`, `ControlLeft:Control:1.75 ${L('ASDFGHJKL')} Semicolon:; Quote:' Enter:Return:2.25`, `ShiftLeft:Shift:2.25 ${L('ZXCVBNM')} Comma:, Period:. Slash:/ ShiftRight:Shift:1.75 Fn:Fn`, '_1.5 AltLeft:Alt MetaLeft:◇:1.5 Space::6 MetaRight:◇:1.5 AltRight:Alt'], [0, 1, 2, 3, 4]],
  ortho: [[`Tab:Tab ${L('QWERTYUIOP')} Backspace:Back`, `Escape:Esc ${L('ASDFGHJKL')} Semicolon:; Quote:'`, `ShiftLeft:Shift ${L('ZXCVBNM')} Comma:, Period:. Slash:/ Enter:Ent`, 'Fn:Fn ControlLeft:Ctrl AltLeft:Alt MetaLeft:Win CapsLock:▽ Space::2 PageUp:△ ArrowLeft:← ArrowDown:↓ ArrowUp:↑ ArrowRight:→'], [0, 1, 2, 3]],
};
const TOP = `Escape:Esc _1 ${F(1, 4)} _.5 ${F(5, 8)} _.5 ${F(9, 12)}`, PAD = ['NumLock:Num NumpadDivide:/ NumpadMultiply:* NumpadSubtract:-', 'Numpad7:7 Numpad8:8 Numpad9:9 NumpadAdd:+:1:2', 'Numpad4:4 Numpad5:5 Numpad6:6', 'Numpad1:1 Numpad2:2 Numpad3:3 NumpadEnter:Ent:1:2'];
const SHORT = `ShiftLeft:Shift:2.25 ${L('ZXCVBNM')} Comma:, Period:. Slash:/ ShiftRight:Shift:1.75`, LOW = 'ControlLeft:Ctrl:1.25 MetaLeft:Win:1.25 AltLeft:Alt:1.25 Space::6.25 AltRight:Alt Fn:Fn ControlRight:Ctrl';
Object.assign(LAYOUTS, {
  k65: [[`Escape:Esc ${NUM} Backspace:Back:2 Delete:Del`, `${R2} PageUp:PgUp`, `${R3} PageDown:PgDn`, `${SHORT} ArrowUp:↑ End:End`, `${LOW} ArrowLeft:← ArrowDown:↓ ArrowRight:→`], [0, 1, 2, 3, 4]],
  k96: [[`Escape:Esc ${F(1, 12)} PrintScreen:Prt Delete:Del Home:Home End:End PageUp:PgUp PageDown:PgDn`, `${R1} ${PAD[0]}`, `${R2} ${PAD[1]}`, `${R3} ${PAD[2]}`, `${SHORT} ArrowUp:↑ ${PAD[3]}`, `${LOW} ArrowLeft:← ArrowDown:↓ ArrowRight:→ Numpad0:0 NumpadDecimal:.`], [0, 1.1, 2.1, 3.1, 4.1, 5.1]],
  k1800: [[`${TOP} _.5 Home:Home End:End PageUp:PgUp PageDown:PgDn`, `${R1} _.5 ${PAD[0]}`, `${R2} _.5 ${PAD[1]}`, `${R3} _.5 ${PAD[2]}`, `${SHORT} _.25 ArrowUp:↑ _.25 ${PAD[3]}`, `${LOW} _.25 ArrowLeft:← ArrowDown:↓ ArrowRight:→ _.25 Numpad0:0 NumpadDecimal:.`], [0, 1.25, 2.25, 3.25, 4.25, 5.25]],
  wkl: [[...T.slice(0, 5), 'ControlLeft:Ctrl:1.5 _1 AltLeft:Alt:1.5 Space::7 AltRight:Alt:1.5 _1 ControlRight:Ctrl:1.5 _.25 ArrowLeft:← ArrowDown:↓ ArrowRight:→'], LAYOUTS.tkl[1]],
  f13: [[`Escape:Esc _.5 ${F(1, 4)} _.25 ${F(5, 8)} _.25 ${F(9, 13)} _.25 PrintScreen:Prt ScrollLock:Scr Pause:Pau`, ...T.slice(1)], LAYOUTS.tkl[1]],
  f10: [[`F1:F1 F2:F2 _.5 Escape:Esc ${NUM} Backspace:Back:2 NumLock:Num:2 ScrollLock:Scr:2`, `F3:F3 F4:F4 _.5 ${R2} ${PAD[1].replace(/NumpadAdd.*/, 'NumpadSubtract:-')}`, `F5:F5 F6:F6 _.5 ${R3} ${PAD[2]} NumpadAdd:+:1:3`, `F7:F7 F8:F8 _.5 ${R4} Numpad1:1 Numpad2:2 Numpad3:3`, 'F9:F9 F10:F10 _2 AltLeft:Alt:2 Space::9 CapsLock:Caps:2.5 Numpad0:0:2 NumpadDecimal:.'], [0, 1, 2, 3, 4]],
  l40: [[`Tab:Tab ${L('QWERTYUIOP')} Backspace:Back`, `CapsLock:Caps:1.25 ${L('ASDFGHJKL')} Enter:Enter:1.75`, `ShiftLeft:Shift:1.75 ${L('ZXCVBNM')} Comma:, Period:. ShiftRight:Shift:1.25`, 'ControlLeft:Ctrl MetaLeft:Win AltLeft:Alt:1.25 Space::2.75 Space::2.25 Fn:Fn1:1.25 AltRight:Alt:1.25 ControlRight:Ctrl:1.25'], [0, 1, 2, 3]],
  ortho5: [[`Backquote:\` ${L('1234567890')} Backspace:Back`, ...LAYOUTS.ortho[0]], [0, 1, 2, 3, 4]],
  pad: [['Escape:Esc Delete:Del Tab:Tab Backspace:Back', ...PAD, 'Numpad0:0:2 NumpadDecimal:.'], [0, 1.2, 2.2, 3.2, 4.2, 5.2]],
});
const SPLITS = {
  corne: { gap: 4.6, stagger: [.4, .4, .12, 0, .12, .22], rows: [[`Tab:Tab ${L('QWERT')}`, `${L('YUIOP')} Backspace:Back`], [`ControlLeft:Ctrl ${L('ASDFG')}`, `${L('HJKL')} Semicolon:; Quote:'`], [`ShiftLeft:Shift ${L('ZXCVB')}`, `${L('NM')} Comma:, Period:. Slash:/ Escape:Esc`]], thumbs: ['MetaLeft:Win Fn:Fn Space:', 'Enter:Ent Fn:Fn AltRight:Alt'] },
  lily: { gap: 5.6, stagger: [.4, .4, .12, 0, .12, .22], rows: [[`Escape:Esc ${L('12345')}`, `${L('67890')} Backquote:\``], [`Tab:Tab ${L('QWERT')}`, `${L('YUIOP')} Minus:-`], [`ControlLeft:Ctrl ${L('ASDFG')}`, `${L('HJKL')} Semicolon:; Quote:'`], [`ShiftLeft:Shift ${L('ZXCVB')}`, `${L('NM')} Comma:, Period:. Slash:/ ShiftRight:Shift`]], thumbs: ['AltLeft:Alt MetaLeft:Win Fn:Fn Space:', 'Enter:Ent Fn:Fn Backspace:Back AltRight:Alt'] },
  voyager: { gap: 4.2, stagger: [.4, .4, .12, 0, .12, .22], rows: [[`Equal:= ${L('12345')}`, `${L('67890')} Minus:-`], [`Tab:Tab ${L('QWERT')}`, `${L('YUIOP')} Backslash:\\`], [`Escape:Esc ${L('ASDFG')}`, `${L('HJKL')} Semicolon:; Quote:'`], [`ShiftLeft:Shift ${L('ZXCVB')}`, `${L('NM')} Comma:, Period:. Slash:/ ShiftRight:Shift`]], thumbs: ['Enter:Ent Backspace:Back', 'Tab:Tab Space:'] },
};
const cache = {};
// knob: 1 gives up the key in the top right corner for a dial, 'left' the one in the top left
export function layout(id, knob = 0) {
  const ck = id + (knob || ''); if (cache[ck]) return cache[ck];
  const keys = [], add = (tok, x, y, rot) => { const m = tok.match(/^([A-Za-z0-9]+):(.*?)(?::([\d.]+))?(?::([\d.]+))?$/), w = +(m[3] || 1), h = +(m[4] || 1); keys.push({ code: m[1], label: m[2], x: x + w / 2, y: y + h / 2, w, h, row: y, r: rot || 0 }); return w; };
  let split = null;
  if (id === 'alice') {
    const side = (rows, ox, oy, rot, px) => { const c = Math.cos(rot), s = Math.sin(rot), n = keys.length; rows.forEach((r, i) => { let x = r[0]; r[1].split(' ').forEach(t => { x += add(t, x, i, 0); }); }); keys.slice(n).forEach(k => { const dx = k.x - px, dy = k.y; k.x = ox + dx * c - dy * s; k.y = oy + dx * s + dy * c; k.r = rot; }); };
    [[0, 'Escape:Esc Backquote:` ' + L('1')], [0, 'PageUp:PgUp Tab:Tab:1.5'], [0, 'PageDown:PgDn CapsLock:Caps:1.75'], [1, 'ShiftLeft:Shift:2.25'], [1, 'ControlLeft:Ctrl:1.5']].forEach(([x, s], i) => { let p = x; s.split(' ').forEach(t => { p += add(t, p, i); }); });
    side([[.1, L('23456')], [-.4, L('QWERT')], [-.15, L('ASDFG')], [.35, L('ZXCVB')], [.4, 'AltLeft:Alt:1.5 Space::2.25 Fn:Fn:1.25']], 3.15, .05, .17, .1);
    side([[-6, `${L('7890')} Minus:- Equal:=`], [-6.5, `${L('YUIOP')} BracketLeft:[`], [-6.25, `${L('HJKL')} Semicolon:; Quote:'`], [-6.75, `${L('BNM')} Comma:, Period:. Slash:/`], [-6.2, 'Space::2.75 AltRight:Alt:1.5']], 15.6, .05, -.17, 0);
    [[15.95, 'Backspace:Back:2'], [15.55, 'BracketRight:] Backslash:\\:1.5'], [15.8, 'Enter:Enter:2.25'], [15.3, 'ShiftRight:Shift:1.75 ArrowUp:↑'], [16.05, 'ArrowLeft:← ArrowDown:↓ ArrowRight:→']].forEach(([x, s], i) => { let p = x; s.split(' ').forEach(t => { p += add(t, p, i); }); });
  } else if (id === 'split') {
    const st = [0, 0, .38 * -1, -.5, -.38, -.26].map(v => v + .5), rows = [['Equal:=', '12345'], ['Tab:Tab', 'QWERT'], ['Escape:Esc', 'ASDFG'], ['ShiftLeft:Shift', 'ZXCVB']], right = [['67890', 'Minus:-'], ['YUIOP', 'Backslash:\\'], ['HJKL', "Semicolon:; Quote:'"], ['NM', 'Comma:, Period:. Slash:/ ShiftRight:Shift']];
    rows.forEach(([m, s], i) => [m, ...L(s).split(' ')].forEach((t, j) => add(t, j, i + st[j])));
    'ControlLeft:Ctrl MetaLeft:Win AltLeft:Alt ArrowLeft:← ArrowRight:→'.split(' ').forEach((t, j) => add(t, j, 4 + st[j]));
    right.forEach(([s, m], i) => [...L(s).split(' '), ...m.split(' ')].forEach((t, j) => add(t, 12 + j, i + st[5 - j])));
    'ArrowUp:↑ ArrowDown:↓ BracketLeft:[ BracketRight:] ControlRight:Ctrl'.split(' ').forEach((t, j) => add(t, 13 + j, 4 + st[4 - j]));
    const thumb = (toks, ox, dir) => toks.split(' ').forEach((t, j) => { const n = keys.length; add(t, 0, 0); const k = keys[n], a = .42 * dir; const dx = (j % 3 - 1) * 1.02, dy = Math.floor(j / 3) * 1.02; k.x = ox + dx * Math.cos(a) - dy * Math.sin(a); k.y = 5.05 + dx * Math.sin(a) + dy * Math.cos(a); k.r = a; k.row = 4; });
    thumb('Space: Backspace:Back Home:Home Delete:Del End:End Fn:Fn', 6.6, 1); thumb('PageUp:PgUp Enter:Ent Space: Fn:Fn PageDown:PgDn AltRight:Alt', 11.4, -1);
    split = [[-.0, 7.75], [10.25, 18]];
  } else if (id === 'split60') {
    const left = [`Escape:Esc ${L('123456')}`, `Tab:Tab:1.5 ${L('QWERT')}`, `CapsLock:Caps:1.75 ${L('ASDFG')}`, `ShiftLeft:Shift:2.25 ${L('ZXCVB')}`, 'ControlLeft:Ctrl:1.25 MetaLeft:Win:1.25 AltLeft:Alt:1.25 Space::3'], right = [`${L('7890')} Minus:- Equal:= Backspace:Back:2`, `${L('YUIOP')} BracketLeft:[ BracketRight:] Backslash:\\:1.5`, `${L('HJKL')} Semicolon:; Quote:' Enter:Enter:2.25`, `${L('NM')} Comma:, Period:. Slash:/ ShiftRight:Shift:2.75`, 'Space::3 AltRight:Alt:1.25 MetaRight:Win:1.25 Fn:Fn:1.25 ControlRight:Ctrl:1.25'], wide = t => t.split(' ').reduce((a, k) => a + +(k.match(/^\w+:.*?:([\d.]+)$/)?.[1] || 1), 0);
    left.forEach((r, i) => { let x = 0; r.split(' ').forEach(t => { x += add(t, x, i); }); }); right.forEach((r, i) => { let x = 17.4 - wide(r); r.split(' ').forEach(t => { x += add(t, x, i); }); }); split = [[0, 7.25], [8.9, 17.4]];
  } else if (SPLITS[id]) {
    const { rows, stagger, thumbs, gap } = SPLITS[id], n = 6, R = 2 * n + gap;
    rows.forEach(([l, r], i) => { l.split(' ').forEach((t, j) => add(t, j, i + stagger[j])); r.split(' ').forEach((t, j) => add(t, R - n + j, i + stagger[n - 1 - j])); });
    const fan = (toks, x0, dir) => toks.split(' ').forEach((t, j) => { const m = keys.length; add(t, 0, 0); const k = keys[m], c = dir > 0 ? j : thumbs[1].split(' ').length - 1 - j; k.x = x0 + dir * c * 1.04; k.y = rows.length + .62 + c * c * .11; k.r = dir * c * .13; k.row = 4; });
    fan(thumbs[0], 4.0, 1); fan(thumbs[1], R - 4.0, -1); const e = Math.max(n, 4 + thumbs[0].split(' ').length); split = [[0, e], [R - e, R]];
  } else {
    const [rows, ys] = LAYOUTS[id];
    rows.forEach((r, i) => { let x = 0; r.split(' ').forEach(t => { if (t[0] === '_') x += +t.slice(1); else x += add(t, x, ys[i]); }); });
  }
  let W = 0, D = 0, x0 = 9, y0 = 9; keys.forEach(k => { const e = Math.max(k.w, 1) / 2 + Math.abs(Math.sin(k.r)) * .4; W = Math.max(W, k.x + e); x0 = Math.min(x0, k.x - e); D = Math.max(D, k.y + k.h / 2 + Math.abs(Math.sin(k.r)) * k.w / 2); y0 = Math.min(y0, k.y - k.h / 2 - Math.abs(Math.sin(k.r)) * k.w / 2); });
  keys.forEach(k => { k.x -= x0; k.y -= y0; }); if (split) split = split.map(p => p.map(v => v - x0));
  W -= x0; let kn = null;
  if (knob) { const y = Math.min(...keys.map(k => k.y)), at = knob === 'left' ? 0 : W - 1, i = keys.findIndex(k => Math.abs(k.y - y) < .1 && Math.abs(k.x - .5 - at) < .4); if (i >= 0) { kn = [keys[i].x, keys[i].y]; keys.splice(i, 1); } else kn = [at + .5, y]; }
  return cache[ck] = { id: ck, keys, W, D: D - y0, split, knob: kn };
}
const isMod = k => !/^(Key|Digit|Numpad\d|NumpadDecimal|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Backquote|Space|F[1-49]$|F1[0-2])/.test(k.code) || /^F[5-8]$/.test(k.code);

// All caps in one geometry. Each cap is a stack of rounded rings with a tilted, dished top; UVs are the plan view so one canvas colours everything.
const PROFILE = {        // height, wall taper, corner, dish depth, sculpted rows
  cherry: { h: .0086, ins: .0027, r: .0017, dish: .0007, rows: [[.0016, .13], [.0010, .10], [.0002, .03], [0, -.05], [.0003, -.12], [.0003, -.12]] },
  tall: { h: .0104, ins: .0029, r: .002, dish: .001, rows: [[.0024, .17], [.0014, .12], [.0003, .04], [0, -.03], [.0006, -.12], [.0006, -.12]] },
  soft: { h: .0088, ins: .0023, r: .0036, dish: .0009, round: 1, rows: [[.0005, .06], [.0004, .05], [0, .01], [0, -.03], [.0002, -.06], [.0002, -.06]] },
  low: { h: .0045, ins: .0011, r: .0020, dish: .0003, rows: [[0, 0]] },
};
const profileOf = m => m.prof || (m.form === 'low' ? 'low' : m.form === 'retro' ? 'tall' : 'cherry');
const capGeo = {};
function capsGeometry(lay, prof, hi) {
  const key = lay.id + prof + (hi ? 1 : 0); if (capGeo[key]) return capGeo[key];
  const q = PROFILE[prof], arc = hi ? 6 : 3, RING = arc * 4, P = [], UV = [], I = [];
  // [height share, inset share, scale of the top face, on top]
  const levels = hi ? [[0, 0, 1], [.35, .42, 1], [.72, .74, 1], [.90, .87, 1], [.975, .955, 1], [1, 1.09, 1, 1], [1, 1.09, .64, 1], [1, 1.09, .3, 1]] : [[0, 0, 1], [.92, .88, 1], [1, 1.09, 1, 1]], per = RING * levels.length + 1;
  lay.keys.forEach((k, n) => {
    const base = n * per, [lift, lean] = q.rows[Math.min(q.rows.length - 1, Math.max(0, Math.round(k.row)))], c = Math.cos(k.r), s = Math.sin(k.r), H = q.h + lift, bar = k.code === 'Space' && k.w > 2, long = k.h > 1.5, tw = k.w * U / 2 - .00055 - q.ins * 1.09, td = k.h * U / 2 - .00055 - q.ins * 1.09;
    const topY = (x, z) => H - (bar || long ? 0 : z * lean) + (bar ? q.dish * .7 * (1 - (z / td) ** 2) : -q.dish * (1 - Math.min(1, (x / tw) ** 2) * (q.round ? .5 : 1) - (q.round ? Math.min(1, (z / td) ** 2) * .5 : 0)));
    const push = (lx, lz, y, uv) => { P.push(k.x * U + lx * c - lz * s, y, k.y * U + lx * s + lz * c); const ux = lx * uv, uz = lz * uv; UV.push((k.x * U + ux * c - uz * s) / (lay.W * U), 1 - (k.y * U + ux * s + uz * c) / (lay.D * U)); };
    levels.forEach(([hy, hi2, sc, top]) => {
      const hw = k.w * U / 2 - .00055 - q.ins * hi2, hd = k.h * U / 2 - .00055 - q.ins * hi2, r = q.r * (.55 + .45 * Math.min(1, hy)), back = -.0005 * Math.min(1, hy);
      for (let i = 0; i < RING; i++) { const e = Math.floor(i / arc), a = (e + (i % arc) / (arc - 1)) * Math.PI / 2, sx = [1, -1, -1, 1][e], sy = [1, 1, -1, -1][e], lx = (sx * (hw - r) + Math.cos(a) * r) * sc, lz = (sy * (hd - r) + Math.sin(a) * r) * sc; push(lx, lz + back, top ? topY(lx, lz) : hy * topY(lx, lz), top ? 1 : .98); }
    });
    push(0, -.0005, topY(0, 0), 1);
    for (let l = 0; l < levels.length - 1; l++) for (let i = 0; i < RING; i++) { const a = base + l * RING + i, b = base + l * RING + (i + 1) % RING; I.push(a, a + RING, b, b, a + RING, b + RING); }
    const t = base + (levels.length - 1) * RING; for (let i = 0; i < RING; i++) I.push(t + i, base + per - 1, t + (i + 1) % RING);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  g.userData = { per, tri: RING * (levels.length * 2 - 1) }; return capGeo[key] = g;
}
const tint = new THREE.Color(), tint2 = new THREE.Color(), mix = (a, b, t) => '#' + tint.set(a).lerp(tint2.set(b), Math.min(1, Math.max(0, t))).getHexString();
const dark = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) < 120; };
function capColour(m, k, lay, i) {
  if (m.x?.[k.code]) return m.x[k.code];
  if (m.rowx?.[Math.round(k.row)] && !/^(Escape|Backspace|Tab|Caps|Shift|Enter)/.test(k.code)) return m.rowx[Math.round(k.row)];
  if (m.candy && (!m.some || (i * 7919 + 13) % 100 < m.some)) { const c = m.candy[(i * 31 + Math.round(k.row) * 7 + (i * i) % 5) % m.candy.length]; return [c, dark(c) ? '#ffffff' : '#3a3a40']; }
  if (m.fadeY) return [mix(m.fadeY[0], m.fadeY[1], k.y / lay.D), m.al];
  if (m.fadeX) { const c = mix(m.fadeX[0], m.fadeX[1], k.x / lay.W); return [c, dark(c) ? '#ffffff' : m.al]; }
  return isMod(k) ? [m.m, m.ml] : [m.a, m.al];
}
const SHIFT = { Digit1: '!', Digit2: '@', Digit3: '#', Digit4: '$', Digit5: '%', Digit6: '^', Digit7: '&', Digit8: '*', Digit9: '(', Digit0: ')', Minus: '_', Equal: '+', BracketLeft: '{', BracketRight: '}', Backslash: '|', Semicolon: ':', Quote: '"', Comma: '<', Period: '>', Slash: '?', Backquote: '~' };
const JAMO = Object.fromEntries([...'QWERTYUIOPASDFGHJKLZXCVBNM'].map((c, i) => ['Key' + c, [...'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'][i]]));
function capsTexture(m, lay, px) {
  const c = document.createElement('canvas'); c.width = Math.round(lay.W * px); c.height = Math.round(lay.D * px); const g = c.getContext('2d'), fine = px > 40, font = '"IBM Plex Sans KR", "Helvetica Neue", Arial, sans-serif';
  g.fillStyle = m.a; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'middle';
  lay.keys.forEach((k, i) => {
    const [bg, fg] = capColour(m, k, lay, i), w = k.w * px, h = k.h * px, x0 = -w / 2 + px * .23, y0 = -h / 2;
    g.save(); g.translate(k.x * px, k.y * px); g.rotate(k.r); g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h);
    if (fine) { const q = g.createLinearGradient(0, y0, 0, -y0); q.addColorStop(0, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = q; g.fillRect(-w / 2, y0, w, h); }
    if (k.label && !m.blank) {
      const one = [...k.label].length === 1, up = fine && SHIFT[k.code]; g.fillStyle = fg;
      if (up) { g.font = `600 ${px * .22}px ${font}`; g.fillText(up, x0, y0 + px * .28); g.fillText(k.label, x0, y0 + px * .58); }
      else { g.font = `${one ? 600 : 500} ${px * (one ? .33 : .2)}px ${font}`; g.fillText(k.label, x0, y0 + px * (one ? .34 : .3), (k.w - .42) * px); }
      if (m.ko && JAMO[k.code]) { g.font = `500 ${px * .24}px ${font}`; g.fillText(JAMO[k.code], x0 + px * .32, y0 + px * .62); }
    }
    if (fine && /^(KeyF|KeyJ|Numpad5)$/.test(k.code)) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-px * .1, px * .245, px * .2, px * .035); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-px * .1, px * .225, px * .2, px * .02); }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const std = o => new THREE.MeshStandardMaterial(o);
// a rounded slab, or a frame when given a well, lying flat with bevelled edges; y runs from 0 to h
function slab2(w, d, h, r, bevel, well) {
  const rr = (p, w, d, r) => { const x = w / 2, y = d / 2; p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -Math.PI / 2, 0); p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, Math.PI / 2); p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return p; };
  const s = rr(new THREE.Shape(), w - 2 * bevel, d - 2 * bevel, Math.max(.0005, r - bevel));
  if (well) { const [ww, wd, dz] = well, p = rr(new THREE.Path(), ww + 2 * bevel, wd + 2 * bevel, .0012); p.curves.forEach(c => { for (const k of ['v1', 'v2']) if (c[k]) c[k].y -= dz; if (c.aY != null) c.aY -= dz; }); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0002, h - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 }).rotateX(-Math.PI / 2); g.translate(0, bevel, 0); return g;
}
const caseGeo = {};
function caseParts(lay, form) {
  const key = lay.id + form; if (caseGeo[key]) return caseGeo[key];
  const low = form === 'low', retro = form === 'retro', metal = form === 'metal', W = lay.W * U, D = lay.D * U;
  const bs = retro ? .017 : low ? .005 : metal ? .0095 : .0085, bt = retro ? .034 : low ? .006 : metal ? .0095 : .0085, bf = retro ? .02 : bs, th = low ? .010 : retro ? .024 : metal ? .021 : .02, y0 = th - (low ? .001 : .007), r = retro ? .008 : metal ? .006 : .0045, bv = retro ? .0022 : metal ? .0014 : .0018, cz = (bf - bt) / 2, top = [], base = [], plate = [], seam = th * (metal ? .42 : .5);
  for (const [a, b] of lay.split || [[0, lay.W]]) {
    const w = (b - a) * U + .001, x = (a + b) / 2 * U - W / 2, fw = w + 2 * bs, fd = D + bt + bf;
    base.push(slab2(fw - (metal ? .002 : .0008), fd - (metal ? .002 : .0008), low ? th * .6 : seam, r, bv).translate(x, 0, cz));
    top.push(slab2(fw, fd, th - seam + (low ? .0004 : 0), r, bv * .8, low ? null : [w, D + .001, cz]).translate(x, low ? th * .6 - .001 : seam, cz)); if (low) top[top.length - 1].scale(1, .85, 1).translate(0, th * .08, 0);
    plate.push(new THREE.BoxGeometry(w, .0014, D + .001).translate(x, y0, 0));
  }
  const m = l => l.length > 1 ? mergeGeometries(l) : l[0]; return caseGeo[key] = { top: m(top), base: m(base), plate: m(plate), th, y0, bs, bt, bf, cz, W, D };
}
function caseFade(geo, W, stops) {        // colour the case from left to right
  const g = geo.clone(), p = g.attributes.position, c = new Float32Array(p.count * 3), n = stops.length - 1; for (let i = 0; i < p.count; i++) { const t = Math.min(.9999, Math.max(0, p.getX(i) / W + .5)) * n, k = Math.floor(t); tint.set(stops[k]).lerp(tint2.set(stops[k + 1]), t - k); c.set([tint.r, tint.g, tint.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const STEM = { clicky: '#3f7fd0', tactile: '#8a5a34', linear: '#c8423a', topre: '#55585e' };
const texCache = new Map(), WALL = 26, NEAR = 72;
export const layoutOf = m => layout(m.layout, m.knob);
export function keyboard(m, { live = false, px = live ? 104 : WALL } = {}) {
  const lay = layoutOf(m), g = new THREE.Group(), low = m.form === 'low', retro = m.form === 'retro', metal = m.form === 'metal', prof = profileOf(m), G = caseParts(lay, m.form), { W, D, th, y0, bs, bt, bf, cz } = G;
  const glass = m.clear ? { transparent: true, opacity: .5, depthWrite: false } : {}, cm = std({ color: m.cfade ? 0xffffff : m.c, vertexColors: !!m.cfade, roughness: m.clear ? .12 : metal ? .34 : .6, metalness: metal && !m.clear ? .4 : 0, ...glass }), bm = std({ color: m.c2 || new THREE.Color(m.c).multiplyScalar(metal ? .82 : .9), roughness: metal ? .28 : .6, metalness: metal && !m.clear ? .55 : 0, ...glass }), pm = std({ color: m.plate || new THREE.Color(m.c).multiplyScalar(.45), roughness: .6, metalness: metal ? .3 : 0, emissive: m.glow || 0, emissiveIntensity: m.glow ? .14 : 0 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(m.cfade ? caseFade(G.top, W, m.cfade) : G.top, cm); add(G.base, m.cfade ? cm : bm); if (m.cfade) g.children[1].geometry = caseFade(G.base, W, m.cfade); add(G.plate, pm);
  if (lay.knob) {
    const kx = lay.knob[0] * U - W / 2, kz = lay.knob[1] * U - D / 2, kc = typeof m.dial === 'string' ? m.dial : '#c9ccd0', pts = [[0, 0], [.0086, 0], [.0088, .0012], [.0082, .0018], [.0079, .0115], [.0072, .0125], [0, .0121]].map(p => new THREE.Vector2(...p));
    add(new THREE.LatheGeometry(pts, live ? 56 : 24), std({ color: kc, metalness: .75, roughness: .24 }), kx, y0 + .0007, kz); if (live) add(new THREE.BoxGeometry(.0008, .0003, .005), std({ color: '#26282c' }), kx, y0 + .0131, kz - .004);
  }
  if (retro) for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.004, .0006, .002), std({ color: '#7fd06a', emissive: '#4aa53a', emissiveIntensity: .7 }), W / 2 - .05 + i * .016, th + .0002, -D / 2 - bt * .5);
  if (m.screen) add(new THREE.BoxGeometry(.026, .0006, .007), std({ color: '#0c0e12', emissive: '#3f6f9a', emissiveIntensity: .35, roughness: .2 }), W / 2 - .02, th + .0002, -D / 2 - bt * .5);
  if (live) {                                         // parts that only show close up: switches, screws, port, feet, weight
    const n = lay.keys.length, q = new THREE.Matrix4(), e = new THREE.Euler(), pos = new THREE.Vector3(), rot = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const inst = (geo, mat, y) => { const o = new THREE.InstancedMesh(geo, mat, n); lay.keys.forEach((k, i) => o.setMatrixAt(i, q.compose(pos.set(k.x * U - W / 2, y, k.y * U - D / 2), rot.setFromEuler(e.set(0, -k.r, 0)), one))); o.computeBoundingSphere(); g.add(o); };
    if (m.type !== 'topre') { inst(new RoundedBoxGeometry(.0139, low ? .0016 : .0032, .0139, 1, .0006), std({ color: '#2b2d31', roughness: .45 }), y0 + (low ? .0012 : .002)); inst(new THREE.BoxGeometry(.0042, .0022, .0042), std({ color: m.stem || STEM[m.type], roughness: .4 }), y0 + (low ? .0026 : .0044)); }
    else inst(new THREE.CylinderGeometry(.0056, .0062, .003, 20), std({ color: STEM.topre }), y0 + .002);
    const steel = std({ color: '#b9bcc0', metalness: .9, roughness: .28 }), black = std({ color: '#141518', roughness: .8 }), back = -D / 2 - bt;
    const px0 = m.port ?? -W * .36; add(new RoundedBoxGeometry(.0108, Math.min(.0046, th * .4), .002, 2, .0009), black, px0, th * .42, back + .0002); add(new RoundedBoxGeometry(.0084, Math.min(.0026, th * .24), .0024, 2, .0008), steel, px0, th * .42, back + .0003);
    for (const [a, b] of lay.split || [[0, lay.W]]) for (const u of [a, b]) for (const z of [back + .012, D / 2 + bf - .012]) { const x = u * U - W / 2 + (u === a ? 1 : -1) * .012; add(new THREE.CylinderGeometry(.0048, .0052, .0022, 24), black, x, -.0008, z); if (!lay.split) add(new THREE.CylinderGeometry(.0019, .0019, .0006, 16), steel, x + (u === a ? .014 : -.014), -.0001, z); }
    if (metal && !lay.split) add(new RoundedBoxGeometry(W * .46, .0016, D * .3, 2, .0007), std({ color: m.weight || '#b08d57', metalness: .85, roughness: .25 }), 0, -.0002, cz - D * .12);
  }
  const tk = m.id + px; if (!texCache.has(tk)) texCache.set(tk, capsTexture(m, lay, px));
  let cg = capsGeometry(lay, prof, live); if (live) { const u = cg.userData; cg = cg.clone(); cg.userData = u; cg.attributes.position.usage = THREE.DynamicDrawUsage; }
  const cap = add(cg, std({ map: texCache.get(tk), roughness: m.capMetal ? .24 : m.clear || m.gloss ? .22 : .55, metalness: m.capMetal || 0, ...(m.clearCaps ? { transparent: true, opacity: .8 } : {}) }), -W / 2, y0 + .0036, -D / 2); cap.name = 'caps';
  g.userData = { size: [W + 2 * bs, th + .013, D + bt + bf], lay, cap, model: m, capRest: y0 + .0036 };
  if (!live) g.userData.near = on => {                // swap in the fine caps and sharp legends while a visitor stands close
    if (on === !!g.userData.fine) return; g.userData.fine = on; cap.geometry = capsGeometry(lay, prof, on);
    if (on) cap.material.map = capsTexture(m, lay, NEAR); else { cap.material.map.dispose(); cap.material.map = texCache.get(tk); }
  };
  return g;
}
// key travel for a live keyboard
export function keyDriver(kb) {
  const { cap, lay } = kb.userData, pos = cap.geometry.attributes.position, rest = pos.array.slice(), per = cap.geometry.userData.per, tri = cap.geometry.userData.tri;
  const cur = lay.keys.map(() => 0), goal = lay.keys.map(() => 0), travel = kb.userData.model.form === 'low' ? .0016 : .0032;
  return {
    keyAtFace: f => Math.floor(f / tri), find: code => lay.keys.reduce((a, k, i) => (k.code === code ? [...a, i] : a), []),
    set(i, on) { goal[i] = on ? 1 : 0; },
    tick(dt) { let dirty = false; for (let i = 0; i < cur.length; i++) { if (Math.abs(cur[i] - goal[i]) < .002) continue; cur[i] += (goal[i] - cur[i]) * Math.min(1, dt * (goal[i] ? 55 : 26)); const y = cur[i] * travel; for (let v = i * per; v < (i + 1) * per; v++) pos.array[v * 3 + 1] = rest[v * 3 + 1] - y; dirty = true; } if (dirty) pos.needsUpdate = true; },
  };
}

// The MADEKEY board, drawn as seven separable layers (bottom, foam, PCB, plate, switches, top frame, caps)
const MADEKEY = { id: 'madekey', layout: 'full', type: 'linear', c: '#b4bac3', a: '#f3f0e8', al: '#26335c', m: '#26397a', ml: '#f3f0e8', x: { Escape: ['#f07a2b', '#fff'], Enter: ['#f07a2b', '#fff'], Space: ['#f3f0e8', '#26335c'] } };
function sheet(lay, base, draw) { const px = 40, c = document.createElement('canvas'); c.width = lay.W * px; c.height = lay.D * px; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, c.width, c.height); draw(g, px, c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
let heroTex = null;
export function madekey({ px = 60, live = false } = {}) {
  const m = MADEKEY, lay = layout('full'), root = new THREE.Group(), W = lay.W * U, D = lay.D * U, b = .011, th = .025, layers = [];
  const layer = () => { const g = new THREE.Group(); root.add(g); layers.push(g); return g; }, add = (g, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  heroTex ||= {
    foam: sheet(lay, '#2b2d31', (g, p) => { g.fillStyle = '#6d7178'; for (const k of lay.keys) { g.beginPath(); g.arc(k.x * p, k.y * p, p * .17, 0, 7); g.fill(); } }),
    pcb: sheet(lay, '#1d6b45', (g, p, c) => { g.strokeStyle = '#3c9a68'; g.lineWidth = p * .035; for (const k of lay.keys) { const x = k.x * p, y = k.y * p; g.beginPath(); g.moveTo(x - p * .3, y - p * .2); g.lineTo(x - p * .3, y + p * .5); g.lineTo(x + p * .1, y + p * .9); g.moveTo(x + p * .2, y - p * .3); g.lineTo(x + p * .7, y - p * .3); g.stroke(); g.fillStyle = '#d9b65a'; for (const [a, d, r] of [[-.2, -.13, .07], [.13, -.27, .07], [0, 0, .1]]) { g.beginPath(); g.arc(x + a * p, y + d * p, r * p, 0, 7); g.fill(); } g.fillStyle = '#e9ede6'; g.fillRect(x - p * .09, y + p * .24, p * .18, p * .09); } g.fillStyle = '#17191c'; g.fillRect(c.width * .845, p * .15, p * .8, p * .8); g.fillStyle = '#e9ede6'; g.font = `600 ${p * .3}px sans-serif`; g.fillText('MADEKEY', c.width * .82, p * 1.2); }),
    plate: sheet(lay, '#d1a24a', (g, p) => { g.fillStyle = '#5b431b'; for (const k of lay.keys) g.fillRect((k.x - .37) * p, (k.y - .37) * p, .74 * p, .74 * p); }),
  };
  const metal = std({ color: m.c, metalness: .55, roughness: .34 }), skin = (map, metalness = 0) => std({ map, roughness: .55, metalness });
  const slab = (g, h, y, mat, side) => { add(g, new THREE.BoxGeometry(W - .001, h, D - .001), side, 0, y, 0); const t = add(g, new THREE.PlaneGeometry(W - .001, D - .001).rotateX(-Math.PI / 2), mat, 0, y + h / 2 + .0001, 0); t.castShadow = false; };
  add(layer(), new RoundedBoxGeometry(W + 2 * b, .008, D + 2 * b, 3, .0035), metal, 0, .004, 0);
  slab(layer(), .0024, .0092, skin(heroTex.foam), std({ color: '#2b2d31' })); slab(layer(), .0014, .0115, skin(heroTex.pcb), std({ color: '#17583a' })); slab(layer(), .0014, .015, skin(heroTex.plate, .35), std({ color: '#b98d3c', metalness: .5, roughness: .4 }));
  const sw = layer(), mk = (w, h, d, y, color) => { const o = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d), std({ color, roughness: .5 }), lay.keys.length), q = new THREE.Matrix4(); lay.keys.forEach((k, i) => o.setMatrixAt(i, q.makeTranslation(k.x * U - W / 2, y, k.y * U - D / 2))); o.castShadow = true; o.computeBoundingSphere(); sw.add(o); };
  mk(.0136, .004, .0136, .0135, '#1d1f23'); mk(.0142, .0044, .0142, .0176, '#2a2d33'); mk(.0066, .0026, .0054, .0208, '#f07a2b');
  const top = layer(), rail = (w, d, x, z) => add(top, new RoundedBoxGeometry(w, th - .008, d, 3, .0035), metal, x, .008 + (th - .008) / 2, z);
  rail(W + 2 * b, b, 0, -D / 2 - b / 2); rail(W + 2 * b, b, 0, D / 2 + b / 2); rail(b, D + 2 * b, -W / 2 - b / 2, 0); rail(b, D + 2 * b, W / 2 + b / 2, 0);
  let cg = capsGeometry(lay, 'cherry', true); if (live) { const u = cg.userData; cg = cg.clone(); cg.userData = u; cg.attributes.position.usage = THREE.DynamicDrawUsage; }
  const key = 'madekey' + px; if (!texCache.has(key)) texCache.set(key, capsTexture(m, lay, px));
  const cap = add(layer(), cg, std({ map: texCache.get(key), roughness: .5 }), -W / 2, .0212, -D / 2); cap.name = 'caps';
  root.userData = { size: [W + 2 * b, .033, D + 2 * b], lay, cap, model: m, explode: e => layers.forEach((g, i) => { g.position.y = (i - 3) * e * .034; }) };
  return root;
}
