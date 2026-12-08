/* 메이드키 — 상품·견적 기준 데이터
   가격은 예시 기준가이며 실제 견적은 상담 후 확정됩니다. */
window.MK = window.MK || {};

MK.CONFIG = {
  // 의뢰 접수를 받을 서버 주소. 비워두면 브라우저(localStorage)에만 저장됩니다.
  // 예: 'https://api.madekey.kr/requests'  (POST JSON)
  submitEndpoint: '',
  keycapMM: 18,          // 키캡 인쇄 한 변 (mm)
  printDPI: 300,
  shop: { name: '메이드키', phone: '02-555-0142', hours: '평일 10:00–19:00' }
};

/* ── 키보드 배열 ───────────────────────────────────────────
   토큰 문법:  "1" 일반키(1u) · "1m" 모디파이어 · "1e" 포인트(Esc/Enter)
              "1m:2" 세로 2u · "_0.5" 가로 간격 · "@18.5" x 좌표 지정 */
(function () {
  const r = (n, t) => Array(n).fill(t).join(' ');
  const N1 = r(13, '1') + ' 2m';
  const N2 = '1.5m ' + r(12, '1') + ' 1.5';
  const N3 = '1.75m ' + r(11, '1') + ' 2.25e';
  const N4 = '2.25m ' + r(10, '1') + ' 2.75m';
  const N5 = r(3, '1.25m') + ' 6.25m ' + r(4, '1.25m');
  const FROW = '1e _1 ' + r(4, '1m') + ' _0.5 ' + r(4, '1') + ' _0.5 ' + r(4, '1m');
  const NAV3 = ' _0.25 1m 1m 1m';
  const tkl = [
    { y: 0, k: FROW + NAV3 },
    { y: 1.25, k: N1 + NAV3 },
    { y: 2.25, k: N2 + NAV3 },
    { y: 3.25, k: N3 },
    { y: 4.25, k: N4 + ' _1.25 1m' },
    { y: 5.25, k: N5 + NAV3 }
  ];
  const pad = ['', '@18.5 1m 1m 1m 1m', '@18.5 1 1 1 1m:2', '@18.5 1 1 1', '@18.5 1 1 1 1e:2', '@18.5 2 1'];
  const full = tkl.map((row, i) => ({ y: row.y, k: (row.k + ' ' + pad[i]).trim() }));
  const full108 = full.map((row, i) => i === 0 ? { y: 0, k: row.k + ' @18.5 1m 1m 1m 1m' } : row);

  MK.LAYOUTS = {
    '60': {
      name: '60%', keys: 61, base: 89000, note: '방향키·F열 없는 미니멀 배열',
      rows: [
        { y: 0, k: N1.replace(/^1/, '1e') }, { y: 1, k: N2 }, { y: 2, k: N3 }, { y: 3, k: N4 }, { y: 4, k: N5 }
      ]
    },
    '65': {
      name: '65%', keys: 68, base: 99000, note: '60% + 방향키, 가장 인기 있는 배열',
      rows: [
        { y: 0, k: N1.replace(/^1/, '1e') + ' 1m' },
        { y: 1, k: N2 + ' 1m' },
        { y: 2, k: N3 + ' 1m' },
        { y: 3, k: '2.25m ' + r(10, '1') + ' 1.75m 1m 1m' },
        { y: 4, k: r(3, '1.25m') + ' 6.25m ' + r(6, '1m') }
      ]
    },
    '75': {
      name: '75%', keys: 84, base: 119000, note: 'F열까지 담은 컴팩트 배열',
      rows: [
        { y: 0, k: '1e ' + r(15, '1m') },
        { y: 1.15, k: N1 + ' 1m' },
        { y: 2.15, k: N2 + ' 1m' },
        { y: 3.15, k: N3 + ' 1m' },
        { y: 4.15, k: '2.25m ' + r(10, '1') + ' 1.75m 1m 1m' },
        { y: 5.15, k: r(3, '1.25m') + ' 6.25m ' + r(6, '1m') }
      ]
    },
    '87': { name: '87키 (TKL)', keys: 87, base: 129000, note: '텐키리스, 표준 배열에서 숫자패드만 제외', rows: tkl },
    '104': { name: '104키 (풀배열)', keys: 104, base: 149000, note: '숫자패드 포함 풀배열', rows: full },
    '108': { name: '108키 (한국형 풀배열)', keys: 108, base: 159000, note: '풀배열 + 멀티미디어 4키', rows: full108 }
  };

  MK.parseLayout = function (id) {
    const L = MK.LAYOUTS[id];
    const keys = [];
    let maxX = 0, maxY = 0;
    L.rows.forEach(row => {
      let x = 0;
      row.k.split(/\s+/).filter(Boolean).forEach(tok => {
        if (tok[0] === '_') { x += parseFloat(tok.slice(1)); return; }
        if (tok[0] === '@') { x = parseFloat(tok.slice(1)); return; }
        const m = tok.match(/^([\d.]+)([me]?)(?::([\d.]+))?$/);
        const w = parseFloat(m[1]), h = m[3] ? parseFloat(m[3]) : 1;
        keys.push({ x, y: row.y, w, h, role: m[2] === 'e' ? 'accent' : m[2] === 'm' ? 'mod' : 'alpha' });
        x += w;
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, row.y + h);
      });
    });
    return { keys, width: maxX, height: maxY };
  };
})();

