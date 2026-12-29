"""키룡이·키냥이 모델·리그·애니메이션. 사용: python tools/blender/build_characters.py
키룡이: madekey.kr 의 공식 정면 원화(player.png)에서 비율·색을 재어 제작. 측면·후면은 원화가 없어 추정 → 승인 필요.
키냥이: 공식 원본 미확보 → 임시 캐릭터. 정면 = -Y (glTF에서 +Z)."""
import math, os, pathlib, sys
import bpy
import bmesh, numpy as np, shapely
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from shapely.geometry import Point, Polygon
from shapely import affinity
sys.path.insert(0, os.path.dirname(__file__)); import kit
from kit import lin
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT/'assets/models/characters'; FPS = 24
FAST = '--fast' in sys.argv

def blob(parts, voxel, target):
    """공·캡슐을 합쳐 점토처럼 매끈한 한 덩어리로."""
    bm = bmesh.new()
    for c, s, rot in parts:
        m = Matrix.Translation(c) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1)); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1, matrix=m)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    q = o.modifiers.new('s', 'SMOOTH'); q.factor = .6; q.iterations = 14
    n = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); tr = sum(len(p.vertices)-2 for p in n.polygons)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target/tr)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return e

class Char:
    def __init__(s, name): s.name, s.v, s.f, s.c, s.w = name, [], [], [], []
    def add(s, V, F, col, weight):
        o = len(s.v); s.v += [Vector(v) for v in V]; s.f += [tuple(o+i for i in f) for f in F]; fc = col if callable(col) else (lambda p, c=lin(col): c); s.c += [fc(Vector(v)) for v in V]
        s.w += [weight(Vector(v)) if callable(weight) else {weight: 1} for v in V]
    def skin(s, me, col, weight): s.add([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons], col, weight); s.bvh = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    def decal(s, poly, col, weight, off=.006, step=.03, back=False):
        """원화의 평면 무늬를 몸 표면에 감싸 붙인다."""
        for g in getattr(poly, 'geoms', [poly]):
            x0, z0, x1, z1 = g.bounds; b = g.exterior.segmentize(step*.7); inner = g.buffer(-step*.45); P = [Point(p) for p in list(b.coords)[:-1]]+[Point(x, z) for x in np.arange(x0, x1, step) for z in np.arange(z0, z1, step) if inner.contains(Point(x, z))]
            T = [t for t in shapely.delaunay_triangles(shapely.MultiPoint(P)).geoms if b.convex_hull.contains(t.centroid) and Polygon(b).contains(t.centroid)]; idx, V, F = {}, [], []
            for t in T:
                q = []
                for p in list(shapely.geometry.polygon.orient(t, 1).exterior.coords)[:3]:
                    if p not in idx:
                        h, n, *_ = s.bvh.ray_cast(Vector((p[0], 3 if back else -3, p[1])), Vector((0, -1 if back else 1, 0)))
                        if h is None: h, n, *_ = s.bvh.find_nearest(Vector((p[0], -.3, p[1])))
                        idx[p] = len(V); V.append(h+n*off)
                    q.append(idx[p])
                F.append(tuple(q))
            s.add(V, F, col, weight)
    def ball(s, c, r, col, weight, sc=(1, 1, 1), rot=(0, 0, 0), sub=2):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation(c) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*sc, 1))); bm.verts.ensure_lookup_table()
        s.add([v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], col, weight); bm.free()
    def spike(s, c, r, col, weight, ang):   # 원화의 둥근 삼각 뿔: 아래가 넓고 끝이 둥글다
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
        for v in bm.verts: t = min(1, max(0, (v.co.z/r+1)/2)); q = 1.08-.78*t**1.5; v.co = Vector((v.co.x*q*.55, v.co.y*q*1.02, v.co.z*1.02))
        bm.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(ang), 4, 'X')); s.add([v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], col, weight); bm.free()
    def tube(s, pts, r, col, weight, n=7):
        V, F = [], []; m = len(pts)
        for i, p in enumerate(pts):
            d = (Vector(pts[min(m-1, i+1)])-Vector(pts[max(0, i-1)])).normalized(); a = d.cross(Vector((.13, 1, .2))).normalized(); b = d.cross(a)
            V += [Vector(p)+(a*math.cos(t)+b*math.sin(t))*r for t in [2*math.pi*j/n for j in range(n)]]
        for i in range(m-1):
            for j in range(n): F.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
        F += [tuple(reversed(range(n))), tuple(range((m-1)*n, m*n))]; s.add(V, F, col, weight)
    def mesh(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if name.startswith('acc') else None; bm.to_mesh(me); bm.free()
        kit.finish(me, [s.c[i] for p in me.polygons for i in p.vertices], [(0, 0)]*len(me.loops), 70); return me

oval = lambda x, z, a, b, rot=0: affinity.rotate(affinity.scale(Point(x, z).buffer(1, quad_segs=10), a, b), rot, origin=(x, z))
def heart(x, z, s, rot=0):
    t = np.linspace(0, 2*math.pi, 30)[:-1]; return affinity.rotate(Polygon([(x+s*.055*16*math.sin(a)**3, z+s*.055*(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))) for a in t]), rot, origin=(x, z))
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))

