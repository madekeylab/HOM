/**
 * 메이드키 서버 (Google Apps Script)
 *
 * 하는 일
 *  - 구글 시트를 데이터베이스로 사용 (제품 / 판매 / 주문의뢰 / 예약 / 고객 / 발주 / 결제 시트)
 *  - 주문의뢰가 들어오면 시트에 저장하고, 드라이브 MadeKey/주문의뢰/메이드키_주문의뢰.xlsx 를 새로 만듦
 *  - 예약을 구글 캘린더에 등록 (휴대폰 캘린더 앱이 방문 전에 알림)
 *  - 새 주문의뢰와 매일 아침 할 일을 이메일로 알림
 *  - 제품 사진을 드라이브 MadeKey/사진 폴더에 저장
 *  - 토스페이먼츠 결제 승인(시크릿 키는 여기서만 사용) 후 재고 차감 · 판매 기록
 *
 * 설치: docs/설치가이드.md 참고
 *  1) 구글 시트 새로 만들기 → 확장 프로그램 → Apps Script → 이 파일 내용 붙여넣기
 *  2) 프로젝트 설정 → 스크립트 속성: ADMIN_PASSWORD (필수), NOTIFY_EMAIL (이메일 알림), TOSS_SECRET_KEY (결제 시)
 *  3) 편집기에서 setup 함수 한 번 실행 (권한 허용)
 *  4) 배포 → 새 배포 → 웹 앱 (실행: 나, 액세스: 모든 사용자) → URL을 assets/config.js의 API_URL에
 *
 * 화면 쪽 assets/api.js의 데모 동작과 규칙을 같게 유지하세요.
 */

// ===================== 설정 =====================
const CONFIG = {
  SHIPPING_FEE: 3500,                 // 택배 배송비 (assets/config.js와 같게)
  ROOT_FOLDER: 'MadeKey',             // 내 드라이브에 만들 폴더 이름
  REQUEST_XLSX_NAME: '메이드키_주문의뢰.xlsx',
  EXPORT_REQUESTS_XLSX: true,         // 주문의뢰 접수 때마다 엑셀 파일 새로 만들기
  MAX_IMAGE_BYTES: 5 * 1024 * 1024,
  CALENDAR_SYNC: true,                // 예약을 구글 캘린더에도 등록
  CALENDAR_NAME: '메이드키 예약',      // 없으면 새로 만듦
  REMIND_MINUTES: [60, 10],           // 예약 몇 분 전에 휴대폰으로 알릴지
  DAILY_REPORT_HOUR: 9,               // 매일 할 일 메일을 보내는 시각 (9 = 오전 9시대)
};

const SHEETS = { products: '제품', sales: '판매', requests: '주문의뢰', bookings: '예약', customers: '고객', purchases: '발주', payments: '결제' };

// 시트 맨 윗줄에 보이는 한글 제목 (키 → 제목)
const LABELS = {
  id: 'ID', createdAt: '등록일시', updatedAt: '수정일시',
  // 제품
  category: '분류', name: '이름', brand: '브랜드', cost: '구매가', price: '판매가', stock: '재고', minStock: '재고 알림 기준',
  photo: '사진', link: '기타 구매링크', linkPdd: '핀둬둬 링크', link1688: '1688 링크', linkTaobao: '타오바오 링크', linkCoupang: '쿠팡 링크',
  preferredSite: '주 구매처', showroom: '쇼룸 노출', description: '소개글', internalMemo: '내부 메모',
  material: '재질', profile: '프로파일', switchType: '스위치 종류', force: '키압(gf)', actuationForce: '입력압(gf)', bottomOut: '바닥압(gf)',
  springLength: '스프링 길이(mm)', packUnit: '판매 단위', housing: '하우징', layout: '배열', keycapName: '키캡 이름', keycapMaterial: '키캡 재질',
  switchName: '스위치 이름', mods: '커스텀 정보',
  // 판매
  date: '날짜', productId: '제품 ID', productName: '제품명', qty: '수량', unitPrice: '판매 단가', unitCost: '개당 원가',
  revenue: '매출', margin: '마진', channel: '채널', customer: '고객', memo: '메모', orderId: '주문번호',
  // 주문의뢰
  phone: '연락처', services: '서비스 종류', details: '세부 서비스', product: '관련 제품', wishDate: '희망 일정', budget: '예산',
  contactBy: '연락 방법', message: '요청사항', agree: '개인정보 동의', status: '상태', adminMemo: '관리자 메모',
  source: '유입 경로', dueDate: '완료 예정일', followUpDate: '다음 연락일', followUpNote: '연락할 내용',
  quote: '견적 금액', deposit: '선금', balance: '받은 잔금', checks: '검사·마무리', doneAt: '완료일시',
  // 예약
  time: '시간', duration: '소요 시간(분)', type: '예약 종류', people: '인원', requestId: '주문의뢰 ID', eventId: '캘린더 ID',
  // 고객
  favSwitch: '좋아하는 스위치', favSound: '좋아하는 소리', favLayout: '선호 배열', keyboard: '사용 키보드', job: '직업', area: '사는 곳', stamps: '도장',
  // 발주
  site: '구매처', unitCny: '위안 단가', shipping: '배송비', url: '주문 링크', receivedAt: '입고일시',
  orderNo: '구매 주문번호', option: '옵션', seller: '판매자', courier: '중국 택배사', trackingNo: '중국 송장번호', declareName: '신고 품명',
  forecastAt: '배대지 등록일시', freight: '국제 배송비', krTracking: '한국 송장번호',
  // 결제
  amount: '결제 금액', customerName: '고객명', customerPhone: '고객 연락처', delivery: '수령 방법', address: '주소',
  paymentKey: '결제키', method: '결제 수단', approvedAt: '승인일시', failReason: '실패 사유',
};
const LABEL_OVERRIDES = { sales: { cost: '원가', date: '판매일' }, purchases: { unitCost: '개당 원가(원)', date: '발주일' }, requests: { createdAt: '접수일시' }, bookings: { date: '예약일' } };

