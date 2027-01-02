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

/* 타오바오 주문 목록 화면의 글자를 주문으로 나누기 */
(function (M) {
  const { str, toNum, dateIn, fromText } = M;
  const MARK = /(?:订单编号|订单号)\s*[:：]?\s*(\d{12,})/;
  const STATUS = [[/交易关闭|已取消/, 'cancel'], [/等待买家付款|待付款|立即付款/, 'waitbuyerpay'], [/交易成功|已签收/, 'success'], [/卖家已发货|等待买家确认|待收货|确认收货|运输中|派送中|待取件/, 'waitbuyerreceive'], [/买家已付款|等待卖家发货|待发货|催发货/, 'waitsellersend']];

  /** 주문번호 줄마다 나눠 한 주문씩 읽음 */
  function taobaoText(text) {
    const lines = String(text).split(/\n/).map(str).filter(Boolean), at = [];
    lines.forEach((l, i) => { if (MARK.test(l)) at.push(i > 0 && dateIn(lines[i - 1]) && lines[i - 1].length <= 20 && !MARK.test(lines[i - 1]) ? i - 1 : i); });
    return at.map((s, k) => {
      let b = lines.slice(s, at[k + 1]); const end = b.findIndex((l) => /^(上一页|下一页|<|没有更多)/.test(l)); if (end > 0) b = b.slice(0, end);
      const all = b.join('\n'), st = STATUS.find(([re]) => re.test(all)), items = fromText(all, 'taobao').items;
      const paid = all.match(/实付[^\d\n]{0,10}\n?\s*[¥￥]?\s*(\d[\d,]*(?:\.\d+)?)/) || all.match(/[¥￥]\s*(\d[\d,]*\.\d+)\s*\n?\s*[(（]含运费/), fee = all.match(/含运费[^\d\n]{0,6}(\d+(?:\.\d+)?)/);
      return {
        site: 'taobao', id: all.match(MARK)[1], status: st ? st[1] : '', date: dateIn(all), payDate: '', seller: (items[0] || {}).seller || '', carriage: fee ? Number(fee[1]) : null, paid: paid ? toNum(paid[1]) : null, ways: [], shipped: 0,
        entries: items.map((i, n) => ({ id: String(n), name: i.name, offerId: '', option: i.option, qty: i.qty, price: i.unitCny, trackingNo: '', refund: /退款成功/.test(all) })),
      };
    });
  }

  Object.assign(M, { taobaoText });
})(globalThis.MKC = globalThis.MKC || {});
