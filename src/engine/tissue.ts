/**
 * 살, 머리카락, 천: 사진 위에 놓인 65×97 탄성 격자. 각 점은 제자리로 돌아가려는 스프링과 이웃의 당김을 받는다.
 * 부위마다 단단함이 다르다: 볼은 부드럽고, 머리끝은 바람에 날리고, 옷은 거의 움직이지 않는다. 길이 단위는 사진의 폭.
 */
import { at, type Person } from './assets.ts';
export const GX = 65, GY = 97; const N = GX * GY, DT = 1 / 300, MAXSTEP = 12;
export interface Grab { u: number; v: number; dx: number; dy: number }
export interface Wind { x: number; y: number; /** 바람의 방향 (멀리서 불 때) */ jx: number; jy: number; /** 0 얼굴 바로 앞, 1 옆에서 */ side: number; power: number }
export class Tissue {
  /** GPU로 가는 값: dx, dy, 바람 세기, 핏기(− 창백, + 붉음) */ readonly out = new Float32Array(N * 4);
  private readonly x = new Float32Array(N); private readonly y = new Float32Array(N); private readonly vx = new Float32Array(N); private readonly vy = new Float32Array(N); private readonly ax = new Float32Array(N); private readonly ay = new Float32Array(N);
  private readonly k = new Float32Array(N).fill(900); private readonly c = new Float32Array(N).fill(15000); private readonly z = new Float32Array(N).fill(16); private readonly give = new Float32Array(N); private readonly press = new Float32Array(N); private readonly red = new Float32Array(N); private readonly skin = new Float32Array(N); private rest = 0; private t = 0;
  set(p: Person): void {
    this.x.fill(0); this.y.fill(0); this.vx.fill(0); this.vy.fill(0); this.press.fill(0); this.red.fill(0); const chin = p.info.chin[1], top = p.info.top;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const n = j * GX + i, u = i / (GX - 1), v = j / (GY - 1); let hair = 0; for (const [a, b] of [[0, 0], [0.02, 0], [-0.02, 0], [0, 0.013], [0, -0.013]]) hair = Math.max(hair, at(p.m.hair, u + a, v + b) * (a || b ? 0.8 : 1)); const face = at(p.m.grab, u, v), sk = at(p.m.skin, u, v), h = hair * (1 - face * 0.85);
      /* 머리카락: 정수리는 붙어 있고 끝으로 갈수록 자유롭다 */ const free = Math.max(0.12, Math.min(1, (v - top) / (chin - top))), w = 26 - 17 * free, kh = w * w;
      const ks = face * 430 + (1 - face) * 2600; this.k[n] = ks * (1 - h) + kh * h; this.c[n] = (face * 20000 + (1 - face) * 14000) * (1 - h) + 1500 * h; this.z[n] = (face * 13 + (1 - face) * 26) * (1 - h) + 3.4 * h; this.give[n] = 2.2 * (1 - h) + (8 + 78 * free * free) * h; this.skin[n] = Math.max(face, sk);
    }
  }
  step(dt: number, grabs: Grab[], wind: Wind | null): void {
    if (grabs.length || wind) this.rest = 0; else this.rest += dt; if (this.rest > 6) { this.blood(dt); return; }
    const { x, y, vx, vy, ax, ay, k, c, z } = this, n = Math.min(MAXSTEP, Math.max(1, Math.round(dt / DT)));
    /* 바람은 프레임마다 한 번 계산 */ ax.fill(0); ay.fill(0); this.t += dt; const T = this.t;
    for (let i = 0; i < N; i++) this.out[i * 4 + 2] *= Math.exp(-dt * 7);
    if (wind) for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const q = j * GX + i, X = i / (GX - 1), Y = (j / (GY - 1)) * 1.5, rx = X - wind.x, ry = Y - wind.y, r = Math.hypot(rx, ry) + 1e-4, along = rx * wind.jx + ry * wind.jy, across = Math.abs(rx * wind.jy - ry * wind.jx);
      const near = Math.min(1, r / 0.05) * Math.exp(-((r / 0.2) ** 2)), jet = along > -0.02 ? Math.exp(-((across / (0.09 + 0.3 * along)) ** 2)) * Math.exp(-along * 1.1) : 0, s = wind.side, dx = (rx / r) * near * (1 - s) + wind.jx * jet * s, dy = (ry / r) * near * (1 - s) + wind.jy * jet * s;
      const gust = 0.75 + 0.45 * Math.sin(T * 17 + X * 23 - Y * 9) * Math.sin(T * 11.3 + Y * 31) + 0.25 * Math.sin(T * 41 + X * 60 + Y * 47), f = wind.power * gust * this.give[q]; ax[q] = dx * f; ay[q] = (dy - 0.1 * Math.hypot(dx, dy)) * f; this.out[q * 4 + 2] = Math.max(this.out[q * 4 + 2], Math.min(1, Math.hypot(dx, dy) * wind.power));
    }
    for (let s = 0; s < n; s++) {
      for (let j = 1; j < GY - 1; j++) for (let i = 1; i < GX - 1; i++) { const q = j * GX + i, C = c[q]; vx[q] += DT * (ax[q] - k[q] * x[q] + C * (x[q - 1] + x[q + 1] + x[q - GX] + x[q + GX] - 4 * x[q])); vy[q] += DT * (ay[q] - k[q] * y[q] + C * (y[q - 1] + y[q + 1] + y[q - GX] + y[q + GX] - 4 * y[q])); }
      for (const g of grabs) { const ci = g.u * (GX - 1), cj = g.v * (GY - 1), R = 6.5; for (let j = Math.max(1, Math.ceil(cj - R)); j <= Math.min(GY - 2, cj + R); j++) for (let i = Math.max(1, Math.ceil(ci - R)); i <= Math.min(GX - 2, ci + R); i++) { const d = Math.hypot(i - ci, j - cj) / R; if (d >= 1) continue; const w = (1 - d * d) ** 2 * 9000, q = j * GX + i; vx[q] += DT * (w * (g.dx - x[q]) - w * 0.012 * vx[q]); vy[q] += DT * (w * (g.dy - y[q]) - w * 0.012 * vy[q]); } }
      for (let q = 0; q < N; q++) { const e = 1 - z[q] * DT; vx[q] *= e; vy[q] *= e; x[q] += vx[q] * DT; y[q] += vy[q] * DT; }
    }
    this.blood(dt);
  }
  /** 당기거나 눌린 살에서 피가 빠지고, 놓으면 붉게 돌아온다. */
  private blood(dt: number): void {
    const { x, y, press, red, out, skin } = this; for (let j = 1; j < GY - 1; j++) for (let i = 1; i < GX - 1; i++) { const q = j * GX + i, e = Math.hypot(x[q + 1] - x[q - 1], y[q + 1] - y[q - 1], x[q + GX] - x[q - GX], y[q + GX] - y[q - GX]) * 26 * skin[q], p = Math.min(1, Math.max(0, e - 0.06)); press[q] += (p - press[q]) * Math.min(1, dt * (p > press[q] ? 9 : 3)); red[q] += (press[q] - red[q]) * Math.min(1, dt * (press[q] > red[q] ? 0.9 : 0.35)); }
    for (let q = 0; q < N; q++) { out[q * 4] = x[q]; out[q * 4 + 1] = y[q]; out[q * 4 + 3] = red[q] * 0.9 - press[q] * 0.75; }
  }
  /** 물벼락: 순간적인 충격. */
  kick(u: number, v: number, ix: number, iy: number, R = 7): void { this.rest = 0; const ci = u * (GX - 1), cj = v * (GY - 1); for (let j = 1; j < GY - 1; j++) for (let i = 1; i < GX - 1; i++) { const w = Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (R * R)), q = j * GX + i, g = Math.min(1, this.give[q] / 6 + 0.25); this.vx[q] += ix * w * g; this.vy[q] += iy * w * g; } }
  at(u: number, v: number): [number, number] { const i = Math.max(0, Math.min(GX - 1, Math.round(u * (GX - 1)))), j = Math.max(0, Math.min(GY - 1, Math.round(v * (GY - 1)))), q = j * GX + i; return [this.x[q], this.y[q]]; }
}
