// 가게별 벡터 도장. 심볼(48×48 선화) + 테두리 모양 + 가게 색 + 상호로 만든다.
export const symbolPaths = {};
Object.assign(symbolPaths, {
  keycap: ['M10 36 L14 14 Q15 10 19 10 H29 Q33 10 34 14 L38 36 Q39 40 34 40 H14 Q9 40 10 36Z', 'M17 14 Q18 28 15 32 H33 Q30 28 31 14', 'M24 27 C20 23 18 21 20 18.500 C22 16.500 24 19 24 20 C24 19 26 16.500 28 18.500 C30 21 28 23 24 27Z'],
  pepper: ['M30 13 C40 20 34 38 11 40 C22 35 20 27 21 20 C22 13 27 11 30 13Z', 'M29 13 C29 9 32 7 36 8', 'M26 18 C27 24 25 29 21 33'],
  grill: ['M8 22 H40 C40 31 34 35 24 35 C14 35 8 31 8 22Z', 'M16 35 L12 42', 'M32 35 L36 42', 'M16 17 C13 14 19 12 16 8', 'M24 17 C21 14 27 12 24 8', 'M32 17 C29 14 35 12 32 8', 'M14 27 H34'],
  wine: ['M15 8 H33 C34 20 31 26 24 26 C17 26 14 20 15 8Z', 'M24 26 V39', 'M16 40 H32', 'M15.500 16 C20 13 27 19 32.500 16'],
  curry: ['M6 26 H42 C41 35 34 39 24 39 C14 39 7 35 6 26Z', 'M11 26 C11 18 17 15 23 17 V26', 'M23 21 C28 17 36 19 37 26', 'M29 22 L31 24', 'M17 11 C15 9 19 8 17 5'],
  cup: ['M10 18 H33 V28 C33 35 29 38 21.500 38 C14 38 10 35 10 28Z', 'M33 21 C41 19 41 31 33 30', 'M17 13 C14 10 20 9 17 5', 'M26 13 C23 10 29 9 26 5', 'M8 42 H35'],
  bowl: ['M7 23 H41 C40 33 34 38 24 38 C14 38 8 33 7 23Z', 'M17 41 H31', 'M13 23 C15 16 21 16 23 23', 'M25 23 C26 17 33 17 35 23', 'M29 17 L40 6', 'M33 18 L43 9'],
  jar: ['M18 9 H30', 'M19 9 C19 14 10 17 10 27 C10 36 16 40 24 40 C32 40 38 36 38 27 C38 17 29 14 29 9', 'M12 22 H36', 'M24 26 C20 31 21 35 24 35 C27 35 28 31 24 26Z'],
  drip: ['M12 9 H36 L29 21 H19Z', 'M24 21 V26', 'M15 27 H33 L35 37 C35 40 33 41 31 41 H17 C15 41 13 40 13 37Z', 'M15 34 H33', 'M36 11 C42 11 41 17 34 16'],
  flower: ['M24 17 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', 'M24 13 C20 5 28 5 24 13', 'M28 16 C36 11 38 19 28 18', 'M26 21 C33 27 25 31 24 21', 'M22 21 C16 29 11 23 20 19', 'M20 16 C11 16 14 8 21 14', 'M24 27 V42', 'M24 37 C17 37 15 33 15 31 C20 30 24 33 24 37', 'M24 40 C30 39 33 36 33 33 C28 33 25 36 24 40'],
  leaf: ['M10 38 C8 20 20 9 39 9 C40 28 30 40 14 35', 'M10 40 C16 29 22 23 30 18', 'M19 28 L18 20', 'M22 25 L31 26'],
  moon: ['M31 8 C18 9 12 20 16 30 C19 38 30 42 38 34 C27 35 20 22 31 8Z', 'M36 14 V20', 'M33 17 H39', 'M10 13 L10 13.100', 'M40 27 L40 27.100'],
  book: ['M24 13 C19 9 12 9 7 11 V37 C12 35 19 35 24 39 C29 35 36 35 41 37 V11 C36 9 29 9 24 13Z', 'M24 13 V39', 'M12 18 C15 17 17 17 19 18', 'M29 18 C31 17 33 17 36 18'],
  gift: ['M9 19 H39 V26 H9Z', 'M12 26 V40 H36 V26', 'M24 19 V40', 'M24 19 C14 19 13 9 19 9 C23 9 24 15 24 19 C24 15 25 9 29 9 C35 9 34 19 24 19'],
  cake: ['M9 27 C9 23 12 21 24 21 C36 21 39 23 39 27 V39 H9Z', 'M9 28 C12 33 15 33 17 28 C19 33 23 33 24 28 C26 33 30 33 31 28 C33 33 37 33 39 28', 'M24 21 V14', 'M24 11 C22 9 24 7 24 5 C25 7 27 9 24 11'],
  star: ['M24 7 L29 18 L41 19.500 L32 28 L34.500 40 L24 34 L13.500 40 L16 28 L7 19.500 L19 18Z'],
  scissors: ['M14 34 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', 'M34 34 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', 'M17 30 L32 8', 'M31 30 L16 8'],
  music: ['M17 35 V12 L36 8 V31', 'M17 18 L36 14', 'M17 35 m-7 0 a3.500 3 0 1 0 7 0 a3.500 3 0 1 0 -7 0', 'M36 31 m-7 0 a3.500 3 0 1 0 7 0 a3.500 3 0 1 0 -7 0'],
  camera: ['M7 16 H15 L18 11 H30 L33 16 H41 V37 H7Z', 'M24 26 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0', 'M35 21 L36 21'],
  house: ['M8 22 L24 9 L40 22', 'M12 20 V39 H36 V20', 'M20 39 V28 H28 V39'],
});
export const SYMBOLS = { keycap: '키캡', cup: '커피잔', drip: '드리퍼', cake: '케이크', bowl: '그릇', curry: '카레', grill: '불판', pepper: '고추', wine: '와인잔', jar: '술항아리', flower: '꽃', leaf: '잎', book: '책', gift: '선물', scissors: '가위', camera: '카메라', music: '음악', moon: '달', star: '별', house: '집' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const wave = (n, r, a) => { let d = ''; for (let i = 0; i <= 120; i++) { const t = i / 120 * Math.PI * 2, q = r + a * Math.cos(n * t); d += (i ? 'L' : 'M') + (60 + q * Math.sin(t)).toFixed(1) + ' ' + (60 - q * Math.cos(t)).toFixed(1); } return d + 'Z'; };
const FRAMES = [() => wave(16, 53, 2.4), () => wave(8, 52, 3.5), () => 'M60 6 A54 54 0 1 1 59.900 6Z', () => 'M22 8 H98 Q112 8 112 22 V98 Q112 112 98 112 H22 Q8 112 8 98 V22 Q8 8 22 8Z', () => wave(6, 51.500, 3), () => wave(4, 52, 4)];
export function stampSVG(shop, { state = 'none', size = 112 } = {}) {   // none 미발견 · found 가상 발견(연필 스케치) · visited 실제 방문(잉크)
  const h = hash(shop.id), F = FRAMES[h % FRAMES.length](), c = state === 'visited' ? shop.color : state === 'found' ? '#9A8A7C' : '#CFC3B4', rot = (h % 13) - 6, fs = Math.min(13, 92 / [...shop.name].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1 : .62), 0)), id = 'r' + h.toString(36) + state;
  const sym = (symbolPaths[shop.symbol] || symbolPaths.house).map((d) => `<path d="${d}"/>`).join(''), dash = state === 'found' ? 'stroke-dasharray="3 3"' : '';
  return `<svg class="stamp ${state}" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${esc(shop.name)} 도장"><defs><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${h % 90}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.4 2.65"/><feComposite in="SourceGraphic" operator="in"/></filter></defs>
  <g transform="rotate(${rot} 60 60)" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" ${state === 'visited' ? `filter="url(#${id})"` : ''}>${state === 'none' ? `<path d="${F}" stroke-width="2.500" stroke-dasharray="4 5"/><text x="60" y="74" text-anchor="middle" font-size="40" fill="${c}" stroke="none" font-family="Jua,sans-serif">?</text>` :
    `<path d="${F}" stroke-width="3.600" ${dash}/><path d="${F}" stroke-width="1.300" transform="translate(6 6) scale(.9)" ${dash}/><g transform="translate(33 ${state === 'visited' ? 19 : 21}) scale(1.120)" stroke-width="2.700">${sym}</g><text x="60" y="89" text-anchor="middle" font-size="${fs.toFixed(1)}" fill="${c}" stroke="none" font-family="Jua,sans-serif">${esc(shop.name)}</text>${shop.date ? `<text x="60" y="100" text-anchor="middle" font-size="7.500" fill="${c}" stroke="none" font-family="Jua,sans-serif">${esc(shop.date)}</text>` : ''}`}</g></svg>`;
}