BONES = {'root': ((0, 0, 0), None), 'body': ((0, .02, .2), 'root'), 'head': ((0, .03, .62), 'body'), 'eyes': ((0, -.35, .98), 'head'), 'arm_L': ((.25, 0, .55), 'body'), 'arm_R': ((-.25, 0, .55), 'body'),
         'leg_L': ((.17, .02, .2), 'root'), 'leg_R': ((-.17, .02, .2), 'root'), 'tail1': ((0, .2, .25), 'body'), 'tail2': ((0, .48, .24), 'tail1'), 'ear_L': ((.25, .03, 1.3), 'head'), 'ear_R': ((-.25, .03, 1.3), 'head')}
def weights(p, ty=.2):
    w = {}; h = sm(.56, .70, p.z); w['head'] = h; r = 1-h; ax = sm(.23, .31, abs(p.x))*sm(.16, .24, p.z)*(1-sm(.56, .64, p.z))*(1-sm(.2, .28, p.y)); w['arm_L' if p.x > 0 else 'arm_R'] = r*ax; r *= 1-ax
    t = sm(ty, ty+.14, p.y)*(1-sm(.5, .6, p.z)); t2 = sm(ty+.22, ty+.42, p.y); w['tail1'] = r*t*(1-t2); w['tail2'] = r*t*t2; r *= 1-t
    l = (1-sm(.12, .26, p.z))*sm(.02, .07, abs(p.x)); w['leg_L' if p.x > 0 else 'leg_R'] = r*l; w['body'] = r*(1-l); return {k: v for k, v in w.items() if v > .01}

