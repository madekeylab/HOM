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
