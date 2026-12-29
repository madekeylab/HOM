# 개발 안내

## 실행
정적 파일이라 아무 웹서버로나 열린다. GPS는 HTTPS 또는 localhost에서만 동작한다.

```bash
npm start
```

## 자료 → 화면
```
data/raw (OSM·Overture 또는 gis/*.shp)
  └ tools/gis/build_spatial.py      외곽선·도로·보행 그래프·출입구 → data/processed
      └ tools/blender/build_town.py 외곽선에서 벽·지붕·소품 → .blend, GLB, 배치 정보
          └ tools/blender/optimize.sh   GLB 경량화
              └ src/ (Three.js)         화면·이동·길 안내·도장
```

파이썬 3.13, `pip install bpy duckdb geopandas shapely pyproj pillow numpy scipy` 가 필요하다(`bpy`가 Blender 역할을 한다).

```bash
python tools/gis/fetch_open_data.py
```
```bash
python tools/gis/build_spatial.py
```
```bash
python tools/blender/build_town.py
```
```bash
sh tools/blender/optimize.sh
```

캐릭터는 `python tools/blender/build_characters.py`, 바닥 무늬는 `python tools/make_textures.py`.

## 국토교통부 GIS건물통합정보로 바꾸기
1. 배포처에서 성남시 SHP를 내려받는다(로그인 필요).
2. `.shp .shx .dbf .prj` 를 `data/raw/gis/` 에 넣는다.
3. `build_spatial.py` 부터 다시 실행한다.

좌표계는 `.prj`에서 읽고, 없으면 추측하지 않고 멈춘다. 가게는 건물 ID를 다시 연결하므로 `spatial-report.json` 의 `shops` 와 `data/processed/shops.json` 의 `poiToBuildingM` 을 확인한다.

## 좌표
- 원점: WGS84 37.4308875, 127.131921875 = EPSG:5186 (211675.996, 536841.747)
- Three.js: X 동쪽, Y 위, Z 남쪽. Blender: X 동쪽, Y 북쪽, Z 위. 모두 1단위 = 1 m
- `src/navigation/geo.js`: 위경도 ↔ 게임 좌표
- `data/processed/asset-manifest.json`: 건물 ID → 구역 타일, Blender 외피 메시의 정점 범위, 높이
- `data/processed/buildings.geojson`: 원본 외곽선과 출처, 높이 추정 여부. `data/provenance.json`: 레이어별 출처·라이선스

외곽선 모서리는 안쪽으로만 둥글린다. 건물·도로의 위치, 각도, 폭은 모양을 위해 바꾸지 않는다.

## 코드
| 위치 | 역할 |
|---|---|
| `src/world` | 렌더링, 카메라, 이동, 점토 재질과 탐험 안개 |
| `src/navigation` | 좌표, 충돌, 경로 찾기, 음성 안내 |
| `src/exploration` | 가본 곳 기록 (가상과 GPS를 따로 저장) |
| `src/shops` | 저장소(`store.js`), 발견·방문·층·공유 규칙(`rules.js`) |
| `src/server` | 로그인, 피드, 점주·관리자 서버 호출 |
| `src/stamps`, `src/timeline` | 도장 그림, 코스 이미지 |
| `src/ui` | 화면과 진행 |

로그인 전 기록은 브라우저 `moran4pc-v1`(localStorage)과 `moran4pc-media`(IndexedDB)에 저장한다. 모란한조각·모란세조각의 저장소, DB, API는 쓰지 않는다.

`data/shops.seed.json` 의 `verified: false` 는 공개 지도에서 온, 현장 확인 전 가게다.

## 시험
```bash
npm test
```
```bash
python tests/test_pipeline.py
```
```bash
npm run test:e2e
```

데이터베이스 권한 규칙(임시 PostgreSQL 16에서 실행하고, 외부에 연결하지 않는다)
```bash
sh supabase/tests/run.sh
```

## 서버
Supabase 프로젝트 `moran4pc` (서울, `https://oozwhvgegpcuasrdadwf.supabase.co`)에 `supabase/migrations` 의 세 파일을 적용했다. `0001` 은 표와 권한, `0002` 는 가게 12곳, `0003` 은 탈퇴다. 다른 프로젝트에는 실행하지 않는다. 가게 등록 신청과 승인, 점주 인증, 이벤트, 피드, 답글, 신고, 방문 도장, 사진 보관함과 권한 규칙이 들어 있다.
- 가게 승인·점주 승인·글 숨김은 `admins` 표에 있는 계정만 할 수 있다. 첫 관리자는 Supabase SQL 편집기에서 직접 넣는다.
- 방문 도장은 기기가 보낸 값이라 위조할 수 있다. 할인 같은 혜택의 근거로 쓰지 않는다. GPS 좌표는 저장하지 않는다.
- 화면은 `src/server/api.js` 로 연결한다. 로그인하지 않았거나 서버에 닿지 않으면 `store.js` 의 기기 저장으로 움직인다.

### 카카오 로그인 켜기
1. 카카오 개발자 사이트에서 앱을 만들고, 카카오 로그인을 켠다.
2. REST API 키의 리다이렉트 URI에 `https://oozwhvgegpcuasrdadwf.supabase.co/auth/v1/callback` 을 넣고 클라이언트 시크릿을 켠다.
3. 동의항목에서 닉네임과 프로필 사진을 켠다.
4. Supabase의 Authentication > Sign In / Providers > Kakao에 REST API 키와 시크릿을 넣고, Allow users without an email을 켠다.
5. Authentication > URL Configuration에 서비스 주소를 Site URL과 Redirect URLs로 넣는다.

켜면 화면의 로그인 버튼은 저절로 나타난다. `KOE205` 오류가 나면 이메일 동의항목 때문이니 비즈 앱으로 바꾸고 `account_email` 을 켠다.

그래픽 방향은 2026-12-29에 승인되었다.

공식 건물 자료(SHP)로 바꾸면 건물 번호가 달라지므로 서버의 `shops.building_id` 도 함께 고쳐야 한다.
