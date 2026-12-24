// Builds a keyboard mesh from a layout and a colourway. Local frame: x right, z towards the typist, y up, metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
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
const cache = {};
export function layout(id) {
  if (cache[id]) return cache[id];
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
  } else {
    const [rows, ys] = LAYOUTS[id];
    rows.forEach((r, i) => { let x = 0; r.split(' ').forEach(t => { if (t[0] === '_') x += +t.slice(1); else x += add(t, x, ys[i]); }); });
  }
  let W = 0, D = 0, x0 = 9, y0 = 9; keys.forEach(k => { const e = Math.max(k.w, 1) / 2 + Math.abs(Math.sin(k.r)) * .4; W = Math.max(W, k.x + e); x0 = Math.min(x0, k.x - e); D = Math.max(D, k.y + k.h / 2 + Math.abs(Math.sin(k.r)) * k.w / 2); y0 = Math.min(y0, k.y - k.h / 2 - Math.abs(Math.sin(k.r)) * k.w / 2); });
  keys.forEach(k => { k.x -= x0; k.y -= y0; }); if (split) split = split.map(p => p.map(v => v - x0));
  return cache[id] = { id, keys, W: W - x0, D: D - y0, split };
}
const isMod = k => !/^(Key|Digit|Numpad\d|NumpadDecimal|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Backquote|Space|F[1-49]$|F1[0-2])/.test(k.code) || /^F[5-8]$/.test(k.code);

