/* 중한E젯(cnkred.com) 입고등록(包裹预报) 칸 채우기 버튼. 제출은 누르지 않음 */
(function (M) {
  const CNKRED = 'https://www.cnkred.com/';
  const forecastUrl = (group) => CNKRED + 'user.php?act=addwg#mk=' + encodeURIComponent(JSON.stringify(group));
  /*
   * 북마크 버튼으로 중한E젯 화면 안에서 실행되는 함수. 바깥 변수를 쓰면 안 됨.
   * 칸만 채우고 提交(제출)은 누르지 않음. 비밀번호나 다른 화면 내용은 읽지 않음.
   */
  function fillCnkred() {
    if (!/(^|\.)cnkred\.com$/.test(location.hostname)) { alert('중한E젯(cnkred.com) 화면에서 눌러 주세요.'); return; }
    var data = null, h = location.hash.match(/^#mk=(.+)$/);
    try { data = JSON.parse(decodeURIComponent(h[1])); } catch (e) { /* 아래에서 물어봄 */ }
    if (!data) { var t = prompt('프로그램에서 "내용 복사"를 누른 뒤 여기에 붙여 넣으세요.'); if (!t) return; try { data = JSON.parse(t); } catch (e) { alert('내용을 읽을 수 없습니다. 다시 복사해 주세요.'); return; } }
    if (!data || !data.l || !data.l.length) { alert('채울 내용이 없습니다.'); return; }
    var docs = [document]; Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) { /* 다른 사이트 */ } });
    var RE = { no: /快递单号|运单|单号|invoice|track|express_?(no|sn|num)|kuaidi/i, name: /货物名|品名|商品名|goods_?name/i, qty: /数量|goods_?(num|number|qty)|qty/i, usd: /货值|价值|USD|price|amount|money/i };
    var vis = function (e) { return e.type !== 'hidden' && !e.disabled && !!(e.offsetWidth || e.offsetHeight); };
    // 칸의 종류: 칸 자체의 안내 글·이름을 먼저 보고, 없으면 표에서 같은 열의 윗줄 제목을 봄
    var kind = function (e) {
      var own = [e.placeholder, e.title, e.name, e.id].join(' '), k;
      for (k in RE) if (RE[k].test(e.placeholder || '')) return k;
      for (k in RE) if (RE[k].test(own)) return k;
      var td = e.closest('td'), tr = td && td.parentNode;
      while (tr && (tr = tr.previousElementSibling)) { var c = tr.cells && tr.cells[td.cellIndex]; if (c && !c.querySelector('input')) { for (k in RE) if (RE[k].test(c.textContent)) return k; } }
      return '';
    };
    var collect = function (f) { var r = { no: [], name: [], qty: [], usd: [] }; Array.prototype.forEach.call(f.querySelectorAll('input'), function (e) { if (!/^(text|number|tel|)$/.test(e.type) || !vis(e)) return; var k = kind(e); if (k) r[k].push(e); }); return r; };
    var full = function (r) { return r.no.length && r.name.length && r.qty.length && r.usd.length; };
    var form = null; docs.forEach(function (d) { Array.prototype.forEach.call(d.querySelectorAll('form'), function (f) { if (!form && full(collect(f))) form = f; }); if (!form && full(collect(d.body || d))) form = d.body; });
    if (!form) {
      if (docs.some(function (d) { return d.querySelector('input[type=password]'); })) { alert('먼저 중한E젯에 로그인한 뒤, 프로그램에서 "중한E젯 열기"를 다시 눌러 주세요.'); return; }
      if (confirm('입고등록(包裹预报) 칸을 찾지 못했습니다.\n입고등록 화면이 맞다면 [확인]을 눌러 화면 구조를 복사해 개발자에게 보내 주세요.\n(칸 이름만 복사하고, 입력한 내용은 넣지 않습니다)')) {
        var info = docs.map(function (d) { return Array.prototype.map.call(d.querySelectorAll('input,select,textarea,a,button'), function (e) { var n = e.tagName; if (n === 'A' || n === 'BUTTON') return /^\s*[\[［]?\s*[+＋]/.test(e.textContent) ? n + ' [+]' : ''; return [n, e.type, e.name, e.id, e.placeholder || ''].join('|'); }).filter(String).join('\n'); }).join('\n---\n');
        prompt('아래 내용을 복사하세요', location.pathname + (new URLSearchParams(location.search).get('act') || '') + ' ' + info);
      }
      return;
    }
    var set = function (e, v) { e.value = v; ['input', 'change', 'blur'].forEach(function (n) { e.dispatchEvent(new Event(n, { bubbles: true })); }); e.style.outline = '2px solid #1f3a5f'; };
    var r = collect(form);
    if (r.no.some(function (e) { return e.value; }) && !confirm('이미 입력된 칸이 있습니다. 새 내용으로 바꿀까요?')) return;
    var plus = Array.prototype.filter.call(form.querySelectorAll('a,button,span,img,input[type=button]'), function (e) { return /^\s*[\[［(]?\s*[+＋]\s*[\])］]?\s*$/.test(e.textContent || e.value || e.alt || ''); }).filter(function (e) { return !e.querySelector('a,button,span'); })[0];
    var tries = 0, done = function () {
      r = collect(form);
      var count = Math.min(r.no.length, r.name.length, r.qty.length, r.usd.length), want = data.l.length;
      if (count < want && plus && tries < want + 20) { if (count > done.last || ++done.wait > 8) { plus.click(); done.last = count; done.wait = 0; tries++; } setTimeout(done, 60); return; }
      var n = Math.min(count, want), notes = [];
      for (var i = 0; i < n; i++) { set(r.no[i], data.l[i][0]); set(r.name[i], data.l[i][1]); set(r.qty[i], data.l[i][2]); set(r.usd[i], data.l[i][3]); }
      for (i = n; i < count; i++) [r.no[i], r.name[i], r.qty[i], r.usd[i]].forEach(function (e) { if (e.value) set(e, ''); });
      if (n < want) notes.push('줄을 더 만들지 못해 ' + (want - n) + '개가 남았습니다. [+]로 줄을 늘린 뒤 버튼을 다시 누르세요.');
      var sel = null, opt = null;
      Array.prototype.forEach.call(form.querySelectorAll('select'), function (s) { if (/顺丰|中通|圆通|申通|韵达/.test(s.textContent)) sel = sel || s; });
      if (sel && data.c) { opt = Array.prototype.filter.call(sel.options, function (o) { return o.text.toUpperCase().indexOf(data.c) >= 0; })[0]; if (opt) set(sel, opt.value); }
      if (!opt) notes.push('택배사' + (data.c ? '(' + data.c + ')' : '') + '를 직접 골라 주세요.');
      if (h) history.replaceState(null, '', location.pathname + location.search); // 같은 내용을 두 번 채우지 않게
      alert(n + '줄을 채웠습니다.\n집운창고, 송장번호, 품명, 수량, 금액을 확인하고 提交를 직접 누르세요.' + (notes.length ? '\n\n확인 필요:\n- ' + notes.join('\n- ') : ''));
    };
    done.last = -1; done.wait = 0; done();
  }
  const bookmarklet = () => 'javascript:' + encodeURIComponent('(' + fillCnkred.toString().replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '').replace(/\n\s*/g, '\n') + ')()');

  Object.assign(M, { CNKRED, forecastUrl, bookmarklet });
})(globalThis.MKC = globalThis.MKC || {});