MK.MATERIALS = [
  { id: 'aluminum', name: '알루미늄', desc: 'CNC 가공 · 아노다이징', price: 80000, metal: 0.85, rough: 0.32 },
  { id: 'plastic', name: '플라스틱', desc: '사출 ABS · 가볍고 경쾌한 타건음', price: 0, metal: 0.0, rough: 0.55 }
];

MK.CASE_COLORS = [
  { id: 'silver', name: '실버', hex: '#c9ccd3' },
  { id: 'space', name: '스페이스 그레이', hex: '#4a4d55' },
  { id: 'black', name: '블랙', hex: '#1d1e22' },
  { id: 'cobalt', name: '코발트', hex: '#2b46e6' },
  { id: 'coral', name: '코랄', hex: '#ff6b4a' },
  { id: 'mint', name: '민트', hex: '#9fe0c9' }
];

MK.SWITCHES = [
  { id: 'gat-yellow', name: 'Gateron Yellow Pro', type: '리니어', force: 50, travel: 4.0, price: 350, stem: '#ffd23f', sound: '부드럽고 조용함' },
  { id: 'mx-red', name: 'Cherry MX Red', type: '리니어', force: 45, travel: 4.0, price: 600, stem: '#e5322d', sound: '가볍고 매끄러움' },
  { id: 'silent-red', name: '저소음 적축', type: '리니어', force: 45, travel: 3.7, price: 700, stem: '#ff7c9c', sound: '사무실용 저소음' },
  { id: 'mx-brown', name: 'Cherry MX Brown', type: '택타일', force: 55, travel: 4.0, price: 600, stem: '#7a4b2a', sound: '은은한 걸림' },
  { id: 'boba-u4t', name: 'Boba U4T', type: '택타일', force: 62, travel: 4.0, price: 900, stem: '#2b2b2b', sound: '묵직한 도각 소리' },
  { id: 'mx-blue', name: 'Cherry MX Blue', type: '클릭', force: 60, travel: 4.0, price: 600, stem: '#2f7bf5', sound: '찰칵 경쾌한 클릭음' },
  { id: 'box-jade', name: 'Kailh Box Jade', type: '클릭', force: 50, travel: 3.6, price: 650, stem: '#18a873', sound: '선명한 클릭바' },
  { id: 'milky', name: 'Gateron Milky Yellow', type: '리니어', force: 50, travel: 4.0, price: 250, stem: '#f3e7a6', sound: '가성비 리니어' }
];

