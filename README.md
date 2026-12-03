# HOM — 키캡 쇼케이스

키캡 사진을 올리면 3D 키캡으로 돌려보고, **“키캡 적용하기”** 를 누르면 60% 키보드 전체에 장착된 모습을 볼 수 있는 쇼케이스 서비스입니다.

## 기능
- **업로드** (`/upload`): 사진 드래그&드롭 → 키캡 윗면을 정사각형으로 크롭 → 옆면/각인 색 자동 추출(수정 가능) → 실시간 3D 미리보기
- **3D 뷰어** (`/keycaps/[id]`): 회전·확대, Cherry / OEM / SA / XDA 프로파일 전환
- **키캡 적용하기**: 61키 ANSI 키보드에 키캡이 떨어지며 장착되는 애니메이션, 마우스 오버 시 키 눌림
  - 표시 방식: `사진 그대로` / `사진+각인` / `색상+각인`
  - 하우징 색상 변경
- **공유 링크**: 장착 화면 상태(프로파일·표시 방식·하우징 색)가 URL에 담김 (`?view=board&mode=photo&case=7a1e2b&profile=sa`)
- **갤러리** (`/`): 등록된 키캡 목록

## 기술 구성
| 영역 | 사용 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router), React 19, TypeScript |
| 3D | three.js, @react-three/fiber, @react-three/drei |
| DB | SQLite (`node:sqlite`, Node 22.13+ 내장 — 별도 네이티브 모듈 없음) |
| 파일 저장 | 로컬 디스크 `data/uploads` (매직 바이트로 PNG/JPG/WEBP 검증, 10MB 제한) |

키캡 모델은 외부 3D 파일 없이 코드로 생성합니다(`src/lib/keycapGeometry.ts`): 둥근 사각형 단면을 위로 로프트하고, 프로파일별 높이·기울기·딤플(dish)을 적용한 뒤 윗면에만 사진 텍스처를 UV 매핑합니다.

## 실행
```bash
npm install
npm run dev        # http://localhost:3000
# 프로덕션
npm run build && npm start
```

환경 변수 (선택)
- `DATA_DIR` — DB와 업로드 파일 위치 (기본 `./data`)
- `SITE_URL` — OG 이미지 등 절대 URL 기준 (기본 `http://localhost:3000`)

> 데이터가 로컬 디스크에 저장되므로 Vercel 같은 서버리스 환경에서는 유지되지 않습니다. VM/컨테이너(영구 볼륨)에 배포하거나, 이후 S3 + Postgres 등으로 `src/lib/storage.ts`, `src/lib/db.ts`를 교체하세요.

## API
- `GET /api/keycaps` — 목록
- `POST /api/keycaps` — multipart: `name`, `description`, `profile`, `sideColor`, `legendColor`, `image`(크롭된 윗면), `original`(원본, 선택)
- `GET /api/keycaps/:id`
- `GET /api/uploads/:file`
