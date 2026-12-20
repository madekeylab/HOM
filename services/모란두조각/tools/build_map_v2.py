"""모란두조각 게임 맵 데이터 v2: 골목 정밀화.

입력
  - OSM 원본(.osm): 도로(골목 포함)와 가게
  - Overture Maps 건물(bld.parquet): OSM 건물 + 위성 영상 기반 건물 윤곽(Google/Microsoft)
  - Overture Maps 장소(plc.parquet): 가게 이름·업종·좌표 (Meta, Foursquare 등)
처리
  1. 모든 건물 윤곽을 0.5m 격자에 그린다.
  2. 건물 사이 빈 공간의 중심선(스켈레톤)을 뽑아, OSM에 없는 골목을 '추정 골목'으로 만든다.
     - 폭 2~14m인 통로만 남기고, 짧은 곁가지는 잘라낸다.
     - 끝점은 가까운 기존 도로에 이어 붙여 길찾기 그래프에 넣는다.
  3. 가게는 OSM과 Overture를 합치고, 이름과 거리로 중복을 없앤다.

사용법 (Overture 추출은 README 참고)
  python3 build_map_v2.py moran.osm bld.parquet plc.parquet ../web/moran.json [미리보기.png]

출처: © OpenStreetMap contributors (ODbL) · Overture Maps Foundation (ODbL / CDLA-Permissive-2.0)
"""
import sys, json, math, re, hashlib
import numpy as np
import duckdb
from scipy import ndimage
from skimage.draw import polygon as draw_poly
from skimage.morphology import skeletonize
from shapely import wkt as shp_wkt
from shapely.geometry import LineString

sys.path.insert(0, __import__('os').path.dirname(__file__))
import build_map_data as v1

ORIGIN, HALF = v1.ORIGIN, v1.HALF
xy = v1.xy
RES = 0.5                      # 격자 해상도(m)
PAD = 12
N = int((HALF + PAD) * 2 / RES)


def to_px(x, z):
    return (z + HALF + PAD) / RES, (x + HALF + PAD) / RES   # row, col


def to_xz(r, c):
    return round(c * RES - HALF - PAD + RES / 2, 1), round(r * RES - HALF - PAD + RES / 2, 1)


def load_osm(src):
    """v1 변환기로 OSM 도로·가게를 읽는다 (건물은 Overture 것을 쓴다)."""
    tmp = '/tmp/_mdj_v1.json'
    v1.main(src, tmp)
    return json.load(open(tmp, encoding='utf-8'))


def load_buildings(path):
    con = duckdb.connect()
    rows = con.execute(f"select wkt, num_floors, height, src from '{path}'").fetchall()
    out = []
    for w, nf, h, src in rows:
        g = shp_wkt.loads(w)
        polys = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]
        for p in polys:
            pts = [xy(lat, lon) for lon, lat in list(p.exterior.coords)[:-1]]
            if len(pts) < 3 or not any(abs(a) < HALF and abs(b) < HALF for a, b in pts):
                continue
            lv = int(nf) if nf else (int(round(h / 3.2)) if h else 0)
            out.append({'p': pts, 'lv': lv, 'm': 0 if src == 'OpenStreetMap' else 1})
    return out


def rasterize(blds, roads):
    bmask = np.zeros((N, N), bool)
    for b in blds:
        rr, cc = zip(*[to_px(x, z) for x, z in b['p']])
        r, c = draw_poly(np.array(rr), np.array(cc), (N, N))
        bmask[r, c] = True
    rmask = np.zeros((N, N), bool)
    for rd in roads:
        half = (rd['w'] + (6 if rd['t'] in v1_big else 0)) / 2
        for (ax, az), (bx, bz) in zip(rd['p'], rd['p'][1:]):
            L = max(math.hypot(bx - ax, bz - az), .01)
            for k in range(int(L / RES) + 2):
                t = min(1, k * RES / L)
                r, c = to_px(ax + (bx - ax) * t, az + (bz - az) * t)
                rad = int(half / RES) + 1
                r0, r1 = max(0, int(r) - rad), min(N, int(r) + rad + 1)
                c0, c1 = max(0, int(c) - rad), min(N, int(c) + rad + 1)
                if r0 >= r1 or c0 >= c1:
                    continue
                yy, xx = np.ogrid[r0:r1, c0:c1]
                rmask[r0:r1, c0:c1] |= (yy - r) ** 2 + (xx - c) ** 2 <= (half / RES) ** 2
    return bmask, rmask


