// Collected keyboards. The 3D forms are simplified redraws of each model's layout and colours, not manufacturer CAD.
// c: case, a/al: letter keys and legends, m/ml: modifiers, x: per-key overrides, form: case shape
import { MORE, ORIGINALS } from './collection.js';
const K = (id, name, maker, layout, type, note, look) => ({ id, name, maker, layout, type, note, ...look });
export const KEYBOARDS = [
  K('model-m', 'Model M', 'IBM', 'full', 'clicky', '1985년에 나온 버클링 스프링 키보드. 지금 우리가 쓰는 풀배열의 기준이 된 모델입니다.', { c: '#d9d3c1', a: '#ece8da', al: '#3a3a3a', m: '#c4c1b6', ml: '#3a3a3a', form: 'retro', year: '1985' }),
  K('model-f', 'Model F AT', 'IBM', 'tkl', 'clicky', 'Model M의 앞 세대. 정전용량 방식 버클링 스프링의 묵직한 타건감으로 알려져 있습니다. 배열은 단순화했습니다.', { c: '#cfc7b1', a: '#e8e3d2', al: '#383632', m: '#b0aa98', ml: '#383632', form: 'retro' }),
  K('space-cadet', 'Space-cadet', 'MIT / Symbolics', 'full', 'linear', '리스프 머신용으로 만들어진 키보드. Hyper, Super, Meta 같은 수식 키를 갖췄습니다. 배열은 단순화했습니다.', { c: '#e0d2b4', a: '#9a7f62', al: '#f6ecd8', m: '#4f7ea6', ml: '#f4efe4', x: { Space: ['#4f7ea6', '#fff'] }, form: 'retro' }),
  K('ext2', 'Extended Keyboard II', 'Apple', 'full', 'tactile', '매킨토시 시대의 대형 키보드. 알프스 스위치 애호가들이 지금도 찾습니다.', { c: '#d8d4c8', a: '#efece2', al: '#4c4c4a', m: '#e4e0d4', ml: '#4c4c4a', form: 'retro' }),
  K('g80-3000', 'G80-3000', 'Cherry', 'full', 'linear', '체리 MX 스위치를 널리 알린 사무용 풀배열입니다.', { c: '#d6d4cb', a: '#e9e7df', al: '#2e2e2e', m: '#bdbcb5', ml: '#2e2e2e' }),
  K('hhkb', 'HHKB Professional', 'PFU', 'hhkb', 'topre', '와다 에이이치 교수가 고안한 60키 배열. Control이 A 왼쪽에 있습니다.', { c: '#e4e0d3', a: '#f0ede2', al: '#4a4a48', m: '#c9c5b9', ml: '#4a4a48' }),
  K('hhkb-black', 'HHKB Professional 묵', 'PFU', 'hhkb', 'topre', '먹색 케이스에 먹색 각인을 새긴 HHKB의 대표 색상입니다.', { c: '#37383a', a: '#3f4042', al: '#1b1c1d', m: '#333436', ml: '#17181a' }),
  K('realforce', 'Realforce 103', 'Topre', 'full', 'topre', '정전용량 무접점 스위치를 쓰는 일본산 키보드입니다. 참고 사진의 검정 모델을 따라 그렸습니다.', { c: '#1f2022', a: '#303134', al: '#8d8f93', m: '#2a2b2e', ml: '#8d8f93' }),
  K('leopold', 'FC900R', 'Leopold', 'full', 'linear', '한국 브랜드 레오폴드의 풀배열 대표 모델. 여기서는 화이트와 블루 조합으로 그렸습니다.', { c: '#e9ebee', a: '#f4f5f6', al: '#2d4a77', m: '#7d9cc0', ml: '#ffffff' }),
  K('leopold-660', 'FC660C', 'Leopold', 'l65', 'topre', '방향키를 살린 66키 배열에 정전용량 무접점 스위치를 넣은 소형 키보드입니다.', { c: '#2c3a4c', a: '#b9b7b4', al: '#2b2d30', m: '#aeaca9', ml: '#2b2d30' }),
  K('majestouch', 'Majestouch 2', 'Filco', 'full', 'linear', '군더더기 없는 검정 사각 케이스의 기본기 좋은 기계식입니다.', { c: '#1d1e20', a: '#26272a', al: '#e8e8e8', m: '#26272a', ml: '#e8e8e8' }),
  K('daybreak', 'One 3 Daybreak', 'Ducky', 'full', 'linear', '회청색 바탕에 노랑과 하늘색 포인트를 준 인기 색상입니다.', { c: '#6f7f8e', a: '#e6e8e8', al: '#51616f', m: '#8395a4', ml: '#f3f4f2', x: { Escape: ['#f2c84b', '#51616f'], Enter: ['#f2c84b', '#51616f'], Space: ['#a9c9d8', '#51616f'] } }),
  K('ducky-yellow', 'One 3 Yellow', 'Ducky', 'tkl', 'linear', '노란 케이스가 눈에 띄는 One 3 시리즈입니다.', { c: '#f4c62f', a: '#f5f4ef', al: '#3a3a38', m: '#f4c62f', ml: '#3a3a38' }),
  K('sakura', 'Sakura', 'Varmilo', 'tkl', 'linear', '벚꽃을 주제로 한 분홍빛 배색으로 유명합니다.', { c: '#f3dfe2', a: '#fbf3f3', al: '#c46a80', m: '#efb3c0', ml: '#ffffff', x: { Escape: ['#d9708a', '#fff'], Space: ['#f6cfd7', '#c46a80'] } }),
  K('q1', 'Q1', 'Keychron', 'k75', 'tactile', '알루미늄 케이스와 가스켓 구조의 75% 배열. 핫스왑과 VIA를 지원합니다.', { c: '#26364a', a: '#e9ebec', al: '#26364a', m: '#48607b', ml: '#f0f2f3', x: { Escape: ['#e5b04a', '#26364a'], Enter: ['#e5b04a', '#26364a'] }, form: 'metal', knob: 1 }),
  K('q6', 'Q6', 'Keychron', 'full', 'tactile', 'Q 시리즈에서 가장 큰 풀배열 모델입니다. 참고 사진의 키캡 조합을 따라 그렸습니다.', { c: '#15181d', a: '#20263a', al: '#e9ecef', m: '#2a9a96', ml: '#f1f5f5', x: { Escape: ['#e8dc3a', '#20263a'], Enter: ['#e8dc3a', '#20263a'], Space: ['#20263a', '#fff'] }, form: 'metal', knob: 0 }),
  K('k2', 'K2', 'Keychron', 'k75', 'linear', '무선 75% 배열을 대중화한 모델. 주황색 Esc가 상징입니다.', { c: '#3e4144', a: '#6d7276', al: '#f4f4f4', m: '#4b4f53', ml: '#f4f4f4', x: { Escape: ['#e8762d', '#fff'] } }),
  K('air75', 'Air75', 'NuPhy', 'k75', 'linear', '84키 로우프로파일 무선 키보드입니다.', { c: '#c9ccce', a: '#eef0f0', al: '#55595c', m: '#b8bdc0', ml: '#4a4e51', x: { Escape: ['#e9593a', '#fff'], Enter: ['#4aa39a', '#fff'], Space: ['#f1c64c', '#55595c'] }, form: 'low' }),
  K('60he', '60HE', 'Wooting', 'k60', 'linear', '자석을 읽는 홀 이펙트 스위치로 입력 깊이를 조절하는 60% 게이밍 키보드입니다.', { c: '#17181a', a: '#232427', al: '#f5f5f5', m: '#1d1e20', ml: '#f5f5f5', x: { Escape: ['#f0c419', '#1a1a1a'] }, glow: '#ffb52e' }),
  K('pok3r', 'POK3R', 'Vortex', 'k60', 'linear', '60% 배열을 널리 알린 소형 키보드입니다.', { c: '#1c1e20', a: '#7f8a8e', al: '#eef1f1', m: '#737e82', ml: '#eef1f1', form: 'metal' }),
  K('k70', 'K70', 'Corsair', 'full', 'linear', '알루미늄 상판 위에 키가 떠 있는 게이밍 풀배열입니다.', { c: '#3a3c40', a: '#141517', al: '#ff7a6b', m: '#141517', ml: '#ff7a6b', glow: '#ff3b2f', form: 'low' }),
  K('blackwidow', 'BlackWidow', 'Razer', 'full', 'clicky', '초록색 스위치로 유명한 게이밍 키보드 시리즈입니다.', { c: '#0f1011', a: '#18191b', al: '#6bf06b', m: '#18191b', ml: '#6bf06b', glow: '#35d04a' }),
  K('das', 'Das Keyboard 3', 'Das Keyboard', 'full', 'clicky', '타이피스트를 위한 단단한 검정 풀배열입니다.', { c: '#17191b', a: '#212326', al: '#eceeef', m: '#212326', ml: '#eceeef' }),
  K('gmmk-pro', 'GMMK Pro', 'Glorious', 'k75', 'linear', '손잡이가 달린 75% 알루미늄 키보드입니다.', { c: '#ecedee', a: '#f7f7f6', al: '#3c3f42', m: '#dcdedf', ml: '#3c3f42', x: { Escape: ['#e27a50', '#fff'] }, knob: 1, form: 'metal' }),
  K('anne-pro', 'Anne Pro 2', 'Obinslab', 'k60', 'linear', '유무선을 함께 쓰는 60% 배열 키보드입니다.', { c: '#f1f1f0', a: '#fafafa', al: '#8a93a0', m: '#fafafa', ml: '#8a93a0', glow: '#8fb8ff' }),
  K('alice', 'Alice', 'TGR', 'alice', 'linear', '2018년 공동구매로 나온 커스텀 키보드. 양손 쪽을 꺾은 앨리스 배열의 시작입니다.', { c: '#b9a7c9', a: '#efeaf2', al: '#5b4a72', m: '#7c6697', ml: '#f4f0f7', x: { Escape: ['#e6b98a', '#5b4a72'] }, form: 'metal', year: '2018' }),
  K('planck', 'Planck', 'OLKB', 'ortho', 'tactile', '가로세로를 맞춘 40% 격자 배열의 대표 모델입니다.', { c: '#d6d8da', a: '#f2efe7', al: '#3b3f45', m: '#d4573f', ml: '#fff', form: 'metal' }),
  K('ergodox', 'ErgoDox', 'ErgoDox', 'split', 'tactile', '좌우를 나눈 오픈소스 인체공학 키보드입니다. 참고 사진의 회색과 주황 키캡을 따라 그렸습니다.', { c: '#8e9398', a: '#54575b', al: '#eceded', m: '#dcdcda', ml: '#4b5055', x: { Digit1: ['#cf4f2b', '#fff'], Digit2: ['#cf4f2b', '#fff'], Digit3: ['#cf4f2b', '#fff'], Digit4: ['#cf4f2b', '#fff'], Digit5: ['#cf4f2b', '#fff'], Space: ['#cf4f2b', '#fff'] } }),
  K('moonlander', 'Moonlander', 'ZSA', 'split', 'linear', '접히는 다리와 엄지 키 뭉치를 갖춘 분리형 키보드입니다. 배열은 단순화했습니다.', { c: '#1c1d20', a: '#26282b', al: '#e9ebed', m: '#1f2123', ml: '#8fd6ff', x: {}, glow: '#5bb7ff' }),
  ...MORE,
];
// MADEKEY concept colourways, each mixed from the painting it hangs under
const C = (id, name, art, layout, look) => ({ id, name, maker: '메이드키 컬러 콘셉트', layout, type: 'linear', art, concept: 1, note: '이 그림에서 뽑은 색으로 만든 전시용 배색 제안입니다. 판매 중인 제품이 아닙니다.', ...look });
export const CONCEPTS = [
  C('c-cat', '밤의 고양이', 'art_cat', 'full', { c: '#1b2430', a: '#e3d9c2', al: '#1b2430', m: '#33475a', ml: '#e3d9c2', x: { Escape: ['#a8452f', '#f0e8d6'], Enter: ['#a8452f', '#f0e8d6'], Space: ['#c9b48b', '#1b2430'] }, form: 'metal' }),
  C('c-warhol', '네 송이 꽃', 'art_warhol', 'tkl', { c: '#1f2f25', a: '#d42a3a', al: '#fff', m: '#2f4a38', ml: '#f3e04b', x: { Escape: ['#f3e04b', '#1f2f25'], Enter: ['#f3e04b', '#1f2f25'], Space: ['#6d6db5', '#fff'] }, form: 'metal' }),
  C('c-garden', '맨드라미 정원', 'art_garden', 'full', { c: '#2d2438', a: '#e9dcea', al: '#5c1f4d', m: '#8e2a63', ml: '#fbe9f3', x: { Escape: ['#e0b13e', '#2d2438'], Enter: ['#e0b13e', '#2d2438'], Space: ['#5f7f45', '#fff'] }, form: 'metal' }),
  C('c-leaf', '푸른 잎', 'art_leaf', 'k75', { c: '#274b63', a: '#dfe9ee', al: '#274b63', m: '#3f7f93', ml: '#f1f7f8', x: { Escape: ['#b9478f', '#fff'], Enter: ['#b9478f', '#fff'], Space: ['#7d6bb3', '#fff'] }, form: 'metal', knob: 1 }),
  C('c-green', '초록 리본', 'art_ribg', 'k75', { c: '#a9b48f', a: '#f1f0e2', al: '#3c5a34', m: '#5f8550', ml: '#f1f0e2', x: { Escape: ['#d0b23b', '#33401f'], Enter: ['#d0b23b', '#33401f'], Space: ['#c3cdab', '#3c5a34'] }, form: 'metal', knob: 1 }),
  C('c-red', '붉은 리본', 'art_ribr', 'l65', { c: '#e59a7c', a: '#f8ece1', al: '#a93a28', m: '#c94f36', ml: '#fdf1e7', x: { Escape: ['#5d6b35', '#fff'], Enter: ['#5d6b35', '#fff'], Space: ['#efbda3', '#a93a28'] }, form: 'metal' }),
  C('c-rothko', '적과 흑', 'art_rothko', 'alice', { c: '#8d3430', a: '#ecd9c6', al: '#572220', m: '#2a2224', ml: '#ecd9c6', x: { Escape: ['#c9604a', '#fff'] }, form: 'metal' }),
  C('c-beast', '가위꽃', 'art_beast', 'tkl', { c: '#2c2a22', a: '#ddd3b4', al: '#2c2a22', m: '#5a5c3b', ml: '#efe7cd', x: { Escape: ['#b7412c', '#fff'], Enter: ['#b7412c', '#fff'] }, form: 'metal' }),
  C('c-hat', '모자 쓴 여인', 'art_hat', 'k60', { c: '#8f7f5e', a: '#f0eadb', al: '#59462f', m: '#a9473a', ml: '#f6ead9', x: { Escape: ['#d9b65c', '#59462f'] }, form: 'metal' }),
];
export { ORIGINALS };
export const MODELS = Object.fromEntries([...KEYBOARDS, ...ORIGINALS, ...CONCEPTS].map(k => [k.id, k]));
export const ARTS = {
  art_warhol: ['꽃 프린트', .98], art_cat: ['고양이 가면의 여인', 1], art_three: ['세 얼굴', .875], art_agate: ['마노 무늬', 1.551], art_sun: ['해바라기 여인', 1.448], art_p1: ['붉은 옷의 소녀', 1.178], art_p2: ['리본 소녀', 1.136], art_p3: ['토끼와 소녀', 1.147],
  art_garden: ['장독대 정원', 1], art_leaf: ['푸른 잎과 리본', 1], art_hat: ['모자 쓴 여인', .84], art_candy: ['막대사탕', 1.564], art_beast: ['가위와 꽃', 1.363], art_forest: ['어두운 숲', .688], art_rothko: ['붉은 색면', .82], art_ribg: ['초록 리본', 1], art_ribr: ['붉은 리본', .8],
};
export const LAYOUT_NAMES = { full: '풀배열', k1800: '98키 배열', k96: '96%', tkl: '텐키리스', wkl: '윈키리스 텐키리스', f13: 'F13 텐키리스', f10: '83키 XT 배열', k75: '75%', k65: '65%', l65: '66키', k60: '60%', hhkb: 'HHKB 배열', alice: '앨리스', ortho5: '50% 격자', ortho: '40% 격자', l40: '40%', pad: '숫자패드', split60: '60% 좌우 분리', split: '좌우 분리', lily: '58키 좌우 분리', voyager: '52키 좌우 분리', corne: '42키 좌우 분리' };
export const TYPE_NAMES = { clicky: '클릭', tactile: '택타일', linear: '리니어', topre: '정전용량 무접점' };
