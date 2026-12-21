// LIFE TYPE 사이트 설정 — 이 파일만 고치면 돼요
window.LIFETYPE_CONFIG = {
  price: 2900,              // 결과 열람 가격(원)
  paymentTestMode: true,    // 실제 결제 연동 전까지 true: 돈이 나가지 않는 테스트 결제
  shareUrl: '',             // 비워 두면 지금 사이트 주소를 공유해요
  kakaoKey: '',             // 카카오톡 공유용 JavaScript 키
  // Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)의 firebaseConfig를 그대로 붙여 넣으면 회원가입·로그인이 켜져요
  // 예: { apiKey: '...', authDomain: '...firebaseapp.com', projectId: '...', appId: '...' }
  firebase: null,
  // v2 AI 앨범: fal.ai(Meta Muse Image 2) 중계 서버 주소. worker 폴더의 Cloudflare Worker를 배포한 뒤 그 주소를 넣어요
  // 예: 'https://lifetype-ai.내계정.workers.dev'  · 비워 두면 무료 도구(Hugging Face, Pollinations)로 그려요
  aiProxy: '',
};
