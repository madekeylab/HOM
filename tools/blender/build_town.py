"""실제 외곽선 → 미니어처 마을. 입력 data/raw/world_build.json, 출력 assets/models/**, data/processed/{tiles,asset-manifest}.json, .blend
원칙: 외벽·난간·창턱은 모두 원본 외곽선 안쪽(외곽선 = 난간 바깥선). 어닝만 지상 2.3m 위에서 길 쪽으로 최대 .85m 나온다.
사용: python tools/blender/build_town.py"""
import hashlib, json, math, os, pathlib, random, sys, time
import bpy, numpy as np, shapely
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(__file__)); import kit; from kit import Kit, lin
ROOT = pathlib.Path(__file__).resolve().parents[2]; MOD = ROOT/'assets/models'; PRO = ROOT/'data/processed'
W = json.loads((ROOT/'data/raw/world_build.json').read_text()); SHOPS = {s['id']: s for s in json.loads((PRO/'shops.json').read_text())}
HALF, CORE, TILE, T0 = W['half'], W['core'], 160, time.time()
log = lambda *a: print(f'[{time.time()-T0:5.1f}s]', *a, flush=True)
h01 = lambda s, k='': int(hashlib.md5((s+k).encode()).hexdigest()[:8], 16)/0xffffffff
pick = lambda seq, s, k: seq[int(h01(s, k)*len(seq)) % len(seq)]
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene

# 팔레트: 큰 면적은 크림·베이지, 포인트는 제한적으로
WALL = ['#F4E6D3']*5+['#EFDCC6']*3+['#E9BDC0']*3+['#B9CFBB']*2+['#F0DCA8']*2+['#CFC4DC']*2+['#B7CFDA']*3+['#E2C3A8']*2
TRIM = {'#F4E6D3': ['#9FC0CC', '#D9A79C', '#A9C2AB', '#CDB196'], '#EFDCC6': ['#C99C8B', '#9DB9A1', '#8FB0C0'], '#E9BDC0': ['#D49CA2', '#FBF1E4'], '#B9CFBB': ['#FBF1E4', '#93B09A'], '#F0DCA8': ['#FBF1E4', '#CDA878'],
        '#CFC4DC': ['#FBF1E4', '#A99CC0'], '#B7CFDA': ['#FBF1E4', '#8AAFC0'], '#E2C3A8': ['#FBF1E4', '#B98E78']}
ROOF = ['#E3D3C0', '#D9C6B4', '#B4C9B0', '#A9C4B0', '#E5C4B8', '#C3D2D8']; TILE_C = ['#D99586', '#C98F72', '#DDA7A4', '#9DB3BF', '#BE8B76']
AWN = ['#E39CA6', '#93B79C', '#E9BE6C', '#94B9CB', '#B3A2CC', '#DC9A7C']; FRAME = ['#FFF8EE', '#FFF8EE', '#B98E78', '#8FA79A', '#C79C86']

B = W['buildings']; geo = [Polygon(b['p'], b['holes']) for b in B]; tree = STRtree(geo)
G = {k: unary_union([Polygon(r[0], r[1:]).buffer(0) for r in v]) if v else Polygon() for k, v in W['ground'].items()}
road = unary_union([G['major'], G['alley'], G['path'], G['sidewalk']]); shapely.prepare(road); drive = unary_union([G['major'], G['alley']]); shapely.prepare(drive)
WALK = np.array(Image.open(PRO/'walk.png')); wk = lambda x, y: WALK[min(len(WALK)-1, max(0, int((HALF-y)*2))), min(len(WALK)-1, max(0, int((x+HALF)*2)))]
inst, shells, signs, manifest = {}, {}, [], []
def tile_of(x, y): return f'{int((x+HALF)//TILE)}_{int((HALF-y)//TILE)}'
def put(mod, x, y, z, ang=0, s=(1, 1, 1), col='#ffffff', tile=None, lod=0):
    """ang: 모듈의 바깥(-Y)이 향할 방위(라디안, 동=0 반시계)."""
    inst.setdefault(tile or tile_of(x, y), {}).setdefault(mod, []).append((x, y, z, ang+math.pi/2, *s, *lin(col), lod))

# ---------------------------------------------------------------- 외피
class Shell:
    def __init__(s): s.v, s.f, s.c = [], [], []
def offset(P, d):
    n = len(P); a = np.array(P); e = np.roll(a, -1, 0)-a; L = np.hypot(*e.T); nr = np.c_[-e[:, 1], e[:, 0]]/np.maximum(L, 1e-9)[:, None]   # CCW → 왼쪽이 안쪽
    m = nr+np.roll(nr, 1, 0); q = np.maximum((m**2).sum(1), .7); return a+m*(2/q)[:, None]*d
