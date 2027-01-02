/* 자동으로 만든 파일입니다. 1688/src를 고친 뒤 node 1688/build.js 를 실행하세요. */
/* 글자 다듬기: 번호, 날짜, 택배사, 구매처 알아보기 */
(function (M) {
  const COURIERS = ['顺丰', '中通', '圆通', '申通', '韵达', '极兔', '京东', '邮政', 'EMS', '德邦', '百世', '天天', '丰网', '菜鸟', '跨越', '安能', '壹米滴答', '优速', '宅急送'];
  const COURIER_KO = { 순펑: '顺丰', SF: '顺丰', ZTO: '中通', 중통: '中通', YTO: '圆通', 원통: '圆通', STO: '申通', 신통: '申通', 윈다: '韵达', YUNDA: '韵达', 'J&T': '极兔', JT: '极兔', 징둥: '京东', JD: '京东' };

  // ---------------- 글자 다듬기 ----------------
  const str = (v) => String(v ?? '').replace(/[\u200b\ufeff]/g, '').trim();
  const toNum = (v) => { const m = str(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : ''; };
  const digitsOf = (v) => str(v).replace(/\s/g, '').replace(/^=?"?([^"]*)"?$/, '$1'); // CSV의 ="123" 표기도 벗김
  /** 엑셀이 3.2E+18처럼 줄인 번호. 뒷자리가 살아 있으면 되살리고, 이미 깨졌으면 lost */
  function longNo(v) {
    const s = digitsOf(v);
    if (!/^\d(\.\d+)?E\+?\d+$/i.test(s)) return { v: s.replace(/^'/, '') };
    const [m, e] = s.toUpperCase().split('E'), frac = (m.split('.')[1] || '').length, n = Number(s);
    return frac >= Number(e) - 3 && n <= Number.MAX_SAFE_INTEGER ? { v: String(n) } : { v: '', lost: true };
  }
  function courierIn(s) {
    s = str(s); if (!s) return '';
    const c = COURIERS.find((x) => s.toUpperCase().includes(x)); if (c) return c;
    const k = Object.keys(COURIER_KO).find((x) => new RegExp('(^|[^A-Z])' + x + '([^A-Z]|$)', 'i').test(s));
    return k ? COURIER_KO[k] : '';
  }
  function dateIn(s) {
    s = str(s);
    if (/^\d{5}(\.\d+)?$/.test(s) && +s > 40000 && +s < 60000) return new Date((Math.floor(+s) - 25569) * 864e5).toISOString().slice(0, 10); // 엑셀 날짜 숫자
    const m = s.match(/(20\d\d)\s*[-./年년]\s*(\d{1,2})\s*[-./月월]\s*(\d{1,2})/); if (!m) return '';
    const mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  const siteIn = (s) => (/1688|阿里/.test(s) ? '1688' : /拼多多|핀둬둬|yangkeduo|pinduoduo|^pdd$/i.test(s) ? 'pdd' : /淘宝|天猫|타오바오|티몰|taobao|tmall/i.test(s) ? 'taobao' : '');

  Object.assign(M, { COURIERS, str, toNum, digitsOf, longNo, courierIn, dateIn, siteIn });
})(globalThis.MKC = globalThis.MKC || {});

/* 주문 줄 공통 마무리: 빠진 단가 계산, 확인할 칸 표시 */
(function (M) {
  /** 빠진 값 채우기 + 확인이 필요한 줄 표시 */
  function finish(items, warn) {
    const count = {}; items.forEach((x) => { if (x.orderNo) count[x.orderNo] = (count[x.orderNo] || 0) + 1; });
    items.forEach((x) => {
      if (x.unitCny === '' && x.total !== '' && x.qty && (count[x.orderNo] || 1) === 1) x.unitCny = Math.round(Math.max(0, x.total - x.shipCny) / x.qty * 100) / 100;
      x.name = x.name.replace(/\s+/g, ' ').slice(0, 200); x.option = x.option.replace(/\s+/g, ' ').slice(0, 200);
      x.issues = [!x.qty && '수량', x.unitCny === '' && '단가'].filter(Boolean);
      delete x.total; delete x.status;
    });
    return { items, warn };
  }

  Object.assign(M, { finish });
})(globalThis.MKC = globalThis.MKC || {});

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

/* 주문 화면에서 복사한 글자에서 주문 읽기 */
(function (M) {
  const { COURIERS, str, toNum, courierIn, dateIn, siteIn, finish } = M;

  const ORDER_RE = /(?:订单编号|订单号)\s*[:：]?\s*([\d-]{8,})/;
  const NOISE = /还剩|自动确认|交易快照|申请售后|退款|退货|查看|确认收货|联系|再次购买|再来一单|加入购物车|评价|删除|投诉|复制|待付款|待发货|待收货|卖家已发货|买家已付款|交易成功|交易关闭|已签收|运输中|订单详情|订单状态|延长收货|支付宝|支付方式|付款时间|发货时间|成交时间|创建时间|下单时间|拼单时间|收货人|收货地址|手机|商品总价|优惠|红包|开票|发票|客服|催发货|7天无理由|运费险|假一赔|正品|包邮$|先用后付|极速退|转卖|更多|实付|实收|合计|总计|总价|运费|官方电话|物流|快递|共\s*\d+\s*件/;
  const OPT = /^(颜色|颜色分类|规格|型号|尺寸|尺码|款式|套餐|套餐类型|轴体|轴|键盘|配列|适用|材质|数量规格|选项|版本|电压|线径|重量)[^:：]{0,8}[:：]/;
  const MONEY = /[¥￥]\s*(\d[\d,]*(?:\.\d+)?)/;
  function fromText(text, site) {
    const lines = String(text).split(/[\n\t]+/).map(str).filter(Boolean);
    const marks = lines.map((l, i) => (ORDER_RE.test(l) ? i : -1)).filter((i) => i >= 0);
    const blocks = [];
    if (marks.length <= 1) blocks.push(lines); // 주문 상세 화면: 주문번호가 맨 아래에 있기도 함
    else marks.forEach((m, k) => {
      const onlyDate = (i) => i >= 0 && dateIn(lines[i]) && lines[i].length <= 20 && !marks.includes(i);
      const start = onlyDate(m - 1) ? m - 1 : m, next = marks[k + 1];
      const end = next === undefined ? lines.length : onlyDate(next - 1) ? next - 1 : next;
      blocks.push(lines.slice(start, end));
    });
    const out = [], warn = []; let closed = 0;
    for (const b of blocks) {
      const all = b.join('\n');
      if (/交易关闭|已取消/.test(all)) { closed++; continue; }
      const orderNo = (all.match(ORDER_RE) || [])[1] || '', date = dateIn(all);
      const t = all.match(new RegExp('(' + COURIERS.join('|') + ')[^\\d\\n]{0,10}[:：\\s]*([A-Z]{0,4}\\d{9,20})', 'i')) || [];
      const t2 = all.match(/(?:运单号码?|快递单号|物流单号|物流编号)\s*[:：]?\s*([A-Z]{0,4}\d{9,20})/i) || [];
      const ship = all.match(/运费(?!险)[^\d\n¥￥]{0,6}\n?\s*[¥￥]?\s*(\d+(?:\.\d+)?)/), pay = all.match(/实付[^\d\n]{0,10}\n?\s*[¥￥]?\s*(\d[\d,]*(?:\.\d+)?)/);
      const base = { site: siteIn(all) || site, orderNo, date, seller: '', trackingNo: (t[2] || t2[1] || '').toUpperCase(), courier: courierIn(t[1] || (t2[1] ? all : '')), status: '' };
      let cur = null, price = false; const items = []; // price: 바로 앞 줄이 가격
      for (const raw of b) {
        let l = raw;
        if (ORDER_RE.test(l) || /\d{9,}/.test(l) || (dateIn(l) && l.length <= 25)) continue; // 주문번호 · 송장 · 날짜 줄
        const priced = MONEY.test(l) || /^\d+\.\d{2}$/.test(l);
        if (/实付|合计|总价|总计|运费|优惠|红包/.test(l)) { if (priced || !/^[^¥￥\d]{12,}$/.test(l)) continue; }
        const mq = l.match(/(?:^|\s)[x×X]\s*(\d{1,6})(?=\s|$)/) || l.match(/数量\s*[:：]?\s*(\d{1,6})/);
        const mp = l.match(MONEY) || l.match(/^(\d+\.\d{2})$/);
        const bare = l.match(/^(\d{1,6})(?:\s*(?:件|个|只|套))?$/);
        const rest = l.replace(MONEY, ' ').replace(/(?:^|\s)[x×X]\s*\d{1,6}(?=\s|$)/, ' ').replace(/数量\s*[:：]?\s*\d+/, ' ').replace(/^\d+(\.\d+)?$/, ' ').trim();
        if (rest.length >= 2 && !bare && !(NOISE.test(rest) && rest.length < 14)) {
          if (OPT.test(rest)) { if (cur) cur.option = [cur.option, rest.replace(/^[^:：]+[:：]\s*/, '')].filter(Boolean).join(' '); }
          else if (rest.length >= 4 && (!cur || cur.unitCny !== '')) { cur = { name: rest, option: '', qty: '', unitCny: '', pre: '' }; items.push(cur); }
          else if (cur && cur.unitCny === '') {
            // 가격이 나오기 전: 짧은 앞줄은 가게 이름, 긴 줄이 상품명, 뒤의 짧은 줄은 옵션
            if (rest.length > cur.name.length && !cur.option) { cur.pre = cur.name; cur.name = rest; } else cur.option = [cur.option, rest].filter(Boolean).join(' ');
          }
        }
        if (mp && cur && (cur.unitCny === '' || (price && cur.qty === '' && toNum(mp[1]) < cur.unitCny))) cur.unitCny = toNum(mp[1]); // 원래 가격 다음 줄의 할인 가격
        price = !!mp && !mq;
        if (cur && cur.qty === '' && (mq || (bare && cur.unitCny !== ''))) cur.qty = Number((mq || bare)[1]);
      }
      const good = items.filter((x) => x.unitCny !== '' || x.qty !== '');
      good.forEach((x, i) => out.push(Object.assign({}, base, { seller: (good[0] && good[0].pre) || '', name: x.name, option: x.option, qty: x.qty, unitCny: x.unitCny, shipCny: i === 0 && ship ? Number(ship[1]) : 0, total: good.length === 1 && pay ? toNum(pay[1]) : '', url: '' })));
    }
    if (closed) warn.push(`취소된 주문 ${closed}건은 뺐습니다.`);
    return finish(out, warn);
  }

  Object.assign(M, { fromText });
})(globalThis.MKC = globalThis.MKC || {});

/* 엑셀(.xlsx) 읽기와 만들기. 번호가 3.2E+18로 깨지지 않도록 글자로 저장 */
(function (M) {
  async function inflate(bytes) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  async function readXlsx(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder();
    let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('엑셀 파일이 손상되었습니다');
    const files = {}; let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const nl = v.getUint16(p + 28, true);
      files[dec.decode(b.subarray(p + 46, p + 46 + nl))] = { m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) };
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    const read = async (name) => {
      const f = files[name]; if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.size);
      return new DOMParser().parseFromString(dec.decode(f.m === 8 ? await inflate(raw) : raw), 'application/xml');
    };
    const tags = (n, t) => Array.from(n.getElementsByTagNameNS('*', t));
    const textOf = (n) => tags(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
    const ssDoc = await read('xl/sharedStrings.xml'), shared = ssDoc ? tags(ssDoc, 'si').map(textOf) : [];
    const sheets = Object.keys(files).filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((x, y) => (parseInt(x.replace(/\D/g, ''), 10) || 0) - (parseInt(y.replace(/\D/g, ''), 10) || 0));
    const out = [];
    for (const s of sheets) {
      const rows = [];
      tags(await read(s), 'row').forEach((r) => {
        const row = [];
        tags(r, 'c').forEach((c) => {
          const col = (c.getAttribute('r') || '').replace(/\d/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
          const ty = c.getAttribute('t'), val = tags(c, 'v')[0];
          row[col >= 0 ? col : row.length] = ty === 's' ? shared[+val.textContent] : ty === 'inlineStr' ? textOf(c) : val ? val.textContent : '';
        });
        rows.push(Array.from(row, (x) => x ?? ''));
      });
      out.push(rows);
    }
    return out;
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /** 숫자는 숫자로, 글자는 글자로 저장 (번호가 3.2E+18로 바뀌지 않음) */
  function makeXlsx(header, rows, widths = []) {
    const x = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const cell = (v, s) => (typeof v === 'number' && isFinite(v) ? `<c><v>${v}</v></c>` : `<c t="inlineStr"${s ? ' s="1"' : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`);
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', O = M + 'officeDocument/2006/relationships';
    const parts = {
      '[Content_Types].xml': `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${O}"><sheets><sheet name="주문내역" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Malgun Gothic"/></font><font><b/><sz val="11"/><name val="Malgun Gothic"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${M}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${header.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${widths[i] || 12}" customWidth="1"/>`).join('')}</cols><sheetData><row>${header.map((h) => cell(h, 1)).join('')}</row>${rows.map((r) => `<row>${r.map((v) => cell(v)).join('')}</row>`).join('')}</sheetData></worksheet>`,
    };
    const enc = new TextEncoder(), local = [], central = []; let off = 0;
    for (const [name, body] of Object.entries(parts)) {
      const n = enc.encode(name), d = enc.encode(H + body), crc = crc32(d);
      const h = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w2 = (x_) => { v.setUint16(o, x_, true); o += 2; }, w4 = (x_) => { v.setUint32(o, x_, true); o += 4; };
        w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x21); w4(crc); w4(d.length); w4(d.length); w2(n.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(off); } return new Uint8Array(v.buffer); };
      central.push(h(0x02014b50, true), n); const lh = h(0x04034b50, false); local.push(lh, n, d); off += lh.length + n.length + d.length;
    }
    const cs = central.reduce((s, c) => s + c.length, 0), end = new DataView(new ArrayBuffer(22)), cnt = Object.keys(parts).length;
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, cnt, true); end.setUint16(10, cnt, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...local, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  Object.assign(M, { readXlsx, makeXlsx });
})(globalThis.MKC = globalThis.MKC || {});

/* 붙여 넣은 글자나 파일의 형식을 알아서 골라 읽기 */
(function (M) {
  const { str, splitTable, fromTable, fromText, readXlsx } = M;

  function parse(text, site) {
    if (!str(text)) return { items: [], warn: [] };
    const table = fromTable(splitTable(text), site);
    return table && table.items.length ? table : fromText(text, site);
  }

  async function parseFile(file, site) {
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
    if (b[0] === 0x50 && b[1] === 0x4b) {
      let best = null;
      for (const rows of await readXlsx(buf)) { const r = fromTable(rows, site); if (r && (!best || r.items.length > best.items.length)) best = r; }
      return best || { items: [], warn: ['상품 이름과 수량 제목이 있는 표를 찾지 못했습니다.'] };
    }
    if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('예전 엑셀(.xls) 파일입니다. 엑셀에서 열어 .xlsx로 다시 저장한 뒤 올려 주세요');
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { text = new TextDecoder('gbk').decode(b); } // 중국 사이트 CSV는 GBK가 많음
    return parse(text, site);
  }

  Object.assign(M, { parse, parseFile });
})(globalThis.MKC = globalThis.MKC || {});

/* 배대지 신고: 품명 추측, 송장별 묶기, 배송비 나누기 */
(function (M) {
  const DECLARE = [ // 상품명 낱말 → 신고 품명
    [/键帽|키캡(?!.*키링)|XDA/i, '键帽'], [/钥匙扣|키링/, '钥匙扣'], [/耗材|필라멘트|PLA|PETG/i, '3D打印耗材'], [/鼠标|마우스/, '鼠标'], [/轴体|开关|스위치|리니어|택타일|[축軸轴]\s*($|\s|\()/, '键盘轴体'], [/键盘|키보드|유선|3모드|3채널/, '键盘'], [/包装袋|자봉|폴리백|지퍼백/, '包装袋'],
  ];
  const guessName = (p) => { const s = p.productName + ' ' + (p.option || ''); const f = DECLARE.find(([re]) => re.test(p.productName)) || DECLARE.find(([re]) => re.test(s)); return f ? f[1] : String(p.productName).slice(0, 30); };
  const hasBattery = (p) => /无线|蓝牙|三模|双模|2\.4G|3모드|3채널|무선|블루투스|电池|배터리/i.test(p.productName + ' ' + (p.option || ''));
  const usdOf = (p, cnyPerUsd) => (Number(p.unitCny) || 0) * (Number(p.qty) || 0) / (cnyPerUsd || 7);
  /** 택배사 → 송장별 한 줄로 묶음. 같은 송장의 상품은 품명을 합치고 수량·금액을 더함 */
  function parcels(list, cnyPerUsd) {
    const by = new Map();
    for (const p of list) {
      const key = p.trackingNo, name = p.declareName || guessName(p);
      const x = by.get(key) || { trackingNo: key, courier: p.courier || '', names: [], qty: 0, usd: 0, ids: [], battery: false, noPrice: false, items: [] };
      if (!x.names.includes(name)) x.names.push(name);
      if (!x.courier) x.courier = p.courier || '';
      x.qty += Number(p.qty) || 0; x.usd += usdOf(p, cnyPerUsd); x.ids.push(p.id); x.items.push(p);
      if (!(Number(p.unitCny) > 0)) x.noPrice = true;
      if (hasBattery(p)) x.battery = true;
      by.set(key, x);
    }
    return [...by.values()].map((x) => Object.assign(x, { name: x.names.join(','), usd: Math.round(x.usd * 100) / 100 }));
  }
  /** 총액을 금액 비율로 나눔. 원 단위 나머지는 마지막 줄에 */
  function allocate(total, weights) {
    const sum = weights.reduce((s, w) => s + w, 0); let left = total;
    return weights.map((w, i) => { const v = i === weights.length - 1 ? left : Math.round(total * (sum ? w / sum : 1 / weights.length)); left -= v; return v; });
  }

  Object.assign(M, { guessName, hasBattery, parcels, allocate });
})(globalThis.MKC = globalThis.MKC || {});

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
