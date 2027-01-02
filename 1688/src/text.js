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
