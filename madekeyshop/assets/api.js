/*
 * 메이드키 데이터 연결
 *  - 구글 연동 모드: config.js의 API_URL(Google Apps Script)로 요청 → 구글 시트/드라이브에 저장
 *  - 데모 모드: API_URL이 비어 있으면 같은 기능을 이 브라우저(localStorage)에서 흉내냄
 * 화면 코드는 어느 모드든 API.call('동작', 데이터) 하나만 씁니다.
 * 동작 목록과 규칙은 apps-script/Code.gs와 같게 유지하세요.
 */
(function () {
  const CFG = window.MK_CONFIG || {};
  const URL_ = (CFG.API_URL || '').trim();
  const TOKEN_KEY = 'mk-admin-token';
  const DB_KEY = 'mk-db-v1';
  const SHEETS = ['products', 'sales', 'requests', 'bookings', 'customers', 'purchases', 'payments'];
  // 고객용 화면에 절대 보내지 않는 항목 (구매가, 구매처 링크 등)
  const PRIVATE_FIELDS = ['cost', 'link', 'linkPdd', 'link1688', 'linkTaobao', 'linkCoupang', 'minStock', 'preferredSite', 'internalMemo'];

  class ApiError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

  // ---------------- 구글 연동 ----------------
  async function remote(action, data) {
    let res;
    try {
      res = await fetch(URL_, {
        method: 'POST',
        // text/plain: 브라우저 사전 요청(CORS preflight) 없이 Apps Script로 보내기 위함
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data, token: localStorage.getItem(TOKEN_KEY) || '' }),
      });
    } catch (e) { throw new ApiError('서버에 연결할 수 없습니다 (인터넷 또는 API_URL 확인)', 'network'); }
    let body;
    try { body = await res.json(); } catch (e) { throw new ApiError('서버 응답을 읽을 수 없습니다. Apps Script 배포 설정(액세스: 모든 사용자)을 확인하세요.', 'bad_response'); }
    if (!body.ok) throw new ApiError(body.error || '알 수 없는 오류', body.code || 'error');
    return body.data;
  }

  // ---------------- 데모 모드 (브라우저 저장) ----------------
  const db = {
    load() {
      let d; try { d = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) { d = null; }
      d = d || {}; SHEETS.forEach((s) => { if (!Array.isArray(d[s])) d[s] = []; });
      return d;
    },
    save(d) {
      try { localStorage.setItem(DB_KEY, JSON.stringify(d)); }
      catch (e) { throw new ApiError('브라우저 저장 공간이 가득 찼습니다. 사진 크기를 줄이거나 구글 연동을 사용하세요.', 'quota'); }
    },
  };
  const id = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const n = (v) => Number(v) || 0;
  const need = (cond, msg, code = 'invalid') => { if (!cond) throw new ApiError(msg, code); };

  function applySale(d, { productId, qty, unitPrice, channel, customer, memo, orderId, date }) {
    const p = d.products.find((x) => x.id === productId);
    need(p, '제품을 찾을 수 없습니다', 'not_found');
    qty = n(qty); need(qty > 0, '수량을 확인하세요');
    need(n(p.stock) >= qty, `재고가 부족합니다 (현재 ${n(p.stock)}개)`, 'out_of_stock');
    p.stock = n(p.stock) - qty;
    const price = unitPrice === undefined || unitPrice === '' ? n(p.price) : n(unitPrice);
    const sale = {
      id: id('S'), createdAt: new Date().toISOString(), date: date || new Date().toISOString().slice(0, 10),
      productId: p.id, productName: p.name, category: p.category, qty,
      unitPrice: price, unitCost: n(p.cost), revenue: price * qty, cost: n(p.cost) * qty, margin: (price - n(p.cost)) * qty,
      channel: channel || '매장', customer: customer || '', memo: memo || '', orderId: orderId || '',
    };
    d.sales.push(sale);
    return sale;
  }

  const local = {
    ping: () => true,
    list({ sheet }) { need(SHEETS.includes(sheet), '잘못된 시트'); return db.load()[sheet]; },
    upsert({ sheet, item }) {
      need(SHEETS.includes(sheet), '잘못된 시트');
      const d = db.load(); const list = d[sheet];
      if (sheet === 'bookings') {
        const b = Object.assign({}, list.find((x) => x.id === item.id), item);
        need(/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') && /^\d{2}:\d{2}$/.test(b.time || ''), '예약 날짜와 시간을 확인하세요');
        need(b.name, '이름을 입력하세요');
      }
      const now = new Date().toISOString();
      if (item.id) {
        const i = list.findIndex((x) => x.id === item.id);
        if (i >= 0) { list[i] = Object.assign({}, list[i], item, { updatedAt: now }); db.save(d); return list[i]; }
      }
      const row = Object.assign({ id: id(sheet[0].toUpperCase()), createdAt: now }, item, { updatedAt: now });
      list.push(row); db.save(d); return row;
    },
    remove({ sheet, id: rid }) {
      const d = db.load(); d[sheet] = d[sheet].filter((x) => x.id !== rid); db.save(d); return true;
    },
    uploadImage({ dataUrl }) { return { url: dataUrl }; },
    recordSale(data) { const d = db.load(); const s = applySale(d, data); db.save(d); return s; },
    cancelSale({ id: sid, restoreStock }) {
      const d = db.load(); const s = d.sales.find((x) => x.id === sid); need(s, '판매 기록을 찾을 수 없습니다', 'not_found');
      if (restoreStock) { const p = d.products.find((x) => x.id === s.productId); if (p) p.stock = n(p.stock) + n(s.qty); }
      d.sales = d.sales.filter((x) => x.id !== sid); db.save(d); return true;
    },
    receivePurchase({ id: pid, updateCost, landed, noStock, productId }) {
      const d = db.load(); const po = d.purchases.find((x) => x.id === pid); need(po, '발주 기록을 찾을 수 없습니다', 'not_found');
      need(po.status !== '입고완료', '이미 입고 처리된 발주입니다');
      let p = null;
      if (!noStock) {
        p = d.products.find((x) => x.id === (productId || po.productId)); need(p, '제품을 찾을 수 없습니다', 'not_found');
        p.stock = n(p.stock) + n(po.qty);
        const cost = n(po.unitCost) + (landed && n(po.qty) ? (n(po.shipping) + n(po.freight)) / n(po.qty) : 0);
        if (updateCost && n(po.unitCost) > 0) p.cost = Math.round(cost);
        po.productId = p.id;
      }
      po.status = '입고완료'; po.receivedAt = new Date().toISOString();
      db.save(d); return { purchase: po, product: p };
    },
    importPurchases({ items }) {
      need(Array.isArray(items) && items.length > 0 && items.length <= 500, '한 번에 1~500줄까지 저장할 수 있습니다');
      const d = db.load(), now = new Date().toISOString(), key = (x) => [x.orderNo, x.productName, x.option || ''].join('|');
      const old = d.purchases.filter((x) => x.orderNo); let added = 0, updated = 0, same = 0;
      items.forEach((it, i) => {
        need(it.productName && n(it.qty) > 0, '상품 이름과 수량을 확인하세요');
        const at = it.orderNo ? old.findIndex((x) => key(x) === key(it)) : -1;
        if (at < 0) {
          d.purchases.push(Object.assign({ createdAt: now, date: now.slice(0, 10) }, it, { id: id('O') + i.toString(36).padStart(2, '0'), status: it.trackingNo ? '배송중' : '주문완료', updatedAt: now })); added++; return;
        }
        const cur = old.splice(at, 1)[0];
        if (cur.trackingNo || !it.trackingNo) { same++; return; }
        cur.trackingNo = it.trackingNo; cur.courier = it.courier || cur.courier || '';
        if (['주문예정', '주문완료'].includes(cur.status)) cur.status = '배송중';
        cur.updatedAt = now; updated++;
      });
      db.save(d); return { added, updated, same };
    },
    patchPurchases({ items }) {
      need(Array.isArray(items) && items.length > 0, '고칠 주문이 없습니다');
      const d = db.load(), now = new Date().toISOString();
      items.forEach((it) => {
        const cur = d.purchases.find((x) => x.id === it.id); need(cur, '발주 기록을 찾을 수 없습니다', 'not_found');
        need(cur.status !== '입고완료' && it.status !== '입고완료', '입고는 입고 처리로만 바꿀 수 있습니다');
        Object.assign(cur, it, { updatedAt: now });
      });
      db.save(d); return { count: items.length };
    },
    publicProducts() {
      return db.load().products
        .filter((p) => p.showroom !== false && p.showroom !== 'false')
        .map((p) => { const o = Object.assign({}, p); PRIVATE_FIELDS.forEach((k) => delete o[k]); return o; });
    },
    submitRequest({ item }) {
      need(item && item.name && item.phone, '이름과 연락처를 입력하세요');
      need(item.agree, '개인정보 수집에 동의해 주세요');
      const d = db.load();
      const row = Object.assign({}, item, { id: id('R'), createdAt: new Date().toISOString(), status: '접수', source: String(item.source || '').slice(0, 20) || '홈페이지' });
      d.requests.push(row); db.save(d); return { id: row.id };
    },
    importRequests({ items }) {
      need(Array.isArray(items) && items.length > 0 && items.length <= 1000, '한 번에 1~1000건까지 가져올 수 있습니다');
      const d = db.load(); const now = new Date().toISOString();
      items.forEach((it, i) => {
        need(it.name || it.phone, '이름이나 연락처가 없는 줄이 있습니다');
        d.requests.push(Object.assign({ createdAt: now, status: '완료', agree: false }, it, { id: id('R') + i.toString(36).padStart(2, '0'), updatedAt: now }));
      });
      db.save(d); return { count: items.length };
    },
    createPayment({ productId, qty, customer }) {
      const d = db.load(); const p = d.products.find((x) => x.id === productId);
      need(p && p.showroom !== false, '판매 중인 제품이 아닙니다', 'not_found');
      qty = n(qty); need(qty > 0, '수량을 확인하세요');
      need(n(p.stock) >= qty, '재고가 부족합니다', 'out_of_stock');
      need(customer && customer.name && customer.phone, '이름과 연락처를 입력하세요');
      const shipping = customer.delivery === '택배' ? n(CFG.SHIPPING_FEE) : 0;
      const pay = {
        id: 'MK' + Date.now() + Math.random().toString(36).slice(2, 6).toUpperCase(),
        createdAt: new Date().toISOString(), status: '결제대기', productId: p.id, productName: p.name, qty,
        unitPrice: n(p.price), shipping, amount: n(p.price) * qty + shipping,
        customerName: customer.name, customerPhone: customer.phone, delivery: customer.delivery || '매장 픽업',
        address: customer.address || '', memo: customer.memo || '',
      };
      d.payments.push(pay); db.save(d);
      return { orderId: pay.id, amount: pay.amount, orderName: p.name + (qty > 1 ? ` ×${qty}` : '') };
    },
    confirmPayment({ orderId, amount }) {
      const d = db.load(); const pay = d.payments.find((x) => x.id === orderId);
      need(pay, '주문을 찾을 수 없습니다', 'not_found');
      const pub = (x) => ({ id: x.id, status: x.status, productName: x.productName, qty: x.qty, delivery: x.delivery, amount: x.amount, method: x.method });
      if (pay.status === '결제완료') return pub(pay);
      need(n(amount) === n(pay.amount), '결제 금액이 주문 금액과 다릅니다', 'amount_mismatch');
      applySale(d, { productId: pay.productId, qty: pay.qty, unitPrice: pay.unitPrice, channel: '쇼룸 결제',
        customer: `${pay.customerName} ${pay.customerPhone}`, memo: `${pay.delivery}${pay.address ? ' · ' + pay.address : ''}`, orderId: pay.id });
      pay.status = '결제완료'; pay.method = '데모 결제'; pay.approvedAt = new Date().toISOString();
      db.save(d); return pub(pay);
    },
    // 데모 전용: 예시 데이터 넣기 / 비우기
    loadSample({ data }) {
      const d = db.load();
      SHEETS.forEach((s) => { if (Array.isArray(data[s])) d[s] = d[s].concat(data[s].filter((x) => !d[s].some((y) => y.id === x.id))); });
      db.save(d); return true;
    },
    resetAll() { localStorage.removeItem(DB_KEY); return true; },
  };

  window.API = {
    mode: URL_ ? 'remote' : 'local',
    PRIVATE_FIELDS,
    token: () => localStorage.getItem(TOKEN_KEY) || '',
    setToken: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
    async call(action, data = {}) {
      if (URL_) return remote(action, data);
      const fn = local[action];
      if (!fn) throw new ApiError('지원하지 않는 동작: ' + action, 'unknown_action');
      // 실제 서버와 같은 비동기 흐름, 같은 깊은 복사 결과
      return JSON.parse(JSON.stringify(fn(JSON.parse(JSON.stringify(data)))));
    },
  };
})();
