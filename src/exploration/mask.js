// 탐험 안개: 지나간 6m 칸을 기록하고 월드 좌표 마스크 텍스처로 그린다. 가상/GPS 기록은 완전히 분리한다.
import * as THREE from 'three';
export const CELL = 6, REVEAL = 17;
export class Explore {
  constructor(half, saved = {}) {
    this.half = half; this.sets = { virtual: new Set(saved.virtual), gps: new Set(saved.gps) }; this.mode = 'virtual';
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 512; this.g = this.cv.getContext('2d'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.flipY = false; this.redraw();
  }
  redraw() { this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 512, 512); this.sets[this.mode].forEach((k) => { const [i, j] = k.split(',').map(Number); this.dab((i + .5) * CELL, (j + .5) * CELL, 1); }); this.tex.needsUpdate = true; }
  dab(x, z, a) { const k = 512 / (2 * this.half), u = (x + this.half) * k, v = (z + this.half) * k, r = REVEAL * k * 1.35, q = this.g.createRadialGradient(u, v, 0, u, v, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.55, `rgba(255,255,255,${a * .8})`); q.addColorStop(1, 'rgba(255,255,255,0)'); this.g.fillStyle = q; this.g.fillRect(u - r, v - r, 2 * r, 2 * r); }
  setMode(m) { this.mode = m; this.redraw(); }
  visit(x, z, mode = this.mode) { // 새 칸이면 true
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL), n = !this.sets[mode].has(k); this.sets[mode].add(k); if (mode === this.mode) { this.dab(x, z, .16); this.tex.needsUpdate = true; } return n;
  }
  area() { return this.sets[this.mode].size * CELL * CELL; }
  save() { return { virtual: [...this.sets.virtual], gps: [...this.sets.gps] }; }
}
