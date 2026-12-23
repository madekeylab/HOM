"""Shared timing, layer motion and camera path (units: 1 = one key unit = 19.05 mm)."""
import math
FPS, N, W, H = 30, 300, 1080, 1920
LAYERS = ["bottom", "foam", "pcb", "plate", "switch", "top", "caps"]
GAP = 7.4
OW, OH = 23.4, 7.4                      # case footprint: 446 x 141 mm
OUT = {"caps": 1.0, "top": 1.1, "switch": 1.2, "plate": 1.3, "pcb": 1.4, "foam": 1.5}
IN = {"foam": 6.0, "pcb": 6.22, "plate": 6.44, "switch": 6.62, "top": 7.1, "caps": 7.3}
WAVE = {"switch": .32, "caps": .5}      # left-to-right stagger, seconds
OUT_D, IN_D = 1.1, .5
SCAN = (2.6, 3.7)                       # drawing -> real material wipe

def clamp(x): return max(0., min(1., x))
def smooth(x): x = clamp(x); return x*x*x*(x*(6*x-15)+10)
def seg(t, a, b): return smooth((t-a)/(b-a))
def lerp(a, b, k): return a+(b-a)*k

def lift(layer, t, u=0.):
    """Height above assembled position. u = 0..1 across the board."""
    if layer == "bottom": return 0.
    full = GAP*LAYERS.index(layer)
    if t < 5: return full*smooth((t-OUT[layer])/OUT_D)
    k = clamp((t-IN[layer]-WAVE.get(layer, 0)*u)/IN_D)
    return full*(1-k**2.4)              # accelerates, then seats

def camera(t):
    """yaw, pitch (deg), visible frame width, target z, sideways shift"""
    ex, asm, hero = seg(t, .9, 2.4), seg(t, 6.3, 8.0), seg(t, 6.6, 8.6)
    yaw = lerp(-38, -24, ex) - 1.4*t
    yaw = lerp(yaw, -47 + 2.2*(t-8.6), hero)
    pitch = lerp(lerp(46, 24, ex), 52, hero)
    width = lerp(lerp(29.5, 34.6, ex), 27.4-.4*max(0, t-8), asm)
    tz = lerp(lerp(.6, 23.2, ex), .9, asm)
    sh = lerp(lerp(-.9, -4.4, ex), -.7, asm)
    return yaw, pitch, width, tz, sh

DIST = 130.
def cam_basis(t):
    yaw, p, w, tz, sh = camera(t); y, p = math.radians(yaw), math.radians(p)
    back = (math.sin(y)*math.cos(p), -math.cos(y)*math.cos(p), math.sin(p))
    right = (math.cos(y), math.sin(y), 0.)
    up = (back[1]*right[2]-back[2]*right[1], back[2]*right[0]-back[0]*right[2], back[0]*right[1]-back[1]*right[0])
    pos = tuple(b*DIST+c for b, c in zip(back, (right[0]*sh, right[1]*sh, tz)))
    return right, up, back, pos, DIST*W/w   # last: focal length in px

def project(P, t):
    r, u, b, c, f = cam_basis(t)
    d = [P[i]-c[i] for i in range(3)]
    dot = lambda a: sum(a[i]*d[i] for i in range(3))
    z = -dot(b)
    return W/2+f*dot(r)/z, H/2-f*dot(u)/z
