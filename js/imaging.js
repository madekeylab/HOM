/* 메이드키 — 이미지 처리: 정사각 크롭, 스타일 변환, 16mm 인쇄 */
window.MK = window.MK || {};
(function () {
  const MM_PX = MK.CONFIG.printDPI / 25.4;                    // 1mm = 11.81px @300dpi
  const CAP_PX = Math.round(MK.CONFIG.keycapMM * MM_PX);      // 16mm → 189px

  function loadFile(file) {
    return new Promise((res, rej) => {
      if (!/^image\//.test(file.type)) return rej(new Error('이미지 파일이 아닙니다'));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('이미지를 열 수 없습니다'));
      img.src = url;
    });
  }

  /* 정사각 크롭 상태: zoom(1=꽉 채움), ox/oy(-1..1 이동), rot(0,90,180,270) */
  const defaultCrop = () => ({ zoom: 1, ox: 0, oy: 0, rot: 0 });

  function renderSquare(img, crop, size, canvas, clear) {
    const c = canvas || document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (!clear) { g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); }
    const rot = (crop.rot || 0) % 360;
    const sw = rot % 180 ? img.height : img.width;
    const sh = rot % 180 ? img.width : img.height;
    const scale = Math.max(size / sw, size / sh) * crop.zoom;
    const dw = sw * scale, dh = sh * scale;
    const maxX = (dw - size) / 2, maxY = (dh - size) / 2;
    const cx = size / 2 + crop.ox * maxX, cy = size / 2 + crop.oy * maxY;
    g.save();
    g.translate(cx, cy);
    g.rotate(rot * Math.PI / 180);
    g.imageSmoothingQuality = 'high';
    const iw = img.width * scale, ih = img.height * scale;
    g.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    g.restore();
    return c;
  }

  /* 드래그로 이동, 휠로 확대하는 크롭 캔버스 */
  function attachCropper(canvas, getState, onChange) {
    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, s: Object.assign({}, getState().crop) };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('grabbing');
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const st = getState();
      const r = canvas.getBoundingClientRect();
      const img = st.img;
      const rot = st.crop.rot % 180;
      const sw = rot ? img.height : img.width, sh = rot ? img.width : img.height;
      const scale = Math.max(r.width / sw, r.width / sh) * st.crop.zoom;
      const maxX = Math.max(1, (sw * scale - r.width) / 2), maxY = Math.max(1, (sh * scale - r.width) / 2);
      st.crop.ox = clamp(drag.s.ox + (e.clientX - drag.x) / maxX, -1, 1);
      st.crop.oy = clamp(drag.s.oy + (e.clientY - drag.y) / maxY, -1, 1);
      onChange(false);
    });
    const end = () => { if (drag) { drag = null; canvas.classList.remove('grabbing'); onChange(true); } };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const st = getState();
      st.crop.zoom = clamp(st.crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 1, 4);
      onChange(true);
    }, { passive: false });
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ── 배경 지우기 ──────────────────────────────────
     가장자리에 많이 보이는 색을 배경으로 보고, 가장자리와 이어진 비슷한 색 영역만 투명하게 만든다.
     (그림 안쪽에 갇힌 흰 부분은 남김) tol: 0~255 색 차이 허용값 */
  const cutCache = new WeakMap();
  function cutout(img, tol) {
    let per = cutCache.get(img);
    if (!per) { per = new Map(); cutCache.set(img, per); }
    if (per.has(tol)) return per.get(tol);
    const MAX = 1600, k = Math.min(1, MAX / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const id = g.getImageData(0, 0, w, h), d = id.data, N = w * h;

    // 1) 가장자리 색 분포 → 자주 나오는 색(5% 이상)만 배경 후보
    const border = [];
    for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);
    const bin = i => d[i * 4 + 3] < 16 ? -1 : ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4);
    const hist = new Map();
    border.forEach(i => { const b = bin(i); hist.set(b, (hist.get(b) || 0) + 1); });
    const nb = border.length, near = (a, b) => Math.abs((a >> 8) - (b >> 8)) <= 1 && Math.abs(((a >> 4) & 15) - ((b >> 4) & 15)) <= 1 && Math.abs((a & 15) - (b & 15)) <= 1;
    const common = [...hist].filter(([, n]) => n >= nb * 0.05).map(([b]) => b);
    const isBgSeed = i => { const b = bin(i); return b === -1 || common.some(cb => cb === -1 ? b === -1 : near(b, cb)); };

    // 2) 가장자리에서 시작하는 영역 채우기 — 시작점 색과의 차이, 이웃 색과의 차이로 판단
    const mark = new Uint8Array(N), ref = new Int32Array(N), q = new Int32Array(N);
    let qh = 0, qt = 0;
    const T = tol * tol * 3, Tn = (tol * 0.25) ** 2 * 3, T2 = (tol * 1.6) ** 2 * 3;
    const dist = (a, b) => { const x = d[a * 4] - d[b * 4], y = d[a * 4 + 1] - d[b * 4 + 1], z = d[a * 4 + 2] - d[b * 4 + 2]; return x * x + y * y + z * z; };
    border.forEach(i => { if (!mark[i] && isBgSeed(i)) { mark[i] = 1; ref[i] = i; q[qt++] = i; } });
    while (qh < qt) {
      const p = q[qh++], r = ref[p], x = p % w;
      const nbrs = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
      for (let j = 0; j < 4; j++) {
        const n = nbrs[j];
        if (n < 0 || n >= N || mark[n]) continue;
        const dr = dist(n, r);
        if (d[n * 4 + 3] < 16 || dr < T || (dr < T2 && dist(n, p) < Tn)) { mark[n] = 1; ref[n] = r; q[qt++] = n; }
      }
    }
    // 3) 경계를 1px 부드럽게
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mark[i]) { d[i * 4 + 3] = 0; continue; }
      let bg = 0, n = 0;
      for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) {
        const X = x + xx, Y = y + yy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        n++; bg += mark[Y * w + X];
      }
      if (bg) d[i * 4 + 3] = Math.min(d[i * 4 + 3], Math.round(255 * (1 - 0.6 * bg / n)));
    }
    g.putImageData(id, 0, 0);
    per.set(tol, c);
    return c;
  }
  /* 배경 설정(bg: orig|white|clear)에 맞는 원본 — 원본이면 그대로 */
  const bgSource = (img, bg, tol) => bg && bg !== 'orig' ? cutout(img, tol == null ? 24 : tol) : img;
  /* src의 알파를 dst에 덮어쓴다 (스타일 변환 후 투명 배경 복원) */
  function keepAlpha(dst, alphaSrc) {
    const g = dst.getContext('2d'), w = dst.width, h = dst.height;
    const a = document.createElement('canvas'); a.width = w; a.height = h;
    a.getContext('2d').drawImage(alphaSrc, 0, 0, w, h);
    const ad = a.getContext('2d').getImageData(0, 0, w, h).data, id = g.getImageData(0, 0, w, h);
    for (let i = 3; i < id.data.length; i += 4) id.data[i] = ad[i];
    g.putImageData(id, 0, 0);
    return dst;
  }

  /* ── 필터 ─────────────────────────────────────────── */
  function boxBlur(src, w, h, r, ch) {
    // 분리형 박스 블러 (채널 수 ch) — Float32Array 입력/출력
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++) for (let c = 0; c < ch; c++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[(y * w + clamp(k, 0, w - 1)) * ch + c];
      for (let x = 0; x < w; x++) {
        tmp[(y * w + x) * ch + c] = s / n;
        s += src[(y * w + Math.min(x + r + 1, w - 1)) * ch + c] - src[(y * w + Math.max(x - r, 0)) * ch + c];
      }
    }
    for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[(clamp(k, 0, h - 1) * w + x) * ch + c];
      for (let y = 0; y < h; y++) {
        out[(y * w + x) * ch + c] = s / n;
        s += tmp[(Math.min(y + r + 1, h - 1) * w + x) * ch + c] - tmp[(Math.max(y - r, 0) * w + x) * ch + c];
      }
    }
    return out;
  }

  function toRGB(d) { const o = new Float32Array(d.length / 4 * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { o[j] = d[i]; o[j + 1] = d[i + 1]; o[j + 2] = d[i + 2]; } return o; }
  function lum(rgb) { const o = new Float32Array(rgb.length / 3); for (let i = 0; i < o.length; i++) o[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2]; return o; }
  function sobel(L, w, h) {
    const o = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1] + L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1];
      const gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] + L[i + w - 1] + 2 * L[i + w] + L[i + w + 1];
      o[i] = Math.sqrt(gx * gx + gy * gy);
    }
    return o;
  }
  function dilate(M, w, h, r) {
    const o = new Float32Array(M.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 1) continue;
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || xx < 0 || yy >= h || xx >= w) continue;
        if (M[yy * w + xx] > m) m = M[yy * w + xx];
      }
      o[y * w + x] = m;
    }
    return o;
  }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    if (!s) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }

  const STYLE_FN = {
    original(d) { return d; },

    real(d, w, h) { // 자동 레벨 + 채도 + 언샤프 마스크
      const rgb = toRGB(d), L = lum(rgb);
      const sorted = Float32Array.from(L).sort();
      const lo = sorted[Math.floor(L.length * 0.01)], hi = sorted[Math.floor(L.length * 0.99)];
      const k = 255 / Math.max(30, hi - lo);
      const bl = boxBlur(rgb, w, h, 2, 3);
      for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
        let r = rgb[j] + 0.7 * (rgb[j] - bl[j]), g = rgb[j + 1] + 0.7 * (rgb[j + 1] - bl[j + 1]), b = rgb[j + 2] + 0.7 * (rgb[j + 2] - bl[j + 2]);
        r = (r - lo) * k; g = (g - lo) * k; b = (b - lo) * k;
        const m = (r + g + b) / 3;
        d[i] = m + (r - m) * 1.18; d[i + 1] = m + (g - m) * 1.18; d[i + 2] = m + (b - m) * 1.18;
      }
      return d;
    },

    anime(d, w, h) { // 셀 셰이딩: 부드럽게 → 명도 단계화 → 외곽선
      let rgb = toRGB(d);
      rgb = boxBlur(boxBlur(rgb, w, h, 2, 3), w, h, 1, 3);
      const E = sobel(boxBlur(lum(toRGB(d)), w, h, 1, 1), w, h);
      const lines = dilate(E.map(v => v > 150 ? 1 : 0), w, h, 1);
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        let [hh, s, l] = rgb2hsl(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
        l = Math.round(l * 4) / 4; l = 0.12 + l * 0.82;
        s = Math.min(1, s * 1.45 + 0.05);
        hh = Math.round(hh * 24) / 24;
        let [r, g, b] = hsl2rgb(hh, s, l);
        if (lines[p]) { r = 28; g = 24; b = 40; }
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
      return d;
    },

    sketch(d, w, h) { // 연필 스케치: 컬러 닷지 + 해칭
      const L = lum(toRGB(d));
      const inv = L.map(v => 255 - v);
      const bl = boxBlur(boxBlur(inv, w, h, 5, 1), w, h, 3, 1);
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        let v = Math.min(255, L[p] * 255 / Math.max(1, 255 - bl[p]));
        v = 255 * Math.pow(v / 255, 3.2);
        const x = p % w, y = (p / w) | 0;
        if (v < 150 && ((x + y) % 7 === 0)) v *= 0.82;           // 사선 해칭
        if (v < 90 && ((x - y + 1000) % 6 === 0)) v *= 0.8;
        const paper = 246 - ((x * 7 + y * 13) % 5);
        v = Math.min(v, paper);
        d[i] = v * 0.98; d[i + 1] = v * 0.97; d[i + 2] = v * 0.94;
      }
      return d;
    },

    cute(d, w, h) { // 파스텔 + 굵은 둥근 외곽선 + 볼터치 색감
      let rgb = toRGB(d);
      rgb = boxBlur(boxBlur(rgb, w, h, 3, 3), w, h, 2, 3);
      const E = sobel(boxBlur(lum(rgb), w, h, 2, 1), w, h);
      const lines = dilate(E.map(v => v > 70 ? 1 : 0), w, h, 2);
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        let [hh, s, l] = rgb2hsl(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]);
        l = Math.round(l * 3) / 3; l = 0.55 + l * 0.38;
        s = Math.min(0.75, s * 1.1 + 0.25);
        hh = (hh * 0.85 + 0.95 * 0.15) % 1;                       // 핑크 쪽으로 살짝
        let [r, g, b] = hsl2rgb(hh, s, l);
        if (lines[p]) { r = 92; g = 58; b = 82; }
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
      // 부드러운 핑크 비네트
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        const x = (p % w) / w - 0.5, y = ((p / w) | 0) / h - 0.5;
        const t = Math.max(0, Math.sqrt(x * x + y * y) - 0.42) * 2.2;
        d[i] += (255 - d[i]) * t * 0.6; d[i + 1] += (214 - d[i + 1]) * t * 0.6; d[i + 2] += (228 - d[i + 2]) * t * 0.6;
      }
      return d;
    }
  };

  /* 스타일 적용: 정사각 소스 캔버스 → 새 캔버스 */
  function applyStyle(srcCanvas, style, size) {
    size = size || 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.drawImage(srcCanvas, 0, 0, size, size);
    if (style === 'original') return c;
    const id = g.getImageData(0, 0, size, size);
    const out = STYLE_FN[style](id.data, size, size);
    if (out !== id.data) id.data.set(out);
    g.putImageData(id, 0, 0);
    return c;
  }

  /* ── 샘플 이미지 (첫 화면을 작동 중인 상태로) ──────────── */
  function sample(kind) {
    if (kind === 'mascot' && MK.MASCOT_SAMPLE) return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = MK.MASCOT_SAMPLE; });
    const S = 640, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    if (kind === 'cat') {
      const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#ffd9c7'); bg.addColorStop(1, '#ff9f7f');
      g.fillStyle = bg; g.fillRect(0, 0, S, S);
      g.fillStyle = '#f4a340';
      g.beginPath(); g.moveTo(150, 250); g.lineTo(190, 90); g.lineTo(290, 200); g.fill();
      g.beginPath(); g.moveTo(490, 250); g.lineTo(450, 90); g.lineTo(350, 200); g.fill();
      g.beginPath(); g.ellipse(320, 360, 220, 190, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe6c9'; g.beginPath(); g.ellipse(320, 430, 120, 90, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b2233';
      g.beginPath(); g.ellipse(245, 330, 26, 34, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(395, 330, 26, 34, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(254, 318, 9, 0, 7); g.arc(404, 318, 9, 0, 7); g.fill();
      g.fillStyle = '#e8566b'; g.beginPath(); g.moveTo(300, 395); g.lineTo(340, 395); g.lineTo(320, 418); g.fill();
      g.strokeStyle = '#2b2233'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(320, 418); g.quadraticCurveTo(300, 450, 280, 440); g.moveTo(320, 418); g.quadraticCurveTo(340, 450, 360, 440); g.stroke();
      g.strokeStyle = '#b86a1f'; g.lineWidth = 14;
      [[200, 200, 230, 240], [440, 200, 410, 240], [320, 180, 320, 230]].forEach(a => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.stroke(); });
    } else if (kind === 'wave') {
      g.fillStyle = '#f6efe2'; g.fillRect(0, 0, S, S);
      g.fillStyle = '#ff5b3a'; g.beginPath(); g.arc(450, 190, 90, 0, 7); g.fill();
      ['#1f3dff', '#3f63ff', '#7f97ff', '#c9d3ff'].forEach((col, k) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, S);
        for (let x = 0; x <= S; x += 8) g.lineTo(x, 330 + k * 70 + Math.sin(x / 60 + k * 1.3) * 34);
        g.lineTo(S, S); g.fill();
      });
    } else {
      const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#203a8f'); bg.addColorStop(1, '#0c1233');
      g.fillStyle = bg; g.fillRect(0, 0, S, S);
      let s = 7;
      const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.4 + rnd() * 0.6) + ')'; g.beginPath(); g.arc(rnd() * S, rnd() * S * 0.6, rnd() * 2.6 + 0.6, 0, 7); g.fill(); }
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(200, 180, 70, 0, 7); g.fill();
      g.fillStyle = '#203a8f'; g.beginPath(); g.arc(232, 160, 62, 0, 7); g.fill();
      g.fillStyle = '#121a45'; g.beginPath(); g.moveTo(0, S); g.lineTo(0, 470); g.lineTo(150, 360); g.lineTo(280, 470); g.lineTo(420, 330); g.lineTo(S, 500); g.lineTo(S, S); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(420, 330); g.lineTo(460, 368); g.lineTo(440, 372); g.lineTo(420, 360); g.lineTo(398, 376); g.lineTo(385, 366); g.fill();
    }
    return new Promise(res => { const img = new Image(); img.onload = () => res(img); img.src = c.toDataURL('image/png'); });
  }

  /* ── 키캡 인쇄 시트 ──────────────────────────────────
     tiles: [{canvas, copies, name}], opt: {gap(mm), marks(bool), margin(mm)} */
  function layoutSheet(tiles, opt) {
    const A4 = { w: 210, h: 297 }, m = opt.margin == null ? 10 : opt.margin, cap = MK.CONFIG.keycapMM, gap = opt.gap;
    const cols = Math.floor((A4.w - 2 * m + gap) / (cap + gap));
    const rows = Math.floor((A4.h - 2 * m + gap) / (cap + gap));
    const per = cols * rows;
    const flat = [];
    tiles.forEach(t => { for (let i = 0; i < t.copies; i++) flat.push(t); });
    const pages = [];
    for (let i = 0; i < flat.length; i += per) pages.push(flat.slice(i, i + per));
    if (!pages.length) pages.push([]);
    // 가운데 정렬 오프셋
    const ox = (A4.w - (cols * cap + (cols - 1) * gap)) / 2;
    const oy = m;
    return { A4, cols, rows, per, pages, ox, oy, cap, gap, count: flat.length };
  }

  function sheetHTML(tiles, opt, imgUrls) {
    const L = layoutSheet(tiles, opt);
    return L.pages.map(page => '<div class="sheet' + (opt.marks ? ' marks' : '') + '">' + page.map((t, i) => {
      const cx = i % L.cols, cy = (i / L.cols) | 0;
      const x = L.ox + cx * (L.cap + L.gap), y = L.oy + cy * (L.cap + L.gap);
      return '<div class="tile" style="left:' + x + 'mm;top:' + y + 'mm;width:' + L.cap + 'mm;height:' + L.cap + 'mm"><img alt="" src="' + imgUrls.get(t) + '"></div>';
    }).join('') + '</div>').join('');
  }

  function sheetPNGs(tiles, opt) {
    const L = layoutSheet(tiles, opt);
    return L.pages.map(page => {
      const c = document.createElement('canvas');
      c.width = Math.round(L.A4.w * MM_PX); c.height = Math.round(L.A4.h * MM_PX);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      page.forEach((t, i) => {
        const cx = i % L.cols, cy = (i / L.cols) | 0;
        const x = (L.ox + cx * (L.cap + L.gap)) * MM_PX, y = (L.oy + cy * (L.cap + L.gap)) * MM_PX, s = L.cap * MM_PX;
        g.drawImage(t.canvas, x, y, s, s);
        if (opt.marks) {
          g.strokeStyle = '#9aa0ad'; g.lineWidth = 1;
          const k = 2.5 * MM_PX, o = 0.8 * MM_PX;
          [[x, y, -1, -1], [x + s, y, 1, -1], [x, y + s, -1, 1], [x + s, y + s, 1, 1]].forEach(([px, py, sx, sy]) => {
            g.beginPath(); g.moveTo(px + sx * o, py); g.lineTo(px + sx * (o + k), py);
            g.moveTo(px, py + sy * o); g.lineTo(px, py + sy * (o + k)); g.stroke();
          });
        }
      });
      g.fillStyle = '#9aa0ad'; g.font = (3 * MM_PX) + 'px sans-serif';
      g.fillText('MADEKEY · ' + L.cap + '×' + L.cap + 'mm · 300dpi · 배율 100%로 인쇄', L.ox * MM_PX, (L.A4.h - 5) * MM_PX);
      return c;
    });
  }

  function printSheets(tiles, opt) {
    const urls = new Map();
    tiles.forEach(t => urls.set(t, t.canvas.toDataURL('image/png')));
    const area = document.getElementById('printArea');
    area.innerHTML = sheetHTML(tiles, opt, urls);
    const imgs = Array.from(area.querySelectorAll('img'));
    Promise.all(imgs.map(i => i.decode ? i.decode().catch(() => { }) : 0)).then(() => window.print());
  }

  /* 화면용 A4 미리보기 (mm → % 좌표) */
  function previewHTML(tiles, opt, urls) {
    const L = layoutSheet(tiles, opt);
    const pct = (v, total) => (v / total * 100).toFixed(3) + '%';
    const pages = L.pages.map((page, pi) => '<div class="a4' + (opt.marks ? ' marks' : '') + '" aria-label="A4 ' + (pi + 1) + '쪽">' + page.map((t, i) => {
      const cx = i % L.cols, cy = (i / L.cols) | 0;
      const x = L.ox + cx * (L.cap + L.gap), y = L.oy + cy * (L.cap + L.gap);
      return '<i style="left:' + pct(x, 210) + ';top:' + pct(y, 297) + ';width:' + pct(L.cap, 210) + ';height:' + pct(L.cap, 297) + '"><img alt="" src="' + urls.get(t) + '"></i>';
    }).join('') + '<b class="pno">' + (pi + 1) + ' / ' + L.pages.length + '</b></div>').join('');
    return { html: pages, L };
  }

  Object.assign(MK, { MM_PX, CAP_PX, cutout, bgSource, keepAlpha, loadFile, defaultCrop, renderSquare, attachCropper, applyStyle, sample, layoutSheet, sheetPNGs, printSheets, previewHTML, clamp });
})();
