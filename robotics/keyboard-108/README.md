# 108키 키보드 PCB (REV B, 핫스왑)

ANSI 104키에 숫자패드 위 4키를 더한 풀배열 기판입니다. `viewer.html`을 브라우저로 열면 3D로 볼 수 있습니다(인터넷 연결 필요).

| 항목 | 값 |
|---|---|
| 크기 | 438.62 × 151.06 mm, 두께 1.6 mm, 2층 |
| 컨트롤러 | Raspberry Pi Pico (USB는 왼쪽 위 모서리) |
| 스위치 | Cherry MX 호환 3핀/5핀, 납땜 없이 교체 |
| 소켓 | Kailh CPG151101S11 108개, 뒷면 납땜 |
| 다이오드 | 1N4148W SOD-123 108개, 뒷면. 띠가 있는 쪽이 행(ROW) |
| 매트릭스 | 20열 × 6행, 전류 방향 COL2ROW |
| 스태빌라이저 | PCB 고정식: 2u급 7개(2u 4개, 2.25u 2개, 2.75u 1개), 6.25u 1개 |
| 고정 | M2 나사 구멍 11개 |

## 파일
- `fab/keyboard-108-gerbers.zip`: PCB 업체에 올리는 거버와 드릴 파일
- `fab/bom.csv`, `fab/diode-positions.csv`: 부품 목록, 다이오드 자동 실장 좌표 (소켓 좌표는 미포함)
- `pcb/keyboard-108.kicad_pcb`: KiCad 7 이상에서 여는 원본
- `case/`: 3D 프린트용 케이스 (STL, STEP, 조립 안내는 `case/README.md`)
- `matrix.csv`: 키별 행, 열, GPIO
- `generate.py`: 위 파일을 모두 다시 만드는 스크립트 (`viewer.html`은 `viewer.template.html`에서 생성)

## 펌웨어
QMK 0.35.2로 빌드한 `firmware/hom108.uf2`를 넣으면 됩니다.

1. Pico의 **BOOTSEL** 버튼을 누른 채 USB를 연결합니다.
2. 컴퓨터에 나타난 **RPI-RP2** 드라이브에 `hom108.uf2`를 복사합니다.
3. 드라이브가 사라지고 키보드로 인식되면 끝입니다.

이후 업데이트는 Esc를 누른 채 USB를 연결하거나 Fn + Esc를 눌러도 됩니다.

**Fn은 Menu 키를 길게 누르는 것**입니다(짧게 누르면 Menu).

| 조합 | 기능 |
|---|---|
| Fn + F5 / F6 / F7 / F8 | 이전 곡 / 재생·일시정지 / 다음 곡 / 정지 |
| Fn + 오른쪽 Alt / 오른쪽 Ctrl | 한영 / 한자 전용 키 |
| Fn + 왼쪽 Win | Windows 키 잠금 |
| Fn + N | 무제한 동시 입력(NKRO) 켜기·끄기. 기본은 켜짐 |
| Fn + Esc | 펌웨어 업데이트 모드 |

Caps Lock을 켜면 Pico의 초록 LED가 켜집니다.

**키 바꾸기:** Chrome이나 Edge에서 [usevia.app](https://usevia.app)을 열고 Settings에서 *Show Design tab*을 켠 뒤, Design 탭에 `firmware/hom108-via.json`을 불러오세요. 다시 빌드하지 않아도 됩니다.

**직접 빌드:** `firmware/qmk/keyboards/hom108`을 QMK의 `keyboards/`에 복사하고 `make hom108:default`를 실행합니다. 핀과 배열은 `firmware/make_firmware.py`가 기판 데이터에서 만듭니다. 이 스크립트는 `keyboard.json`과 `keymap.c`를 덮어씁니다. QMK는 GPL-2.0 이상 라이선스입니다.

## 알아둘 점
- 소켓, 다이오드, Pico는 납땜해야 합니다. 스위치만 납땜 없이 끼웁니다.
- 소켓은 뒷면에 밀착시켜 납땜하고, 스위치를 끼울 때는 뒤에서 소켓을 받쳐 주세요.
- Choc 같은 로우프로파일 스위치는 맞지 않습니다.
- Backspace와 `\`는 GPIO 수를 맞추려고 전기적으로 3행(각각 14열, 13열)에 연결했습니다. 펌웨어는 `matrix.csv`를 따라야 합니다.
- GPIO 26개를 모두 사용해 LED나 노브를 추가할 핀이 없습니다.
- 회로도 파일은 포함되어 있지 않습니다.
- KiCad DRC에서 전기적 오류와 미연결은 0개입니다. 라이브러리 경로 안내(`lib_footprint_issues`)만 남습니다.
- 실물로 제작해 검증한 적은 없습니다. 주문 전에 업체의 거버 미리보기로 확인하고, 자동 실장을 맡기면 다이오드 회전 방향도 확인하세요.
