/* 표(엑셀 · CSV · 붙여 넣은 표)에서 주문 읽기 */
(function (M) {
  const { str, toNum, digitsOf, longNo, courierIn, dateIn, siteIn, finish } = M;

  /** 탭 또는 쉼표로 나뉜 표. 따옴표 안의 줄바꿈 지원 */
  function splitTable(text) {
    text = String(text).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    const first = text.split('\n').find((l) => l.trim()) || '';
    const sep = first.includes('\t') ? '\t' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  // 제목 → 항목. 위에 있는 규칙이 먼저 적용됨
  const HEADERS = [
    ['orderNo', /^(订单编号|订单号|구매주문번호|주문번호)/], ['krTracking', /^한국송장/], ['tracking', /运单号|物流单号|快递单号|송장|운송장/], ['courier', /物流公司|快递公司|택배사/],
    ['status', /订单状态|交易状态|^상태/], ['date', /^(订单创建时间|创建时间|下单时间|订单付款时间|付款时间|날짜|주문일|발주일)/],
    ['seller', /卖家|店铺|판매자/], ['freight', /^국제/], ['shipping', /运费|배송비/], ['total', /实付|总金额|总价|合计|합계|총액/], ['krw', /한화|원화|\(원\)|^원가/],
    ['unit', /单价|^(가격|단가|개당가격|위안)/], ['qty', /数量|갯수|개수|수량/], ['link', /链接|링크/], ['site', /^구매처|^平台/],
    ['option', /规格|属性|颜色|^SKU$|색상|옵션|型号/i], ['name', /标题|商品名|货品名|宝贝名|品名|^商品$|^货品$|^(물품|품명|상품|제품|이름)/],
  ];
  function findHeader(rows) {
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const cols = {};
      rows[r].forEach((h, c) => { const t = str(h).replace(/\s/g, ''); const f = t && HEADERS.find(([, re]) => re.test(t)); if (f) (cols[f[0]] = cols[f[0]] || []).push(c); });
      if (cols.name && Object.keys(cols).length >= 2) return { row: r, cols };
    }
    return null;
  }

  const CLOSED = /交易关闭|已取消|订单取消|已关闭|退款成功/;
  function fromTable(rows, site) {
    const h = findHeader(rows); if (!h) return null;
    const out = [], warn = []; let last = {}, lost = 0, closed = 0;
    for (const r of rows.slice(h.row + 1)) {
      const g = (k) => { for (const c of h.cols[k] || []) { const v = str(r[c]); if (v) return v; } return ''; };
      if (!r.some((v) => str(v))) { last = {}; continue; }
      const no = longNo(g('orderNo')); if (no.lost) lost++;
      const tr = longNo(digitsOf(g('tracking')).replace(/^[^\dA-Z]+/i, '').replace(/^.*[:：]/, '')); if (tr.lost) lost++;
      let o = { orderNo: no.v, date: dateIn(g('date')), seller: g('seller'), trackingNo: tr.v, courier: courierIn(g('courier')) || courierIn(g('tracking')), status: g('status'), site: siteIn(g('site')) };
      // 합쳐진 칸: 한 주문의 둘째 상품부터는 주문 정보가 비어 있음
      const cont = h.cols.orderNo && !o.orderNo && !no.lost && last.orderNo;
      if (cont) for (const k of Object.keys(o)) if (!o[k]) o[k] = last[k];
      last = o;
      const name = g('name'); if (!name) continue;
      if (CLOSED.test(o.status)) { closed++; continue; }
      out.push(Object.assign({}, o, { site: o.site || site, name, option: g('option'), qty: toNum(g('qty')), unitCny: toNum(g('unit')), shipCny: toNum(g('shipping')) || 0, total: toNum(g('total')), url: /^https?:/.test(g('link')) ? g('link') : '' }));
    }
    if (lost) warn.push(`엑셀에서 뒷자리가 깨진 번호 ${lost}개는 비워 두었습니다. 원래 파일을 그대로 올리거나 직접 입력하세요.`);
    if (closed) warn.push(`취소된 주문 ${closed}줄은 뺐습니다.`);
    return finish(out, warn);
  }

  Object.assign(M, { splitTable, fromTable });
})(globalThis.MKC = globalThis.MKC || {});
