"""미니어처 모듈 키트: 창문·문·어닝·소품. 바깥쪽 = -Y, 바닥 = z 0, 1단위 = 1m.
색: 정점색 'Col'. UV.x = 틴트(1이면 인스턴스 색을 곱함), UV.y = 발광(쇼윈도·램프)."""
import math, random
import bpy
import bmesh
from mathutils import Matrix, Vector

CREAM, WOOD, COCOA, WHITE = '#F6EADB', '#AD8B72', '#5b473d', '#FFF8EE'
def lin(h):
    if not isinstance(h, str): return tuple(h)
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)

class Kit:
    """여러 부품을 하나의 메시로 모은다."""
    def __init__(s): s.v, s.f, s.c, s.uv = [], [], [], []
    def add(s, bm, col, m=None, tint=0, glow=0, grad=None):
        if m: bm.transform(m)
        bm.normal_update(); o = len(s.v); col = lin(col)
        zs = [v.co.z for v in bm.verts]; z0, z1 = min(zs), max(zs) or 1
        for i, v in enumerate(bm.verts): v.index = i; s.v.append(v.co.copy())
        for f in bm.faces:
            s.f.append([o+v.index for v in f.verts])
            s.c.append([tuple(x*(grad[0]+(grad[1]-grad[0])*(v.co.z-z0)/max(1e-6, z1-z0)) for x in col) if grad else col for v in f.verts]); s.uv.append((tint, glow))
        bm.free(); return s
    def box(s, w, d, h, at=(0, 0, 0), col=CREAM, r=.02, seg=1, rot=None, **k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation((0, 0, .5))); bm.transform(Matrix.Diagonal((w, d, h, 1)))
        if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w*.45, d*.45, h*.45), segments=seg, affect='EDGES', profile=.5)
        m = Matrix.Translation(at)
        if rot: m = m @ rot
        return s.add(bm, col, m, **k)
    def cyl(s, r1, r2, h, at=(0, 0, 0), col=CREAM, n=10, rot=None, bev=0, **k):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r1, radius2=r2, depth=h); bm.transform(Matrix.Translation((0, 0, h/2)))
        if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z) < 1e-5], offset=bev, segments=1, affect='EDGES')
        m = Matrix.Translation(at)
        if rot: m = m @ rot
        return s.add(bm, col, m, **k)
    def ball(s, r, at=(0, 0, 0), col='#8FB07F', sub=2, scale=(1, 1, 1), noise=0, seed=0, **k):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); rnd = random.Random(seed)
        if noise:
            for v in bm.verts: v.co *= 1+rnd.uniform(-noise, noise)
        return s.add(bm, col, Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1)), **k)
    def mesh(s, name, smooth=50):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); finish(me, [c for f in s.c for c in f], [u for f, u in zip(s.f, s.uv) for _ in f], smooth); return me

def finish(me, cols, uvs, smooth):
    import numpy as np
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.c_[np.array(cols, 'f'), np.ones(len(cols), 'f')].ravel())
    u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array([(t, 1-g) for t, g in uvs], 'f').ravel())   # glTF는 V를 뒤집는다
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth)); me.materials.append(clay()); me.update()

def clay():
    m = bpy.data.materials.get('clay')
    if not m:
        m = bpy.data.materials.new('clay'); m.use_nodes = True; n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED')
        c = n.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; n.links.new(c.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .82; b.inputs['Metallic'].default_value = 0
    return m

def quad(k, x0, x1, z0, z1, y, col, y2=None, **kw):
    bm = bmesh.new(); y2 = y if y2 is None else y2; bm.faces.new([bm.verts.new(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y2, z1), (x0, y2, z1))]); k.add(bm, col, **kw)
RX = lambda a: Matrix.Rotation(math.radians(a), 4, 'X'); RY = lambda a: Matrix.Rotation(math.radians(a), 4, 'Y'); RZ = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z')
SHAPES = {}
def shape(f): SHAPES[f.__name__] = f; return f

