# 모란두조각

키룡이와 함께 모란 골목을 걸으며 가게를 탐방하고, 스탬프로 만든 데이트 코스를 공유하는 위치 기반 3D 탐방 서비스입니다.

- 기획서: [docs/PLAN.md](docs/PLAN.md)
- 테스트 링크: https://claude.ai/artifact/KZaS4VhYFkQ5gWMTPGf1ft

## 폴더

| 경로 | 내용 |
|---|---|
| `web/index.html` | 게임 화면(Three.js, 빌드 없이 실행) |
| `web/moran.json` | 모란 골목·건물·가게 데이터 (© OpenStreetMap contributors, ODbL) |
| `web/config.js` | 구글맵 API 키, 공유 링크 주소 |
| `tools/build_map_data.py` | OSM 원본 → `moran.json` 변환 |

## 로컬 실행

```bash
cd services/모란두조각/web && python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 엽니다. `localhost`에서는 GPS도 동작합니다.

## 지도 데이터 다시 만들기

```bash
curl -o /tmp/moran.osm "https://api.openstreetmap.org/api/0.6/map?bbox=127.1245,37.4285,127.1340,37.4355"
```

```bash
python3 services/모란두조각/tools/build_map_data.py /tmp/moran.osm services/모란두조각/web/moran.json
```

## 조작

- 이동: 방향키 / WASD / 화면 패드 / 가고 싶은 곳을 누르기
- 시점: Q·E 또는 회전 버튼, 확대·축소는 휠이나 +/− 버튼
- 3D/2D 전환, 내 위치(GPS), 구글맵(실제 지도·거리뷰)
