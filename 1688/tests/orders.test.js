/* 주문 정리 시험: node --test 1688/tests/orders.test.js (값은 모두 지어낸 것) */
const test = require('node:test'), assert = require('node:assert'), C = require('../build.js').load();
const e = (id, x) => ({ id, name: '测试键盘', offerId: '600000000001', option: '白色', qty: '2', price: '10.50', trackingNo: '', refund: false, ...x });
const o = (id, x) => ({ id, status: 'waitbuyerreceive', date: '2026-12-01 10:00:00', payDate: '', seller: '测试店', carriage: 5, paid: 26, ways: [], entries: [e('1')], ...x });

test('송장 하나면 모든 상품에 적고 택배사를 정리', () => {
  const { items } = C.fromOrders([o('4000000000000000001', { paid: 47, ways: [{ no: '770000000000001', company: '申通快递' }], entries: [e('1'), e('2', { option: '黑色' })] })]);
  assert.deepEqual(items.map((i) => [i.trackingNo, i.courier, i.qty, i.unitCny, i.date, i.memo]), [['770000000000001', '申通', 2, 10.5, '2026-12-01', ''], ['770000000000001', '申通', 2, 10.5, '2026-12-01', '']]);
});
test('송장이 여러 개면 상자 안 상품대로 나누고, 모르면 비우고 메모', () => {
  const ways = [{ no: 'YT0000000001', company: '圆通', entryIds: ['1'] }, { no: 'SF0000000002', company: '顺丰', entryIds: [] }];
  const { items } = C.fromOrders([o('1', { paid: 47, entries: [e('1'), e('2')] })], { 1: { ways, carriage: 5 } });
  assert.equal(items[0].trackingNo, 'YT0000000001'); assert.equal(items[1].trackingNo, ''); assert.match(items[1].memo, /YT0000000001 \/ SF0000000002/);
});
test('취소는 빼고, 같은 주문은 한 번만, 할인은 메모', () => {
  const { items, warn } = C.fromOrders([o('1', { paid: 24 }), o('1'), o('2', { status: 'cancel' })]);
  assert.equal(items.length, 1); assert.match(items[0].memo, /실제 결제 ¥24 \(할인 등 차이 ¥-2\)/); assert.match(warn[0], /취소된 주문 1건/);
});
test('못 읽은 값은 0이나 1로 채우지 않음', () => {
  const { items, warn } = C.fromOrders([o('1', { carriage: null, paid: 99, entries: [e('1', { qty: '', price: '' })] })]);
  assert.deepEqual([items[0].qty, items[0].unitCny, items[0].shipCny], ['', '', '']); assert.match(items[0].memo, /배송비 확인 필요/); assert.match(warn[0], /1줄/);
});
test('밀리초 날짜는 중국 시각으로', () => assert.equal(C.fromOrders([o('1', { date: String(Date.UTC(2026, 11, 1, 17)) })]).items[0].date, '2026-12-02'));
test('만든 표를 매장 프로그램이 다시 읽음', () => {
  const { items } = C.fromOrders([o('4000000000000000001', { paid: 47, ways: [{ no: '770000000000001', company: '申通' }], entries: [e('1'), e('2', { option: '黑色' })] })]);
  const back = C.parse([C.HEAD_ORDERS, ...C.tableOrders(items, 195)].map((r) => r.join('\t')).join('\n'), '1688').items;
  assert.deepEqual(back.map((i) => [i.orderNo, i.trackingNo, i.qty, i.unitCny, i.shipCny, i.option]), [['4000000000000000001', '770000000000001', 2, 10.5, 5, '白色'], ['4000000000000000001', '770000000000001', 2, 10.5, 0, '黑色']]);
});
test('원화는 환율을 곱하고, 모르는 값은 비우고, 배송비는 한 번만 더함', () => {
  const { items } = C.fromOrders([o('1', { paid: 47, entries: [e('1'), e('2')] }), o('2', { carriage: null, entries: [e('1', { price: '' })] })]);
  const k = C.tableOrders(items, 195.5).map((r) => r.slice(9, 13));
  assert.deepEqual(k, [[2053, 4106, 978, 195.5], [2053, 4106, '', 195.5], ['', '', '', 195.5]]);
  assert.deepEqual(C.totalOrders(items, 195.5), { cny: 47, krw: 9190 });
});

const TB = `2026-12-20
订单号: 430000000000000001
复制
测试键盘店
和我联系
测试机械键盘 三模无线 客制化
[交易快照]
颜色分类：白色
7天无理由退货
￥120.00
￥99.00
2
申请售后
￥208.00
(含运费：￥10.00)
卖家已发货
订单详情
查看物流
确认收货
2026-12-18订单号: 430000000000000002
轴体小店
测试轴体 线性轴 10颗装
￥15.50
x3
实付款
￥46.50
交易成功
2026-12-17
订单号: 430000000000000003
某店
测试键帽 一套
￥50.00
1
交易关闭
上一页
1
2
下一页`;
test('타오바오 글자: 할인 가격, 배송비, 상태를 주문별로', () => {
  const r = C.taobaoText(TB); assert.equal(r.length, 3);
  assert.deepEqual(r.map((o) => [o.id.slice(-1), o.status, o.date, o.carriage, o.paid]), [['1', 'waitbuyerreceive', '2026-12-20', 10, 208], ['2', 'success', '2026-12-18', null, 46.5], ['3', 'cancel', '2026-12-17', null, null]]);
  const { items } = C.fromOrders(r, { '430000000000000001': { ways: [{ no: 'YT0000000001', company: '圆通' }], carriage: null } });
  assert.deepEqual(items.map((i) => [i.name, i.option, i.qty, i.unitCny, i.seller, i.trackingNo, i.memo]), [['测试机械键盘 三模无线 客制化', '白色', 2, 99, '测试键盘店', 'YT0000000001', ''], ['测试轴体 线性轴 10颗装', '', 3, 15.5, '轴体小店', '', '']]);
});
test('구매처가 섞여도 이름과 링크가 맞음', () => {
  const t = C.tableOrders(C.fromOrders([o('1', { site: 'taobao' }), o('1', { site: 'pdd' })]).items, 195);
  assert.deepEqual(t.map((r) => r[1]), ['타오바오', '핀둬둬']); assert.match(t[0][18], /item\.taobao\.com/); assert.match(t[1][18], /yangkeduo/); assert.equal(t[1][8], 5);
});
