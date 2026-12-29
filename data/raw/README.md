# 원본 공간자료 (git에 올리지 않음)

- `gis/*.shp` — 국토교통부 GIS건물통합정보. `.shp .shx .dbf .prj` 네 파일을 함께 넣는다. 있으면 건물 외곽선·층수·높이가 이 자료로 바뀐다.
- 나머지는 `python tools/gis/fetch_open_data.py` 가 내려받는다 (OpenStreetMap, Overture Maps).
