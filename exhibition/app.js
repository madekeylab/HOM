import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { buildRoom, spots, colliders, blobShadow, FONT, GALLERY_WALL, HALL_WALL, RACK_WEST, RACK_EAST } from './room.js';
import { keyboard, keyDriver, madekey } from './keyboards.js';
import { KEYBOARDS, ORIGINALS, CONCEPTS, MODELS, ARTS, LAYOUT_NAMES, TYPE_NAMES } from './catalog.js';
import { DEFAULTS } from './items.js';
import { store, saveModel, loadModel } from './store.js';
import * as sound from './sound.js';
import PHOTOS from './photos.js';

const $ = id => document.getElementById(id), canvas = $('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d) => (Number.isFinite(v) ? v : d);
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = '이 브라우저에서는 3D 화면을 열 수 없습니다. 하드웨어 가속을 켜거나 다른 브라우저로 열어 주세요.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
const scene = new THREE.Scene(), stage = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .05, 60), scam = new THREE.PerspectiveCamera(32, 1, .01, 30);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.environment = env; scene.environmentIntensity = .32; stage.environment = env; stage.environmentIntensity = .5;
{ const k = new THREE.DirectionalLight(0xfff1dd, 1.7); k.position.set(-1.5, 3, 1.2); stage.add(k); }
let dirty = 3; const redraw = () => { dirty = Math.max(dirty, 2); };

