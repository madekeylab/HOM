// Everything on show is an item: the default hang below, overlaid with what the owner has saved.
import { BAYS, CONSOLE, HERO, GALLERY_WALL, HALL_WALL, TILT, tierY } from './room.js';
const out = [], PI = Math.PI;
const local = (o, x, z) => [o.x + x * Math.cos(o.ry) + z * Math.sin(o.ry), o.z - x * Math.sin(o.ry) + z * Math.cos(o.ry)];
const round = v => Math.round(v * 1000) / 1000;
function add(id, kind, o, x, y, z, rest) { const [px, pz] = local(o, x, z); out.push({ id, kind, x: round(px), y: round(y), z: round(pz), ry: round(o.ry), tilt: 0, s: 1, ...rest }); }
add('hero', 'hero', { x: HERO.x, z: HERO.z, ry: 0 }, 0, .98, 0, { tilt: .62, s: 2.5, name: 'MADEKEY 풀배열' });
for (const b of BAYS) {
  add('p-' + b.art, 'art', b, 0, b.aw > 1.3 ? 2.02 : 1.95, .032, { ref: b.art, w: b.aw, mat: b.aw < 1 ? .07 : 0 });
  add('k-' + b.kb, 'kb', b, 0, CONSOLE.h + .05, .25, { ref: b.kb, tilt: .3, s: 1.5 });
}
const wall = (list, o, w, tiers) => list.forEach((b, i) => b.kb.forEach((m, t) => add('k-' + m, 'kb', o, -(list.length * w) / 2 + w * (i + .5), tierY(t, tiers) + .015, .17, { ref: m, tilt: TILT, s: 1.45 })));
wall(GALLERY_WALL, { x: .1, z: -12.99, ry: 0 }, .95, 3); wall(HALL_WALL, { x: 4.99, z: .1, ry: -PI / 2 }, .92, 2);
// try-out tables
const ta = { x: 1.15, z: -3.0, ry: PI / 2 }, tb = { x: .1, z: -10.0, ry: 0 };
[[ta, 'q1', 'daybreak', 'hhkb', 'sakura'], [tb, 'realforce', 'alice', 'leopold', '60he']].forEach(([t, ...m], n) => m.forEach((id, i) => { const side = i < 2 ? 1 : -1; add(`t${n}-${id}`, 'kb', t, (i % 2 ? 1 : -1) * .6 * side, .757, .27 * side, { ref: id, s: 1.2 }); if (side < 0) out[out.length - 1].ry = round(t.ry + PI); }));
// small prints beside the cat
const g = { x: 4.99, z: -8.05, ry: -PI / 2 }, h = { x: 4.99, z: -12.1, ry: -PI / 2 };
add('p-sun', 'art', g, 0, 2.25, .005, { ref: 'art_sun', w: .6, mat: .05 }); add('p-p1', 'art', g, -.24, 1.6, .005, { ref: 'art_p1', w: .3, mat: .05 }); add('p-p2', 'art', g, .24, 1.6, .005, { ref: 'art_p2', w: .3, mat: .05 }); add('p-p3', 'art', g, 0, 1.14, .005, { ref: 'art_p3', w: .3, mat: .05 });
add('p-three', 'art', h, 0, 2.15, .005, { ref: 'art_three', w: .42, mat: .06 }); add('p-candy', 'art', h, 0, 1.55, .005, { ref: 'art_candy', w: .42, mat: .05 }); add('p-agate', 'art', h, 0, 1.12, .005, { ref: 'art_agate', w: .32, mat: .04 });
add('p-forest', 'art', { x: 4.35, z: -6.99, ry: 0 }, 0, 1.9, .005, { ref: 'art_forest', w: .5, mat: .05 });
export const DEFAULTS = out;
