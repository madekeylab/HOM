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