// ---------------------------------------------------------------- items
const live = new Map(), hits = [], loader = new GLTFLoader(), texLoader = new THREE.TextureLoader();
let sun = null, world = null; const heroes = [];
const std = o => new THREE.MeshStandardMaterial(o), frameMat = std({ color: 0xe6d9c6, roughness: .6 }), paperMat = std({ color: 0xf7f6f2, roughness: .9 }), plinthMat = std({ color: 0xf3f4f4, roughness: .5 }), standMat = std({ color: 0xe9e6df, roughness: .6 });
const label = d => { const m = MODELS[d.ref]; return { name: d.name || (d.kind === 'kb' ? m?.name : d.kind === 'art' ? ARTS[d.ref]?.[0] : '') || { hero: 'MADEKEY 풀배열', image: '사진', glb: '3D 제품', plinth: '받침대' }[d.kind] || '전시품', maker: d.maker ?? (d.kind === 'kb' ? m?.maker : d.kind === 'hero' ? '메이드키' : '') ?? '', note: d.note ?? (d.kind === 'kb' ? m?.note : d.kind === 'hero' ? '분해와 조립 설계 도면 영상에 나온 104키 풀배열입니다. 아래 막대로 층층이 분해해 볼 수 있습니다.' : d.kind === 'art' ? '공간 사진 속 그림입니다. 작품명과 작가는 배치 편집에서 입력해 주세요.' : '') ?? '' }; };
function tag(d) {
  const { name, maker } = label(d), c = document.createElement('canvas'); c.width = 512; c.height = 140; const g = c.getContext('2d');
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 512, 140); g.fillStyle = '#1d2a36'; g.font = `600 54px ${FONT}`; g.fillText(name, 22, 66, 468); g.fillStyle = '#6a747c'; g.font = `400 34px ${FONT}`; g.fillText(maker, 22, 114, 468);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(.185, .0506), new THREE.MeshStandardMaterial({ map: t, roughness: .9 })); m.rotation.x = -.75; m.userData.own = true; return m;
}
function framed(w, h, map, mat) {
  const g = new THREE.Group(), F = mat ? .022 : 0, W = w + 2 * mat, Hh = h + 2 * mat, add = (geo, m, z) => { const o = new THREE.Mesh(geo, m); o.position.z = z; o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(W + 2 * F, Hh + 2 * F, .03), mat ? frameMat : paperMat, .015); if (mat) add(new THREE.PlaneGeometry(W, Hh), paperMat, .0312);
  add(new THREE.PlaneGeometry(w, h), std({ map, roughness: .6 }), .0325); g.userData.size = [W + 2 * F, Hh + 2 * F]; return g;
}
const pictures = {}; const picture = url => pictures[url] ||= (() => { const t = texLoader.load(url, redraw, undefined, redraw); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
function glbObject(src, size) { const o = src.clone(true), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), g = new THREE.Group(), k = size ? size / Math.max(s.x, s.y, s.z) : 1; o.position.set(-c.x * k, -b.min.y * k, -c.z * k); if (size) o.scale.multiplyScalar(k); g.add(o); g.userData.size = [s.x * k, s.y * k, s.z * k]; o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; }

// core object for an item, in its own frame; used in the room and on the inspection stage
function core(d, opts) {
  if (d.kind === 'kb' && MODELS[d.ref]) return keyboard(MODELS[d.ref], opts);
  if (d.kind === 'art' && ARTS[d.ref]) return framed(num(d.w, .8), num(d.w, .8) / ARTS[d.ref][1], picture(`tex/${d.ref}.jpg`), num(d.mat, 0));
  if (d.kind === 'image' && d.src) return framed(num(d.w, .8), num(d.w, .8) / num(d.ar, 1), picture(d.src), .05);
  if (d.kind === 'plinth') { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.6, .9, .42), plinthMat); m.position.y = .45; m.castShadow = m.receiveShadow = true; g.add(m); g.userData.size = [.6, .9, .42]; return g; }
  if (d.kind === 'hero') return madekey(opts);
  if (d.kind === 'glb' && glbCache[d.ref]) return glbObject(glbCache[d.ref], .4);
  return null;
}
const glbCache = {};
function drop(id) { const e = live.get(id); if (!e) return; scene.remove(e.root); const i = hits.indexOf(e.hit); if (i >= 0) hits.splice(i, 1); const c = colliders.indexOf(e.col); if (c >= 0) colliders.splice(c, 1); const h = heroes.indexOf(e.obj); if (h >= 0) heroes.splice(h, 1); e.root.traverse(o => { if (o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); live.delete(id); }
function place(e) {
  const d = e.d; e.root.position.set(num(d.x, 0), num(d.y, 0), num(d.z, 0)); e.root.rotation.y = num(d.ry, 0); e.root.scale.setScalar(clamp(num(d.s, 1), .1, 6)); e.tilter.rotation.x = num(d.tilt, 0);
  if (d.kind === 'plinth') { const s = e.root.scale.x, c = Math.abs(Math.cos(d.ry)), n = Math.abs(Math.sin(d.ry)), w = (.6 * c + .42 * n) * s / 2, p = (.6 * n + .42 * c) * s / 2; e.col ||= [0, 0, 0, 0]; e.col[0] = d.x - w; e.col[1] = d.x + w; e.col[2] = d.z - p; e.col[3] = d.z + p; if (!colliders.includes(e.col)) colliders.push(e.col); }
  if (sun) sun.shadow.needsUpdate = true; redraw();
}
const lookKey = d => JSON.stringify([d.kind, d.ref, d.src, d.w, d.ar, d.mat, d.name, d.maker, d.tilt > .8 ? 2 : d.tilt > 0 ? 1 : 0]);
function show(id, d) {
  const old = live.get(id), key = lookKey(d);
  if (old && old.key === key) { old.d = d; place(old); return; }
  drop(id); const obj = core(d); if (!obj) { if (d.kind === 'glb') fetchGlb(id, d); return; }
  const root = new THREE.Group(), tilter = new THREE.Group(); tilter.add(obj); root.add(tilter);
  const [w, h, p] = obj.userData.size, flat = d.kind === 'art' || d.kind === 'image', geo = flat ? new THREE.BoxGeometry(w, h, .06) : new THREE.BoxGeometry(Math.max(w, .06), Math.max(h, .04), Math.max(p, .06)); if (flat) geo.translate(0, 0, .03); else geo.translate(0, h / 2, 0);
  const hit = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false })); hit.userData = { id, own: true }; tilter.add(hit); hits.push(hit);
  if (d.kind === 'kb') { const t = tag(d), steep = d.tilt > .8; const k = num(d.s, 1); t.position.set(0, steep ? -.107 / k : d.tilt > 0 ? -.014 : .012, steep ? (k > 1.3 ? .142 : .128) / k : p / 2 + .05); if (steep) t.scale.setScalar(k > 1.3 ? 1 : 1.05 / k); if (!steep) t.rotation.x = -1; root.add(t); if (d.tilt > 0 && !steep) { const b = new THREE.Mesh(new THREE.BoxGeometry(w * .5, .03, .05), standMat); b.position.set(0, -.012, -.035); root.add(b); } }
  if (d.kind === 'hero') { heroes.push(obj); obj.userData.explode(.22); }
  const e = { id, d, key, root, tilter, obj, hit }; scene.add(root); live.set(id, e); place(e);
}
async function fetchGlb(id, d) { try { const b = await loadModel(d.ref); if (!b) return; glbCache[d.ref] = (await loader.parseAsync(await b.arrayBuffer(), '')).scene; const now = store.get(id); if (now && !now.gone) show(id, now); } catch (e) { console.warn(e); } }
let current = new Map();
function merge(saved) { const m = new Map(DEFAULTS.map(d => [d.id, d])); for (const [id, d] of Object.entries(saved)) { if (!d || typeof d !== 'object') continue; if (d.gone) m.delete(id); else if (typeof d.kind === 'string') m.set(id, { ...d, id }); } return m; }
let building = true;
function sync(saved) { current = merge(saved); if (building) return; for (const id of [...live.keys()]) if (!current.has(id)) { if (sel === id) select(null); drop(id); } for (const [id, d] of current) if (live.get(id)?.d !== d) show(id, d); if (!$('list').hidden) fillList(); redraw(); }