def kiryongi():
    k = Char('kiryongi'); GR, SP, CR, CH, BR = '#ABCB91', '#8DB486', '#F5ECD2', '#FDB18D', '#574220'       # 원화 추출색
    parts = [((0, .03, 1.02), (.485, .435, .425), (0, 0, 0)), ((0, -.04, .87), (.47, .40, .27), (0, 0, 0)), ((.3, -.1, .87), (.2, .25, .19), (0, 0, 0)), ((-.3, -.1, .87), (.2, .25, .19), (0, 0, 0)),
             ((0, .03, .42), (.285, .25, .30), (0, 0, 0)), ((0, .02, .29), (.30, .265, .22), (0, 0, 0)), ((0, .24, .24), (.17, .22, .15), (15, 0, 0)), ((0, .44, .22), (.11, .19, .1), (-5, 0, 0)), ((0, .62, .27), (.06, .15, .06), (-28, 0, 0))]
    for s in (-1, 1):
        parts += [((s*.27, -.01, .47), (.09, .10, .15), (0, -s*28, 0)), ((s*.335, -.03, .34), (.082, .09, .12), (0, -s*14, 0)), ((s*.185, -.02, .13), (.135, .16, .13), (0, 0, 0)), ((s*.195, -.09, .062), (.15, .175, .066), (0, 0, 0))]
        parts += [((s*(.335+d), -.075-.0, .235), (.034, .04, .042), (0, 0, 0)) for d in (-.055, 0, .055)] + [((s*.195+d, -.245, .05), (.052, .06, .05), (0, 0, 0)) for d in (-.095, 0, .095)]
    me = blob(parts, .022, 9500); k.skin(me, lambda p: tuple(c*(.86+.14*sm(0, .35, p.z)) for c in lin(GR)), weights)
    # 등을 따라 난 둥근 뿔: 원화 왼쪽 실루엣(머리 4 + 목·등·꼬리)
    for y, z, s, a, b in ((-.02, 1.475, .135, -4, 'head'), (.27, 1.37, .135, -40, 'head'), (.44, 1.13, .12, -76, 'head'), (.425, .88, .095, -104, 'head'), (.285, .60, .085, -82, 'body'), (.30, .44, .08, -62, 'body'), (.47, .345, .065, -20, 'tail1'), (.62, .345, .05, -20, 'tail2')):
        k.spike((0, y, z), s*1.5, SP, b, a)
    k.decal(oval(0, .345, .195, .2), CR, 'body', .008); k.decal(oval(0, .592, .085, .014), SP, 'body', .008, .02)
    for s in (-1, 1):
        x, z = s*.222, .985; k.decal(oval(s*.318, .835, .102, .09), CH, 'head', .006)
        k.decal(oval(x, z, .122, .119), BR, 'eyes', .012, .026); moon = oval(x, z, .101, .1).difference(oval(x-s*.034, z+.012, .098, .1)); k.decal(moon, '#FFFAEF', 'eyes', .017, .02)
        k.decal(heart(x-s*.012, z+.028, .043, s*-8), '#FFFAEF', 'eyes', .018, .018); k.decal(heart(x+s*.027, z-.052, .026, s*8), '#FFFAEF', 'eyes', .018, .014)
    m = shapely.LineString([(-.044, .845), (-.006, .874), (.046, .851)]).buffer(.0115, quad_segs=4); k.decal(m, BR, 'head', .008, .014)
    bag = Char('acc_bag'); L, D = '#C08A5E', '#8F6442'; pts = []
    for i in range(29):    # 어깨끈: 몸통 표면을 비스듬히 한 바퀴
        a = 2*math.pi*i/28; d = Vector((math.sin(a), -math.cos(a), 0)); z = .43+.135*-math.sin(a); c = Vector((0, .03, z)); h = None; o = c+d*2; tr = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons]) if i == 0 else tr
        h, n, *_ = tr.ray_cast(c, d); q = c+d*min((h-c).length if h else .27, .30); pts.append(q+d*.012)
    bag.tube(pts, .017, L, 'body', 6)
    def rb(c, s, col, r=.03): bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Euler((0, 0, math.radians(52))).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=3, affect='EDGES'); bm.verts.index_update(); bag.add([v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], col, 'body'); bm.free()
    rb((.27, .235, .27), (.23, .1, .19), L); rb((.278, .242, .325), (.24, .115, .09), D); bag.ball((.318, .29, .285), .02, '#F2D28B', 'body')
    return k, [bag], None