v1_big = {'primary', 'primary_link', 'secondary', 'trunk', 'trunk_link', 'tertiary'}
NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def alleys(bmask, rmask):
    free = ~bmask
    lim = int((HALF - 2 + PAD) / RES)
    inside = np.zeros_like(free); a, b = int(PAD / RES), N - int(PAD / RES)
    inside[a:b, a:b] = True
    dt = ndimage.distance_transform_edt(free) * RES          # 가장 가까운 건물까지 거리(m)
    skel = skeletonize(free & inside)
    near_road = ndimage.binary_dilation(rmask, iterations=int(2.5 / RES))
    cand = skel & ~near_road & (dt >= 1.0) & (dt <= 7.0)
    # 골목 끝이 도로에 닿는지 판단용: 도로 쪽으로 열린 스켈레톤 끝
    P = set(zip(*np.nonzero(cand)))
    deg = {p: sum((p[0] + dr, p[1] + dc) in P for dr, dc in NB) for p in P}
    node = {p for p, d in deg.items() if d != 2}
    # 붙어 있는 교차 픽셀은 하나의 교차점으로 묶는다
    nmask = np.zeros((N, N), bool)
    for p in node:
        nmask[p] = True
    lab, _ = ndimage.label(nmask, structure=np.ones((3, 3)))
    chains, seen = [], set()
    for p in node:
        for dr, dc in NB:
            q = (p[0] + dr, p[1] + dc)
            if q not in P or q in node or q in seen:
                continue
            path, prev, cur = [p, q], p, q
            while cur not in node:
                seen.add(cur)
                nxt = [(cur[0] + a, cur[1] + b) for a, b in NB if (cur[0] + a, cur[1] + b) in P
                       and (cur[0] + a, cur[1] + b) != prev and (cur[0] + a, cur[1] + b) not in path[-3:]]
                if not nxt:
                    break
                nxt.sort(key=lambda t: (t in node) * -1)   # 교차점 우선
                prev, cur = cur, nxt[0]
                path.append(cur)
            chains.append(path)
    # 곁가지 제거: 한쪽 끝이 막힌 짧은 사슬
    def is_end(p):
        return deg.get(p, 0) <= 1
    def touches_road(p):
        r, c = p
        rad = int(4 / RES)
        return near_road[max(0, r - rad):r + rad + 1, max(0, c - rad):c + rad + 1].any()
    out = []
    for ch in chains:
        L = len(ch) * RES
        road = [touches_road(ch[0]), touches_road(ch[-1])]
        dead = [is_end(ch[0]) and not road[0], is_end(ch[-1]) and not road[1]]
        widths = np.array([dt[p] for p in ch]) * 2
        straight = math.dist(ch[0], ch[-1]) * RES / max(L, .1)
        # 골목 판정: 폭 2.8m 이상 구간이 70% 이상, 너무 구불구불하지 않고, 도로와 이어진 것
        if (np.mean(widths >= 2.8) < .7 or straight < .6 or L < 8 or L > 120
                or (all(dead)) or (any(dead) and L < 14) or not any(road)):
            continue
        w = float(np.median(widths))
        pts = [to_xz(*p) for p in ch]
        line = LineString(pts).simplify(.7)
        ends = [int(lab[ch[0]]) if ch[0] in node else -1, int(lab[ch[-1]]) if ch[-1] in node else -1]
        out.append({'p': [tuple(map(lambda v: round(v, 1), c)) for c in line.coords], 'w': max(2.2, min(5, w)),
                    'ends': ends, 'road': road, 'c': 2 if all(road) else 1})
    return out