// 시트별 기본 열 순서 (나머지는 처음 쓰일 때 오른쪽에 추가)
const BASE_COLUMNS = {
  products: ['id', 'category', 'name', 'brand', 'cost', 'price', 'stock', 'minStock', 'showroom', 'preferredSite', 'linkPdd', 'link1688', 'linkTaobao', 'linkCoupang', 'link', 'photo', 'description', 'internalMemo', 'createdAt', 'updatedAt'],
  sales: ['date', 'productName', 'category', 'qty', 'unitPrice', 'revenue', 'unitCost', 'cost', 'margin', 'channel', 'customer', 'memo', 'orderId', 'productId', 'id', 'createdAt'],
  requests: ['createdAt', 'status', 'name', 'phone', 'services', 'details', 'product', 'wishDate', 'budget', 'contactBy', 'message', 'adminMemo', 'agree', 'id', 'updatedAt',
    'source', 'dueDate', 'followUpDate', 'followUpNote', 'quote', 'deposit', 'balance', 'checks', 'doneAt'],
  bookings: ['date', 'time', 'duration', 'type', 'status', 'name', 'phone', 'people', 'source', 'memo', 'requestId', 'eventId', 'id', 'createdAt', 'updatedAt'],
  customers: ['name', 'phone', 'favSwitch', 'favSound', 'favLayout', 'keyboard', 'job', 'area', 'stamps', 'memo', 'id', 'createdAt', 'updatedAt'],
  purchases: ['date', 'productName', 'site', 'qty', 'unitCny', 'unitCost', 'shipping', 'status', 'url', 'memo', 'receivedAt', 'productId', 'id', 'createdAt', 'updatedAt',
    'orderNo', 'option', 'seller', 'courier', 'trackingNo', 'declareName', 'forecastAt', 'freight', 'krTracking'],
  payments: ['createdAt', 'status', 'id', 'productName', 'qty', 'unitPrice', 'shipping', 'amount', 'customerName', 'customerPhone', 'delivery', 'address', 'memo', 'method', 'approvedAt', 'paymentKey', 'failReason', 'productId'],
};

const NUMERIC = ['cost', 'price', 'stock', 'minStock', 'force', 'actuationForce', 'bottomOut', 'springLength', 'qty', 'unitPrice', 'unitCost',
  'revenue', 'margin', 'unitCny', 'shipping', 'freight', 'amount', 'quote', 'deposit', 'balance', 'duration', 'people', 'stamps'];
const LISTS = ['services', 'details', 'mods', 'checks'];
const BOOLS = ['showroom', 'agree'];
// 시트에는 한글로 보이게 저장하는 값
const VALUE_MAPS = {
  category: { keycap: '키캡', switch: '스위치', keyboard: '완제품 키보드', custom: '커스텀 키보드' },
  preferredSite: { pdd: '핀둬둬', '1688': '1688', taobao: '타오바오', coupang: '쿠팡', etc: '기타' },
  site: { pdd: '핀둬둬', '1688': '1688', taobao: '타오바오', coupang: '쿠팡', etc: '기타' },
};
// 고객용(쇼룸) 응답에서 빼는 항목
const PRIVATE_FIELDS = ['cost', 'link', 'linkPdd', 'link1688', 'linkTaobao', 'linkCoupang', 'minStock', 'preferredSite', 'internalMemo'];

const PUBLIC_ACTIONS = ['publicProducts', 'submitRequest', 'createPayment', 'confirmPayment'];
const READ_ONLY_ACTIONS = ['ping', 'list', 'publicProducts'];