def ring(k, w, h, t, y0, y1, ch=.03, **kw):
    """창틀: 모따기한 사각 고리(32 tris). 안쪽 크기 w×h, 두께 t, y0(벽)→y1(앞)."""
    bm = bmesh.new(); loops = []
    for o, y in ((t, y0), (t, y1+ch), (t-ch, y1), (0, y1), (0, y0)):
        loops.append([bm.verts.new((x, y, z)) for x, z in ((-w/2-o, -o), (w/2+o, -o), (w/2+o, h+o), (-w/2-o, h+o))])
    for a, b in zip(loops, loops[1:]):
        for i in range(4): bm.faces.new((a[i], a[(i+1) % 4], b[(i+1) % 4], b[i]))
    k.add(bm, WHITE, **kw)
def _window(w, h, glass, lit, cols, rows, sill=True, curtain=None):
    k = Kit(); k.box(w, .02, h, (0, .0, 0), glass, 0, glow=lit)
    if curtain:
        for sx in (-1, 1): k.box(w*.24, .035, h*.96, (sx*w*.35, -.022, .02), curtain, 0, glow=lit*.5)
    ring(k, w, h, .1, .02, -.12, tint=1)
    for i in range(1, cols): k.box(.055, .08, h, (-w/2+w*i/cols, -.03, 0), WHITE, 0, tint=1)
    for i in range(1, rows): k.box(w, .08, .055, (0, -.03, h*i/rows), WHITE, 0, tint=1)
    if sill: k.box(w+.34, .24, .1, (0, -.07, -.17), WHITE, .03, tint=1)
    return k
@shape
def win_a(): return _window(1.05, 1.35, '#8FB4C6', 0, 2, 2, curtain='#F3E9DC')
@shape
def win_b(): return _window(1.05, 1.35, '#F7CF8E', .45, 2, 2, curtain='#F4C9B8')
@shape
def win_tall():
    k = _window(.95, 1.5, '#86AEC2', 0, 2, 3)
    for sx in (-1, 1):
        k.box(.36, .07, 1.5, (sx*.74, -.03, 0), '#9DB79F', .02)
        for i in range(5): k.box(.26, .04, .05, (sx*.74, -.07, .15+i*.28), '#86a289', 0)
    return k
@shape
def win_wide(): return _window(2.0, 1.4, '#9DBFCE', 0, 3, 1, curtain='#F6EFE4')
@shape
def win_box():
    k = _window(1.05, 1.3, '#8FB4C6', 0, 2, 1); k.box(1.2, .2, .2, (0, -.17, -.2), WOOD, .03)
    for i in range(6): k.ball(.115, (-.48+i*.19, -.18, .04+.03*(i % 2)), ['#E8A0AB', '#8FB07F', '#F2D28B'][i % 3], 1, noise=.08, seed=i)
    return k
@shape
def shopwin():   # 폭 2.2 쇼윈도: 따뜻한 내부 + 진열대
    k = Kit(); w, h = 2.2, 2.0
    k.box(w, .04, h, (0, .02, .42), '#FFE2AE', 0, glow=.62); k.box(w+.1, .16, .42, (0, -.02, 0), WHITE, .03, tint=1)
    k.box(w-.12, .1, .05, (0, -.03, 1.12), WOOD, .01); rnd = random.Random(4)
    for z, n in ((.42, 6), (1.17, 7)):
        for i in range(n):
            x = -w/2+.25+i*(w-.5)/(n-1); c = ['#E8AFB7', '#A8C5AD', '#F2D28B', '#C5B8D8', '#AFCBD9', '#D9A27E'][rnd.randrange(6)]; s = rnd.uniform(.16, .26)
            (k.box(s, .1, s*1.25, (x, -.04, z), c, .03, glow=.12) if i % 2 else k.cyl(s*.5, s*.36, s*1.2, (x, -.04, z), c, 8, glow=.12))
    for x in (-w/2, 0, w/2): k.box(.09, .17, h, (x, -.04, .42), WHITE, .02, tint=1)
    for z in (h+.36, h*.8+.42): k.box(w+.09, .17, .09, (0, -.04, z), WHITE, .02, tint=1)
    return k