MK.KEYCAP_SETS = [
  { id: 'milk', name: '밀크 PBT', profile: 'Cherry', price: 59000, alpha: '#f4f2ec', mod: '#c7cad2', accent: '#1f3dff' },
  { id: 'midnight', name: '미드나잇 PBT', profile: 'Cherry', price: 59000, alpha: '#2b2e36', mod: '#1a1c21', accent: '#ff5b3a' },
  { id: 'soda', name: '파스텔 소다', profile: 'XDA', price: 49000, alpha: '#e7f1ff', mod: '#b9d6ff', accent: '#ff9ec4' },
  { id: 'matcha', name: '말차 라떼', profile: 'MDA', price: 55000, alpha: '#eaeedc', mod: '#7f9c66', accent: '#35422c' },
  { id: 'retro', name: '레트로 베이지', profile: 'SA', price: 89000, alpha: '#e9e0c9', mod: '#a9a497', accent: '#d2412f' },
  { id: 'jelly', name: '젤리 반투명', profile: 'OEM', price: 45000, alpha: '#bfe3ff', mod: '#8ec8f5', accent: '#ff7aa8', clear: true }
];

MK.KB_EXTRAS = [
  { id: 'lube', name: '스위치 윤활', price: 40000 },
  { id: 'foam', name: '흡음재 3중 보강', price: 15000 },
  { id: 'stab', name: '스테빌라이저 튜닝', price: 20000 },
  { id: 'wireless', name: '블루투스 무선 모듈', price: 35000 }
];

MK.CAP_BASES = [
  { id: 'white', name: '화이트 PBT', hex: '#f6f5f1' },
  { id: 'black', name: '블랙 PBT', hex: '#24262c' },
  { id: 'clear', name: '반투명', hex: '#d8ecff', clear: true }
];

MK.STYLES = [
  { id: 'original', name: '원본' },
  { id: 'real', name: '실사' },
  { id: 'anime', name: '애니메이션' },
  { id: 'sketch', name: '스케치' },
  { id: 'cute', name: '귀여운 캐릭터' }
];

/* 키캡 제작 단가 (1개 기준, 수량 할인) */
MK.keycapPrice = function (qty, baseId) {
  const unit = baseId === 'clear' ? 9000 : 7000;
  const rate = qty >= 50 ? 0.7 : qty >= 20 ? 0.8 : qty >= 10 ? 0.9 : 1;
  return { unit: Math.round(unit * rate / 100) * 100, total: Math.round(unit * rate / 100) * 100 * qty, rate };
};

/* ── 수리 견적 ───────────────────────────────────────────── */
MK.REPAIR_TYPES = [
  { id: 'mech', name: '기계식', mult: 1 },
  { id: 'membrane', name: '멤브레인', mult: 0.8 },
  { id: 'ec', name: '무접점', mult: 1.35 },
  { id: 'laptop', name: '노트북 키보드', mult: 1.2 }
];

MK.SYMPTOMS = [
  { id: 'dead', name: '일부 키 입력 안 됨', perKey: true, min: 8000, max: 12000, note: '스위치 교체·재납땜' },
  { id: 'chatter', name: '채터링 (두 번 입력)', perKey: true, min: 7000, max: 10000, note: '스위치 세척·교체' },
  { id: 'cap', name: '키캡·스템 파손', perKey: true, min: 2000, max: 4000, note: '부품 교체' },
  { id: 'liquid', name: '음료·액체 침수', min: 35000, max: 60000, note: '분해 세척·부식 처리' },
  { id: 'stab', name: '스페이스·엔터 덜컹거림', min: 12000, max: 18000, note: '스테빌라이저 교체·윤활' },
  { id: 'usb', name: 'USB 포트·케이블 불량', min: 20000, max: 30000, note: '포트 교체' },
  { id: 'led', name: 'LED·RGB 불량', min: 15000, max: 25000, note: 'LED 교체·회로 점검' },
  { id: 'wireless', name: '무선·블루투스 끊김', min: 20000, max: 35000, note: '모듈·배터리 점검' },
  { id: 'firmware', name: '인식 안 됨·펌웨어 오류', min: 10000, max: 20000, note: '펌웨어 재설치' },
  { id: 'dead-all', name: '전체 작동 안 함', min: 30000, max: 70000, note: '정밀 진단 후 확정' }
];

MK.REPAIR_DIAG = 10000;      // 기본 진단비 (수리 진행 시 면제)
MK.REPAIR_SHIP = 4000;       // 택배 회수비 (편도)
MK.REPAIR_RUSH = 0.3;        // 당일 수리 할증
