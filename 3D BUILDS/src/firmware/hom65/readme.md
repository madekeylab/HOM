# HOM65

65% 핫스왑 키보드, RP2040, 노브 1개. `keyboard.json`은 `src/pcb_gen/gen_qmk.py`가 회로도와 같은 핀 배치로 만듭니다.

빌드: 이 폴더를 `qmk_firmware/keyboards/hom65`에 복사한 뒤 `make hom65:default`

굽기: BOOT를 누른 채 RESET을 한 번 누르면 `RPI-RP2` 드라이브가 나타납니다. 거기에 `.uf2` 파일을 복사합니다.
