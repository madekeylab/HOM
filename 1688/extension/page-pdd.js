/* 핀둬둬 주문 화면 안에서 실행되는 함수. 혼자 동작해야 하며 받는 사람 정보는 돌려주지 않습니다. */

/** 지금까지 불러온 주문을 모두 돌려줌. next면 아래로 내려 더 불러온 뒤 읽음 */
async function readPddPage(opt) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v));
  const list = (v) => (v && typeof v.slice === 'function' && typeof v !== 'string' ? Array.from(v.slice()) : []);
  const look = () => { // React가 화면에 붙여 둔 주문 저장소(ordersStore)와 목록(itemsStore)
    let store = null; const lists = [], seen = new Set();
    for (const el of document.querySelectorAll('*')) {
      const k = Object.keys(el).find((x) => /^__react(Fiber|InternalInstance)\$/.test(x));
      for (let f = k && el[k]; f && !seen.has(f); f = f.return) {
        seen.add(f); const p = f.memoizedProps, s = f.stateNode;
        if (!store && p && p.ordersStore && typeof p.ordersStore === 'object') store = p.ordersStore;
        if (s && !(s instanceof Node) && s.itemsStore) lists.push(...list(s.itemsStore));
      }
    }
    return { store, lists };
  };
  const collect = () => {
    const { store, lists } = look(); if (!store) return null;
    const raw = new Map(), add = (o) => { const id = o && text(o.orderSn || o.order_sn); if (id && (o.orderGoods || o.order_goods) && !raw.has(id)) raw.set(id, o); };
    Object.values(store.initOdersList || {}).forEach((l) => list(l).forEach(add)); // 손대지 않은 원래 자료를 먼저
    lists.forEach(add); list(store.orders).forEach(add); Object.values(store.currentList || {}).forEach((l) => list(l).forEach(add));
    const type = text(store.currentType) || '0', all = store.loadAll && store.loadAll[type];
    return { raw, end: !!all || (store.hasOrder && store.hasOrder[type] === false) };
  };
  let c = collect();
  for (let t = 0; t < (opt.tries || 40) && !(c && (c.raw.size || c.end)); t++) { await sleep(500); c = collect(); }
  if (!c) return { error: 'noservice' };
  if (!c.raw.size && !c.end && !/没有.{0,6}订单/.test(document.body.innerText)) return { error: 'timeout' };
  let stuck = false;
  if (opt.next && !c.end) {
    const before = c.raw.size;
    for (let t = 0; t < 16 && c.raw.size === before && !c.end; t++) {
      if (t % 4 === 0) { // 화면이 뒤에 있어도 불러오도록 스크롤 신호를 함께 보냄
        const boxes = [document.scrollingElement, ...document.querySelectorAll('div')].filter((e) => e && e.scrollHeight > e.clientHeight + 50 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY)));
        boxes.forEach((e) => { e.scrollTop = Math.max(0, e.scrollHeight - e.clientHeight - 30); e.scrollTop = e.scrollHeight; e.dispatchEvent(new Event('scroll')); });
        document.dispatchEvent(new Event('scroll', { bubbles: true })); window.dispatchEvent(new Event('scroll'));
      }
      await sleep(500); c = collect() || c;
    }
    stuck = c.raw.size === before && !c.end;
  }

  const STATUS = { 0: 'waitbuyerpay', 1: 'waitsellersend', 2: 'waitsellersend', 3: 'waitbuyerreceive', 4: 'success', 5: 'cancel', 6: 'waitsellersend', 7: 'cancel', 8: 'waitbuyerreceive', 9: 'cancel', 10: 'cancel', 11: 'waitsellersend', 12: 'cancel', 13: 'waitsellersend', 14: 'success', 15: 'cancel' };
  const orders = [...c.raw.values()].map((o) => {
    const camel = !!o.orderSn, g = (x, a, b) => (x ? x[a] ?? x[b] : undefined), fen = (v) => (text(v) === '' || isNaN(Number(v)) ? null : Number(v) / 100);
    const time = Number(g(o, 'orderTime', 'order_time')) || 0, cents = camel ? o.orderAmountCent : o.order_amount, no = text(g(o, 'trackingNumber', 'tracking_number')).trim();
    const st = text(g(o, 'combinedOrderStatus', 'combined_order_status')), ship = o.shipping || {}, prompt = text(g(o, 'orderStatusPrompt', 'order_status_prompt'));
    return {
      site: 'pdd', id: text(g(o, 'orderSn', 'order_sn')), status: STATUS[st] || (/取消|关闭|退款成功/.test(prompt) ? 'cancel' : /待发货/.test(prompt) ? 'waitsellersend' : /待收货|已发货|运输|派送/.test(prompt) ? 'waitbuyerreceive' : prompt),
      date: time ? String(time > 1e12 ? time : time * 1000) : '', payDate: '', seller: text(g(o.mall, 'mallName', 'mall_name')), carriage: null, paid: fen(cents),
      ways: /^[A-Za-z0-9-]{8,30}$/.test(no) ? [{ no, company: text(o.shippingName || g(ship, 'shippingName', 'shipping_name')) }] : [], shipped: no ? 1 : 0,
      entries: list(g(o, 'orderGoods', 'order_goods')).map((e, i) => {
        const p = g(e, 'goodsPrice', 'goods_price'); // 화면용 자료는 첫 상품만 위안으로 바뀌어 있고 나머지는 1/100위안
        return { id: String(i), name: text(g(e, 'goodsName', 'goods_name')), offerId: text(g(e, 'goodsId', 'goods_id')), option: text(e.spec), qty: text(g(e, 'goodsNumber', 'goods_number')), price: camel && i === 0 ? text(p) : fen(p), trackingNo: '', refund: st === '14' };
      }),
    };
  });
  return { orders, more: !c.end && !stuck, stuck };
}
