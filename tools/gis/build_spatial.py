"""원본 GIS → 게임 공간 데이터(geometry / navigation 분리).
건물 우선순위: data/raw/gis/*.shp (국토부 GIS건물통합정보) > Overture(OSM + 위성추출 외곽선)
좌표: 원본 CRS → EPSG:5186(중부원점 2010) → 기준점 원점의 로컬 미터(동 E, 북 N). 위치 이동·회전·확대 없음.
사용: python tools/gis/build_spatial.py [--shp 파일] [--core 200] [--radius 600]
"""
import argparse, collections, hashlib, json, math, pathlib, re, statistics, warnings
import numpy as np, shapely
from PIL import Image, ImageDraw
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import nearest_points, unary_union
warnings.filterwarnings('ignore')
ROOT = pathlib.Path(__file__).resolve().parents[2]; RAW = ROOT/'data/raw'; OUT = ROOT/'data/processed'
LAT0, LNG0 = 37.4308875, 127.131921875
TF = Transformer.from_crs(4326, 5186, always_xy=True)
OX, OY = TF.transform(LNG0, LAT0)
J = lambda v: json.loads(v) if isinstance(v, str) else v
def to_local(g):  # WGS84 → 로컬 m
    def f(a): x, y = TF.transform(a[:, 0], a[:, 1]); return np.c_[x-OX, y-OY]
    return shapely.transform(shapely.force_2d(g), f)
def to_wgs(g):
    def f(a): x, y = TF.transform(a[:, 0]+OX, a[:, 1]+OY, direction='INVERSE'); return np.c_[x, y]
    return shapely.transform(g, f)
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
h01 = lambda s, k='': int(hashlib.md5((s+k).encode()).hexdigest()[:8], 16)/0xffffffff
r2 = lambda pts: [[round(x, 2), round(y, 2)] for x, y in pts]

ap = argparse.ArgumentParser(); ap.add_argument('--shp'); ap.add_argument('--core', type=float, default=200); ap.add_argument('--radius', type=float, default=600)
A = ap.parse_args(); R = A.radius; HALF = R+20
fetched = json.loads((RAW/'fetched.json').read_text())
osm = json.loads((RAW/'osm_moran.json').read_text())['elements']
report = {'rejected': collections.Counter()}

# ---------------------------------------------------------------- 건물
def load_shp(path):
    """GIS건물통합정보. 열 이름은 배포판마다 달라서 후보 목록에서 찾는다."""
    import geopandas as gpd
    for enc in ('cp949', 'utf-8'):
        try: d = gpd.read_file(path, encoding=enc); break
        except UnicodeDecodeError: continue
    if d.crs is None: raise SystemExit(f'{path}: .prj 가 없어 CRS를 확인할 수 없습니다. 추측으로 변환하지 않습니다.')
    print('SHP', path, len(d), 'CRS', d.crs.to_string(), list(d.columns))
    up = {c.upper(): c for c in d.columns}
    pick = lambda *n: next((up[x] for x in n if x in up), None)
    cid = pick('GIS_IDNTFC', 'GIS건물통합식별번호', 'UFID', 'BD_MGT_SN', 'A1', 'A0'); cfl = pick('GRND_FLR', 'GRO_FLO_CO', '지상층수', 'A26')
    cug = pick('UGRND_FLR', 'UND_FLO_CO', '지하층수', 'A27'); chh = pick('HEIGHT', 'BULD_HG', '높이', 'A16'); cnm = pick('BLD_NM', 'BULD_NM', '건물명', 'A24')
    print('  열 매핑', dict(id=cid, floors=cfl, basement=cug, height=chh, name=cnm))
    d = d.to_crs(5186); out = []
    num = lambda v: float(v) if v not in (None, '') and str(v) not in ('nan', '0', '0.0') else None
    for i, r in d.iterrows():
        g = shapely.transform(shapely.force_2d(r.geometry), lambda a: a-[OX, OY]) if r.geometry is not None else None
        if g is None or g.distance(Point(0, 0)) > R: continue
        s = lambda c: num(r[c]) if c else None
        fid = str(r[cid]) if cid and str(r[cid]) not in ('nan', 'None', '') else hashlib.md5(g.wkb).hexdigest()[:10]
        out.append(dict(id='gis-'+fid, g=g, floors=s(cfl), basement=s(cug), height=s(chh), name=(r[cnm] if cnm and isinstance(r[cnm], str) else None),
                        cls=None, source='GIS건물통합정보'))
    return out, str(d.crs)