// ---------------------------------------------------------------- moving about
const me = { x: 1, z: 8.5, yaw: 0, pitch: -.06, goal: null, stuck: 0 }, keys = new Set(), R = .27;
const free = (x, z) => Math.abs(x) < 4.72 && z < 8.72 && z > -12.72 && !colliders.some(c => x > c[0] - R && x < c[1] + R && z > c[2] - R && z < c[3] + R);
function walk(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); const t = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
  if (t) { me.yaw += t * dt * 1.7; redraw(); }
  let vx = 0, vz = 0;
  if (f || r) { me.goal = null; const n = Math.hypot(f, r); f /= n; r /= n; vx = -Math.sin(me.yaw) * f + Math.cos(me.yaw) * r; vz = -Math.cos(me.yaw) * f - Math.sin(me.yaw) * r; }
  else if (me.goal) { const dx = me.goal[0] - me.x, dz = me.goal[1] - me.z, n = Math.hypot(dx, dz); if (n < .08) me.goal = null; else { const k = Math.min(1, n / .5); vx = dx / n * k; vz = dz / n * k; } }
  if (vx || vz) { const s = 2.5 * (keys.has('ShiftLeft') ? 1.8 : 1) * dt, ox = me.x, oz = me.z; if (free(me.x + vx * s, me.z)) me.x += vx * s; if (free(me.x, me.z + vz * s)) me.z += vz * s; if (me.goal) { me.stuck = Math.hypot(me.x - ox, me.z - oz) < s * .15 ? me.stuck + dt : 0; if (me.stuck > .35) { me.goal = null; me.stuck = 0; } } redraw(); where(); }
  cam.position.set(me.x, 1.58, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
}
const roomOf = z => (z < -7 ? 'gallery' : z < 2.4 ? 'library' : 'lounge');
let room = ''; function where() { const r = roomOf(me.z); if (r === room) return; room = r; $('where').textContent = spots[r].name; for (const b of $('rooms').children) b.setAttribute('aria-current', b.dataset.r === r); }
function jump(x, z, yaw, pitch = -.06) { me.goal = null; Object.assign(me, { x, z, yaw, pitch }); where(); redraw(); }
for (const [k, s] of Object.entries(spots)) { const b = document.createElement('button'); b.className = 'key'; b.id = 'room-' + k; b.dataset.r = k; b.textContent = s.name; b.onclick = () => jump(s.p[0], s.p[1], s.yaw); $('rooms').append(b); }
function goTo(id) { const e = live.get(id); if (!e) return; const { x, z, ry } = e.d; for (const [dist, a] of [...(MODELS[e.d.ref]?.concept || e.d.kind === 'art' ? [[2.3, 0]] : []), [1.5, 0], [1.2, 0], [1.9, 0], [1.5, .5], [1.5, -.5], [1.4, 1.2], [1.4, -1.2], [1.6, Math.PI], [2.6, 0]]) { const px = x + Math.sin(ry + a) * dist, pz = z + Math.cos(ry + a) * dist; if (free(px, pz)) { const y = e.d.y; jump(px, pz, Math.atan2(px - x, pz - z), clamp(Math.atan2(y - 1.58, dist), -.7, .4)); return; } } }

