/* 메이드키 — 3D 키캡 / 키보드 뷰어 (three.js r149) */
window.MK = window.MK || {};
(function () {
  const T = window.THREE;
  if (!T) { MK.has3D = false; return; }
  MK.has3D = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();

  /* 둥근 사각형 외곽 좌표 (x,z) */
  function rrect(W, H, R, n) {
    const pts = [], hw = W / 2, hh = H / 2;
    R = Math.min(R, hw, hh);
    const cs = [[hw - R, hh - R, 0], [-(hw - R), hh - R, 90], [-(hw - R), -(hh - R), 180], [hw - R, -(hh - R), 270]];
    cs.forEach(([cx, cz, a0]) => {
      for (let i = 0; i <= n; i++) {
        const a = (a0 + 90 * i / n) * Math.PI / 180;
        pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
      }
    });
    return pts;
  }

  /* 조각된 키캡 지오메트리 — group 0: 옆면, group 1: 윗면(UV 0..1) */
  function capGeometry(o) {
    const Wb = o.w, Hb = o.h, Wt = o.w - o.inset, Ht = o.h - o.inset;
    const Rb = o.rb || 1.2, Rt = o.rt || 2.0, Y = o.height, dish = o.dish || 0, n = o.corner || 6, K = o.rings || 8, G = o.grid || 24;
    const pos = [], uv = [], idx = [];
    const ring = rrect(1, 1, 0, n).length;
    for (let i = 0; i <= K; i++) {
      const t = i / K, f = 1 - Math.pow(1 - t, 1.35);
      const p = rrect(Wb + (Wt - Wb) * f, Hb + (Ht - Hb) * f, Rb + (Rt - Rb) * f, n);
      p.forEach(([x, z], j) => { pos.push(x, t * Y, z); uv.push(j / ring, t); });
    }
    for (let i = 0; i < K; i++) for (let j = 0; j < ring; j++) {
      const a = i * ring + j, b = i * ring + (j + 1) % ring, c = a + ring, d = b + ring;
      idx.push(a, c, b, b, c, d);
    }
    const sideCount = idx.length;
    const base = pos.length / 3;
    const hw = Wt / 2, hh = Ht / 2, R = Math.min(Rt, hw, hh);
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const u = i / G, v = j / G;
      let x = (u - 0.5) * Wt, z = (v - 0.5) * Ht;
      const cx = Math.sign(x) * (hw - R), cz = Math.sign(z) * (hh - R);
      if (Math.abs(x) > hw - R && Math.abs(z) > hh - R) {     // 모서리를 1/4 원으로 매핑
        const dx = x - cx, dz = z - cz, L = Math.hypot(dx, dz), m = Math.max(Math.abs(dx), Math.abs(dz));
        if (L > 0) { x = cx + dx * m / L; z = cz + dz * m / L; }
      }
      const nx = x / hw, nz = z / hh;
      pos.push(x, Y - dish * Math.max(0, 1 - (nx * nx + nz * nz)), z);
      uv.push(u, 1 - v);
    }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const a = base + j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.addGroup(0, sideCount, 0);
    g.addGroup(sideCount, idx.length - sideCount, 1);
    g.computeVertexNormals();
    return g;
  }

  /* 금속 반사용 간단한 스튜디오 환경맵 */
  function studioEnv(renderer) {
    const pm = new T.PMREMGenerator(renderer);
    const s = new T.Scene();
    const sky = new T.Mesh(new T.SphereGeometry(50, 24, 12), new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true }));
    const col = [], p = sky.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50, v = 0.35 + 0.5 * Math.max(0, y); col.push(v, v, v * 1.04); }
    sky.geometry.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    s.add(sky);
    [[0, 40, 0, 30, 1, 30, 4], [-40, 10, 10, 1, 20, 30, 2.4], [40, 15, -10, 1, 16, 26, 1.6]].forEach(a => {
      const m = new T.Mesh(new T.BoxGeometry(a[3], a[4], a[5]), new T.MeshBasicMaterial({ color: new T.Color(a[6], a[6], a[6]) }));
      m.position.set(a[0], a[1], a[2]); s.add(m);
    });
    const tex = pm.fromScene(s, 0.035).texture;
    pm.dispose();
    return tex;
  }

  class Viewer {
    constructor(host, opt) {
      this.host = host;
      this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.renderer.outputEncoding = T.sRGBEncoding;
      this.renderer.shadowMap.enabled = opt.shadow !== false;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      host.appendChild(this.renderer.domElement);
      this.scene = new T.Scene();
      this.scene.environment = studioEnv(this.renderer);
      this.camera = new T.PerspectiveCamera(opt.fov || 28, 1, 1, 4000);
      this.scene.add(new T.HemisphereLight(0xffffff, 0x6a7080, 0.38));
      const sun = new T.DirectionalLight(0xffffff, 0.8);
      sun.position.set(-opt.size * 0.6, opt.size * 1.4, opt.size * 0.8);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const sc = sun.shadow.camera; sc.left = sc.bottom = -opt.size; sc.right = sc.top = opt.size; sc.far = opt.size * 4;
      sun.shadow.bias = -0.0005;
      this.scene.add(sun);
      const ground = new T.Mesh(new T.PlaneGeometry(opt.size * 6, opt.size * 6), new T.ShadowMaterial({ opacity: 0.16 }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
      if (opt.shadow !== false) this.scene.add(ground);
      this.root = new T.Group();
      this.scene.add(this.root);
      this.view = { pos: new T.Vector3(), up: new T.Vector3(0, 1, 0), target: new T.Vector3() };
      this.cur = { pos: new T.Vector3(0, 100, 100), up: new T.Vector3(0, 1, 0) };
      this.rot = { x: 0, y: 0, tx: 0, ty: 0 };
      this.spin = false;
      this.dirty = true;
      this._drag();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
      this.resize();
      const loop = () => { requestAnimationFrame(loop); this.tick(); };
      requestAnimationFrame(loop);
    }
    _drag() {
      const el = this.renderer.domElement;
      let d = null;
      el.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, rx: this.rot.tx, ry: this.rot.ty }; el.setPointerCapture(e.pointerId); this.spin = false; this.host.classList.add('grabbing'); });
      el.addEventListener('pointermove', e => {
        if (!d) return;
        this.rot.ty = d.ry + (e.clientX - d.x) * 0.008;
        this.rot.tx = MK.clamp(d.rx + (e.clientY - d.y) * 0.006, -0.6, 0.6);
        this.dirty = true;
      });
      const up = () => { d = null; this.host.classList.remove('grabbing'); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('dblclick', () => this.resetRot());
    }
    resetRot() { this.rot.tx = 0; this.rot.ty = 0; this.spin = false; this.dirty = true; }
    setView(pos, up, instant) {
      this.view.pos.copy(pos); this.view.up.copy(up || new T.Vector3(0, 1, 0));
      if (instant) { this.cur.pos.copy(pos); this.cur.up.copy(this.view.up); }
      this.dirty = true;
    }
    resize() {
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.onResize) this.onResize(w, h);
      this.dirty = true;
    }
    tick() {
      if (document.hidden) return;
      const c = this.cur, v = this.view;
      const moving = c.pos.distanceTo(v.pos) > 0.05 || c.up.distanceTo(v.up) > 0.001 || Math.abs(this.rot.x - this.rot.tx) > 0.0005 || Math.abs(this.rot.y - this.rot.ty) > 0.0005;
      if (this.spin) { this.rot.ty += 0.012; }
      if (!moving && !this.spin && !this.dirty) return;
      const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.14;
      c.pos.lerp(v.pos, k); c.up.lerp(v.up, k).normalize();
      this.rot.x += (this.rot.tx - this.rot.x) * k * 1.4; this.rot.y += (this.rot.ty - this.rot.y) * k * 1.4;
      this.root.rotation.set(this.rot.x, this.rot.y, 0);
      this.camera.position.copy(c.pos); this.camera.up.copy(c.up); this.camera.lookAt(v.target);
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
    snapshot() { this.dirty = true; this.tick(); return this.renderer.domElement.toDataURL('image/png'); }
  }

  /* ── 단일 키캡 (윗면에 이미지 프린트) ── */
  class KeycapViewer extends Viewer {
    constructor(host) {
      super(host, { size: 30, fov: 26, shadow: false });
      const geo = capGeometry({ w: 18, h: 18, inset: 5, height: 8.2, dish: 0.55, rb: 1.1, rt: 2.2, grid: 32 });
      this.side = new T.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.72, metalness: 0, envMapIntensity: 0.3 });
      this.top = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, envMapIntensity: 0.3 });
      this.mesh = new T.Mesh(geo, [this.side, this.top]);
      this.root.add(this.mesh);
      this.mode = 'top';
      this.setMode('top', true);
    }
    setMode(m, instant) {
      this.mode = m;
      if (m === 'top') this.setView(new T.Vector3(0, 76, 0.001), new T.Vector3(0, 0, -1), instant);
      else this.setView(new T.Vector3(0, 60, 46), new T.Vector3(0, 1, 0), instant);
      if (m === 'spin') { this.spin = true; } else { this.spin = false; this.rot.ty = Math.round(this.rot.ty / (Math.PI * 2)) * Math.PI * 2; this.rot.tx = 0; }
    }
    setImage(canvas) {
      if (this.top.map) this.top.map.dispose();
      if (!canvas) { this.top.map = null; this.top.needsUpdate = true; this.dirty = true; return; }
      const tex = new T.CanvasTexture(canvas);
      tex.encoding = T.sRGBEncoding;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.top.map = tex; this.top.needsUpdate = true; this.dirty = true;
    }
    setBase(hex, clear) {
      this.side.color.set(hex);
      this.side.transparent = !!clear; this.side.opacity = clear ? 0.72 : 1;
      this.top.transparent = !!clear; this.top.opacity = clear ? 0.92 : 1;
      this.side.needsUpdate = this.top.needsUpdate = true;
      this.dirty = true;
    }
  }

  /* ── 키보드 ── */
  const U = 19.05;
  class KeyboardViewer extends Viewer {
    constructor(host) {
      super(host, { size: 260, fov: 30 });
      this.geoCache = {};
      this.kb = new T.Group();
      this.root.add(this.kb);
      this.mats = {
        case: new T.MeshStandardMaterial({ color: 0xc9ccd3, roughness: 0.35, metalness: 0.8 }),
        plate: new T.MeshStandardMaterial({ color: 0x2a2c33, roughness: 0.7, metalness: 0.3 }),
        alpha: new T.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.62, envMapIntensity: 0.4 }),
        mod: new T.MeshStandardMaterial({ color: 0xc7cad2, roughness: 0.62, envMapIntensity: 0.4 }),
        accent: new T.MeshStandardMaterial({ color: 0x1f3dff, roughness: 0.55, envMapIntensity: 0.4 }),
        stem: new T.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 })
      };
      this.onResize = () => this.fit();
    }
    capGeo(w, h) {
      const k = w + 'x' + h;
      if (!this.geoCache[k]) this.geoCache[k] = capGeometry({ w: w * U - 1.1, h: h * U - 1.1, inset: 5.4, height: 7.6, dish: 0.45, rb: 1.1, rt: 2.1, grid: 4, rings: 5, corner: 3 });
      return this.geoCache[k];
    }
    build(layoutId) {
      this.layoutId = layoutId;
      while (this.kb.children.length) { const c = this.kb.children.pop(); if (c.geometry && !c.userData.cached) c.geometry.dispose(); }
      const L = MK.parseLayout(layoutId);
      const pad = 13, KW = L.width * U, KH = L.height * U, W = KW + pad * 2, H = KH + pad * 2, caseH = 19;
      this.dims = { W, H };
      // 프레임 (가운데 구멍)
      const shape = new T.Shape(), r = 9;
      shape.moveTo(-W / 2 + r, -H / 2); shape.lineTo(W / 2 - r, -H / 2); shape.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r);
      shape.lineTo(W / 2, H / 2 - r); shape.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2); shape.lineTo(-W / 2 + r, H / 2);
      shape.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r); shape.lineTo(-W / 2, -H / 2 + r); shape.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2);
      const hole = new T.Path(), hw = KW / 2 + 2.2, hh = KH / 2 + 2.2;
      hole.moveTo(-hw, -hh); hole.lineTo(-hw, hh); hole.lineTo(hw, hh); hole.lineTo(hw, -hh); hole.lineTo(-hw, -hh);
      shape.holes.push(hole);
      const fg = new T.ExtrudeGeometry(shape, { depth: caseH, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 1.6, bevelSegments: 3, curveSegments: 6 });
      fg.rotateX(-Math.PI / 2);
      const frame = new T.Mesh(fg, this.mats.case); frame.castShadow = frame.receiveShadow = true;
      this.kb.add(frame);
      const bottom = new T.Mesh(new T.BoxGeometry(hw * 2, 4, hh * 2), this.mats.case); bottom.position.y = 2; this.kb.add(bottom);
      const plate = new T.Mesh(new T.BoxGeometry(hw * 2, 1.5, hh * 2), this.mats.plate); plate.position.y = caseH - 7; plate.receiveShadow = true; this.kb.add(plate);
      const baseY = caseH - 6.2 + 4.2;
      L.keys.forEach(k => {
        const m = new T.Mesh(this.capGeo(k.w, k.h), this.mats[k.role]);
        m.userData.cached = true;
        m.position.set((k.x + k.w / 2) * U - KW / 2, baseY, (k.y + k.h / 2) * U - KH / 2);
        m.castShadow = true; m.receiveShadow = true;
        this.kb.add(m);
      });
      this.kb.rotation.x = 0.07;            // 타건 각도
      this.fit(true);
      this.dirty = true;
    }
    fit(instant) {
      if (!this.dims) return;
      const a = this.camera.aspect || 1.6, f = Math.tan(this.camera.fov * Math.PI / 360);
      const need = Math.max(this.dims.W * 1.16 / (2 * f * a), this.dims.H * 1.7 / (2 * f));
      const angle = this.mode === 'top' ? 1.5 : 0.98;
      this.setView(new T.Vector3(0, Math.sin(angle) * need, Math.cos(angle) * need + 0.001), this.mode === 'top' ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0), instant);
    }
    setMode(m) { this.mode = m; this.spin = m === 'spin'; if (!this.spin) { this.rot.tx = 0; this.rot.ty = Math.round(this.rot.ty / (Math.PI * 2)) * Math.PI * 2; } this.fit(); }
    setCase(hex, material) {
      const M = MK.MATERIALS.find(x => x.id === material);
      this.mats.case.color.set(hex);
      this.mats.case.metalness = M.metal; this.mats.case.roughness = M.rough;
      this.mats.case.needsUpdate = true; this.dirty = true;
    }
    setCaps(set) {
      ['alpha', 'mod', 'accent'].forEach(r => {
        const m = this.mats[r];
        m.color.set(set[r]);
        m.transparent = !!set.clear; m.opacity = set.clear ? 0.78 : 1;
        m.needsUpdate = true;
      });
      this.dirty = true;
    }
  }

  Object.assign(MK, { KeycapViewer, KeyboardViewer, capGeometry });
})();
