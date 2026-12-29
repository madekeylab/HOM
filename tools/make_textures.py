"""골목 박석(R)·돌마다 밝기(G)·보도블록 줄눈(B). 4m×4m 이음매 없는 타일."""
import numpy as np, pathlib
from PIL import Image
from scipy.ndimage import gaussian_filter
N = 512; r = np.random.default_rng(2); y, x = np.mgrid[0:N, 0:N]/N*4
rows, cols = 16, 10; rh = 4/rows; R = np.zeros((N, N)); G = R.copy()
wob = lambda s, a: gaussian_filter(r.normal(size=(N, N)), s, mode='wrap')*a*s
x2, y2 = x+wob(9, .035), y+wob(9, .03)
j = np.floor(y2/rh).astype(int) % rows; off = (j % 2)*.5+r.uniform(-.12, .12, rows)[j]; u = x2/(4/cols)+off; i = np.floor(u).astype(int) % cols
fu, fv = np.abs(u-np.floor(u)-.5)*2, np.abs(y2/rh-np.floor(y2/rh)-.5)*2; e = (fu**7+fv**5)**(1/6); R = np.clip((1.0-e)/.16, 0, 1); R = R*R*(3-2*R)
G = r.uniform(0, 1, (rows, cols))[j, i]
s = .5; du, dv = np.abs((x/s) % 1-.5)*2, np.abs((y/s) % 1-.5)*2; B = np.clip((1-np.maximum(du, dv))/.06, 0, 1); G = G*.7+.3*r.uniform(0, 1, (8, 8))[(y/s).astype(int) % 8, (x/s).astype(int) % 8]
Image.fromarray((np.dstack([gaussian_filter(R, .7, mode='wrap'), G, gaussian_filter(B, .7, mode='wrap')])*255).astype('u1')).save(pathlib.Path(__file__).resolve().parents[1]/'assets/textures/paving.png', optimize=True)
