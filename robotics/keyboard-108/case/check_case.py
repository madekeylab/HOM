#!/usr/bin/env python3
"""케이스 검사: 조각이 온전한지, 베드에 들어가는지, 기판/부품/플러그와 부딪히지 않는지. (pip install trimesh manifold3d)"""
import glob, json, math, os, sys
import numpy as np, trimesh
import make_case as C
HERE = C.HERE; D = C.D; bad = 0
def ok(name, cond, info=''):
    global bad; bad += not cond; print('통과' if cond else '실패', name, info)
M = {}
for n, m in json.load(open(f'{HERE}/case-mesh.json')).items():      # 출력용 STL을 조립 위치로 되돌린다
    t = trimesh.load(f"{HERE}/stl/{n.replace('-2', '') if n == 'foot-2' else n}.stl"); t.apply_translation(m['o'])
    a = math.pi if n.startswith('top') else -math.pi/2 if n.startswith('foot') else 0
    t.apply_transform(trimesh.transformations.rotation_matrix(-a, [1, 0, 0])); t.apply_translation([m.get('dx', 0), 0, 0]); M[n] = t
for f in sorted(glob.glob(f'{HERE}/stl/*.stl')):
    t = trimesh.load(f); e = t.extents; n = os.path.basename(f)
    ok(n, t.is_watertight and len(t.split()) == 1 and max(e[:2]) <= 176, f'{e[0]:.1f}x{e[1]:.1f}x{e[2]:.1f} 닫힌 면 {t.is_watertight}')
def b(x0, x1, y0, y1, z0, z1): return trimesh.creation.box(bounds=[[x0, -y1, z0], [x1, -y0, z1]])
K = D['keys']; T = -C.PCB_T
from shapely.geometry import box as sbox
pcb = trimesh.creation.extrude_polygon(sbox(3, 3-C.H, C.W-3, -3).buffer(3), C.PCB_T); pcb.apply_translation([0, 0, T])
sets = {
 '기판': [pcb],
 '핫스왑 소켓': [b(k['x']-8.64, k['x']+7.37, k['y']-7, k['y']-.5, T-2, T) for k in K],
 '다이오드': [b(k['d'][0]-.9, k['d'][0]+.9, k['d'][1]-.8, k['d'][3]+.8, T-1.4, T) for k in K],
 '스위치 몸체': [b(k['x']-7.8, k['x']+7.8, k['y']-7.8, k['y']+7.8, 0, 11.6) for k in K],
 '키캡(끝까지 눌림)': [b(k['x']-k['w']*C.U/2+.45, k['x']+k['w']*C.U/2-.45, k['y']-k['h']*C.U/2+.45, k['y']+k['h']*C.U/2-.45, 6, 18) for k in K],
 'Pico와 USB 단자': [b(0, 51, D['PY'], D['PY']+21, 0, 3.5), b(-1.3, 4.5, C.USB_Y-4, C.USB_Y+4, 3.5, 6.4), b(0, 51, D['PY'], D['PY']+21, 3.5, 5.5)],
 'Pico 납땜(아래 3mm)': [b(p[0]-.9, p[0]+.9, p[1]-.9, p[1]+.9, T-3, T) for p in D['pads'] if p[3] == 1.0],
 'USB 플러그 12x8 (핀헤더 2.5mm)': [b(-40, -1.3, C.USB_Y-6, C.USB_Y+6, .8, 8.8)],
 'USB 플러그 12x6 (직접 납땜)': [b(-40, -1.3, C.USB_Y-6, C.USB_Y+6, -.7, 5.3)],
 '기판 고정 M2 머리': [b(x-2, x+2, y-2, y+2, 0, 2) for x, y in C.mounts]}
for n, l in sets.items():
    o = trimesh.util.concatenate(l) if len(l) < 2 else trimesh.boolean.union(l, engine='manifold')
    hit = {}
    for p, m in M.items():
        v = trimesh.boolean.intersection([m, o], engine='manifold'); v = v.volume if len(v.faces) else 0
        if v > .02: hit[p] = round(v, 2)
    ok(f'간섭 없음: {n}', not hit, hit or '')
names = list(M); hit = {}
for i, p in enumerate(names):
    for q in names[i+1:]:
        v = trimesh.boolean.intersection([M[p], M[q]], engine='manifold'); v = v.volume if len(v.faces) else 0
        if v > .02: hit[p+'/'+q] = round(v, 2)
ok('조각끼리 겹치지 않음', not hit, hit or '')
def solid_at(pts, names):                                  # 점이 재료 안에 있는가
    return [any(M[n].contains([p])[0] for n in names) for p in pts]
B, Tn = [n for n in M if n.startswith('bottom')], [n for n in M if n.startswith('top')]
ring = lambda x, y, r, z: [(x+r*math.cos(a), -y+r*math.sin(a), z) for a in np.arange(8)*math.pi/4]
ok('M3 나사가 물리는 벽', all(all(solid_at(ring(x, y, 2.3, 3), Tn)) for x, y in C.screws))
ok('M3 머리 둘레 바닥 벽', all(all(solid_at(ring(x, y, 3.8, C.Z0+2), B)) for x, y in C.screws))
ok('M2 기둥', all(all(solid_at(ring(x, y, 1.8, -4.6), B)) for x, y in C.mounts))
ok('받침 기둥이 기판에 닿음', all(solid_at([(x, -y, T-.05) for x, y in C.posts], B)), f'{len(C.posts)}개')
for cuts, pre in ((C.TRAY_CUTS, '바닥'), (C.TOP_CUTS, '윗판')):
    e = [-99]+cuts+[999]; n = [sum(a+5 < x < z-5 for x, _ in C.screws) for a, z in zip(e, e[1:])]; ok(f'{pre} 조각별 M3 나사', min(n) >= 4, n)
n = [sum(a < x < z for x, _ in C.mounts) for a, z in zip([0]+C.TRAY_CUTS, C.TRAY_CUTS+[999])]; ok('바닥 조각별 기판 나사', min(n) >= 2, n)
print('검사 끝, 실패', bad); sys.exit(bool(bad))