// ---------------------------------------------------------------- inspection stage
let insp = null; const orb = { yaw: 0, pitch: .7, dist: 1, min: .2, max: 3, ty: 0 };
const stageColor = new THREE.Color(); const paintStage = () => { stage.background = stageColor.set(getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || '#ddd').clone(); };
function sequence() { return [...current.values()].filter(d => live.has(d.id) && d.kind !== 'plinth'); }
function inspect(id) {
  const d = current.get(id); if (!d) return; closeInspect(true); const obj = core(d, { px: 104, live: true }); if (!obj) return;
  paintStage(); const flat = d.kind === 'art' || d.kind === 'image', holder = new THREE.Group(), s = obj.userData.size; holder.add(obj); stage.add(holder);
  insp = { id, d, obj, holder, flat, drv: null, down: new Map() };
  if (!flat) { const sh = blobShadow(s[0] * 1.25, (s[2] || .3) * 1.7); sh.position.y = -.001; holder.add(sh); insp.sh = sh; }
  if (obj.userData.cap) insp.drv = keyDriver(obj);
  const big = Math.max(s[0], s[1], s[2] || 0); Object.assign(orb, { yaw: flat ? 0 : .25, pitch: flat ? 0 : .85, ty: flat ? 0 : s[1] / 2, min: big * .45, max: big * 5, big, span: [s[0], flat ? s[1] : (s[2] || .2) * .9 + s[1] * .5] }); fitStage(); orb.dist = orb.fit;
  const L = label(d), m = d.kind === 'kb' ? MODELS[d.ref] : null; $('i-name').textContent = L.name; $('i-maker').textContent = L.maker; $('i-note').textContent = L.note; $('i-price').textContent = d.price || '';
  const spec = m ? [['배열', `${LAYOUT_NAMES[m.layout]} (${insp.obj.userData.lay.keys.length}키로 그림)`], ['스위치', m.sw || TYPE_NAMES[m.type]], ...(m.year ? [['출시', m.year + '년']] : [])] : d.kind === 'hero' ? [['배열', '풀배열 104키']] : []; $('i-spec').replaceChildren(...spec.flatMap(([a, b]) => { const t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; return [t, v]; }));
  $('i-type').textContent = insp.drv ? '실제 키보드를 치거나 화면의 키를 눌러 보세요. 소리는 합성음이며 실제 제품 소리가 아닙니다.' : '';
  $('explode-box').hidden = d.kind !== 'hero'; $('explode').value = 0; const link = /^https:\/\//.test(d.link || ''); $('i-link').hidden = !link; if (link) $('i-link').href = d.link;
  const ph = m && PHOTOS[m.id]; $('i-photo').hidden = !ph; if (ph) { const im = $('i-photo').querySelector('img'); im.src = ph.src; im.alt = `${m.name} 참고 사진`; const a = document.createElement('a'); a.href = ph.page; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = ph.by; const l = document.createElement('a'); l.textContent = ph.lic; if (ph.licUrl) { l.href = ph.licUrl; l.target = '_blank'; l.rel = 'noopener noreferrer'; } $('i-photo').querySelector('figcaption').replaceChildren('참고 사진: ', a, ', ', l, ', 위키미디어 공용. 크기를 줄였습니다.'); }
  $('info').scrollTop = 0; $('inspect').hidden = false; $('list').hidden = true; document.body.classList.add('inspecting'); $('tip').hidden = true; keys.clear(); canvas.focus({ preventScroll: true }); redraw();
}
function fitStage() { const w = innerWidth, h = innerHeight, side = w > 760, iw = side ? Math.min(350, w * .42) : 0, ih = side ? 0 : h * .42; scam.aspect = w / h; scam.setViewOffset(w, h, iw / 2, ih / 2, w, h); scam.updateProjectionMatrix(); if (!orb.span) return; const t = Math.tan(scam.fov * Math.PI / 360) * 2; orb.fit = Math.max(orb.span[0] * 1.12 / (t * (w - iw) / h), orb.span[1] * 1.25 / (t * (h - ih - (side ? 60 : 0)) / h)) + (insp?.flat ? 0 : orb.big * .15); orb.max = Math.max(orb.max, orb.fit * 1.5); }
function closeInspect(keep) { if (!insp) return; insp.holder.traverse(o => { if (o.isMesh && o.name === 'caps') o.geometry.dispose(); }); stage.remove(insp.holder); insp = null; if (!keep) { $('inspect').hidden = true; document.body.classList.remove('inspecting'); canvas.focus({ preventScroll: true }); } redraw(); }
function step(n) { const s = sequence(), i = s.findIndex(d => d.id === insp?.id); if (s.length) inspect(s[(i + n + s.length) % s.length].id); }
$('back').onclick = () => closeInspect(); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('explode').oninput = e => { insp?.obj.userData.explode?.(+e.target.value); if (insp?.sh) insp.sh.position.y = -e.target.value * 3 * .034 - .001; orb.ty = insp.obj.userData.size[1] / 2; orb.dist = Math.max(orb.dist, orb.fit * (1 + e.target.value * .45)); orb.pitch = Math.min(orb.pitch, .85 - e.target.value * .45); redraw(); };
function strike(code, on, who) { if (!insp?.drv) return false; const ks = typeof code === 'number' ? [code] : insp.drv.find(code); if (!ks.length) return false; if (on === insp.down.has(who)) return true; const type = insp.d.kind === 'hero' ? 'linear' : MODELS[insp.d.ref].type; if (on) { insp.down.set(who, ks); sound.wake(); sound.press(type, /Space|Enter|Shift|Backspace/.test(code)); } else { insp.down.delete(who); sound.release(type); } ks.forEach(k => insp.drv.set(k, on)); redraw(); return true; }

