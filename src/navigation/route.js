// 보행 경로: OSM 실제 교차점 그래프 위 A*. 건물을 관통하는 구간은 데이터 단계에서 이미 빠져 있다.
import { proj } from './spatial.js';
export class Router {
  constructor(graph, buildings) {
    this.b = buildings; this.N = []; for (let i = 0; i < graph.n.length; i += 2) this.N.push([graph.n[i], -graph.n[i + 1]]);
    this.E = graph.e; this.adj = this.N.map(() => []); graph.e.forEach(([a, b, w], i) => { this.adj[a].push([b, w, i]); this.adj[b].push([a, w, i]); });
    this.comp = this.N.map(() => -1); let c = 0; this.size = []; this.N.forEach((_, s) => { if (this.comp[s] >= 0) return; const st = [s]; this.comp[s] = c; let k = 0; while (st.length) { const u = st.pop(); k++; for (const [v] of this.adj[u]) if (this.comp[v] < 0) { this.comp[v] = c; st.push(v); } } this.size[c++] = k; });
    this.main = this.size.indexOf(Math.max(...this.size));
  }
  snap(x, z, clear = true) {
    const c = []; for (const [a, b, w] of this.E) { if (this.comp[a] !== this.main) continue; const A = this.N[a], B = this.N[b], q = proj(A[0], A[1], B[0], B[1], x, z); if (q.d < 90) c.push({ ...q, a, b, w }); }
    c.sort((p, q) => p.d - q.d); return (clear && this.b && c.slice(0, 12).find((q) => this.b.crosses(x, z, q.x, q.z) < .5)) || c[0] || null;
  }
  find(from, to) {
    const s = this.snap(...from), g = this.snap(...to); if (!s || !g) return null;
    let mid; const same = s.a === g.a && s.b === g.b;
    if (same) mid = [[s.x, s.z], [g.x, g.z]];
    else {
      const dist = new Map(), prev = new Map(), open = [], h = (i) => Math.hypot(this.N[i][0] - g.x, this.N[i][1] - g.z);
      const push = (i, d, p) => { if (d < (dist.get(i) ?? 1e9)) { dist.set(i, d); prev.set(i, p); open.push([d + h(i), i, d]); } };
      push(s.a, s.t * s.w, -1); push(s.b, (1 - s.t) * s.w, -1); const end = new Map([[g.a, g.t * g.w], [g.b, (1 - g.t) * g.w]]); let best = [1e9, -1];
      while (open.length) { let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [fv, u, d] = open.splice(m, 1)[0]; if (fv >= best[0]) break; if (d > dist.get(u)) continue; if (end.has(u) && d + end.get(u) < best[0]) best = [d + end.get(u), u]; for (const [v, w] of this.adj[u]) push(v, d + w, u); }
      if (best[1] < 0) return null; mid = [[g.x, g.z]]; for (let u = best[1]; u !== -1; u = prev.get(u)) mid.unshift(this.N[u]); mid.unshift([s.x, s.z]);
    }
    const pts = [from, ...mid, to].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .15);
    return { pts, length: len(pts), steps: steps(pts) };
  }
}
export const len = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
export function steps(pts) {   // 회전 지점: 짧은 꺾임은 앞뒤 6m 방향으로 판단
  const out = []; let acc = 0; const at = (i, dir) => { let L = 0, k = i; while (pts[k + dir] && L < 6) { L += Math.hypot(pts[k + dir][0] - pts[k][0], pts[k + dir][1] - pts[k][1]); k += dir; } return pts[k]; };
  for (let i = 1; i < pts.length - 1; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const a = at(i, -1), b = at(i, 1), u = Math.atan2(pts[i][1] - a[1], pts[i][0] - a[0]), v = Math.atan2(b[1] - pts[i][1], b[0] - pts[i][0]); let d = v - u; d = Math.atan2(Math.sin(d), Math.cos(d));   // z가 남쪽이라 +가 오른쪽
    if (Math.abs(d) > .6 && (!out.length || acc - out.at(-1).at > 7)) out.push({ at: acc, i, turn: Math.abs(d) > 2.5 ? '뒤로 도세요' : d > 0 ? '오른쪽으로 도세요' : '왼쪽으로 도세요', dir: Math.abs(d) > 2.5 ? 'back' : d > 0 ? 'right' : 'left', p: pts[i] });
  }
  return out;
}
export function along(pts, x, z) { let b = { d: 1e9 }, acc = 0; for (let i = 1; i < pts.length; i++) { const q = proj(...pts[i - 1], ...pts[i], x, z), L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (q.d < b.d - .01) b = { ...q, i, at: acc + L * q.t }; acc += L; } return b; }
