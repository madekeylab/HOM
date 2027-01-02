/* 화면을 알아보지 못했을 때 고치는 데 쓸 구조 파일. 글자와 숫자는 모두 가리고 항목 이름과 화면 문구만 남김. 화면 안에서 혼자 실행 */
function readShape() {
  const KEEP = /(订单编号|订单号|实付款?|含?运费|合计|数量|卖家已发货|买家已付款|交易成功|交易关闭|等待买家付款|待付款|待发货|待收货|查看物流|订单详情|确认收货|申请售后|上一页|下一页|复制|运单号|快递单号|物流|登录|验证)/;
  const mask = (s) => String(s).split(new RegExp(KEEP.source)).map((p) => (KEEP.test(p) ? p : p.replace(/\d/g, '0').replace(/[A-Za-z]/g, 'a').replace(/[\u3400-\u9fff\uac00-\ud7af]/g, '字'))).join('');
  const text = (document.body ? document.body.innerText : '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 300).map((l) => mask(l).slice(0, 80));
  const keys = new Set(), seen = new Set();
  const walk = (v, path, depth) => {
    if (keys.size > 600 || depth > 5 || !v || typeof v !== 'object' || seen.has(v) || v instanceof Node || v === window) return; seen.add(v);
    if (Array.isArray(v)) return walk(v[0], path + '[]', depth + 1);
    for (const k of Object.keys(v).slice(0, 50)) { let x; try { x = v[k]; } catch (e) { continue; } const p = path + '.' + k.replace(/\d{3,}/g, '000'); if (x === null || typeof x !== 'object') keys.add(p + ':' + typeof x); else walk(x, p, depth + 1); }
  };
  if (window.data) walk(window.data, 'data', 0);
  const fibers = new Set();
  for (const el of document.querySelectorAll('*')) {
    const k = Object.keys(el).find((x) => /^__react(Fiber|InternalInstance)\$/.test(x));
    for (let f = k && el[k]; f && !fibers.has(f); f = f.return) { fibers.add(f); const p = f.memoizedProps; if (p && typeof p === 'object') for (const n of Object.keys(p)) if (/order|trade|store|data|item|list/i.test(n)) walk(p[n], 'props.' + n, 1); }
  }
  return { path: location.host + location.pathname, text, keys: [...keys] };
}