@shape
def shopdoor():  # 폭 1.25
    k = Kit(); w, h = 1.05, 2.3
    k.box(w, .05, h, (0, .02, .06), '#C79A74', .0); k.box(w*.66, .05, h*.6, (0, -.01, .72), '#FFE0A8', .02, glow=.55)
    for x in (-w/2, w/2): k.box(.13, .2, h+.16, (x, -.04, 0), WHITE, .03, tint=1)
    k.box(w+.13, .2, .13, (0, -.04, h+.05), WHITE, .03, tint=1); k.box(w+.3, .42, .08, (0, -.14, 0), '#D8CBBB', .03)
    for z in (.72, 1.42, 2.08): k.box(w*.7, .07, .06, (0, -.03, z), '#A87F60', .015)
    k.cyl(.03, .03, .42, (w*.36, -.12, 1.05), '#F2D28B', 6); return k
@shape
def housedoor():
    k = Kit(); w, h = 1.0, 2.15
    k.box(w, .06, h, (0, 0, .05), WHITE, .02, tint=1); k.box(.3, .05, .5, (0, -.04, 1.45), '#F7D9A0', .02, glow=.4)
    for z in (.25, .82): k.box(w*.62, .05, .42, (0, -.03, z), WHITE, .03, tint=1)
    for x in (-w/2, w/2): k.box(.13, .18, h+.12, (x, -.04, 0), WHITE, .03)
    k.box(w+.13, .18, .13, (0, -.04, h+.05), WHITE, .03); k.box(w+.35, .45, .1, (0, -.14, 0), '#D8CBBB', .03); k.ball(.05, (.34, -.08, 1.05), '#F2D28B', 1)
    k.box(w+.55, .55, .09, (0, -.2, h+.28), '#B98E78', .035); return k
@shape
def awning():    # 줄무늬 한 쌍(폭 .7, 깊이 1) — 가로로 이어 붙인다
    k = Kit()
    for i, tint in ((0, 1), (1, 0)):
        x = -.175+i*.35; bm = bmesh.new(); n = 4; rows = []
        prof = [(0, .62), (-.35, .56), (-.72, .36), (-.95, .12), (-1.0, -.1)]
        for y, z in prof:
            rows.append([bm.verts.new((x-.175+.35*j/n, y, z+.055*math.sin(math.pi*j/n))) for j in range(n+1)])
        for a, b in zip(rows, rows[1:]):
            for j in range(n): bm.faces.new((a[j], b[j], b[j+1], a[j+1]))
        tip = [bm.verts.new((x-.175+.35*j/n, -.985, -.1-.15*math.sin(math.pi*j/n))) for j in range(1, n)]
        full = [rows[-1][0]]+tip+[rows[-1][-1]]
        for j in range(1, n-1): bm.faces.new((rows[-1][j], full[j], full[j+1], rows[-1][j+1]))
        bm.faces.new((rows[-1][0], full[1], rows[-1][1])); bm.faces.new((rows[-1][n-1], full[n-1], rows[-1][n]))
        k.add(bm, WHITE if not tint else '#ffffff', tint=tint)
    return k
@shape
def signboard(): return Kit().box(1, .16, .56, (0, -.08, 0), WHITE, .04, tint=1).box(.94, .03, .4, (0, -.165, .08), '#FFF6E6', .012)
@shape
def aircon():
    k = Kit().box(.85, .34, .62, (0, -.2, 0), '#EFE8DC', .05, 2); k.cyl(.23, .23, .03, (-.12, -.385, .31), '#C9C2B6', 14, RX(90)); k.cyl(.07, .07, .03, (-.12, -.41, .31), '#EFE8DC', 8, RX(90))
    for x in (-.3, .3): k.box(.06, .4, .06, (x, -.18, -.06), '#B9AD9E', .01)
    return k