def attach(roads, al):
    """추정 골목을 도로 그래프에 잇는다."""
    gid = 1 + max(g for r in roads for g in r['g'])
    cluster_id = {}
    def new():
        nonlocal gid
        gid += 1
        return gid - 1
    def snap(x, z):
        """가장 가까운 도로 선분에 점을 끼워 넣고 그 그래프 id를 돌려준다."""
        best = None
        for r in roads:
            for k, ((ax, az), (bx, bz)) in enumerate(zip(r['p'], r['p'][1:])):
                dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
                t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L2))
                px, pz = ax + t * dx, az + t * dz; d = math.hypot(x - px, z - pz)
                if best is None or d < best[0]:
                    best = (d, r, k, t, (round(px, 1), round(pz, 1)))
        d, r, k, t, pt = best
        if d > 14:
            return None, None
        if t < .05:
            return r['g'][k], r['p'][k]
        if t > .95:
            return r['g'][k + 1], r['p'][k + 1]
        g = new(); r['p'].insert(k + 1, pt); r['g'].insert(k + 1, g)
        return g, pt
    made = []
    for a in al:
        p, g = list(a['p']), []
        for i in range(len(p)):
            end = i in (0, len(p) - 1)
            ci = a['ends'][0 if i == 0 else 1] if end else -1
            if end and ci >= 0:
                g.append(cluster_id.setdefault(ci, new()))
            else:
                g.append(new())
        # 양 끝을 먼저 모두 계산한 뒤에 붙인다 (앞에 점을 끼우면 뒤쪽 번호가 밀리기 때문)
        head = snap(*p[0]) if a['road'][0] else (None, None)
        tail = snap(*p[-1]) if a['road'][1] else (None, None)
        if head[0] is not None:
            p.insert(0, head[1]); g.insert(0, head[0])
        if tail[0] is not None:
            p.append(tail[1]); g.append(tail[0])
        made.append({'t': 'alley', 'w': round(a['w'], 1), 'n': '', 'p': p, 'g': g, 'c': a['c']})
    # 도로망에 닿지 않는 섬은 버린다
    adj = {}
    for r in roads + made:
        for u, v in zip(r['g'], r['g'][1:]):
            adj.setdefault(u, set()).add(v); adj.setdefault(v, set()).add(u)
    start = roads[0]['g'][0]; comp = {start}; st = [start]
    # 가장 큰 연결 요소 기준
    best = set()
    unvisited = set(adj)
    while unvisited:
        s = unvisited.pop(); comp = {s}; st = [s]
        while st:
            u = st.pop()
            for v in adj[u]:
                if v not in comp:
                    comp.add(v); st.append(v)
        unvisited -= comp
        if len(comp) > len(best):
            best = comp
    return [m for m in made if m['g'][0] in best]


def merge_shops(osm_shops, plc):
    con = duckdb.connect()
    rows = con.execute(f"select id, name, bcat, cat, confidence, lat, lon, src from '{plc}' where confidence >= 0.6 and (st is null or st = 'open')").fetchall()
    CAT = [('coffee', '카페'), ('cafe', '카페'), ('tea', '카페'), ('bakery', '베이커리'), ('dessert', '디저트'), ('ice_cream', '디저트'),
           ('pizza', '식당'), ('restaurant', '식당'), ('eatery', '식당'), ('fast_food', '간식'), ('movie', '영화관'),
           ('flower', '소품'), ('gift', '소품'), ('market', '시장'), ('clothing', '패션'), ('beauty_store', '뷰티'), ('cosmetic', '뷰티')]
    BAD = ('bar', 'pub', 'club', 'karaoke', 'massage', 'hotel', 'motel', 'adult', 'liquor', 'night')
    # 메이드키: 모란한조각(madekeylab/meta)과 같은 좌표·id. 서버와 방문 기록을 주고받는다.
    shops = [{'sid': 'maidkey', 'name': '메이드키', 'cat': '공방', 'kind': 'craft', 'lat': 37.4308875, 'lon': 127.131921875,
              'desc': '내 사진으로 나만의 조각 카드를 만드는 곳', 'src': 'own'}]
    shops[0]['x'], shops[0]['z'] = xy(shops[0]['lat'], shops[0]['lon'])
    shops += [dict(s, src='osm') for s in osm_shops]
    norm = lambda s: re.sub(r'[\s()\-·.]|모란점|성남점', '', s.lower())
    for ovid, name, bcat, cat, conf, lat, lon, src in rows:
        key = f'{bcat} {cat}'
        if not name or any(b in key for b in BAD) or any(s in name for s in v1.SKIP_NAME):
            continue
        k = next((v for c, v in CAT if c in key), None)
        if not k:
            continue
        x, z = xy(lat, lon)
        if abs(x) > HALF - 4 or abs(z) > HALF - 4:
            continue
        if any((norm(s['name']) == norm(name) and math.hypot(s['x'] - x, s['z'] - z) < 80)
               or math.hypot(s['x'] - x, s['z'] - z) < 2 for s in shops):
            continue
        shops.append({'name': name, 'cat': k, 'kind': cat, 'x': x, 'z': z, 'lat': round(lat, 7), 'lon': round(lon, 7), 'src': 'ovt', 'ovid': ovid or ''})
    # 영구 id: 지도를 다시 만들어도 도장·코스·공유 링크가 깨지지 않게 순서가 아니라 내용으로 정한다
    #   메이드키 'maidkey' · Overture 'v' + 장소 id 앞 12자리 · OSM 'p' + (이름, 약 10m 격자) 해시
    used = set()
    for s in shops:
        if s.get('sid') == 'maidkey':
            sid_ = 'maidkey'
        elif s.get('ovid'):
            sid_ = 'v' + re.sub(r'[^0-9a-z]', '', s.pop('ovid').lower())[:12]
        else:
            key = f"{norm(s['name'])}|{round(s['lat'], 4)}|{round(s['lon'], 4)}"
            sid_ = 'p' + hashlib.sha1(key.encode()).hexdigest()[:10]
        while sid_ in used:
            sid_ += 'x'
        used.add(sid_)
        s['id'] = sid_
        s.pop('sid', None)
        s['d'] = s.pop('src', 'osm')
    return shops