def sweep(S, P, prof, cap):
    """prof: [(안쪽 거리, 높이, 색)], 색은 바로 아래 구간의 면에 적용."""
    n = len(P); base = len(S.v)
    for d, z, _ in prof: S.v += [(x, y, z) for x, y in offset(P, d)]
    for i in range(1, len(prof)):
        for j in range(n): a, b = base+(i-1)*n+j, base+(i-1)*n+(j+1) % n; S.f.append((a, b, b+n, a+n)); S.c.append(prof[i][2])
    S.f.append(tuple(range(base+(len(prof)-1)*n, base+len(prof)*n))); S.c.append(cap)

def storefront(b, S, mid, nx, ny, tx, ty, L, ang, fh, wall_in, style, shoplist):
    """1층 상가 한 면. 상호는 등록 매장만 게임에서 표시하고, 나머지는 빈 간판이다."""
    i = b['id']; col = shoplist[0]['color'] if shoplist else pick(AWN, i, 'aw'); frame = pick(FRAME, i, 'fr'); k = min(1, (fh-.75)/2.45)
    n = max(1, int((L-.5)//2.45)); span = (L-.4)/n; at = lambda u, o=0: (mid[0]+tx*u-nx*(wall_in-o), mid[1]+ty*u-ny*(wall_in-o))
    doors = set()
    for s in shoplist: 
        u = (s['e']-mid[0])*tx+(s['n']-mid[1])*ty; doors.add(min(n-1, max(0, int((u+L/2-.2)//span))))
    if not doors: doors = {int(h01(i, 'door')*n)}
    for q in range(n):
        u = -L/2+.2+span*(q+.5); x, y = at(u, .02)
        if q in doors: 
            put('shopdoor', x, y, .1, ang, (1, 1, k), frame)
            if span > 2.1:
                for sd in (-1, 1): x2, y2 = at(u+sd*(span/2-.3), .02); put('shopwin', x2, y2, .1, ang, (.2, 1, k), frame, lod=1)
        else: put('shopwin', x, y, .1, ang, ((span-.25)/2.3, 1, k), frame)
    z = .1+2.52*k; room = min([o.distance(Point(mid[0]+nx*.3, mid[1]+ny*.3)) for o in near(b)]+[9])
    if room > 1.7:
        dep = min(1.0, room-.7); m = max(2, round((L-.3)/.7)); w = (L-.3)/m
        for q in range(m): x, y = at(-L/2+.15+w*(q+.5), .0); put('awning', x, y, z-.12, ang, (w/.7, dep, .85), col)
    if fh-.0 > 3.0 or b['f'] > 1: x, y = at(0, 0); put('signboard', x, y, z+.52*.85+.02, ang, (min(L-.6, 5.5), .9, .85), pick(['#FFF8EE', '#B98E78', '#8FA79A', col], i, 'sb'))
    # 가게 앞 소품: 보행 구역이 아닌 벽 앞에만
    for q, kind in enumerate(['planter', 'aboard', 'crates', 'planter_long', 'planter']):
        if h01(i, f'pp{q}') > .55: continue
        u = (h01(i, f'pu{q}')-.5)*(L-1.2); x, y = mid[0]+tx*u+nx*.42, mid[1]+ty*u+ny*.42
        if any(abs(u-(-L/2+.2+span*(d+.5))) < 1.15 for d in doors) or drive.distance(Point(x, y)) < .45 or any(g.distance(Point(x, y)) < .45 for g in near(b)) or any(abs(u-o) < 1.0 for o in used.setdefault(i, [])): continue
        used[i].append(u); put(kind, x, y, .12, ang, (.95,)*3)
used = {}
def near(b): return [geo[k] for k in tree.query(geo[b['_k']].buffer(6)) if k != b['_k']]

def building(k, b):
    b['_k'] = k; g = geo[k]; i = b['id']; core = g.centroid.distance(Point(0, 0)) < CORE+40; cx, cy = g.centroid.coords[0]; tid = tile_of(cx, cy); S = shells.setdefault(tid, Shell()); v0 = len(S.v)
    ext = Polygon(g.exterior); r = min(.38, math.sqrt(ext.area)*.045); rd = ext.buffer(-r).buffer(r*.98, quad_segs=2 if core else 1)     # 안쪽에서만 둥글게
    if rd.geom_type != 'Polygon' or rd.area < ext.area*.8: rd = ext
    rd = rd.simplify(.02); P = list(shapely.geometry.polygon.orient(rd, 1).exterior.coords)[:-1]
    wall = pick(WALL, i, 'w'); trim = pick(TRIM[wall], i, 't'); f, H = b['f'], b['h']; small = f <= 3 and ext.area < 125; fh1 = min(3.3, H/f*1.03) if f > 1 else H-.75
    fh = (H-.75-fh1)/(f-1) if f > 1 else 0; skirt = small and h01(i, 'sk') < .62 and min(rd.minimum_rotated_rectangle.exterior.length/4, 9) > 3
    stores = [s for s in (SHOPS[x] for x in b['shops'])]; plinth = '#CDBBA8'
    D = .17; prof = [(.09, 0, wall), (.09, .42, plinth), (D, .5, plinth)]
    if f > 1: prof += [(D, 1.7, wall), (D, fh1-.12, wall), (.05, fh1-.05, trim), (.05, fh1+.13, trim), (D, fh1+.2, trim)]
    for q in range(1, f-1) if f < 9 else range(3, f-1, 4): prof.append((D, fh1+fh*q+.2, wall))
    top = H-.75; roofc = pick(ROOF, i, 'r')
    if skirt:
        tc = pick(TILE_C, i, 'tc'); dp = min(1.15, math.sqrt(ext.area)*.16)
        prof += [(D, top-.05, wall), (.0, top+.02, trim), (.0, top+.14, trim), (dp, top+.62, tc), (dp+.16, top+.62, trim), (dp+.18, top+.5, trim)]; cap = roofc; ztop = top+.5
    else:
        prof += [(D, top-.22, wall), (.03, top-.1, trim), (0, top-.04, trim), (0, top+.66, trim), (.05, top+.74, trim), (.27, top+.74, trim), (.32, top+.68, trim), (.32, top+.12, trim)]; cap = roofc; ztop = top+.12
    sweep(S, P, prof, cap); manifest.append([i, tid, v0, len(S.v)-v0, round(H, 2)])
    # 벽면 장식은 원래 외곽선의 변을 기준으로 배치
    E = list(shapely.geometry.polygon.orient(ext.simplify(.05), 1).exterior.coords); faces = []
    for a, c in zip(E, E[1:]):
        L = math.dist(a, c)
        if L < 1.7: continue
        tx, ty = (c[0]-a[0])/L, (c[1]-a[1])/L; nx, ny = ty, -tx; mid = ((a[0]+c[0])/2, (a[1]+c[1])/2)
        ray = LineString([(mid[0]+nx*.1, mid[1]+ny*.1), (mid[0]+nx*9, mid[1]+ny*9)]); hit = min([ray.intersection(o).distance(Point(mid)) for o in near(b) if ray.intersects(o)]+[99]); rdist = ray.intersection(road).distance(Point(mid)) if ray.intersects(road) else 99
        faces.append(dict(L=L, t=(tx, ty), n=(nx, ny), mid=mid, gap=hit, road=rdist if rdist < hit else 99, ang=math.atan2(ny, nx), shops=[]))
    if not faces: return
    for s in stores:
        fc = min(faces, key=lambda q: abs((s['e']-q['mid'][0])*q['n'][0]+(s['n']-q['mid'][1])*q['n'][1])+max(0, abs((s['e']-q['mid'][0])*q['t'][0]+(s['n']-q['mid'][1])*q['t'][1])-q['L']/2)); fc['shops'].append(s); fc['road'] = min(fc['road'], 1)
    main = min(faces, key=lambda q: q['road']-q['L']*.15+(-20 if q['shops'] else 0)); ap = b['cls'] in ('apartments', 'school', 'church') or f > 8; ws = 'win_wide' if ap else pick(['win_a', 'win_a', 'win_tall', 'win_b', 'win_box'], i, 'ws'); fc_ = pick(FRAME, i, 'fr')
    for q, fc in enumerate(faces):
        L, (tx, ty), (nx, ny), mid, ang = fc['L'], fc['t'], fc['n'], fc['mid'], fc['ang']; at = lambda u, o=0: (mid[0]+tx*u-nx*(D-o), mid[1]+ty*u-ny*(D-o))
        if fc['gap'] < .8 and not fc['shops']: continue
        g1 = [s for s in fc['shops'] if (s['floor'] or 1) == 1]
        isstore = bool(fc['shops']) or (fc['road'] < 8 and L > 2.9 and b['cls'] not in ('house', 'apartments', 'school', 'church') and (f > 1 or ext.area > 40) and h01(i, 'st') < .72 and ext.area > 32)
        if isstore: storefront(b, S, mid, nx, ny, tx, ty, L, ang, fh1, D, None, g1)
        elif fc is main: x, y = at((h01(i, 'dr')-.5)*(L-1.8), .02); put('housedoor', x, y, .1, ang, (1, 1, min(1, (fh1-.5)/2.5)), pick(['#B98E78', '#8FAFBF', '#D49CA2', '#93B09A'], i, 'dc'))
        ww = 2.75 if ap else 1.95; n = max(1, int((L-.7)//ww)); sp = (L-.5)/n
        for fl in range(f):
            if fl == 0 and (isstore or (fc is main)): continue
            z = (fh1+fh*(fl-1) if fl else 0)+.95; room = (fh if fl else fh1)-1.25
            if room < .9: continue
            sc = min(1, room/1.35)
            for u in range(n):
                m = ws
                if ws == 'win_a' and h01(i, f'{q}{fl}{u}') < .22: m = 'win_b'
                if ws == 'win_box' and h01(i, f'{q}{fl}{u}') < .5: m = 'win_a'
                x, y = at(-L/2+.25+sp*(u+.5), .03); wsx = min(1, (sp-.35)/(2.2 if ap else 1.4 if ws != 'win_tall' else 1.95))
                if wsx < .45: continue
                put(m, x, y, z, ang, (wsx, 1, sc), fc_, tid)
            if fl and not isstore and fc is not main and h01(i, f'ac{q}{fl}') < .3 and fc['gap'] > 1.6: x, y = at(-L/2+.6, .05); put('aircon', x, y, z-.75, ang, (.9,)*3)
        if skirt:
            m = max(1, round((L-1.4)/1.0)); w = (L-1.4)/m; sl = math.hypot(dp, .48)
            if L > 2.6:
                for u in range(m): x, y = mid[0]+tx*(-L/2+.7+w*(u+.5)), mid[1]+ty*(-L/2+.7+w*(u+.5)); inst.setdefault(tid, {}).setdefault('tiles', []).append((x-nx*.02, y-ny*.02, top+.13, ang+math.pi/2, w, sl, 1, *lin(tc), 0, math.atan2(.48, dp)))
    for s in stores:   # 등록 매장 간판 위치(문구는 게임에서 그린다)
        fc = next(q for q in faces if s in q['shops']); fl = s['floor'] or 1; same = [x for x in fc['shops'] if (x['floor'] or 1) == fl]; j = same.index(s); wd = min(4.2, (fc['L']-.6)/len(same)); u = 0 if len(same) == 1 else (j-(len(same)-1)/2)*wd
        kf = min(1, (fh1-.75)/2.45); z = .1+2.52*kf+.52*.85+.02+.24 if fl <= 1 else fh1+fh*(fl-2)+.45; o = D-.2 if fl <= 1 else D-.12
        signs.append(dict(shop=s['id'], x=round(fc['mid'][0]+fc['t'][0]*u-fc['n'][0]*o, 3), y=round(fc['mid'][1]+fc['t'][1]*u-fc['n'][1]*o, 3), z=round(z, 3), ang=round(fc['ang'], 4), w=round(wd-.3, 2)))
    # 옥상 소품
    inn = ext.buffer(-((dp if skirt else .3)+1.15)); rnd = random.Random(i); taken = []
    if not inn.is_empty and inn.area > .3:
        x0, y0, x1, y1 = inn.bounds; a0 = main['ang']; todo = []
        if ext.area > 95 and f > 1: todo.append(('hut', 1.6, wall))
        if h01(i, 'wt') < .5 and f > 1: todo.append(('watertank', .9, pick(['#F0D79A', '#A9C9D6', '#A9C2AB'], i, 'wc')))
        if small: todo.append(('chimney', .4, '#ffffff'))
        todo += [('aircon', .5, '#ffffff')]*min(3, int(ext.area/90)); 
        if h01(i, 'rg') < .35: todo += [('planter_long', .7, '#ffffff'), ('planter', .4, '#ffffff'), ('bush', .5, '#ffffff')]
        for m, rad, c in todo:
            for _ in range(14):
                x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
                if inn.buffer(-max(0, rad-.9)).contains(Point(x, y)) and all(math.hypot(x-a, y-c2) > rad+r2 for a, c2, r2 in taken): taken.append((x, y, rad)); put(m, x, y, ztop, a0+rnd.choice((0, math.pi/2)), (1, 1, 1), c, tid); break
for k, b in enumerate(B): building(k, b)
log('건물', len(B), '정점', sum(len(s.v) for s in shells.values()))

# ---------------------------------------------------------------- 거리 소품 (보행 구역·건물·출입로를 침범하지 않는 곳만)
rnd = random.Random(7); lots = G['lot']; shapely.prepare(lots); placed = []; occ = {}
court = lots.difference(road.buffer(2.6, quad_segs=2)).difference(unary_union(geo).buffer(.9, quad_segs=1)).buffer(-.7, quad_segs=1).buffer(.7, quad_segs=2).simplify(.25)   # 데이터 없는 안쪽 대지: 장식용 잔디 톤
def free(x, y, rad, rb=1.0):
    p = Point(x, y); key = (int(x//4), int(y//4))
    if wk(x, y) or any(wk(x+rad*.8*math.cos(a), y+rad*.8*math.sin(a)) for a in (0, 1.57, 3.14, 4.71)): return False
    if any(geo[k].distance(p) < rad+rb*.3 for k in tree.query(p.buffer(rad+1))): return False
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(math.hypot(x-a, y-b) < rad+r for a, b, r in occ.get((key[0]+i, key[1]+j), [])): return False
    return True
def take(x, y, r): occ.setdefault((int(x//4), int(y//4)), []).append((x, y, r))
for r in W['roads']:
    if r['k'] not in ('alley', 'major'): continue
    ln = LineString(r['p']); s = 9+h01(r['id'])*8; q = 0
    while s < ln.length-3:
        p, p2 = ln.interpolate(s), ln.interpolate(s+.2); a = math.atan2(p2.y-p.y, p2.x-p.x); sd = 1 if (q % 2) else -1; o = r['w']/2+(.4 if r['k'] == 'alley' else 3.35)
        for off in (0, .3, .7):
            x, y = p.x-math.sin(a)*(o+off)*sd, p.y+math.cos(a)*(o+off)*sd; pt = Point(x, y)
            if math.hypot(x, y) < HALF-22 and drive.distance(pt) > .18 and not any(geo[k].distance(pt) < .3 for k in tree.query(pt.buffer(1))):
                put('pole' if r['k'] == 'alley' and q % 3 == 1 else 'lamp', x, y, .1, a+(math.pi/2 if sd < 0 else -math.pi/2)); take(x, y, .5); break
        s += 17 if r['k'] == 'alley' else 24; q += 1
def scatter(poly, n, fn):
    x0, y0, x1, y1 = poly.bounds; c = 0
    xs = np.random.default_rng(5).uniform((x0, y0), (x1, y1), (n, 2)); ok = shapely.contains_xy(poly, xs[:, 0], xs[:, 1])
    for x, y in xs[ok]: c += bool(fn(float(x), float(y)))
    return c
def tree_(x, y):
    sc = rnd.uniform(.72, 1.35)
    if math.hypot(x, y) > HALF-24 or not free(x, y, 1.0*sc): return
    take(x, y, .8*sc); put(rnd.choice(['tree_a', 'tree_a', 'tree_b', 'tree_c', 'tree_c', 'tree_d']), x, y, .1, rnd.uniform(0, 6.28), (sc, sc, sc*rnd.uniform(.9, 1.15))); return 1
def small_(x, y):
    if not free(x, y, .5): return
    m = rnd.choices(['bush', 'planter', 'planter_long', 'bench', 'mailbox', 'bicycle'], [6, 3, 2, 1.2, .5, 1.2])[0]; 
    nr = drive.distance(Point(x, y))
    if m in ('bench', 'mailbox', 'bicycle') and nr > 5: m = 'bush'
    take(x, y, .7); put(m, x, y, .12, rnd.uniform(0, 6.28), (1, 1, 1), pick(AWN, f'{x:.1f}', 'c')); return 1
def car_(x, y):
    if math.hypot(x, y) > HALF-24 or not free(x, y, 2.0, 2): return
    r = min((r for r in W['roads'] if r['k'] == 'alley'), key=lambda r: LineString(r['p']).distance(Point(x, y))); ln = LineString(r['p']); s = ln.project(Point(x, y)); p, q = ln.interpolate(max(0, s-.5)), ln.interpolate(min(ln.length, s+.5))
    if ln.distance(Point(x, y)) > 14: return
    take(x, y, 2.2); put('car', x, y, .12, math.atan2(q.y-p.y, q.x-p.x)+rnd.choice((0, math.pi/2)), (1, 1, 1), pick(['#E9B6B4', '#A9CBC6', '#F0D79A', '#B9C9DD', '#F4E6D3', '#DDA88C'], f'{x:.2f}', 'c')); return 1
log('차', scatter(lots, 1500, car_), '나무', scatter(court, 26000, tree_)+scatter(lots, 9000, tree_)+scatter(G['green'], 9000 if G['green'].area else 0, tree_), '작은 소품', scatter(lots, 42000, small_))
c = 0
for r in W['roads']:   # 큰길 위 장난감 자동차(정지 장식)
    if r['k'] != 'major' or r['c'].endswith('link'): continue
    ln = LineString(r['p']); s = 12+h01(r['id'], 'car')*20
    while s < ln.length-8:
        p, q = ln.interpolate(s), ln.interpolate(s+.5); a = math.atan2(q.y-p.y, q.x-p.x); o = r['w']*.22*(1 if h01(r['id'], str(int(s))) > .5 else -1); x, y = p.x+math.sin(a)*o, p.y-math.cos(a)*o
        if math.hypot(x, y) < HALF-24: put('car', x, y, 0, a, (1.05,)*3, pick(['#E9B6B4', '#A9CBC6', '#F0D79A', '#B9C9DD', '#F4E6D3', '#DDA88C'], r['id'], str(int(s)))); c += 1
        s += 26+h01(r['id'], f'n{int(s)}')*30
log('도로 위 차', c)

# ---------------------------------------------------------------- AO: 모든 외피 + 바닥을 향해 광선을 쏴 정점색에 굽는다
vv, ff = [], []
for S in shells.values(): o = len(vv); vv += S.v; ff += [tuple(o+a for a in f) for f in S.f]
o = len(vv); vv += [(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)]; ff.append((o, o+1, o+2, o+3)); bvh = BVHTree.FromPolygons(vv, ff)
rs = np.random.default_rng(3); DIR = [Vector(d/np.linalg.norm(d)) for d in rs.normal(size=(18, 3))]
def ao(p, n, far=9):
    n = Vector(n).normalized(); p = Vector(p)+n*.06; s = w = 0
    for d in DIR:
        dn = d.dot(n)
        if dn < 0: d = -d; dn = -dn
        w += dn; t = bvh.ray_cast(p, d, far)[3]; s += dn*(1 if t is None else min(1, t/far)**.6)
    return s/w
def lodmesh(name, S):
    me = bpy.data.meshes.new(name); me.from_pydata(S.v, [], S.f); me.update(); vn = np.zeros(len(me.vertices)*3, 'f'); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3)
    A = np.array([.60+.40*ao(p, n) for p, n in zip(S.v, vn)]); cols = []; lc = {}
    for f, c in zip(S.f, S.c):
        q = lc[c] if c in lc else lc.setdefault(c, np.array(lin(c)))
        for i in f: a = A[i]; cols.append(q*np.array([a**.85, a, a**1.08]))       # 그늘은 약간 따뜻하게
    kit.finish(me, cols, [(0, 0)]*len(cols), 38); return me
def link(name, me, coll): o = bpy.data.objects.new(name, me); coll.objects.link(o); return o
CS = {n: bpy.data.collections.new(n) for n in ('GEOMETRY_footprints', 'VISUAL_shells', 'VISUAL_ground', 'KIT_modules', 'VISUAL_instances')}
for c_ in CS.values(): scene.collection.children.link(c_)
shell_o = {t: link('shell_'+t, lodmesh('shell_'+t, S), CS['VISUAL_shells']) for t, S in shells.items()}; log('외피 AO 완료')

# ---------------------------------------------------------------- 지면
class GM(Shell): pass
def tri(S, g, z, col):
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon' or p.area < .05: continue
        for t in shapely.constrained_delaunay_triangles(p).geoms:
            c = list(shapely.geometry.polygon.orient(t, 1).exterior.coords)[:3]; o = len(S.v); S.v += [(x, y, z) for x, y in c]; S.f.append((o, o+1, o+2)); S.c.append(col)
def rim(S, g, z0, z1, col, r=.05):
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon' or p.area < 1: continue
        for k, ring in enumerate([p.exterior, *p.interiors]):
            c = list((shapely.geometry.polygon.orient(Polygon(ring), 1 if k == 0 else -1)).exterior.coords)[:-1]
            for a, b_ in zip(c, c[1:]+c[:1]): o = len(S.v); S.v += [(*a, z0), (*b_, z0), (*b_, z1), (*a, z1)]; S.f.append((o, o+1, o+2, o+3)); S.c.append(col)
RAISED = {'lot': '#E4D3BC', 'sidewalk': '#E9DAC4', 'green': '#B5C894', 'path': '#E6D2B4'}; Z = .12
gs = {}
for k, col in {**RAISED, 'major': '#BDB7AE', 'alley': '#D2C5B3', 'water': '#A9CBD6'}.items():
    if G[k].is_empty: continue
    S = gs[k] = GM(); g = G[k].simplify(.06)
    if k == 'lot': tri(S, g.difference(court), Z, col); tri(gs.setdefault('court', GM()), court, Z, '#CBD0A9')
    elif k in ('sidewalk', 'path'): inn = g.buffer(-.16); tri(S, inn, Z, col); tri(gs.setdefault('curb', GM()), g.difference(inn), Z, '#F1E7D8')
    else: tri(S, g, Z if k in RAISED else (-.25 if k == 'water' else 0), col)
    if k in RAISED: rim(gs.setdefault('curb', GM()), g, -.02, Z, '#F4EADC')
S = gs['mark'] = GM()      # 횡단보도: OSM에 실제 위치가 있는 곳만
for c_ in W['crossings']:
    cand = [r for r in W['roads'] if r['k'] == 'major' and LineString(r['p']).distance(Point(c_)) < .6]
    if not cand or math.hypot(*c_) > HALF-22: continue
    r = max(cand, key=lambda r: r['w']); ln = LineString(r['p']); s = ln.project(Point(c_)); p, q = ln.interpolate(max(0, s-.3)), ln.interpolate(min(ln.length, s+.3)); a = math.atan2(q.y-p.y, q.x-p.x); t, n_ = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)]); m = int(r['w']/1.0)
    for j in range(m): u = (j-(m-1)/2)*1.0; o = len(S.v); S.v += [(*(np.array(c_)+t*x+n_*(u+y)), .012) for x, y in ((-1.7, -.27), (1.7, -.27), (1.7, .27), (-1.7, .27))]; S.f.append((o, o+1, o+2, o+3)); S.c.append('#FFF7EA')
S = gs['base'] = GM(); P = [(HALF*1.0*math.cos(a), HALF*math.sin(a)) for a in np.linspace(0, 2*math.pi, 97)[:-1]]; sweep(S, P, [(14, -9, '#C9A98C'), (3, -8.2, '#C9A98C'), (0, -6, '#D8B999'), (0, -.9, '#D8B999'), (1.2, -.3, '#EAD8BF'), (19, -.3, '#EAD8BF')], '#EAD8BF')   # 디오라마 받침
ground_o = []
for k, S in gs.items():
    me = bpy.data.meshes.new('ground_'+k); me.from_pydata(S.v, [], S.f); me.update(); kit.finish(me, [lin(c) for f, c in zip(S.f, S.c) for _ in f], [(0, 0)]*sum(map(len, S.f)), 30); m = kit.clay().copy(); m.name = 'g_'+k; me.materials[0] = m; ground_o.append(link('ground_'+k, me, CS['VISUAL_ground']))
log('지면', {k: len(S.f) for k, S in gs.items()})
N = 2048; im = Image.new('F', (N, N), 0); d = ImageDraw.Draw(im); px = lambda p: ((p[0]+HALF)*N/2/HALF, (HALF-p[1])*N/2/HALF)      # 바닥 접촉 음영
for b in B: d.polygon([px(p) for p in b['p']], fill=min(1, .45+b['h']/18))
for t in inst.values():
    for m, rr in (('tree_a', 1.0), ('tree_b', 1.0), ('tree_c', 1.1), ('tree_d', .95), ('car', 1.3), ('bush', .6), ('planter', .45), ('lamp', .3)):
        for q in t.get(m, []):
            if q[2] < 1: x, y = px(q); e = rr*N/2/HALF; d.ellipse([x-e, y-e, x+e, y+e], fill=.75)
import scipy.ndimage as nd
M = np.array(im); k_ = N/2/HALF; occl = .5*nd.gaussian_filter(M, .55*k_)+.42*nd.gaussian_filter(M, 1.7*k_)+.3*nd.gaussian_filter(M, 5*k_)
Image.fromarray((255*np.clip(1-.62*np.clip(occl, 0, 1), 0, 1)).astype('u1')).save(ROOT/'assets/textures/ground_ao.png', optimize=True)

# ---------------------------------------------------------------- 모듈·인스턴스
mods = {n: link(n, f().mesh(n), CS['KIT_modules']) for n, f in kit.SHAPES.items()}; lomods = {n: link(n+'__lo', f().mesh(n+'__lo'), CS['KIT_modules']) for n, f in kit.LO.items()}; log('LOD1 tris', {n: sum(len(p.vertices)-2 for p in o.data.polygons) for n, o in lomods.items()}); tris = {n: sum(len(p.vertices)-2 for p in o.data.polygons) for n, o in mods.items()}; log('모듈 tris', tris)
names = list(mods); tiles = {}
for t, d_ in inst.items():
    out = {}
    for m, L in d_.items():
        a = []
        for q in L:
            x, y, z, ang, sx, sy, sz, r, g_, b_ = q[:10]; tilt = q[11] if len(q) > 11 else 0
            n = (math.cos(ang-math.pi/2), math.sin(ang-math.pi/2), .25) if m.startswith(('win', 'shop', 'house', 'sign', 'awn', 'air')) else (0, 0, 1)
            k = ao((x+n[0]*.3, y+n[1]*.3, z+.8), n, 7) if m[:3] in ('win', 'sho', 'hou', 'sig', 'awn') else 1
            a.append([round(x, 3), round(z, 3), round(-y, 3), round(ang, 4), round(sx, 3), round(sz, 3), round(sy, 3), round(r, 4), round(g_, 4), round(b_, 4), round(.64+.36*k, 3), round(tilt, 4)])
        out[m] = a
    tiles[t] = out
(PRO/'tiles').mkdir(exist_ok=True)
for f in (PRO/'tiles').glob('*.bin'): f.unlink()
index = {}
for t in sorted(set(tiles)|set(shells)):
    parts, off, blob = {}, 0, b''
    for m, a in tiles.get(t, {}).items(): arr = np.array(a, '<f4'); parts[m] = [off, len(a)]; blob += arr.tobytes(); off += len(a)*12
    (PRO/'tiles'/f'{t}.bin').write_bytes(blob); index[t] = dict(shell=t in shells, inst=parts)
json.dump(dict(tile=TILE, half=HALF, stride=12, layout='x,y,z,rotY,sx,sy,sz,r,g,b,ao,tilt (Three.js 좌표)', modules=tris, tiles=index, signs=signs), open(PRO/'tiles.json', 'w'), separators=(',', ':'))
json.dump(dict(axis='Three.js X=동 Y=위 Z=남 / Blender X=동 Y=북 Z=위', columns=['building_id', 'tile', 'vertexStart', 'vertexCount', 'height'], note='vertexStart/Count는 Blender 외피 메시(shell_<tile>) 기준', buildings=manifest), open(PRO/'asset-manifest.json', 'w'), ensure_ascii=False, separators=(',', ':'))
def export(objs, path):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_vertex_color='ACTIVE', export_animations=False, export_texcoords=True, export_normals=True)
for f in (MOD/'districts').glob('*.glb'): f.unlink()
for t, o in shell_o.items(): export([o], MOD/'districts'/f'{t}.glb')
export(ground_o, MOD/'districts/ground.glb'); export([*mods.values(), *lomods.values()], MOD/'props/kit.glb'); log('GLB 완료')
# ---------------------------------------------------------------- .blend (핵심 구역 인스턴스는 연결 복제로 보관)
for b, g in zip(B, geo): me = bpy.data.meshes.new(b['id']); n = len(b['p']); me.from_pydata([(x, y, 0) for x, y in b['p']], [], [tuple(range(n))]); o = link(b['id'], me, CS['GEOMETRY_footprints']); o['building_id'] = b['id']; o['height'] = b['h']; o['height_estimated'] = b['est']
c = 0
for t, d_ in tiles.items():
    for m, a in d_.items():
        for x, y, z, ang, sx, sy, sz, *rest in a:
            if math.hypot(x, z) > 120: continue
            o = bpy.data.objects.new(m, mods[m].data); o.location = (x, -z, y); o.rotation_euler = (rest[-1], 0, ang); o.scale = (sx, sz, sy); CS['VISUAL_instances'].objects.link(o); c += 1
for i, o in enumerate([*mods.values(), *lomods.values()]): o.location = ((i % 9)*4-16, 720+(i//9)*5, 0)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/source_blender/moran_town.blend'), compress=True); log('blend 저장, 인스턴스', c, '| 전체 인스턴스', sum(len(a) for d_ in tiles.values() for a in d_.values()), 'tris', sum(len(a)*tris[m] for d_ in tiles.values() for m, a in d_.items()))
