// 위경도 ↔ 게임 좌표. EPSG:5186(GRS80, 원점 38°N 127°E, 200000/600000)을 거친다. 1 단위 = 1 m, x 동쪽, z 남쪽.
// 위경도에 상수를 곱해 늘리는 근사식을 쓰지 않는다. (Krüger 급수, 오차 < 0.01 mm)
export const CENTER = { lat: 37.4308875, lng: 127.131921875 };
const a = 6378137, f = 1 / 298.257222101, n = f / (2 - f), n2 = n * n, n3 = n2 * n, e = Math.sqrt(f * (2 - f));
const A = a / (1 + n) * (1 + n2 / 4 + n2 * n2 / 64), RAD = Math.PI / 180;
const al = [n / 2 - 2 * n2 / 3 + 5 * n3 / 16, 13 * n2 / 48 - 3 * n3 / 5, 61 * n3 / 240];
const be = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96, n2 / 48 + n3 / 15, 17 * n3 / 480];
const conf = (phi) => Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
const M0 = (() => { const x = Math.atan(conf(38 * RAD)); return A * (x + al.reduce((s, c, i) => s + c * Math.sin(2 * (i + 1) * x), 0)); })();
export function toTM(lat, lng) {
  const t = conf(lat * RAD), l = (lng - 127) * RAD, xi = Math.atan2(t, Math.cos(l)), et = Math.atanh(Math.sin(l) / Math.hypot(1, t));
  let N = xi, E = et; al.forEach((c, i) => { const k = 2 * (i + 1); N += c * Math.sin(k * xi) * Math.cosh(k * et); E += c * Math.cos(k * xi) * Math.sinh(k * et); });
  return [200000 + A * E, 600000 + A * N - M0];
}
export function fromTM(x, y) {
  const xi = (y - 600000 + M0) / A, et = (x - 200000) / A; let X = xi, H = et;
  be.forEach((c, i) => { const k = 2 * (i + 1); X -= c * Math.sin(k * xi) * Math.cosh(k * et); H -= c * Math.cos(k * xi) * Math.sinh(k * et); });
  const tp = Math.sin(X) / Math.hypot(Math.sinh(H), Math.cos(X)); let phi = Math.atan(tp);
  for (let i = 0; i < 6; i++) { const tc = conf(phi), d = (tp - tc) / Math.hypot(1, tc); const s = Math.sin(phi); phi += d * (1 - e * e * s * s) / ((1 - e * e) / Math.cos(phi)); }
  return { lat: phi / RAD, lng: 127 + Math.atan2(Math.sinh(H), Math.cos(X)) / RAD };
}
const O = toTM(CENTER.lat, CENTER.lng);
export const toLocal = (lat, lng) => { const [x, y] = toTM(lat, lng); return [x - O[0], O[1] - y]; };
export const toLatLng = (x, z) => fromTM(x + O[0], O[1] - z);