// ---------------------------------------------------------------- input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); const aim = (e, c) => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, c); };
function pick(e) { aim(e, cam); const a = ray.intersectObjects(hits, false)[0], b = ray.intersectObjects(world, false)[0]; return { item: a && (!b || a.distance < b.distance + .04) ? a : null, room: b }; }
function capAt(e) { aim(e, scam); const h = ray.intersectObject(insp.obj.userData.cap, false)[0]; return h ? insp.drv.keyAtFace(h.faceIndex) : null; }
const ptr = new Map(); let gesture = null, pinch = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.focus({ preventScroll: true }); try { canvas.setPointerCapture(e.pointerId); } catch {} ptr.set(e.pointerId, e); $('tip').hidden = true;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gesture?.key != null) strike(gesture.key, false, 'p'); gesture = null; return; }
  gesture = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, t: performance.now() };
  if (insp?.drv) { const k = capAt(e); if (k != null) { gesture.key = k; strike(k, true, 'p'); } }
  else if (!insp && editing) { const p = pick(e); if (p.item) { const id = p.item.object.userData.id; if (sel === id) gesture.move = { id }; } }
});
canvas.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse') hover(e); return; }
  ptr.set(e.pointerId, e);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (insp) orb.dist = clamp(orb.dist * pinch / d, orb.min, orb.max); else { const s = (d - pinch) * .006, x = me.x - Math.sin(me.yaw) * s, z = me.z - Math.cos(me.yaw) * s; if (free(x, z)) { me.x = x; me.z = z; where(); } } pinch = d; redraw(); return; }
  if (!gesture) return; const dx = e.clientX - gesture.lx, dy = e.clientY - gesture.ly; gesture.lx = e.clientX; gesture.ly = e.clientY; if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 7) gesture.moved = true; if (!gesture.moved) return;
  canvas.classList.add('drag');
  if (gesture.move) { dragItem(e, gesture.move.id); return; }
  if (insp) { if (gesture.key != null) { strike(gesture.key, false, 'p'); gesture.key = null; } orb.yaw = insp.flat ? clamp(orb.yaw - dx * .006, -1.2, 1.2) : orb.yaw - dx * .006; orb.pitch = clamp(orb.pitch + dy * .006, insp.flat ? -1 : -.35, insp.flat ? 1 : 1.5); }
  else { const k = e.pointerType === 'mouse' ? .0032 : .0045; me.yaw += dx * k; me.pitch = clamp(me.pitch + dy * k, -1.1, .8); }
  redraw();
});
function lift(e) {
  const had = ptr.delete(e.pointerId), g = gesture; canvas.classList.remove('drag'); if (!had || !g) return; gesture = null;
  if (g.key != null) { strike(g.key, false, 'p'); return; }
  if (g.move && g.moved) { const d = live.get(g.move.id)?.d; if (d) commit(g.move.id, d); return; }
  if (g.moved || insp || e.type === 'pointercancel' || performance.now() - g.t > 600) return;
  const p = pick(e);
  if (p.item) { const id = p.item.object.userData.id; if (editing) select(id); else if (current.get(id)?.kind !== 'plinth') inspect(id); }
  else if (p.room) { if (editing) select(null); if (p.room.face && p.room.point.y < .1) { me.goal = [p.room.point.x, p.room.point.z]; me.stuck = 0; redraw(); } }
}
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
let hovT = 0; function hover(e) { if (insp || building || performance.now() - hovT < 45) return; hovT = performance.now(); const p = pick(e).item, d = p && current.get(p.object.userData.id); canvas.classList.toggle('point', !!d); $('tip').hidden = !d; if (d) { $('tip').textContent = label(d).name; $('tip').style.left = Math.min(e.clientX, innerWidth - 220) + 'px'; $('tip').style.top = e.clientY + 'px'; } }
canvas.addEventListener('pointerleave', () => { $('tip').hidden = true; });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (insp) orb.dist = clamp(orb.dist * Math.exp(e.deltaY * .001), orb.min, orb.max); else { const s = -clamp(e.deltaY, -120, 120) * .004, x = me.x - Math.sin(me.yaw) * s, z = me.z - Math.cos(me.yaw) * s; if (free(x, z)) { me.x = x; me.z = z; where(); } } redraw(); }, { passive: false });
const typing = e => e.target.closest?.('input,textarea,select');
addEventListener('keydown', e => {
  if (!$('intro').hidden || typing(e)) return;
  if (insp) { if (e.ctrlKey || e.metaKey || e.altKey) return; const onUi = e.target !== canvas && e.target !== document.body; if (onUi && /^(Enter|Space|Tab)$/.test(e.code)) return; if (e.code === 'Escape' && !e.repeat) { strike('Escape', true, 'Escape'); closeInspect(); return; } if (e.code === 'Tab') return; if (strike(e.code, true, e.code)) e.preventDefault(); return; }
  if (e.ctrlKey || e.metaKey) { if (editing && e.code === 'KeyZ') { e.preventDefault(); undo(); } return; }
  if (e.code === 'Escape') { $('list').hidden = true; if (editing) select(null); }
  if (editing && sel && e.code === 'Delete') remove(sel);
  if (/^(Key[WASD]|Arrow\w+|Shift\w+)$/.test(e.code) && (e.target === canvas || e.target === document.body)) { keys.add(e.code); e.preventDefault(); redraw(); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (insp?.down.has(e.code)) strike(e.code, false, e.code); });
addEventListener('blur', () => { keys.clear(); if (insp) for (const w of [...insp.down.keys()]) strike(w, false, w); });

// ---------------------------------------------------------------- list
const swatch = d => { const m = MODELS[d.ref]; return m ? `linear-gradient(135deg, ${m.a} 50%, ${m.m} 50%)` : d.kind === 'art' && ARTS[d.ref] ? `center/cover url(tex/${d.ref}.jpg)` : d.kind === 'hero' ? 'linear-gradient(135deg, #f2efe6 50%, #2b3a78 50%)' : '#aaa'; };
const THEMES = [...GALLERY_WALL, ...HALL_WALL, ...RACK_WEST, ...RACK_EAST].flatMap(w => w.kb.map(id => [id, w.t])), themeOf = Object.fromEntries(THEMES);
const sectionOf = d => { const m = MODELS[d.ref]; return d.kind === 'hero' || m?.original ? '메이드키 오리지널' : m?.concept ? '그림 색 배색' : d.kind === 'kb' ? themeOf[d.ref] || '작은 배열과 분리형' : d.kind === 'art' ? '그림' : '내가 놓은 전시품'; };
const SECTIONS = ['내가 놓은 전시품', '메이드키 오리지널', '그림 색 배색', ...new Set(THEMES.map(t => t[1])), '그림'];
for (const t of SECTIONS) $('q-kind').append(new Option(t, t));
function fillList() {
  const q = $('q').value.trim().toLowerCase(), only = $('q-kind').value, box = $('list-in'), seen = new Set(), groups = new Map(SECTIONS.map(t => [t, []])); let n = 0;
  for (const d of sequence().sort((a, b) => a.id.startsWith('t') - b.id.startsWith('t'))) { const L = label(d), k = d.kind + (d.ref || d.id) + L.name, t = sectionOf(d); if (seen.has(k) || (only && t !== only) || (q && !(L.name + ' ' + L.maker + ' ' + (LAYOUT_NAMES[MODELS[d.ref]?.layout] || '')).toLowerCase().includes(q))) continue; seen.add(k); groups.get(t).push([d, L]); n++; }
  box.replaceChildren(); $('q-count').textContent = `${n}점`; for (const [t, L] of groups) if (L.length) { const h = document.createElement('h3'); h.textContent = t; box.append(h); for (const [d, l] of L) { const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), s = document.createElement('span'); b.className = 'it'; b.dataset.id = d.id; i.style.background = swatch(d); n.textContent = l.name; n.style.fontWeight = 500; s.textContent = l.maker || (d.kind === 'art' ? '그림' : ''); b.append(i, n, s); b.onclick = () => { goTo(d.id); if (editing) { select(d.id); $('list').hidden = true; } else inspect(d.id); }; box.append(b); } }
  if (!n) { const p = document.createElement('p'); p.textContent = '맞는 전시품이 없습니다. 다른 이름이나 전체 종류로 찾아 보세요.'; box.append(p); }
}
$('open-list').onclick = () => { const o = $('list').hidden; $('list').hidden = !o; if (o) fillList(); }; $('q').oninput = fillList; $('q-kind').onchange = fillList; document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => { $(b.dataset.close).hidden = true; }; });

