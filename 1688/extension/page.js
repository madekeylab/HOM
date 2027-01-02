/* 1688 화면 안에서 실행되는 함수. 다른 함수를 부르지 않고 혼자 동작해야 합니다.
   필요한 항목만 골라 돌려주며, 받는 사람 이름 · 주소 · 전화번호는 읽지 않습니다. */

/** 주문 목록 한 쪽 읽기. 화면이 쓰는 검색을 그대로 부름 */
async function readListPage(opt) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const find = () => { // shadow DOM 안까지 찾아봄
    const todo = [document];
    while (todo.length) for (const el of todo.pop().querySelectorAll('*')) {
      if (el.orderListService && typeof el.orderListService.searchOrders === 'function') return el.orderListService;
      if (el.shadowRoot) todo.push(el.shadowRoot);
    }
    return null;
  };
  let s = null;
  for (let t = 0; t < 40 && !(s = find()); t++) await sleep(500);
  if (!s) return { error: 'noservice' };
  // 화면이 처음 스스로 읽는 것이 끝난 뒤에 시작
  for (let t = 0; t < 30 && !s.orders && !s.error; t++) await sleep(500);

  s.changeParams(Object.assign({}, s.getDefaultParams ? s.getDefaultParams() : {}, { orderDate: opt.period || '', startDate: '', endDate: '', tradeStatus: '', orderIds: '', word: '' }));
  s.changePageSize(opt.pageSize);
  let fail = '';
  await Promise.race([
    Promise.resolve(s.searchOrders(opt.page)).catch((e) => { fail = (e && (e.errorMessage || e.message)) || 'search'; }),
    sleep(opt.timeout || 30000).then(() => { fail = fail || 'timeout'; }),
  ]);
  if (fail || s.error) return { error: fail || 'search' };
  if (Number(s.page) !== opt.page) return { error: 'page' };
  await sleep(opt.settle ?? 3000); // 배송 정보는 목록보다 늦게 채워짐

  const text = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v));
  const fen = (v) => (text(v) === '' || isNaN(Number(v)) ? null : Number(v) / 100);
  const waysIn = (root) => { // 목록에 표시되는 송장번호
    const out = [], seen = new Set();
    const NAMES = /顺丰|中通|圆通|申通|韵达|极兔|京东|邮政|EMS|德邦|百世|天天|丰网|跨越|安能|壹米滴答|优速|宅急送/;
    (function walk(v, depth, near) { // near: 송장번호와 같은 줄의 글자
      if (!v || typeof v !== 'object' || depth > 8 || seen.has(v)) return; seen.add(v);
      const no = v.semanticType === 'WAYBILL_NO' ? text(v.copyValue) : text(v.mailNo);
      if (/^[A-Za-z0-9-]{8,30}$/.test(no) && !out.some((w) => w.no === no)) out.push({ no, company: text(v.realLogisticsCompanyName || v.logisticsCompanyName || v.cpName || v.companyName) || (near.match(NAMES) || [''])[0] });
      const line = Array.isArray(v) && v.some((x) => x && x.semanticType) ? v.map((x) => text(x && x.text)).join(' ') : near;
      Object.values(v).forEach((x) => walk(x, depth + 1, line));
    })(root, 0, '');
    return out;
  };
  const orders = (s.orders || []).map((o) => {
    const seller = o.sellerInfo || {};
    return {
      id: text(o.id), status: text(o.status), date: text(o.gmtCreate), payDate: text(o.gmtPayment), seller: text(seller.companyName || seller.loginId),
      carriage: fen(o.carriage), paid: fen(o.sumPayment), ways: waysIn({ a: o.fulfillmentSummary, b: o.logisticsTrace }), shipped: o.fulfillmentSummary ? Number(o.fulfillmentSummary.validWaybillCount) || 0 : 0,
      entries: (o.orderEntries || []).map((e) => {
        const q = e.quantity, x = e.entryExtension || {}, spec = (e.specInfo && e.specInfo.specItems) || [];
        return {
          id: text(e.entryId || e.id), name: text(e.productName), offerId: text(e.sourceId), option: spec.map((i) => text(i.specValue)).filter(Boolean).join(' / '),
          qty: q && typeof q === 'object' ? text(q.realAmountStr ?? q.realAmount) : text(q), price: text(e.price) || fen(e.actualUnitPrice),
          trackingNo: text(x.trackingNo).trim(), refund: /refundsuccess/i.test(text(x.refundStatus) + text(x.refundStatusForAs)),
        };
      }),
    };
  });
  return { orders, total: Number(s.total) || 0, pageSize: Number(s.pageSize) || opt.pageSize };
}

/** 주문 상세 화면에서 송장번호 · 택배사 · 배송비 읽기 */
async function readDetailPage(opt) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v));
  const fen = (v) => (text(v) === '' || isNaN(Number(v)) ? null : Number(v) / 100);
  const look = () => {
    let model = null, packs = null; const todo = [document];
    while (todo.length) for (const el of todo.pop().querySelectorAll('*')) {
      const m = el.orderModel; if (!model && m && text(m.id) === opt.id) model = m;
      if (!packs && text(el.id) === opt.id && Array.isArray(el.usersData) && el.usersData.length) packs = el.usersData;
      if (el.shadowRoot) todo.push(el.shadowRoot);
    }
    return { model, packs };
  };
  let r = look();
  for (let t = 0; t < (opt.tries || 24) && !(r.model && r.packs); t++) { await sleep(500); r = look(); }
  if (!r.model && !r.packs) return { error: 'nodetail' };
  const ways = [];
  for (const p of r.packs || []) {
    const ids = []; (p.deliveryOrderItemPackDTOList || []).forEach((i) => Object.entries(i || {}).forEach(([k, v]) => { if (/entryId/i.test(k) && text(v)) ids.push(text(v)); }));
    const no = text(p.mailNo || p.logisticsBillNo).trim();
    if (/^[A-Za-z0-9-]{8,30}$/.test(no)) ways.push({ no, company: text(p.realLogisticsCompanyName || p.logisticsCompanyName), entryIds: ids });
  }
  const m = r.model || {};
  return { ways, carriage: fen(m.carriage), paid: null, date: text(m.gmtCreate) };
}
if (typeof module !== 'undefined') module.exports = { readListPage, readDetailPage };
