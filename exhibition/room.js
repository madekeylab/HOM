// The room, rebuilt from photos and refitted as a keyboard and painting gallery. Units are metres (estimated by eye, not surveyed).
// Hall: x -5..5, z -7 (back wall) .. 9 (entrance). Exhibition room: z -13 .. -7.15. Windows are on the -x side.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

export const H = 3.2;
export const colliders = [];           // [x0, x1, z0, z1]

const tl = new THREE.TextureLoader();
function tex(name, repeat) {
  const t = tl.load(`tex/${name}`);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function mottled(base, amp, blobs) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < blobs; i++) {
      const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 90, a = rnd() * amp, c = rnd() > .5 ? '255,250,235' : '60,45,25';
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,30,20'},${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  });
}
const ceilingTile = canvasTex(512, 512, (g, w) => {
  g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 1500; i++) { g.save(); g.translate(rnd() * w, rnd() * w); g.rotate(rnd() * 3); g.fillStyle = `rgba(110,105,95,${.12 + rnd() * .25})`; g.fillRect(0, 0, 1 + rnd() * 6, 1.4); g.restore(); }
  g.strokeStyle = 'rgba(110,105,95,.4)'; for (const p of [0, 256]) { g.strokeRect(p, -4, 256, 520); g.strokeRect(-4, p, 520, 256); }
});
const blindTex = (a, b) => canvasTex(8, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 8, 64); g.fillStyle = b; g.fillRect(0, 48, 8, 16); });

const std = (o) => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
const M = {
  wall: std({ color: 0xf1efea, roughness: .95 }), white: std({ color: 0xf3f4f4, roughness: .5 }), shelfIn: std({ color: 0xe4e4e2 }),
  warm: std({ color: 0xffeeda, emissive: 0xffc58a, emissiveIntensity: .3 }),
  dark: std({ color: 0x4b4f52, roughness: .9 }), black: std({ color: 0x17181a, roughness: .45 }), steel: std({ color: 0xaeb1b2, metalness: .85, roughness: .35 }),
  wood: std({ map: tex('wood.jpg', true), color: 0xf4e6cf, roughness: .55 }), leg: std({ color: 0xd9b27c, roughness: .6 }), chair: std({ color: 0xc3beb8, roughness: .6 }),
  sofa: std({ color: 0xb4b0ad, roughness: .95 }), floor: std({ map: mottled('#a8977a', .10, 160), roughness: .38, metalness: .02 }), floor2: std({ map: mottled('#87908a', .06, 90), roughness: .34 }),
  ceil: std({ map: ceilingTile, roughness: 1 }), ceilPlain: std({ color: 0xf0ede6, roughness: 1 }), tube: new THREE.MeshBasicMaterial({ color: 0xffffff }), down: new THREE.MeshBasicMaterial({ color: 0xffe9bf }),
  frame: std({ color: 0xd9cbb8, roughness: .6 }), mat: std({ color: 0xf7f6f2 }),
  blindW: std({ map: blindTex('#efeff0', '#c9cacc') }), blindB: std({ map: blindTex('#34383d', '#16181b') }),
  glass: new THREE.MeshStandardMaterial({ color: 0xdfeef2, transparent: true, opacity: .10, roughness: .05, metalness: .2, depthWrite: false }),
  green: std({ color: 0x2c5a35, roughness: .85 }), pot: std({ color: 0xf2efe9 }),
  pave: std({ color: 0xa9a49b, roughness: 1 }), led: new THREE.MeshBasicMaterial({ color: 0xfff0d6 }),
};

