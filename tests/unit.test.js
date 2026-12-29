// node --test tests/unit.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toTM, fromTM, toLocal, toLatLng } from '../src/navigation/geo.js';
import { Buildings } from '../src/navigation/spatial.js';
import { Router, along, steps } from '../src/navigation/route.js';
import { Guide } from '../src/navigation/guide.js';
import { floorName, floorsOf, VisitCheck, visitRecord, encodeCourse, decodeCourse, VISIT } from '../src/shops/rules.js';
import { stampSVG } from '../src/stamps/stamps.js';
const J = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const world = J('data/processed/world.json'), shops = J('data/processed/shops.json').map((s) => ({ ...s, x: s.e, z: -s.n }));
const B = new Buildings(world.buildings), R = new Router(world.graph, B);

test('좌표: PROJ(EPSG:5186) 기준값과 1mm 이내, 왕복 1mm 이내', () => {
  for (const [la, lo, x, y] of J('tests/geo-reference.json')) { const [a, b] = toTM(la, lo); assert.ok(Math.hypot(a - x, b - y) < .001, `${la},${lo}: ${Math.hypot(a - x, b - y)}m`); const q = fromTM(a, b), [c, d] = toTM(q.lat, q.lng); assert.ok(Math.hypot(a - c, b - d) < .001); }
  const p = toLatLng(120, -80), [x, z] = toLocal(p.lat, p.lng); assert.ok(Math.hypot(x - 120, z + 80) < .001);
});
test('건물: 외곽선이 면적을 갖고 층수가 1 이상, 추정 여부가 기록됨', () => { for (const b of B.list) { assert.ok(b.pts.length >= 3 && b.floors >= 1 && b.h > 0, b.id); assert.ok(b.src); } assert.equal(new Set(B.list.map((b) => b.id)).size, B.list.length); });
test('가게: 건물 ID가 있고 출입구가 그 건물 외벽 2m 안', () => { for (const s of shops) { const b = B.byId.get(s.buildingId); assert.ok(b, s.id); const q = B.nearest(s.x, s.z, 5); assert.ok(q && q.d < 2, `${s.id} ${q?.d}`); } });
test('길 데이터: 어떤 보행 구간도 건물을 0.5m 이상 관통하지 않음', () => { const bad = R.E.filter(([a, b]) => B.crosses(...R.N[a], ...R.N[b]) > .5); assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 5))); });
test('길 안내: 가게 사이 모든 경로가 이어지고, 도로 구간은 건물을 지나지 않음', () => {
  for (const a of shops) for (const b of shops) if (a !== b) { const r = R.find([a.x, a.z], [b.x, b.z]); assert.ok(r, `${a.id}→${b.id}`); assert.ok(r.length >= Math.hypot(a.x - b.x, a.z - b.z) - .2); for (let i = 2; i < r.pts.length - 1; i++) assert.ok(B.crosses(...r.pts[i - 1], ...r.pts[i]) < .5, `${a.id}→${b.id} #${i}`); }
});
test('회전: 북쪽으로 가다 동쪽은 오른쪽, 서쪽은 왼쪽', () => { assert.equal(steps([[0, 0], [0, -30], [30, -30]])[0].dir, 'right'); assert.equal(steps([[0, 0], [0, -30], [-30, -30]])[0].dir, 'left'); assert.equal(steps([[0, 0], [0, -60]]).length, 0); });
test('길 안내: 벗어나면 다시 찾고, 도착하면 끝남', () => {
  const g = new Guide(R, { onRoute() {}, onText() {}, onArrive(s) { g.done = s.id; }, voice: () => false }), s = shops.find((x) => x.id === 'cafeyeogi'), f = shops.find((x) => x.id === 'madekey'); assert.ok(g.start(s, [f.x, f.z])); const p = g.route.pts[1]; assert.equal(g.update(p[0], p[1], .1), undefined);
  const q = [p[0] + 60, p[1] + 60]; let r; for (let i = 0; i < 20 && r !== 'reroute'; i++) r = g.update(q[0], q[1], .2); assert.equal(r, 'reroute'); assert.ok(along(g.route.pts, ...q).d < 1); g.update(s.x, s.z, .1); assert.equal(g.done, s.id); assert.equal(g.shop, null);
});
test('층: 지하·지상·미확인 표기', () => { assert.equal(floorName(-1), '지하 1층'); assert.equal(floorName(3), '3층'); assert.equal(floorName(null), '층 미확인'); assert.deepEqual(floorsOf({ floors: 2, basement: 2 }), [-2, -1, 1, 2]); });
test('GPS 방문: 정확도·거리·체류시간을 모두 만족해야 함', () => {
  const s = [{ id: 'a', x: 0, z: 0 }], c = new VisitCheck(), g = (x, acc, t) => ({ x, z: 0, accuracy: acc, time: t }); assert.deepEqual(c.update(g(5, 10, 0), s, 0), []); assert.deepEqual(c.update(g(5, 10, 29000), s, 29000), []); assert.deepEqual(c.update(g(5, 10, 30000), s, 30000), ['a']);
  for (const bad of [g(5, 60, 31000), g(80, 5, 31000), g(5, 5, 31000 - VISIT.fresh - 1), null]) { const d = new VisitCheck(); d.update(g(5, 10, 0), s, 0); assert.deepEqual(d.update(bad, s, 31000), []); assert.equal(d.progress('a', 31000), 0); }
});
test('방문 기록: 다층 건물의 층은 인증하지 않음', () => { const v = visitRecord({}, { floors: 4 }, 12.4, 1); assert.equal(v.floorVerified, false); assert.match(v.note, /층은 GPS로 확인하지 않음/); });
test('공유 코스: 왕복되고 위치·방문시각·닉네임이 들어가지 않음', () => {
  const mine = { id: 'my-1', mine: true, name: '내 가게', lat: 37.43, lng: 127.13, symbol: 'cup', color: '#E39CA6', floor: 2, buildingId: 'b', at: 1700000000000, nick: '비밀' }, h = encodeCourse({ title: '모란 산책', ids: ['madekey', 'my-1'], pos: [1, 2], nick: '비밀' }, [...shops, mine]), raw = Buffer.from(h, 'base64url').toString(); assert.doesNotMatch(raw, /비밀|1700000000000|pos|nick|visit/); const d = decodeCourse(h); assert.equal(d.title, '모란 산책'); assert.equal(d.stops[0], 'madekey'); assert.equal(d.stops[1].n, '내 가게'); assert.equal(decodeCourse('%%%'), null); assert.equal(decodeCourse(Buffer.from('{"t":1}').toString('base64url')), null);
});
test('도장: 가게 이름의 특수문자가 태그로 해석되지 않음', () => assert.doesNotMatch(stampSVG({ id: 'x', name: '<img onerror=1>', symbol: 'cup', color: '#E39CA6', date: '' }, { state: 'visited' }), /<img/));
test('확인되지 않은 가게가 확인됨으로 표시되지 않음', () => { const v = shops.filter((s) => s.verified).map((s) => s.id); assert.deepEqual(v, ['madekey']); });
