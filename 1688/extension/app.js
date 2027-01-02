/* 1688 탭을 열어 주문을 차례로 읽고 엑셀로 저장 */
const C = globalThis.MKC, $ = (s) => document.querySelector(s);
const LIST = 'https://air.1688.com/app/ctf-page/trade-order-list/buyer-order-list.html';
const DETAIL = 'https://air.1688.com/app/ctf-page/trade-order-detail/index.html?orderId=';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rest = () => sleep(1500 + Math.random() * 1500); // 사람이 넘기는 속도로
let stop = false, items = [], tabId = null;

const say = (t, bad) => { $('#state').textContent = t; $('#state').className = bad ? 'bad' : ''; };
const bar = (v, max) => { $('#bar').hidden = false; if (max) { $('#bar').max = max; $('#bar').value = v; } else $('#bar').removeAttribute('value'); };
class Stop extends Error {}
const check = () => { if (stop) throw new Stop('멈췄습니다'); };

/** 주소로 이동하고 다 열릴 때까지 기다림. 로그인 화면이면 탭을 보여 주고 로그인을 기다림 */
async function open(url, go = true) {
  if (!go) ; else if (tabId === null) tabId = (await chrome.tabs.create({ url, active: false })).id; else await chrome.tabs.update(tabId, { url });
  await sleep(800);
  const same = (a) => { const x = new URL(a), y = new URL(url); return x.pathname === y.pathname && x.searchParams.get('orderId') === y.searchParams.get('orderId'); }; let shown = false, lost = 0;
  for (;;) {
    check();
    let t; try { t = await chrome.tabs.get(tabId); } catch (e) { tabId = null; throw new Error('1688 탭이 닫혔습니다. 다시 눌러 주세요.'); }
    // 권한이 없는 주소(로그인 화면 등)는 url이 보이지 않음
    if (t.status === 'complete') {
      if (t.url && same(t.url)) { if (shown) { const me = await chrome.tabs.getCurrent(); await chrome.tabs.update(me.id, { active: true }); } return; }
      if (!shown && ++lost > 6) { shown = true; await chrome.tabs.update(tabId, { active: true }); say('1688 로그인이 필요합니다. 열린 탭에서 로그인하면 이어서 읽습니다.'); }
    }
    await sleep(500);
  }
}
async function run(func, arg) {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func, args: [arg] });
    return (r && r.result) || { error: 'noresult' };
  } catch (e) { console.warn(e); return { error: 'noresult' }; } // 읽는 중에 화면이 바뀜
}

const WHY = { noservice: '주문 목록 화면을 알아보지 못했습니다. 1688 화면이 바뀌었을 수 있습니다.', timeout: '1688이 응답하지 않습니다.', noresult: '1688 화면이 중간에 바뀌었습니다.' };
async function readPage(page, period) {
  for (let t = 1; ; t++) {
    check();
    const r = await run(readListPage, { page, period, pageSize: 20 });
    if (!r.error) return r;
    if (r.error === 'noresult' && t <= 3) { await open(LIST, false); continue; } // 로그인 화면으로 넘어간 경우 등
    if (t === 1 && r.error !== 'noservice') { await sleep(3000); continue; }
    await chrome.tabs.update(tabId, { active: true });
    throw new Error(`${WHY[r.error] || '1688에서 오류가 났습니다: ' + r.error} 열린 1688 탭에 확인 창이 있으면 처리한 뒤 다시 눌러 주세요.`);
  }
}

