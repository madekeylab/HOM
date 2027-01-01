# HOM65 주문 안내서

주문 전에 회로, 기판, 기계 가공을 아는 사람에게 검토받으세요. 아직 실물로 만들어 보지 않은 설계이므로 첫 주문은 최소 수량으로 하세요.

파일은 모두 `output/` 아래에 있습니다. 업체 조건은 2027-01-01에 JLCPCB 공개 페이지에서 확인했습니다. 재고와 가격은 주문 화면에서 확인하세요.

## 1. 메인 기판 (부품 실장 포함)

| 파일 | 용도 |
|---|---|
| `fabrication/HOM65_gerber.zip` | 기판 |
| `fabrication/HOM65_BOM.csv` | 부품 목록 |
| `fabrication/HOM65_positions.csv` | 부품 위치 |

| 항목 | 선택 |
|---|---|
| 크기, 층 | 304 x 108.75 mm, 2층 |
| 재질, 두께, 구리 | FR4, **1.6 mm**, 1 oz |
| 표면 처리 | ENIG 권장 (RP2040 핀 간격이 0.4 mm) |
| 최소 선폭/간격, 비아 | 0.15/0.15 mm, 구멍 0.3 mm / 지름 0.5 mm |
| 실장 면 | 뒷면(Bottom). 엔코더 ENC1만 앞면 관통 부품 |

업로드한 뒤 미리보기에서 확인할 것:

1. 소켓(SW1-66)이 **뒷면**에 있고, 두 단자가 패드 위에 놓였는지
2. U1, U2, U3, U4의 1번 핀, 다이오드 띠(모두 같은 방향), USB-C 입구 방향. 회전이 틀린 부품은 미리보기에서 돌립니다.
3. ENC1의 앞면 실장을 업체가 받지 않으면 빼고 직접 납땜하세요(핀 5개, 고정 다리 2개).
4. 소켓이 품절이면 같은 모양의 Kailh CPG151101S11(C2803348)로 바꿀 수 있습니다.

도면과 비교한 부품: 핫스왑 소켓, USB-C, 버튼, 엔코더. 나머지는 KiCad 표준 패드를 썼고 도면과 따로 비교하지 않았습니다.

## 2. 보강판

`fabrication/HOM65_plate_gerber.zip`을 일반 기판으로 주문합니다.

| 항목 | 선택 |
|---|---|
| 크기, 재질 | 313 x 118 mm, FR4, 구리 없음(2층으로 주문해도 됨) |
| 두께 | **1.6 mm** (설계는 1.5 mm. 스위치 걸쇠는 1.5 mm 기준이라 받은 판이 1.65 mm를 넘으면 쓰기 전에 스위치를 하나 끼워 보세요) |
| 비고란 | `8 x 2.2 mm holes: countersink 90 deg to 3.8 mm from TOP side. Inner corner radius 0.5 mm is OK.` |

접시머리 가공을 안 받으면 구멍 8개만 직접 접시날로 파도 됩니다. FR4 가루가 나오니 방진 마스크와 보안경을 쓰고 물걸레로 닦으세요.

## 3. 케이스와 노브 (CNC)

| 부품 | 파일 | 재질과 마감 |
|---|---|---|
| 상부 | `case/top.step` + 도면 1쪽 | 6061-T6, 비드 블라스트, 아노다이징 |
| 하부 | `case/bottom.step` + 도면 2쪽 | 6061-T6, 같은 마감, 상부와 같은 배치 |
| 노브 | `case/knob.step` | 6061-T6, 옆 구멍은 M3 x 0.5 관통 탭, 축 구멍 6.05 mm |

도면: `fabrication/cnc/HOM65_case_drawing.pdf` (A3, 1:1). 나사산은 STEP만으로 전달되지 않으니 도면을 꼭 함께 보내세요.

업체에 보낼 문구:

> Please quote 1 set: top case, bottom case and knob, aluminium 6061-T6, bead blasted and anodized in one batch. Threads and tolerances are on the PDF drawing. The bottom case has a 6 degree sloped underside and cavity floor. Please tell us about any feature you cannot machine before you start.

비용을 줄이려면 첫 세트는 나일론(MJF/SLS PA12)으로 뽑아 조립을 확인한 뒤 알루미늄을 주문하세요. 이때 상부 나사 구멍은 탭 대신 직결 나사나 M2.5 열삽입 너트에 맞게 바꿔야 하므로 미리 알려 주세요.

## 4. 직접 살 것 (1대)

| 품목 | 수량 |
|---|---|
| MX 스위치 (5핀 또는 3핀) | 66 |
| PCB 나사 고정식 스태빌라이저 | 2u 3개, 6.25u 1개 |
| 키캡 세트 (65%, 1.75u 오른쪽 Shift와 6.25u 스페이스 포함) | 1 |
| M2.5 x 10 렌치볼트 (ISO 4762) | 10 |
| M2 x 3 접시머리 나사 (머리 3.8 mm 이하, 십자형도 가능) | 8 |
| M2 x 3 둥근머리 나사 | 8 |
| M2 암-암 지지대 3.5 mm, 바깥지름 4 mm | 8 |
| PORON 폼 2.5 mm, 접착면 있음 (18 x 3.2 mm로 24개 자름) | 100 x 100 mm 1장 |
| 고무발 지름 12 mm, 두께 2.5 mm | 4 |
| M3 x 4 무두 멈춤나사 | 1 |
| USB-C 데이터 케이블 (플러그 몸통 12 x 6.5 mm 이하) | 1 |

## 주문 순서

1. 메인 기판과 보강판을 먼저 주문합니다.
2. 기판이 오면 `firmware/hom65_default.uf2`를 넣고, 소켓의 두 접점을 핀셋으로 이어 키 입력을 시험합니다. 노브도 돌려 봅니다.
3. 스위치와 보강판을 끼워 맞는지 봅니다.
4. 그다음 케이스를 주문합니다. 가장 비싼 부품이라 앞 단계에서 고칠 점이 나오면 반영할 수 있습니다.