def load_overture():
    out = []
    for b in json.loads((RAW/'overture_building.json').read_text()):
        s = J(b['sources'])[0]; o = s['dataset'] == 'OpenStreetMap'
        out.append(dict(id=('osm-'+s['record_id'].split('@')[0]) if o else 'sat-'+b['id'][:13], g=to_local(shape(J(b['gj']))), floors=b['num_floors'], basement=b['num_floors_underground'],
                        height=b['height'], name=(J(b['names']) or {}).get('primary'), cls=b['class'] or b['subtype'], source='OpenStreetMap' if o else 'East-Asia-Buildings(위성추출)'))
    return out, 'EPSG:4326'
shps = [A.shp] if A.shp else sorted(map(str, (RAW/'gis').glob('*.shp')))
raw = []
for s in shps: raw += load_shp(s)[0]
official = bool(raw)
if not raw: raw, _ = load_overture()
B, seen = [], set()
for b in raw:
    g = shapely.make_valid(b['g']); ps = polys(g)
    if g.centroid.distance(Point(0, 0)) > R: continue
    if not ps: report['rejected']['면 아님'] += 1; continue
    for k, p in enumerate(sorted(ps, key=lambda p: -p.area)):
        if p.area < 9: report['rejected']['9㎡ 미만'] += 1; continue
        i = b['id'] + (f'.{k}' if k else '')
        if i in seen: report['rejected']['ID 중복'] += 1; continue
        seen.add(i); B.append({**b, 'id': i, 'g': shapely.set_precision(p, 0.01) if p.is_valid else p})
B = [b for b in B if b['g'].geom_type == 'Polygon' and not b['g'].is_empty]
# 겹침: 같은 자리를 두 번 그린 폴리곤만 제거(위성추출본을 양보). 일부만 겹치면 그대로 두고 기록.
tree = STRtree([b['g'] for b in B]); drop = set()
for i, j in zip(*tree.query([b['g'] for b in B], 'intersects')):
    if i >= j or i in drop or j in drop: continue
    a = B[i]['g'].intersection(B[j]['g']).area
    if a > .35*min(B[i]['g'].area, B[j]['g'].area):
        lose = i if (B[i]['source'].startswith('East') and not B[j]['source'].startswith('East')) or (B[i]['source'] == B[j]['source'] and B[i]['g'].area < B[j]['g'].area) else j
        drop.add(lose); report['rejected']['중복 폴리곤'] += 1
    elif a > 1: report['partial_overlaps'] = report.get('partial_overlaps', 0)+1
B = [b for i, b in enumerate(B) if i not in drop]; B.sort(key=lambda b: b['g'].centroid.distance(Point(0, 0)))

# ---------------------------------------------------------------- 공개 POI(가게)
SHOPS = json.loads((ROOT/'data/shops.seed.json').read_text())
tree = STRtree([b['g'] for b in B])

# ---------------------------------------------------------------- 도로
KIND = {'motorway': ('car', 14), 'motorway_link': ('car', 7), 'trunk': ('car', 14), 'trunk_link': ('car', 7), 'primary': ('major', 13), 'primary_link': ('major', 6.5),
        'secondary': ('major', 11), 'secondary_link': ('major', 6), 'tertiary': ('major', 9), 'residential': ('alley', 6.5), 'service': ('alley', 4.5), 'pedestrian': ('alley', 5),
        'living_street': ('alley', 5), 'track': ('path', 2.5), 'footway': ('path', 2.2), 'path': ('path', 1.6), 'steps': ('path', 2.0), 'cycleway': ('path', 2.4)}
disc = Point(0, 0).buffer(R, 64); roads = []; nodekey = lambda p: (round(p[0], 2), round(p[1], 2))
big = [b['g'] for b in B]
def clear(line):   # 도로 중심선 양옆 건물까지의 실제 간격으로 골목 폭을 추정
    s = {1: [], -1: []}; n = max(2, int(line.length/5))
    for i in range(n+1):
        t = min(line.length-.01, max(.01, line.length*i/n)); p = line.interpolate(t); q = line.interpolate(min(line.length, t+.1)); o = line.interpolate(max(0, t-.1))
        dx, dy = q.x-o.x, q.y-o.y; L = math.hypot(dx, dy) or 1
        for sd in (1, -1):
            ray = LineString([p, (p.x-dy/L*14*sd, p.y+dx/L*14*sd)])
            ds = [ray.intersection(big[k]).distance(p) for k in tree.query(ray, 'intersects')]
            if ds and min(ds) > .3: s[sd].append(min(ds))
    m = [statistics.quantiles(v, n=5)[0] if len(v) > 1 else v[0] for v in s.values() if v]
    return min(m) if m else None
