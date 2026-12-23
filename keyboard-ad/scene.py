"""Build the keyboard and render frames: python scene.py OUTDIR SAMPLES SCALE f0 f1 ..."""
import bpy, bmesh, math, random, sys, os
from mathutils import Matrix
import timeline as T
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, col, rough=.5, metal=0., coat=0., trans=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*[((c+.055)/1.055)**2.4 if c > .04 else c/12.92 for c in col], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = trans
    a = n.new('ShaderNodeOutputAOV'); a.aov_name = 'ID'
    i = n.new('ShaderNodeObjectInfo'); m.node_tree.links.new(i.outputs['Random'], a.inputs['Value'])
    return m
alu = mat('alu', (.80, .82, .85), .32, 1.); brass = mat('brass', (.90, .68, .32), .28, 1.)
foam = mat('foam', (.17, .18, .20), .95); pcbm = mat('pcb', (.02, .27, .19), .35, 0, .5)
trace = mat('trace', (.10, .42, .30), .35, 0, .4); gold = mat('gold', (.95, .72, .35), .25, 1.)
chip = mat('chip', (.06, .06, .065), .4); steel = mat('steel', (.75, .75, .77), .25, 1.)
hous = mat('housing', (.13, .14, .16), .3, 0, .3); stem = mat('stem', (1., .42, .12), .35)
white = mat('cap_white', (.93, .92, .88), .55); navy = mat('cap_navy', (.09, .17, .36), .55)
orange = mat('cap_orange', (.98, .40, .10), .5)

parts = {k: [] for k in T.LAYERS}
def add(layer, ob, u=0.):
    parts[layer].append((ob, ob.location.z, u)); return ob
def obj(name, data, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, data); o.location = loc; sc.collection.objects.link(o); return o

def rrect(w, h, r, n=6, cx=0, cy=0):
    return [(cx+sx*(w/2-r)+r*math.cos(a0+i/n*math.pi/2), cy+sy*(h/2-r)+r*math.sin(a0+i/n*math.pi/2))
            for sx, sy, a0 in ((1, 1, 0), (-1, 1, math.pi/2), (-1, -1, math.pi), (1, -1, 1.5*math.pi)) for i in range(n+1)]

