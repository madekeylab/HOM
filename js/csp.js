// 보안 정책(CSP): 정해 둔 곳의 스크립트·연결만 허용해요. 다른 사이트 코드를 몰래 끼워 넣어도 실행되지 않아요
// claude 아티팩트에서는 아티팩트가 자체 보안 정책을 적용하므로 건너뛰어요
(function () {
  if (/claude|anthropic/.test(location.hostname)) return;
  const m = document.createElement('meta');
  m.httpEquiv = 'Content-Security-Policy';
  m.content = "default-src 'self'; script-src 'self' https://www.gstatic.com https://t1.kakaocdn.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' data: blob: https://*.workers.dev https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.kakao.com; frame-src https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests";
  document.head.appendChild(m);
})();