for e in osm:
    t = e.get('tags', {}); hw = t.get('highway')
    if e['type'] != 'way' or hw not in KIND: continue
    kind, w = KIND[hw]; est = True; g = to_local(LineString([(p['lon'], p['lat']) for p in e['geometry']]))
    if not g.intersects(disc): continue
    if t.get('tunnel') in ('yes', 'building_passage') and kind != 'alley': continue
    try: w = float(re.match(r'[\d.]+', t['width'])[0]); est = False
    except (KeyError, TypeError):
        if t.get('lanes', '').isdigit() and kind in ('car', 'major'): w = max(w*.5, int(t['lanes'])*3.2)
        if kind == 'alley':
            c = clear(g)
            if c: w = min(max(3.0, 2*c-.8), w+1.5)
    roads.append(dict(id=f"osm-w{e['id']}", kind=kind, cls=hw, name=t.get('name'), width=round(w, 2), widthEstimated=est, oneway=t.get('oneway') == 'yes', bridge=t.get('bridge') == 'yes', g=g))
bu = unary_union(big); bbuf = bu.buffer(.05)
cap = lambda g, w: g.buffer(w/2, cap_style='round', join_style='round', quad_segs=5)
mk = lambda k: unary_union([cap(r['g'], r['width']) for r in roads if r['kind'] == k]).intersection(disc)
P_car, P_major, P_alley, P_path = (mk(k) for k in ('car', 'major', 'alley', 'path'))
P_major = unary_union([P_major, P_car])
side = unary_union([cap(r['g'], r['width']+6) for r in roads if r['kind'] == 'major']).intersection(disc)
smooth = lambda g, d: g.buffer(d, quad_segs=4).buffer(-2*d, quad_segs=4).buffer(d, quad_segs=4)
major = smooth(P_major, 1.2).difference(bbuf); alley = P_alley.buffer(1).buffer(-1).difference(major).difference(bbuf)
sidewalk = side.difference(major).difference(alley).difference(bbuf)
path = P_path.difference(unary_union([major, alley, sidewalk])).difference(bbuf)
paved = unary_union([major, alley, sidewalk, path])
green, water, rail = [], [], []
for e in osm:
    t = e.get('tags', {})
    if e['type'] != 'way' or 'geometry' not in e: continue
    pts = [(p['lon'], p['lat']) for p in e['geometry']]
    closed = len(pts) > 3 and pts[0] == pts[-1]
    if closed and (t.get('leisure') in ('park', 'garden', 'pitch', 'playground', 'golf_course') or t.get('landuse') in ('grass', 'forest', 'recreation_ground', 'cemetery') or t.get('natural') in ('wood', 'scrub', 'grassland')):
        green.append(to_local(Polygon(pts)).buffer(0))
    if closed and (t.get('natural') == 'water' or t.get('landuse') == 'reservoir'): water.append(to_local(Polygon(pts)).buffer(0))
    if t.get('waterway') in ('river', 'stream', 'canal') and t.get('tunnel') not in ('yes', 'culvert'): water.append(to_local(LineString(pts)).buffer({'river': 12, 'stream': 5}.get(t['waterway'], 4)))
water = unary_union(water).intersection(disc).difference(paved).difference(bbuf) if water else Polygon()
green = unary_union(green).intersection(disc).difference(paved).difference(bbuf).difference(water) if green else Polygon()
lot = disc.difference(unary_union([paved, green, water])).difference(bu.buffer(-.4))

# ---------------------------------------------------------------- 가게 ↔ 건물 ↔ 출입구(추정)
walk_lines = [r for r in roads if r['kind'] != 'car']; wl_tree = STRtree([r['g'] for r in walk_lines])
def road_near(p, n=6):
    ks = sorted(wl_tree.query(p.buffer(60)), key=lambda k: walk_lines[k]['g'].distance(p)); return [walk_lines[k] for k in ks[:n]]
