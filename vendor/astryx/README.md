# Astryx 테마 (vendored)

메타(Meta)가 공개한 오픈소스 디자인 시스템 **Astryx**의 테마 파일입니다.

| 폴더 | 패키지 | 서체 | 사용 |
|---|---|---|---|
| `matcha/` | `@astryxdesign/theme-matcha@0.7.20` | DM Sans, Playwrite US Trad | **현재 적용 (초록)** |
| `neutral/` | `@astryxdesign/theme-neutral@0.7.20` | Figtree | 무채색 대안 |

- 저장소: https://github.com/meta/astryx
- 라이선스: MIT (Copyright (c) Meta Platforms, Inc. and affiliates.)
- 서체: SIL Open Font License 1.1 (각 `fonts/*.LICENSE.txt`)

파일은 수정하지 않고 그대로 두었습니다(matcha의 코드용 JetBrains Mono 파일은 쓰지 않아 제외).
메이드키 화면은 `css/style.css`에서 테마 토큰(`--color-*`, `--radius-*`, `--shadow-*`)을 가져다 씁니다.

## 테마 바꾸기

`index.html`에서 세 곳만 바꾸면 됩니다.

```html
<html lang="ko" data-astryx-theme="neutral">
<link rel="stylesheet" href="vendor/astryx/neutral/fonts.css">
<link rel="stylesheet" href="vendor/astryx/neutral/theme.css">
```

선택 강조색(`--sel`)과 3D 배경(`--stage`)은 `css/style.css` 맨 위 `:root`에서 테마에 맞춰 조정하세요.