def legacy_map(old_path, shops):
    """예전 순서 id(s0, s12…)를 새 영구 id로 옮기는 표. 예전 공유 링크와 저장된 도장을 살린다."""
    try:
        old = json.load(open(old_path, encoding='utf-8'))
    except (OSError, ValueError):
        return {}
    if 'legacy' in old:  # 이미 영구 id로 만든 파일이면 예전 표를 그대로 이어 쓴다
        return old['legacy']
    out = {}
    for o in old.get('shops', []):
        if not re.fullmatch(r's\d+', o.get('id', '')):
            continue
        best = min(shops, key=lambda s: (s['name'] != o['name'], math.hypot(s['x'] - o['x'], s['z'] - o['z'])))
        if best['name'] == o['name'] or math.hypot(best['x'] - o['x'], best['z'] - o['z']) < 3:
            out[o['id']] = best['id']
    return out


def preview(path, bmask, rmask, al, shops):
    from PIL import Image, ImageDraw
    img = np.zeros((N, N, 3), np.uint8); img[:] = (143, 191, 99)
    img[rmask] = (200, 192, 180); img[bmask] = (236, 226, 208)
    im = Image.fromarray(img); d = ImageDraw.Draw(im)
    for a in al:
        d.line([to_px(x, z)[::-1] for x, z in a['p']], fill=(240, 120, 90), width=3)
    for s in shops:
        c, r = to_px(s['x'], s['z'])[::-1]; d.ellipse([c - 4, r - 4, c + 4, r + 4], fill=(60, 60, 200))
    im.save(path)


def main(osm, bld, plc, dst, png=None):
    base = load_osm(osm)
    blds = load_buildings(bld)
    bmask, rmask = rasterize(blds, base['roads'])
    al = alleys(bmask, rmask)
    made = attach(base['roads'], al)
    shops = merge_shops(base['shops'], plc)
    legacy = legacy_map(dst, shops)
    out = dict(base, buildings=blds, roads=base['roads'] + made, shops=shops, legacy=legacy,
               attribution='© OpenStreetMap contributors (ODbL) · Overture Maps Foundation')
    json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"buildings {len(blds)} (위성 기반 {sum(b['m'] for b in blds)}), OSM roads {len(base['roads'])}, 추정 골목 {len(made)} "
          f"({sum(LineString(m['p']).length for m in made):.0f}m), shops {len(shops)}")
    if png:
        preview(png, bmask, rmask, made, shops)


if __name__ == '__main__':
    main(*sys.argv[1:])