// ===================== 진입점 =====================
function doGet() {
  return out_({ ok: true, service: 'madekeyshop', message: '메이드키 서버가 동작 중입니다.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: '잘못된 요청', code: 'bad_request' }); }
  const action = String(req.action || '');
  const data = req.data || {};
  let lock = null;
  try {
    if (PUBLIC_ACTIONS.indexOf(action) < 0) requireAdmin_(req.token);
    if (READ_ONLY_ACTIONS.indexOf(action) < 0) { lock = LockService.getScriptLock(); lock.waitLock(30000); }
    const result = handle_(action, data);
    return out_({ ok: true, data: result === undefined ? null : result });
  } catch (err) {
    if (!err || !err.code) console.error(action, err && err.stack || err); // 예상한 오류(입력 확인 등)는 기록하지 않음
    return out_({ ok: false, error: String(err && err.message || err), code: err && err.code || 'error' });
  } finally {
    if (lock) lock.releaseLock();
  }
}

function handle_(action, d) {
  switch (action) {
    case 'ping': return true;
    case 'list': return readAll_(sheetKey_(d.sheet)).map(clean_);
    case 'upsert': return d.sheet === 'bookings' ? saveBooking_(d.item || {}) : clean_(upsert_(sheetKey_(d.sheet), d.item || {}));
    case 'remove': if (d.sheet === 'bookings') removeBookingEvent_(d.id); return remove_(sheetKey_(d.sheet), d.id);
    case 'importRequests': return importRequests_(d);
    case 'importPurchases': return importPurchases_(d);
    case 'patchPurchases': return patchPurchases_(d);
    case 'uploadImage': return uploadImage_(d);
    case 'recordSale': return clean_(applySale_(d));
    case 'cancelSale': return cancelSale_(d);
    case 'receivePurchase': return receivePurchase_(d);
    case 'exportRequests': exportRequestsXlsx_(); return true;
    case 'publicProducts': return publicProducts_();
    case 'submitRequest': return submitRequest_(d);
    case 'createPayment': return createPayment_(d);
    case 'confirmPayment': return confirmPayment_(d);
    case 'loadSample': case 'resetAll': fail_('데모 모드 전용 기능입니다. 구글 시트에서 직접 편집하세요.', 'unsupported');
    default: fail_('지원하지 않는 동작: ' + action, 'unknown_action');
  }
}

// ===================== 업무 규칙 =====================
function publicProducts_() {
  return readAll_('products')
    .filter(function (p) { return p.showroom !== false; })
    .map(function (p) { const o = clean_(p); PRIVATE_FIELDS.forEach(function (k) { delete o[k]; }); return o; });
}

function submitRequest_(d) {
  const it = d.item || {};
  need_(it.name && it.phone, '이름과 연락처를 입력하세요');
  need_(it.agree === true, '개인정보 수집에 동의해 주세요');
  need_(String(it.name).length <= 50 && String(it.message || '').length <= 3000, '입력이 너무 깁니다');
  const row = {
    id: newId_('R'), createdAt: now_(), status: '접수',
    name: str_(it.name), phone: str_(it.phone), services: list_(it.services), details: list_(it.details),
    product: str_(it.product), wishDate: str_(it.wishDate), budget: str_(it.budget), contactBy: str_(it.contactBy),
    message: str_(it.message), agree: true, source: str_(it.source).slice(0, 20) || '홈페이지',
  };
  insert_('requests', row);
  if (CONFIG.EXPORT_REQUESTS_XLSX) {
    try { exportRequestsXlsx_(); } catch (err) { console.error('엑셀 저장 실패', err); } // 접수 자체는 성공 처리
  }
  notify_('새 주문의뢰: ' + row.name, [
    row.name + ' · ' + row.phone, '서비스: ' + row.services.concat(row.details).join(', '),
    '유입 경로: ' + row.source, '희망 일정: ' + (row.wishDate || '없음'), '', row.message,
  ].join('\n'));
  return { id: row.id };
}

/** 예전 기록 여러 건을 한 번에 추가 (주문의뢰 화면의 '기존 기록 가져오기') */
function importRequests_(d) {
  const items = Array.isArray(d.items) ? d.items : [];
  need_(items.length > 0 && items.length <= 1000, '한 번에 1~1000건까지 가져올 수 있습니다');
  const rows = items.map(function (it, i) {
    need_(it.name || it.phone, '이름이나 연락처가 없는 줄이 있습니다');
    return Object.assign({ createdAt: now_(), status: '완료', agree: false }, it, { id: newId_('R') + i.toString(36).padStart(2, '0'), updatedAt: now_() });
  });
  insertMany_('requests', rows);
  return { count: rows.length };
}

// ===================== 예약 · 캘린더 =====================
function saveBooking_(item) {
  const cur = item.id ? find_(readAll_('bookings'), item.id) : null;
  const b = Object.assign({}, cur || {}, item);
  need_(/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') && /^\d{2}:\d{2}$/.test(b.time || ''), '예약 날짜와 시간을 확인하세요');
  need_(b.name, '이름을 입력하세요');
  const saved = upsert_('bookings', item);
  let calendarError = '';
  if (CONFIG.CALENDAR_SYNC) {
    // 캘린더가 실패해도 예약 저장은 유지하고, 화면에 이유를 알림
    try {
      const eventId = syncBookingEvent_(saved);
      if (eventId !== (saved.eventId || '')) { saved.eventId = eventId; write_('bookings', saved); }
    } catch (err) { console.error('캘린더 등록 실패', err); calendarError = String(err && err.message || err); }
  }
  const out = clean_(saved);
  if (calendarError) out.calendarError = calendarError;
  return out;
}

function calendar_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('CALENDAR_ID');
  if (id) { const c = CalendarApp.getCalendarById(id); if (c) return c; }
  const c = CalendarApp.getOwnedCalendarsByName(CONFIG.CALENDAR_NAME)[0] || CalendarApp.createCalendar(CONFIG.CALENDAR_NAME, { timeZone: 'Asia/Seoul' });
  props.setProperty('CALENDAR_ID', c.getId());
  return c;
}

/** 예약 내용에 맞게 캘린더 일정을 만들거나 고치고 일정 ID를 돌려줌. 취소된 예약은 일정을 지움 */
function syncBookingEvent_(b) {
  const cal = calendar_();
  let ev = b.eventId ? cal.getEventById(b.eventId) : null;
  if (b.status === '취소') { if (ev) ev.deleteEvent(); return ''; }
  const start = new Date(b.date + 'T' + b.time + ':00+09:00');
  const end = new Date(start.getTime() + (num_(b.duration) || 60) * 60000);
  const title = '[' + (b.type || '예약') + '] ' + b.name + (num_(b.people) > 1 ? ' ' + num_(b.people) + '명' : '');
  const desc = [b.phone, b.source, b.memo].filter(String).join('\n');
  if (ev) { ev.setTitle(title); ev.setTime(start, end); ev.setDescription(desc); }
  else {
    ev = cal.createEvent(title, start, end, { description: desc });
    ev.removeAllReminders();
    CONFIG.REMIND_MINUTES.forEach(function (m) { ev.addPopupReminder(m); });
  }
  return ev.getId();
}

function removeBookingEvent_(id) {
  const b = find_(readAll_('bookings'), id);
  if (!b || !b.eventId) return;
  try { const ev = calendar_().getEventById(b.eventId); if (ev) ev.deleteEvent(); } catch (err) { console.error('캘린더 삭제 실패', err); }
}

// ===================== 이메일 알림 =====================
function notify_(subject, body) {
  const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
  if (!to) return false;
  try { MailApp.sendEmail(to, '[메이드키] ' + subject, body); return true; } catch (err) { console.error('메일 발송 실패', err); return false; }
}

/** 매일 아침 자동 실행 (setup에서 등록): 오늘 예약, 연락할 고객, 완료 예정, 미수금. assets/work.js의 tasks와 규칙을 같게 유지 */
function dailyReport() {
  const t = today_(), OPEN = ['접수', '상담중', '작업중'];
  const reqs = readAll_('requests').filter(function (r) { return r.status !== '취소'; });
  const books = readAll_('bookings').filter(function (b) { return b.status === '예정'; });
  const owed = function (r) { return Math.max(0, num_(r.quote) - num_(r.deposit) - num_(r.balance)); };
  const who = function (x) { return x.name + (x.phone ? ' ' + x.phone : ''); };
  const sections = [
    ['오늘 예약', books.filter(function (b) { return b.date === t; }).sort(function (a, b) { return a.time < b.time ? -1 : 1; })
      .map(function (b) { return b.time + ' ' + b.type + ' · ' + who(b) + (b.memo ? ' · ' + b.memo : ''); })],
    ['방문 확인이 안 된 지난 예약', books.filter(function (b) { return b.date < t; }).map(function (b) { return b.date + ' ' + who(b); })],
    ['연락할 고객', reqs.filter(function (r) { return r.followUpDate && r.followUpDate <= t; })
      .map(function (r) { return who(r) + ' · ' + (r.followUpNote || '연락하기') + (r.followUpDate < t ? ' (' + r.followUpDate + '부터 밀림)' : ''); })],
    ['완료 예정', reqs.filter(function (r) { return OPEN.indexOf(r.status) >= 0 && r.dueDate && r.dueDate <= t; })
      .map(function (r) { return who(r) + ' · ' + list_(r.services).join(', ') + (r.dueDate < t ? ' (' + r.dueDate + ' 예정, 지남)' : ''); })],
    ['아직 확인하지 않은 의뢰', reqs.filter(function (r) { return r.status === '접수'; }).map(function (r) { return who(r) + ' · ' + list_(r.services).join(', '); })],
    ['완료했지만 받을 돈이 남은 의뢰', reqs.filter(function (r) { return r.status === '완료' && owed(r) > 0; }).map(function (r) { return who(r) + ' · ' + owed(r) + '원'; })],
  ].filter(function (s) { return s[1].length; });
  if (!sections.length) return false;
  return notify_(t + ' 할 일', sections.map(function (s) { return '■ ' + s[0] + ' (' + s[1].length + ')\n' + s[1].map(function (l) { return '- ' + l; }).join('\n'); }).join('\n\n'));
}

function applySale_(d) {
  const products = readAll_('products');
  const p = find_(products, d.productId);
  need_(p, '제품을 찾을 수 없습니다', 'not_found');
  const qty = Number(d.qty) || 0;
  need_(qty > 0, '수량을 확인하세요');
  need_(num_(p.stock) >= qty, '재고가 부족합니다 (현재 ' + num_(p.stock) + '개)', 'out_of_stock');
  p.stock = num_(p.stock) - qty; p.updatedAt = now_();
  write_('products', p);
  const price = d.unitPrice === undefined || d.unitPrice === '' ? num_(p.price) : Number(d.unitPrice);
  const sale = {
    id: newId_('S'), createdAt: now_(), date: d.date || today_(),
    productId: p.id, productName: p.name, category: p.category, qty: qty,
    unitPrice: price, unitCost: num_(p.cost), revenue: price * qty, cost: num_(p.cost) * qty, margin: (price - num_(p.cost)) * qty,
    channel: d.channel || '매장', customer: str_(d.customer), memo: str_(d.memo), orderId: str_(d.orderId),
  };
  insert_('sales', sale);
  return sale;
}

function cancelSale_(d) {
  const s = find_(readAll_('sales'), d.id);
  need_(s, '판매 기록을 찾을 수 없습니다', 'not_found');
  if (d.restoreStock) {
    const p = find_(readAll_('products'), s.productId);
    if (p) { p.stock = num_(p.stock) + num_(s.qty); p.updatedAt = now_(); write_('products', p); }
  }
  sheet_('sales').deleteRow(s._row);
  return true;
}

function receivePurchase_(d) {
  const po = find_(readAll_('purchases'), d.id);
  need_(po, '발주 기록을 찾을 수 없습니다', 'not_found');
  need_(po.status !== '입고완료', '이미 입고 처리된 발주입니다');
  let p = null;
  if (!d.noStock) { // noStock: 포장재처럼 재고에 넣지 않는 물건
    p = find_(readAll_('products'), d.productId || po.productId);
    need_(p, '제품을 찾을 수 없습니다', 'not_found');
    p.stock = num_(p.stock) + num_(po.qty);
    // landed: 배송비까지 나눠 넣은 개당 원가
    const cost = num_(po.unitCost) + (d.landed && num_(po.qty) ? (num_(po.shipping) + num_(po.freight)) / num_(po.qty) : 0);
    if (d.updateCost && num_(po.unitCost) > 0) p.cost = Math.round(cost);
    p.updatedAt = now_();
    write_('products', p);
    po.productId = p.id;
  }
  po.status = '입고완료'; po.receivedAt = now_(); po.updatedAt = now_();
  write_('purchases', po);
  return { purchase: clean_(po), product: p && clean_(p) };
}

/** 중국 주문 여러 줄 추가. 이미 있는 주문(주문번호+상품+옵션)은 새로 만들지 않고 빠진 송장만 채움 */
function importPurchases_(d) {
  const items = Array.isArray(d.items) ? d.items : [];
  need_(items.length > 0 && items.length <= 500, '한 번에 1~500줄까지 저장할 수 있습니다');
  const key = function (x) { return [x.orderNo, x.productName, x.option || ''].join('|'); };
  const old = readAll_('purchases').filter(function (x) { return x.orderNo; }), add = [];
  let updated = 0, same = 0;
  items.forEach(function (it, i) {
    need_(it.productName && num_(it.qty) > 0, '상품 이름과 수량을 확인하세요');
    const at = it.orderNo ? old.findIndex(function (x) { return key(x) === key(it); }) : -1;
    if (at < 0) {
      add.push(Object.assign({ createdAt: now_(), date: today_() }, it, { id: newId_('O') + i.toString(36).padStart(2, '0'), status: it.trackingNo ? '배송중' : '주문완료', updatedAt: now_() }));
      return;
    }
    const cur = old.splice(at, 1)[0];
    if (cur.trackingNo || !it.trackingNo) { same++; return; }
    cur.trackingNo = it.trackingNo; cur.courier = it.courier || cur.courier || '';
    if (['주문예정', '주문완료'].indexOf(cur.status) >= 0) cur.status = '배송중';
    cur.updatedAt = now_(); write_('purchases', cur); updated++;
  });
  if (add.length) insertMany_('purchases', add);
  return { added: add.length, updated: updated, same: same };
}

/** 여러 발주를 한 번에 고침 (배대지 등록, 한국 출고). 입고는 재고가 바뀌므로 receivePurchase로만 */
function patchPurchases_(d) {
  const items = Array.isArray(d.items) ? d.items : [], all = readAll_('purchases');
  need_(items.length > 0, '고칠 주문이 없습니다');
  const rows = items.map(function (it) {
    const cur = find_(all, it.id);
    need_(cur, '발주 기록을 찾을 수 없습니다', 'not_found');
    need_(cur.status !== '입고완료' && it.status !== '입고완료', '입고는 입고 처리로만 바꿀 수 있습니다');
    return Object.assign(cur, it, { _row: cur._row, updatedAt: now_() });
  });
  rows.forEach(function (r) { write_('purchases', r); });
  return { count: rows.length };
}

function createPayment_(d) {
  const p = find_(readAll_('products'), d.productId);
  need_(p && p.showroom !== false, '판매 중인 제품이 아닙니다', 'not_found');
  const qty = Math.floor(Number(d.qty) || 0);
  need_(qty > 0 && qty <= 100, '수량을 확인하세요');
  need_(num_(p.stock) >= qty, '재고가 부족합니다', 'out_of_stock');
  const c = d.customer || {};
  need_(c.name && c.phone, '이름과 연락처를 입력하세요');
  const delivery = c.delivery === '택배' ? '택배' : '매장 픽업';
  need_(delivery !== '택배' || c.address, '배송 주소를 입력하세요');
  const shipping = delivery === '택배' ? CONFIG.SHIPPING_FEE : 0;
  const pay = {
    id: 'MK' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + Math.random().toString(36).slice(2, 8).toUpperCase(),
    createdAt: now_(), status: '결제대기', productId: p.id, productName: p.name, qty: qty,
    unitPrice: num_(p.price), shipping: shipping, amount: num_(p.price) * qty + shipping,
    customerName: str_(c.name), customerPhone: str_(c.phone), delivery: delivery, address: str_(c.address), memo: str_(c.memo),
  };
  need_(pay.amount > 0, '결제 금액이 0원입니다. 제품 판매가를 확인하세요.');
  insert_('payments', pay);
  return { orderId: pay.id, amount: pay.amount, orderName: p.name + (qty > 1 ? ' ×' + qty : '') };
}

function confirmPayment_(d) {
  const pay = find_(readAll_('payments'), d.orderId);
  need_(pay, '주문을 찾을 수 없습니다', 'not_found');
  if (pay.status === '결제완료') return publicPay_(pay);
  need_(Number(d.amount) === num_(pay.amount), '결제 금액이 주문 금액과 다릅니다', 'amount_mismatch');

  const secret = PropertiesService.getScriptProperties().getProperty('TOSS_SECRET_KEY');
  need_(secret, '결제 설정이 끝나지 않았습니다 (TOSS_SECRET_KEY)', 'setup');
  need_(d.paymentKey && d.paymentKey !== 'demo', '결제 정보가 없습니다');

  // 승인 전에 재고 확인: 부족하면 승인하지 않음 (카드 승인 대기는 자동 취소됨)
  const p = find_(readAll_('products'), pay.productId);
  if (!p || num_(p.stock) < num_(pay.qty)) {
    pay.status = '결제실패'; pay.failReason = '재고 부족'; write_('payments', pay);
    fail_('그사이 재고가 소진되어 결제를 진행하지 않았습니다', 'out_of_stock');
  }

  const res = UrlFetchApp.fetch('https://api.tosspayments.com/v1/payments/confirm', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(secret + ':') },
    payload: JSON.stringify({ paymentKey: d.paymentKey, orderId: pay.id, amount: num_(pay.amount) }),
  });
  let body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) { /* 빈 응답 */ }
  const already = body.code === 'ALREADY_PROCESSED_PAYMENT';
  if (res.getResponseCode() !== 200 && !already) {
    pay.status = '결제실패'; pay.failReason = (body.code || res.getResponseCode()) + ' ' + (body.message || ''); write_('payments', pay);
    fail_(body.message || '결제 승인에 실패했습니다', 'payment_failed');
  }

  applySale_({ productId: pay.productId, qty: pay.qty, unitPrice: pay.unitPrice, channel: '쇼룸 결제',
    customer: pay.customerName + ' ' + pay.customerPhone, memo: pay.delivery + (pay.address ? ' · ' + pay.address : ''), orderId: pay.id });
  // applySale_가 제품 행을 고쳤으므로 결제 행은 새로 읽어서 갱신
  const fresh = find_(readAll_('payments'), pay.id);
  fresh.status = '결제완료'; fresh.paymentKey = d.paymentKey;
  fresh.method = body.method ? body.method + (body.easyPay && body.easyPay.provider ? ' (' + body.easyPay.provider + ')' : '') : '카드';
  fresh.approvedAt = body.approvedAt || now_();
  write_('payments', fresh);
  return publicPay_(fresh);
}

