// Builds a keyboard mesh from a layout and a colourway. Local frame: x right, z towards the typist, y up, metres.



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
