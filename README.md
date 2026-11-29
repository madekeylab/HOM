# HOM — 캐릭터 IP 라이선싱 플랫폼 (정적 데모)

브랜드와 캐릭터 IP 홀더를 연결하는 라이선싱 마켓플레이스 웹사이트입니다. 빌드 도구 없이 HTML/CSS/바닐라 JS로 동작합니다.

## 페이지
| 파일 | 내용 |
|---|---|
| `index.html` | 메인: 히어로 검색, 엔터프라이즈 IP 마키, 카테고리 칩, Picks/Verified/Rising/New IP 캐러셀, CTA, 왜 HOM인가, 페르소나 CTA, FAQ |
| `explore.html` | IP 탐색: 카테고리·검색·Verified/Enterprise 필터·정렬 (URL 쿼리 동기화) |
| `ip.html?id=…` | IP 상세: 관심 IP(하트), 협업 제안 모달, 비슷한 IP |
| `matchup.html` | 매치업: 브랜드 모집 공고 목록, 지원하기, 매치업 등록 폼 |
| `insights.html` | 인사이트 아티클 목록 (태그 필터) |
| `login.html` / `signup.html` | 데모 로그인·회원가입 (IP홀더/브랜드 역할 선택) |
| `calculator.html` | 라이선싱 로열티 계산기 |

## 실행
```bash
python3 -m http.server 8000
```
브라우저에서 http://localhost:8000 접속.

## 참고
- 데이터는 `assets/js/data.js`의 가상 예시이며, 로그인·제안·지원·관심 IP는 브라우저 localStorage에만 저장됩니다 (백엔드 없음).
- 캐릭터 일러스트는 `assets/js/app.js`의 `charSVG()`가 SVG로 생성합니다. 실제 이미지로 바꾸려면 이 함수 대신 `<img>`를 렌더링하세요.