def kinyangi():
    k = Char('kinyangi'); W_, OR, PK, BR = '#FBEFDD', '#EDBE8C', '#F6B3A8', '#574220'; T = BONES
    parts = [((0, .02, .98), (.455, .385, .375), (0, 0, 0)), ((0, -.05, .88), (.40, .36, .24), (0, 0, 0)), ((0, .04, .42), (.225, .21, .28), (0, 0, 0)), ((0, .04, .28), (.25, .24, .19), (0, 0, 0))]
    for s in (-1, 1): parts += [((s*.215, -.03, .46), (.07, .08, .14), (0, -s*22, 0)), ((s*.255, -.07, .345), (.068, .075, .075), (0, 0, 0)), ((s*.145, -.03, .11), (.1, .13, .11), (0, 0, 0)), ((s*.15, -.09, .052), (.108, .145, .056), (0, 0, 0))]
    for i in range(22): a = i/21; parts.append(((0, .26+.34*math.sin(a*1.9), .2+.62*a*a), (.062,)*3, (0, 0, 0)))
    def col(p):
        c = lin(OR) if (p.z > 1.08 and abs(p.x) > .07+.25*(1.36-p.z)*(p.y < .1) and p.y < .5 and p.z > 1.13-abs(p.x)*.1) or (p.y > .5 and p.z > .5) else lin(W_); return tuple(x*(.88+.12*sm(0, .35, p.z)) for x in c)
    k.skin(blob(parts, .021, 8500), col, weights)
    for s in (-1, 1):
        e = Vector((s*.255, .02, 1.335))
        k.ball(e, .165, OR, 'ear_L' if s > 0 else 'ear_R', (.8, .5, 1.25), (0, s*20, 0)); k.ball(e+Vector((s*.004, -.052, -.012)), .11, PK, 'ear_L' if s > 0 else 'ear_R', (.75, .4, 1.2), (0, s*20, 0))
        x, z = s*.19, .955; k.decal(oval(s*.285, .84, .075, .05), PK, 'head', .006); k.decal(oval(x, z, .075, .092), BR, 'eyes', .012, .022); k.decal(oval(x-s*.0-.02, z+.035, .028, .03), '#FFFAEF', 'eyes', .018, .014); k.decal(oval(x+.024, z-.035, .014, .015), '#FFFAEF', 'eyes', .018, .01)
        for d in (-1, 1): k.decal(shapely.LineString([(s*.33, .865+d*.022), (s*.41, .87+d*.05)]).buffer(.006), '#C9A98C', 'head', .008, .014)
    k.decal(oval(0, .885, .024, .017), '#E58F88', 'head', .012, .01)
    k.decal(shapely.MultiLineString([[(-.05, .845), (-.026, .832), (0, .855)], [(.05, .845), (.026, .832), (0, .855)], [(0, .855), (0, .875)]]).buffer(.0075), BR, 'head', .009, .012)
    sc = Char('acc_scarf'); n = 26; sc.tube([(.225*math.sin(2*math.pi*i/n), .02-.215*math.cos(2*math.pi*i/n), .615-.02*math.cos(2*math.pi*i/n)) for i in range(n+1)], .042, '#8FB7A6', 'body', 8); sc.ball((.09, -.23, .56), .06, '#8FB7A6', 'body', (.8, .5, 1.3), (0, -18, 0))
    return k, [sc], T

