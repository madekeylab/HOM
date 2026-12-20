// 모란두조각 실행 설정 (모란한조각 js/config.js와 같은 방식)
window.MDJ_CONFIG = {
  // Google Maps JavaScript API 키.
  //  ''  → 키 없이 쓰는 구글맵(iframe)에 현재 위치만 표시
  //  키  → 구글맵 위에 키룡이 위치와 이벤트·도장 가게 마커 표시 (HTTP 리퍼러로 배포 주소만 허용해 두세요)
  googleMapsKey: '',
  // 공유 링크 앞부분. 비워 두면 지금 페이지 주소를 씁니다.
  shareBase: '',
  // madekey.kr 서버 주소. 지우면(undefined) madekey.kr 에서 열렸을 때만 같은 주소의 /api 를 씁니다.
  //  null → 서버를 쓰지 않고 이 기기에만 저장
  // apiBase: '',
  // 미리보기(샌드박스)처럼 지도를 화면 안에 띄울 수 없는 곳이면 true
  preview: false
};
