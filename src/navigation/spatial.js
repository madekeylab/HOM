// 건물 외곽선 색인(충돌·카메라·선택)과 보행 격자. 그래픽 모델과 무관하게 원본 공간정보만 쓴다.
const C = 20;
export class Buildings {
  constructor(rows) {
    this.list = rows.map(([id, p, floors, basement, h, est, src, name], i) => {
      const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], -p[k + 1]]);
      const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
      return { i, id, pts, floors, basement, h, est: !!est, src, name, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], cx: xs.reduce((a, b) => a + b) / xs.length, cz: zs.reduce((a, b) => a + b) / zs.length };
    });
    this.byId = new Map(this.list.map((b) => [b.id, b])); this.grid = new Map();
    for (const b of this.list) for (let x = Math.floor((b.box[0] - 1) / C); x <= Math.floor((b.box[2] + 1) / C); x++) for (let z = Math.floor((b.box[1] - 1) / C); z <= Math.floor((b.box[3] + 1) / C); z++) { const k = x + ',' + z; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(b); }
  }
  near(x, z) { return this.grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []; }
  at(x, z, y = 0) { return this.near(x, z).find((b) => b.h > y && inside(b.pts, x, z)); }
  nearest(x, z, max = 30) {
    let best = null; const s = new Set(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) this.near(x + i * C, z + j * C).forEach((b) => s.add(b));
    for (const b of s) { const q = wall(b.pts, x, z), d = inside(b.pts, x, z) ? 0 : q.d; if (d <= max && (!best || d < best.d)) best = { b, d, x: q.x, z: q.z }; }
    return best;
  }
  crosses(ax, az, bx, bz) {   // 선분이 건물을 관통한 길이(근사)
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / .25)); let c = 0;
    for (let i = 0; i <= n; i++) if (this.at(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) c++;
    return c * L / (n + 1);
  }
}
export function inside(p, x, z) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }
export function wall(p, x, z) { let b = { d: 1e9 }; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const q = proj(p[j][0], p[j][1], p[i][0], p[i][1], x, z); if (q.d < b.d) b = q; } return b; }
export function proj(ax, az, bx, bz, x, z) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); const px = ax + dx * t, pz = az + dz * t; return { x: px, z: pz, t, d: Math.hypot(x - px, z - pz) }; }

export class WalkGrid {   // 0 막힘 · 1 차도/골목 · 2 보도/대지(턱 12cm)
  constructor(data, size, half, px) { Object.assign(this, { data, size, half, px }); }
  at(x, z) { const i = Math.floor((x + this.half) / this.px), j = Math.floor((z + this.half) / this.px); return i < 0 || j < 0 || i >= this.size || j >= this.size ? 0 : this.data[j * this.size + i]; }
  slide(x, z, dx, dz) {     // 막히면 벽을 따라 미끄러진다
    if (this.at(x + dx, z + dz)) return [x + dx, z + dz];
    const L = Math.hypot(dx, dz); for (const a of [.5, -.5, 1, -1, 1.35, -1.35]) { const c = Math.cos(a), s = Math.sin(a), k = Math.cos(a), nx = x + (dx * c - dz * s) * k, nz = z + (dx * s + dz * c) * k; if (L && this.at(nx, nz)) return [nx, nz]; }
    return [x, z];
  }
  snap(x, z, r = 60) { if (this.at(x, z)) return [x, z]; for (let d = .5; d < r; d += .5) for (let a = 0; a < 6.28; a += Math.min(.5, .6 / d)) { const p = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (this.at(...p)) return p; } return null; }
}
export async function loadWalk(url, world) {
  const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = c.height = world.size; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, world.size, world.size).data, out = new Uint8Array(world.size ** 2); for (let i = 0; i < out.length; i++) out[i] = d[i * 4]; return new WalkGrid(out, world.size, world.half, world.px);
}