# ---------------- 동작: t 0→1. 값 = (앞숙임, 옆기울임, 좌우회전)도 + 위치 + 크기
S, C = (lambda t, k=1, o=0: math.sin(2*math.pi*(t*k+o))), (lambda t, k=1, o=0: math.cos(2*math.pi*(t*k+o)))
def blink(t, at): d = abs(t-at); return .08 if d < .018 else (.5 if d < .035 else 1)
def pose(**k): return k
def p_idle(t): b = S(t); return pose(body=dict(s=(1-.012*b, 1+.018*b, 1-.012*b)), head=dict(r=(1.5*S(t, 1, .1), 2.5*S(t, .5*2, .3), 0)), arm_L=dict(r=(0, -5-3*b, 0)), arm_R=dict(r=(0, 5+3*b, 0)), tail1=dict(r=(0, 0, 9*S(t))), tail2=dict(r=(0, 0, 12*S(t, 1, -.12))), eyes=dict(s=(1, min(blink(t, .32), blink(t, .8)), 1)), ear_L=dict(r=(0, 3*S(t, 2), 0)), ear_R=dict(r=(0, -3*S(t, 2), 0)))
def gait(a, bob, lean, arm): return lambda t: pose(root=dict(l=(0, 0, bob*abs(S(t)))), body=dict(r=(lean, 5*S(t), 6*S(t))), head=dict(r=(-lean*.7+2*S(t, 2), -4*S(t), -5*S(t))), leg_L=dict(r=(a*S(t), 0, 0), l=(0, 0, .05*max(0, -C(t)))), leg_R=dict(r=(-a*S(t), 0, 0), l=(0, 0, .05*max(0, C(t)))), arm_L=dict(r=(-arm*S(t), -9, 0)), arm_R=dict(r=(arm*S(t), 9, 0)), tail1=dict(r=(0, 0, 14*S(t, 1, .1))), tail2=dict(r=(0, 0, 16*S(t, 1, -.05))), eyes=dict(s=(1, 1, 1)), ear_L=dict(r=(5*S(t, 2), 0, 0)), ear_R=dict(r=(5*S(t, 2), 0, 0)))
def turn(d): return lambda t: (lambda e: pose(body=dict(r=(0, -5*d*e, 10*d*e)), head=dict(r=(0, -4*d*e, 26*d*e)), leg_L=dict(r=(12*S(t), 0, 0)), leg_R=dict(r=(-12*S(t), 0, 0)), arm_L=dict(r=(0, -12, 0)), arm_R=dict(r=(0, 12, 0)), tail1=dict(r=(0, 0, -18*d*e))))(math.sin(math.pi*t))
def p_surprise(t): j = math.sin(math.pi*min(1, t/.35)) if t < .35 else 0; h = sm(0, .15, t)*(1-sm(.8, 1, t)); return pose(root=dict(l=(0, 0, .2*j)), body=dict(r=(-7*h, 0, 0), s=(1-.05*j, 1+.1*j, 1-.05*j)), head=dict(r=(-8*h, 0, 0)), eyes=dict(s=(1+.14*h, 1+.14*h, 1)), arm_L=dict(r=(-25*h, -75*h, 0)), arm_R=dict(r=(-25*h, 75*h, 0)), ear_L=dict(r=(-14*h, 0, 0)), ear_R=dict(r=(-14*h, 0, 0)))
def p_discover(t): h = sm(0, .2, t)*(1-sm(.82, 1, t)); return pose(root=dict(l=(0, 0, .09*abs(S(t, 1.5))*h)), body=dict(r=(6*h, 0, 10*h)), head=dict(r=(-6*h, 7*S(t, 1.5)*h, 14*h)), arm_R=dict(r=(-88*h, 8, 0)), arm_L=dict(r=(0, -30*h, 0)), tail1=dict(r=(0, 0, 24*S(t, 3)*h)), tail2=dict(r=(0, 0, 22*S(t, 3, -.1)*h)), eyes=dict(s=(1+.1*h, 1+.1*h, 1)))
def p_stamp(t): up = sm(0, .28, t)*(1-sm(.34, .44, t)); hit = sm(.36, .46, t)*(1-sm(.62, .8, t)); joy = sm(.6, .75, t)*(1-sm(.9, 1, t)); return pose(root=dict(l=(0, 0, .16*up+.1*joy*abs(S(t, 4)))), body=dict(r=(-8*up+22*hit, 0, 0), s=(1+.05*hit, 1-.09*hit, 1+.05*hit)), head=dict(r=(-10*up+6*hit-6*joy, 0, 0)), arm_L=dict(r=(-165*up-58*hit-30*joy, -10-95*joy, 0)), arm_R=dict(r=(-165*up-58*hit-30*joy, 10+95*joy, 0)), eyes=dict(s=(1, 1-.75*hit, 1)), tail1=dict(r=(18*up, 0, 20*S(t, 4)*joy)))
def p_celebrate(t): h = sm(0, .1, t)*(1-sm(.9, 1, t)); j = abs(S(t, 1.5)); return pose(root=dict(r=(0, 0, 360*sm(.33, .67, t)), l=(0, 0, .26*j*h)), body=dict(s=(1-.04*j*h, 1+.07*j*h, 1-.04*j*h)), head=dict(r=(-7*h, 7*S(t, 3)*h, 0)), arm_L=dict(r=(-12*h, (-128-18*S(t, 6))*h, 0)), arm_R=dict(r=(-12*h, (128+18*S(t, 6))*h, 0)), leg_L=dict(r=(-18*j*h, 0, 0)), leg_R=dict(r=(18*j*h, 0, 0)), tail1=dict(r=(0, 0, 22*S(t, 4)*h)), eyes=dict(s=(1, 1-.5*j*h, 1)))
def p_wait(t): q = p_idle(t); q['head'] = dict(r=(4, 9*S(t), 16*S(t, 1, .2))); q['body'] = dict(r=(-3, 0, 0), l=(0, 0, -.02)); q['tail1'] = dict(r=(0, 0, 24*S(t, 2))); return q
ACTS = {'idle': (72, p_idle), 'walk': (22, gait(34, .035, 4, 28)), 'run': (14, gait(52, .085, 13, 55)), 'turn_left': (14, turn(1)), 'turn_right': (14, turn(-1)), 'surprise': (30, p_surprise), 'discover': (40, p_discover), 'stamp_get': (44, p_stamp), 'celebrate': (48, p_celebrate)}