def entrance(b, hint):
    """가게 좌표에서 가깝고, 길까지 다른 건물을 지나지 않는 외벽 지점."""
    best = None; ring = b['g'].exterior; oth = [big[k] for k in tree.query(b['g'].buffer(40)) if B[k]['id'] != b['id']]
    for d in np.arange(.5, ring.length, .5):
        p = ring.interpolate(d)
        for r in road_near(p, 3):
            q = nearest_points(r['g'], p)[0]; seg = LineString([p, q])
            if seg.length > 40: continue
            if seg.intersection(b['g'].buffer(-.05)).length > .05 or any(seg.intersects(o) for o in oth): continue
            c = seg.length*1.0+p.distance(hint)*.8
            if best is None or c < best[0]: best = (c, p, q, r)
    return best
shops, ents = [], []; poi_floor = collections.defaultdict(int)
for s in SHOPS:
    p = to_local(Point(s['lng'], s['lat'])); key = s.get('sameBuildingAs')
    if key: b = next(B[k] for k in range(len(B)) if B[k]['id'] == next(x for x in shops if x['id'] == key)['buildingId'])
    else: b = min(B, key=lambda b: b['g'].distance(p))
    dist = b['g'].distance(p)
    if dist > 15: print('  ! 건물 없음', s['name'], round(dist, 1)); continue
    en = entrance(b, p)
    if not en: print('  ! 출입구 경로 없음', s['name']); continue
    poi_floor[b['id']] = max(poi_floor[b['id']], s['floor'] or 1); poi_floor[b['id']+'#n'] += 1
    eid = 'ent-'+s['id']; ll = to_wgs(en[1])
    shops.append({**{k: v for k, v in s.items() if k != 'sameBuildingAs'}, 'buildingId': b['id'], 'entranceId': eid, 'poiToBuildingM': round(dist, 1),
                  'e': round(en[1].x, 2), 'n': round(en[1].y, 2), 'entrance': [round(ll.x, 7), round(ll.y, 7)]})
    ents.append(dict(id=eid, building=b['id'], floor=s['floor'], g=en[1], road=en[3]['id'], estimated=True, basis='공개 POI 좌표에서 가장 가까운, 길과 막힘없이 이어지는 외벽'))

# ---------------------------------------------------------------- 층·높이
for b in B:
    a = b['g'].area; hgt = b['height'] and float(b['height']); fl = b['floors'] and int(float(b['floors'])); d = b['g'].distance(major)
    b['heightSource'] = 'measured' if (hgt or fl) else 'estimated'
    if fl and not hgt: hgt = fl*3.2+.6
    if hgt and not fl: fl = max(1, round(hgt/3.4))
    if not fl:   # 추정: 면적·용도·대로변 여부. 같은 ID는 항상 같은 값
        u = h01(b['id'], 'f')
        if b['cls'] == 'apartments': fl = 12 if a > 350 else 5
        elif a < 30: fl = 1
        elif a < 60: fl = 1+(u > .45)
        elif d < 14 and a > 180: fl = 5+int(u*4)
        elif a < 130: fl = 2+(u > .4)
        else: fl = 3+(u > .45)+(u > .85)
        if b['cls'] == 'house': fl = min(fl, 3)
        if b['cls'] in ('roof', 'greenhouse', 'parking'): fl = 1
        if poi_floor[b['id']] > fl: fl = poi_floor[b['id']]; b['heightSource'] = 'estimated(공개 POI 최소층 반영)'
        hgt = fl*3.1+.6
    b['fl'], b['hgt'] = fl, round(float(hgt), 2); b['bs'] = int(float(b['basement'])) if b['basement'] else 0

# ---------------------------------------------------------------- 보행 네트워크: 실제 교차점(OSM 공유 노드)만 연결
nodes, idx, edges = [], {}, []
def nid(p):
    k = nodekey(p)
    if k not in idx: idx[k] = len(nodes); nodes.append(k)
    return idx[k]
blocked = 0
for r in walk_lines:
    c = list(r['g'].coords)
    for a, b_ in zip(c, c[1:]):
        s = LineString([a, b_]); 
        if s.length < .02 or not s.intersects(disc): continue
        cut = sum(s.intersection(big[k]).length for k in tree.query(s, 'intersects'))
        if cut > .3: blocked += 1; continue        # 데이터상 건물을 관통하는 구간은 안내에서 제외
        edges.append([nid(a), nid(b_), round(s.length, 2), {'major': 1, 'alley': 0, 'path': 2}[r['kind']]])
