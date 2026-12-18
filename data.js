// HOM 샘플 데이터 — 브라우저와 서버(server.js)가 같은 파일을 읽어 금액을 똑같이 계산합니다.
window.HOM_DATA = {
  fields: {
    corp: "기업 AI 도입",
    creator: "인플루언서 자동화",
    biz: "사업 운영 자동화",
  },

  // 렌탈 단가(시간당, 원) — 티어별
  tiers: {
    S: { min: 90, hourly: 300000, desc: "전략 수립부터 사내 시스템 구축까지 단독 리드" },
    A: { min: 80, hourly: 180000, desc: "부서 단위 자동화 설계와 구축" },
    B: { min: 70, hourly: 100000, desc: "정해진 업무 자동화 구축과 운영" },
    C: { min: 0, hourly: 60000, desc: "툴 세팅, 프롬프트 작업, 반복 업무 대행" },
  },

  // 렌탈 기간 옵션
  plans: {
    hour: { label: "시간 단위", unit: "시간", factor: 1 },
    day: { label: "일 단위 (8시간)", unit: "일", factor: 8 * 0.9 },
    month: { label: "월 상주 (20일)", unit: "개월", factor: 160 * 0.75 },
  },

  humans: [
    { id: "h01", name: "윤서하", role: "사내 AI 전환 리드", field: "corp", level: 4, rating: 4.96, projects: 58, reviews: 41,
      stack: ["Claude", "ChatGPT", "n8n", "Notion AI", "Zapier"], tags: ["보고서 자동화", "사내 교육", "RAG 구축"],
      bio: "제조 대기업 3곳의 사내 AI 도입을 리드했습니다. 현업 인터뷰로 시작해서 실제로 쓰는 자동화로 끝냅니다." },
    { id: "h02", name: "강도윤", role: "콘텐츠 자동화 설계자", field: "creator", level: 4, rating: 4.92, projects: 63, reviews: 52,
      stack: ["Claude", "Make", "CapCut", "ElevenLabs", "Midjourney"], tags: ["숏폼 제작", "댓글 응대", "콘텐츠 기획"],
      bio: "팔로워 10만 이상 크리에이터 20명의 업로드 파이프라인을 만들었습니다. 기획부터 편집, 업로드까지 하루 1시간으로." },
    { id: "h03", name: "박지안", role: "1인 사업 운영 자동화", field: "biz", level: 3, rating: 4.88, projects: 47, reviews: 39,
      stack: ["ChatGPT", "Zapier", "Airtable", "Gemini"], tags: ["CS 자동화", "주문 처리", "정산"],
      bio: "스마트스토어, 카페, 학원 운영자의 반복 업무를 자동화합니다. 사장님이 직접 고칠 수 있게 만들어 드립니다." },
    { id: "h04", name: "이하람", role: "데이터 분석 자동화", field: "corp", level: 4, rating: 4.85, projects: 39, reviews: 30,
      stack: ["Claude", "Python", "BigQuery", "Looker Studio"], tags: ["대시보드", "리포트 자동화", "데이터 정리"],
      bio: "매주 반복되는 엑셀 리포트를 자동 대시보드로 바꿉니다. 금융, 유통 분야 경험이 많습니다." },
    { id: "h05", name: "정우진", role: "AI 영상 크리에이터", field: "creator", level: 3, rating: 4.83, projects: 44, reviews: 35,
      stack: ["Runway", "Midjourney", "Suno", "ChatGPT"], tags: ["광고 영상", "브랜드 콘텐츠", "숏폼 제작"],
      bio: "AI 영상으로 브랜드 광고를 만듭니다. 촬영 없이 3일 안에 시안 3개를 드립니다." },
    { id: "h06", name: "최유나", role: "마케팅 자동화", field: "biz", level: 3, rating: 4.79, projects: 36, reviews: 28,
      stack: ["ChatGPT", "Make", "Meta Ads", "Canva AI"], tags: ["광고 운영", "카피라이팅", "CRM"],
      bio: "광고 소재 제작과 성과 리포트를 자동화해서 마케터 한 명이 세 명 몫을 하게 만듭니다." },
    { id: "h07", name: "한지후", role: "업무 에이전트 개발", field: "corp", level: 3, rating: 4.74, projects: 29, reviews: 22,
      stack: ["Claude", "LangChain", "Slack", "n8n"], tags: ["사내 챗봇", "RAG 구축", "업무 에이전트"],
      bio: "사내 문서를 학습한 슬랙 챗봇과 업무 에이전트를 만듭니다. 보안 검토 문서까지 같이 준비합니다." },
    { id: "h08", name: "오세린", role: "인플루언서 매니저", field: "creator", level: 2, rating: 4.81, projects: 24, reviews: 20,
      stack: ["ChatGPT", "Notion AI", "Later", "CapCut"], tags: ["콘텐츠 기획", "협찬 관리", "댓글 응대"],
      bio: "협찬 문의 정리, 콘텐츠 캘린더, 댓글 응대를 맡습니다. 크리에이터는 촬영에만 집중하세요." },
    { id: "h09", name: "서민준", role: "커머스 자동화", field: "biz", level: 2, rating: 4.7, projects: 31, reviews: 25,
      stack: ["ChatGPT", "Zapier", "Google Sheets"], tags: ["상세페이지", "주문 처리", "CS 자동화"],
      bio: "상세페이지 작성, 리뷰 답변, 재고 알림을 자동화합니다. 쇼핑몰 운영 5년 차입니다." },
    { id: "h10", name: "문채원", role: "AI 문서 작업", field: "corp", level: 2, rating: 4.66, projects: 22, reviews: 18,
      stack: ["Claude", "ChatGPT", "Notion AI"], tags: ["보고서 자동화", "회의록", "제안서"],
      bio: "제안서, 보고서, 회의록을 AI로 빠르게 정리합니다. 공공기관 문서 양식에 익숙합니다." },
    { id: "h11", name: "임태오", role: "프롬프트 작업자", field: "creator", level: 1, rating: 4.62, projects: 15, reviews: 12,
      stack: ["ChatGPT", "Midjourney", "Canva AI"], tags: ["썸네일", "카피라이팅"],
      bio: "썸네일, 카드뉴스, 짧은 카피를 빠르게 만듭니다. HOM 교육 Lv.1 수료 후 활동 중입니다." },
    { id: "h12", name: "배소율", role: "예약·CS 자동화", field: "biz", level: 1, rating: 4.58, projects: 12, reviews: 10,
      stack: ["ChatGPT", "카카오 채널", "Zapier"], tags: ["CS 자동화", "예약 관리"],
      bio: "병원, 미용실, 스튜디오의 예약 안내와 자주 묻는 질문 응대를 자동화합니다." },
  ],

  courses: [
    { level: 1, title: "AI 기본기", weeks: 4, price: 290000, who: "AI를 업무에 처음 쓰는 분",
      topics: ["ChatGPT·Claude 업무 활용", "프롬프트 작성법", "문서·이미지 생성"], next: "2027-01-12" },
    { level: 2, title: "노코드 자동화", weeks: 6, price: 490000, who: "반복 업무를 없애고 싶은 분",
      topics: ["Zapier·Make·n8n", "구글 시트 연동", "업무 흐름 설계"], next: "2027-01-19" },
    { level: 3, title: "AI 에이전트 구축", weeks: 8, price: 790000, who: "팀 단위 자동화를 만들 분",
      topics: ["RAG와 사내 챗봇", "API 연동", "에이전트 설계"], next: "2027-02-02" },
    { level: 4, title: "AI 전환 컨설팅", weeks: 8, price: 1200000, who: "기업 AI 도입을 리드할 분",
      topics: ["현업 진단과 ROI 계산", "보안·거버넌스", "사내 교육 운영"], next: "2027-02-16" },
  ],

  meetups: [
    { id: "m1", title: "자동화 쇼앤텔: 내가 없앤 반복 업무", date: "2026-12-27", time: "19:30", place: "성수 HOM 라운지", seats: 30, taken: 24, type: "오프라인" },
    { id: "m2", title: "크리에이터 AI 툴 실습의 밤", date: "2027-01-08", time: "20:00", place: "온라인 (Zoom)", seats: 100, taken: 61, type: "온라인" },
    { id: "m3", title: "사장님 모임: AI로 CS 줄이기", date: "2027-01-15", time: "14:00", place: "강남 HOM 라운지", seats: 20, taken: 9, type: "오프라인" },
    { id: "m4", title: "S티어 휴먼과의 대화", date: "2027-01-22", time: "19:00", place: "성수 HOM 라운지", seats: 40, taken: 38, type: "오프라인" },
    { id: "m5", title: "에이전트 빌더 해커톤", date: "2027-02-06", time: "10:00", place: "판교 스타트업캠퍼스", seats: 60, taken: 17, type: "오프라인" },
  ],

  reviews: [
    { humanId: "h01", author: "제조사 인사팀", clientType: "기업", rating: 5, tags: ["보고서 자동화", "사내 교육"], text: "주간 보고서 작성 시간이 팀 전체 기준 주 12시간에서 2시간으로 줄었습니다. 교육까지 해 주셔서 지금은 저희끼리 고쳐 씁니다." },
    { humanId: "h02", author: "뷰티 크리에이터", clientType: "인플루언서", rating: 5, tags: ["숏폼 제작", "콘텐츠 기획"], text: "업로드 주기가 주 2회에서 주 5회가 됐어요. 제가 하는 건 촬영뿐입니다." },
    { humanId: "h03", author: "온라인 쇼핑몰 대표", clientType: "사업가", rating: 5, tags: ["CS 자동화", "주문 처리"], text: "문의 답변의 70%가 자동으로 나갑니다. 밤에 카톡 확인 안 해도 됩니다." },
    { humanId: "h04", author: "유통사 MD팀", clientType: "기업", rating: 5, tags: ["대시보드", "리포트 자동화"], text: "월요일 아침마다 하던 엑셀 작업이 사라졌습니다." },
    { humanId: "h05", author: "식품 브랜드", clientType: "사업가", rating: 4, tags: ["광고 영상"], text: "촬영 없이 광고 시안 세 개를 받았고 그중 하나로 집행했습니다. 수정 요청에도 빨랐어요." },
    { humanId: "h07", author: "IT 서비스 기업", clientType: "기업", rating: 5, tags: ["사내 챗봇", "RAG 구축"], text: "신규 입사자 질문의 대부분을 슬랙 챗봇이 받습니다. 보안 문서까지 챙겨 주셔서 승인이 빨랐습니다." },
    { humanId: "h06", author: "교육 스타트업", clientType: "사업가", rating: 5, tags: ["광고 운영", "카피라이팅"], text: "광고 소재를 매주 20개씩 테스트할 수 있게 됐습니다." },
    { humanId: "h08", author: "여행 유튜버", clientType: "인플루언서", rating: 5, tags: ["협찬 관리", "댓글 응대"], text: "협찬 메일 정리만으로도 하루 한 시간이 생겼어요." },
    { humanId: "h09", author: "패션 쇼핑몰", clientType: "사업가", rating: 4, tags: ["상세페이지"], text: "상세페이지 제작이 하루에서 한 시간으로 줄었습니다." },
    { humanId: "h12", author: "피부과 의원", clientType: "사업가", rating: 5, tags: ["예약 관리", "CS 자동화"], text: "예약 변경 전화가 절반으로 줄었어요." },
  ],
};