def build(fn, extra, scale):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = FPS; ch, acc, _ = fn()
    arm = bpy.data.armatures.new(ch.name+'_rig'); ao = bpy.data.objects.new(ch.name, arm); sc.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, p) in BONES.items(): b = arm.edit_bones.new(n); b.head = h; b.tail = Vector(h)+Vector((0, 0, .15)); b.roll = 0; b.parent = arm.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT'); tot = {}
    for c in (ch, *acc):
        o = bpy.data.objects.new(c.name if c is not ch else ch.name+'_body', c.mesh(c.name)); sc.collection.objects.link(o); o.parent = ao
        for n in BONES: o.vertex_groups.new(name=n)
        for i, w in enumerate(c.w):
            t = sum(w.values())
            for n, v in w.items(): o.vertex_groups[n].add([i], v/t, 'REPLACE')
        o.modifiers.new('a', 'ARMATURE').object = ao; tot[o.name] = sum(len(p.vertices)-2 for p in o.data.polygons)
    ao.animation_data_create(); acts = {**ACTS, **extra}
    for pb in ao.pose.bones: pb.rotation_mode = 'QUATERNION'
    for n, (N, f) in acts.items():
        a = bpy.data.actions.new(n); ao.animation_data.action = a
        for fr in range(0, N+1, 2 if N > 20 else 1):
            q = f(min(1, fr/N))
            for pb in ao.pose.bones:
                d = q.get(pb.name, {}); p, r, y = d.get('r', (0, 0, 0)); l = d.get('l', (0, 0, 0)); m = Matrix.Rotation(math.radians(y), 3, 'Z') @ Matrix.Rotation(math.radians(r), 3, 'Y') @ Matrix.Rotation(math.radians(p), 3, 'X'); B_ = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))   # 뼈 로컬 → 월드
                pb.rotation_quaternion = (B_.inverted() @ m @ B_).to_quaternion(); pb.location = B_.inverted() @ Vector(l); s_ = d.get('s', (1, 1, 1)); pb.scale = s_
                pb.keyframe_insert('rotation_quaternion', frame=fr)
                if pb.name in ('root', 'body', 'leg_L', 'leg_R'): pb.keyframe_insert('location', frame=fr)
                if pb.name in ('body', 'eyes'): pb.keyframe_insert('scale', frame=fr)
        ao.animation_data.action = None; t = ao.animation_data.nla_tracks.new(); t.name = n; st = t.strips.new(n, 0, a); t.mute = False
    ao.scale = (scale,)*3; print(ch.name, 'tris', tot, 'acts', list(acts))
    bpy.ops.export_scene.gltf(filepath=str(OUT/f'{ch.name}.glb'), export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_skins=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/f'assets/source_blender/{ch.name}.blend'), compress=True)
OUT.mkdir(parents=True, exist_ok=True)
build(kiryongi, {}, 1.0); build(kinyangi, {'follow': (18, gait(42, .055, 8, 40)), 'wait': (84, p_wait)}, .74)