report['route_edges_blocked_by_buildings'] = blocked

# ---------------------------------------------------------------- 보행 마스크 0=막힘 1=차도·골목(z0) 2=보도·대지(z.12)
PX = .5; N_ = int(2*HALF/PX); im = Image.new('L', (N_, N_), 0); dr = ImageDraw.Draw(im)
def fill(g, v):
    for p in polys(g):
        dr.polygon([((x+HALF)/PX, (HALF-y)/PX) for x, y in p.exterior.coords], fill=v)
        for i in p.interiors:
            if v: hole.append((i, v))
hole = []
def paint(g, v):
    global im, dr
    m = Image.new('1', (N_, N_), 0); d = ImageDraw.Draw(m)
    for p in polys(g):
        d.polygon([((x+HALF)/PX, (HALF-y)/PX) for x, y in p.exterior.coords], fill=1)
    for p in polys(g):
        for i in p.interiors: d.polygon([((x+HALF)/PX, (HALF-y)/PX) for x, y in i.coords], fill=0)
    # 내부 구멍 안에 있는 다른 면을 되살린다
    for p in polys(g):
        d.polygon([((x+HALF)/PX, (HALF-y)/PX) for x, y in p.exterior.coords], fill=1) if not p.interiors else None
    a = np.array(im); a[np.array(m)] = v; im = Image.fromarray(a); dr = ImageDraw.Draw(im)
near = unary_union([alley, sidewalk, path]).buffer(1.2)
paint(near.intersection(lot), 2); paint(sidewalk, 2); paint(green.intersection(disc.buffer(-3)), 2); paint(major.difference(P_car.buffer(.5)), 1); paint(alley, 1); paint(path, 2)
for e in ents: paint(LineString([e['g'], nearest_points(min(walk_lines, key=lambda r: r['g'].distance(e['g']))['g'], e['g'])[0]]).buffer(1.1).difference(paved), 2)
paint(bu.buffer(.35, join_style='mitre'), 0)
im.save(OUT/'walk.png', optimize=True)

# ---------------------------------------------------------------- 저장
fc = lambda fs: json.dumps({'type': 'FeatureCollection', 'crs_note': 'WGS84 (EPSG:4326)', 'features': fs}, ensure_ascii=False, separators=(',', ':'))
ft = lambda g, i, **p: {'type': 'Feature', 'id': i, 'properties': p, 'geometry': json.loads(shapely.to_geojson(shapely.set_precision(to_wgs(g), 1e-8, mode='pointwise')))}
(OUT/'buildings.geojson').write_text(fc([ft(b['g'], b['id'], name=b['name'], floors=b['fl'], basement=b['bs'], height=b['hgt'], heightSource=b['heightSource'], source=b['source'], cls=b['cls'],
      areaM2=round(b['g'].area, 1), footprint='surveyed' if official else ('mapped' if b['source'] == 'OpenStreetMap' else 'satellite-derived')) for b in B]))
(OUT/'roads.geojson').write_text(fc([ft(r['g'], r['id'], **{k: r[k] for k in ('kind', 'cls', 'name', 'width', 'widthEstimated', 'oneway', 'bridge')}) for r in roads]))
(OUT/'entrances.geojson').write_text(fc([ft(e['g'], e['id'], building=e['building'], floor=e['floor'], road=e['road'], estimated=True, basis=e['basis']) for e in ents]))
def ringset(g, tol=.03):
    return [[r2(shapely.simplify(p, tol).exterior.coords)[:-1]]+[r2(i.coords)[:-1] for i in shapely.simplify(p, tol).interiors] for p in polys(g) if p.area > .4]
