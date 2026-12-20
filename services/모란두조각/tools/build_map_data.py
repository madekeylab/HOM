"""OSM 원본(.osm)에서 모란두조각 게임 맵 데이터(moran.json)를 만든다.

사용법:
  curl -o moran.osm "https://api.openstreetmap.org/api/0.6/map?bbox=127.1245,37.4268,127.1365,37.4362"
  python3 build_map_data.py moran.osm ../web/moran.json

좌표는 ORIGIN 기준 미터 단위 로컬 좌표: x=동쪽, z=남쪽(+).
데이터 출처: © OpenStreetMap contributors (ODbL).
"""
import sys, json, math
import xml.etree.ElementTree as ET

ORIGIN = (37.4315, 127.1305)  # lat, lon · 모란역과 메이드키 사이
HALF = 420  # 맵 반경(m)
KLAT = 110540.0
KLON = 111320.0 * math.cos(math.radians(ORIGIN[0]))

def xy(lat, lon):
    return (round((lon - ORIGIN[1]) * KLON, 1), round(-(lat - ORIGIN[0]) * KLAT, 1))

ROAD_W = {'trunk': 16, 'trunk_link': 8, 'primary': 14, 'primary_link': 7, 'secondary': 11,
          'tertiary': 9, 'residential': 5.5, 'unclassified': 5.5, 'living_street': 4.5,
          'service': 4, 'pedestrian': 5, 'footway': 2.6, 'path': 2.2, 'steps': 2.2, 'cycleway': 2.4}

# 데이트 코스에 어울리는 카테고리만 탐방 대상으로 사용 (유흥/숙박/의료 등 제외)
POI_CAT = {'restaurant': '식당', 'cafe': '카페', 'fast_food': '간식', 'cinema': '영화관',
           'greengrocer': '시장', 'butcher': '정육', 'cosmetics': '뷰티', 'bakery': '베이커리',
           'ice_cream': '디저트', 'marketplace': '시장', 'clothes': '패션', 'gift': '소품'}
SKIP_NAME = ('노래', '라이브', '단란', '마사지', '나이트', '클럽')

def main(src, dst):
    root = ET.parse(src).getroot()
    nodes, poi = {}, []
    for n in root.iter('node'):
        lat, lon = float(n.get('lat')), float(n.get('lon'))
        nodes[n.get('id')] = (lat, lon)
        tg = {t.get('k'): t.get('v') for t in n.iter('tag')}
        add_poi(poi, tg, lat, lon)
    bld, roads, green = [], [], []
    for w in root.iter('way'):
        tg = {t.get('k'): t.get('v') for t in w.iter('tag')}
        ids = [nd.get('ref') for nd in w.iter('nd')]
        pts = [nodes[i] for i in ids if i in nodes]
        if len(pts) < 2:
            continue
        p = [xy(*q) for q in pts]
        if not any(abs(a) < HALF and abs(b) < HALF for a, b in p):
            continue
        if 'building' in tg and ids[0] == ids[-1]:
            lv = tg.get('building:levels', '')
            lv = int(float(lv)) if lv.replace('.', '').isdigit() else 0
            bld.append({'p': p[:-1], 'lv': lv, 'n': tg.get('name', '')})
            lat = sum(q[0] for q in pts) / len(pts); lon = sum(q[1] for q in pts) / len(pts)
            add_poi(poi, tg, lat, lon)
        elif 'highway' in tg and tg['highway'] in ROAD_W:
            if tg.get('layer', '0').startswith('-') or tg.get('tunnel') == 'yes':
                continue
            roads.append({'t': tg['highway'], 'w': ROAD_W[tg['highway']], 'n': tg.get('name', ''),
                          'id': ids, 'p': p})
        elif ids[0] == ids[-1] and (tg.get('leisure') in ('park', 'playground', 'garden')
                                    or tg.get('landuse') in ('grass', 'recreation_ground')):
            green.append(p[:-1])
    # 도로 그래프: OSM 노드 id를 공유하면 교차로. 맵 경계 밖은 잘라낸다.
    nid, clipped, lim = {}, [], HALF + 20
    for r in roads:
        ids, p, cur = r.pop('id'), r.pop('p'), None
        for k in range(len(p) - 1):
            seg = clip(p[k], p[k + 1], lim)
            if not seg:
                cur = None
                continue
            a, b, ca, cb = seg
            ga = nid.setdefault(ids[k] if not ca else 'c%d' % len(nid), len(nid))
            gb = nid.setdefault(ids[k + 1] if not cb else 'c%d' % len(nid), len(nid))
            if cur is None or ca:
                cur = dict(r, p=[a], g=[ga]); clipped.append(cur)
            cur['p'].append(b); cur['g'].append(gb)
            if cb:
                cur = None
    roads = clipped
    # 같은 이름 중복 POI 제거
    seen, uniq = set(), []
    for q in poi:
        k = q['name']
        if k in seen or abs(q['x']) > HALF or abs(q['z']) > HALF:
            continue
        seen.add(k); uniq.append(q)
    for i, q in enumerate(uniq):
        q['id'] = 's%d' % (i + 1)
    out = {'origin': ORIGIN, 'half': HALF, 'attribution': '© OpenStreetMap contributors (ODbL)',
           'buildings': bld, 'roads': roads, 'green': green, 'shops': uniq}
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(bld), 'buildings', len(roads), 'roads', len(uniq), 'shops')

def clip(a, b, lim):
    """선분 a-b를 [-lim, lim] 정사각형으로 자른다 (Liang-Barsky). (a, b, a잘림, b잘림)"""
    t0, t1 = 0.0, 1.0
    dx, dy = b[0] - a[0], b[1] - a[1]
    for pp, q in ((-dx, a[0] + lim), (dx, lim - a[0]), (-dy, a[1] + lim), (dy, lim - a[1])):
        if pp == 0:
            if q < 0:
                return None
            continue
        t = q / pp
        if pp < 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return None
    pa = (round(a[0] + t0 * dx, 1), round(a[1] + t0 * dy, 1))
    pb = (round(a[0] + t1 * dx, 1), round(a[1] + t1 * dy, 1))
    return pa, pb, t0 > 0, t1 < 1

def add_poi(poi, tg, lat, lon):
    name = tg.get('name')
    kind = tg.get('amenity') or tg.get('shop')
    if not name or kind not in POI_CAT or any(s in name for s in SKIP_NAME):
        return
    x, z = xy(lat, lon)
    poi.append({'name': name, 'cat': POI_CAT[kind], 'kind': kind, 'x': x, 'z': z,
                'lat': round(lat, 7), 'lon': round(lon, 7)})

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