const bucket = new Map();
function put(geo, mat, x = 0, y = 0, z = 0, ry = 0, uv = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (ry) g.rotateY(ry); g.translate(x, y, z);
  if (ctx) g.applyMatrix4(ctx);
  if (uv) {                                    // planar UVs in metres
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay > ax && ay > az) u.setXY(i, p.getX(i) / uv, p.getZ(i) / uv); else if (ax > az) u.setXY(i, p.getZ(i) / uv, p.getY(i) / uv); else u.setXY(i, p.getX(i) / uv, p.getY(i) / uv);
    }
  }
  if (!bucket.has(mat)) bucket.set(mat, []);
  bucket.get(mat).push(g);
}
let ctx = null;
function at(x, z, ry, fn) { const old = ctx; ctx = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); if (old) ctx.premultiply(old); fn(); ctx = old; }
const box = (m, x, y, z, w, h, d, ry = 0, uv = 0) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry, uv);
const soft = (m, x, y, z, w, h, d, r = .05, ry = 0) => put(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, ry);
const cyl = (m, x, y, z, r0, r1, h, s = 20) => put(new THREE.CylinderGeometry(r1, r0, h, s), m, x, y, z);
const ball = (m, x, y, z, r, sy = 1) => { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); put(g, m, x, y, z); };
function block(w, d, pad = .02) {               // footprint in the current frame, turned into a collider
  const v = new THREE.Vector3(); let a = [9e9, -9e9, 9e9, -9e9];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { v.set(sx * w / 2, 0, sz * d / 2); if (ctx) v.applyMatrix4(ctx); a = [Math.min(a[0], v.x), Math.max(a[1], v.x), Math.min(a[2], v.z), Math.max(a[3], v.z)]; }
  colliders.push([a[0] - pad, a[1] + pad, a[2] - pad, a[3] + pad]);
}

const blobTex = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 20, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export function blobShadow(w, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), blobMat); m.renderOrder = 1; m.raycast = () => {}; return m; }
let scene;
function shade(w, d) { const m = blobShadow(w, d); if (ctx) m.applyMatrix4(ctx); m.position.y = .006; scene.add(m); }

