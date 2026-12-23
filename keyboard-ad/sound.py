"""Synthesised soundtrack, timed from timeline.py: python sound.py out.wav"""
import sys, wave, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
import timeline as T
R = 48000; D = T.N/T.FPS; n = int(R*D); rng = np.random.default_rng(1)
L = np.zeros((n+R*2, 2))
def put(s, t, g=1., pan=0.):
    i = max(0, int(t*R)); L[i:i+len(s), 0] += s*g*np.sqrt((1-pan)/2); L[i:i+len(s), 1] += s*g*np.sqrt((1+pan)/2)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), x)
def thock(f, d=.09, bright=.5):
    t = np.arange(int(R*d*3))/R
    return np.sin(2*np.pi*f*t*(1+.25*np.exp(-t*90)))*np.exp(-t/d*3)+bright*bp(rng.normal(size=len(t)), 1800, 6500)*np.exp(-t*260)
def whoosh(d, lo, hi):
    t = np.linspace(0, 1, int(R*d)); return bp(rng.normal(size=len(t)), lo, hi)*np.sin(np.pi*t)**2
def note(f, d, a=.02):
    t = np.arange(int(R*d))/R
    return sum(np.sin(2*np.pi*f*k*t+k)/k**2 for k in (1, 2, 3))*np.minimum(1, t/a)*np.minimum(1, (d-t)/.5).clip(0)
# bed: Dm9 -> Bbmaj7 -> F, with a soft pulse that lifts during assembly
for t0, d, ch in ((0, 3, (73.4, 146.8, 220, 261.6)), (2.6, 3.9, (58.3, 146.8, 220, 233.1)), (6, 2.5, (65.4, 164.8, 196, 293.7)), (8, 3, (87.3, 174.6, 220, 329.6))):
    for i, f in enumerate(ch): put(note(f, d, .5), t0, .045, (i-1.5)*.4)
for i in range(16, 32): put(thock(55, .16, .02), i*.25, .20 if i % 2 == 0 else .10)
for i in range(18): put(bp(rng.normal(size=900), 3000, 9000)*np.exp(-np.arange(900)/200), .02+i*.055, .10, i/9-1)   # pen strokes
for k, t in T.OUT.items(): put(whoosh(.7, 300, 2400), t, .09); put(thock(300, .03, .5), t+.05, .16)
put(whoosh(1.1, 700, 7000), T.SCAN[0], .11); put(note(880, .9), T.SCAN[1]-.1, .05)
for k, t in T.IN.items():
    hit = t+T.IN_D
    if k in T.WAVE:
        for j in range(24): put(thock({'switch': 330, 'caps': 190}[k]*rng.uniform(.93, 1.07), .05, .55), hit+T.WAVE[k]*j/23, .24, j/11.5-1)
    else: put(thock({'foam': 95, 'pcb': 210, 'plate': 420, 'top': 120}[k], .12, .4), hit, .55)
put(thock(62, .3, .25), 8.35, .7)
ir = rng.normal(size=(R, 2))*np.exp(-np.arange(R)/R*7)[:, None]
wet = np.stack([fftconvolve(L[:, c], ir[:, c])[:len(L)] for c in (0, 1)], 1)
m = (L+wet*.012)[:n]; m[-R//2:] *= np.linspace(1, 0, R//2)[:, None]
m = np.tanh(m/np.abs(m).max()*1.6)*.85
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((m*32767).astype('<i2').tobytes())
