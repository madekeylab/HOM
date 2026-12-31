# 메이드키 관리 프로그램 (madekeyshop)

키보드 매장 메이드키의 의뢰 · 예약 · 고객 · 재고 · 판매/매출 · 재주문 · 쇼룸/결제를 한 곳에서 관리하는 웹 프로그램입니다.
설치 없이 브라우저로 열어 쓰는 HTML 파일들과, 데이터를 구글 시트·드라이브에 저장하는 Google Apps Script 서버로 되어 있습니다.

## 페이지

| 페이지 | 파일 | 누가 | 하는 일 |
|---|---|---|---|
| 오늘 | `index.html` | 사장님 | 오늘 예약, 연락할 고객, 완료 예정, 새 의뢰, 미수금, 매출 |
| 의뢰 | `requests.html` | 사장님 | 의뢰 등록 · 상태 · 견적/선금/잔금 · 검사 항목, 문자 문구, 채널별 접수 링크, 기존 기록 가져오기 |
| 예약 · 일정 | `schedule.html` | 사장님 | 달력, 예약 등록(시간 겹침 표시), 완료 예정일과 연락일 표시 |
| 고객 | `customers.html` | 사장님 | 연락처로 묶은 의뢰 · 예약 · 구매 이력, 취향, 도장 |
| 재고 현황 | `inventory.html` | 사장님 | 키캡 · 스위치 · 완제품 키보드 · 커스텀 키보드 등록/수정, 사진, 구매처 링크 |
| 판매 · 매출 | `sales.html` | 사장님 | 판매 등록(재고 자동 차감), 제품별 매출 · 원가 · 마진 · 재고 |
| 중국 주문 | `china.html` | 사장님 | 1688 · 타오바오 · 핀둬둬 주문 가져오기, 엑셀 저장, 중한E젯 입고등록 칸 채우기, 배송비 나누기, 매장 입고 |
| 재주문 · 발주 | `restock.html` | 사장님 | 재고 부족 제품을 핀둬둬 · 1688 · 타오바오 · 쿠팡에서 바로 열기, 발주 기록, 입고 처리(재고 자동 증가) |
| 주문의뢰 | `order.html` | 고객 | 이름 · 연락처 · 서비스 종류 · 세부 서비스 접수 → 구글 시트 + 드라이브 엑셀 저장 |
| 쇼룸 | `showroom.html` | 고객 | 제품을 옆으로 넘겨 보는 쇼룸, 구매하기 → 토스페이먼츠 결제 |
| 결제 결과 | `pay-success.html`, `pay-fail.html` | 고객 | 결제 승인 확인, 재고 차감, 판매 기록 |

## 바로 써 보기 (데모 모드)

`assets/config.js`의 `API_URL`이 비어 있으면 **데모 모드**입니다. 데이터는 그 브라우저에만 저장되고, 결제는 모의 결제입니다.

1. `index.html`을 브라우저로 엽니다.
2. **예시 데이터 넣기**를 누르면 예시 제품 · 판매 · 주문의뢰가 채워집니다.
3. 상단 메뉴로 각 페이지를 둘러보고, 쇼룸에서 구매까지 해 볼 수 있습니다.

## 실제 운영 (구글 연동 + 결제)

[docs/설치가이드.md](docs/설치가이드.md)를 순서대로 따라 하세요. 약 30분 걸립니다.

1. 구글 시트를 만들고 `apps-script/Code.gs`를 붙여 넣어 웹 앱으로 배포
2. 배포 URL을 `assets/config.js`의 `API_URL`에 입력
3. (결제) 토스페이먼츠 키 입력
4. 파일들을 웹에 올리기 (GitHub Pages, Netlify 등)

## 폴더 구성

```
madekeyshop/
├─ index.html, requests.html, schedule.html, customers.html,
│  inventory.html, sales.html, restock.html   관리자 페이지
├─ order.html, showroom.html, pay-success.html, pay-fail.html   고객 페이지
├─ assets/
│  ├─ config.js     ← 설정 (API 주소, 결제 키, 매장 연락처, 배송비)
│  ├─ api.js        데이터 연결 (구글 서버 / 데모 모드)
│  ├─ common.js     서비스 목록, 제품 분류와 항목, 구매처 정의, 공통 기능
│  ├─ work.js       의뢰서 · 예약 창, 할 일 계산, 문자 문구, 예약 종류 · 검사 항목 목록
│  ├─ china.js      중국 주문 읽기, 엑셀 만들기, 중한E젯 채우기 버튼
│  └─ style.css     공통 디자인
├─ apps-script/
│  ├─ Code.gs        구글 서버 코드
│  └─ appsscript.json  서버 권한·배포 설정
├─ samples/sample-data.js   데모용 예시 데이터
├─ tests/server.test.js     서버 시험 (node --test tests/server.test.js)
├─ tests/china.test.js      중국 주문 읽기 시험 (node --test tests/china.test.js)
└─ docs/
   ├─ 설치가이드.md     구글 연동 · 결제 · 웹에 올리기
   ├─ 구매처_가이드.md   핀둬둬 · 1688 · 타오바오 · 쿠팡 재주문 방법과 한계
   └─ 데이터구조.md     시트별 저장 항목
```

## 자주 바꾸는 것

- **서비스 종류 / 세부 서비스 / 커스텀 항목 / 스위치 종류** → `assets/common.js` 맨 위의 목록을 고치면 모든 페이지에 반영됩니다.
- **예약 종류 / 검사 항목 / 문자 문구** → `assets/work.js` 맨 위 목록과 `messages`.
- **예약 알림 시각 / 아침 메일 시각** → `apps-script/Code.gs`의 `CONFIG.REMIND_MINUTES`, `DAILY_REPORT_HOUR`.
- **배송비** → `assets/config.js`의 `SHIPPING_FEE`와 `apps-script/Code.gs`의 `CONFIG.SHIPPING_FEE`를 같이 바꾸세요. 실제 결제 금액은 서버 값으로 계산됩니다.
- **매장 연락처** → `assets/config.js`의 `CONTACT_PHONE`, `CONTACT_KAKAO`, `SHOP_ADDRESS`.

## 알아 두실 점

- 구매가, 구매처 링크, 내부 메모는 고객용 쇼룸에 보내지 않습니다. 서버가 빼고 보냅니다.
- 관리자 페이지 주소는 누구나 열 수 있지만, 구글 연동 모드에서는 관리자 비밀번호가 있어야 데이터를 보거나 바꿀 수 있습니다.
- 재주문 버튼은 각 사이트의 상품 페이지를 로그인된 브라우저에서 바로 여는 방식입니다. 네 사이트 모두 개인 구매자용 자동 주문 API가 없어서, 결제 버튼은 사이트에서 직접 누릅니다. 자세한 내용은 [docs/구매처_가이드.md](docs/구매처_가이드.md)를 보세요.
