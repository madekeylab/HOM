/* 서버 코드 시험: node --test tests/server.test.js  (구글 계정 없이 가짜 시트·캘린더·메일로 실행) */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');

function server(props = {}) {
  const sheets = {}, mails = [], triggers = [], events = {}; let evN = 0, calFail = false;
  const mkSheet = (name) => {
    const g = []; let max = 1000;
    const sh = {
      g, getName: () => name, getLastRow: () => { let n = g.length; while (n && !(g[n - 1] || []).some((v) => v !== '' && v != null)) n--; return n; },
      getLastColumn: () => Math.max(0, ...g.map((r) => (r || []).length)), getMaxRows: () => max, insertRowsAfter: (_, n) => { max += n; }, setFrozenRows() {}, deleteRow: (r) => g.splice(r - 1, 1),
      getRange: (r, c, h = 1, w = 1) => {
        if (r + h - 1 > max) throw new Error('범위가 시트를 벗어남');
        const o = { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (g[r - 1 + i] || [])[c - 1 + j] ?? '')),
          setValues: (v) => { assert.equal(v.length, h); v.forEach((row, i) => { assert.equal(row.length, w); g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((x, j) => (g[r - 1 + i][c - 1 + j] = x)); }); return o; },
          setNumberFormats: (v) => { assert.equal(v.length, h); return o; }, setFontWeight: () => o, setBackground: () => o };
        return o;
      },
    };
    return sh;
  };
  const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = mkSheet(n)), getSheets: () => Object.values(sheets), setSpreadsheetTimeZone() {}, getSpreadsheetTimeZone: () => 'Asia/Seoul' };
  const cal = {
    getId: () => 'cal', getName: () => '메이드키 예약', getEventById: (id) => events[id] || null,
    createEvent: (title, start, end, o) => {
      if (calFail) throw new Error('캘린더 오류');
      const id = 'ev' + ++evN, e = { title, start, end, desc: o.description, rem: ['기본'], getId: () => id, setTitle: (t) => (e.title = t), setTime: (s, x) => { e.start = s; e.end = x; }, setDescription: (d) => (e.desc = d), removeAllReminders: () => (e.rem = []), addPopupReminder: (m) => e.rem.push(m), deleteEvent: () => delete events[id] };
      return (events[id] = e);
    },
  };
  const P = Object.assign({ ADMIN_PASSWORD: 'pw', NOTIFY_EMAIL: 'owner@example.com' }, props);
  const folder = { getUrl: () => 'u', getId: () => 'f', isTrashed: () => false, getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder };
  const ctx = {
    console: { log() {}, error() {} }, Date, JSON,
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => P[k] || null, setProperty: (k, v) => (P[k] = v) }) },
    ContentService: { createTextOutput: (s) => ({ setMimeType: () => s }), MimeType: {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    Utilities: { formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value])); return f === 'HH:mm' ? `${p.hour}:${p.minute}` : `${p.year}-${p.month}-${p.day}`; } },
    CalendarApp: { getCalendarById: () => cal, getOwnedCalendarsByName: () => [], createCalendar: () => cal },
    MailApp: { sendEmail: (to, s, b) => mails.push({ to, s, b }) },
    ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1), newTrigger: (h) => { const b = { timeBased: () => b, everyDays: () => b, atHour: () => b, inTimezone: () => b, create: () => triggers.push({ getHandlerFunction: () => h }) }; return b; } },
    DriveApp: { getFolderById: () => folder, getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder }, UrlFetchApp: { fetch() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8') + '\nCONFIG.EXPORT_REQUESTS_XLSX=false;this.X={LABELS,BASE_COLUMNS,label_,SHEETS};', ctx);
  const raw = (action, data, token = 'pw') => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, data, token }) } }));
  const call = (a, d) => { const r = raw(a, d); assert.ok(r.ok, r.error); return r.data; };
  return { ctx, sheets, mails, triggers, events, raw, call, today: ctx.today_(), setCalFail: (v) => (calFail = v) };
}
const day = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('시트마다 한글 제목이 겹치지 않음', () => {
  const { X } = server().ctx;
  for (const k of Object.keys(X.SHEETS)) { const all = Object.keys(X.LABELS).map((l) => X.label_(k, l)); const dup = all.filter((l, i) => all.indexOf(l) !== i); const used = X.BASE_COLUMNS[k].map((c) => X.label_(k, c)); assert.deepEqual(used.filter((l) => dup.includes(l)), [], k); }
});
test('관리자 비밀번호 없이는 예약·고객·가져오기를 쓸 수 없음', () => {
  const s = server();
  for (const [a, d] of [['list', { sheet: 'bookings' }], ['list', { sheet: 'customers' }], ['upsert', { sheet: 'bookings', item: {} }], ['importRequests', { items: [{ name: 'a' }] }]]) assert.equal(s.raw(a, d, 'x').code, 'unauthorized');
});
test('고객 접수: 유입 경로 저장, 메일 발송, 관리자 항목은 무시', () => {
  const s = server(); const r = s.raw('submitRequest', { item: { name: '가', phone: '010-0000-0001', services: ['윤활'], agree: true, source: '당근', quote: 1, status: '완료' } }, '');
  assert.ok(r.ok); const [q] = s.call('list', { sheet: 'requests' });
  assert.equal(q.source, '당근'); assert.equal(q.status, '접수'); assert.ok(!q.quote); assert.equal(q.phone, '010-0000-0001');
  assert.equal(s.mails.length, 1); assert.match(s.mails[0].s, /새 주문의뢰: 가/);
});
test('메일 주소가 없으면 보내지 않고 접수는 성공', () => { const s = server({ NOTIFY_EMAIL: '' }); assert.ok(s.raw('submitRequest', { item: { name: '가', phone: '1', agree: true } }, '').ok); assert.equal(s.mails.length, 0); });
test('예전 시트에 새 열이 추가되고 기존 값은 유지', () => {
  const s = server(); s.sheets['주문의뢰'] = null; s.ctx.sheet_('requests'); const sh = s.sheets['주문의뢰'];
  sh.g[0] = ['접수일시', '상태', '이름', '연락처', '개인정보 동의', 'ID']; sh.g[1] = ['2026-01-01T00:00:00Z', '접수', '나', '010', 'TRUE', 'R1'];
  s.call('upsert', { sheet: 'requests', item: { id: 'R1', quote: 50000, checks: ['키 눌림', '스위치 휨'], followUpDate: '2026-01-02' } });
  const [r] = s.call('list', { sheet: 'requests' }); assert.equal(r.name, '나'); assert.equal(r.quote, 50000); assert.deepEqual(r.checks, ['키 눌림', '스위치 휨']); assert.equal(r.followUpDate, '2026-01-02');
});
test('예약: 캘린더 등록 → 수정 → 취소 → 다시 예정 → 삭제', () => {
  const s = server(); const save = (i) => s.call('upsert', { sheet: 'bookings', item: i });
  const b = save({ date: '2026-12-31', time: '14:00', duration: 90, type: '클래스', status: '예정', name: '다', people: 2 });
  const e = s.events[b.eventId]; assert.equal(e.title, '[클래스] 다 2명'); assert.equal(e.start.toISOString(), '2026-12-31T05:00:00.000Z'); assert.equal(e.end - e.start, 90 * 6e4); assert.deepEqual([...e.rem], [60, 10]);
  assert.equal(save({ id: b.id, time: '15:00' }).eventId, b.eventId); assert.equal(e.start.toISOString(), '2026-12-31T06:00:00.000Z'); assert.equal(Object.keys(s.events).length, 1);
  assert.equal(save({ id: b.id, status: '취소' }).eventId, ''); assert.equal(Object.keys(s.events).length, 0);
  assert.ok(save({ id: b.id, status: '예정' }).eventId); s.call('remove', { sheet: 'bookings', id: b.id });
  assert.equal(Object.keys(s.events).length, 0); assert.equal(s.call('list', { sheet: 'bookings' }).length, 0);
});
test('캘린더가 실패해도 예약은 저장되고 이유를 알려 줌', () => { const s = server(); s.setCalFail(true); const b = s.call('upsert', { sheet: 'bookings', item: { date: '2026-12-31', time: '14:00', name: '라' } }); assert.match(b.calendarError, /캘린더/); const l = s.call('list', { sheet: 'bookings' }); assert.equal(l.length, 1); assert.ok(!('calendarError' in l[0])); });
test('날짜·시간이 잘못된 예약은 거절', () => { const s = server(); assert.ok(!s.raw('upsert', { sheet: 'bookings', item: { date: '12/31', time: '14:00', name: 'x' } }).ok); assert.ok(!s.raw('upsert', { sheet: 'bookings', item: { date: '2026-12-31', name: 'x' } }).ok); });
test('1000줄이 넘어도 가져오기와 추가가 됨', () => {
  const s = server(); s.call('importRequests', { items: Array.from({ length: 1000 }, (_, i) => ({ name: '손님' + i, quote: i })) }); s.raw('submitRequest', { item: { name: '새', phone: '1', agree: true } }, '');
  const l = s.call('list', { sheet: 'requests' }); assert.equal(l.length, 1001); assert.equal(new Set(l.map((x) => x.id)).size, 1001); assert.equal(l[5].status, '완료'); assert.equal(l[5].agree, false);
});
test('아침 메일: 해당하는 항목만', () => {
  const s = server(), t = s.today; const req = (i) => s.call('upsert', { sheet: 'requests', item: Object.assign({ status: '작업중' }, i) }), bk = (i) => s.call('upsert', { sheet: 'bookings', item: Object.assign({ status: '예정', time: '14:00', type: '맡기기' }, i) });
  assert.equal(s.ctx.dailyReport(), false);
  bk({ name: '오늘손님', date: t }); bk({ name: '내일손님', date: day(t, 1) }); bk({ name: '지난손님', date: day(t, -1) }); bk({ name: '취소손님', date: t, status: '취소' });
  req({ name: '연락밀림', followUpDate: day(t, -2), followUpNote: '색상' }); req({ name: '연락나중', followUpDate: day(t, 2) }); req({ name: '납기오늘', dueDate: t }); req({ name: '외상', status: '완료', quote: 50000, deposit: 20000 }); req({ name: '취소의뢰', status: '취소', followUpDate: t });
  assert.equal(s.ctx.dailyReport(), true); const b = s.mails.pop().b;
  for (const n of ['오늘손님', '지난손님', '연락밀림', '납기오늘', '외상', '30000원']) assert.ok(b.includes(n), n);
  for (const n of ['내일손님', '취소손님', '연락나중', '취소의뢰']) assert.ok(!b.includes(n), n);
});
test('setup을 여러 번 실행해도 아침 알림은 하나', () => { const s = server(); s.ctx.setup(); s.ctx.setup(); assert.equal(s.triggers.length, 1); assert.ok(s.sheets['예약'] && s.sheets['고객']); });
test('중국 주문: 추가, 송장만 채우기, 중복 안 만듦', () => {
  const s = server(), it = { orderNo: '1234567890123456789', productName: '조커축', option: '보라', qty: 300, unitCny: 0.29, unitCost: 56.6, site: '1688' };
  assert.deepEqual(s.call('importPurchases', { items: [it, { productName: '번호 없음', qty: 1 }] }), { added: 2, updated: 0, same: 0 });
  assert.deepEqual(s.call('importPurchases', { items: [{ ...it, trackingNo: '073100000000001', courier: '中通' }] }), { added: 0, updated: 1, same: 0 });
  assert.deepEqual(s.call('importPurchases', { items: [{ ...it, trackingNo: '999' }] }), { added: 0, updated: 0, same: 1 });
  const o = s.call('list', { sheet: 'purchases' })[0];
  assert.deepEqual([o.orderNo, o.trackingNo, o.courier, o.status, o.unitCny, o.site], ['1234567890123456789', '073100000000001', '中通', '배송중', 0.29, '1688']);
  assert.equal(s.raw('importPurchases', { items: [{ productName: 'x', qty: 0 }] }).ok, false);
  assert.equal(s.raw('importPurchases', { items: [it] }, 'x').code, 'unauthorized');
});
test('배대지 등록·한국 출고·입고: 배송비 포함 원가, 재고에 안 넣기', () => {
  const s = server(); s.call('upsert', { sheet: 'products', item: { id: 'P1', name: '조커축', category: 'switch', stock: 5, cost: 100 } });
  s.call('importPurchases', { items: [{ productName: '조커축', qty: 100, unitCost: 56.6, shipping: 1000, trackingNo: 'T1' }, { productName: '폴리백', qty: 500, trackingNo: 'T1' }] });
  const [a, b] = s.call('list', { sheet: 'purchases' });
  s.call('patchPurchases', { items: [{ id: a.id, status: '한국행', freight: 3000 }, { id: b.id, status: '한국행', freight: 500 }] });
  assert.equal(s.raw('patchPurchases', { items: [{ id: a.id, status: '입고완료' }] }).ok, false);
  const r = s.call('receivePurchase', { id: a.id, productId: 'P1', landed: true, updateCost: true });
  assert.equal(r.product.stock, 105); assert.equal(r.product.cost, 97); assert.equal(r.purchase.productId, 'P1');
  assert.equal(s.raw('receivePurchase', { id: b.id }).code, 'not_found');
  assert.equal(s.call('receivePurchase', { id: b.id, noStock: true }).purchase.status, '입고완료');
  assert.equal(s.raw('receivePurchase', { id: a.id, productId: 'P1' }).ok, false);
  assert.equal(s.raw('patchPurchases', { items: [{ id: a.id, status: '취소' }] }).ok, false);
});
