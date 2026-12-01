export const TEMPLATES = [
  {
    emoji: '📰', cat: '정보', name: '아침 뉴스 브리핑',
    desc: '매일 아침 주요 뉴스를 한눈에 정리해 드려요.',
    prompt: '오늘 한국과 세계의 주요 뉴스 5개를 찾아 각각 제목, 한 줄 요약, 왜 중요한지를 정리해줘.',
    webSearch: true, schedule: { freq: 'daily', time: '08:00' },
  },
  {
    emoji: '💻', cat: '정보', name: 'IT·AI 트렌드 요약',
    desc: '테크 업계의 새 소식을 매일 받아보세요.',
    prompt: '지난 24시간 동안의 AI 및 IT 업계 주요 소식 5개를 찾아 핵심만 bullet 로 요약해줘. 출처 링크도 함께.',
    webSearch: true, schedule: { freq: 'weekly', time: '09:00', days: [1, 2, 3, 4, 5] },
  },
  {
    emoji: '📈', cat: '정보', name: '시장 마감 요약',
    desc: '평일 장 마감 후 증시 흐름을 정리합니다.',
    prompt: '오늘 코스피, 코스닥, 나스닥, S&P500 의 흐름과 주요 이슈를 간단히 정리해줘. 투자 조언은 하지 마.',
    webSearch: true, schedule: { freq: 'weekly', time: '16:30', days: [1, 2, 3, 4, 5] },
  },
  {
    emoji: '🌤', cat: '생활', name: '오늘의 날씨와 옷차림',
    desc: '출근 전 날씨와 옷차림을 추천해 드려요.',
    prompt: '서울의 오늘 날씨(기온, 강수 확률, 미세먼지)를 확인하고 어울리는 옷차림과 우산 필요 여부를 알려줘.',
    webSearch: true, schedule: { freq: 'daily', time: '07:00' },
  },
  {
    emoji: '🍳', cat: '생활', name: '오늘 저녁 메뉴 추천',
    desc: '매일 저녁 메뉴 고민을 덜어드려요.',
    prompt: '30분 안에 만들 수 있는 저녁 메뉴 1개를 추천하고, 재료 목록과 간단한 레시피를 알려줘. 어제와 다른 메뉴로.',
    schedule: { freq: 'daily', time: '17:00' },
  },
  {
    emoji: '🏃', cat: '생활', name: '운동 루틴',
    desc: '매일 다른 홈트레이닝 루틴을 받아보세요.',
    prompt: '장비 없이 집에서 할 수 있는 20분 운동 루틴을 만들어줘. 워밍업, 본운동, 쿨다운으로 나눠서.',
    schedule: { freq: 'weekly', time: '06:30', days: [1, 3, 5] },
  },
  {
    emoji: '🇺🇸', cat: '학습', name: '오늘의 영어 표현',
    desc: '하루 3개, 실생활 영어 표현을 익혀요.',
    prompt: '원어민이 자주 쓰는 실생활 영어 표현 3개를 뜻, 예문, 비슷한 표현과 함께 알려줘.',
    schedule: { freq: 'daily', time: '12:00' },
  },
  {
    emoji: '🧠', cat: '학습', name: '하루 한 개념',
    desc: '경제·과학·역사 개념을 쉽게 배워요.',
    prompt: '경제, 과학, 역사 중 하나를 골라 흥미로운 개념 하나를 중학생도 이해할 수 있게 5문장으로 설명해줘.',
    schedule: { freq: 'daily', time: '21:00' },
  },
  {
    emoji: '✍️', cat: '업무', name: '콘텐츠 아이디어',
    desc: '블로그·SNS 글감을 주기적으로 받아보세요.',
    prompt: '1인 창업자를 위한 블로그 글 아이디어 5개를 제목과 3줄 개요로 제안해줘.',
    schedule: { freq: 'weekly', time: '10:00', days: [1] },
  },
  {
    emoji: '🗓', cat: '업무', name: '주간 회고 질문',
    desc: '금요일마다 한 주를 돌아보는 질문을 받아요.',
    prompt: '한 주를 돌아볼 수 있는 회고 질문 5개와, 다음 주 목표를 세우는 간단한 템플릿을 만들어줘.',
    schedule: { freq: 'weekly', time: '17:00', days: [5] },
  },
  {
    emoji: '💬', cat: '업무', name: '동기부여 한마디',
    desc: '몇 시간마다 짧은 응원 메시지를 보내드려요.',
    prompt: '일하는 사람에게 힘이 되는 짧은 한마디와 지금 바로 할 수 있는 작은 행동 하나를 제안해줘.',
    schedule: { freq: 'interval', every: 3, unit: 'hours' },
  },
  {
    emoji: '🔎', cat: '업무', name: '경쟁사 모니터링',
    desc: '관심 회사의 새 소식을 주 1회 정리합니다.',
    prompt: '[회사 이름]의 최근 1주일 뉴스, 제품 출시, 채용 공고 등 주요 동향을 찾아 정리해줘.',
    webSearch: true, schedule: { freq: 'weekly', time: '09:00', days: [1] },
  },
];
