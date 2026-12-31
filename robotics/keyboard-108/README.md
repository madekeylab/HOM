# 108키 키보드 PCB (REV A)

ANSI 104키에 숫자패드 위 4키를 더한 풀배열 기판입니다. `viewer.html`을 브라우저로 열면 3D로 볼 수 있습니다(인터넷 연결 필요).

| 항목 | 값 |
|---|---|
| 크기 | 438.62 × 151.06 mm, 두께 1.6 mm, 2층 |
| 컨트롤러 | Raspberry Pi Pico (USB는 왼쪽 위 모서리) |
| 스위치 | Cherry MX 호환 5핀, 납땜식 (핫스왑 아님) |
| 다이오드 | 1N4148W SOD-123 108개, 뒷면. 띠가 있는 쪽이 행(ROW) |
| 매트릭스 | 20열 × 6행, 전류 방향 COL2ROW |
| 스태빌라이저 | PCB 고정식: 2u급 7개(2u 4개, 2.25u 2개, 2.75u 1개), 6.25u 1개 |
| 고정 | M2 나사 구멍 11개 |

## 파일
- `fab/keyboard-108-gerbers.zip`: PCB 업체에 올리는 거버와 드릴 파일
- `fab/bom.csv`, `fab/diode-positions.csv`: 부품 목록, 다이오드 자동 실장 좌표
- `pcb/keyboard-108.kicad_pcb`: KiCad 7 이상에서 여는 원본
- `matrix.csv`: 키별 행, 열, GPIO
- `generate.py`: 위 파일을 모두 다시 만드는 스크립트 (`viewer.html`은 `viewer.template.html`에서 생성)

## 알아둘 점
- Backspace와 `\`는 GPIO 수를 맞추려고 전기적으로 3행(각각 14열, 13열)에 연결했습니다. 펌웨어는 `matrix.csv`를 따라야 합니다.
- GPIO 26개를 모두 사용해 LED나 노브를 추가할 핀이 없습니다.
- 회로도 파일과 펌웨어는 포함되어 있지 않습니다.
- KiCad DRC에서 전기적 오류와 미연결은 0개입니다. 라이브러리 경로 안내(`lib_footprint_issues`)만 남습니다.
- 실물로 제작해 검증한 적은 없습니다. 주문 전에 업체의 거버 미리보기로 확인하고, 자동 실장을 맡기면 다이오드 회전 방향도 확인하세요.
