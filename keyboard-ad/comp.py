"""Composite blueprint, dimensions, labels: python comp.py EXRDIR OUTDIR f0 f1 ..."""
import sys, os, numpy as np, OpenEXR
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, zoom
import timeline as T
W, H = T.W, T.H; FD = os.environ['KB_FONT_DIR']
F = lambda w, s: ImageFont.truetype(f'{FD}/Pretendard-{w}.otf', s*SS)
SS = 2
PAPER, DEEP = np.array([24, 72, 160.])/255, np.array([9, 32, 88.])/255
LINE, ORANGE = (226, 238, 255), (255, 140, 66)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
LABELS = [('caps', '키캡', 'PBT 104개'), ('top', '상판', 'CNC 알루미늄'), ('switch', '스위치', '리니어 104개'), ('plate', '보강판', '황동 1.5 mm'),
          ('pcb', '기판', '핫스왑 PCB'), ('foam', '흡음재', '타건음 정리'), ('bottom', '하판', 'CNC 알루미늄')]
Z = dict(caps=1.45, top=1.1, switch=1., plate=.84, pcb=.53, foam=.38, bottom=.45)

def load(p):
    c = {k.split('.', 1)[1]: v.pixels for part in OpenEXR.File(p).parts for k, v in part.channels.items()}
    a = np.dstack([c['Combined'], c['Normal.X'], c['Normal.Y'], c['Normal.Z'], c['ID.X']]).astype(np.float32)
    if a.shape[1] != W: a = np.dstack([zoom(a[..., i], (H/a.shape[0], W/a.shape[1]), order=3) for i in range(8)])
    a = np.nan_to_num(a); a[np.abs(a[..., 7]) < 1e-4, 4:7] = 0     # shadow-catcher floor carries normals but no ID: drop it
    return a
def tone(x):   # soft-shoulder curve, then sRGB
    x = np.maximum(x, 0)*1.0; x = np.where(x < .6, x, .6+.4*(1-np.exp(-(x-.6)/.4)))
    return np.where(x < .0031, x*12.92, 1.055*np.maximum(x, 1e-6)**(1/2.4)-.055)
def edges(a):
    g = 0
    for i, k in ((4, 1), (5, 1), (6, 1), (7, 5), (3, 1.5)):
        c = a[..., i]*k
        if i == 3: c = (a[..., 4:7]**2).sum(-1).clip(0, 1)*1.5   # object mask, ignores caught shadow
        gx = np.abs(np.roll(c, -1, 1)-c); gy = np.abs(np.roll(c, -1, 0)-c); g = np.maximum(g, np.maximum(gx, gy))
    return np.clip((g-.10)*2.6, 0, 1)

def floor_uv(t):
    r, u, b, c, f = map(np.array, T.cam_basis(t))
    d = ((xx-W/2)/f)[..., None]*r+((H/2-yy)/f)[..., None]*u-b
    s = -c[2]/np.minimum(d[..., 2], -1e-3); return c[0]+s*d[..., 0], c[1]+s*d[..., 1], s
def background(t):
    x, y, s = floor_uv(t); px = s/T.cam_basis(t)[4]    # units per pixel
    v = np.hypot((xx-W/2)/W, (yy-H*.52)/H*1.1); bg = PAPER+(DEEP-PAPER)*np.clip(v*1.5, 0, 1)[..., None]
    pit = np.sin(np.radians(T.camera(t)[1]))
    def grid(step, wid):
        gx = np.abs((x/step+.5) % 1-.5)*step/px; gy = np.abs((y/step+.5) % 1-.5)*step/px*pit
        return np.clip(wid-np.minimum(gx, gy), 0, 1)
    g = np.maximum(grid(1, 1.1)*.10, grid(5, 1.5)*.20)
    return bg+(1-bg)*g[..., None]

class Ink:
    def __init__(s): s.im = Image.new('RGBA', (W*SS, H*SS), (*LINE, 0)); s.d = ImageDraw.Draw(s.im)
    def line(s, p, q, a=1, w=2, col=LINE, k=1):
        q = (p[0]+(q[0]-p[0])*k, p[1]+(q[1]-p[1])*k)
        if a > 0 and k > 0: s.d.line([p[0]*SS, p[1]*SS, q[0]*SS, q[1]*SS], fill=(*col, int(255*a)), width=int(w*SS))
    def text(s, p, str_, f, a=1, col=LINE, anchor='lm'):
        if a > .01: s.d.text((p[0]*SS, p[1]*SS), str_, font=f, fill=(*col, int(255*a)), anchor=anchor)
    def dot(s, p, r, a, col):
        if a > 0: s.d.ellipse([(p[0]-r)*SS, (p[1]-r)*SS, (p[0]+r)*SS, (p[1]+r)*SS], fill=(*col, int(255*a)))
    def over(s, img):
        a = np.asarray(s.im.resize((W, H), Image.LANCZOS)).astype(np.float32)/255
        return img*(1-a[..., 3:])+a[..., :3]*a[..., 3:]