@shape
def watertank():
    k = Kit().cyl(.8, .74, 1.15, (0, 0, .3), WHITE, 18, bev=.09, tint=1).cyl(.7, .25, .2, (0, 0, 1.45), WHITE, 18, tint=1).cyl(.16, .16, .1, (0, 0, 1.63), '#d8cdbd', 10)
    for z in (.62, 1.02): k.cyl(.83, .83, .06, (0, 0, z), WHITE, 18, tint=1)
    for x, y in ((-.5, -.5), (.5, -.5), (-.5, .5), (.5, .5)): k.box(.14, .14, .32, (x, y, 0), '#B9AD9E', .02)
    return k
@shape
def hut():       # 계단실(옥탑): 장식용 추정 모델
    k = Kit().box(2.5, 2.3, 2.1, (0, 0, 0), WHITE, .08, 2, tint=1).box(2.75, 2.55, .2, (0, 0, 2.08), WHITE, .07, 2); k.box(.8, .06, 1.7, (-.4, -1.17, 0), '#B98E78', .03); k.box(.55, .05, .5, (.62, -1.17, 1.0), '#9DBFCE', .02)
    return k
@shape
def chimney(): return Kit().box(.5, .5, 1.0, (0, 0, 0), '#D9A58F', .04).box(.64, .64, .16, (0, 0, .95), WHITE, .04).cyl(.13, .11, .22, (0, 0, 1.1), '#B98E78', 8)
@shape
def tiles():     # 기와 눈썹지붕 골(폭 1, 경사길이 1)
    k = Kit()
    for i in range(4): 
        for j in range(3): k.cyl(.105, .09, .36, (-.375+i*.25, -.0+j*.33, .015), WHITE, 5, RX(-90), tint=1, grad=(.93, 1.04))
    return k
def _tree(kind, seed):
    k = Kit(); rnd = random.Random(seed); g = ['#93B277', '#83A56C', '#A2BD80', '#78A07A']
    if kind == 'egg':
        k.cyl(.17, .12, .9, (0, 0, 0), '#A07C62', 8); k.ball(1, (0, 0, 2.15), g[seed % 4], 3, (.98, .98, 1.5), .035, seed, grad=(.72, 1.12))
    elif kind == 'puff':
        k.cyl(.17, .11, 1.3, (0, 0, 0), '#A07C62', 8)
        for x, y, z, r in ((0, 0, 2.1, 1.0), (.62, .15, 1.75, .66), (-.55, .3, 1.8, .7), (.05, -.6, 1.7, .62), (.1, .1, 2.8, .62)): k.ball(r, (x, y, z), g[(seed+int(r*10)) % 4], 2, noise=.05, seed=seed+int(z*9), grad=(.78, 1.1))
    else:
        k.cyl(.16, .11, .7, (0, 0, 0), '#A07C62', 8)
        for z, r, h in ((.5, 1.0, 1.4), (1.25, .8, 1.3), (2.05, .56, 1.25)): k.cyl(r, .1, h, (0, 0, z), g[3], 14, bev=.12, grad=(.75, 1.15))
    return k
@shape
def tree_a(): return _tree('egg', 0)
@shape
def tree_b(): return _tree('egg', 5)
@shape
def tree_c(): return _tree('puff', 2)
@shape
def tree_d(): return _tree('cone', 3)
@shape
def bush():
    k = Kit()
    for i, (x, r) in enumerate(((-.4, .36), (0, .45), (.42, .34))): k.ball(r, (x, .05*(i % 2), r*.7), ['#93B277', '#83A56C', '#A2BD80'][i], 2, noise=.06, seed=i, grad=(.75, 1.1))
    return k
@shape
def planter():
    k = Kit().cyl(.27, .33, .46, (0, 0, 0), '#D79C80', 12, bev=.03).cyl(.36, .36, .09, (0, 0, .42), '#E3AE93', 12, bev=.02)
    for i in range(6): a = i*1.047; k.ball(.17, (.16*math.cos(a), .16*math.sin(a), .6+.06*(i % 2)), '#8CAD75', 1, noise=.08, seed=i)
    for i in range(6): a = i*1.047+.5; k.ball(.07, (.2*math.cos(a), .2*math.sin(a), .74), ['#EFA8B2', '#F6DC95', '#FFF4EA'][i % 3], 1)
    return k
