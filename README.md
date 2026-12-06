# HOM — 오늘의 꿀팁 & 콘텐츠 스튜디오

인스타그램·쓰레드에 올라오는 꿀팁을 모아서 매일 추천해 주고,
반응 좋은 게시물을 템플릿으로 분석해 내 주제로 비슷한 콘텐츠를 만들어 주는 웹사이트입니다.

## 기능

| 페이지 | 기능 |
|---|---|
| `/` 오늘의 꿀팁 | 날짜 기준으로 매일 5개를 골라 추천 (카테고리 안 겹치게, 최근 3일 안에 들어온 팁 우선) |
| `/tips` 꿀팁 모음 | 전체 팁 검색·카테고리 필터, **링크로 팁 추가** → Claude가 제목·요약·단계·카테고리로 정리 |
| `/studio` 콘텐츠 만들기 | ① 게시물 링크/본문 입력 → ② 훅 공식·구조·말투·CTA로 **템플릿 분석** → ③ 내 주제 입력 → **같은 형식의 새 콘텐츠 생성** (캐러셀 장별 문구, 캡션, 해시태그, 제작 팁) |

## 실행

```bash
npm install
cp .env.example .env.local   # ANTHROPIC_API_KEY 입력
npm run dev                   # http://localhost:3000
```

## 구조

```
src/
  app/
    page.tsx              오늘의 꿀팁
    tips/                 꿀팁 모음 + 추가 폼
    studio/               템플릿 분석 → 콘텐츠 생성
    api/tips              POST 링크 → 팁 정리·저장
    api/analyze           POST 링크/본문 → 템플릿
    api/generate          POST 템플릿+주제 → 콘텐츠
  lib/
    claude.ts             Claude 호출 (구조화된 출력, zod 스키마)
    fetchPost.ts          인스타/쓰레드 링크 검증 + Open Graph 메타데이터
    daily.ts              날짜 시드 기반 일일 추천
    store.ts              JSON 파일 저장소 (MVP)
data/seed-tips.json       샘플 팁 12개
```

## 알아둘 점

- **인스타그램·쓰레드 수집**: 공식 API는 본인 계정 게시물만 가져올 수 있고, 남의 게시물 크롤링은 각 서비스 약관에 어긋납니다.
  그래서 지금은 사용자가 링크를 넣으면 공개 메타데이터(og:title/description)를 읽고, 못 읽으면 본문을 붙여넣도록 했습니다.
  이미지 속 글자나 릴스 대본은 링크만으로 읽을 수 없어서 본문 붙여넣기를 권장합니다.
- **저장소**: `data/tips.local.json`에 저장하는 MVP 방식입니다. Vercel 같은 서버리스에 배포하려면 DB(Supabase 등)로 바꿔야 합니다.
- **AI 모델**: Claude Opus 5.5를 쓰고, 안전 필터로 거절되면 다른 모델로 자동 재시도(server-side fallback)합니다.