// ---- furniture (each faces +z in its own frame, back against z = 0)
function chair(x, z, ry) { at(x, z, ry, () => {
  soft(M.chair, 0, .45, 0, .43, .07, .43, .03); put(new RoundedBoxGeometry(.42, .5, .045, 3, .02).rotateX(-.12), M.chair, 0, .72, -.21);
  for (const a of [-.18, .18]) for (const b of [-.18, .18]) cyl(M.chair, a, .21, b, .011, .014, .42, 8);
}); }
function table(x, z, w, d, seats, ry = 0) { at(x, z, ry, () => {
  put(new RoundedBoxGeometry(w, .035, d, 2, .012), M.wood, 0, .735, 0, 0, .9);
  box(M.leg, 0, .69, 0, w - .16, .06, d - .16);
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(M.leg, a * (w / 2 - .05), .36, b * (d / 2 - .05), .065, .72, .065);
  if (w > 1.6) { box(M.black, 0, .754, 0, .004, .002, d - .02); for (const b of [-1, 1]) for (const a of [-.05, .05]) box(M.leg, a, .36, b * (d / 2 - .05), .06, .72, .065); }
  for (let i = 0; i < seats; i++) { const sx = (i - (seats - 1) / 2) * (w / seats); chair(sx, d / 2 + .16, Math.PI); chair(sx, -d / 2 - .16, 0); }
  block(w, d + .5); shade(w + .9, d + 1.3);
}); }
function sofa(x, z, ry, n) { at(x, z, ry, () => {
  const w = n * .72 + .4; soft(M.sofa, 0, .24, .05, w, .3, .85, .06);
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .72; soft(M.sofa, a, .43, .1, .7, .16, .72, .06); put(new RoundedBoxGeometry(.7, .5, .2, 4, .08).rotateX(-.16), M.sofa, a, .7, -.3); put(new RoundedBoxGeometry(.66, .2, .17, 4, .07).rotateX(-.16), M.sofa, a, .97, -.35); }
  for (const a of [-1, 1]) soft(M.sofa, a * (w / 2 - .1), .4, .04, .2, .42, .86, .08);
  block(w, .95); shade(w + .6, 1.5);
}); }
// wall along x (dir 0) or z (dir 1); openings are [from, to, bottom, top]
function wall(dir, pos, a, b, holes = [], t = .15, mat = M.wall) {
  const seg = (p, q, y0, y1) => { if (q - p < .005 || y1 - y0 < .005) return; const c = (p + q) / 2, l = q - p, y = (y0 + y1) / 2, h = y1 - y0; dir ? box(mat, pos, y, c, t, h, l) : box(mat, c, y, pos, l, h, t); };
  let p = a;
  for (const [u, v, y0, y1] of holes.sort((m, n) => m[0] - n[0])) { seg(p, u, 0, H); seg(u, v, 0, y0); seg(u, v, y1, H); p = v; }
  seg(p, b, 0, H);
  const solid = holes.filter(h => h[4]); let s = a;
  for (const [u, v] of solid) { push(s, u); s = v; } push(s, b);
  function push(m, n) { colliders.push(dir ? [pos - t / 2, pos + t / 2, m, n] : [m, n, pos - t / 2, pos + t / 2]); }
}
function windowUnit(dir, pos, a, b, y0, y1, n, transom = true) {
  const bar = (c, y, l, h) => dir ? box(M.steel, pos, y, c, .1, h, l) : box(M.steel, c, y, pos, l, h, .1);
  const mid = (a + b) / 2; bar(mid, y0 + .03, b - a, .06); bar(mid, y1 - .03, b - a, .06); if (transom) bar(mid, y0 + (y1 - y0) * .8, b - a, .07);
  for (let i = 0; i <= n; i++) bar(a + (b - a) * i / n, (y0 + y1) / 2, .06, y1 - y0);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), M.glass); g.position.set(dir ? pos : mid, (y0 + y1) / 2, dir ? mid : pos); if (dir) g.rotation.y = Math.PI / 2; g.raycast = () => {}; scene.add(g);
}
function blind(x, a, b, y0, y1, m) { const g = new THREE.BoxGeometry(.03, y1 - y0, b - a); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * (y1 - y0) / .05); put(g, m, x, (y0 + y1) / 2, (a + b) / 2); }