@shape
def planter_long():
    k = Kit().box(1.3, .4, .38, (0, 0, 0), '#B8947A', .04)
    for i in range(7): k.ball(.18, (-.52+i*.173, .03*(-1)**i, .47), ['#8CAD75', '#9DBA7E'][i % 2], 1, noise=.08, seed=i)
    for i in range(6): k.ball(.075, (-.45+i*.18, -.1, .62), ['#EFA8B2', '#C5B8D8', '#F6DC95'][i % 3], 1)
    return k
@shape
def bench():
    k = Kit()
    for i in range(3): k.box(1.6, .13, .06, (0, -.16+i*.16, .44), '#C49A78', .02)
    for i in range(2): k.box(1.6, .06, .13, (0, .24, .62+i*.18), '#C49A78', .02)
    for x in (-.62, .62): k.box(.09, .48, .44, (x, 0, 0), '#7d8f86', .02).box(.09, .07, .5, (x, .27, .42), '#7d8f86', .02)
    return k
@shape
def lamp():
    k = Kit().cyl(.17, .13, .22, (0, 0, 0), '#6d6259', 10, bev=.03).cyl(.055, .045, 3.1, (0, 0, .2), '#6d6259', 8).box(.42, .42, .06, (0, 0, 3.25), '#6d6259', .02)
    k.cyl(.13, .2, .42, (0, 0, 3.3), '#FFE3A6', 6, glow=.75).cyl(.27, .05, .2, (0, 0, 3.72), '#6d6259', 6); k.ball(.05, (0, 0, 3.95), '#6d6259', 1); return k
@shape
def pole():      # 전봇대
    k = Kit().cyl(.15, .11, 7.2, (0, 0, 0), '#BDB3A6', 10, grad=(.85, 1)); k.box(1.5, .1, .1, (0, 0, 6.5), '#9b8f83', .02).box(1.1, .1, .1, (0, 0, 5.95), '#9b8f83', .02)
    for x in (-.65, -.3, .3, .65): k.cyl(.05, .035, .16, (x, 0, 6.6), '#F3E9DC', 7)
    k.cyl(.23, .23, .62, (.32, 0, 5.05), '#C9C2B6', 12, bev=.04); 
    for z in (.5, .9, 1.3): k.cyl(.155, .152, .2, (0, 0, z), '#F2D28B' if z != .9 else '#8a7f75', 10)
    return k
@shape
def mailbox(): return Kit().box(.12, .12, .55, (0, 0, 0), '#8a7265', .02).box(.52, .42, .62, (0, 0, .5), '#D98880', .09, 3).box(.34, .03, .06, (0, -.215, .88), '#7a4a45', .01).box(.24, .02, .16, (0, -.215, .64), WHITE, .01)
@shape
def aboard():
    k = Kit()
    for s in (-1, 1): k.box(.56, .05, .86, (0, s*.17, .02), '#B08A6E', .02, rot=RX(s*11)).box(.44, .02, .62, (0, s*.205, .15), '#6b7f74', .01, rot=RX(s*11))
    k.box(.26, .02, .05, (0, -.17, .6), WHITE, .0, rot=RX(-11)).box(.3, .02, .04, (0, -.19, .46), '#F2D28B', .0, rot=RX(-11)); return k
