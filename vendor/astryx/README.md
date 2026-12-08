# Astryx 테마 (vendored)

메타(Meta)가 공개한 오픈소스 디자인 시스템 **Astryx**의 neutral 테마 파일입니다.

- 출처: npm `@astryxdesign/theme-neutral@0.7.20` (`dist/theme.css`, `fonts.css`, `fonts/`)
- 저장소: https://github.com/meta/astryx
- 라이선스: MIT (Copyright (c) Meta Platforms, Inc. and affiliates.)
- 서체 Figtree: SIL Open Font License 1.1 (`fonts/figtree.LICENSE.txt`)

파일은 수정하지 않고 그대로 두었습니다. 메이드키 화면은 `css/style.css`에서
이 테마의 토큰(`--color-*`, `--radius-*`, `--shadow-*`, `--spacing-*`)을 가져다 씁니다.
테마를 바꾸려면 다른 `@astryxdesign/theme-*` 패키지의 `dist/theme.css`로 교체하고
`index.html`의 `data-astryx-theme` 값을 그 테마 이름으로 바꾸면 됩니다.