// ---- the curated fittings
export const HERO = { x: .5, z: 5.3 };
export const BAYS = [
  { art: 'art_ribg', kb: 'c-green', x: 4.99, z: 7.35, ry: -Math.PI / 2, tint: '#66794f', w: 1.75, aw: .95 },
  { art: 'art_ribr', kb: 'c-red', x: 4.99, z: 5.4, ry: -Math.PI / 2, tint: '#a8513b', w: 1.75, aw: .78 },
  { art: 'art_rothko', kb: 'c-rothko', x: 4.99, z: 3.3, ry: -Math.PI / 2, tint: '#6d2f2d', w: 1.75, aw: .86 },
  { art: 'art_beast', kb: 'c-beast', x: -2.75, z: -6.99, ry: 0, tint: '#46482f', w: 2.0, aw: 1.2 },
  { art: 'art_hat', kb: 'c-hat', x: 2.7, z: -6.99, ry: 0, tint: '#7a6a4b', w: 2.0, aw: .86 },
  { art: 'art_cat', kb: 'c-cat', x: 4.99, z: -10.1, ry: -Math.PI / 2, tint: '#26333f', w: 2.6, aw: 1.45 },
  { art: 'art_warhol', kb: 'c-warhol', x: -4.05, z: -12.99, ry: 0, tint: '#2a4433', w: 1.25, aw: .95 },
  { art: 'art_garden', kb: 'c-garden', x: 2.75, z: -7.15, ry: Math.PI, tint: '#5b2f55', w: 2.1, aw: 1.2 },
  { art: 'art_leaf', kb: 'c-leaf', x: -2.4, z: -7.15, ry: Math.PI, tint: '#2f5f74', w: 2.1, aw: 1.15 },
];
export const CONSOLE = { h: .86, d: .44 };
export const PLINTHS = [[-2.7, .1, .95], [-2.7, -1.75, .8], [-2.7, -3.6, .95]];     // left empty for the owner's own products
// kb lists run along each shelf, top shelf first
export const GALLERY_WALL = [
  { t: '빈티지', art: 'art_rothko', kb: ['model-m', 'model-f', 'ext2', 'space-cadet', 'xt', 'm0110'] }, { t: '사무용 명기', art: 'art_hat', kb: ['g80-3000', 'das', 'omnikey', 'at101w', 'ssk', 'minim'] },
  { t: '무접점', art: 'art_beast', kb: ['hhkb', 'hhkb-black', 'realforce', 'fc980c', 'rf87', 'gk888b'] }, { t: '풀배열과 96%', art: 'art_leaf', kb: ['leopold', 'daybreak', 'q6', 'k10', 'k4', 'f99'] },
  { t: '텐키리스와 색', art: 'art_garden', kb: ['sakura', 'ducky-yellow', 'panda', 'ck87', 'fc750r', 'majestouch'] }, { t: '75%', art: 'art_ribg', kb: ['q1', 'gmmk-pro', 'k2', 'race3', 'azoth', 'sense75'] },
  { t: '인체공학', art: 'art_warhol', kb: ['alice', 'q8', 'ergodox', 'adv360', 'moonlander', 'voyager'] },
];
export const HALL_WALL = [
  { t: '게이밍', art: 'art_cat', kb: ['k70', 'blackwidow'] }, { t: '빠른 입력', art: 'art_sun', kb: ['60he', 'air75'] },
  { t: '60%', art: 'art_ribr', kb: ['pok3r', 'anne-pro'] }, { t: '작은 배열', art: 'art_leaf', kb: ['leopold-660', 'planck'] },
];
export const RACK = { x: -1.1, z: -3.3, w: 1.0, d: .33, y: [1.5, 1.09, .68, .27] };
export const RACK_WEST = [
  { t: '커스텀 60%와 65%', kb: ['tofu60', 'bakeneko', 'tofu65', 'm65a', 'kbd67', 'envoy', 'zoom65', 'qk65'] }, { t: '커스텀 75%', kb: ['sat75', 'cyberboard', 'kbd75', 'sonnet', 'rainy75', 'hi75', 'm1', 'mod007'] },
  { t: '커스텀 텐키리스', kb: ['kmac', 'corsa', 'jane', 'keycult', 'f18x', 'mode80', 'matrix8xv', 'nk87'] },
];
export const RACK_EAST = [
  { t: '게이밍', kb: ['80he', 'apexpro', 'bw75', 'huntsman', 'gprox', 'alloycore', 'k552', 'k65mini'] }, { t: '무선과 얇은 키보드', kb: ['halo75', 'halo65', 'gem80', 'th80', 'flow', 'k3', 'mxmini', 'g915'] },
  { t: '작은 배열과 분리형', kb: ['core', 'preonic', 'one2mini', 'one2sf', 'rk61', 'minila', 'corne', 'uhk'] },
];
export const STEPS = { x: -4.98, z: -4.2, w: 4.0, d: .3, h: [.96, .7, .44] };      // stepped display for the MADEKEY originals
export const TILT = .95;                       // how steeply the wall shelves hold a keyboard
export const tierY = (i, tiers) => tiers === 3 ? [1.19, .73, .27][i] : [1.08, .46][i];
const FONT = '"IBM Plex Sans KR", "Helvetica Neue", Arial, sans-serif';
function sign(t, sub, x, y, z, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -1, map: canvasTex(1024, Math.round(1024 * h / w), (g, W, Hh) => { g.textAlign = 'center'; g.fillStyle = '#1f3a52'; g.font = `700 ${Hh * .56}px ${FONT}`; g.fillText(t, W / 2, sub ? Hh * .55 : Hh * .72, W); g.font = `500 ${Hh * .19}px ${FONT}`; g.fillText(sub, W / 2, Hh * .86); }) }));
  m.position.set(x, y, z); m.applyMatrix4(ctx); scene.add(m);
}
function bay(b) {
  const lit = canvasTex(256, 384, (g, w, h) => { g.fillStyle = b.tint; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(w / 2, h * .34, 10, w / 2, h * .34, h * .62); q.addColorStop(0, 'rgba(255,232,196,.5)'); q.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  const p = new THREE.Mesh(new THREE.BoxGeometry(b.w, H - .02, .03), std({ map: lit, roughness: .95 })); p.position.set(0, H / 2, .015); p.receiveShadow = true; p.applyMatrix4(ctx); scene.add(p);
  const w = Math.min(b.w - .15, 1.3), { h, d } = CONSOLE;
  box(M.wood, 0, h - .02, d / 2 + .03, w, .04, d, 0, .9); for (const x of [-1, 1]) box(M.wood, x * (w / 2 - .02), h / 2 - .02, d / 2 + .03, .04, h - .04, d, 0, .9); box(M.white, 0, h / 2, .06, w - .08, h - .08, .02);
  at(0, d / 2 + .03, 0, () => { block(w, d); shade(w + .4, d + .5); });
  for (const x of [-.25, .25]) { cyl(M.black, x, H - .16, .75, .035, .035, .14, 14); ball(M.down, x, H - .235, .75, .028); } box(M.black, 0, H - .04, .75, .9, .03, .035);
}
function showcase(list, w, tiers) {
  const n = list.length, W = n * w + .03, d = .34, low = tiers === 3 ? 1.6 : 1.55;
  box(M.warm, 0, low / 2, .01, W, low, .02); box(M.white, 0, 2.24, d / 2, W, .025, d); box(M.white, 0, .04, d / 2, W, .08, d - .02); box(M.white, 0, low + .01, d / 2, W, .04, d); box(M.black, 0, 1.92, .1, W - .04, .6, .16);
  for (let b = 0; b <= n; b++) box(M.white, -W / 2 + .015 + b * w, 1.12, d / 2, .03, 2.24, d);
  list.forEach((o, b) => {
    const x = -W / 2 + .015 + w * (b + .5), t = canvasTex(768, 480, (g, cw, ch) => { g.fillStyle = '#20262c'; g.fillRect(0, 0, cw, ch); });
    const img = new Image(); img.onload = () => { const c = t.image, g = c.getContext('2d'), k = Math.max(c.width / img.width, c.height / img.height); g.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) * .4, img.width * k, img.height * k); const q = g.createLinearGradient(0, c.height * .45, 0, c.height); q.addColorStop(0, 'rgba(12,16,20,0)'); q.addColorStop(1, 'rgba(12,16,20,.88)'); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = `600 68px ${FONT}`; g.fillText(o.t, 36, c.height - 42); t.needsUpdate = true; }; img.src = `tex/${o.art}.jpg`;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w - .04, .58), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, 1.92, d - .02); m.applyMatrix4(ctx); scene.add(m);
    for (let i = 0; i < tiers; i++) {
      const y = tierY(i, tiers), lean = new THREE.BoxGeometry(w - .03, .012, .27).rotateX(TILT); put(lean, M.wood, x, y - .008, .17);
      box(M.wood, x, y - .115, .275, w - .03, .02, .08, 0, .9); box(M.led, x, y + .235, .05, w - .06, .01, .02); if (i) box(M.white, x, y + .25, .06, w - .03, .02, .1);
    }
  });
  at(0, d / 2, 0, () => { block(W, d); shade(W + .5, d + .5); });
}
// one face of the free-standing black steel rack
function rack(list) {
  list.forEach((o, b) => { const x = (b - (list.length - 1) / 2) * RACK.w; for (const y of RACK.y) { put(new THREE.BoxGeometry(RACK.w - .04, .012, .2).rotateX(TILT), M.wood, x, y - .008, .15); box(M.wood, x, y - .115, .26, RACK.w - .04, .02, .08, 0, .9); box(M.led, x, y + .27, .03, RACK.w - .08, .008, .016); } sign(o.t, '', x, 1.87, .305, .8, .15); });
}
export { FONT };

