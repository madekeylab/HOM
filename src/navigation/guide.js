// 길 안내: 진행 거리·회전·이탈 재계산·한국어 음성
import { along } from './route.js';
import { floorName } from '../shops/rules.js';
export const m = (d) => (d < 1000 ? `${Math.max(0, Math.round(d / 5) * 5)}m` : `${(d / 1000).toFixed(1)}km`);
export class Guide {
  constructor(router, { onRoute, onText, onArrive, voice }) { Object.assign(this, { router, onRoute, onText, onArrive, voice }); }
  start(shop, from) { this.shop = shop; this.said = new Set(); if (!this.calc(from)) { this.shop = null; return false; } this.say(`${shop.name}까지 ${m(this.route.length)}. 안내를 시작할게요.`); return true; }
  calc(from) { const r = this.router.find(from, [this.shop.x, this.shop.z]); if (!r) return false; this.route = r; this.off = 0; this.said = new Set(); this.onRoute(r); return true; }
  stop() { if (!this.shop) return; this.shop = this.route = null; this.onRoute(null); this.onText(null); globalThis.speechSynthesis?.cancel(); }
  update(x, z, dt, accuracy = 0) {
    if (!this.shop) return; const a = along(this.route.pts, x, z), left = this.route.length - a.at, lim = 11 + Math.min(20, accuracy * .6);
    if (Math.hypot(x - this.shop.x, z - this.shop.z) < 5 + accuracy * .2) { const s = this.shop; this.say(`${s.name} 앞에 도착했어요.${s.floor != null && s.floor !== 1 ? ` 가게는 ${floorName(s.floor)}에 있어요.` : ''}`); this.stop(); this.onArrive(s); return; }
    this.off = a.d > lim ? this.off + dt : 0; if (this.off > 1.5) { this.say('경로를 벗어났어요. 다시 찾을게요.'); if (!this.calc([x, z])) { this.stop(); return 'lost'; } return 'reroute'; }
    const n = this.route.steps.find((s) => s.at > a.at + 1.5), d = n ? n.at - a.at : left;
    if (n) for (const r of [30, 9]) if (d < r && !this.said.has(n.at + ':' + r)) { this.said.add(n.at + ':' + r); if (r === 9 || d > 12) this.say(r === 9 ? n.turn : `${m(d)} 앞에서 ${n.turn}`); break; }
    this.onText({ shop: this.shop, left, next: n ? { d, turn: n.turn, dir: n.dir } : { d: left, turn: '가게 앞까지 곧장 가세요', dir: 'up' }, weak: accuracy > 25 });
  }
  say(t) { this.lastSaid = t; if (!this.voice() || !globalThis.speechSynthesis) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.02; speechSynthesis.cancel(); speechSynthesis.speak(u); }
}