async function collect() {
  const period = $('#period').value, orders = new Map();
  say('1688 주문 목록을 여는 중입니다.'); bar();
  await open(LIST);
  let pages = 1, total = 0;
  for (let p = 1; p <= pages; p++) {
    if (p > 1) await rest();
    const r = await readPage(p, period);
    total = r.total; pages = Math.max(1, Math.ceil(total / r.pageSize));
    r.orders.forEach((o) => orders.set(o.id, o));
    say(`주문 목록 ${p}/${pages}쪽 (${orders.size}건)`); bar(p, pages);
  }
  const list = [...orders.values()], warn = [];
  if (list.length < total) warn.push(`1688에는 ${total}건인데 ${list.length}건을 읽었습니다. 한 번 더 눌러 확인하세요.`);

  // 송장번호 · 택배사 · 배송비가 비어 있는 주문만 상세 화면을 엶. 한 번 읽은 것은 이 컴퓨터에 기억
  const saved = (await chrome.storage.local.get('details')).details || {};
  const NOT_SENT = /^(waitbuyerpay|waitsellersend|waitselleract|waitselleragree|wait_seller_accept_order|wait_group_order|cancel|terminated|closed)$/i;
  const full = (o) => (o.entries.every((e) => e.trackingNo) && o.ways.some((w) => w.company)) || (o.ways.length === 1 && o.ways[0].company && o.shipped <= 1);
  const DEAD = /^(cancel|terminated|closed)$/i, DONE = /^success$/i;
  const needWay = (o, d) => !NOT_SENT.test(o.status) && !full(o) && !(d && (DONE.test(o.status) || (d.ways.length && d.ways.length >= o.shipped)));
  const goods = (o) => o.entries.reduce((s, e) => s + Number(e.price || 0) * Number(e.qty || 0), 0);
  const needFee = (o, d) => o.carriage === null && !(d && d.carriage !== null) && !(o.paid !== null && Math.abs(o.paid - goods(o)) < 0.01);
  const need = list.filter((o) => !DEAD.test(o.status) && (needWay(o, saved[o.id]) || needFee(o, saved[o.id])));
  let missed = 0, row = 0;
  for (let i = 0; i < need.length; i++) {
    try { check(); } catch (e) { warn.push(`송장번호를 ${i}/${need.length}건까지 읽고 멈췄습니다.`); break; }
    say(`송장번호와 배송비 ${i + 1}/${need.length}건`); bar(i + 1, need.length);
    await open(DETAIL + encodeURIComponent(need[i].id));
    const d = await run(readDetailPage, { id: need[i].id });
    if (d.error) { missed++; if (++row >= 3) { warn.push('주문 상세가 계속 열리지 않아 송장번호 읽기를 멈췄습니다. 1688 탭을 확인하고 다시 눌러 주세요.'); break; } } else {
      row = 0; saved[need[i].id] = d; if (!d.ways.length && !NOT_SENT.test(need[i].status)) missed++;
      await chrome.storage.local.set({ details: saved });
    }
    if (i < need.length - 1) await rest();
  }
  if (missed) warn.push(`송장번호를 찾지 못한 주문 ${missed}건은 비워 두었습니다.`);
  return { list, saved, warn };
}

const rate = () => Number($('#rate').value) || 0;
chrome.storage.local.get('rate').then((s) => { $('#rate').value = s.rate || 195; });
$('#rate').addEventListener('input', () => { if (rate() > 0) chrome.storage.local.set({ rate: rate() }); show(); });

const COLS = [0, 2, 3, 4, 5, 6, 7, 9, 10, 13, 14, 16, 19], won = (n) => n.toLocaleString('ko-KR');
function show() {
  const tr = (cells, tag) => { const r = document.createElement('tr'); COLS.forEach((c) => { const d = document.createElement(tag); d.textContent = (c === 9 || c === 10) && typeof cells[c] === 'number' ? won(cells[c]) : cells[c]; if (tag === 'td') { d.className = c === 3 || c === 4 || c === 19 ? 't' : c >= 5 && c <= 10 ? 'n' : ''; d.title = cells[c]; } r.append(d); }); return r; };
  $('thead').replaceChildren(tr(C.HEAD1688, 'th')); $('tbody').replaceChildren(...C.table1688(items, rate()).map((r) => tr(r, 'td')));
  const t = C.total1688(items, rate()); $('#sum').textContent = items.length ? `배송비 포함 합계 ¥${won(t.cny)}` + (rate() > 0 ? ` = ${won(t.krw)}원` : ' (환율을 넣으면 원화로 계산합니다)') : '';
  $('#wrap').hidden = $('#save').hidden = !items.length;
}
function save() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const a = document.createElement('a'); a.href = URL.createObjectURL(C.excel1688(items, rate())); a.download = `1688_주문_${day}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

$('#save').addEventListener('click', save);
$('#stop').addEventListener('click', () => { stop = true; say('멈추는 중입니다.'); });
$('#go').addEventListener('click', async () => {
  if (!(rate() > 0)) { say('환율을 넣어 주세요.', true); return $('#rate').focus(); }
  stop = false; $('#go').disabled = true; $('#stop').hidden = false; $('#warn').replaceChildren();
  try {
    const { list, saved, warn } = await collect(), r = C.from1688(list, saved);
    items = r.items; show();
    [...warn, ...r.warn].forEach((w) => { const li = document.createElement('li'); li.textContent = w; $('#warn').append(li); });
    if (items.length) { save(); say(`주문 ${new Set(items.map((i) => i.orderNo)).size}건, 상품 ${items.length}줄을 엑셀로 저장했습니다.`); } else say('이 기간에 정리할 주문이 없습니다.');
    if (tabId !== null) { await chrome.tabs.remove(tabId).catch(() => {}); tabId = null; }
  } catch (e) { say(e.message, !(e instanceof Stop)); if (!(e instanceof Stop)) console.error(e); }
  $('#go').disabled = false; $('#stop').hidden = true; $('#bar').hidden = true;
});