export function buildRoom(s) {
  scene = s;
  const PI = Math.PI, L = PI / 2, R = -PI / 2;       // L faces +x, R faces -x
  // floors, ceilings
  box(M.floor, 0, -.05, 1, 10.3, .1, 16.15, 0, 3.4); box(M.floor2, 0, -.05, -10.1, 10.3, .1, 6.05, 0, 3.1);
  box(M.ceilPlain, 0, H + .05, 5.6, 10.3, .1, 7); box(M.ceil, 0, H + .05, -2.5, 10.3, .1, 9.2, 0, 1.2); box(M.ceil, 0, H + .05, -10.1, 10.3, .1, 6.05, 0, 1.2);
  // walls
  wall(1, -5.07, -13.1, 9.1, [[2.75, 8.75, .06, 2.7], [-1.0, 1.9, .5, 2.7], [-6.4, -2.1, .75, 2.75], [-12.4, -8.1, .06, 2.7]]);
  wall(1, 5.07, -13.1, 9.1, [[-6.3, -3.7, 1.0, 2.6]]);
  wall(0, 9.07, -5, 5, [[-3.4, 1.6, .02, 2.75]]);
  wall(0, -7.07, -5, 5, [[-.45, .55, 0, 2.1, 1]]);
  wall(0, -13.07, -5, 5, []);
  windowUnit(1, -5.05, 2.75, 8.75, .06, 2.7, 3); windowUnit(1, -5.05, -1, 1.9, .5, 2.7, 2); windowUnit(1, -5.05, -6.4, -2.1, .75, 2.75, 3, false); windowUnit(1, -5.05, -12.4, -8.1, .06, 2.7, 2); windowUnit(1, 5.05, -6.3, -3.7, 1, 2.6, 2, false);
  windowUnit(0, 9.05, -3.4, 1.6, .02, 2.75, 4);
  blind(-4.96, -6.4, -2.1, 2.15, 2.8, M.blindB); blind(-4.96, -1, 1.9, 2.4, 2.75, M.blindB); blind(-4.96, -12.4, -8.1, 2.35, 2.78, M.blindB); blind(4.96, -6.4, -3.6, 1.35, 2.7, M.blindW);
  // piers
  const pier = (m, x, z, w, d) => { box(m, x, H / 2, z, w, H, d); colliders.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); };
  pier(M.wall, -4.78, 2.33, .45, .6); pier(M.dark, -4.7, -1.5, .6, .8); pier(M.wall, -4.8, -6.8, .4, .45); pier(M.wall, -4.8, -7.4, .4, .5); pier(M.wall, -4.8, -12.8, .4, .5); pier(M.wall, 4.15, -12.85, .35, .4); pier(M.wall, 4.1, -7.3, .4, .32);
  box(M.dark, -4.94, 2.95, .4, .1, .5, 3.1); 
  // outside
  const sky = new THREE.MeshBasicMaterial({ map: tex('outside.jpg', true), color: 0xdfe6ea }); sky.map.repeat.set(5, 1);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(34, 5.4), sky); out.position.set(-9.2, 2.05, -2); out.rotation.y = L; scene.add(out);
  const m2 = sky.clone(); m2.map = tex('outside.jpg', true); m2.map.repeat.set(3, 1); const o2 = new THREE.Mesh(new THREE.PlaneGeometry(20, 5.4), m2); o2.position.set(0, 2.05, 13.5); o2.rotation.y = PI; scene.add(o2);
  const o3 = o2.clone(); o3.scale.x = .5; o3.position.set(8, 2.05, -5); o3.rotation.y = R; scene.add(o3);
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(30, 40).rotateX(-L), M.pave); pave.position.y = -.12; scene.add(pave);
  [out, o2, o3, pave].forEach(o => { o.raycast = () => {}; o.userData.noShadow = true; });

  // ---- lounge
  sofa(-2.75, 6.5, R, 3); sofa(-3.45, 3.6, 0, 2);
  at(-4.25, 6.5, 0, () => { box(M.wood, 0, .4, 0, .55, .04, 1.15, 0, .9); box(M.dark, 0, .2, 0, .5, .36, 1.05); block(.55, 1.15); shade(1, 1.6); });
  at(-4.55, 3.1, 0, () => { cyl(M.pot, 0, .17, 0, .13, .17, .34); cyl(M.leg, 0, .6, 0, .015, .02, .6, 8); for (let i = 0; i < 26; i++) { const g = new THREE.SphereGeometry(.13, 8, 6); g.scale(1, .12, .72); g.rotateZ(.5 - rnd()); const a = rnd() * 6.28, r = .08 + rnd() * .24; g.rotateY(a); put(g, M.green, Math.cos(a) * r, .62 + rnd() * .85, -Math.sin(a) * r); } block(.4, .4); });
  at(HERO.x, HERO.z, 0, () => { cyl(M.white, 0, .2, 0, .82, .82, .4, 64); cyl(M.wood, 0, .415, 0, .84, .84, .03, 64); cyl(M.steel, 0, .62, -.12, .03, .03, .42, 20); block(1.55, 1.55); shade(2.4, 2.4); });
  at(-3.05, 2.4, 0, () => {
    box(M.white, 0, .55, 0, 3.7, 1.1, .5); box(M.wood, 0, 1.12, 0, 3.74, .04, .54, 0, .9); block(3.7, .5); shade(4.2, 1.1);
    sign('MADEKEY', '메이드키 키보드 갤러리', 0, .62, .252, 1.9, .5);
  });
  // painting bays: a tinted, lit panel, the painting above, its keyboard on the console below
  for (const b of BAYS) at(b.x, b.z, b.ry, () => bay(b));
  at(4.99, .1, R, () => showcase(HALL_WALL, .92, 2));
  table(1.15, -3.0, 2.4, 1.0, 2, L);
  for (const p of PLINTHS) at(p[0], p[1], 0, () => { box(M.white, 0, p[2] / 2, 0, .62, p[2], .42); block(.62, .42); shade(1, .8); });
  at(4.72, -5.0, R, () => { box(M.wood, 0, .44, 0, 2.2, .05, .42, 0, .9); for (const x of [-.95, .95]) box(M.leg, x, .21, 0, .06, .42, .36); block(2.2, .42); shade(2.6, .8); });
  at(STEPS.x, STEPS.z, L, () => {
    STEPS.h.forEach((h, i) => { const z = STEPS.d * (i + .5); box(M.white, 0, h / 2 - .02, z, STEPS.w - .02, h - .04, STEPS.d - .01); box(M.wood, 0, h - .02, z, STEPS.w, .04, STEPS.d, 0, .9); });
    box(M.white, 0, 1.3, .03, 2.1, .36, .03); box(M.white, 0, 1.05, .03, .06, .3, .03); sign('메이드키 오리지널', '방문 후기에서 고른 색으로 새로 그린 디자인', 0, 1.3, .047, 2.0, .34);
    at(0, STEPS.d * 1.5, 0, () => { block(STEPS.w, STEPS.d * 3); shade(STEPS.w + .4, STEPS.d * 3 + .5); });
  });
  for (const [list, ry] of [[RACK_WEST, R], [RACK_EAST, L]]) at(RACK.x, RACK.z, ry, () => rack(list));
  at(RACK.x, RACK.z, L, () => { const w = RACK.w * 3; for (let i = 0; i <= 3; i++) for (const z of [-1, 1]) { box(M.black, -w / 2 + i * RACK.w, 1.0, z * .3, .035, 2.0, .035); } for (let i = 0; i <= 3; i++) for (const y of [.06, 1.98]) box(M.black, -w / 2 + i * RACK.w, y, 0, .035, .035, .6); for (const z of [-1, 1]) box(M.black, 0, 1.98, z * .3, w, .035, .035); box(M.white, 0, 1.0, 0, w - .04, 1.94, .012); block(w + .04, .68); shade(w + .6, 1.2); });

  // ---- exhibition room behind the door
  at(.1, -12.99, 0, () => showcase(GALLERY_WALL, .95, 3));
  table(.1, -10.0, 2.6, 1.1, 2, 0);
  // open door leaf and its frame
  for (const x of [-.47, .57]) box(M.white, x, 1.05, -7.07, .05, 2.12, .19); box(M.white, .05, 2.12, -7.07, 1.09, .05, .19);
  at(.62, -7.17, 1.45, () => { box(M.white, .48, 1.03, 0, .95, 2.05, .04); ball(M.steel, .88, 1.0, .05, .03); }); colliders.push([.55, .8, -8.12, -7.15]);

  // ---- ceiling lights
  const down = new THREE.CylinderGeometry(.075, .075, .012, 20);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) put(down, M.down, -4 + i * 1.6, H - .004, 2.9 + j * 1.35);
  const tube = (x, z, l, dir) => at(x, z, dir ? L : 0, () => { box(M.steel, 0, H - .012, 0, l, .024, .3); for (const d of [-.075, .075]) box(M.tube, 0, H - .035, d, l - .08, .025, .03); });
  for (const x of [-3.4, -1.1, 1.2, 3.5]) for (const z of [-5.7, -4.35, -3.0, -1.65, -.3, 1.05]) tube(x, z, 1.25, 1);
  for (const z of [-11.7, -10.1, -8.5]) for (const x of [-3, -1.6, 1.4, 2.8]) tube(x, z, 1.3, 0);
  box(M.black, -4.2, H - .02, -4.2, .03, .03, 4.2); for (let i = 0; i < 6; i++) { cyl(M.black, -4.2, H - .14, -6 + i * .72, .035, .03, .13, 12); ball(M.down, -4.2, H - .21, -6 + i * .72, .03); }
  box(M.white, 1.6, H - .012, 5.6, .9, .024, .9); box(M.dark, 1.6, H - .026, 5.6, .5, .006, .5);

  // merge everything by material
  for (const [m, list] of bucket) {
    const mesh = new THREE.Mesh(mergeGeometries(list), m); const lit = !(m instanceof THREE.MeshBasicMaterial);
    mesh.castShadow = lit && m !== M.floor && m !== M.floor2 && m !== M.glass; mesh.receiveShadow = lit; if (m === M.glass) mesh.raycast = () => {}; scene.add(mesh);
  }
  bucket.clear();

  // ---- light
  scene.add(new THREE.HemisphereLight(0xf4f7ff, 0xb9a88c, .75));
  const sun = new THREE.DirectionalLight(0xffe2b5, 4.2); sun.position.set(-11, 7.2, 3.2); sun.target.position.set(0, 0, -1.8); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 8, bottom: -9, near: 1, far: 30 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  for (const [x, z, c, i] of [[-1.6, 6.2, 0xffe4bd, 6], [0, -3, 0xfff3e2, 7], [0, -9.4, 0xfff3e2, 8]]) { const p = new THREE.PointLight(c, i, 11, 1.6); p.position.set(x, 2.15, z); scene.add(p); }
  return { sun, materials: M };
}
export const spots = {
  lounge: { name: '라운지', p: [1.0, 8.5], yaw: .1 }, library: { name: '메인 홀', p: [.25, 1.6], yaw: .22 }, gallery: { name: '전시실', p: [.05, -7.9], yaw: 0 },
};
