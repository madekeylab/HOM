/* 주문 읽기 시험: node --test 1688/tests/read.test.js  (주문번호·송장·가게는 모두 지어낸 값) */
const test = require('node:test'), assert = require('node:assert'), B = require('../build.js'), C = B.load();
const pick = (x, ...k) => k.map((i) => x[i]);

test('기존 주문내역 시트 형식 (물품·색상·갯수·가격·한화)', () => {
  const r = C.parse('물품\t색상\t갯수\t가격\t한화\n라임\t\t1000\t0.58\t127.6\nyk820 유선\t은색\t1\t205\t45100\n필라멘트\t시안\t\t38\t\n', '1688');
  assert.equal(r.items.length, 3);
  assert.deepEqual(pick(r.items[0], 'name', 'option', 'qty', 'unitCny', 'site'), ['라임', '', 1000, 0.58, '1688']);
  assert.deepEqual(pick(r.items[1], 'option', 'qty', 'unitCny'), ['은색', 1, 205]);
  assert.deepEqual(r.items[2].issues, ['수량']); assert.equal(r.items[2].qty, ''); // 조용히 1개로 채우지 않음
  assert.equal(C.guessName({ productName: '파인애플 XDA' }), '键帽');
});
test('1688 형식 표: 합쳐진 칸 이어받기, 취소 주문 제외, 배송비는 한 번만', () => {
  const H = '订单编号\t卖家公司名\t货品总价(元)\t运费(元)\t实付款(元)\t订单状态\t订单创建时间\t货品标题\t单价(元)\t数量\t型号\t物流公司\t运单号';
  const r = C.parse([H, '1234567890123456789\t某某电子厂\t58\t8\t66\t等待买家收货\t2026-12-20 10:00:00\t线性轴体\t0.29\t100\t黄轴\t中通快递\t73100000000001', '\t\t\t\t\t\t\t静音轴体\t0.29\t100\t白轴\t\t', '2234567890123456789\t乙厂\t10\t0\t10\t交易关闭\t2026-12-21\t键帽\t10\t1\t\t\t'].join('\n'), '1688');
  assert.equal(r.items.length, 2);
  assert.deepEqual(pick(r.items[0], 'orderNo', 'date', 'seller', 'courier', 'trackingNo', 'shipCny', 'option'), ['1234567890123456789', '2026-12-20', '某某电子厂', '中通', '73100000000001', 8, '黄轴']);
  assert.deepEqual(pick(r.items[1], 'orderNo', 'trackingNo', 'shipCny', 'unitCny'), ['1234567890123456789', '73100000000001', 0, 0.29]);
  assert.match(r.warn.join(), /취소된 주문 1줄/);
});
test('단가 없이 실付款만 있으면 배송비를 빼고 나눔. 여러 상품이면 추측하지 않음', () => {
  const H = '订单编号,宝贝标题,宝贝总数量,买家实付金额,运费\n';
  assert.equal(C.parse(H + '11111111111,键帽,2,75,5', 'taobao').items[0].unitCny, 35);
  const r = C.parse(H + '11111111111,键帽,2,75,5\n11111111111,鼠标,1,75,5', 'taobao');
  assert.deepEqual(r.items.map((x) => x.issues), [['단가'], ['단가']]);
});
test('엑셀이 줄여 버린 번호: 깨졌으면 비우고 알림, 살아 있으면 복원', () => {
  assert.deepEqual(C.longNo('3.21E+18'), { v: '', lost: true });
  assert.equal(C.longNo('7.3100000000001E+13').v, '73100000000001');
  assert.equal(C.longNo("'1234567890123456789").v, '1234567890123456789');
  assert.equal(C.longNo('="55555555555"').v, '55555555555');
});
test('타오바오 주문 상세 화면 글자 (주문번호가 맨 아래)', () => {
  const r = C.parse(`订单详情\n卖家已发货\n还剩9天6时自动确认\n百世快递:71196200000009\n收货人：某某\n收货地址：山东省 威海市\n玲珑键盘店\nPBT热升华键帽 樱桃高度 个性机械键盘键帽\n颜色分类：奶白色\n¥30.00\n¥58.00\nx2\n退款\n运费\n¥5.00\n实付款（含运费）\n¥65.00\n联系卖家\n订单编号：\n94906330000017179\n创建时间：2026-12-04 21:12:10`, 'taobao');
  assert.equal(r.items.length, 1);
  assert.deepEqual(pick(r.items[0], 'name', 'option', 'qty', 'unitCny', 'shipCny', 'courier', 'trackingNo', 'orderNo', 'date', 'seller'),
    ['PBT热升华键帽 樱桃高度 个性机械键盘键帽', '奶白色', 2, 30, 5, '百世', '71196200000009', '94906330000017179', '2026-12-04', '玲珑键盘店']);
});
test('주문 목록 화면 글자: 여러 주문, 한 주문에 여러 상품', () => {
  const r = C.parse(`2026-12-10 订单号: 1111111111111111111\n键盘旗舰店\n和我联系\n客制化键盘套件 GH60 热插拔 [交易快照]\n颜色分类：粉色\n¥34.00\n2\n申请售后\n键盘静音棉 填充 通用款\n¥7.50\n1\n¥75.50\n(含运费：¥0.00)\n交易成功\n2026-12-11 订单号: 2222222222222222222\n另一家店\n拇指大小透明机械轴体\n¥0.32\n300\n¥96.00`, 'taobao');
  assert.deepEqual(r.items.map((x) => pick(x, 'orderNo', 'date', 'qty', 'unitCny')), [['1111111111111111111', '2026-12-10', 2, 34], ['1111111111111111111', '2026-12-10', 1, 7.5], ['2222222222222222222', '2026-12-11', 300, 0.32]]);
  assert.match(r.items[0].name, /^客制化键盘套件/); assert.equal(r.items[0].option, '粉色'); assert.match(r.items[2].name, /机械轴体/);
});
test('핀둬둬 주문 상세 글자', () => {
  const r = C.parse('待收货\n中通快递 73100000000077\n键帽工厂店\n透明键帽 侧刻 机械键盘通用\n透明青绿\n¥35 x3\n实付: ¥105 (免运费)\n订单编号：261210-123456789012345\n下单时间：2026-12-10 11:11:11', 'pdd');
  assert.deepEqual(pick(r.items[0], 'name', 'option', 'qty', 'unitCny', 'trackingNo', 'orderNo', 'courier'), ['透明键帽 侧刻 机械键盘通用', '透明青绿', 3, 35, '73100000000077', '261210-123456789012345', '中通']);
});
test('주문이 아닌 글자는 빈 결과', () => { assert.equal(C.parse('안녕하세요\n오늘 날씨 좋네요', '1688').items.length, 0); assert.equal(C.parse('', '1688').items.length, 0); });
test('송장별로 묶어 신고: 품명 합치기, 달러 환산, 배터리 표시', () => {
  const p = C.parcels([{ id: 1, trackingNo: 'A', courier: '中通', productName: '투명 키캡', qty: 2, unitCny: 35 }, { id: 2, trackingNo: 'A', courier: '中通', productName: '조커축', qty: 300, unitCny: 0.29 }, { id: 3, trackingNo: 'B', courier: '', productName: '75 3모드 키보드', qty: 1, unitCny: '' }], 7);
  assert.equal(p.length, 2); assert.deepEqual(pick(p[0], 'name', 'qty', 'usd', 'ids'), ['键帽,键盘轴体', 302, 22.43, [1, 2]]); assert.ok(!p[0].noPrice && !p[0].battery); assert.ok(p[1].noPrice && p[1].battery);
});
test('배송비 나누기: 합계가 항상 같음', () => {
  assert.deepEqual(C.allocate(10000, [1, 1, 1]), [3333, 3333, 3334]); assert.deepEqual(C.allocate(100, [0, 0]), [50, 50]); assert.equal(C.allocate(12345, [3, 7, 11, 0]).reduce((a, b) => a + b), 12345);
});
test('합쳐 둔 파일이 소스와 같음', () => { for (const k in B.OUT) assert.equal(require('fs').readFileSync(B.OUT[k], 'utf8'), B.build(k), 'node 1688/build.js 를 실행하세요'); });
