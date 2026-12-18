# LIFE TYPE — 인생게임

오늘 태어나는 아기 중 한 명으로 무작위로 태어나 한 해 한 해 인생을 살며 고비마다 선택을 하고, 마지막에 16가지 인생 유형과 상세 리포트, 내 사진으로 만든 포스터를 받는 생애 시뮬레이션.

## 파일
- `index.html` — 화면과 스타일
- `js/config.js` — 사이트 설정 (가격, 공유 주소, 카카오 키, Firebase 설정)
- `js/data.js` — 나라, 질문, 사건, 인생 유형 데이터
- `js/app.js` — 게임 진행, 결과, 포스터, 결제(테스트), 공유, 로그인
- `assets/key.webp` — 타이틀 그림
- `firestore.rules` — Firestore 보안 규칙

## 사이트로 배포 (GitHub Pages)
저장소 Settings → Pages → Source를 **Deploy from a branch**, 브랜치 `main` / 폴더 `/ (root)`로 저장하면
`https://<계정>.github.io/<저장소>/` 주소가 생겨요.

## 회원가입 켜기 (Firebase)
1. https://console.firebase.google.com 에서 프로젝트를 만들어요.
2. Authentication → 로그인 방법에서 **Google**과 **이메일/비밀번호**를 켜요.
3. Authentication → 설정 → 승인된 도메인에 `<계정>.github.io`를 추가해요.
4. Firestore Database를 만들고, 규칙 탭에 `firestore.rules` 내용을 붙여 넣어요.
5. 프로젝트 설정 → 내 앱 → 웹 앱을 추가하고 나오는 `firebaseConfig`를 `js/config.js`의 `firebase:` 자리에 넣어요.
   (이 값은 웹에 공개돼도 되는 설정값이에요. 보안은 위 규칙이 지켜요.)

설정 전에는 로그인 없이 누구나 바로 해볼 수 있어요.

## 아직 테스트인 것
- 결제: `paymentTestMode: true` — 실제로 돈이 나가지 않아요. 실제 결제는 결제 대행사(PG) 연동과 서버 검증이 필요해요.