// All caps in one geometry: every cap is a 20-point ring stack, UVs are the plan view so one canvas colours everything
const capGeo = {}, RING = 20;
function capsGeometry(id, low) {
  const key = id + low; if (capGeo[key]) return capGeo[key];
  const lay = layout(id), P = [], UV = [], I = [], h = low ? .0045 : .0088, per = RING * 3 + 1;
  lay.keys.forEach((k, n) => {
    const base = n * per, sculpt = low ? 0 : [.0012, .0006, 0, 0, .0004, .0004][Math.min(5, Math.round(k.row))], c = Math.cos(k.r), s = Math.sin(k.r);
    const ring = (inset, y, uvIn, back = 0) => { const hw = (k.w * U) / 2 - .00055 - inset, hd = (k.h * U) / 2 - .00055 - inset, r = .0016;
      for (let i = 0; i < RING; i++) { const q = Math.floor(i / 5), a = (q + (i % 5) / 4) * Math.PI / 2, sx = [1, -1, -1, 1][q], sy = [1, 1, -1, -1][q], lx = sx * (hw - r) + Math.cos(a) * r, lz = sy * (hd - r) + Math.sin(a) * r - back; P.push(k.x * U + lx * c - lz * s, y, k.y * U + lx * s + lz * c);
        const m = uvIn ? Math.min(1, (hw - .0032) / hw) : 1, ux = lx * m, uz = (lz + back) * m; UV.push((k.x * U + ux * c - uz * s) / (lay.W * U), 1 - (k.y * U + ux * s + uz * c) / (lay.D * U)); } };
    const ins = low ? .0012 : .0026;
    ring(0, 0, 0); ring(ins - .0004, h + sculpt - .0006, 0, .0005); ring(ins + .0002, h + sculpt, 0, .0005);
    P.push(k.x * U, h + sculpt - .0005, k.y * U); UV.push(k.x / lay.W, 1 - k.y / lay.D);
    for (let l = 0; l < 2; l++) for (let i = 0; i < RING; i++) { const a = base + l * RING + i, b = base + l * RING + (i + 1) % RING; I.push(a, a + RING, b, b, a + RING, b + RING); }
    for (let i = 0; i < RING; i++) I.push(base + 2 * RING + i, base + 3 * RING, base + 2 * RING + (i + 1) % RING);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  g.userData = { per, tri: RING * 5 }; return capGeo[key] = g;
}
function capsTexture(m, lay, px) {
  const c = document.createElement('canvas'); c.width = Math.round(lay.W * px); c.height = Math.round(lay.D * px); const g = c.getContext('2d');
  g.fillStyle = m.a; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'middle';
  for (const k of lay.keys) {
    const mod = isMod(k) || (m.layoutMods && k.code === 'Space'), [bg, fg] = m.x?.[k.code] || (mod ? [m.m, m.ml] : [m.a, m.al]);
    g.save(); g.translate(k.x * px, k.y * px); g.rotate(k.r); g.fillStyle = bg; g.fillRect(-k.w * px / 2, -k.h * px / 2, k.w * px, k.h * px);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(-k.w * px / 2 + px * .15, -k.h * px / 2 + px * .1, (k.w - .3) * px, (k.h - .28) * px);
    if (k.label) { const one = [...k.label].length === 1; g.fillStyle = fg; g.font = `${one ? 600 : 500} ${px * (one ? .33 : .2)}px "IBM Plex Sans KR", "Helvetica Neue", Arial, sans-serif`; g.fillText(k.label, -k.w * px / 2 + px * .23, -k.h * px / 2 + px * (one ? .34 : .3), (k.w - .42) * px); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const std = o => new THREE.MeshStandardMaterial(o);
const texCache = new Map();
export function keyboard(m, { px = 44, live = false } = {}) {
  const lay = layout(m.layout), g = new THREE.Group(), low = m.form === 'low', retro = m.form === 'retro', metal = m.form === 'metal';
  const W = lay.W * U, D = lay.D * U, bs = retro ? .017 : low ? .004 : .0085, bt = retro ? .034 : m.id === 'das' ? .026 : low ? .004 : .0085, bf = retro ? .02 : bs, th = low ? .010 : retro ? .024 : metal ? .021 : .02;
  const cm = std({ color: m.c, roughness: metal ? .36 : .62, metalness: metal ? .35 : 0 }), pm = std({ color: new THREE.Color(m.c).multiplyScalar(.45), roughness: .7, emissive: m.glow || 0, emissiveIntensity: m.glow ? .14 : 0 });
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const y0 = th - (low ? .001 : .007);
  for (const [a, b] of lay.split || [[0, lay.W]]) {        // case = floor slab plus four rails, so the caps sit in a well
    const w = (b - a) * U, x = (a + b) / 2 * U - W / 2, fw = w + 2 * bs, fd = D + bt + bf, r = retro ? .008 : .004, cz = (bf - bt) / 2;
    if (low) add(new RoundedBoxGeometry(fw, th, fd, 3, .004), cm, x, th / 2, cz);
    else {
      add(new RoundedBoxGeometry(fw, y0, fd, 3, Math.min(r, y0 / 2.1)), cm, x, y0 / 2, cz); const rail = (rw, rd, rx, rz) => add(new RoundedBoxGeometry(rw, th - .002, rd, 3, Math.min(r, rw / 2.1, rd / 2.1)), cm, rx, th / 2 + .001, rz);
      rail(fw, bt, x, -D / 2 - bt / 2); rail(fw, bf, x, D / 2 + bf / 2); rail(bs, fd, x - w / 2 - bs / 2, cz); rail(bs, fd, x + w / 2 + bs / 2, cz);
    }
    add(new THREE.BoxGeometry(w, .0012, D), pm, x, y0 + .0004, 0);
  }
  if (m.knob) { const kx = m.id === 'das' ? W / 2 - .02 : W / 2 - U / 2, kz = m.id === 'das' ? -D / 2 - bt / 2 : -D / 2 + U / 2; add(new THREE.CylinderGeometry(.0078, .0082, .013, 28), std({ color: m.knob === 1 ? m.x?.Escape?.[0] || '#ccc' : m.knob, metalness: .6, roughness: .3 }), kx, m.id === 'das' ? th + .006 : y0 + .009, kz); }
  if (retro) for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.004, .0006, .002), std({ color: '#7fd06a', emissive: '#4aa53a', emissiveIntensity: .7 }), W / 2 - .05 + i * .016, th + .0004, -D / 2 - bt * .5);
  const tk = m.id + px; if (!texCache.has(tk)) texCache.set(tk, capsTexture(m, lay, px));
  let cg = capsGeometry(m.layout, low); if (live) { const u = cg.userData; cg = cg.clone(); cg.userData = u; cg.attributes.position.usage = THREE.DynamicDrawUsage; }
  const cap = add(cg, std({ map: texCache.get(tk), roughness: .55 }), -W / 2, y0 + .0036, -D / 2); cap.name = 'caps';
  g.userData = { size: [W + 2 * bs, th + .013, D + bt + bf], lay, cap, model: m };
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
  let cg = capsGeometry('full', false); if (live) { const u = cg.userData; cg = cg.clone(); cg.userData = u; cg.attributes.position.usage = THREE.DynamicDrawUsage; }
  const key = 'madekey' + px; if (!texCache.has(key)) texCache.set(key, capsTexture(m, lay, px));
  const cap = add(layer(), cg, std({ map: texCache.get(key), roughness: .5 }), -W / 2, .0212, -D / 2); cap.name = 'caps';
  root.userData = { size: [W + 2 * b, .033, D + 2 * b], lay, cap, model: m, explode: e => layers.forEach((g, i) => { g.position.y = (i - 3) * e * .034; }) };
  return root;
}
