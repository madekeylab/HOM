/* 메이드키 공통: 상수, 도우미 함수, 관리자 화면 틀 */
(function () {
  const CFG = (window.MK_CONFIG = Object.assign(
    { SHOP_NAME: '메이드키', API_URL: '', TOSS_CLIENT_KEY: '', SHIPPING_FEE: 0 },
    window.MK_CONFIG || {}
  ));

  // ---------------- 서비스 (주문의뢰) ----------------
  const SERVICES = ['키보드 구매', '커스텀 주문제작', '완제품 판매', '윤활', '흡음', '클래스 체험', '청소'];
  const SERVICE_DETAILS = [
    { group: '작업', items: ['디솔더링', '솔더링', '오링작업', '밀맥스', '무게추가'] },
    { group: '윤활', items: ['커스텀윤활', '풀윤활'] },
    { group: '청소', items: ['일반청소', '기판청소'] },
    { group: '클래스', items: ['아티산키캡 클래스', '윤활클래스', '키캡키링 클래스'] },
  ];
  const REQUEST_STATUSES = ['접수', '상담중', '작업중', '완료', '취소'];

  // 의뢰가 들어온 경로. SOURCE_CODES는 주문의뢰 링크 뒤에 붙이는 값 (order.html?from=instagram)
  const SOURCES = ['매장 방문', '전화', '네이버 예약', '스마트스토어', '인스타그램', '당근', '카카오톡', '홈페이지', '소개', '기타'];
  const SOURCE_CODES = { instagram: '인스타그램', daangn: '당근', smartstore: '스마트스토어', kakao: '카카오톡', naver: '네이버 예약', store: '매장 방문' };

  // ---------------- 재고 분류와 항목 ----------------
  const MODS = ['흡음', '윤활', '납추가(무게추가)', '오링', '밀맥스', '스테빌 튜닝', '필름', '폼 추가', '테이프 모드'];
  const KEYBOARD_FIELDS = [
    { k: 'housing', label: '하우징', type: 'select', options: ['알루미늄', '플라스틱', '폴리카보네이트', '아크릴', '기타'] },
    { k: 'layout', label: '배열', type: 'select', options: ['', '60%', '65%', '75%', '80%(TKL)', '풀배열', '앨리스', '기타'] },
    { k: 'keycapName', label: '키캡 이름', type: 'text' },
    { k: 'keycapMaterial', label: '키캡 재질', type: 'select', options: ['', 'PBT', 'ABS', 'POM', '레진', '기타'] },
    { k: 'switchName', label: '스위치 이름', type: 'text' },
    { k: 'mods', label: '커스텀 정보', type: 'chips', options: MODS },
  ];
  const CATEGORIES = {
    keycap: {
      label: '키캡', color: '#d9822b',
      fields: [
        { k: 'material', label: '재질', type: 'select', options: ['', 'PBT', 'ABS', 'POM', '레진', '기타'] },
        { k: 'profile', label: '프로파일', type: 'select', options: ['', '체리', 'OEM', 'SA', 'XDA', 'MOA', 'ASA', '기타'] },
      ],
    },
    switch: {
      label: '스위치', color: '#2f8f8a',
      fields: [
        { k: 'switchType', label: '스위치 종류', type: 'select', options: ['리니어', '택타일', '클릭', '자석축', '저소음 리니어', '저소음 택타일', '기타'] },
        { k: 'force', label: '키압 (gf)', type: 'number' },
        { k: 'actuationForce', label: '입력압 (gf)', type: 'number' },
        { k: 'bottomOut', label: '바닥압 (gf)', type: 'number' },
        { k: 'springLength', label: '스프링 길이 (mm)', type: 'number' },
        { k: 'packUnit', label: '판매 단위', type: 'text', placeholder: '예: 10개입' },
      ],
    },
    keyboard: { label: '완제품 키보드', color: '#2b6cb0', fields: KEYBOARD_FIELDS },
    custom: { label: '커스텀 키보드', color: '#6b4fb5', fields: KEYBOARD_FIELDS },
  };

  // ---------------- 구매처 ----------------
  // 직접 링크가 없으면 상품 이름으로 검색 페이지를 엽니다.
  const SITES = {
    pdd: { label: '핀둬둬', key: 'linkPdd', color: '#e02e24', search: (q) => 'https://mobile.yangkeduo.com/search_result.html?search_key=' + encodeURIComponent(q) },
    '1688': { label: '1688', key: 'link1688', color: '#ff6a00', search: (q) => 'https://s.1688.com/selloffer/offer_search.htm?charset=utf8&keywords=' + encodeURIComponent(q) },
    taobao: { label: '타오바오', key: 'linkTaobao', color: '#ff5000', search: (q) => 'https://s.taobao.com/search?q=' + encodeURIComponent(q) },
    coupang: { label: '쿠팡', key: 'linkCoupang', color: '#346aff', search: (q) => 'https://www.coupang.com/np/search?q=' + encodeURIComponent(q) },
  };
  const PURCHASE_STATUSES = ['주문예정', '주문완료', '배송중', '배대지 등록', '한국행', '입고완료', '취소'];
  const SALE_CHANNELS = ['매장', '쇼룸 결제', '스마트스토어', '당근', '기타'];

  // ---------------- 도우미 ----------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };
  const won = (n) => Math.round(num(n)).toLocaleString('ko-KR') + '원';
  const pct = (a, b) => (b ? (a / b * 100).toFixed(1) + '%' : '–');
  const pad = (n) => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const nowISO = () => new Date().toISOString();
  const fmtDateTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return esc(iso);
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const localDate = (iso) => { const d = new Date(iso); return isNaN(d) ? String(iso || '').slice(0, 10) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const phoneFmt = (v) => {
    const d = String(v || '').replace(/\D/g, '').slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  };
  const asList = (v) => (Array.isArray(v) ? v : String(v || '').split(',').map((s) => s.trim()).filter(Boolean));

  function toast(msg, ms = 2000) {
    let t = $('#mk-toast');
    if (!t) { t = document.createElement('div'); t.id = 'mk-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
  }

  // 모달: openModal(html) → 닫기 함수 반환
  // confirmClose: 입력한 내용이 있으면 바깥 클릭·Esc·×로 닫을 때 한 번 확인
  function openModal(html, { wide = false, confirmClose = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><button class="modal-x" aria-label="닫기">×</button>${html}</div>`;
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
    let dirty = false;
    const ask = () => { if (!confirmClose || !dirty || confirm('저장하지 않은 내용이 있습니다. 닫을까요?')) close(); };
    // 모달이 겹쳐 있으면 맨 위 것만 닫음
    const onKey = (e) => { if (e.key === 'Escape' && $$('.modal-backdrop').pop() === wrap) { e.stopImmediatePropagation(); ask(); } };
    wrap.addEventListener('input', () => (dirty = true));
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) ask(); });
    wrap.querySelector('.modal-x').addEventListener('click', ask);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    const first = wrap.querySelector('input,select,textarea');
    if (first) setTimeout(() => first.focus(), 30);
    return { el: wrap.querySelector('.modal'), close, ask, isDirty: () => dirty, setClean: () => (dirty = false) };
  }

  // 사진 줄이기 (용량 절약): 긴 변 max px, JPEG
  function resizeImage(file, max = 1200, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다')); };
      img.src = url;
    });
  }

  // 사진이 없을 때 보여줄 그림
  function placeholder(p) {
    const cat = CATEGORIES[p.category] || { label: '제품', color: '#888' };
    const ch = esc((p.name || '?').trim().slice(0, 1));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${cat.color}" opacity=".14"/>` +
      `<rect x="130" y="80" width="140" height="140" rx="22" fill="${cat.color}" opacity=".9"/>` +
      `<rect x="146" y="92" width="108" height="100" rx="14" fill="#fff" opacity=".22"/>` +
      `<text x="200" y="160" font-size="56" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${ch}</text>` +
      `<text x="200" y="265" font-size="20" font-family="sans-serif" fill="${cat.color}" text-anchor="middle">${esc(cat.label)}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const photoOf = (p) => p.photo || placeholder(p);

  // 제품 사양 요약 (쇼룸·목록에 공통 사용)
  function specList(p) {
    const cat = CATEGORIES[p.category]; if (!cat) return [];
    const out = [];
    for (const f of cat.fields) {
      const v = p[f.k];
      if (f.type === 'chips') { const l = asList(v); if (l.length) out.push([f.label, l.join(' · ')]); }
      else if (v !== undefined && v !== null && String(v) !== '') out.push([f.label, String(v)]);
    }
    return out;
  }

  function downloadCsv(filename, header, rows) {
    const cell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------------- 관리자 화면 틀 ----------------
  const ADMIN_NAV = [
    ['index.html', '오늘'],
    ['requests.html', '의뢰'],
    ['schedule.html', '예약·일정'],
    ['customers.html', '고객'],
    ['inventory.html', '재고 현황'],
    ['sales.html', '판매·매출'],
    ['restock.html', '재주문·발주'],
    ['china.html', '중국 주문'],
  ];
  const CUSTOMER_NAV = [['order.html', '주문의뢰 ↗'], ['showroom.html', '쇼룸 ↗']];

  function adminShell(active) {
    const here = location.pathname.split('/').pop() || 'index.html';
    const header = document.createElement('header');
    header.className = 'topbar';
    header.innerHTML = `
      <a class="brand" href="index.html"><span class="logo">MK</span>${esc(CFG.SHOP_NAME)} <small>관리</small></a>
      <nav>${ADMIN_NAV.map(([h, l]) => `<a href="${h}"${(active || here) === h ? ' aria-current="page"' : ''}>${l}</a>`).join('')}
        <span class="nav-sep"></span>
        ${CUSTOMER_NAV.map(([h, l]) => `<a href="${h}" target="_blank" class="ext">${l}</a>`).join('')}</nav>
      <span class="mode-badge ${window.API && API.mode === 'remote' ? 'remote' : 'local'}">${window.API && API.mode === 'remote' ? '구글 연동' : '데모 모드'}</span>`;
    document.body.prepend(header);
    const cur = header.querySelector('[aria-current]'), nav = header.querySelector('nav');
    if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 40; // 휴대폰에서 현재 메뉴가 보이게
  }

  // 관리자 로그인 (구글 연동 모드에서만 필요)
  async function ensureAdmin() {
    if (API.mode !== 'remote') return true;
    if (API.token()) {
      try { await API.call('ping'); return true; } catch (e) { if (e.code !== 'unauthorized') throw e; }
    }
    return new Promise((resolve) => {
      const m = openModal(`
        <h2>관리자 로그인</h2>
        <p class="muted">Apps Script 스크립트 속성에 넣은 <b>ADMIN_PASSWORD</b>를 입력하세요.</p>
        <form id="loginForm"><input type="password" id="pw" placeholder="관리자 비밀번호" required style="width:100%">
        <div class="actions"><button class="primary" type="submit">로그인</button></div></form>`);
      m.el.querySelector('.modal-x').remove();
      m.el.querySelector('#loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        API.setToken(m.el.querySelector('#pw').value);
        try { await API.call('ping'); m.close(); resolve(true); }
        catch (err) { API.setToken(''); toast(err.code === 'unauthorized' ? '비밀번호가 맞지 않습니다' : '연결 실패: ' + err.message); }
      });
    });
  }

  // 데이터 불러오는 동안 / 실패 시 표시
  async function guard(fn, msg = '처리 중 오류가 났습니다') {
    try { return await fn(); }
    catch (e) { console.error(e); toast(msg + ': ' + e.message, 3500); throw e; }
  }

  window.MK = {
    CFG, SERVICES, SERVICE_DETAILS, REQUEST_STATUSES, SOURCES, SOURCE_CODES, MODS, CATEGORIES, SITES, PURCHASE_STATUSES, SALE_CHANNELS,
    $, $$, esc, num, won, pct, pad, todayISO, nowISO, fmtDateTime, localDate, uid, phoneFmt, asList,
    toast, openModal, resizeImage, placeholder, photoOf, specList, downloadCsv, adminShell, ensureAdmin, guard,
  };
})();
