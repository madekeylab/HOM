// The rest of the collected keyboards. Colours follow a common version of each model; shapes are simplified.
// sw replaces the switch name where the model does not use a standard type
const K = (id, name, maker, layout, type, note, look) => ({ id, name, maker, layout, type, note, ...look });
const esc = (bg, fg = '#ffffff') => ({ Escape: [bg, fg] }), pair = (bg, fg = '#ffffff') => ({ Escape: [bg, fg], Enter: [bg, fg] });
export const MORE = [
  // vintage and office
  K('xt', 'Model F XT', 'IBM', 'f10', 'clicky', 'IBM PC와 함께 나온 83키 키보드. F1부터 F10까지가 왼쪽에 두 줄로 서 있습니다.', { c: '#d3cbb5', a: '#e9e4d3', al: '#35332e', m: '#aca793', ml: '#35332e', form: 'retro', year: '1981' }),
  K('m0110', 'Macintosh Keyboard M0110', 'Apple', 'k60', 'tactile', '첫 매킨토시에 딸려 온 키보드. 화살표 키가 없는 것이 특징입니다.', { c: '#cbbfa2', a: '#b9a98a', al: '#3c3529', m: '#b9a98a', ml: '#3c3529', form: 'retro', year: '1984', sw: '알프스 SKCC' }),
  K('ssk', 'Model M SSK', 'IBM', 'tkl', 'clicky', 'Space Saving Keyboard. Model M에서 숫자패드를 덜어 낸 텐키리스의 원조 격 모델입니다. 자료 사진의 회색 하우징으로 그렸습니다.', { c: '#8f8674', a: '#eae5d6', al: '#333333', m: '#aba392', ml: '#333333', form: 'retro', sw: '버클링 스프링' }),
  K('omnikey', 'OmniKey 102', 'Northgate', 'full', 'clicky', '묵직한 철판 하우징과 알프스 스위치로 이름난 PC 키보드입니다.', { c: '#ddd8c9', a: '#efece0', al: '#3b3a37', m: '#b7b5ab', ml: '#3b3a37', form: 'retro', sw: '알프스' }),
  K('at101w', 'AT101W', 'Dell', 'full', 'tactile', '델 컴퓨터에 딸려 나온 풀배열. 알프스 택타일 스위치에 입문하는 사람들이 많이 찾았습니다.', { c: '#cfccc2', a: '#e6e3d9', al: '#3f3f3d', m: '#d8d5ca', ml: '#3f3f3d', form: 'retro', sw: '알프스 흑축' }),
  K('minim', 'Mini M', 'Unicomp', 'tkl', 'clicky', 'Model M의 설비를 이어받은 유니콤이 새로 내놓은 텐키리스입니다.', { c: '#27282a', a: '#e8e5da', al: '#2b2b2b', m: '#9b9a94', ml: '#1f1f1f', form: 'retro', sw: '버클링 스프링' }),
  // electro-capacitive
  K('rf87', 'Realforce 87U', 'Topre', 'tkl', 'topre', '리얼포스의 텐키리스. 자료 사진처럼 검정 바탕에 주황 키캡을 섞은 모습으로 그렸습니다.', { c: '#1b1c1e', a: '#24262a', al: '#8d9298', m: '#e8792f', ml: '#2a1a10' }),
  K('fc980c', 'FC980C', 'Leopold', 'k1800', 'topre', '숫자패드를 바짝 붙인 98키 배열에 정전용량 무접점 스위치를 넣었습니다.', { c: '#c9cbce', a: '#e9e9e6', al: '#33425a', m: '#8f9bab', ml: '#ffffff' }),
  K('gk888b', 'GK888B', '한성컴퓨터', 'tkl', 'topre', '노뿌 무접점 스위치를 쓴 텐키리스 블루투스 키보드입니다.', { c: '#eceded', a: '#fafafa', al: '#5a5d61', m: '#e3e5e6', ml: '#5a5d61', prof: 'soft' }),
  // full and 96 %
  K('k10', 'K10', 'Keychron', 'full', 'tactile', 'K 시리즈의 풀배열 무선 모델입니다.', { c: '#36393c', a: '#686d71', al: '#f4f4f4', m: '#45494c', ml: '#f4f4f4', x: esc('#e8762d') }),
  K('k4', 'K4', 'Keychron', 'k96', 'linear', '숫자패드를 살리면서 폭을 줄인 96% 배열입니다.', { c: '#33363a', a: '#62676c', al: '#f1f2f3', m: '#5b5453', ml: '#f1f2f3', x: esc('#d8352b') }),
  K('f99', 'F99', 'AULA', 'k96', 'linear', '가스켓 구조를 얹은 96% 무선 키보드입니다.', { c: '#ecebe6', a: '#f8f7f3', al: '#39598a', m: '#5a7fb4', ml: '#ffffff', x: { Escape: ['#e9b84c', '#39598a'], Enter: ['#e9b84c', '#39598a'] } }),
  // tenkeyless
  K('panda', 'VA87M 판다', 'Varmilo', 'tkl', 'linear', '대나무 숲의 판다를 주제로 한 배색. 흰 글쇠에 먹색과 초록을 곁들였습니다.', { c: '#f2f3f0', a: '#fbfbf8', al: '#2f3431', m: '#cfdcc4', ml: '#2f4a2b', x: { Escape: ['#2f3431', '#fff'], Enter: ['#7da862', '#fff'], Space: ['#fbfbf8', '#2f3431'] } }),
  K('fc750r', 'FC750R', 'Leopold', 'tkl', 'linear', '레오폴드 텐키리스의 그레이 블루 색상입니다.', { c: '#cfd2d4', a: '#e7e7e3', al: '#3f5c82', m: '#6f8fb3', ml: '#f3f5f7' }),
  K('ck87', 'CK87', 'COX', 'tkl', 'linear', '국내에서 널리 팔린 텐키리스. 크림블루 색상입니다.', { c: '#f1ecdd', a: '#f7f2e4', al: '#4f7fa8', m: '#a9cbe0', ml: '#2f5877' }),
  // 75 %
  K('race3', 'Race 3', 'Vortex', 'k75', 'linear', '알루미늄 하우징의 75% 배열. 회색 바탕에 원색 포인트 키캡을 함께 줍니다.', { c: '#c5c8ca', a: '#e6e6e2', al: '#40444a', m: '#8f959b', ml: '#ffffff', x: { Escape: ['#d9493c', '#fff'], Enter: ['#3f78b5', '#fff'] }, form: 'metal' }),
  K('azoth', 'ROG Azoth', 'ASUS', 'k75', 'linear', '작은 OLED 화면을 단 75% 게이밍 키보드입니다. 화면은 단순화했습니다.', { c: '#2f3134', a: '#3d4044', al: '#dfe3e6', m: '#292b2e', ml: '#dfe3e6', x: esc('#c23a4b'), screen: 1, glow: '#8f4bff', form: 'metal' }),
  K('sense75', 'SENSE75', 'Drop', 'k75', 'linear', '가스켓 구조와 손잡이를 갖춘 75% 배열입니다.', { c: '#e9eaeb', a: '#f7f7f5', al: '#54585c', m: '#cfd2d5', ml: '#54585c', knob: 1, form: 'metal', glow: '#ffffff' }),
  // ergonomic
  K('q8', 'Q8', 'Keychron', 'alice', 'tactile', '앨리스 배열을 알루미늄으로 만들어 대중화한 모델입니다.', { c: '#23262a', a: '#e4e5e4', al: '#2b3a4c', m: '#4c6580', ml: '#ffffff', x: pair('#d9a441', '#2b2b2b'), form: 'metal' }),
  K('adv360', 'Advantage360', 'Kinesis', 'split', 'tactile', '손 모양을 따라 글쇠 면이 움푹 파인 분리형. 여기서는 배열만 옮겼습니다.', { c: '#1b1c1e', a: '#2a2c2f', al: '#e6e8ea', m: '#1f2124', ml: '#9fd0ea', prof: 'soft' }),
  K('voyager', 'Voyager', 'ZSA', 'voyager', 'tactile', '좌우 52키만 남긴 얇은 분리형입니다.', { c: '#232528', a: '#303337', al: '#f0f2f4', m: '#26282c', ml: '#f0f2f4', x: { Space: ['#e7c34f', '#26282c'] }, form: 'low' }),
  // custom tenkeyless
  K('kmac', 'KMAC', 'KBDMania', 'wkl', 'linear', '국내 커뮤니티에서 나온 커스텀 키보드. 김병호 님이 설계했고 윈키와 윈키리스 기판이 있습니다.', { c: '#b8bcc0', a: '#ece8dc', al: '#3b3f45', m: '#7f8890', ml: '#f3f3ee', form: 'metal', weight: '#c9ccd0' }),
  K('corsa', '360 Corsa', 'OTD', 'wkl', 'linear', '국내 커뮤니티 OTD에서 만든 텐키리스 커스텀. 해외에서도 한국 커스텀의 대표로 꼽습니다.', { c: '#2c3a63', a: '#efe9da', al: '#2c3a63', m: '#a8352f', ml: '#f6efe2', form: 'metal' }),
  K('jane', 'Jane v2', 'TGR', 'tkl', 'linear', '앨리스를 만든 TGR의 텐키리스 커스텀입니다.', { c: '#7a8b83', a: '#efeee6', al: '#2f4a41', m: '#3f6457', ml: '#f1f3ee', x: esc('#d98a4a'), form: 'metal' }),
  K('keycult', 'No. 1', 'Keycult', 'tkl', 'linear', '정밀한 가공으로 알려진 고급 텐키리스 커스텀입니다.', { c: '#1f2124', a: '#e9e6de', al: '#23262a', m: '#44494f', ml: '#f2f0ea', x: esc('#b4913f', '#1f2124'), form: 'metal', weight: '#c8a35a' }),
  K('f18x', 'F1-8X', 'Geonworks', 'f13', 'linear', '한국 브랜드 건웍스의 F13 텐키리스 커스텀입니다.', { c: '#e7e7e4', c2: '#a8442f', a: '#f6f4ee', al: '#43464a', m: '#cfcdc6', ml: '#43464a', x: pair('#a8442f'), form: 'metal' }),
  K('mode80', 'Eighty', 'Mode', 'tkl', 'linear', '뒤판 재질과 색을 골라 주문하는 텐키리스 커스텀입니다.', { c: '#5d6b5c', c2: '#c08a5a', a: '#ece7d8', al: '#3f4a3e', m: '#8a977f', ml: '#ffffff', form: 'metal' }),
  K('matrix8xv', '8XV', 'Matrix Lab', 'tkl', 'linear', '앞면을 비스듬히 깎은 실루엣의 텐키리스 커스텀입니다. 외형은 단순화했습니다.', { c: '#d8a7a2', a: '#faf1ee', al: '#8d4b52', m: '#c57f80', ml: '#fff6f3', form: 'metal' }),
  K('nk87', 'NK87', 'NovelKeys', 'tkl', 'linear', '커스텀에 입문하는 사람을 겨냥한 텐키리스입니다.', { c: '#5b4b8a', a: '#f0edf7', al: '#4a3c74', m: '#8f7fc0', ml: '#ffffff', x: pair('#e0a63c', '#3b2f5e'), form: 'metal' }),
  // custom 65 % and 60 %
  K('tofu60', 'Tofu60', 'KBDfans', 'k60', 'linear', '두부처럼 반듯한 알루미늄 하우징으로 커스텀의 문턱을 낮춘 60%입니다.', { c: '#c6cacd', a: '#f1f0ec', al: '#3d4247', m: '#5f676e', ml: '#ffffff', form: 'metal' }),
  K('tofu65', 'Tofu65', 'KBDfans', 'k65', 'linear', 'Tofu의 65% 버전. 화살표 키가 붙습니다.', { c: '#1c1d20', a: '#f0ede4', al: '#1c1d20', m: '#c43d3a', ml: '#ffffff', form: 'metal' }),
  K('kbd67', 'KBD67 Lite', 'KBDfans', 'k65', 'linear', '사출 하우징과 가스켓 구조로 값을 낮춘 65%입니다.', { c: '#dfe6ea', a: '#fbfbfb', al: '#5f7f93', m: '#bcd3df', ml: '#3f5f73', clear: 1 }),
  K('m65a', 'M65-A', 'RAMA WORKS', 'k65', 'linear', '덩어리에서 깎아 낸 듯한 두꺼운 알루미늄 하우징의 65%입니다.', { c: '#3e4a60', a: '#e8e6e0', al: '#3e4a60', m: '#6f7d96', ml: '#ffffff', x: esc('#e46f52'), form: 'metal' }),
  K('bakeneko', 'Bakeneko60', 'CannonKeys', 'k60', 'linear', '고무링으로 기판을 띄우는 단순한 구조의 60%입니다.', { c: '#8fae9e', a: '#f3efe4', al: '#3f5a4e', m: '#5c7f70', ml: '#f7f5ee', x: esc('#e59a7c', '#3f3f3f'), form: 'metal' }),
  K('envoy', 'Envoy', 'Mode', 'k65', 'linear', '낮은 앞턱과 단정한 옆선의 65% 커스텀입니다.', { c: '#e8e2d3', c2: '#b08d57', a: '#f8f4e9', al: '#6a5a3f', m: '#cbbf9f', ml: '#4f432e', form: 'metal' }),
  K('zoom65', 'Zoom65', 'Meletrix', 'k65', 'linear', '오른쪽 위에 손잡이를 단 65% 커스텀입니다.', { c: '#27406b', a: '#eef0f3', al: '#27406b', m: '#5c7db0', ml: '#ffffff', x: esc('#f0c14b', '#27406b'), knob: 1, form: 'metal' }),
  K('qk65', 'QK65', 'Qwertykeys', 'k65', 'linear', '합리적인 값에 색 선택지가 많은 알루미늄 65%입니다.', { c: '#d9c4e6', a: '#fbf7fd', al: '#75568c', m: '#b594cc', ml: '#ffffff', form: 'metal' }),
  // custom 75 %
  K('sat75', 'Satisfaction75', 'CannonKeys', 'k75', 'linear', '손잡이와 작은 화면을 함께 단 75% 커스텀입니다.', { c: '#4a4f55', a: '#efece3', al: '#3c4046', m: '#d08a3e', ml: '#ffffff', knob: 1, screen: 1, form: 'metal' }),
  K('kbd75', 'KBD75', 'KBDfans', 'k75', 'linear', '75% 배열을 알루미늄 하우징에 담은 입문용 커스텀입니다.', { c: '#b0b5ba', a: '#2c3036', al: '#8fd6cf', m: '#23262b', ml: '#e8758a', form: 'metal' }),
  K('sonnet', 'Sonnet', 'Mode', 'k75', 'linear', '색과 재질을 조합해 주문하는 75% 커스텀입니다.', { c: '#7f2f33', c2: '#c9a063', a: '#f1e8dd', al: '#7f2f33', m: '#b3565a', ml: '#ffffff', form: 'metal' }),
  K('cyberboard', 'Cyberboard', 'Angry Miao', 'k75', 'linear', '뒤쪽에 넓은 LED 판을 세운 75%입니다. LED 판은 단순화했습니다.', { c: '#d3d6d9', a: '#e9ebec', al: '#2f3337', m: '#bfc4c8', ml: '#2f3337', x: pair('#e14f3b'), screen: 1, form: 'metal' }),
  K('rainy75', 'Rainy 75', 'WOBKEY', 'k75', 'linear', '빗소리에 빗댄 타건음으로 입소문이 난 알루미늄 75%입니다.', { c: '#aebfca', a: '#f5f7f8', al: '#4a6373', m: '#7f9aab', ml: '#ffffff', form: 'metal' }),
  K('hi75', 'Hi75', 'LEOBOG', 'k75', 'linear', '손잡이를 단 알루미늄 75%. 값이 부담 없는 편입니다.', { c: '#b9c9a4', a: '#f6f6ee', al: '#4f6a3a', m: '#86a566', ml: '#ffffff', knob: 1, form: 'metal' }),
  K('m1', 'M1', 'MonsGeek', 'k75', 'linear', '아코의 자매 브랜드가 낸 조립용 알루미늄 75%입니다.', { c: '#202225', a: '#dfe0df', al: '#202225', m: '#53585e', ml: '#ffffff', x: pair('#6fb1b8', '#1b2a2c'), knob: 1, form: 'metal' }),
  K('mod007', 'MOD 007', 'Akko', 'k75', 'linear', '아코가 내놓은 가스켓 구조의 알루미늄 75%입니다.', { c: '#355e8c', a: '#f3f1ea', al: '#355e8c', m: '#e07a5b', ml: '#ffffff', knob: 1, form: 'metal' }),
  // gaming
  K('huntsman', 'Huntsman Mini', 'Razer', 'k60', 'clicky', '광학 스위치를 쓰는 60% 게이밍 키보드입니다.', { c: '#eeeff0', a: '#fbfbfb', al: '#6a6e73', m: '#fbfbfb', ml: '#6a6e73', glow: '#6fe08a', sw: '광학 클릭', stem: '#7a5ac8' }),
  K('apexpro', 'Apex Pro TKL', 'SteelSeries', 'tkl', 'linear', '입력 깊이를 조절하는 자석 스위치와 작은 화면을 갖췄습니다.', { c: '#2a2c2f', a: '#1a1b1d', al: '#f0f2f4', m: '#1a1b1d', ml: '#f0f2f4', glow: '#ff7a3c', screen: 1, form: 'low', prof: 'cherry', sw: '자석축' }),
  K('gprox', 'G PRO X', 'Logitech', 'tkl', 'clicky', '스위치를 바꿔 끼울 수 있는 대회용 텐키리스입니다.', { c: '#1d1f22', a: '#26282c', al: '#e9f3f8', m: '#26282c', ml: '#e9f3f8', glow: '#38b6e6' }),
  K('alloycore', 'Alloy Origins Core', 'HyperX', 'tkl', 'linear', '알루미늄 하우징의 텐키리스 게이밍 키보드입니다.', { c: '#1f2023', a: '#17181a', al: '#ffd9d4', m: '#17181a', ml: '#ffd9d4', glow: '#e8483f', form: 'metal', weight: '#2a2b2e' }),
  K('k65mini', 'K65 RGB MINI', 'Corsair', 'k60', 'linear', '커세어의 첫 60% 게이밍 키보드입니다.', { c: '#1a1b1d', a: '#222326', al: '#f6f07a', m: '#222326', ml: '#f6f07a', glow: '#e6d83a' }),
  K('80he', '80HE', 'Wooting', 'tkl', 'linear', '60HE의 기능을 텐키리스 크기로 넓힌 자석축 키보드입니다. 배열은 단순화했습니다.', { c: '#e6e7e8', a: '#f6f6f6', al: '#2b2d30', m: '#f6f6f6', ml: '#2b2d30', x: esc('#f0c419', '#1a1a1a'), glow: '#ffd35c', sw: '자석축' }),
  K('bw75', 'BlackWidow V4 75%', 'Razer', 'k75', 'tactile', '스위치 교체와 가스켓 구조를 받아들인 75% 게이밍 키보드입니다.', { c: '#131416', a: '#1c1d20', al: '#8ff08f', m: '#1c1d20', ml: '#8ff08f', glow: '#44d62c', knob: 1, dial: '#2b2d30', form: 'metal', weight: '#222426' }),
  K('k552', 'K552 Kumara', 'Redragon', 'tkl', 'clicky', '적은 예산으로 기계식을 시작할 때 자주 꼽히는 텐키리스입니다.', { c: '#1b1c1e', a: '#212225', al: '#ff9086', m: '#212225', ml: '#ff9086', glow: '#e0332a' }),
  // wireless and low profile
  K('g915', 'G915 LIGHTSPEED', 'Logitech', 'full', 'tactile', '얇은 알루미늄 상판 위에 로우프로파일 스위치를 얹은 무선 풀배열입니다.', { c: '#4b5158', a: '#1b1d20', al: '#dff3ff', m: '#1b1d20', ml: '#dff3ff', glow: '#3aa7ff', form: 'low' }),
  K('mxmini', 'MX Mechanical Mini', 'Logitech', 'k75', 'tactile', '사무실에서 쓰기 좋은 얇은 75% 무선 키보드입니다.', { c: '#54585d', a: '#6d7277', al: '#f4f5f6', m: '#3f4347', ml: '#f4f5f6', form: 'low' }),
  K('k3', 'K3', 'Keychron', 'k75', 'linear', '두께를 줄인 K 시리즈의 로우프로파일 75%입니다.', { c: '#4a4d50', a: '#5f6468', al: '#ffffff', m: '#3b3e41', ml: '#ffffff', x: esc('#e8762d'), form: 'low' }),
  K('halo65', 'Halo65', 'NuPhy', 'k65', 'linear', '하우징 둘레에 빛 띠를 두른 65% 무선 키보드입니다.', { c: '#f0f1f1', a: '#fafafa', al: '#5a6066', m: '#d5dadd', ml: '#5a6066', x: { Escape: ['#e8604c', '#fff'], Enter: ['#5b9aa8', '#fff'], Space: ['#f0c75a', '#5a6066'] }, glow: '#ffd9a0' }),
  K('halo75', 'Halo75', 'NuPhy', 'k75', 'linear', 'Halo65의 75% 버전입니다.', { c: '#2b2e33', a: '#e9eae8', al: '#2b2e33', m: '#5b6470', ml: '#ffffff', x: pair('#e8604c'), glow: '#8fc4ff' }),
  K('gem80', 'Gem80', 'NuPhy', 'tkl', 'linear', '누피가 내놓은 알루미늄 텐키리스입니다.', { c: '#8fa6b8', a: '#f4f5f4', al: '#3f5668', m: '#c5d3dc', ml: '#3f5668', x: pair('#e6b34f', '#3f5668'), form: 'metal' }),
  K('flow', 'Flow', 'Lofree', 'k75', 'linear', '얇은 알루미늄 하우징에 로우프로파일 스위치를 넣은 84키 무선 키보드입니다.', { c: '#e6e7e8', a: '#fdfdfd', al: '#6a6d70', m: '#fdfdfd', ml: '#6a6d70', form: 'low' }),
  K('th80', 'TH80', 'EPOMAKER', 'k75', 'linear', '손잡이와 세 가지 연결 방식을 갖춘 75%입니다.', { c: '#e5dfd2', a: '#f7f3e9', al: '#5c5346', m: '#a7b79a', ml: '#ffffff', x: pair('#d98b62'), knob: 1 }),
  // small and split
  K('core', 'Core', 'Vortex', 'l40', 'linear', '숫자 줄까지 덜어 낸 47키 40% 배열입니다.', { c: '#2a2c30', a: '#d9dad8', al: '#33363b', m: '#8a9096', ml: '#ffffff', form: 'metal' }),
  K('minila', 'MINILA-R', 'Filco', 'k65', 'linear', '스페이스 양옆에 Fn을 둔 소형 컨버터블. 배열은 단순화했습니다.', { c: '#5c6f86', a: '#f2f1ec', al: '#33445a', m: '#a9b7c6', ml: '#33445a' }),
  K('one2mini', 'One 2 Mini', 'Ducky', 'k60', 'linear', '두 색 하우징으로 인기를 끈 60% 키보드입니다.', { c: '#1d1e21', c2: '#f2f2f1', a: '#26282b', al: '#ffffff', m: '#26282b', ml: '#ffffff', glow: '#c86bff' }),
  K('one2sf', 'One 2 SF', 'Ducky', 'k65', 'linear', 'One 2 Mini에 화살표 키를 더한 65%입니다.', { c: '#f1f1ef', c2: '#1d1e21', a: '#fafaf8', al: '#3a3d41', m: '#fafaf8', ml: '#3a3d41', glow: '#7fd0ff' }),
  K('rk61', 'RK61', 'Royal Kludge', 'k60', 'clicky', '저렴한 무선 60%로 널리 알려졌습니다.', { c: '#f3f4f4', a: '#ffffff', al: '#5f6a75', m: '#ffffff', ml: '#5f6a75', glow: '#7fb8ff' }),
  K('corne', 'Corne', 'foostan', 'corne', 'linear', '세 줄에 엄지 키만 더한 42키 오픈소스 분리형입니다.', { c: '#2b2440', a: '#efe9f6', al: '#4b3c72', m: '#8b74c4', ml: '#ffffff', x: { Space: ['#f0a5b8', '#4b3c72'], Enter: ['#f0a5b8', '#4b3c72'] } }),
  K('uhk', 'UHK 60', 'Ultimate Gadget Laboratories', 'split60', 'tactile', '가운데를 갈라 쓰는 60% 키보드. 붙여서도 떼어서도 쓸 수 있습니다.', { c: '#1f2124', a: '#2b2d31', al: '#f1f3f5', m: '#232528', ml: '#f1f3f5', x: { Space: ['#3a3d42', '#fff'] } }),
  K('preonic', 'Preonic', 'OLKB', 'ortho5', 'tactile', 'Planck에 숫자 줄을 한 줄 더한 50% 격자 배열입니다.', { c: '#cfd2d4', a: '#f0ede4', al: '#33454f', m: '#3f7f8f', ml: '#ffffff', form: 'metal' }),
  K('q0', 'Q0', 'Keychron', 'pad', 'tactile', '알루미늄 하우징의 독립형 숫자패드입니다.', { c: '#26364a', a: '#e9ebec', al: '#26364a', m: '#48607b', ml: '#f0f2f3', x: { Escape: ['#e5b04a', '#26364a'], NumpadEnter: ['#e5b04a', '#26364a'] }, form: 'metal' }),
  K('lily58', 'Lily58', 'kata0510', 'lily', 'linear', '58키 오픈소스 분리형. 엄지 자리에 네 키를 둡니다.', { c: '#e8e6e0', a: '#f8f6f0', al: '#4b5a4a', m: '#8fae8b', ml: '#ffffff', x: { Space: ['#e8b95a', '#4b5a4a'], Enter: ['#e8b95a', '#4b5a4a'] } }),
];
// MADEKEY originals: drawn from scratch, taking colour and mood from boards seen in visitors' reviews and shop photos
const O = (id, name, layout, from, look) => ({ id, name, maker: '메이드키 오리지널', layout, type: 'linear', original: 1, note: `${from} 색과 분위기를 참고해 새로 그린 전시용 디자인입니다. 실제 판매 제품이 아닙니다.`, ...look });
export const ORIGINALS = [
  O('o-peach', '복숭아 크림', 'full', '방문 후기에 담긴 분홍 풀배열의', { c: '#f3cdd3', c2: '#fbeef0', a: '#fff6f6', al: '#c9788a', m: '#f3b9c4', ml: '#ffffff', prof: 'soft', ko: 1, x: { Escape: ['#e88fa2', '#fff'], Enter: ['#e88fa2', '#fff'] } }),
  O('o-navy', '크림과 남색', 'full', '방문 후기에 담긴 흰 하우징과 남색 스페이스의', { c: '#f1f1ef', a: '#fbfaf6', al: '#2b2f3a', m: '#e4d8b8', ml: '#3a3628', glow: '#a46bff', x: { Space: ['#1f2f55', '#fff'], ArrowUp: ['#1f2f55', '#fff'], ArrowDown: ['#1f2f55', '#fff'], ArrowLeft: ['#1f2f55', '#fff'], ArrowRight: ['#1f2f55', '#fff'] } }),
  O('o-lemon', '레몬 스페이스', 'k96', '방문 후기에 담긴 회백색과 하늘색 키캡의', { c: '#c9cdd0', a: '#eceae4', al: '#5a6470', m: '#8ea9c6', ml: '#ffffff', x: { Escape: ['#9fd6bd', '#2f4a3e'], Space: ['#eadf8f', '#5a5432'], Enter: ['#eadf8f', '#5a5432'], NumpadEnter: ['#9fd6bd', '#2f4a3e'] }, form: 'metal', prof: 'soft' }),
  O('o-lilac', '라일락 물들임', 'f13', '방문 후기와 매장 진열 사진에 담긴 보랏빛 키캡의', { c: '#cdb6da', c2: '#9c86bd', a: '#f6f1fc', al: '#6a55a0', m: '#b9a4e4', ml: '#ffffff', fadeY: ['#fdfbff', '#b19be3'], form: 'metal', weight: '#d8c6f0' }),
  O('o-stone', '먹색 계기판', 'pad', '방문 후기에 담긴 손잡이 숫자패드의', { c: '#4c4b48', a: '#ddd7c8', al: '#1f4a93', m: '#c5bdac', ml: '#1f4a93', form: 'metal', knob: 'left', dial: '#d5d7d9', prof: 'tall', weight: '#8d8f92' }),
  O('o-poles', '파랑에서 빨강으로', 'k65', '방문 후기에 담긴 두 색 하우징의', { c: '#1c1d20', cfade: ['#1f7fd6', '#1f7fd6', '#1c1d20', '#1c1d20', '#c22d38', '#c22d38'], a: '#f4ead2', al: '#2b2b2b', m: '#f4ead2', ml: '#2b2b2b', candy: ['#d8392f', '#2f63b8', '#efb92f', '#2f8a86', '#ef7f3a'], some: 34, prof: 'soft', x: { Space: ['#f4ead2', '#2b2b2b'], Escape: ['#efb92f', '#2b2b2b'], Enter: ['#d8392f', '#fff'] } }),
  O('o-violet', '보라와 라임', 'tkl', '매장을 다녀간 분의 블로그 사진에 담긴 보라와 연두 키캡의', { c: '#d5d3dc', a: '#eef0e2', al: '#4a3f63', m: '#6f5f94', ml: '#f4f0fb', ko: 1, prof: 'soft', rowx: { 0: ['#7d6ba6', '#f4f0fb'], 1: ['#dde58a', '#4a3f63'] } }),
  O('o-signal', '노랑 빨강 신호', 'full', '메이드키 블로그 작업 사진에 담긴 흰색, 노랑, 빨강 조합의', { c: '#f2f0ea', c2: '#2a2422', a: '#fbfaf6', al: '#2a2422', m: '#e9ba1f', ml: '#2a2422', x: Object.fromEntries(['Insert', 'Home', 'PageUp', 'Delete', 'End', 'PageDown', 'PrintScreen', 'ScrollLock', 'Pause', 'NumpadAdd', 'NumpadEnter'].map(k => [k, ['#c33a3c', '#ffffff']])) }),
  O('o-gold', '황금 키캡', 'full', '매장 진열 사진에 담긴 금빛 키보드의', { c: '#55585c', a: '#d9a520', al: '#5c4204', m: '#c8930f', ml: '#4f3800', capMetal: .85, form: 'metal', x: { ArrowUp: ['#5b5e63', '#f0d78a'], ArrowDown: ['#5b5e63', '#f0d78a'], ArrowLeft: ['#5b5e63', '#f0d78a'], ArrowRight: ['#5b5e63', '#f0d78a'] }, weight: '#d9a520' }),
  O('o-candy', '사탕 단지', 'k96', '매장 진열 사진에 담긴 알록달록한 투명 키캡의', { c: '#f4b9cf', a: '#ffffff', al: '#7a3f58', m: '#f39ab9', ml: '#ffffff', candy: ['#f25f7a', '#f8a13f', '#f7d84a', '#7ccf6b', '#4fb7e0', '#8a77dd', '#f08cc0'], prof: 'soft', gloss: 1, clearCaps: 1, blank: 0, glow: '#ffd0e2' }),
  O('o-jade', '비취', 'tkl', '매장 벽 선반 사진에 담긴 투명 옥색 키보드의', { c: '#4fcf9e', c2: '#38a57d', a: '#bff0d9', al: '#1f6a4e', m: '#6fd8ae', ml: '#ffffff', clear: 1, clearCaps: 1, gloss: 1, glow: '#4fe0a4' }),
  O('o-dino', '초록 공룡', 'l65', '메이드키 간판과 안내 그림의', { c: '#4a4f37', a: '#efdfae', al: '#5a4a24', m: '#8fb06a', ml: '#ffffff', prof: 'soft', x: { Escape: ['#ef9f7a', '#fff'], Space: ['#dcc88c', '#5a4a24'] }, ko: 1 }),
  O('o-lime', '흑회색과 라임', 'k65', '매장 선반 사진에 담긴 회색 키캡과 라임색 하우징의', { c: '#bfe23c', c2: '#8fb31f', a: '#6a6e73', al: '#f2f4ee', m: '#303338', ml: '#dff08f', x: { Escape: ['#bfe23c', '#2b2d31'], Enter: ['#bfe23c', '#2b2d31'] }, form: 'metal' }),
  O('o-wine', '와인과 먹', 'tkl', '매장 벽 진열 사진에 담긴 검정과 진홍 조합의', { c: '#26262a', c2: '#7d1f33', a: '#8f2740', al: '#f6e3e2', m: '#2c2c31', ml: '#f0b8bf', x: { Escape: ['#f0b8bf', '#7d1f33'] }, form: 'metal' }),
  O('o-mint', '민트 숫자패드', 'pad', '방문 후기에 담긴 분홍과 민트 숫자패드의', { c: '#f5a3c0', a: '#eafaf3', al: '#3f7a68', m: '#a9e3cd', ml: '#2f6a58', prof: 'soft', x: { Escape: ['#f7e27a', '#6a5a1f'], NumpadEnter: ['#f7e27a', '#6a5a1f'] } }),
  O('o-maple', '단풍 화살표', 'k75', '방문 후기 배경에 담긴 크림색과 갈색 화살표의', { c: '#eee4d2', c2: '#a9573a', a: '#faf5ea', al: '#6a4a38', m: '#e6d7bd', ml: '#6a4a38', x: Object.fromEntries(['Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map(k => [k, ['#a9573a', '#fff3e6']])), knob: 1, dial: '#b9693f', form: 'metal' }),
];