function publicPay_(x) {
  return { id: x.id, status: x.status, productName: x.productName, qty: x.qty, delivery: x.delivery, amount: x.amount, method: x.method };
}

// ===================== 드라이브 =====================
function rootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* 다시 만듦 */ } }
  const it = DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.ROOT_FOLDER);
  props.setProperty('ROOT_FOLDER_ID', f.getId());
  return f;
}
function subFolder_(name) {
  const root = rootFolder_(); const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function uploadImage_(d) {
  const m = String(d.dataUrl || '').match(/^data:(image\/[\w.+-]+);base64,(.+)$/);
  need_(m, '이미지 형식이 아닙니다');
  const bytes = Utilities.base64Decode(m[2]);
  need_(bytes.length <= CONFIG.MAX_IMAGE_BYTES, '이미지가 너무 큽니다 (최대 5MB)');
  const ext = m[1].split('/')[1].replace('jpeg', 'jpg').replace(/\W/g, '') || 'jpg';
  const base = String(d.filename || 'product').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'product';
  const file = subFolder_('사진').createFile(Utilities.newBlob(bytes, m[1], base + '_' + Date.now() + '.' + ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // 쇼룸에서 보이도록
  return { url: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600', fileId: file.getId() };
}

/** 주문의뢰 시트를 엑셀(.xlsx)로 만들어 드라이브 MadeKey/주문의뢰 폴더에 저장 (같은 이름 파일은 교체) */
function exportRequestsXlsx_() {
  const src = sheet_('requests');
  const values = src.getDataRange().getDisplayValues();
  const tmp = SpreadsheetApp.create('_메이드키_엑셀변환_임시');
  try {
    const sh = tmp.getSheets()[0];
    sh.setName('주문의뢰');
    const rng = sh.getRange(1, 1, values.length, values[0].length);
    rng.setNumberFormat('@').setValues(values);
    sh.getRange(1, 1, 1, values[0].length).setFontWeight('bold').setBackground('#f1efe9');
    sh.setFrozenRows(1);
    SpreadsheetApp.flush();
    const url = 'https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=xlsx';
    const blob = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob().setName(CONFIG.REQUEST_XLSX_NAME);
    const folder = subFolder_('주문의뢰');
    const old = folder.getFilesByName(CONFIG.REQUEST_XLSX_NAME);
    while (old.hasNext()) old.next().setTrashed(true);
    folder.createFile(blob);
  } finally {
    DriveApp.getFileById(tmp.getId()).setTrashed(true);
  }
}

// ===================== 시트 읽기/쓰기 =====================
function ss_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  need_(id, '스프레드시트를 찾을 수 없습니다. 시트에서 확장 프로그램 → Apps Script로 만들거나 SPREADSHEET_ID 속성을 넣으세요.', 'setup');
  return SpreadsheetApp.openById(id);
}
function sheetKey_(k) { need_(SHEETS[k], '잘못된 시트: ' + k); return k; }
function label_(key, k) { return (LABEL_OVERRIDES[key] && LABEL_OVERRIDES[key][k]) || LABELS[k] || k; }

function sheet_(key) {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEETS[key]);
  if (!sh) {
    sh = ss.insertSheet(SHEETS[key]);
    const head = BASE_COLUMNS[key].map(function (k) { return label_(key, k); });
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f1efe9');
    sh.setFrozenRows(1);
  }
  return sh;
}

function header_(key) {
  const sh = sheet_(key);
  const lastCol = Math.max(1, sh.getLastColumn());
  const labels = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const reverse = {};
  Object.keys(LABELS).forEach(function (k) { reverse[label_(key, k)] = k; });
  return { sh: sh, labels: labels, keys: labels.map(function (l) { return reverse[l] || l; }) };
}

function readAll_(key) {
  const h = header_(key);
  const last = h.sh.getLastRow();
  if (last < 2) return [];
  const rows = h.sh.getRange(2, 1, last - 1, h.labels.length).getValues();
  const out = [];
  rows.forEach(function (r, i) {
    if (r.every(function (v) { return v === '' || v === null; })) return;
    const o = { _row: i + 2 };
    h.keys.forEach(function (k, c) { if (k) o[k] = decode_(k, r[c]); });
    if (!o.id) o.id = key[0].toUpperCase() + '-row' + (i + 2); // 시트에 직접 추가한 행
    out.push(o);
  });
  return out;
}

function ensureColumns_(key, obj) {
  let h = header_(key);
  const missing = Object.keys(obj).filter(function (k) { return k !== '_row' && h.keys.indexOf(k) < 0; });
  if (missing.length) {
    h.sh.getRange(1, h.labels.length + 1, 1, missing.length)
      .setValues([missing.map(function (k) { return label_(key, k); })]).setFontWeight('bold').setBackground('#f1efe9');
    h = header_(key);
  }
  return h;
}

function write_(key, obj) {
  const h = ensureColumns_(key, obj);
  const row = obj._row;
  need_(row, '행 번호가 없습니다');
  const current = h.sh.getRange(row, 1, 1, h.labels.length).getValues()[0];
  const values = h.keys.map(function (k, c) { return k in obj ? encode_(k, obj[k]) : current[c]; });
  const formats = h.keys.map(function (k) { return format_(k); });
  h.sh.getRange(row, 1, 1, values.length).setNumberFormats([formats]).setValues([values]);
  return obj;
}

function insert_(key, obj) {
  const h = ensureColumns_(key, obj);
  const row = h.sh.getLastRow() + 1;
  ensureRows_(h.sh, row);
  const values = h.keys.map(function (k) { return k in obj ? encode_(k, obj[k]) : ''; });
  const formats = h.keys.map(function (k) { return format_(k); });
  h.sh.getRange(row, 1, 1, values.length).setNumberFormats([formats]).setValues([values]);
  obj._row = row;
  return obj;
}

/** 시트의 줄이 모자라면 늘림 (기본 1000줄을 넘으면 쓰기가 실패하므로) */
function ensureRows_(sh, last) {
  const max = sh.getMaxRows();
  if (last > max) sh.insertRowsAfter(max, last - max + 200);
}

function insertMany_(key, list) {
  const all = Object.assign.apply(null, [{}].concat(list));
  const h = ensureColumns_(key, all);
  const values = list.map(function (o) { return h.keys.map(function (k) { return k in o ? encode_(k, o[k]) : ''; }); });
  const formats = h.keys.map(function (k) { return format_(k); });
  const first = h.sh.getLastRow() + 1;
  ensureRows_(h.sh, first + list.length - 1);
  h.sh.getRange(first, 1, list.length, h.keys.length)
    .setNumberFormats(list.map(function () { return formats; })).setValues(values);
}

function upsert_(key, item) {
  const now = now_();
  if (item.id) {
    const cur = find_(readAll_(key), item.id);
    if (cur) {
      const merged = Object.assign({}, cur, item, { _row: cur._row, updatedAt: now });
      return write_(key, merged);
    }
  }
  const row = Object.assign({ id: newId_(key[0].toUpperCase()), createdAt: now }, item, { updatedAt: now });
  delete row._row;
  return insert_(key, row);
}

function remove_(key, id) {
  const cur = find_(readAll_(key), id);
  if (cur) sheet_(key).deleteRow(cur._row);
  return true;
}

function encode_(k, v) {
  if (v === undefined || v === null) return '';
  if (LISTS.indexOf(k) >= 0) return list_(v).join(', ');
  if (BOOLS.indexOf(k) >= 0) return v === false || v === 'false' ? 'FALSE' : 'TRUE';
  if (NUMERIC.indexOf(k) >= 0) return v === '' ? '' : Number(v) || 0;
  if (VALUE_MAPS[k] && VALUE_MAPS[k][v]) return VALUE_MAPS[k][v];
  if (Array.isArray(v) || typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function decode_(k, v) {
  if (v instanceof Date && k === 'time') return Utilities.formatDate(v, ss_().getSpreadsheetTimeZone(), 'HH:mm'); // 시트에 직접 입력한 시간
  if (v instanceof Date) return /At$/.test(k) ? v.toISOString() : Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
  if (LISTS.indexOf(k) >= 0) return list_(v);
  if (BOOLS.indexOf(k) >= 0) return !(v === false || String(v).toUpperCase() === 'FALSE');
  if (NUMERIC.indexOf(k) >= 0) return v === '' ? '' : Number(String(v).replace(/[^\d.-]/g, '')) || 0;
  if (VALUE_MAPS[k]) {
    const m = VALUE_MAPS[k];
    for (const code in m) if (m[code] === v) return code;
  }
  return v === null ? '' : String(v);
}

function format_(k) {
  if (NUMERIC.indexOf(k) >= 0) return ['force', 'actuationForce', 'bottomOut', 'springLength', 'unitCny'].indexOf(k) >= 0 ? '0.##' : '#,##0';
  return '@'; // 연락처 앞자리 0, 날짜 문자열이 바뀌지 않도록 일반 텍스트로
}

// ===================== 도우미 =====================
function requireAdmin_(token) {
  const pw = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  need_(pw, '관리자 비밀번호(ADMIN_PASSWORD)가 설정되지 않았습니다', 'setup');
  need_(token && String(token) === pw, '관리자 인증이 필요합니다', 'unauthorized');
}
function find_(list, id) { for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
function clean_(o) { const c = Object.assign({}, o); delete c._row; return c; }
function num_(v) { return Number(v) || 0; }
function str_(v) { return v === undefined || v === null ? '' : String(v).trim(); }
function list_(v) { return Array.isArray(v) ? v.map(String) : String(v || '').split(',').map(function (s) { return s.trim(); }).filter(String); }
function now_() { return new Date().toISOString(); }
function today_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function newId_(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function need_(cond, msg, code) { if (!cond) fail_(msg, code || 'invalid'); }
function fail_(msg, code) { const e = new Error(msg); e.code = code; throw e; }
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

// ===================== 설치 / 관리 =====================
/** 편집기에서 한 번 실행: 시트와 드라이브 폴더를 만들고 설정을 확인합니다. */
function setup() {
  Object.keys(SHEETS).forEach(sheet_);
  const def = ss_().getSheetByName('시트1') || ss_().getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss_().getSheets().length > 1) ss_().deleteSheet(def);
  const root = rootFolder_();
  subFolder_('사진'); subFolder_('주문의뢰');
  ss_().setSpreadsheetTimeZone('Asia/Seoul');
  const props = PropertiesService.getScriptProperties();
  console.log('드라이브 폴더: ' + root.getUrl());
  console.log(props.getProperty('ADMIN_PASSWORD') ? '✓ ADMIN_PASSWORD 설정됨' : '✗ ADMIN_PASSWORD가 없습니다. 프로젝트 설정 → 스크립트 속성에서 추가하세요.');
  console.log(props.getProperty('TOSS_SECRET_KEY') ? '✓ TOSS_SECRET_KEY 설정됨' : '- TOSS_SECRET_KEY 없음 (온라인 결제를 쓸 때 추가)');
  console.log(props.getProperty('NOTIFY_EMAIL') ? '✓ NOTIFY_EMAIL 설정됨' : '- NOTIFY_EMAIL 없음 (이메일 알림을 받으려면 추가)');
  if (CONFIG.CALENDAR_SYNC) console.log('예약 캘린더: ' + calendar_().getName());
  // 매일 아침 할 일 메일 (다시 실행해도 하나만 유지)
  ScriptApp.getProjectTriggers().forEach(function (tr) { if (tr.getHandlerFunction() === 'dailyReport') ScriptApp.deleteTrigger(tr); });
  ScriptApp.newTrigger('dailyReport').timeBased().everyDays(1).atHour(CONFIG.DAILY_REPORT_HOUR).inTimezone('Asia/Seoul').create();
  // 외부 요청 권한을 미리 받아 둠 (엑셀 변환, 결제 승인에 필요)
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
  console.log('설치 완료. 이제 배포 → 새 배포 → 웹 앱으로 배포하세요.');
}

/** 편집기에서 실행: 주문의뢰 엑셀 파일을 지금 다시 만듭니다. */
function exportRequestsNow() { exportRequestsXlsx_(); console.log('엑셀 저장 완료: ' + subFolder_('주문의뢰').getUrl()); }
