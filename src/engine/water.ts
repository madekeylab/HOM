/**
 * 물: 날아가는 물방울(세계 좌표)과, 몸에 붙어 흐르는 방울(사진 좌표). 붙은 방울은 무거워야 흐르고, 만나면 합쳐지고, 지나간 길을 적신다.
 * 좌표: X = u, Y = 1.5 v (사진 폭 단위, 아래로 +).
 */
import { at, type Person } from './assets.ts';
export const WW = 128, WH = 192, MAXD = 1600, MAXF = 900; const CELL = 0.012, CX = Math.ceil(1 / CELL), CY = Math.ceil(1.5 / CELL);
interface Fly { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; /** 맞을 곳에 닿기까지, 초. 음수면 튄 물 */ life: number; hit: boolean }
interface Drop { x: number; y: number; r: number; v: number; seed: number; /** 자라는 중인 땀 */ grow: number }
export class Water {
  readonly wet = new Uint8Array(WW * WH); private readonly w = new Float32Array(WW * WH); readonly drops: Drop[] = []; readonly fly: Fly[] = []; person: Person | null = null; /** 이번 프레임에 얼굴·몸에 닿은 수 */ hits = 0; faceHits = 0; private pourAcc = 0; private sweat = 0; private wetLevel = 0;
  clear(): void { this.w.fill(0); this.wet.fill(0); this.drops.length = 0; this.fly.length = 0; }
  get soaked(): number { return this.wetLevel; }
  /** 물컵 한 잔을 (u, v)에 던진다. */
  splash(u: number, v: number): void { const X = u, Y = v * 1.5; for (let i = 0; i < 330 && this.fly.length < MAXF; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()), s = 0.17 * q, tx = X + Math.cos(a) * s * 1.25, ty = Y + Math.sin(a) * s, T = 0.2 + Math.random() * 0.2 + q * 0.03, x0 = X + 0.34 + Math.random() * 0.1, y0 = Y + 0.62 + Math.random() * 0.12, z0 = 1.05; this.fly.push({ x: x0, y: y0, z: z0, vx: (tx - x0) / T, vy: (ty - y0) / T - 0.5 * 3 * T, vz: -z0 / T, r: 0.0055 + Math.random() ** 2.5 * 0.013, life: T, hit: true }); } }
  /** 머리 위에서 붓기 */
  pour(dt: number, u: number): void { const p = this.person; if (!p) return; this.pourAcc += dt * 420; const Y = p.info.top * 1.5; while (this.pourAcc > 1) { this.pourAcc--; if (this.fly.length >= MAXF) continue; const s = (Math.random() + Math.random() - 1) * 0.055, T = 0.17 + Math.random() * 0.05; this.fly.push({ x: u + s, y: Y - 0.24, z: 0.08, vx: s * 1.4, vy: (0.25 + Math.random() * 0.03) / T, vz: 0, r: 0.0095 + Math.random() * 0.007, life: T, hit: true }); } }
  private add(x: number, y: number, r: number): void { if (this.drops.length >= MAXD) { const k = (Math.random() * this.drops.length) | 0; if (this.drops[k].r > r) return; this.drops[k] = this.drops[this.drops.length - 1]; this.drops.pop(); } this.drops.push({ x, y, r, v: 0, seed: Math.random() * 100, grow: 0 }); }
  private soak(x: number, y: number, r: number, a: number): void { const ci = x * WW, cj = (y / 1.5) * WH, R = Math.max(1, r * WW), i0 = Math.max(0, Math.floor(ci - R)), i1 = Math.min(WW - 1, Math.ceil(ci + R)), j0 = Math.max(0, Math.floor(cj - R)), j1 = Math.min(WH - 1, Math.ceil(cj + R)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = ((i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2) / (R * R); if (d < 1) { const q = j * WW + i; this.w[q] = Math.min(1, this.w[q] + a * (1 - d)); } } }
  step(dt: number, temp: number, melt: number, wind: { x: number; y: number; power: number } | null): void {
    const p = this.person; this.hits = this.faceHits = 0; if (!p) return; const { m } = p, g = 3;
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vy += g * dt; f.life -= dt; let gone = f.y > 1.9 || f.life < -1.1;
      if (f.hit && f.life <= 0) {
        f.hit = false; const u = f.x, v = f.y / 1.5; if (u > 0 && u < 1 && v > -0.06 && v < 1 && at(m.alpha, u, Math.max(0, v)) > 0.5) {
          this.hits++; if (at(m.grab, u, v) > 0.4) this.faceHits++; const r = f.r * (0.32 + Math.random() * 0.3); this.add(u, f.y, r); if (Math.random() < 0.6) this.add(u + (Math.random() - 0.5) * 0.04, f.y + (Math.random() - 0.5) * 0.04, 0.0012 + Math.random() * 0.0016); this.soak(u, f.y, 0.028, 0.4);
          if (Math.random() < 0.5) { const a = Math.random() * 6.283, s = 0.25 + Math.random() * 0.7; f.vx = Math.cos(a) * s; f.vy = Math.sin(a) * s * 0.7 - 0.45; f.vz = 0.2 + Math.random() * 0.5; f.r *= 0.42; } else gone = true;
        } else f.vz *= 0.5;
      }
      if (gone) { this.fly[i] = this.fly[this.fly.length - 1]; this.fly.pop(); }
    }
    /* 땀 */ const heat = Math.max(0, Math.min(1, (temp - 31) / 12)); this.sweat += dt * heat * 26; while (this.sweat > 1) { this.sweat--; for (let k = 0; k < 8; k++) { const u = p.info.nose[0] + (Math.random() - 0.5) * p.info.faceW * 1.1, v = p.info.top + Math.random() * (p.info.chin[1] - p.info.top); if (at(m.grab, u, v) > 0.7 && at(m.skin, u, v) > 0.6 && Math.random() < 0.35 + 1.5 * Math.max(0, p.info.brow[1] - v) / p.info.faceW) { this.add(u, v * 1.5, 0.0006); const d = this.drops[this.drops.length - 1]; d.grow = 0.0009 + Math.random() ** 3 * 0.0035; break; } } }
    /* 몸의 방울: 칸에 담아 이웃을 찾는다 */ const head = new Int32Array(CX * CY).fill(-1), next = new Int32Array(this.drops.length), dry = 0.00005 + 0.00022 * Math.max(0, (temp - 21) / 24), cell = (x: number, y: number): number => Math.max(0, Math.min(CY - 1, (y / CELL) | 0)) * CX + Math.max(0, Math.min(CX - 1, (x / CELL) | 0));
    this.drops.forEach((d, i) => { const c = cell(d.x, d.y); next[i] = head[c]; head[c] = i; }); const n0 = this.drops.length;
    for (let i = 0; i < n0; i++) {
      const d = this.drops[i]; if (d.r <= 0) continue; const u = d.x, v = d.y / 1.5, skin = at(m.skin, u, v), hair = at(m.hair, u, v), cloth = Math.max(0, 1 - skin - hair);
      if (d.grow > 0) { d.r += d.grow * dt * 0.22; if (d.r > d.grow) d.grow = 0; } else d.r -= dt * (dry + cloth * 0.0007 + hair * 0.0003); /* 옷과 머리는 물을 먹는다 */
      const limit = 0.0036 + 0.0012 * Math.sin(d.seed * 7); let push = d.r > limit ? Math.min(0.55, (d.r - limit) * 95) * (skin + hair * 0.6 + cloth * 0.15) : 0, side = 0;
      if (wind) { const rx = d.x - wind.x, ry = d.y - wind.y, q = Math.hypot(rx, ry), w = wind.power * Math.exp(-((q / 0.16) ** 2)); if (w > 0.02) { d.r -= dt * w * 0.0016; side = (rx / (q + 0.01)) * w * 0.16; push += (ry / (q + 0.01)) * w * 0.12; } }
      d.v += (push - d.v) * Math.min(1, dt * 7);
      if (Math.abs(d.v) > 0.002 || side) {
        const s = d.v * dt; d.x += side * dt + s * 0.45 * Math.sin(d.seed + d.y * 55 + Math.sin(d.y * 140 + d.seed)); d.y += s; if (d.v > 0.02) { d.r -= s * 0.0055; this.soak(d.x, d.y, 0.009, dt * 5); if (Math.random() < s * 45 && this.drops.length < MAXD - 50) this.add(d.x + (Math.random() - 0.5) * 0.002, d.y - d.r * 1.8, d.r * (0.22 + Math.random() * 0.25)); }
        const V = d.y / 1.5; if (V >= 0.995 || at(m.alpha, d.x, V) < 0.45) { if (V < 0.99 && this.fly.length < MAXF) this.fly.push({ x: d.x, y: d.y, z: 0, vx: 0, vy: 0.1, vz: 0, r: d.r * 1.5, life: 0, hit: false }); d.r = 0; continue; }
      }
      /* 합쳐지기 */ const ci = (d.x / CELL) | 0, cj = (d.y / CELL) | 0; for (let b = cj - 1; b <= cj + 1; b++) for (let a = ci - 1; a <= ci + 1; a++) { if (a < 0 || b < 0 || a >= CX || b >= CY) continue; for (let k = head[b * CX + a]; k >= 0; k = next[k]) { if (k === i) continue; const o = this.drops[k]; if (o.r <= 0 || o.r > d.r) continue; const q = Math.hypot(o.x - d.x, o.y - d.y); if (q < (d.r + o.r) * 0.72) { const t = o.r ** 3 / (d.r ** 3 + o.r ** 3); d.x += (o.x - d.x) * t; d.y += (o.y - d.y) * t; d.r = Math.min(0.0105, Math.cbrt(d.r ** 3 + o.r ** 3)); o.r = 0; } } }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) if (this.drops[i].r < 0.0005) { this.drops[i] = this.drops[this.drops.length - 1]; this.drops.pop(); }
    /* 젖은 자국이 마른다; 녹는 눈은 적신다 */ const e = Math.exp(-dt * (0.012 + 0.05 * Math.max(0, (temp - 21) / 24))); let sum = 0;
    for (let j = 0; j < WH; j++) for (let i = 0; i < WW; i++) { const q = j * WW + i; let a = this.w[q] * e; if (melt > 0) a = Math.min(0.75, Math.max(a, a + dt * melt * 0.12 * (1 - j / WH))); if (wind) { const r = ((i + 0.5) / WW - wind.x) ** 2 + (((j + 0.5) / WH) * 1.5 - wind.y) ** 2; a *= 1 - Math.min(0.9, dt * 0.55 * wind.power * Math.exp(-r / 0.022)); } this.w[q] = a; sum += a; this.wet[q] = a * 255; }
    this.wetLevel = sum / (WW * WH);
  }
}
