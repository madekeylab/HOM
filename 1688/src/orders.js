/* 구매처에서 읽은 주문(모두 같은 모양)을 주문 줄로 바꾸고 엑셀로 만들기 */
(function (M) {
  const { str, toNum, courierIn, dateIn, makeXlsx, guessName } = M;

  const STATUS = { waitbuyerpay: '결제 전', waitsellersend: '발송 전', waitbuyerreceive: '배송중', waitselleract: '발송 전', confirm_goods: '받음', confirm_goods_but_not_fund: '받음', receivegoodsnormal: '받음', success: '완료', cancel: '취소', terminated: '취소', closed: '취소' };
  const statusOf = (s) => STATUS[str(s).toLowerCase()] || str(s);
  /** 화면에서 읽은 날짜: 글자 또는 1970년부터의 밀리초(중국 시각으로 바꿈) */
  const dayOf = (v) => (/^\d{12,13}$/.test(str(v)) ? new Date(Number(v) + 8 * 3600e3).toISOString().slice(0, 10) : dateIn(v));

  /** 상품이 어느 송장에 들어 있는지: 상자 안 상품 번호 → 하나뿐인 송장 → 첫 송장 */
  function wayOf(entry, ways) {
    if (ways.length < 2) return ways[0] || {};
    return ways.find((w) => (w.entryIds || []).includes(str(entry.id))) || {};
  }

  const SITE = { 1688: '1688', taobao: '타오바오', pdd: '핀둬둬' };
  const LINK = { 1688: (id) => `https://detail.1688.com/offer/${id}.html`, taobao: (id) => `https://item.taobao.com/item.htm?id=${id}`, pdd: (id) => `https://mobile.yangkeduo.com/goods.html?goods_id=${id}` };

  /** orders: page-*.js가 추려 준 주문. details: 주문번호 → 주문 상세에서 더 읽은 { ways, carriage, date } */
  function fromOrders(orders, details = {}) {
    const out = [], warn = [], seen = new Set(); let closed = 0;
    for (const o of orders) {
      const no = str(o.id), site = o.site || '1688', key = site + no; if (!no || seen.has(key)) continue; seen.add(key);
      const status = statusOf(o.status);
      if (status === '취소') { closed++; continue; }
      const d = details[no] || {}, ways = []; // 같은 송장은 한 번만
      for (const w of [...(o.ways || []), ...(d.ways || [])]) {
        const old = ways.find((x) => x.no === w.no);
        if (!old) ways.push({ ...w, entryIds: [...(w.entryIds || [])] });
        else { old.company = old.company || w.company; old.entryIds.push(...(w.entryIds || [])); }
      }
      const ship = toNum(d.carriage ?? o.carriage), paid = toNum(d.paid ?? o.paid);
      const rows = (o.entries || []).map((e) => {
        const own = str(e.trackingNo) ? { no: str(e.trackingNo), company: (ways.find((w) => w.no === str(e.trackingNo)) || {}).company } : wayOf(e, ways);
        return {
          site, orderNo: no, date: dayOf(o.date || d.date || o.payDate), seller: str(o.seller), status, name: str(e.name) || '(상품 이름 없음)', option: str(e.option),
          qty: toNum(e.qty), unitCny: toNum(e.price), shipCny: ship, trackingNo: str(own.no), courier: courierIn(own.company) || str(own.company),
          url: /^\d+$/.test(str(e.offerId)) ? LINK[site](e.offerId) : '', refund: !!e.refund, memo: [],
        };
      });
      if (!rows.length) { warn.push(`주문 ${no}은 상품을 읽지 못했습니다.`); continue; }
      if (ways.length > 1 && rows.some((r) => !r.trackingNo)) rows.forEach((r) => { if (!r.trackingNo) r.memo.push('송장 여러 개: ' + ways.map((w) => w.no).join(' / ')); });
      const sum = rows.reduce((s, r) => s + (r.unitCny || 0) * (r.qty || 0), 0) + (ship || 0);
      if (paid && Math.abs(sum - paid) >= 0.01) rows[0].memo.push(`실제 결제 ¥${paid} (할인 등 차이 ¥${Math.round((paid - sum) * 100) / 100})`);
      if (ship === '' && paid && paid - sum >= 0.01) rows[0].memo.push('배송비 확인 필요');
      rows.forEach((r) => { if (r.refund) r.memo.push('환불 있음'); r.memo = r.memo.join(', '); r.issues = [!r.qty && '수량', r.unitCny === '' && '단가'].filter(Boolean); });
      out.push(...rows);
    }
    if (closed) warn.push(`취소된 주문 ${closed}건은 뺐습니다.`);
    const blank = out.filter((r) => r.issues.length).length;
    if (blank) warn.push(`수량이나 단가를 읽지 못한 상품 ${blank}줄은 빈칸으로 두었습니다.`);
    return { items: out, warn };
  }

  const HEAD = ['주문일', '구매처', '주문번호', '상품', '옵션', '수량', '위안 단가', '위안 합계', '주문 배송비(위안)', '원화 단가', '원화 합계', '주문 배송비(원)', '적용 환율', '택배사', '중국 송장번호', '신고 품명', '상태', '판매자', '상품 링크', '메모'];
  const WIDTH = [12, 10, 24, 44, 24, 8, 10, 12, 16, 12, 14, 14, 10, 10, 20, 16, 12, 24, 40, 30];
  const cell = (v) => (v === null || v === undefined ? '' : v);
  /** 배송비는 주문에 한 번만 적음(더했을 때 맞도록). 원화는 위안에 환율을 곱해 원 단위로 반올림 */
  function tableOrders(items, rate) {
    let last = ''; const krw = (v) => (v === '' || v === null || v === undefined || !(rate > 0) ? '' : Math.round(v * rate));
    return items.map((i) => {
      const key = i.site + i.orderNo, first = key !== last; last = key;
      const sum = i.qty !== '' && i.unitCny !== '' ? Math.round(i.qty * i.unitCny * 100) / 100 : '', ship = first ? cell(i.shipCny) : '';
      return [i.date, SITE[i.site], i.orderNo, i.name, i.option, cell(i.qty), cell(i.unitCny), sum, ship, krw(i.unitCny), krw(sum), krw(ship), rate > 0 ? rate : '', i.courier, i.trackingNo, guessName({ productName: i.name, option: i.option }), i.status, i.seller, i.url, i.memo || ''];
    });
  }
  const excelOrders = (items, rate) => makeXlsx(HEAD, tableOrders(items, rate), WIDTH);
  /** 상품값 + 배송비 합계 */
  function totalOrders(items, rate) {
    const t = tableOrders(items, rate), add = (a, b) => t.reduce((s, r) => s + (Number(r[a]) || 0) + (Number(r[b]) || 0), 0);
    return { cny: Math.round(add(7, 8) * 100) / 100, krw: add(10, 11) };
  }

  Object.assign(M, { fromOrders, tableOrders, excelOrders, totalOrders, HEAD_ORDERS: HEAD });
})(globalThis.MKC = globalThis.MKC || {});
