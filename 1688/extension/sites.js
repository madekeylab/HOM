/* 구매처마다 주문 목록을 끝까지 읽는 방법. 모두 { orders, warn }을 돌려줌 */
const PAGE_LIMIT = 200;
/** 고른 기간의 첫날(중국 날짜). 전체면 '' */
function sinceOf(period) {
  if (!period) return '';
  const d = new Date(Date.now() + 8 * 3600e3);
  if (period === 'week') d.setUTCDate(d.getUTCDate() - 7); else d.setUTCMonth(d.getUTCMonth() - (period === 'month' ? 1 : 3));
  return d.toISOString().slice(0, 10);
}
const dayText = (o) => (/^\d{12,13}$/.test(o.date) ? new Date(Number(o.date) + 8 * 3600e3).toISOString().slice(0, 10) : MKC.dateIn(o.date));
/** 기간 안의 주문만. older: 기간보다 앞선 주문까지 내려왔는지 */
function within(orders, since) {
  const keep = orders.filter((o) => !since || !dayText(o) || dayText(o) >= since);
  return { keep, older: keep.length < orders.length };
}

const SITES = {
  1688: {
    name: '1688', url: 'https://air.1688.com/app/ctf-page/trade-order-list/buyer-order-list.html',
    detail: (id) => 'https://air.1688.com/app/ctf-page/trade-order-detail/index.html?orderId=' + encodeURIComponent(id), readDetail: () => readDetailPage, fee: true,
    async read(tab, ui, period) {
      const orders = new Map(); let pages = 1, total = 0;
      for (let p = 1; p <= pages; p++) {
        if (p > 1) await rest();
        const r = await tab.list(this.url, readListPage, { page: p, period, pageSize: 20 });
        total = r.total; pages = Math.max(1, Math.ceil(total / r.pageSize)); r.orders.forEach((o) => orders.set(o.id, { site: '1688', ...o }));
        ui.say(`1688 주문 목록 ${p}/${pages}쪽 (${orders.size}건)`); ui.bar(p, pages);
      }
      return { orders: [...orders.values()], warn: orders.size < total ? [`1688에는 ${total}건인데 ${orders.size}건을 읽었습니다. 한 번 더 눌러 확인하세요.`] : [] };
    },
  },
  taobao: {
    name: '타오바오', url: 'https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm',
    detail: (id) => 'https://market.m.taobao.com/app/dinamic/pc-trade-logistics/home.html?orderId=' + encodeURIComponent(id), readDetail: () => readWayPage,
    async read(tab, ui, period) {
      const since = sinceOf(period), orders = new Map(), lost = new Set();
      for (let p = 1; p <= PAGE_LIMIT; p++) {
        if (p > 1) await rest();
        const r = await tab.list(this.url, readTaobaoPage, { next: p > 1 });
        const byText = new Map(MKC.taobaoText(r.text).map((o) => [o.id, o])), byData = new Map(r.orders.map((o) => [o.id, o]));
        const page = r.ids.map((id) => byData.get(id) || byText.get(id) || { site: 'taobao', id, status: '', date: '', entries: [], ways: [] });
        const { keep, older } = within(page, since);
        keep.forEach((o) => { orders.set(o.id, o); if (!o.entries.length && o.status !== 'cancel') lost.add(o.id); });
        ui.say(`타오바오 주문 목록 ${p}쪽 (${orders.size}건)`); ui.bar();
        if (!r.more || older) break;
      }
      return { orders: [...orders.values()], warn: [], shape: lost.size ? await tab.run(readShape) : null };
    },
  },
  pdd: {
    name: '핀둬둬', url: 'https://mobile.yangkeduo.com/orders.html?type=0',
    detail: (id) => 'https://mobile.yangkeduo.com/goods_express.html?order_sn=' + encodeURIComponent(id), readDetail: () => readWayPage,
    async read(tab, ui, period) {
      const since = sinceOf(period); let keep = [], warn = [];
      for (let p = 1; p <= PAGE_LIMIT; p++) {
        if (p > 1) await rest();
        const r = await tab.list(this.url, readPddPage, { next: p > 1 }), w = within(r.orders, since); keep = w.keep;
        ui.say(`핀둬둬 주문 ${keep.length}건 읽음`); ui.bar();
        if (r.stuck && !w.older) warn = ['핀둬둬 목록이 더 내려가지 않아 여기까지 읽었습니다. 빠진 주문이 없는지 확인하세요.'];
        if (!r.more || w.older) break;
      }
      return { orders: keep, warn };
    },
  },
};

/** 송장번호 · 택배사 · (1688은) 배송비가 비어 있는 주문만 한 건씩 열어 채움. 읽은 것은 이 컴퓨터에 기억 */
async function fillDetails(key, tab, ui, orders, saved) {
  const S = SITES[key], keyOf = (o) => (key === '1688' ? o.id : key + ':' + o.id), warn = [];
  const NOT_SENT = /^(waitbuyerpay|waitsellersend|waitselleract|waitselleragree|wait_seller_accept_order|wait_group_order|cancel|terminated|closed)$/i, DEAD = /^(cancel|terminated|closed)$/i, DONE = /^success$/i;
  const full = (o) => (o.entries.length && o.entries.every((e) => e.trackingNo) && o.ways.some((w) => w.company)) || (o.ways.length === 1 && o.ways[0].company && !(o.shipped > 1));
  const needWay = (o, d) => !NOT_SENT.test(o.status) && !full(o) && !(d && (DONE.test(o.status) || (d.ways.length && d.ways.length >= (o.shipped || 0))));
  const goods = (o) => o.entries.reduce((s, e) => s + Number(e.price || 0) * Number(e.qty || 0), 0);
  const needFee = (o, d) => S.fee && o.carriage === null && !(d && d.carriage !== null) && !(o.paid !== null && Math.abs(o.paid - goods(o)) < 0.01);
  const need = orders.filter((o) => !DEAD.test(o.status) && (needWay(o, saved[keyOf(o)]) || needFee(o, saved[keyOf(o)])));
  let missed = 0, row = 0;
  for (let i = 0; i < need.length; i++) {
    const o = need[i];
    try { ui.check(); } catch (e) { warn.push(`${S.name} 송장번호를 ${i}/${need.length}건까지 읽고 멈췄습니다.`); break; }
    ui.say(`${S.name} 송장번호${S.fee ? '와 배송비' : ''} ${i + 1}/${need.length}건`); ui.bar(i + 1, need.length);
    const d = (await tab.open(S.detail(o.id), { quick: true })) ? await tab.run(S.readDetail(), { id: o.id }) : { error: 'nopage' };
    if (d.error) { missed++; if (++row >= 3) { warn.push(`${S.name} 배송 화면이 계속 열리지 않아 송장번호 읽기를 멈췄습니다. 잠시 뒤 다시 눌러 주세요.`); missed += need.length - i - 1; break; } } else {
      row = 0; saved[keyOf(o)] = d; if (!d.ways.length && !NOT_SENT.test(o.status)) missed++;
      await chrome.storage.local.set({ details: saved });
    }
    if (i < need.length - 1) await rest();
  }
  if (missed) warn.push(`${S.name}에서 송장번호를 찾지 못한 주문 ${missed}건은 비워 두었습니다.`);
  return warn;
}
