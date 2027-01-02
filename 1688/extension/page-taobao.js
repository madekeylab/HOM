/* 타오바오 화면 안에서 실행되는 함수. 혼자 동작해야 하며 받는 사람 정보는 돌려주지 않습니다. */

/** 주문 목록 한 쪽 읽기. next면 다음 쪽으로 넘긴 뒤 읽음 */
async function readTaobaoPage(opt) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v));
  const MARK = /(?:订单编号|订单号)\s*[:：]?\s*(\d{12,})/g;
  const ids = () => [...(document.body ? document.body.innerText : '').matchAll(MARK)].map((m) => m[1]);
  const nextButton = () => {
    const all = [...document.querySelectorAll('button, a, li, [class*="pagination-next"], [class*="next"]')].filter((e) => /^(下一页|下一页\s*>?)$/.test((e.innerText || '').trim()) || /下一页|next page/i.test(e.title || e.getAttribute('aria-label') || '') || /pagination-next/.test(e.getAttribute('class') || ''));
    return all.find((e) => !(e.disabled || /disabled/.test(e.getAttribute('class') || '') || e.getAttribute('aria-disabled') === 'true' || e.closest('[class*="disabled"]')));
  };
  let now = ids();
  if (opt.next) {
    const b = nextButton(), old = now.join(); if (!b) return { orders: [], text: '', ids: [], more: false };
    b.click();
    for (let t = 0; t < 40 && (!now.length || now.join() === old); t++) { await sleep(500); now = ids(); }
    if (!now.length || now.join() === old) return { error: 'page' };
  }
  for (let t = 0; t < (opt.tries || 40) && !now.length; t++) {
    if (/还没有.{0,8}(订单|宝贝)|没有符合条件|暂无订单/.test(document.body.innerText)) return { orders: [], text: '', ids: [], more: false };
    await sleep(500); now = ids();
  }
  if (!now.length) return { error: 'noservice' };
  await sleep(opt.settle ?? 1500); now = ids();

  // 화면이 가진 자료(주문 안에 subOrders)를 찾음
  const found = new Map(), seen = new Set();
  const take = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 3 || seen.has(v) || v instanceof Node) return; seen.add(v);
    if (Array.isArray(v.subOrders) && v.subOrders.length) { const id = text(v.id || (v.orderInfo && v.orderInfo.id)); if (now.includes(id)) found.set(id, v); return; }
    for (const k of Object.keys(v).slice(0, 60)) { let x; try { x = v[k]; } catch (e) { continue; } take(x, depth + 1); }
  };
  if (window.data && window.data.mainOrders) take(window.data.mainOrders, 1);
  const fibers = new Set();
  for (const el of document.querySelectorAll('*')) {
    const k = Object.keys(el).find((x) => /^__react(Fiber|InternalInstance)\$/.test(x));
    for (let f = k && el[k]; f && !fibers.has(f); f = f.return) { fibers.add(f); take(f.memoizedProps, 1); }
  }
  const STATUS = [[/交易关闭/, 'cancel'], [/等待买家付款|待付款/, 'waitbuyerpay'], [/交易成功/, 'success'], [/卖家已发货|待收货|确认/, 'waitbuyerreceive'], [/买家已付款|待发货/, 'waitsellersend']];
  const num = (v) => { const m = text(v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
  const orders = [...found].map(([id, o]) => {
    const st = text((o.statusInfo || {}).text), s = STATUS.find(([re]) => re.test(st)), fee = (o.payInfo && (o.payInfo.postFees || [])) || [];
    return {
      site: 'taobao', id, status: s ? s[1] : st, date: text((o.orderInfo || {}).createTime || (o.orderInfo || {}).createDay), payDate: '', seller: text((o.seller || {}).shopName || (o.seller || {}).nick),
      carriage: Array.isArray(fee) && fee.length ? fee.reduce((t, x) => t + (num(x.value) || 0), 0) : null, paid: num((o.payInfo || {}).actualFee), ways: [], shipped: 0,
      entries: o.subOrders.filter((e) => e && e.itemInfo && e.itemInfo.title && (e.quantity || (e.priceInfo && e.priceInfo.realTotal))).map((e) => ({
        id: text(e.id), name: text(e.itemInfo.title), offerId: (text(e.itemInfo.itemUrl).match(/[?&]id=(\d+)/) || [])[1] || text(e.itemInfo.id), option: (Array.isArray(e.itemInfo.skuText) ? e.itemInfo.skuText : []).map((i) => text(i.value)).filter(Boolean).join(' / '),
        qty: text(e.quantity), price: num((e.priceInfo || {}).realTotal), trackingNo: '', refund: /退款成功/.test((Array.isArray(e.operations) ? e.operations : []).map((x) => text(x && x.text)).join()),
      })),
    };
  }).filter((o) => o.entries.length);
  const body = document.body.innerText, start = body.search(/(20\d\d-\d\d-\d\d[^\n]{0,12}\n?\s*)?(订单编号|订单号)\s*[:：]?\s*\d{12,}/);
  return { orders, text: start < 0 ? '' : body.slice(start), ids: now, more: !!nextButton() };
}

/** 배송조회 화면(타오바오 · 핀둬둬)에서 택배사와 송장번호 읽기 */
async function readWayPage(opt) {
  const CO = '顺丰|中通|圆通|申通|韵达|极兔|京东|邮政|EMS|德邦|百世|天天|丰网|菜鸟|跨越|安能|壹米滴答|优速|宅急送';
  const look = () => {
    const t = document.body ? document.body.innerText : '', ways = [];
    const add = (no, company) => { no = no.toUpperCase(); if (no !== opt.id && !ways.some((w) => w.no === no)) ways.push({ no, company, entryIds: [] }); };
    for (const m of t.matchAll(new RegExp(`(${CO})[^\\d\\n]{0,12}\\n?\\s*(?:运单号码?|快递单号)?\\s*[:：]?\\s*([A-Z]{0,4}\\d{9,20})(?!\\d)`, 'gi'))) add(m[2], m[1]);
    for (const m of t.matchAll(/(?:运单号码?|快递单号|物流单号|运单编号)\s*[:：]?\s*([A-Z]{0,4}\d{9,20})(?!\d)/gi)) add(m[1], (t.match(new RegExp(CO)) || [''])[0]);
    return { ways, none: /暂无物流|无需物流|没有物流|虚拟/.test(t) };
  };
  let r = look();
  for (let i = 0; i < (opt.tries || 20) && !r.ways.length && !r.none; i++) { await new Promise((x) => setTimeout(x, 500)); r = look(); }
  return r.ways.length || r.none ? { ways: r.ways, carriage: null, paid: null, date: '' } : { error: 'nodetail' };
}