// ---------------------------------------------------------------- arranging
let editing = false, sel = null; const past = [], outline = new THREE.BoxHelper(new THREE.Object3D(), 0xf2b41c); outline.visible = false; outline.raycast = () => {}; scene.add(outline);
const MSG = { local: '이 브라우저에만 저장됩니다.', nodb: '로그인하지 않아 저장된 배치를 불러오지 못했습니다.', loading: '저장된 배치를 불러오는 중입니다.', slow: '저장된 배치를 불러오는 데 시간이 걸리고 있습니다.', ok: '바꾼 내용은 바로 저장됩니다.', saving: '저장하는 중입니다.', saved: '저장했습니다.', 'saved-here': '이 브라우저에 저장했습니다.', error: '저장하거나 불러오지 못했습니다. 연결과 편집 권한을 확인해 주세요.' };
const status = s => { $('save').textContent = MSG[s] || s; $('edit').hidden = !store.canEdit; };
const clean = d => { const o = {}; for (const [k, v] of Object.entries(d)) if (v !== undefined && k !== 'id') o[k] = v; return o; };
function commit(id, d) { if (store.get(id) && JSON.stringify(clean(store.get(id))) === JSON.stringify(clean(d))) return; past.push([id, store.get(id) ? clean(store.get(id)) : null]); if (past.length > 60) past.shift(); $('undo').disabled = false; store.put(id, clean(d), status); }
function undo() { const p = past.pop(); $('undo').disabled = !past.length; if (p) { store.put(p[0], p[1], status); if (sel && current.has(sel)) select(sel); } }
const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function select(id) { sel = id; const d = id && current.get(id); $('sel').hidden = !d; $('adders').hidden = !!d; outline.visible = !!d; if (d) { const e = live.get(id), L = label(d); $('s-title').textContent = L.name; $('s-name').value = L.name; $('s-maker').value = L.maker; $('s-note').value = L.note; $('s-price').value = d.price || ''; $('s-link').value = d.link || ''; $('s-scale').value = d.s; $('s-rot').value = Math.round((((d.ry * 180 / Math.PI) + 540) % 360) - 180); $('s-tilt').value = Math.round((d.tilt || 0) * 180 / Math.PI); $('s-y').value = d.y; $('tilt-box').hidden = d.kind === 'art' || d.kind === 'image' || d.kind === 'plinth'; $('s-reset').hidden = !DEFAULTS.some(x => x.id === id); outline.setFromObject(e.hit); $('editor').scrollTop = 0; } redraw(); }
function preview(id, patch) { const e = live.get(id); if (!e) return; const d = { ...e.d, ...patch }; e.d = d; place(e); if (sel === id) outline.setFromObject(e.hit); return d; }
function resting(d, y) { const e = live.get(d.id), dep = e?.obj.userData.size[2] || 0; return y + Math.sin(num(d.tilt, 0)) * dep / 2 * num(d.s, 1); }
function surface(d, avoid) { const flat = d.kind === 'art' || d.kind === 'image', extra = hits.filter(h => h !== avoid && current.get(h.userData.id)?.kind === 'plinth'); for (const h of ray.intersectObjects([...world, ...extra], false)) { const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (flat) { if (Math.abs(n.y) < .3 && n.dot(ray.ray.direction) < 0) return { x: h.point.x + n.x * .004, y: h.point.y, z: h.point.z + n.z * .004, ry: Math.atan2(n.x, n.z) }; } else if (n.y > .6) return { x: h.point.x, y: h.point.y, z: h.point.z }; if (h.distance > 14) break; return null; } return null; }
function dragItem(e, id) { const it = live.get(id); if (!it) return; aim(e, cam); const p = surface(it.d, it.hit); if (!p) return; if (p.ry == null) p.y = it.d.kind === 'plinth' ? 0 : resting(it.d, p.y); for (const k in p) p[k] = Math.round(p[k] * 1000) / 1000; preview(id, p); $('s-y').value = p.y; }
function addItem(d) {      // set it down where the visitor is looking, or just ahead
  const id = newId(); let at = null; const flat = d.kind === 'art' || d.kind === 'image';
  const cx = innerWidth > 760 ? -.25 : 0, low = innerWidth > 760 ? -.95 : -.05, seen = [];
  for (const dx of [0, .18, -.18, .36, -.36]) for (let y = flat ? .35 : .3; y >= low; y -= .08) { ndc.set(cx + dx, y); ray.setFromCamera(ndc, cam); const p = surface(d); if (p) seen.push(p); }
  const near = p => Math.hypot(p.x - me.x, p.z - me.z), up = seen.filter(p => p.y > .35 && p.y < 1.35);      // furniture first, then the floor
  at = flat ? seen.find(p => p.y > 1.2 && p.y < 2.3) || seen[0] : d.kind !== 'plinth' && up.length ? up.sort((a, b) => near(a) - near(b))[Math.floor(up.length / 3)] : seen.find(p => p.y < .1 && near(p) > .9);
  at ||= { x: me.x - Math.sin(me.yaw) * 1.4, y: flat ? 1.7 : 0, z: me.z - Math.cos(me.yaw) * 1.4 }; if (d.kind === 'plinth') at.y = 0; for (const k in at) at[k] = Math.round(at[k] * 1000) / 1000; if (d.tilt) at.y = Math.round((at.y + .03) * 1000) / 1000; const item = { ry: me.yaw, tilt: 0, s: 1, ...at, ...d }; commit(id, item); select(id); }
