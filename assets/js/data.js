/* HOM — 캐릭터 IP 데모 데이터 (모든 캐릭터·회사명은 가상의 예시입니다) */
window.HOM_DATA = (function () {
  const categories = [
    { id: 'all', name: '전체', emoji: '⋮' },
    { id: 'original', name: '오리지널 캐릭터', emoji: '🧸' },
    { id: 'animation', name: '애니메이션/영상', emoji: '🎬' },
    { id: 'emoticon', name: '이모티콘', emoji: '😊' },
    { id: 'webtoon', name: '웹툰/만화', emoji: '📖' },
    { id: 'subculture', name: '서브컬쳐', emoji: '✨' },
    { id: 'mascot', name: '마스코트/브랜드', emoji: '🏷️' },
    { id: 'game', name: '게임', emoji: '🎮' }
  ];

  const palettes = [
    ['#FFE7A3', '#F7B733'], ['#FFD6E0', '#F37A9B'], ['#D7F0FF', '#4BA3E3'],
    ['#E3F7D4', '#6CC24A'], ['#EDE1FF', '#9B6BF2'], ['#FFE3D3', '#FF8A4C'],
    ['#D9F5F0', '#2EB8A3'], ['#F3F3F3', '#8C8C8C'], ['#FFF1C9', '#E0A800'],
    ['#FDE2E4', '#E05263']
  ];
  const species = ['bear', 'cat', 'rabbit', 'blob', 'dino', 'chick', 'ghost', 'frog'];

  const owners = [
    { id: 'o1', name: '(주)말랑스튜디오', desc: '글로벌 트렌디 IP', country: 'KR' },
    { id: 'o2', name: '포근엔터테인먼트', desc: '키즈·패밀리 애니메이션 IP', country: 'KR' },
    { id: 'o3', name: 'Cloudnine Brands', desc: '글로벌 헤리티지 IP', country: 'US' },
    { id: 'o4', name: '하루공방', desc: '감성 일러스트 IP', country: 'KR' },
    { id: 'o5', name: '스튜디오 반짝', desc: '게임·서브컬쳐 IP', country: 'JP' },
    { id: 'o6', name: '(주)동글미디어', desc: '애니메이션 기반 인기 IP', country: 'KR' },
    { id: 'o7', name: '마을관광재단', desc: '지역 대표 마스코트 IP', country: 'KR' },
    { id: 'o8', name: 'Pixel Pond Inc.', desc: '인디 게임 캐릭터 IP', country: 'US' }
  ];

  const raw = [
    ['몽글곰', 'o1', 'original', 'enterprise', '말랑말랑한 털을 가진 곰. 포옹을 좋아해요.'],
    ['구름토토', 'o1', 'emoticon', 'enterprise', '하늘에서 떨어진 구름 조각 친구.'],
    ['꼬마펭', 'o2', 'animation', 'enterprise', '남극에서 온 호기심 많은 꼬마 펭귄.'],
    ['솜사탕 기사단', 'o2', 'animation', 'enterprise', '달콤한 왕국을 지키는 기사단.'],
    ['레트로 래빗', 'o3', 'animation', 'enterprise', '70년대 카툰 감성의 토끼.'],
    ['피크닉 프렌즈', 'o3', 'original', 'enterprise', '언제나 소풍 준비 중인 친구들.'],
    ['바삭이', 'o4', 'emoticon', 'verified', '갓 구운 크루아상 캐릭터.'],
    ['하품냥', 'o4', 'emoticon', 'verified', '하루 종일 졸린 고양이.'],
    ['픽셀용', 'o5', 'game', 'verified', '8비트 세계에서 온 꼬마 드래곤.'],
    ['별빛소녀 루나', 'o5', 'subculture', 'enterprise', '밤하늘을 여행하는 마법소녀.'],
    ['통통 히어로즈', 'o6', 'animation', 'enterprise', '정의를 위해 굴러가는 히어로들.'],
    ['아장아장', 'o6', 'webtoon', 'verified', '아기 공룡의 좌충우돌 일상.'],
    ['꿈나무', 'o7', 'mascot', 'enterprise', '지역 축제의 공식 마스코트.'],
    ['바다돌이', 'o7', 'mascot', 'verified', '해변 마을 관광 홍보대사.'],
    ['개굴단', 'o8', 'game', 'verified', '연못을 지키는 개구리 용병단.'],
    ['유령 부부', 'o8', 'game', 'rising', '겁 많은 유령 커플.'],
    ['마카롱 삐약', 'o4', 'original', 'rising', '디저트 가게의 병아리 점원.'],
    ['느긋한 두부', 'o1', 'emoticon', 'rising', '무엇이든 천천히 하는 두부.'],
    ['출근하기 싫은 곰', 'o4', 'webtoon', 'rising', '월요병 대표 직장인 곰.'],
    ['콩콩이', 'o6', 'original', 'rising', '통통 튀는 강낭콩.'],
    ['밤톨토끼', 'o2', 'emoticon', 'rising', '밤송이 모자를 쓴 토끼.'],
    ['젤리몬', 'o5', 'game', 'rising', '말랑한 젤리 몬스터.'],
    ['고양이 우체국', 'o3', 'webtoon', 'new', '편지를 배달하는 고양이들.'],
    ['도토리 탐정', 'o2', 'animation', 'new', '숲속 미스터리를 푸는 다람쥐.'],
    ['오늘도 맑음', 'o4', 'original', 'new', '언제나 웃는 해님 캐릭터.'],
    ['초코칩 패밀리', 'o1', 'mascot', 'new', '과자 브랜드 콜라보 전문.'],
    ['네모네모', 'o8', 'game', 'new', '블록 세계의 모험가.'],
    ['말랑 슬라임', 'o5', 'subculture', 'new', '어디든 늘어나는 슬라임.'],
    ['꽃게 형제', 'o7', 'mascot', 'new', '갯벌 축제 마스코트.'],
    ['포동냥', 'o6', 'emoticon', 'new', '포동포동 볼살 고양이.']
  ];

  const ips = raw.map((r, i) => {
    const owner = owners.find(o => o.id === r[1]);
    return {
      id: 'HOM-' + String(1000 + i * 37).padStart(4, '0'),
      name: r[0], owner, category: r[2], tier: r[3], desc: r[4],
      verified: r[3] !== 'new' || i % 2 === 0,
      enterprise: r[3] === 'enterprise',
      palette: palettes[i % palettes.length],
      species: species[(i * 3) % species.length],
      likes: 120 + ((i * 7919) % 3800),
      collabs: (i * 13) % 42,
      tags: ['굿즈', 'F&B', '패션', '문구', '팝업스토어', '디지털'].filter((_, k) => (i + k) % 3 === 0),
      createdAt: new Date(2026, 10, 28 - i * 3).toISOString().slice(0, 10)
    };
  });

  const picks = ['몽글곰', '바삭이', '하품냥', '픽셀용', '아장아장', '꿈나무', '레트로 래빗', '바다돌이'];

  const matchups = [
    { id: 'm1', brand: '카페 오늘', type: 'F&B', title: '겨울 시즌 음료 컵홀더 콜라보 IP 모집', budget: '500만~1,000만원', deadline: '2026-12-20', cats: ['original', 'emoticon'], applicants: 23 },
    { id: 'm2', brand: '스테이셔너리랩', type: '문구', title: '2027 다이어리 & 스티커 라인업 캐릭터 찾습니다', budget: '로열티 8%', deadline: '2026-12-31', cats: ['emoticon', 'webtoon'], applicants: 41 },
    { id: 'm3', brand: '어반핏 어패럴', type: '패션', title: '스트릿 브랜드 캡슐 컬렉션 IP 협업', budget: '협의', deadline: '2027-01-10', cats: ['subculture', 'game'], applicants: 12 },
    { id: 'm4', brand: '해피마트', type: '유통', title: '설 명절 선물세트 패키지 캐릭터', budget: '1,000만원 이상', deadline: '2026-12-15', cats: ['mascot', 'animation'], applicants: 8 },
    { id: 'm5', brand: '팝업플레이스', type: '팝업스토어', title: '성수 팝업스토어 공동 기획 캐릭터', budget: '수익 배분', deadline: '2027-01-31', cats: ['original', 'animation', 'game'], applicants: 17 }
  ];

  const insights = [
    { id: 'n1', tag: '트렌드', title: '2026 캐릭터 라이선싱 시장, 숫자로 보는 5가지 변화', date: '2026-11-25', read: 6 },
    { id: 'n2', tag: '가이드', title: '처음 라이선스 계약을 맺는 크리에이터를 위한 체크리스트', date: '2026-11-18', read: 8 },
    { id: 'n3', tag: '케이스', title: '편의점 콜라보로 완판까지: 이모티콘 IP 성공 사례', date: '2026-11-10', read: 5 },
    { id: 'n4', tag: '데이터', title: '브랜드가 가장 많이 찾은 카테고리 TOP 10', date: '2026-11-02', read: 4 },
    { id: 'n5', tag: '가이드', title: '로열티 vs 고정 라이선스비, 무엇이 유리할까?', date: '2026-10-27', read: 7 },
    { id: 'n6', tag: '인터뷰', title: '1인 작가에서 IP 에이전시로 — 성장의 순간들', date: '2026-10-19', read: 9 }
  ];

  const faqs = [
    ['HOM은 어떤 플랫폼인가요?', 'HOM은 캐릭터 IP 홀더와 브랜드를 연결하는 라이선싱 플랫폼입니다. IP 탐색부터 협업 채팅, 표준 계약, 정산까지 한 곳에서 진행할 수 있어요.'],
    ['HOM은 누구를 위한 서비스인가요?', '캐릭터를 보유한 개인 크리에이터·IP 에이전시, 그리고 캐릭터 협업을 원하는 브랜드·마케터·제품 기획자 모두를 위한 서비스입니다.'],
    ['HOM에서 캐릭터 라이선싱은 어떻게 진행되나요?', 'IP 탐색 → 협업 제안 → 전용 채팅에서 조건 협의 → 표준 템플릿으로 계약 → 안전 결제 및 정산 순서로 진행돼요.'],
    ['해외에 기반을 둔 브랜드도 이용할 수 있나요?', '네. 다국어 프로필과 해외 결제를 지원하며, 국가별 계약 조건은 컨시어지 팀이 함께 검토해 드립니다.'],
    ['IP에게 직접 프로젝트를 제안할 수 있나요?', '네. IP 상세 페이지의 “협업 제안하기” 버튼으로 바로 제안할 수 있고, 매치업에 프로젝트를 올려 여러 IP의 지원을 받을 수도 있어요.']
  ];

  return { categories, owners, ips, picks, matchups, insights, faqs };
})();