def sheet(name, loops, z0, z1, m, bev=.02):
    """Flat part with holes, extruded and chamfered."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for L in loops:
        s = c.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, L): p.co = (x, y, 0, 1)
    c.extrude = (z1-z0)/2-bev; c.bevel_depth = bev; c.bevel_resolution = 2; c.offset = -bev
    c.materials.append(m); return obj(name, c, (0, 0, (z0+z1)/2))

def box(bm, x, y, z0, z1, w, h, mi=0, tw=None, th=None):
    tw, th = tw or w, th or h
    v = [bm.verts.new((x+sx*a/2, y+sy*b/2, z)) for z, a, b in ((z0, w, h), (z1, tw, th)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f]).material_index = mi
def bmobj(name, bm, mats, bevel=0, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); [me.materials.append(m) for m in mats]
    o = obj(name, me, loc)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o

# --- 65% layout, 16 x 5 units, 68 keys
rows = [[(k, 1) for k in ['Esc', *'1234567890-=']]+[('Back', 2), ('Del', 1)],
        [('Tab', 1.5)]+[(k, 1) for k in 'QWERTYUIOP[]']+[('\\', 1.5), ('PgUp', 1)],
        [('Caps', 1.75)]+[(k, 1) for k in "ASDFGHJKL;'"]+[('Enter', 2.25), ('PgDn', 1)],
        [('Shift', 2.25)]+[(k, 1) for k in 'ZXCVBNM,./']+[('Shift', 1.75), ('↑', 1), ('End', 1)],
        [('Ctrl', 1.25), ('Win', 1.25), ('Alt', 1.25), ('', 6.25), ('Alt', 1), ('Fn', 1), ('Ctrl', 1), ('←', 1), ('↓', 1), ('→', 1)]]
keys = []
for r, row in enumerate(rows):
    x = -8.
    for lab, w in row: keys.append((lab, x+w/2, 2-r, w, r)); x += w
    assert abs(x-8) < 1e-6
assert len(keys) == 68

OW, OH = 16.9, 5.9
hole = lambda s: [rrect(s, s, .03, 2, x, y) for _, x, y, _, _ in keys]
# bottom case
add('bottom', sheet('floor', [rrect(OW, OH, .42)], .06, .3, alu, .05))
add('bottom', sheet('wall', [rrect(OW, OH, .42), rrect(16.3, 5.3, .2)], .26, .72, alu, .04))
bm = bmesh.new()
for x in (-7.2, 7.2):
    for y in (-2.2, 2.2): box(bm, x, y, 0, .07, 1., .5)
add('bottom', bmobj('feet', bm, [foam], .02))
for x in (-7.5, -2.6, 2.6, 7.5):
    for y in (-2.5, 2.5):
        add('bottom', sheet('post', [rrect(.36, .36, .179, 8, x, y), rrect(.16, .16, .079, 6, x, y)], .28, .46, brass, .015))
# foam
add('foam', sheet('foam', [rrect(16.2, 5.2, .18)]+[rrect(.5, .5, .249, 6, x, y) for _, x, y, _, _ in keys], .32, .45, foam, .03))
# pcb
add('pcb', sheet('pcb', [rrect(16.2, 5.2, .18)]+[rrect(.21, .21, .104, 6, x, y) for _, x, y, _, _ in keys], .49, .57, pcbm, .01))
bm = bmesh.new(); zt = .57
for _, x, y, _, _ in keys:
    for dx, dy in ((-.2, .13), (.13, .27)): box(bm, x+dx, y+dy, zt, zt+.012, .13, .13)
    box(bm, x+.3, y-.3, zt, zt+.05, .07, .14, 1)
    box(bm, x+.3, y-.3, zt, zt+.03, .06, .22, 0)
    box(bm, x-.32, y-.28, zt, zt+.03, .13, .13, 2)
box(bm, 0.5, -.5, zt, zt+.05, .34, .34, 1)
box(bm, -7.5, 2.5, zt, zt+.17, .5, .4, 3)
add('pcb', bmobj('parts', bm, [gold, chip, white, steel], .006))
bm = bmesh.new()
for r in range(5):
    for k in range(3):
        y = 2-r-.40-.045*k
        if abs(y) < 2.5: box(bm, random.uniform(-.4, .4), y, zt-.002, zt+.004, random.uniform(13, 15.4), .018)
for _, x, y, _, _ in keys:
    for k in range(2): box(bm, x-.42+.05*k, y+.05*k, zt-.002, zt+.004, .018, .82)
    box(bm, x-.3, y+.13, zt-.002, zt+.004, .24, .025); box(bm, x+.3, y, zt-.002, zt+.004, .025, .5)
add('pcb', bmobj('traces', bm, [trace]))
# plate
add('plate', sheet('plate', [rrect(16.2, 5.2, .18)]+hole(.735), .80, .88, brass, .012))
# switch (shared mesh)
bm = bmesh.new()
box(bm, 0, 0, .60, .86, .66, .66, 0, .72, .72); box(bm, 0, 0, .885, .93, .82, .82)
box(bm, 0, 0, .93, 1.18, .76, .76, 0, .56, .60)
box(bm, 0, 0, 1.17, 1.21, .34, .30, 1)
box(bm, 0, 0, 1.2, 1.38, .21, .062, 1); box(bm, 0, 0, 1.2, 1.38, .066, .21, 1)
for dx, dy in ((-.2, .13), (.13, .27)): box(bm, dx, dy, .46, .62, .05, .03, 2)
sw = bmobj('switch', bm, [hous, stem, gold], .012); sme = sw.data; bpy.data.objects.remove(sw)
for _, x, y, _, _ in keys:
    o = obj('sw', sme, (x, y, 0)); b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2
    add('switch', o, (x+8)/16)
# top case
add('top', sheet('topcase', [rrect(OW, OH, .42), rrect(16.1, 5.1, .1)], .73, 1.3, alu, .055))

# keycaps
def keycap(w, r):
    bm = bmesh.new(); z0, hgt = 1.12, [.52, .47, .44, .45, .45][r]; n = 6
    tilt = [-.09, -.05, 0, .06, .06][r]; rings = []
    bw, bh, tw, th = w-.05, .95, w-.30, .74
    def ring(ww, hh, rad, z, top):
        pts = rrect(ww, hh, rad, n, 0, .03*top); vs = []
        for x, y in pts:
            dz = top*(tilt*-y)
            if top == 1: dz -= .035*(1-min(1, (2*x/tw)**2)) if w < 3 else -.025*(1-(2*y/th)**2)
            vs.append(bm.verts.new((x, y, z+dz)))
        rings.append(vs)
    ring(bw, bh, .07, z0, 0); ring(bw, bh, .07, z0+.05, 0)
    for k in range(5):
        a = k/4*math.pi/2; e = .055
        ring(tw+2*e*math.cos(a), th+2*e*math.cos(a), .13+e*math.cos(a), z0+hgt-e+e*math.sin(a), .5+.5*math.sin(a))
    for s in (.85, .65, .42, .2): ring(tw-th*(1-s), th*s, .13*s, z0+hgt, 1)
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)):
            j = (i+1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[-1])
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new('cap'); bm.to_mesh(me); return me, z0+hgt, tilt
font = bpy.data.fonts.load(os.environ['KB_FONT'])
for lab, x, y, w, r in keys:
    me, z, tilt = keycap(w, r)
    mod = len(lab) != 1 or lab in '←↓→↑'
    m = orange if lab in ('Esc', 'Enter') else navy if mod and lab else white
    me.materials.append(m); u = (x+8)/16
    add('caps', obj('cap', me, (x, y, 0)), u)
    if lab:
        c = bpy.data.curves.new('leg', 'FONT'); c.body = lab; c.font = font; c.extrude = .003
        c.size = .42 if len(lab) == 1 else .25; c.align_x = 'CENTER'; c.align_y = 'CENTER'
        c.materials.append(white if m is not white else navy)
        o = obj('leg', c, (x, y+.03, z-.026)); o.rotation_euler.x = -math.atan(tilt); add('caps', o, u)

# --- light
fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-80, -80, 0), (80, -80, 0), (80, 80, 0), (-80, 80, 0)], [], [(0, 1, 2, 3)])
o = obj('floor', fl); o.is_shadow_catcher = True
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.42, .55, .85, 1); bg.inputs[1].default_value = .45
def area(loc, target, sx, sy, power, col):
    from mathutils import Vector
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.color = col
    o = obj('a', l, loc); o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area((-26, -14, 34), (0, 0, 8), 16, 24, 14500, (1, .95, .88))
area((24, 18, 30), (0, 0, 8), 10, 30, 13000, (.85, .92, 1))
area((8, -34, 16), (0, 0, 10), 30, 6, 4500, (1, 1, 1))

# --- render
cam = bpy.data.cameras.new('c'); co = obj('c', cam); sc.camera = co
cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.clip_end = 500
def pose(t):
    r, u, b, c, f = T.cam_basis(t)
    co.matrix_world = Matrix(((r[0], u[0], b[0], c[0]), (r[1], u[1], b[1], c[1]), (r[2], u[2], b[2], c[2]), (0, 0, 0, 1)))
    cam.lens = f/T.W*36
    for k, L in parts.items():
        for ob, z, u in L: ob.location.z = z+T.lift(k, t, u)
out, spp, scale = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); frames = [int(a) for a in sys.argv[4:]]
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.use_adaptive_sampling = False
cy.max_bounces = 4; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.caustics_reflective = False
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = T.W, T.H, scale
sc.render.film_transparent = True; sc.render.use_persistent_data = True
vl = sc.view_layers[0]; vl.use_pass_normal = True
a = vl.aovs.add(); a.name = 'ID'; a.type = 'VALUE'
im = sc.render.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'
os.makedirs(out, exist_ok=True)
for f in frames:
    p = f'{out}/{f:04d}.exr'
    if os.path.exists(p): continue
    t = f/T.FPS; pose(t)
    cy.samples = 8 if t < T.SCAN[0] else spp
    sc.render.resolution_percentage = 100 if t < T.SCAN[1] else scale     # line-art frames need no lighting quality
    sc.render.filepath = p+'.tmp.exr'; bpy.ops.render.render(write_still=True); os.rename(p+'.tmp.exr', p); print('frame', f, flush=True)
