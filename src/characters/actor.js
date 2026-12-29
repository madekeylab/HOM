import * as THREE from 'three';
import { clay } from '../world/materials.js';
const LOOP = new Set(['idle', 'walk', 'run', 'follow', 'wait']);
export class Actor {
  constructor(gltf) {
    this.root = gltf.scene; this.mixer = new THREE.AnimationMixer(this.root); this.acts = {}; const mat = clay({ rough: .72 });
    this.root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; o.frustumCulled = false; } });
    for (const c of gltf.animations) { const a = this.acts[c.name] = this.mixer.clipAction(c); if (!LOOP.has(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = false; } }
    this.base = 'idle'; this.acts.idle.play(); this.shot = null; this.mixer.addEventListener('finished', (e) => { if (e.action === this.shot) this.end(); });
  }
  loop(n, speed = 1) { const a = this.acts[n]; a.timeScale = speed; if (n === this.base) return; if (!this.shot) { this.acts[this.base].fadeOut(.18); a.reset().fadeIn(.18).play(); } this.base = n; }
  play(n) { if (this.shot && this.shot !== this.acts[n]) this.shot.fadeOut(.1); this.acts[this.base].fadeOut(.12); this.shot = this.acts[n].reset().fadeIn(.1).play(); this.shotName = n; }
  end() { const s = this.shot; this.shot = null; this.shotName = null; s.fadeOut(.15); this.acts[this.base].reset().fadeIn(.15).play(); }
  get busy() { return this.shotName && !this.shotName.startsWith('turn'); }
}