function remove(id) { const isDef = DEFAULTS.some(d => d.id === id); past.push([id, store.get(id) ? clean(store.get(id)) : null]); $('undo').disabled = false; select(null); store.put(id, isDef ? { gone: true } : null, status); }
function setEditing(on) { editing = on; $('editor').hidden = !on; $('edit').setAttribute('aria-pressed', on); document.body.classList.toggle('editing', on); if (!on) select(null); $('list').hidden = true; redraw(); }
$('edit').onclick = () => setEditing(!editing); $('edit-done').onclick = () => setEditing(false); $('undo').onclick = undo;
for (const k of [...ORIGINALS, ...CONCEPTS, ...KEYBOARDS]) $('add-kb').append(new Option(`${k.name} (${k.maker})`, k.id)); for (const [k, v] of Object.entries(ARTS)) $('add-art').append(new Option(v[0], k));
$('do-kb').onclick = () => addItem({ kind: 'kb', ref: $('add-kb').value, tilt: .3 }); $('do-art').onclick = () => addItem({ kind: 'art', ref: $('add-art').value, w: .8, mat: .06 }); $('do-plinth').onclick = () => addItem({ kind: 'plinth' });
const bind = (el, f, ev = 'input') => { $(el).addEventListener('input', () => { if (!sel) return; if (ev === 'input') preview(sel, f($(el).value)); }); $(el).addEventListener('change', () => { if (!sel) return; const d = { ...live.get(sel).d, ...f($(el).value) }; const id = sel; commit(id, d); if (current.has(id)) { $('s-title').textContent = label(current.get(id)).name; } }); };
bind('s-scale', v => ({ s: +v })); bind('s-rot', v => ({ ry: Math.round(v * Math.PI / 180 * 1000) / 1000 })); bind('s-tilt', v => ({ tilt: Math.round(v * Math.PI / 180 * 1000) / 1000 })); bind('s-y', v => ({ y: +v }));
for (const k of ['name', 'maker', 'note', 'price']) bind('s-' + k, v => ({ [k]: v.trim() }), 'change'); bind('s-link', v => ({ link: /^https:\/\//.test(v.trim()) ? v.trim() : '' }), 'change');
$('s-del').onclick = () => sel && remove(sel); $('s-off').onclick = () => select(null); $('s-reset').onclick = () => { if (!sel) return; const id = sel; past.push([id, store.get(id) ? clean(store.get(id)) : null]); $('undo').disabled = false; store.put(id, null, status); select(id); };
$('s-copy').onclick = () => { if (!sel) return; const d = clean(current.get(sel)), id = newId(), flat = d.kind === 'art' || d.kind === 'image'; commit(id, { ...d, x: d.x + Math.cos(d.ry) * .5, z: d.z - Math.sin(d.ry) * .5 }); select(id); };
async function shrink(file) { const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', .87)), ar: c.width / c.height, canvas: c }; }
$('f-img').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; status('사진을 올리는 중입니다.'); try { const im = await shrink(f); let src, onlyHere; if (store.assets && store.mode === 'shared') src = '/_blob/' + (await store.assets.upload(im.blob)).id; else { src = im.canvas.toDataURL('image/jpeg', .8); onlyHere = true; } addItem({ kind: 'image', src, ar: Math.round(im.ar * 1000) / 1000, w: .9, name: f.name.replace(/\.\w+$/, '').slice(0, 80), ...(onlyHere && { onlyHere }) }); } catch (err) { status(err?.message || '사진을 읽지 못했습니다. PNG, JPG, WebP 파일인지 확인해 주세요.'); } };
$('f-glb').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; status('3D 파일을 읽는 중입니다.'); try { const ref = newId(); glbCache[ref] = (await loader.parseAsync(await f.arrayBuffer(), '')).scene; await saveModel(ref, f); addItem({ kind: 'glb', ref, name: f.name.replace(/\.\w+$/, '').slice(0, 80), onlyHere: true }); } catch (err) { console.warn(err); status('3D 파일을 읽지 못했습니다. 압축하지 않은 GLB 파일인지 확인해 주세요.'); } };

// ---------------------------------------------------------------- run
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 74 : 60; cam.updateProjectionMatrix(); fitStage(); redraw(); }
addEventListener('resize', resize);
let last = performance.now(), clock = 0, slowT = 0;
// boards beside the visitor get fine caps and sharp legends, at most eight at a time and one swap a tick
let nearT = 0; const near = new Set();
function detail(now) {
  if (now - nearT < 90) return; nearT = now; const want = [];
  for (const e of live.values()) if (e.obj.userData.near) { const q = Math.hypot(e.d.x - me.x, e.d.z - me.z, e.d.y - 1.58); if (q < 2.3) want.push([q, e]); }
  want.sort((a, b) => a[0] - b[0]); const keep = new Set(want.slice(0, 8).map(w => w[1]));
  for (const e of near) if (!keep.has(e) || live.get(e.d.id) !== e) { e.obj.userData.near(false); near.delete(e); redraw(); return; }
  for (const e of keep) if (!near.has(e)) { near.add(e); e.obj.userData.near(true); redraw(); return; }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.12, (now - last) / 1000); last = now;
  if (insp) { insp.drv?.tick(dt); if (insp.down.size || dirty) { const c = Math.cos(orb.pitch); scam.position.set(Math.sin(orb.yaw) * c * orb.dist, orb.ty + Math.sin(orb.pitch) * orb.dist, Math.cos(orb.yaw) * c * orb.dist); scam.lookAt(0, orb.ty, 0); renderer.render(stage, scam); } dirty = Math.max(0, dirty - 1); if (insp.drv && now - slowT > 0 && insp.settle !== 0) redraw(); return; }
  if (building) return; walk(dt); detail(now);
  if (!calm && heroes.length && room === 'lounge' && $('intro').hidden) { clock += dt; heroes.forEach(h => h.userData.explode(.24 + Math.sin(clock * .7) * .12)); dirty = Math.max(dirty, 1); }
  if (dirty) { renderer.render(scene, cam); dirty--; }
}
const progress = (p, t) => { $('bar').style.width = Math.round(p * 100) + '%'; if (t) $('load').textContent = t; }, pause = () => new Promise(r => setTimeout(r, 0));
async function main() {
  store.onChange(sync); store.start(status); resize();
  await Promise.race([Promise.all(['500', '600', '700'].map(w => document.fonts.load(`${w} 20px "IBM Plex Sans KR"`, '메이드키 ABC'))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  progress(.05, '벽과 가구를 세우는 중입니다'); await pause();
  sun = buildRoom(scene).sun; world = []; scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isMesh && o.raycast === THREE.Mesh.prototype.raycast && !o.userData.noShadow) world.push(o); });
  const todo = [...current.values()]; let n = 0;
  for (const d of todo) { show(d.id, d); if (++n % 3 === 0) { progress(.1 + .85 * n / todo.length, `키보드와 그림을 거는 중입니다 (${n}/${todo.length})`); await pause(); } }
  building = false; sync({ ...store.docs, ...store.local }); jump(spots.lounge.p[0], spots.lounge.p[1], spots.lounge.yaw); requestAnimationFrame(frame);
  progress(1, '준비가 끝났습니다');  $('enter').hidden = false; $('enter').focus();
}
$('enter').onclick = () => { $('intro').hidden = true; sound.wake(); canvas.focus({ preventScroll: true }); redraw(); };
new MutationObserver(() => { if (insp) { paintStage(); redraw(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
main().catch(e => { console.error(e); $('load').textContent = '전시관을 여는 중에 문제가 생겼습니다. 새로고침해 주세요.'; });
if (location.hash === '#test') window.__t = { me, jump, inspect, live, goTo, current: () => current, orb, insp: () => insp, renderer, cam, store, free, colliders };
