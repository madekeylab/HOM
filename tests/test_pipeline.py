"""python tests/test_pipeline.py  (geopandas, shapely, pyproj 필요)
1) GLB 건물 외피가 원본 외곽선과 일치하는지  2) 가로 소품이 차로를 막지 않는지  3) GIS건물통합정보 SHP 교체 경로(합성 SHP)"""
import json, pathlib, shutil, struct, subprocess, sys, tempfile
import numpy as np, shapely
from shapely.geometry import Polygon, box
from shapely.strtree import STRtree
ROOT = pathlib.Path(__file__).resolve().parents[1]; P = ROOT/'data/processed'; bad = 0
def check(ok, name, info=''):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ')+name, info, flush=True)
W = json.loads((P/'world.json').read_text())
F = [Polygon(np.array(b[1]).reshape(-1, 2)) for b in W['buildings']]

def glb(path):
    b = path.read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); d = b[28+n:]; out = []
    T = {5126: 'f4', 5122: 'i2', 5123: 'u2', 5120: 'i1', 5121: 'u1'}; D = {5122: 32767, 5123: 65535, 5120: 127, 5121: 255, 5126: 1}
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        for pr in j['meshes'][nd['mesh']]['primitives']:
            a = j['accessors'][pr['attributes']['POSITION']]; v = j['bufferViews'][a['bufferView']]; st = v.get('byteStride', 0); t = np.dtype('<'+T[a['componentType']]); st = st or t.itemsize*3
            o = v.get('byteOffset', 0)+a.get('byteOffset', 0); m = np.ndarray((a['count'], 3), t, d, o, (st, t.itemsize)).astype(float)
            if a.get('normalized'): m /= D[a['componentType']]
            out.append(m*np.array(nd.get('scale', [1, 1, 1]))+np.array(nd.get('translation', [0, 0, 0])))
    return np.concatenate(out)
V = np.concatenate([glb(f) for f in sorted((ROOT/'assets/models/districts').glob('*_*.glb')) if f.name[0].isdigit()])
pts = shapely.points(V[:, 0], -V[:, 2]); tree = STRtree(F); _, d = tree.query_nearest(pts, return_distance=True, all_matches=False)
check(d.max() < .05, 'GLB 외피가 외곽선 밖으로 나가지 않음', f'정점 {len(V):,}개, 최대 돌출 {d.max()*100:.1f}cm, 5cm 초과 {int((d > .05).sum())}개')
low = V[V[:, 1] < 1.5]; lt = STRtree(shapely.points(low[:, 0], -low[:, 2])); F = [f.simplify(.02) for f in F]; c = np.array([p for f in F for p in f.exterior.coords[:-1]]); _, e = lt.query_nearest(shapely.points(c), return_distance=True, all_matches=False)
check(e.max() < 1, '원본 모서리마다 GLB 벽이 있음', f'모서리 {len(c):,}개, 중앙값 {np.median(e)*100:.1f}cm, 99% {np.quantile(e, .99)*100:.1f}cm, 최대 {e.max()*100:.0f}cm (모서리는 외곽선 안쪽으로 둥글림)')

T = json.loads((P/'tiles.json').read_text()); roads = STRtree(R := [shapely.LineString(np.array(r[2]).reshape(-1, 2)).buffer(r[1]/2-.3) for r in W['roads'] if r[0] not in ('footway', 'path', 'steps', 'pedestrian') and r[1] > 1])
props = {}
for k, t in T['tiles'].items():
    raw = np.frombuffer((P/'tiles'/f'{k}.bin').read_bytes(), '<f4').reshape(-1, T['stride']) if (P/'tiles'/f'{k}.bin').exists() else np.zeros((0, 12))
    for name, (o, n) in {a: (b[0], b[1]) for a, b in (t.get('inst') or t.get('modules') or {}).items()}.items(): props.setdefault(name, []).append(raw[o//T['stride']:o//T['stride']+n])
street = ['tree_a', 'tree_b', 'tree_c', 'tree_d', 'bush', 'planter', 'planter_long', 'bench', 'lamp', 'pole', 'mailbox', 'aboard', 'crates', 'bicycle']; tot = hit = 0; which = {}
for n in street:
    for a in props.get(n, []):
        g = a[a[:, 1] < 1]; q = shapely.points(g[:, 0], -g[:, 2]); h = len(set(roads.query(q, 'within')[0])); tot += len(g); hit += h; which[n] = which.get(n, 0)+h
check(tot > 0 and hit == 0, '나무·가로등·소품이 차로/골목 폭 안에 없음', f'{tot:,}개 중 {hit}개 { {k: v for k, v in which.items() if v} }')

# 합성 SHP: 실제 자료가 아니라 교체 경로를 확인하는 시험용 사각형. 임시 폴더에서만 실행한다.
raw = ROOT/'data/raw'
if (raw/'osm_moran.json').exists():
    import geopandas as gpd
    with tempfile.TemporaryDirectory() as td:
        t = pathlib.Path(td); shutil.copytree(ROOT/'tools/gis', t/'tools/gis'); (t/'data/raw/gis').mkdir(parents=True); (t/'data/processed').mkdir(); shutil.copy(ROOT/'data/shops.seed.json', t/'data')
        for f in ('fetched.json', 'osm_moran.json', 'overture_building.json', 'overture_place.json'): shutil.copy(raw/f, t/'data/raw')
        ox, oy = 211675.99612219483, 536841.7468836785; g = [box(ox+x, oy+y, ox+x+11, oy+y+9) for x in range(-180, 180, 24) for y in range(-180, 180, 22)]
        d = gpd.GeoDataFrame({'A1': [f'TEST{i:05d}' for i in range(len(g))], 'A16': [10.5]*len(g), 'A24': ['시험동']*len(g), 'A26': [3]*len(g), 'A27': [1]*len(g)}, geometry=g, crs=5186).to_crs(5174); d.to_file(t/'data/raw/gis/test.shp', encoding='cp949')
        r = subprocess.run([sys.executable, str(t/'tools/gis/build_spatial.py')], capture_output=True, text=True); ok = r.returncode == 0; w = json.loads((t/'data/processed/world.json').read_text()) if ok else {}
        b = {x[0]: x for x in w.get('buildings', [])}; e = [Polygon(np.array(b['gis-'+i][1]).reshape(-1, 2)).symmetric_difference(shapely.transform(q, lambda a: a-[ox, oy])).area for i, q in zip(d['A1'], g) if 'gis-'+i in b]
        check(ok and w['official'] and len(e) > 0, 'SHP가 있으면 공공 외곽선으로 교체', r.stderr[-400:] if not ok else f'{len(e)}/{len(g)}동, 층수·지하·이름 {list(b.values())[0][2:4]} {list(b.values())[0][7]}')
        if e: check(max(e) < 1, 'EPSG:5174 SHP 좌표 변환', f'외곽선 어긋남 면적 최대 {max(e):.3f}㎡ / 99㎡')
else: print('SKIP SHP 교체 시험: data/raw 가 없음 (fetch_open_data.py 먼저 실행)')
sys.exit(bad > 0)
