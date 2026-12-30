/*
 * 데모용 예시 데이터. 대시보드의 "예시 데이터 넣기" 버튼이 사용합니다.
 * 제품 이름·브랜드·사양은 모두 화면 확인용으로 지어낸 값입니다.
 */
window.MK_SAMPLE = function () {
  const pad = (n) => String(n).padStart(2, '0');
  const day = (offset) => { const d = new Date(); d.setDate(d.getDate() - offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const iso = (offset, h = 14) => { const d = new Date(); d.setDate(d.getDate() - offset); d.setHours(h, 12, 0, 0); return d.toISOString(); };

  const products = [
    { id: 'P-kc1', category: 'keycap', name: '오트밀 라떼 키캡 세트', brand: 'MadeKey', cost: 28000, price: 59000, stock: 6, minStock: 2, material: 'PBT', profile: '체리', showroom: true, preferredSite: 'taobao', linkTaobao: '', description: '부드러운 베이지 톤의 PBT 이중사출 키캡. 129키로 대부분의 배열에 맞습니다.' },
    { id: 'P-kc2', category: 'keycap', name: '미드나잇 블루 MOA 키캡', brand: 'Keyline', cost: 32000, price: 69000, stock: 1, minStock: 2, material: 'PBT', profile: 'MOA', showroom: true, preferredSite: '1688', description: '둥글고 낮은 MOA 프로파일. 손끝이 편안한 타건감.' },
    { id: 'P-kc3', category: 'keycap', name: '레진 아티산 고양이 키캡', brand: 'MadeKey', cost: 6000, price: 18000, stock: 14, minStock: 5, material: '레진', profile: '기타', showroom: true, description: '매장에서 직접 만든 수제 아티산 키캡. ESC 자리에 잘 어울립니다.' },
    { id: 'P-sw1', category: 'switch', name: '크림 소다 리니어', brand: 'Softtap', cost: 3500, price: 8000, stock: 40, minStock: 20, switchType: '리니어', force: 45, actuationForce: 40, bottomOut: 55, springLength: 22, packUnit: '10개입', showroom: true, preferredSite: 'pdd', description: '부드럽고 조용한 리니어. 공장 윤활 상태가 좋아 바로 써도 됩니다.' },
    { id: 'P-sw2', category: 'switch', name: '모카 택타일', brand: 'Softtap', cost: 4200, price: 9500, stock: 12, minStock: 20, switchType: '택타일', force: 55, actuationForce: 50, bottomOut: 65, springLength: 20, packUnit: '10개입', showroom: true, preferredSite: '1688', description: '또렷한 걸림이 손끝에 느껴지는 택타일. 타이핑 위주 사용자 추천.' },
    { id: 'P-sw3', category: 'switch', name: '스노우 저소음 리니어', brand: 'Keyline', cost: 4800, price: 11000, stock: 0, minStock: 10, switchType: '저소음 리니어', force: 40, actuationForce: 35, bottomOut: 50, springLength: 21, packUnit: '10개입', showroom: true, preferredSite: 'taobao', description: '사무실에서도 쓰기 좋은 저소음 리니어.' },
    { id: 'P-sw4', category: 'switch', name: '마그넷 HE 자석축', brand: 'Keyline', cost: 9000, price: 19000, stock: 30, minStock: 10, switchType: '자석축', force: 40, actuationForce: 30, bottomOut: 55, springLength: 18, packUnit: '10개입', showroom: true, preferredSite: '1688', description: '입력 지점을 조절하는 자석축(홀 이펙트) 키보드용.' },
    { id: 'P-kb1', category: 'keyboard', name: 'MK75 알루 완제품', brand: 'MadeKey', cost: 98000, price: 189000, stock: 3, minStock: 1, housing: '알루미늄', layout: '75%', keycapName: '오트밀 라떼', keycapMaterial: 'PBT', switchName: '크림 소다 리니어', mods: ['흡음', '윤활', '스테빌 튜닝'], showroom: true, preferredSite: '1688', description: '알루미늄 하우징 75% 배열. 흡음과 윤활을 마친 상태로 바로 사용 가능.' },
    { id: 'P-kb2', category: 'keyboard', name: 'MK65 플라스틱 입문형', brand: 'MadeKey', cost: 42000, price: 89000, stock: 5, minStock: 2, housing: '플라스틱', layout: '65%', keycapName: '미드나잇 블루', keycapMaterial: 'PBT', switchName: '모카 택타일', mods: ['흡음'], showroom: true, preferredSite: 'coupang', description: '가볍고 저렴한 입문용 65%. 흡음 폼 기본 장착.' },
    { id: 'P-kb3', category: 'keyboard', name: 'MK98 풀배열 무선', brand: 'Keyline', cost: 76000, price: 149000, stock: 0, minStock: 1, housing: '플라스틱', layout: '풀배열', keycapName: '기본 키캡', keycapMaterial: 'ABS', switchName: '스노우 저소음 리니어', mods: ['흡음', '필름'], showroom: true, preferredSite: 'coupang', description: '숫자패드가 있는 무선 풀배열. 사무용 추천.' },
    { id: 'P-ck1', category: 'custom', name: '커스텀 #01 무게 알루 65', brand: 'MadeKey', cost: 210000, price: 420000, stock: 1, minStock: 0, housing: '알루미늄', layout: '65%', keycapName: '오트밀 라떼', keycapMaterial: 'PBT', switchName: '크림 소다 리니어 (풀윤활)', mods: ['흡음', '윤활', '납추가(무게추가)', '밀맥스', '스테빌 튜닝', '테이프 모드'], showroom: true, description: '하판 납추가로 묵직한 무게감, 풀윤활과 테이프 모드로 단단하고 낮은 타건음.' },
    { id: 'P-ck2', category: 'custom', name: '커스텀 #02 오링 마운트 75', brand: 'MadeKey', cost: 180000, price: 360000, stock: 1, minStock: 0, housing: '알루미늄', layout: '75%', keycapName: '미드나잇 블루 MOA', keycapMaterial: 'PBT', switchName: '모카 택타일', mods: ['흡음', '윤활', '오링', '폼 추가'], showroom: true, description: '오링 마운트로 통통 튀는 타건감. 택타일 좋아하는 분께.' },
  ];

  const pick = (id) => products.find((p) => p.id === id);
  const sale = (offset, id, qty, channel = '매장', extra = {}) => {
    const p = pick(id);
    const price = extra.price ?? p.price;
    return Object.assign({ id: 'S-' + offset + '-' + id + '-' + qty + '-' + channel.length, createdAt: iso(offset), date: day(offset), productId: id, productName: p.name, category: p.category, qty, unitPrice: price, unitCost: p.cost, revenue: price * qty, cost: p.cost * qty, margin: (price - p.cost) * qty, channel, customer: '', memo: '', orderId: '' }, extra);
  };
  const sales = [
    sale(0, 'P-sw1', 3), sale(0, 'P-kc3', 2, '쇼룸 결제', { customer: '김예시 010-0000-0001', memo: '매장 픽업' }),
    sale(1, 'P-kb2', 1, '스마트스토어'), sale(2, 'P-kc1', 1), sale(3, 'P-sw4', 4), sale(4, 'P-kb1', 1, '쇼룸 결제', { customer: '이예시 010-0000-0002', memo: '택배' }),
    sale(6, 'P-sw2', 2), sale(8, 'P-ck1', 1, '매장', { price: 400000, memo: '단골 할인' }), sale(10, 'P-kc2', 1), sale(12, 'P-sw3', 5),
    sale(15, 'P-kb3', 1), sale(18, 'P-sw1', 6, '당근'), sale(21, 'P-kb2', 2), sale(25, 'P-kc3', 3), sale(33, 'P-kb1', 1), sale(38, 'P-sw2', 3),
  ];

  const requests = [
    { id: 'R-1', createdAt: iso(0, 11), status: '접수', name: '박예시', phone: '010-0000-0003', services: ['윤활', '청소'], details: ['풀윤활', '기판청소'], product: '', wishDate: day(-3), budget: '10만원 이하', contactBy: '문자', message: '쓰던 키보드 소리가 커서 윤활이랑 청소 같이 맡기고 싶어요.', agree: true, source: '인스타그램' },
    { id: 'R-2', createdAt: iso(1, 16), status: '상담중', name: '최예시', phone: '010-0000-0004', services: ['커스텀 주문제작'], details: ['밀맥스', '무게추가', '커스텀윤활'], product: '커스텀 #01 무게 알루 65', wishDate: day(-10), budget: '40~50만원', contactBy: '카카오톡', message: '#01 같은 느낌으로 75% 배열로 제작 가능할까요?', agree: true, source: '당근', quote: 450000, deposit: 100000, dueDate: day(-7), followUpDate: day(0), followUpNote: '하우징 색상 정했는지 확인' },
    { id: 'R-3', createdAt: iso(3, 13), status: '완료', name: '정예시', phone: '010-0000-0005', services: ['클래스 체험'], details: ['아티산키캡 클래스'], product: '', wishDate: day(1), budget: '', contactBy: '전화', message: '2명 예약합니다.', agree: true, source: '네이버 예약', quote: 60000, balance: 60000 },
    { id: 'R-4', createdAt: iso(6, 15), status: '작업중', name: '한예시', phone: '010-0000-0006', services: ['윤활', '흡음'], details: ['커스텀윤활'], product: 'MK75', wishDate: '', budget: '', contactBy: '문자', message: '통통거리는 소리를 줄이고 싶음', agree: true, source: '매장 방문', quote: 70000, deposit: 30000, dueDate: day(1), checks: ['키 눌림'] },
    { id: 'R-5', createdAt: iso(12, 17), status: '완료', name: '최예시', phone: '010-0000-0004', services: ['청소'], details: ['일반청소'], product: '', wishDate: '', budget: '', contactBy: '카카오톡', message: '커피를 쏟음', agree: true, source: '매장 방문', quote: 50000, deposit: 20000, checks: ['키 눌림', '스테빌 균형'] },
  ];

  const purchases = [
    { id: 'O-1', createdAt: iso(2), date: day(2), productId: 'P-sw3', productName: '스노우 저소음 리니어', site: 'taobao', qty: 20, unitCny: 24, unitCost: 4700, shipping: 18000, status: '배송중', url: '', memo: '배대지 입고 대기' },
    { id: 'O-2', createdAt: iso(0), date: day(0), productId: 'P-kb3', productName: 'MK98 풀배열 무선', site: 'coupang', qty: 2, unitCny: '', unitCost: 76000, shipping: 0, status: '주문예정', url: '', memo: '' },
  ];

  const bookings = [
    { id: 'B-1', createdAt: iso(1), date: day(0), time: '14:00', duration: 60, type: '타건·상담', status: '예정', name: '박예시', phone: '010-0000-0003', people: 1, source: '인스타그램', memo: '저소음 위주로 준비', requestId: 'R-1' },
    { id: 'B-2', createdAt: iso(1), date: day(0), time: '16:30', duration: 120, type: '클래스', status: '예정', name: '정예시', phone: '010-0000-0005', people: 2, source: '네이버 예약', memo: '아티산 키캡' },
    { id: 'B-3', createdAt: iso(4), date: day(1), time: '11:00', duration: 30, type: '찾으러 옴', status: '예정', name: '한예시', phone: '010-0000-0006', people: 1, source: '매장 방문', memo: '', requestId: 'R-4' },
    { id: 'B-4', createdAt: iso(0), date: day(-3), time: '13:00', duration: 60, type: '맡기기', status: '예정', name: '최예시', phone: '010-0000-0004', people: 1, source: '당근', memo: '', requestId: 'R-2' },
  ];
  const customers = [
    { id: 'C-1', createdAt: iso(12), name: '최예시', phone: '010-0000-0004', favSwitch: '저압 리니어', favSound: '낮고 단단한 소리', favLayout: '75%', keyboard: 'MK65', job: '', area: '', stamps: 2, memo: '무거운 하우징 선호' },
  ];

  return { products, sales, requests, bookings, customers, purchases, payments: [] };
};