// ---------- 점수·티어·금액 계산 (서버와 공유) ----------
(function (D) {
  // HOM 점수 = 리뷰 평점(60) + 완료 프로젝트(25) + 교육 레벨(16), 최대 100
  D.scoreOf = (h) => Math.min(100, Math.round((h.rating * 12 + (Math.min(h.projects, 60) / 60) * 25 + h.level * 4) * 10) / 10);
  D.tierOf = (score) => Object.keys(D.tiers).find((t) => score >= D.tiers[t].min);
  D.MAX_QTY = 99;

  // 렌탈 주문 금액. 잘못된 값이면 null
  D.rentalQuote = (humanId, plan, qty) => {
    const h = D.humans.find((x) => x.id === humanId);
    const p = D.plans[plan];
    qty = Number(qty);
    if (!h || !p || !Number.isInteger(qty) || qty < 1 || qty > D.MAX_QTY) return null;
    const tier = D.tierOf(D.scoreOf(h));
    return {
      amount: Math.round(D.tiers[tier].hourly * p.factor * qty),
      orderName: `${h.name} 렌탈 ${qty}${p.unit}`,
    };
  };

  // 교육 수강 금액
  D.courseQuote = (level) => {
    const c = D.courses.find((x) => x.level === Number(level));
    return c ? { amount: c.price, orderName: `HOM 교육 Lv.${c.level} ${c.title}` } : null;
  };
})(window.HOM_DATA);
