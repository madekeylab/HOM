# 모란두조각

키룡이와 함께 모란 골목을 걸으며 가게를 탐방하고, 스탬프로 만든 데이트 코스를 공유하는 위치 기반 3D 탐방 서비스입니다.

- 기획서: [docs/PLAN.md](docs/PLAN.md)
- 배포 주소(GPS·구글맵 동작): https://madekeylab.github.io/HOM/moran-dujogak/
- 미리보기 링크: https://claude.ai/artifact/KZaS4VhYFkQ5gWMTPGf1ft

## 폴더

| 경로 | 내용 |
|---|---|
| `web/index.html` | 게임 화면(Three.js, 빌드 없이 실행) |
| `web/moran.json` | 모란 골목·건물·가게 데이터 (© OpenStreetMap contributors, ODbL) |
| `web/config.js` | 구글맵 API 키, 공유 링크 주소 |
| `tools/build_map_data.py` | OSM 원본 → 도로·가게 (v1) |
| `tools/build_map_v2.py` | OSM + Overture 건물·장소 → 추정 골목 포함 `moran.json` |

## 로컬 실행

```bash
cd services/모란두조각/web && python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 엽니다. `localhost`에서는 GPS도 동작합니다.

## 지도 데이터 다시 만들기

1. OSM 원본 받기

```bash
curl -o /tmp/moran.osm "https://api.openstreetmap.org/api/0.6/map?bbox=127.1245,37.4268,127.1365,37.4362"
```

2. Overture Maps 건물·장소 받기 (DuckDB, 익명 S3 접근)

```bash
pip install duckdb scikit-image shapely scipy pillow
```

```sql
-- duckdb 에서
INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial;
CREATE SECRET anon (TYPE s3, PROVIDER config, KEY_ID '', SECRET '', REGION 'us-west-2');
COPY (SELECT id, height, num_floors, sources[1].dataset AS src, ST_AsText(geometry) AS wkt
  FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/type=building/*')
  WHERE bbox.xmin < 127.1365 AND bbox.xmax > 127.1245 AND bbox.ymin < 37.4362 AND bbox.ymax > 37.4268) TO '/tmp/bld.parquet';
COPY (SELECT names.primary AS name, basic_category AS bcat, taxonomy.primary AS cat, confidence, operating_status AS st,
  ST_X(geometry) lon, ST_Y(geometry) lat, sources[1].dataset AS src
  FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/*')
  WHERE bbox.xmin < 127.1365 AND bbox.xmax > 127.1245 AND bbox.ymin < 37.4362 AND bbox.ymax > 37.4268) TO '/tmp/plc.parquet';
```

3. 게임 맵 만들기 (마지막 인자는 확인용 미리보기 그림)

```bash
python3 services/모란두조각/tools/build_map_v2.py /tmp/moran.osm /tmp/bld.parquet /tmp/plc.parquet services/모란두조각/web/moran.json /tmp/preview.png
```

## 모란한조각과 연동

`web/config.js`에서 설정합니다. 방식은 `madekeylab/meta`(모란한조각)와 같습니다.

- `googleMapsKey`: 비우면 키 없이 쓰는 구글맵, 넣으면 가게·이벤트 마커까지
- `apiBase`: madekey.kr 서버. madekey.kr 주소에 올리면 자동으로 연결돼 가게·도장·사진이 공유됩니다

## 조작

- 이동: 방향키 / WASD / 화면 패드 / 가고 싶은 곳을 누르기
- 시점: Q·E 또는 회전 버튼, 확대·축소는 휠이나 +/− 버튼
- 3D/2D 전환, 내 위치(GPS), 구글맵(실제 지도·거리뷰)

## 배포 (GitHub Pages)

HOM 저장소의 Pages는 `claude/amazing-maxwell-1d5yqr` 브랜치를 배포합니다(다른 서비스가 루트에 있음).
모란두조각은 그 브랜치의 `moran-dujogak/` 폴더에만 올립니다. `web/`을 고친 뒤 같은 세 파일(`index.html`, `config.js`, `moran.json`)을 그 폴더에 복사해 푸시하면 1~2분 뒤 반영됩니다.
