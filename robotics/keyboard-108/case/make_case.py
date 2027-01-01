#!/usr/bin/env python3
"""108키 케이스 생성기 (CadQuery). 실행: pip install cadquery && python3 make_case.py
치수는 모두 기판 데이터(../viewer.html)에서 가져온다. 단위 mm.
좌표: X = 기판 x, Y = -기판 y (뒤쪽이 +), Z = 0이 기판 윗면."""
import json, math, os, re
import cadquery as cq
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.loads(re.search(r'^const D = (.*?);\s*//', open(f'{HERE}/../viewer.html', encoding='utf-8').read(), re.M)[1])
W, H, U = D['W'], D['H'], D['U']

# ── 조절할 수 있는 치수
GAP    = 0.5     # 기판과 벽 사이 여유
BORDER = 9.0     # 기판 가장자리에서 케이스 바깥면까지
PCB_T  = 1.6
UNDER  = 5.0     # 기판 아래 공간 (소켓 1.85 + 납땜)
FLOOR  = 3.0
TOP    = 10.5    # 기판 윗면에서 케이스 윗면까지
ROOF   = 2.5
KEYGAP = 0.3     # 키 칸 바깥으로 더 연 폭 (키캡과의 틈은 약 0.75)
FOOT   = 10.0    # 뒷발 높이
TRAY_CUTS, TOP_CUTS = [155, 282], [135, 305]      # 이음새 x. 위아래가 어긋나야 튼튼하다
KEYS_Y = [14, 62, 119]                            # 이음새를 잇는 나비 키 위치
SCREW_X = [6, 65, 125, 145, 165, 218, 272, 293, 316, 375, 432]
Z0 = -PCB_T - UNDER - FLOOR                       # 케이스 바닥면

box = lambda x0, x1, y0, y1, z0, z1: cq.Workplane('XY').box(x1-x0, y1-y0, z1-z0, centered=False).translate((x0, y0, z0))   # y는 CAD 좌표
pbox = lambda x0, x1, y0, y1, z0, z1: box(x0, x1, -y1, -y0, z0, z1)                                                       # y는 기판 좌표
def cyl(pts, d, z0, z1): return cq.Workplane('XY').workplane(offset=z0).pushPoints([(x, -y) for x, y in pts]).circle(d/2).extrude(z1-z0)

def outer(z0, z1):
    return cq.Workplane('XY').workplane(offset=z0).center(W/2, -H/2).rect(W+2*BORDER, H+2*BORDER).extrude(z1-z0).edges('|Z').fillet(8)
inner = lambda z0, z1: pbox(-GAP, W+GAP, -GAP, H+GAP, z0, z1).edges('|Z').fillet(3)

mounts = [(x, y) for x, y, d in D['holes'] if abs(d-2.2) < 1e-6]; assert len(mounts) == 11
wall = BORDER/2 + GAP/2                            # 벽 두께의 가운데
screws = [(x, s) for x in SCREW_X for s in (-wall, H+wall)] + [(-wall, 80), (W+wall, 80)]

# ── 기판 아래 받침: 소켓, 다이오드, 구멍, 핀을 피해 자동 배치
def blocked(x, y, r):
    for k in D['keys']:
        dx, dy = x-k['x'], y-k['y']
        if -8.7-r < dx < 7.5+r and -7.1-r < dy < -.3+r: return True                 # 핫스왑 소켓
        ax, ay, cx, cy = k['d']
        if abs(x-ax) < 1+r and ay-.8-r < y < cy+.8+r: return True                   # 다이오드
    return any(math.dist((x, y), h[:2]) < h[2]/2+r+.6 for h in D['holes']) or any(math.dist((x, y), p[:2]) < p[2]/2+r+.6 for p in D['pads']) \
        or any(abs(x-c) < 9+r+1 and abs(y-v) < 6+r+1 for c in TRAY_CUTS for v in KEYS_Y) or (x < 56 and y < 26) or any(abs(x-c) < r+2 for c in TRAY_CUTS) or not (4 < x < W-4 and 3 < y < H-2.2)
posts = []
for gy in (15, 48.3, 72, 91, 110, 129, 148):
    for gx in range(18, int(W), 36):
        c = [(gx+i*.5, gy+j*.5) for i in range(-26, 27) for j in range(-5, 6)]
        c = [p for p in c if not blocked(*p, 2.0) and all(math.dist(p, q) > 16 for q in posts+mounts)]
        if c: posts.append(min(c, key=lambda p: math.dist(p, (gx, gy))))

USB_Y = D['PY'] + 10.5
usb = pbox(-BORDER-1, .5, USB_Y-6.5, USB_Y+6.5, -1.7, 8.8)

