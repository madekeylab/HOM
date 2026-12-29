// 발견·방문 규칙(화면과 분리해 테스트한다)
export const CATS = { cafe: '카페', food: '음식', bar: '주점', craft: '공방', goods: '소품', life: '생활' };
export const FIND_R = 18, HINT_R = 60;
export const VISIT = { radius: 20, accuracy: 20, dwell: 30000, fresh: 12000 };
export const floorName = (f) => (f == null ? '층 미확인' : f < 0 ? `지하 ${-f}층` : `${f}층`);
export const floorsOf = (b) => [...Array.from({ length: b.basement || 0 }, (_, i) => -(b.basement - i)), ...Array.from({ length: b.floors }, (_, i) => i + 1)];
// GPS 방문 확인: 정확도 20m 이내 신호로 출입구 20m 안에 30초 머물러야 한다. 층은 GPS로 인증하지 않는다.
export class VisitCheck {
  constructor() { this.since = new Map(); }
  update(gps, shops, now) {
    const ok = [], good = gps && gps.accuracy <= VISIT.accuracy && now - gps.time < VISIT.fresh;
    for (const s of shops) { if (!good || Math.hypot(s.x - gps.x, s.z - gps.z) > VISIT.radius) { this.since.delete(s.id); continue; } if (!this.since.has(s.id)) this.since.set(s.id, now); if (now - this.since.get(s.id) >= VISIT.dwell) ok.push(s.id); }
    return ok;
  }
  progress(id, now) { return this.since.has(id) ? Math.min(1, (now - this.since.get(id)) / VISIT.dwell) : 0; }
}
export const visitRecord = (shop, building, acc, now) => ({ at: now, by: 'gps', accuracy: Math.round(acc), floorVerified: false, note: building && building.floors > 1 ? '건물 근처 방문까지만 확인 (층은 GPS로 확인하지 않음)' : '가게 근처 방문 확인' });
// 공유 코스에는 제목·가게만 담는다. GPS·이동 기록·방문 시각은 넣지 않는다.
export const encodeCourse = (c, shops) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ t: c.title.slice(0, 40), s: c.ids.map((id) => { const s = shops.find((x) => x.id === id); return s.mine ? { n: s.name, a: +s.lat.toFixed(6), o: +s.lng.toFixed(6), y: s.symbol, c: s.color, f: s.floor, b: s.buildingId } : id; }) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decodeCourse(h) { try { const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); if (typeof d.t !== 'string' || !Array.isArray(d.s) || d.s.length > 20) return null; return { title: d.t.slice(0, 40), stops: d.s.filter((x) => typeof x === 'string' || (x && typeof x.n === 'string' && Number.isFinite(x.a) && Number.isFinite(x.o))) }; } catch { return null; } }
