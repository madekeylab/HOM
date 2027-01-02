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
