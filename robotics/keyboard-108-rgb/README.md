# 108키 RGB 핫스왑 키보드 기판 (REV A)

GMK108과 비슷한 구성으로 새로 설계한 기판입니다. **정품 GMK108의 케이스, 보강판, 펌웨어와는 호환되지 않습니다.**
`../keyboard-108`과 키 배열은 같지만 크기, 나사 구멍, USB 위치가 달라서 그 케이스와 펌웨어도 그대로 쓸 수 없습니다.

| 항목 | 내용 |
|---|---|
| 크기 | 438.6 × 140.1 mm, 두께 1.6 mm, **4층** (신호 / GND / 5V·3.3V / 신호) |
| 키 | 108키 풀배열, MX 핫스왑 (Kailh CPG151101S11), 3핀·5핀 스위치 |
| 조명 | 키마다 SK6812MINI-E 1개, 총 108개, 스위치 아래쪽(south-facing) |
| 칩 | RP2040 + 2 MB 플래시, BOOT·RESET 버튼 |
| 연결 | USB-C 유선. 무선(블루투스, 2.4 GHz)과 배터리는 없음 |
| 보호 | 500 mA 자동 복구 퓨즈, USB 정전기 보호 |
| 확장 | J2: GND, 3.3V, GP0, GP27, GP28 (노브 등) / J3: SWD 디버그 |
| 나사 | M2 × 12개 |

## 파일
- `viewer.html`: 3D로 보기
- `fab/keyboard-108-rgb-gerbers.zip`: 기판 제작용 거버
- `fab/bom.csv`, `fab/positions.csv`: 부품 목록과 자동 실장 좌표
- `pcb/keyboard-108-rgb.kicad_pcb`: KiCad 7 원본
- `matrix.csv`: 키별 행·열 GPIO, LED 순서와 위치
- `generate.py`, `check.py`: 생성 코드와 검사 코드

## 주문할 때
- 층수 **4층**, 두께 **1.6 mm**, 최소 배선 폭·간격 0.15 mm, 최소 구멍 0.2 mm, LED 창 108개(기판 안쪽 절단)가 있습니다.
- 부품은 J2, J3를 빼고 모두 **뒷면**에 실장합니다. RP2040과 USB-C는 손으로 납땜하기 어려우니 조립(PCBA) 주문을 권합니다.
- 업체마다 부품 회전 기준이 다릅니다. 주문 미리보기에서 **RP2040 1번 핀, LED, 다이오드, USB-C 방향**을 꼭 확인하세요.
- LED는 이름이 비슷한 SK6812MINI가 아니라 다리가 옆으로 나온 **SK6812MINI-E**여야 합니다.

## 핀
열 0~19: GP26, GP25, GP24, GP23, GP22, GP21, GP20, GP19, GP18, GP11, GP10, GP9, GP8, GP7, GP6, GP5, GP4, GP3, GP2, GP1  
행 0~5: GP17, GP16, GP12, GP13, GP14, GP15  
LED 데이터: GP29 (5V 레벨 변환 칩을 거침)  
다이오드 방향: 열 → 행 (QMK `COL2ROW`)

## LED 밝기 제한
LED 108개를 모두 흰색 최대 밝기로 켜면 3 A 이상이 필요해서 USB 500 mA를 크게 넘습니다. **펌웨어에서 밝기를 반드시 제한해야 합니다.** 넘으면 퓨즈가 전원을 끊습니다.
전용 펌웨어는 아직 없습니다.

## 다시 만들기
```bash
python3 generate.py place
```
```bash
xvfb-run -a java -jar freerouting-1.9.0.jar -de pcb/board.dsn -do pcb/board.ses -mp 25 -mt 1
```
```bash
python3 generate.py finish
```
```bash
python3 check.py
```

## 확인한 것과 남은 것
- KiCad DRC: 전기적 오류 0개, 미연결 0개. 라이브러리 경로 안내와 USB 단자 외곽선 인쇄 경고만 남습니다.
- `check.py`: 108키의 행·열·다이오드, LED 108개의 전원과 데이터 순서, RP2040·플래시·USB·전원 핀 연결이 맞습니다.
- 회로도 파일은 없습니다. 실제로 제작하거나 전원을 넣어 본 적이 없으니 처음에는 최소 수량(보통 5장)만 주문하세요.
- 5V 콘덴서 합계가 약 21 µF로 USB 권장값(10 µF)보다 커서, 일부 허브에서는 꽂는 순간 인식이 늦을 수 있습니다.