json.dump({'half': HALF, 'radius': R, 'core': A.core, 'official': official,
    'buildings': [dict(id=b['id'], p=r2(b['g'].exterior.coords)[:-1], holes=[r2(i.coords)[:-1] for i in b['g'].interiors], f=b['fl'], b=b['bs'], h=b['hgt'], est=b['heightSource'] != 'measured',
                       src=b['source'][:3], cls=b['cls'], name=b['name'], shops=[s['id'] for s in shops if s['buildingId'] == b['id']]) for b in B],
    'ground': {k: ringset(g) for k, g in dict(major=major, alley=alley, sidewalk=sidewalk, path=path, green=green, water=water, lot=lot).items()},
    'roads': [dict(id=r['id'], k=r['kind'], c=r['cls'], w=r['width'], p=r2(r['g'].coords)) for r in roads],
    'crossings': [r2([to_local(Point(e['lon'], e['lat'])).coords[0]])[0] for e in osm if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'crossing']},
    open(ROOT/'data/raw/world_build.json', 'w'), ensure_ascii=False, separators=(',', ':'))    # Blender 입력(중간 산출물)
json.dump({'center': [LAT0, LNG0], 'half': HALF, 'radius': R, 'core': A.core, 'official': official, 'px': PX, 'size': N_,
    'buildings': [[b['id'], [c for p in r2(b['g'].exterior.coords)[:-1] for c in p], b['fl'], b['bs'], b['hgt'], int(b['heightSource'] != 'measured'), b['source'][:3], b['name'] or ''] for b in B],
    'graph': {'n': [c for p in nodes for c in p], 'e': edges},
    'roads': [[r['kind'], r['width'], [c for p in r2(r['g'].coords) for c in p], r['name'] or ''] for r in roads]},
    open(OUT/'world.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(shops, open(OUT/'shops.json', 'w'), ensure_ascii=False, indent=1)
# ---------------------------------------------------------------- 검증
pts = np.random.default_rng(1).uniform(-R, R, (2000, 2)); ll = np.c_[TF.transform(pts[:, 0]+OX, pts[:, 1]+OY, direction='INVERSE')]
bk = np.c_[TF.transform(ll[:, 0], ll[:, 1])]-[OX, OY]; err = np.hypot(*(bk-pts).T).max()
cnt = lambda f: collections.Counter(f(b) for b in B)
report.update(rejected=dict(report['rejected']), buildings=len(B), sources=dict(cnt(lambda b: b['source'])), height=dict(cnt(lambda b: b['heightSource'])), roads=len(roads), road_width_estimated=sum(r['widthEstimated'] for r in roads),
    graph_nodes=len(nodes), graph_edges=len(edges), shops=len(shops), roundtrip_max_error_m=float(err), origin_epsg5186=[OX, OY],
    core=dict(radius=A.core, buildings=sum(b['g'].centroid.distance(Point(0, 0)) < A.core for b in B)))
(OUT/'spatial-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1)); print(json.dumps(report, ensure_ascii=False, indent=1))
(ROOT/'data/provenance.json').write_text(json.dumps({'layers': [
  dict(layer='buildings', used=official, name='국토교통부 GIS건물통합정보', license='공공누리(배포처 조건 확인)', note='SHP를 data/raw/gis/ 에 넣고 build_spatial.py 를 실행하면 자동 교체. 현재 '+('적용됨' if official else '미적용(파일 미확보)')),
  dict(layer='buildings', used=not official, name='OpenStreetMap (Overture Maps 경유)', release=fetched['overture_release'], acquired=fetched['date'], license='ODbL 1.0', crs='EPSG:4326', estimated=['층·높이 대부분']),
  dict(layer='buildings', used=not official, name='East Asian Buildings (doi:10.5281/zenodo.8174931, Overture 경유)', acquired=fetched['date'], license='원저작물·Overture 고지 참조(CC BY 4.0 표기 확인 필요)', crs='EPSG:4326', estimated=['외곽선(위성영상 자동추출: 형태가 단순화되고 누락 건물이 있음)', '층', '높이']),
  dict(layer='roads', used=True, name='OpenStreetMap', acquired=fetched['date'], license='ODbL 1.0', crs='EPSG:4326', estimated=['도로 폭: width 태그가 없으면 양옆 건물 간격·도로 등급으로 추정', '보도 경계']),
  dict(layer='shops', used=True, name='Overture Places', release=fetched['overture_release'], acquired=fetched['date'], license='CDLA-Permissive-2.0', crs='EPSG:4326', estimated=['건물 연결', '출입구'], note='현장 확인 전')],
  'processing': 'EPSG:4326 → EPSG:5186 → 기준점 원점 로컬 m. 이동·회전·축척 보정 없음', 'limits': '좌표 왕복 오차는 변환 계산만의 오차이며 원본 측량·위성 추출 오차(수 m 가능)와 별개'}, ensure_ascii=False, indent=1))
