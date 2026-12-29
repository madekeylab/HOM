// 렌더링·카메라·이동. 게임 규칙(발견, 스탬프)은 ui/app.js 에 있다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clay, shared } from './materials.js';
import { symbolPaths } from '../stamps/stamps.js';
import { Actor } from '../characters/actor.js';
import { inside } from '../navigation/spatial.js';
const NEAR_CAST = /^(tree|awning|car|hut|watertank|pole|lamp|planter|bush|bench|sign|crates|aboard|mailbox|bicycle|chimney|housedoor|tiles)/, GROUND = { alley: 'alley', major: 'major', sidewalk: 'walk', path: 'walk', lot: 'plain', court: 'grass', green: 'grass', curb: 'plain', mark: 'plain', base: 'plain', water: 'plain' };
const LIGHT = {
  day: { sun: '#FFF1DE', si: 2.55, sky: '#F3F6FB', gr: '#F6E6D8', hi: 2.35, top: '#BFDCE8', bot: '#F8E6D2', haze: '#F6E5D3', dir: [-.62, .86, .5], glow: .9, exp: 1.0 },
  dusk: { sun: '#FFCBA3', si: 2.5, sky: '#DDD0EA', gr: '#F1CDB6', hi: 1.75, top: '#A9A4CF', bot: '#FBC9A5', haze: '#F2C4AC', dir: [-.9, .42, .3], glow: 1.7, exp: 1.0 },
};
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class World {
  constructor(canvas, { data, tiles, buildings, walk, explore, base = '.', quality = 'high' }) {
    Object.assign(this, { data, tiles, bld: buildings, walk, explore, base, quality });
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = true;
    const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .3, 2600);
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .05; this.sun.shadow.radius = 5; this.hemi = new THREE.HemisphereLight(); s.add(this.sun, this.sun.target, this.hemi);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying float h; void main(){h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h; uniform vec3 a,b; void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.05,.55,h)),1.);\n#include <colorspace_fragment>\n}' })); this.sky.frustumCulled = false; s.add(this.sky);
    shared.uMask.value = explore.tex; shared.uHalf.value = data.half;
    this.view = 'aerial'; this.pos = new THREE.Vector3(0, 0, 6); this.face = 0; this.vel = 0; this.input = [0, 0]; this.keys = new Set(); this.enabled = false; this.trail = [];
    this.air = { yaw: -.5, pitch: .76, dist: 150, d2: 150, off: new THREE.Vector3() }; this.st = { yaw: 0, pitch: .24, dist: 6.4, cur: 6.4, hold: 0 }; this.look = new THREE.Vector3(); this.near = new THREE.Vector3(1e9, 0, 0); this.clock = new THREE.Clock(); this.cbs = []; this.shops = new Map(); this.perf = { fps: 0, ms: 0 };
    this.setTime('day'); this.setQuality(quality); this.bind(canvas); this.resize(); addEventListener('resize', () => this.resize());
  }
  setQuality(q) { this.quality = q; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'high' ? 2 : 1.25)); const n = q === 'high' ? 2048 : 1024; this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.near.x = 1e9; this.resize(); }
  setTime(t) { const L = LIGHT[this.time = t]; this.sun.color.set(L.sun); this.sun.intensity = L.si; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.gr); this.hemi.intensity = L.hi; this.sky.material.uniforms.a.value.set(L.top); this.sky.material.uniforms.b.value.set(L.bot); shared.uHaze.value.set(L.haze); shared.uGlow.value = L.glow; this.sunDir = new THREE.Vector3(...L.dir).normalize(); this.r.toneMappingExposure = L.exp; }
  resize() { const c = this.r.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  async load(onProgress = () => {}) {
    const L = new GLTFLoader(), get = (u) => L.loadAsync(`${this.base}/assets/models/${u}`), tl = new THREE.TextureLoader(), tex = (u, rep) => tl.loadAsync(`${this.base}/assets/textures/${u}`).then((t) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; } return t; });
    const T = Object.entries(this.tiles.tiles), total = T.length * 2 + 6; let done = 0; const step = (p) => p.then((v) => { onProgress(++done / total); return v; });
    const [ao, pave, ground, kit, ki, ny] = await Promise.all([tex('ground_ao.png'), tex('paving.png', 1), get('districts/ground.glb'), get('props/kit.glb'), get('characters/kiryongi.glb'), get('characters/kinyangi.glb')].map(step));
    shared.uAO.value = ao; shared.uPave.value = pave;
    ground.scene.traverse((o) => { if (o.isMesh) { const k = o.material.name.replace('g_', '').replace(/\.\d+$/, ''); o.material = clay({ ground: GROUND[k] || 'plain' }); o.receiveShadow = true; if (k === 'curb') o.castShadow = false; } }); this.scene.add(ground.scene); this.ground = ground.scene;
    this.kit = {}; kit.scene.updateMatrixWorld(true); kit.scene.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone(); bake(g, o.matrixWorld); this.kit[o.name] = g; } });
    this.you = new Actor(ki); this.pal = new Actor(ny); this.scene.add(this.you.root, this.pal.root); this.palPos = this.pos.clone().add(new THREE.Vector3(1.4, 0, 1)); this.marker = pin(); this.scene.add(this.marker);
    this.shells = new THREE.Group(); this.scene.add(this.shells); const mat = clay(), stride = this.tiles.stride, all = {};
    // 가까운 구역부터 받는다
    const dist = (k) => { const [i, j] = k.split('_').map(Number), s = this.tiles.tile; return Math.hypot((i + .5) * s - this.data.half - this.pos.x, (j + .5) * s - this.data.half - this.pos.z); };
    T.sort((a, b) => dist(a[0]) - dist(b[0]));
    const one = async ([k, t]) => {
      const [g, bin] = await Promise.all([t.shell ? step(get(`districts/${k}.glb`)) : step(Promise.resolve()), step(fetch(`${this.base}/data/processed/tiles/${k}.bin`).then((r) => { if (!r.ok) throw Error('지도 조각을 받지 못했어요: ' + k); return r.arrayBuffer(); }))]);
      if (g) g.scene.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; } }), this.shells.add(g.scene);
      const f = new Float32Array(bin); for (const [m, [off, n]] of Object.entries(t.inst)) (all[m] ||= []).push([k, f.subarray(off, off + n * stride)]);
    };
    const q = [...T]; await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) await one(q.shift()); }));
    this.buildInstances(all); this.teleport(this.pos.x, this.pos.z); this.r.setAnimationLoop(() => this.frame());
  }
  buildInstances(all) {
    const S = this.tiles.stride, O = new THREE.Object3D(); O.rotation.order = 'YXZ'; this.nearSets = []; this.farSets = []; const nm = clay({ inst: 1, kitUV: true, side: THREE.DoubleSide }), fm = clay({ inst: 2, kitUV: true, side: THREE.DoubleSide });
    const mk = (geo, mat, cap) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const im = new THREE.InstancedMesh(g, mat, cap); g.setAttribute('itint', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('iao', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); im.frustumCulled = false; return im; };
    for (const [m, parts] of Object.entries(all)) {
      const n = parts.reduce((s, p) => s + p[1].length / S, 0), M = new Float32Array(n * 16), C = new Float32Array(n * 3), A = new Float32Array(n); let i = 0; const groups = {};
      for (const [k, f] of parts) { const [a, b] = k.split('_').map(Number), gk = (a >> 1) + '_' + (b >> 1); for (let o = 0; o < f.length; o += S, i++) { O.position.set(f[o], f[o + 1], f[o + 2]); O.rotation.set(f[o + 11], f[o + 3], 0); O.scale.set(f[o + 4], f[o + 5], f[o + 6]); O.updateMatrix(); M.set(O.matrix.elements, i * 16); C.set(f.subarray(o + 7, o + 10), i * 3); A[i] = f[o + 10]; (groups[gk] ||= []).push(i); } }
      const cap = Math.min(n, 6000), im = mk(this.kit[m], nm, cap); im.castShadow = NEAR_CAST.test(m); im.receiveShadow = true; im.count = 0; this.scene.add(im); this.nearSets.push({ m, n, M, C, A, im, cap });
      const lo = this.kit[m + '__lo']; if (!lo) continue;
      for (const ids of Object.values(groups)) { const fi = mk(lo, fm, ids.length); ids.forEach((id, j) => { fi.instanceMatrix.array.set(M.subarray(id * 16, id * 16 + 16), j * 16); fi.geometry.attributes.itint.array.set(C.subarray(id * 3, id * 3 + 3), j * 3); fi.geometry.attributes.iao.array[j] = A[id]; }); fi.computeBoundingSphere(); fi.frustumCulled = true; fi.castShadow = /^tree|^awning/.test(m); fi.userData.far = 1; this.scene.add(fi); this.farSets.push(fi); }
    }
  }
  refreshNear(c) {
    const R = this.view === 'street' ? (this.quality === 'high' ? 62 : 42) : Math.max(this.quality === 'high' ? 80 : 50, 0); if (this.near.distanceTo(c) < 9 && this.nearR === R) return; this.near.copy(c); this.nearR = R; shared.uC.value.copy(c); shared.uNear.value = R; const R2 = R * R;
    for (const s of this.nearSets) { let k = 0; const { M, C, A, im, cap } = s, im16 = im.instanceMatrix.array, t = im.geometry.attributes.itint, o = im.geometry.attributes.iao; for (let i = 0; i < s.n && k < cap; i++) { const dx = M[i * 16 + 12] - c.x, dz = M[i * 16 + 14] - c.z; if (dx * dx + dz * dz >= R2) continue; for (let q = 0; q < 16; q++) im16[k * 16 + q] = M[i * 16 + q]; t.array[k * 3] = C[i * 3]; t.array[k * 3 + 1] = C[i * 3 + 1]; t.array[k * 3 + 2] = C[i * 3 + 2]; o.array[k++] = A[i]; } im.count = k; im.instanceMatrix.needsUpdate = t.needsUpdate = o.needsUpdate = true; }
    const street = this.view === 'street', far = street ? 330 : 1e4; shared.uFar.value = far; for (const f of this.farSets) f.visible = f.boundingSphere.center.distanceTo(c) < far + f.boundingSphere.radius;
  }

  // ---------- 가게 간판·표식 ----------
  setShops(list) {
    const ids = new Set(list.map((s) => s.id)); for (const [id, o] of this.shops) if (!ids.has(id)) { this.scene.remove(o.g); this.shops.delete(id); }
    for (const s of list) { let o = this.shops.get(s.id); if (!o) { o = { g: new THREE.Group() }; const an = this.tiles.signs.find((q) => q.shop === s.id); if (an) { const w = Math.max(1.5, an.w), h = .5, p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMat(s, w / h)); p.position.set(an.x, an.z, -an.y); p.rotation.y = an.ang + Math.PI / 2; const back = new THREE.Mesh(new THREE.BoxGeometry(w + .14, h + .14, .12), signBack(s.color)); back.position.z = -.075; p.add(back); o.g.add(p); } o.badge = badge(s); o.badge.position.set(s.x, 0, s.z); o.g.add(o.badge); this.scene.add(o.g); this.shops.set(s.id, o); } o.s = s; }
  }
  shopState(id, st) { const o = this.shops.get(id); if (o && o.st !== st) { o.st = st; o.badge.material.map = badgeTex(o.s, st); o.badge.material.needsUpdate = true; } }
  setRoute(r) { if (this.path) { this.scene.remove(this.path); this.path.geometry.dispose(); this.path = null; } if (!r) return; this.path = ribbon(r.pts, (x, z) => this.height(x, z)); this.scene.add(this.path); }

  // ---------- 이동 ----------
  height(x, z) { return this.walk.at(x, z) === 2 ? .12 : 0; }
  teleport(x, z) { const p = this.walk.snap(x, z) || [0, 7]; this.pos.set(p[0], this.height(...p), p[1]); this.palPos.set(p[0] + .9, this.pos.y, p[1] + .9); this.trail = []; this.goal = null; this.air.off.set(0, 0, 0); this.snapCam = true; }
  goTo(x, z) { this.goal = [x, z]; }     // GPS 위치로 부드럽게 이동
  setView(v) { this.view = v; this.near.x = 1e9; this.snapCam = true; this.air.off.set(0, 0, 0); if (v === 'street') this.st.yaw = this.face + Math.PI; }
  onUpdate(f) { this.cbs.push(f); }
  act(n) { this.you.play(n); if (['celebrate', 'discover', 'stamp_get', 'surprise'].includes(n)) setTimeout(() => this.pal.play(n === 'stamp_get' ? 'celebrate' : n), 180); }
  move(dt) {
    let [ix, iy] = this.input; const K = this.keys; if (K.has('left')) ix -= 1; if (K.has('right')) ix += 1; if (K.has('up')) iy += 1; if (K.has('down')) iy -= 1;
    let m = Math.min(1, Math.hypot(ix, iy)), run = K.has('run') || (Math.hypot(...this.input) > .92), dx = 0, dz = 0, sp = 0; if (!this.enabled || this.you.busy) m = 0;
    if (m > .08) { const yaw = this.view === 'street' ? this.st.yaw : this.air.yaw, a = Math.atan2(ix, iy); sp = m * (run ? 6.6 : 3.3) * (this.view === 'aerial' ? 1.5 : 1); const fx = -Math.sin(yaw), fz = -Math.cos(yaw); dx = fx * Math.cos(a) - fz * Math.sin(a); dz = fz * Math.cos(a) + fx * Math.sin(a); this.goal = null; }
    else if (this.goal) { const gx = this.goal[0] - this.pos.x, gz = this.goal[1] - this.pos.z, d = Math.hypot(gx, gz); if (d > .4) { dx = gx / d; dz = gz / d; sp = Math.min(9, Math.max(1.4, d * 1.2)); } }
    this.vel += (sp - this.vel) * Math.min(1, dt * 11); let moved = 0;
    if (sp) { const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - this.face), Math.cos(want - this.face)); if (this.vel < 1.2 && Math.abs(diff) > 1.1 && !this.you.shotName) this.you.play(diff > 0 ? 'turn_left' : 'turn_right'); this.face = lerpA(this.face, want, Math.min(1, dt * 10)); const k = Math.min(.45, this.vel * dt), free = this.goal && !m, [nx, nz] = free ? [this.pos.x + dx * k, this.pos.z + dz * k] : this.walk.slide(this.pos.x, this.pos.z, dx * k, dz * k); moved = Math.hypot(nx - this.pos.x, nz - this.pos.z); this.pos.x = nx; this.pos.z = nz; }
    this.pos.y += (this.height(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 14); const v = moved / Math.max(dt, .001); this.speed = v;
    this.you.loop(v > 4.6 ? 'run' : v > .25 ? 'walk' : 'idle', v > 4.6 ? Math.min(1.7, v / 5.4) : v > .25 ? Math.max(.7, v / 2.5) : 1);
    // 키냥이: 지나온 길을 따라온다
    const T = this.trail, last = T[T.length - 1]; if (!last || Math.hypot(last[0] - this.pos.x, last[1] - this.pos.z) > .3) T.push([this.pos.x, this.pos.z]); if (T.length > 60) T.shift();
    const d = Math.hypot(this.palPos.x - this.pos.x, this.palPos.z - this.pos.z); let pv = 0; if (d > 30) { this.palPos.copy(this.pos); T.length = 0; } else if (d > 1.55 && T.length) { while (T.length > 1 && Math.hypot(T[0][0] - this.palPos.x, T[0][1] - this.palPos.z) < .35) T.shift(); const gx = T[0][0] - this.palPos.x, gz = T[0][1] - this.palPos.z, L = Math.hypot(gx, gz) || 1; pv = Math.min(11, Math.max(1.6, v * .95 + (d - 1.9) * 2.4)); this.palPos.x += gx / L * pv * dt; this.palPos.z += gz / L * pv * dt; this.palFace = lerpA(this.palFace ?? 0, Math.atan2(gx, gz), Math.min(1, dt * 9)); this.palIdle = 0; } else { this.palIdle = (this.palIdle || 0) + dt; this.palFace = lerpA(this.palFace ?? 0, Math.atan2(this.pos.x - this.palPos.x, this.pos.z - this.palPos.z), Math.min(1, dt * 3)); }
    this.palPos.y = this.height(this.palPos.x, this.palPos.z); this.pal.loop(pv > 5 ? 'run' : pv > .3 ? 'follow' : this.palIdle > 3 ? 'wait' : 'idle', pv > 5 ? 1.35 : pv > .3 ? Math.max(.8, pv / 2.8) : 1);
    if (moved && this.view === 'street' && (this.st.hold -= dt) <= 0 && Math.abs(ix) > .15 && iy > -.5) this.st.yaw -= ix * dt * 1.15;     // 옆으로 걸으면 카메라가 천천히 따라 돈다
    if (this.goal && this.view === 'street' && this.st.hold <= 0) this.st.yaw = lerpA(this.st.yaw, this.face + Math.PI, dt * 1.5);
  }
  camera(dt) {
    const c = this.cam, k = this.snapCam ? 1 : 1 - Math.exp(-dt * 8); let fov;
    if (this.view === 'aerial') {
      const A = this.air; A.dist += (A.d2 - A.dist) * k; fov = 27; const t = this.look.lerp(V.set(this.pos.x + A.off.x, 0, this.pos.z + A.off.z), k), p = A.pitch; c.position.set(t.x + Math.sin(A.yaw) * Math.cos(p) * A.dist, Math.sin(p) * A.dist, t.z + Math.cos(A.yaw) * Math.cos(p) * A.dist); c.lookAt(t); shared.uHazeR.value.set(900, 2400); this.focus = t;
    } else {
      const S = this.st; fov = 52; const t = this.look.lerp(V.set(this.pos.x, this.pos.y + 1.35, this.pos.z), this.snapCam ? 1 : 1 - Math.exp(-dt * 14)), cp = Math.cos(S.pitch), dir = D.set(Math.sin(S.yaw) * cp, Math.sin(S.pitch), Math.cos(S.yaw) * cp); let ok = S.dist;
      for (let d = .5; d <= S.dist + .3; d += .2) { const x = t.x + dir.x * d, z = t.z + dir.z * d, y = t.y + dir.y * d; if (this.solid(x, z, y)) { ok = Math.max(.9, d - .45); break; } }
      S.cur = ok < S.cur ? ok : S.cur + (ok - S.cur) * Math.min(1, dt * 4); c.position.copy(t).addScaledVector(dir, S.cur); c.position.y = Math.max(.35, c.position.y); t.y += .25; c.lookAt(t); t.y -= .25; shared.uHazeR.value.set(90, 330); this.focus = this.pos; this.you.root.visible = S.cur > 1.25;
    }
    shared.uYou.value.set(this.pos.x, this.pos.y + 1.1, this.pos.z, this.view === 'street' ? 1 : 0); if (this.view === 'aerial') this.you.root.visible = true; if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } c.near = this.view === 'aerial' ? Math.max(1, this.air.dist * .1) : .12; c.far = this.view === 'aerial' ? this.air.dist + 1900 : 1200; c.updateProjectionMatrix(); this.sky.position.copy(c.position); this.sky.scale.setScalar(this.view === 'aerial' ? .9 : .5); this.snapCam = false;
    const s = this.sun, half = this.view === 'aerial' ? Math.min(330, Math.max(55, this.air.dist * .5)) : 42, f = this.focus, tx = 2 * half / s.shadow.mapSize.x; if (s.shadow.camera.right !== half) { Object.assign(s.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 900 }); s.shadow.camera.updateProjectionMatrix(); }
    s.target.position.set(Math.round(f.x / tx / 8) * tx * 8, 0, Math.round(f.z / tx / 8) * tx * 8); s.position.copy(s.target.position).addScaledVector(this.sunDir, 400); this.refreshNear(f);
  }
  solid(x, z, y) { if (y > 60) return false; for (const b of this.bld.near(x, z)) if (b.h > y && x > b.box[0] - .3 && x < b.box[2] + .3 && z > b.box[1] - .3 && z < b.box[3] + .3 && (inside(b.pts, x, z) || inside(b.pts, x + .25, z) || inside(b.pts, x - .25, z) || inside(b.pts, x, z + .25) || inside(b.pts, x, z - .25))) return true; return false; }
  frame() {
    const raw = this.clock.getDelta(), dt = Math.min(.06, raw), t = this.clock.elapsedTime; this.move(dt); this.you.root.position.copy(this.pos); this.you.root.rotation.y = this.face; this.pal.root.position.copy(this.palPos); this.pal.root.rotation.y = this.palFace || 0; const big = this.view === 'aerial' ? Math.max(1, Math.min(9, this.air.dist / 42)) : 1; this.you.root.scale.setScalar(big); this.pal.root.scale.setScalar(.74 * big); if (big > 1.3) this.pal.root.position.addScaledVector(V.copy(this.palPos).sub(this.pos), (big - 1) * .55);
    this.you.mixer.update(dt); this.pal.mixer.update(dt); this.camera(dt); this.marker.visible = this.view === 'aerial'; this.marker.position.set(this.pos.x, .3, this.pos.z); this.marker.scale.setScalar(big * (1 + .06 * Math.sin(t * 3)));
    for (const o of this.shops.values()) { const b = o.badge, d = b.position.distanceTo(this.cam.position); b.visible = o.st !== 'hidden' && (this.view === 'aerial' || d < 60); const hB = this.view === 'aerial' ? 1.6 + (this.bld.byId.get(o.s.buildingId)?.h || 6) : 4.6; b.position.y = hB + Math.sin(t * 2 + o.s.x) * .12; const k = this.view === 'aerial' ? this.air.dist * .052 : 1.15; b.scale.set(k, k * 1.2, 1); }
    if (this.path) this.path.material.uniforms.t.value = t; for (const f of this.cbs) f(dt, t); this.r.render(this.scene, this.cam);
    this.perf.ms += (raw * 1000 - this.perf.ms) * .05; this.perf.fps = 1000 / this.perf.ms;
  }
  // ---------- 입력 ----------
  bind(el) {
    const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'run', ShiftRight: 'run' }, typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');
    addEventListener('keydown', (e) => { const k = map[e.code]; if (k && !typing()) { this.keys.add(k); e.preventDefault(); } }); addEventListener('keyup', (e) => this.keys.delete(map[e.code])); addEventListener('blur', () => this.keys.clear());
    const P = new Map(); let g = null, tap = null; el.style.touchAction = 'none'; el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); tap = P.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; g = null; });
    el.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 7) tap = null;
      if (P.size === 2) { const [a, b] = [...P.values()], n = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.atan2(a[1] - b[1], a[0] - b[0])]; if (g) { this.zoom(g[0] / n[0]); if (this.view === 'aerial') this.air.yaw += Math.atan2(Math.sin(n[1] - g[1]), Math.cos(n[1] - g[1])); } g = n; return; }
      if (this.view === 'street') { this.st.yaw -= dx * .0055; this.st.pitch = Math.max(-.12, Math.min(1.1, this.st.pitch + dy * .004)); this.st.hold = 1.6; }
      else if (e.buttons & 2 || e.shiftKey) { this.air.yaw -= dx * .006; this.air.pitch = Math.max(.61, Math.min(.873, this.air.pitch + dy * .004)); }
      else { const k = this.air.dist * .00052 * (900 / el.clientHeight), s = Math.sin(this.air.yaw), c = Math.cos(this.air.yaw), o = this.air.off, y = dy / Math.sin(this.air.pitch); o.x -= (dx * c + y * s) * k; o.z -= (-dx * s + y * c) * k; const R = this.data.radius; o.x = Math.max(-R - this.pos.x, Math.min(R - this.pos.x, o.x)); o.z = Math.max(-R - this.pos.z, Math.min(R - this.pos.z, o.z)); } });
    const up = (e) => { P.delete(e.pointerId); g = null; if (tap && performance.now() - tap[2] < 400 && e.type === 'pointerup') this.pick(e.clientX, e.clientY); tap = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0011)); }, { passive: false });
  }
  zoom(f) { if (this.view === 'aerial') this.air.d2 = Math.max(38, Math.min(1500, this.air.d2 * f)); else this.st.dist = Math.max(3, Math.min(11, this.st.dist * f)); }
  pick(cx, cy) {
    const r = this.r.domElement.getBoundingClientRect(), m = new THREE.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), R = new THREE.Raycaster(); R.setFromCamera(m, this.cam);
    const bs = [...this.shops.values()].filter((o) => o.badge.visible).map((o) => o.badge), hb = R.intersectObjects(bs)[0]; if (hb) return this.onPick?.({ shop: [...this.shops.values()].find((o) => o.badge === hb.object).s.id });
    const h = R.intersectObjects([this.shells, this.ground], true)[0]; if (!h) return; const n = this.bld.nearest(h.point.x, h.point.z, 1.2); if (n && (h.point.y > .4 || n.d === 0)) this.onPick?.({ building: n.b.id, x: h.point.x, z: h.point.z }); else this.onPick?.({ ground: [h.point.x, h.point.z] });
  }
}
const V = new THREE.Vector3(), D = new THREE.Vector3();
function bake(g, m) { // 양자화된 정점을 실수로 풀어 모듈 원점 기준으로 맞춘다
  const p = g.attributes.position, a = new Float32Array(p.count * 3), n = g.attributes.normal, b = new Float32Array(n.count * 3), nm = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m).toArray(a, i * 3); V.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(b, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b, 3)); g.computeBoundingSphere();
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, ctex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const FONT = 'Jua, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
function signMat(s, ar) { const H = 128, [c, g] = cv(Math.round(H * ar), H); g.fillStyle = '#FFF6E6'; g.fillRect(0, 0, c.width, H); g.fillStyle = '#4A3B34'; let f = 78; do g.font = `${f -= 3}px ${FONT}`; while (g.measureText(s.name).width > c.width - 40 && f > 18); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.name, c.width / 2, H / 2 + 4); return new THREE.MeshStandardMaterial({ map: ctex(c), roughness: .8, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: .0 }); }
const signBack = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
const btx = new Map(), rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export { symbolPaths };
function badgeTex(s, st) { const key = s.id + st + s.symbol + s.color; if (btx.has(key)) return btx.get(key); const [c, g] = cv(160, 192), on = st === 'found' || st === 'visited'; g.shadowColor = 'rgba(74,59,52,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = '#FFFaf0'; g.beginPath(); g.arc(80, 76, 62, 0, 7); g.fill(); g.beginPath(); g.moveTo(58, 124); g.lineTo(80, 164); g.lineTo(102, 124); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = on ? s.color : '#D8CDBE'; g.beginPath(); g.arc(80, 76, 52, 0, 7); g.fill(); g.strokeStyle = '#FFFaf0'; g.lineWidth = 5.2; g.lineCap = g.lineJoin = 'round'; if (on) { g.save(); g.translate(44, 40); g.scale(1.5, 1.5); for (const d of symbolPaths[s.symbol] || []) g.stroke(new Path2D(d)); g.restore(); } else { g.fillStyle = '#FFFaf0'; g.font = `68px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 80, 80); } const t = ctex(c); btx.set(key, t); return t; }
function badge(s) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(s, 'hint'), depthTest: false, transparent: true, toneMapped: false })); m.center.set(.5, .12); m.renderOrder = 9; return m; }
function pin() { const m = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.16, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#F0B849', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); return m; }
function ribbon(pts, H) { // 앰버색 가이드선
  const q = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / .8)); for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } q.push(pts[pts.length - 1]); const s = q.map((p, i) => { let x = 0, z = 0, c = 0; for (let k = -2; k <= 2; k++) if (q[i + k]) { x += q[i + k][0]; z += q[i + k][1]; c++; } return i < 2 || i > q.length - 3 ? p : [x / c, z / c]; });
  const P = [], U = [], I = []; let l = 0; s.forEach((p, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * .42, nz = (b[0] - a[0]) / L * .42, y = Math.max(H(...p), H(p[0] + nx, p[1] + nz), H(p[0] - nx, p[1] - nz)) + .05; if (i) l += Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]); P.push(p[0] + nx, y, p[1] + nz, p[0] - nx, y, p[1] - nz); U.push(0, l, 1, l); if (i) { const o = i * 2; I.push(o - 2, o, o - 1, o - 1, o, o + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float t; void main(){float x=abs(u.x-.5)*2.; float e=1.-smoothstep(.82,1.,x); float c=fract(u.y*.55-t*.7+x*.32); float a=smoothstep(.0,.08,c)*(1.-smoothstep(.42,.5,c)); vec3 k=mix(vec3(.941,.722,.286),vec3(1.,.97,.86),a*step(x,.72)); gl_FragColor=vec4(k,e*.95);\n#include <colorspace_fragment>\n}'.replace('vec4(k,', 'vec4(pow(k,vec3(2.2)),') })); m.renderOrder = 3; return m;
}