# ── 바닥 (트레이)
feet = [(55, 9), (W-55, 9)]                         # 뒷발 중심 (기판 좌표)
def build_tray():
    t = outer(Z0, 0).faces('<Z').edges().chamfer(1).cut(inner(Z0+FLOOR, 1))
    for (x, y) in mounts: t = t.union(cyl([(x, y)], 5.6, Z0+FLOOR-.5, -PCB_T))
    for k in D['keys']:                                                              # 소켓 옆 나사 기둥은 소켓만큼 파낸다
        if any(-12 < x-k['x'] < 11 and -10.5 < y-k['y'] < 3 for x, y in mounts):
            t = t.cut(pbox(k['x']-8.95, k['x']+7.7, k['y']-7.3, k['y']-.2, -PCB_T-2.3, -PCB_T+.1))
    t = t.union(cyl(posts, 4, Z0+FLOOR-.5, -PCB_T))
    t = t.cut(cyl(mounts, 1.7, Z0+1.5, 0))                                           # M2x6 셀프 태핑
    t = t.cut(cyl(screws, 3.4, Z0-1, 1)).cut(cyl(screws, 6.3, Z0-1, Z0+3.5))         # M3x12, 머리는 아래에서
    for x, y in feet: t = t.cut(pbox(x-30.2, x+30.2, y-7.2, y+7.2, Z0-1, Z0+1))       # 뒷발 자리
    for c in TRAY_CUTS:
        for y in KEYS_Y: t = t.cut(bowtie(c, y, 0, 1))
    return t.cut(usb)
def bowtie(x, y, shrink, extra=0):
    s = shrink; p = [(-9+s, -6+s), (0, -3+s), (9-s, -6+s), (9-s, 6-s), (0, 3-s), (-9+s, 6-s)]
    return cq.Workplane('XY').workplane(offset=Z0+1).polyline([(x+a, -y+b) for a, b in p]).close().extrude(2+extra)

# ── 윗판 (베젤)
def openings(grow, z0, z1):
    s = None
    for k in D['keys']:
        w, h = k['w']*U/2+grow, k['h']*U/2+grow; b = pbox(k['x']-w, k['x']+w, k['y']-h, k['y']+h, z0, z1); s = b if s is None else s.union(b)
    return s.clean()
def build_top():
    t = outer(0, TOP).faces('>Z').edges().chamfer(1.0).cut(inner(-1, TOP-ROOF))
    rim = openings(4.4, TOP-5.5, TOP-.5).intersect(pbox(-1, W+1, 24.2, H+1, 0, TOP))   # 창 둘레 보강
    t = t.union(rim).cut(openings(KEYGAP, -1, TOP+1))
    t = t.cut(cyl(screws, 2.6, -1, 7.5)).cut(usb)
    return t.cut(pbox(2, 20, 4, 22, TOP-ROOF-1, TOP-.6))                                # Pico LED가 비치는 얇은 창
def split(s, cuts):
    e = [-50]+cuts+[W+50]; g = .05
    return [s.intersect(box(a+(g if a > -50 else 0), b-(g if b < W+50 else 0), -H-50, 50, -30, 30)) for a, b in zip(e, e[1:])]
def foot(x, y):
    rise = 14.4*FOOT/(H+2*BORDER-20)                # 바닥이 책상에 평평하게 닿도록 기울인다
    return cq.Workplane('YZ').polyline([(-7, 1), (7, 1), (7, -FOOT), (-7, -FOOT+rise)]).close().extrude(60).translate((x-30, -y, Z0))

if __name__ == '__main__':
    tray, top = build_tray(), build_top(); parts = {}
    for i, p in enumerate(split(tray, TRAY_CUTS), 1): parts[f'bottom-{i}'] = p
    for i, p in enumerate(split(top, TOP_CUTS), 1): parts[f'top-{i}'] = p
    parts['foot'] = foot(*feet[0]); parts['key'] = bowtie(TRAY_CUTS[0], KEYS_Y[0], .15)
    asm = cq.Assembly(name='keyboard-108-case'); mesh = {}
    for n, p in parts.items():
        asm.add(p, name=n); q = p
        if n.startswith('top'): q = p.rotate((0,0,0), (1,0,0), 180)                    # 윗면을 베드에
        if n == 'foot': q = p.rotate((0,0,0), (1,0,0), -90)                            # 옆으로 눕혀서
        b = q.val().BoundingBox(); off = (b.center.x, b.center.y, b.zmin); q = q.translate(tuple(-c for c in off))
        cq.exporters.export(q, f'{HERE}/stl/{n}.stl', tolerance=.03, angularTolerance=.2)
        v, f = p.val().tessellate(.1, .6); mesh[n] = dict(v=[round(c, 2) for a in v for c in (a.x, a.z, -a.y)], f=[i for t in f for i in t], o=off)
        b = q.val().BoundingBox(); print(f'{n:9} {b.xlen:6.1f} x {b.ylen:6.1f} x {b.zlen:5.1f} mm  덩어리 {len(p.solids().vals())}  {p.val().Volume()/1000:6.1f} cm3')
    for a, b_ in (('foot', (feet[1][0]-feet[0][0], 0)),): mesh['foot-2'] = dict(v=[c+(b_[0] if i % 3 == 0 else 0) for i, c in enumerate(mesh[a]['v'])], f=mesh[a]['f'], o=mesh[a]['o'], dx=b_[0])
    asm.export(f'{HERE}/keyboard-108-case.step')
    mesh['key']['copies'] = [[x-TRAY_CUTS[0], y-KEYS_Y[0]] for x in TRAY_CUTS for y in KEYS_Y]
    json.dump(mesh, open(f'{HERE}/case-mesh.json', 'w'), separators=(',', ':'))
    tpl = open(f'{HERE}/../viewer.template.html', encoding='utf-8').read()          # 3D 뷰어 갱신
    enc = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    open(f'{HERE}/../viewer.html', 'w', encoding='utf-8').write(tpl.replace('/*DATA*/null', enc(D)).replace('/*CASE*/null', enc(mesh)))
    print('받침', len(posts), '개, M2 나사', len(mounts), ', M3 나사', len(screws))
