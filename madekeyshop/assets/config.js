/*
 * 메이드키 설정 파일 — 설치 후 이 파일만 고치면 됩니다.
 * 자세한 방법은 docs/설치가이드.md 참고.
 */
window.MK_CONFIG = {
  // 상호명 (화면 상단, 결제창 주문명에 표시)
  SHOP_NAME: '메이드키',

  // Google Apps Script 웹 앱 URL. 비워 두면 "데모 모드"로 동작합니다.
  // 데모 모드: 모든 데이터가 이 브라우저(localStorage)에만 저장되고, 결제는 모의 결제입니다.
  // 예) 'https://script.google.com/macros/s/AKfycb.../exec'
  API_URL: '',

  // 토스페이먼츠 클라이언트 키 (공개 키, test_ck_... 또는 live_ck_...).
  // 시크릿 키는 절대 여기에 넣지 마세요. 시크릿 키는 Apps Script의 스크립트 속성에 넣습니다.
  TOSS_CLIENT_KEY: '',

  // 매장 연락처 (쇼룸·주문의뢰 페이지 하단에 표시)
  CONTACT_PHONE: '',
  CONTACT_KAKAO: '',
  SHOP_ADDRESS: '',

  // 리뷰 요청 문구에 넣을 주소 (네이버 플레이스 리뷰 링크 등). 비워 두면 주소 없이 문구만 나옵니다.
  REVIEW_URL: '',

  // 택배 배송비 (원). 0이면 무료배송.
  SHIPPING_FEE: 3500,
};