def floor_dims(ink, t):
    a = T.seg(t, .15, .6)*(1-T.seg(t, 1.0, 1.7))+T.seg(t, 8.5, 9.1)
    k = T.seg(t, .15, .9) if t < 5 else T.seg(t, 8.5, 9.2)
    if a <= 0: return
    P = lambda x, y: T.project((x, y, 0), t)
    def dim(p, q, off, lab, side):
        n = lambda v, m: (v[0]+off[0]*m, v[1]+off[1]*m)
        ink.line(P(*n(p, .25)), P(*n(p, 1.15)), a); ink.line(P(*n(q, .25)), P(*n(q, 1.15)), a)
        A, B = P(*n(p, 1)), P(*n(q, 1)); ink.line(A, B, a, 2.5, k=k)
        for c in (A, B): ink.dot(c, 6, a, ORANGE)
        if side: m, an = P(*n(((p[0]+q[0])/2, (p[1]+q[1])/2), side)), 'mm'
        else: m, an = (A[0]+(B[0]-A[0])*.22-22, A[1]+(B[1]-A[1])*.22), 'rm'
        ink.text(m, lab, F('SemiBold', 40), a*T.clamp(k*2-1), anchor=an)
    dim((-T.OW/2, -T.OH/2), (T.OW/2, -T.OH/2), (0, -1.7), '446 mm', 2.9)
    dim((-T.OW/2, -T.OH/2), (-T.OW/2, T.OH/2), (-1.4, 0), '141 mm', None)

def callouts(ink, t):
    for i, (k, name, sub) in enumerate(LABELS):
        s = T.seg(t, 2.1+.12*i, 2.6+.12*i); t1 = min(T.IN.get(k, 5.95), 6.4); e = 1-T.seg(t, t1-.25, t1+.02); a = s*e
        if a <= 0: continue
        c = T.project((-T.OW/2, T.OH/2-.3, Z[k]+T.lift(k, t)), t)
        y = c[1]-18; x = 48
        ink.text((x, y), str(7-i), F('Bold', 44), a, ORANGE); ink.text((x+40, y), name, F('Bold', 44), a)
        ink.text((x+40, y+42), sub, F('Medium', 30), a*.85)
        w = ink.d.textlength(name, F('Bold', 44))/SS
        ink.line((x+52+w, c[1]-18), (c[0], c[1]), a, 2, ORANGE, s)
        ink.dot(c, 6, a*T.clamp(s*3-2), ORANGE)

def titles(ink, t):
    def block(a, l1, l2, y, rise):
        ink.text((W/2, y+rise), l1, F('ExtraBold', 104), a, (255, 255, 255), 'mm'); ink.text((W/2, y+98+rise), l2, F('Medium', 44), a, anchor='mm')
    a = 1-T.seg(t, 1.1, 1.6)
    if a > 0: block(a, 'MADEKEY', '커스텀 키보드 분해 · 조립 설계 도면', 330, 0)
    a = T.seg(t, 8.35, 8.95)
    if a > 0: block(a, '메이드키', 'MADEKEY 풀배열 커스텀 키보드', 330, 24*(1-a))

def frame(args):
    src, out, f = args; t = f/T.FPS; a = load(f'{src}/{f:04d}.exr'); bg = background(t)
    y0 = T.lerp(-60, H+60, T.clamp((t-T.SCAN[0])/(T.SCAN[1]-T.SCAN[0])))
    real = np.clip((y0-yy)/6, 0, 1)[..., None] if t >= T.SCAN[0] else np.zeros((H, W, 1))
    e = edges(a); mask = (a[..., 4:7]**2).sum(-1).clip(0, 1)
    img = bg
    if real.min() < 1:
        rev = np.clip((T.lerp(-200, W+300, T.seg(t, -.8, 1.0))-xx-.35*(yy-H/2))/160, 0, 1) if t < 1.3 else 1.
        body = bg*(1-.45*(mask*rev)[..., None])+DEEP*(.45*(mask*rev)[..., None])
        img = body+(np.array(LINE)/255-body)*(np.clip(e*.95+gaussian_filter(e, 5)*.25, 0, 1)*rev)[..., None]
    if real.max() > 0:
        al = a[..., 3:4].clip(0, 1); rgb = tone(a[..., :3]/np.maximum(al, 1e-4))
        comp = rgb*al+bg*(1-al); img = img*(1-real)+comp*real
        if t < T.SCAN[1]:
            d = np.abs(yy-y0); img = img+(np.exp(-d/2.5)*.9+np.exp(-d/45)*.22)[..., None]*np.array([1., .62, .35])
    ink = Ink(); floor_dims(ink, t) if t < 5 or t > 8.4 else None
    callouts(ink, t); titles(ink, t); img = ink.over(img)
    img += np.random.default_rng(f).normal(0, .006, (H, W, 1))      # breaks gradient banding
    Image.fromarray((img.clip(0, 1)*255+.5).astype(np.uint8)).save(f'{out}/{f:04d}.png', compress_level=1)
if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    with Pool(4) as p: p.map(frame, [(sys.argv[1], sys.argv[2], int(f)) for f in sys.argv[3:]], chunksize=1)
