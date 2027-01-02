/* 화면: 구매처 · 기간 · 환율 고르기, 차례로 읽기, 표 보기, 엑셀 저장 */
const C = globalThis.MKC, $ = (s) => document.querySelector(s);
let stop = false, items = [], shapes = []; const tabs = {};

const say = (t, bad) => { $('#state').textContent = t; $('#state').className = bad ? 'bad' : ''; };
const bar = (v, max) => { $('#bar').hidden = false; if (max) { $('#bar').max = max; $('#bar').value = v; } else $('#bar').removeAttribute('value'); };
const ui = { say, bar, check: () => { if (stop) throw new Stop('멈췄습니다'); } };

const rate = () => Number($('#rate').value) || 0;
chrome.storage.local.get('rate').then((s) => { $('#rate').value = s.rate || 195; });
$('#rate').addEventListener('input', () => { if (rate() > 0) chrome.storage.local.set({ rate: rate() }); show(); });

const COLS = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 13, 14, 16, 19], won = (n) => n.toLocaleString('ko-KR');
function show() {
  const tr = (cells, tag) => { const r = document.createElement('tr'); COLS.forEach((c) => { const d = document.createElement(tag); d.textContent = (c === 9 || c === 10) && typeof cells[c] === 'number' ? won(cells[c]) : cells[c]; if (tag === 'td') { d.className = c === 3 || c === 4 || c === 19 ? 't' : c >= 5 && c <= 10 ? 'n' : ''; d.title = cells[c]; } r.append(d); }); return r; };
  $('thead').replaceChildren(tr(C.HEAD_ORDERS, 'th')); $('tbody').replaceChildren(...C.tableOrders(items, rate()).map((r) => tr(r, 'td')));
  const t = C.totalOrders(items, rate()); $('#sum').textContent = items.length ? `배송비 포함 합계 ¥${won(t.cny)}` + (rate() > 0 ? ` = ${won(t.krw)}원` : ' (환율을 넣으면 원화로 계산합니다)') : '';
  $('#wrap').hidden = $('#save').hidden = !items.length;
}
function save() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const a = document.createElement('a'); a.href = URL.createObjectURL(C.excelOrders(items, rate())); a.download = `중국주문_${day}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

$('#save').addEventListener('click', save);
$('#stop').addEventListener('click', () => { stop = true; say('멈추는 중입니다.'); });
const warnLine = (w) => { const li = document.createElement('li'); li.textContent = w; $('#warn').append(li); };
const picked = () => [...document.querySelectorAll('[name=site]:checked')].map((x) => x.value);
chrome.storage.local.get('sites').then((s) => { if (s.sites) document.querySelectorAll('[name=site]').forEach((x) => { x.checked = s.sites.includes(x.value); }); });
document.querySelectorAll('[name=site]').forEach((x) => x.addEventListener('change', () => chrome.storage.local.set({ sites: picked() })));

$('#shape').addEventListener('click', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(shapes, null, 1)], { type: 'application/json' })); a.download = '화면구조.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('#go').addEventListener('click', async () => {
  const sites = picked();
  if (!sites.length) return say('구매처를 하나 이상 고르세요.', true);
  if (!(rate() > 0)) { say('환율을 넣어 주세요.', true); return $('#rate').focus(); }
  stop = false; shapes = []; $('#go').disabled = true; $('#stop').hidden = false; $('#shape').hidden = true; $('#warn').replaceChildren();
  const saved = (await chrome.storage.local.get('details')).details || {}, orders = [], details = {}, failed = [];
  for (const k of sites) { // 한 곳이 안 되어도 나머지는 계속 읽음
    if (stop) break;
    await Promise.all(tabs[k] ? [tabs[k].close()] : []);
    const S = SITES[k], tab = (tabs[k] = new Tab(S.name, ui));
    try {
      say(`${S.name} 주문 목록을 여는 중입니다.`); bar();
      await tab.open(S.url);
      const r = await S.read(tab, ui, $('#period').value); orders.push(...r.orders); r.warn.forEach(warnLine);
      if (r.shape) shapes.push(r.shape);
      (await fillDetails(k, tab, ui, r.orders, saved)).forEach(warnLine);
      r.orders.forEach((o) => { const d = saved[k === '1688' ? o.id : k + ':' + o.id]; if (d) details[o.id] = d; });
      await tab.close();
    } catch (e) {
      if (e instanceof Stop) { warnLine(`${S.name}을 읽다가 멈췄습니다.`); await tab.close(); break; }
      console.warn(e); failed.push(S.name); warnLine(e.message); if (e.shape && !e.shape.error) shapes.push(e.shape);
    }
  }
  const r = C.fromOrders(orders, details); items = r.items; show(); r.warn.forEach(warnLine);
  if (shapes.length) { $('#shape').hidden = false; warnLine('읽지 못한 화면이 있습니다. 화면 구조 파일을 저장해 보내면 맞춰 고칠 수 있습니다. 주문 내용은 가려집니다.'); }
  const not = failed.length ? ` ${failed.join(', ')}는 읽지 못했습니다.` : '';
  if (items.length) { save(); say(`주문 ${new Set(items.map((i) => i.site + i.orderNo)).size}건, 상품 ${items.length}줄을 엑셀로 저장했습니다.${not}`, !!not); } else say((stop ? '멈췄습니다.' : '이 기간에 정리할 주문이 없습니다.') + not, !!not);
  $('#go').disabled = false; $('#stop').hidden = true; $('#bar').hidden = true;
});