@shape
def crates():
    k = Kit(); rnd = random.Random(2)
    for x, z, y in ((-.42, 0, 0), (.42, 0, 0), (0, .36, .1)):
        k.box(.74, .52, .3, (x, y, z), '#C9A27F', .025).box(.64, .42, .04, (x, y, z+.28), '#8a6a52', 0)
        for i in range(8): k.ball(.105, (x-.24+(i % 4)*.16, y-.1+(i//4)*.2, z+.35), [['#E79A86', '#F2C77F', '#A9C48B'][int((x+.5)*2) % 3]][0], 1, noise=.05, seed=i)
    return k
@shape
def bicycle():
    k = Kit()
    for x in (-.52, .52):
        bm = bmesh.new(); prev = []
        n, m, R, r = 18, 5, .33, .035
        vs = [[bm.verts.new(((R+r*math.cos(b))*math.cos(a), r*math.sin(b), (R+r*math.cos(b))*math.sin(a))) for b in [2*math.pi*j/m for j in range(m)]] for a in [2*math.pi*i/n for i in range(n)]]
        for i in range(n):
            for j in range(m): bm.faces.new((vs[i][j], vs[(i+1) % n][j], vs[(i+1) % n][(j+1) % m], vs[i][(j+1) % m]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); k.add(bm, '#6d6259', Matrix.Translation((x, 0, .37))); k.cyl(.05, .05, .08, (x, .04, .37), '#d8cdbd', 7, RX(90))
    def bar(a, b, c=WHITE, r=.028, t=1):
        a, b = Vector(a), Vector(b); d = b-a; k.cyl(r, r, d.length, a, c, 6, d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), tint=t)
    bar((-.52, 0, .37), (-.1, 0, .37)); bar((-.1, 0, .37), (-.22, 0, .86)); bar((-.52, 0, .37), (-.2, 0, .78)); bar((-.2, 0, .78), (.38, 0, .82)); bar((-.1, 0, .37), (.38, 0, .78)); bar((.52, 0, .37), (.36, 0, .98)); bar((.34, -.24, 1.0), (.34, .24, 1.0), '#6d6259', .022, 0)
    k.box(.27, .15, .07, (-.24, 0, .87), '#8a6a52', .03, 2); k.box(.3, .34, .22, (.6, 0, .78), '#C9A27F', .03); return k
@shape
def car():       # 장난감 자동차: 앞 = -Y
    k = Kit(); k.box(1.62, 3.5, .62, (0, 0, .28), WHITE, .24, 4, tint=1); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        up = v.co.z > 0; v.co = Vector((v.co.x*(1.18 if up else 1.44), v.co.y*(1.25 if up else 2.1)+.18, .82 if not up else 1.42))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.17, segments=3, affect='EDGES'); k.add(bm, WHITE, tint=1)
    for x in (-1, 1):
        k.box(.05, 1.35, .34, (x*.655, .18, .93), '#7c98a6', .02, rot=RY(-x*12)); k.box(.06, .07, .4, (x*.66, .2, .92), WHITE, .01, rot=RY(-x*12), tint=1)
        for y in (-1.08, 1.12): k.cyl(.33, .33, .22, (x*.72+(.11 if x < 0 else -.11)*0-.11, y, .33), '#6d6259', 14, RY(90), bev=.05).cyl(.16, .16, .25, (x*.72-.125, y, .33), '#E9DFD0', 10, RY(90))
        k.ball(.15, (x*.52, -1.68, .64), '#FFF1CF', 2, (1, .5, 1), glow=.25); k.ball(.1, (x*.58, 1.7, .62), '#D98880', 1, (1, .5, 1))
    k.box(1.06, .05, .36, (0, -.68, .93), '#7c98a6', .03, rot=RX(-29)); k.box(1.02, .05, .32, (0, 1.05, .94), '#7c98a6', .03, rot=RX(28))
    for y in (-1.74, 1.74): k.box(1.36, .13, .13, (0, y, .36), '#EDE4D6', .05, 2)
    return k

# ---------------- 원거리용(LOD1): 같은 자리·같은 색, 형태만 단순. 여기 없는 모듈은 멀리서 생략한다.
LO = {}
def lo(*names):
    def d(f):
        for n in names: LO[n] = (lambda n=n: f(n))
        return f
    return d
@lo('win_a', 'win_b', 'win_tall', 'win_box', 'win_wide')
def _lw(n):
    w, h, g, l = dict(win_a=(1.05, 1.35, '#a9c0c9', 0), win_b=(1.05, 1.35, '#F7CF8E', .4), win_tall=(.95, 1.5, '#8fb2c4', 0), win_box=(1.05, 1.3, '#a9c0c9', 0), win_wide=(2.0, 1.4, '#adc6d1', 0))[n]
    k = Kit(); quad(k, -w/2-.1, w/2+.1, -.16, h+.1, -.05, WHITE, tint=1); quad(k, -w/2, w/2, 0, h, -.07, g, glow=l); quad(k, -.03, .03, 0, h, -.09, WHITE, tint=1)
    if n == 'win_tall':
        for x in (-.74, .74): quad(k, x-.18, x+.18, 0, h, -.06, '#9DB79F')
    return k
@lo('shopwin')
def _ls(n): k = Kit(); quad(k, -1.15, 1.15, 0, 2.52, -.06, WHITE, tint=1); quad(k, -1.05, -.05, .44, 1.95, -.08, '#F3C98F', glow=.5); quad(k, .05, 1.05, .44, 1.95, -.08, '#F3C98F', glow=.5); return k
@lo('shopdoor', 'housedoor')
def _ld(n): k = Kit(); quad(k, -.6, .6, 0, 2.4, -.06, WHITE, tint=1); quad(k, -.35, .35, .7, 2.1, -.08, '#F7D9A0', glow=.35); return k
@lo('awning')
def _la(n):
    k = Kit()
    for x, c, t in ((-.35, '#ffffff', 1), (0, WHITE, 0)): quad(k, x, x+.35, .1, .62, -.95, c, 0, tint=t); quad(k, x, x+.35, -.18, .1, -1, c, -.95, tint=t)
    return k
@lo('signboard')
def _lb(n): return Kit().box(1, .16, .56, (0, -.08, 0), WHITE, 0, tint=1)
@lo('tiles')
def _lt(n):
    k = Kit()
    for i in range(4): bm = bmesh.new(); x = -.375+i*.25; k.add(_strip(bm, x), WHITE, tint=1)
    return k
def _strip(bm, x):
    a = [[bm.verts.new((x+dx, y, z)) for dx, z in ((-.12, .0), (0, .1), (.12, .0))] for y in (0, 1)]
    for i in range(2): bm.faces.new((a[0][i], a[0][i+1], a[1][i+1], a[1][i]))
    return bm
@lo('tree_a', 'tree_b')
def _l1(n): return Kit().ball(1, (0, 0, 2.05), '#93B277' if n == 'tree_a' else '#83A56C', 2, (.98, .98, 1.5), grad=(.72, 1.12))
@lo('tree_c')
def _l2(n): return Kit().ball(1.15, (0, 0, 2.1), '#A2BD80', 2, (1.05, 1.05, .95), grad=(.75, 1.1)).ball(.62, (.1, .1, 2.95), '#93B277', 1)
@lo('tree_d')
def _l3(n): return Kit().cyl(1.0, .1, 2.8, (0, 0, .5), '#78A07A', 8, grad=(.75, 1.15))
@lo('car')
def _l4(n): return Kit().box(1.55, 3.4, .62, (0, 0, .25), WHITE, .2, tint=1).box(1.25, 1.7, .55, (0, .18, .85), '#A9BDC4', .16).box(1.15, 1.45, .1, (0, .18, 1.36), WHITE, 0, tint=1)
@lo('hut')
def _l5(n): return Kit().box(2.5, 2.3, 2.1, (0, 0, 0), WHITE, 0, tint=1).box(2.75, 2.55, .2, (0, 0, 2.08), WHITE, 0)
@lo('watertank')
def _l6(n): return Kit().cyl(.8, .76, 1.3, (0, 0, .2), WHITE, 8, tint=1)
@lo('chimney')
def _l7(n): return Kit().box(.55, .55, 1.1, (0, 0, 0), '#D9A58F', 0)
@lo('aircon')
def _l8(n): return Kit().box(.85, .34, .62, (0, -.2, 0), '#EFE8DC', 0)
@lo('bush')
def _l9(n): return Kit().ball(.5, (0, 0, .3), '#93B277', 1, (1.4, .9, .9))
@lo('pole')
def _l10(n): return Kit().cyl(.14, .11, 7.2, (0, 0, 0), '#BDB3A6', 5)
@lo('lamp')
def _l11(n): return Kit().cyl(.06, .05, 3.3, (0, 0, 0), '#6d6259', 4).cyl(.15, .2, .45, (0, 0, 3.3), '#FFE3A6', 5, glow=.7)
