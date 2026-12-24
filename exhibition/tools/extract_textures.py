"""Rectify the artworks out of the room photos: extract_textures.py PHOTO_DIR OUT_DIR
PHOTO_DIR holds 1.png .. 16.png at 2000x1500. Quads are TL, TR, BR, BL."""
import sys, numpy as np, cv2
src, out = sys.argv[1:3]
P = {i: cv2.imread(f'{src}/{i}.png') for i in (2, 3, 5, 6, 7, 13, 14, 16)}
Q = {
 # artworks
 'art_warhol': (3, 512, (793,366),(1087,378),(1085,669),(797,669)), 'art_cat': (6, 768, (754,389),(1112,415),(1106,764),(753,767)),
 'art_three': (6, 200, (580,581),(660,584),(660,675),(580,673)), 'art_agate': (6, 160, (593,713),(646,714),(646,748),(592,748)),
 'art_sun': (6, 256, (1258,435),(1383,441),(1380,526),(1256,522)), 'art_p1': (6, 200, (1161,621),(1237,623),(1235,687),(1159,686)),
 'art_p2': (6, 200, (1280,623),(1351,625),(1348,686),(1278,686)), 'art_p3': (6, 200, (1393,625),(1463,626),(1461,687),(1391,686)),
 'art_garden': (5, 640, (921,426),(1204,370),(1204,695),(925,697)), 'art_leaf': (2, 448, (159,315),(369,315),(369,526),(159,525)),
 'art_hat': (2, 300, (1734,488),(1859,488),(1856,635),(1735,634)), 'art_candy': (2, 300, (1491,681),(1627,683),(1624,769),(1491,767)),
 'art_beast': (13, 384, (845,618),(962,617),(962,703),(846,703)), 'art_forest': (13, 300, (1084,618),(1150,617),(1150,713),(1084,714)),
 'art_rothko': (13, 420, (63,428),(261,481),(261,670),(64,666)), 'art_ribg': (14, 420, (1302,400),(1447,359),(1443,538),(1302,547)),
 'art_ribr': (14, 256, (1072,470),(1145,450),(1145,567),(1073,576)),
}
def warp(i, quad, w, h):
    M = cv2.getPerspectiveTransform(np.float32(quad), np.float32([(0, 0), (w, 0), (w, h), (0, h)]))
    return cv2.warpPerspective(P[i], M, (w, h), flags=cv2.INTER_CUBIC)
def level(im, lo=1, hi=99.3):        # undo the flat, hazy light of the photos
    f = im.astype(np.float32); a, b = np.percentile(f, lo), np.percentile(f, hi)
    return np.clip((f-a*.8)/(b-a*.8)*250, 0, 255).astype(np.uint8)
for n, (i, w, *q) in Q.items():
    q = np.float32(q); d = lambda a, b: np.linalg.norm(q[a]-q[b])
    r = {'art_garden': 1.0, 'art_ribg': 1., 'art_ribr': .8, 'art_rothko': .82, 'art_cat': 1.}.get(n) or (d(0, 1)+d(2, 3))/(d(0, 3)+d(1, 2))
    im = level(warp(i, q, w, int(w/r)))
    cv2.imwrite(f'{out}/{n}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 86])
# view through the windows and a table-top wood sample
cv2.imwrite(f'{out}/outside.jpg', cv2.resize(P[16][470:850, 885:1405], (1024, 748), interpolation=cv2.INTER_CUBIC), [cv2.IMWRITE_JPEG_QUALITY, 82])
cv2.imwrite(f'{out}/wood.jpg', cv2.resize(level(P[7][1125:1290, 830:1060], .5, 99.9), (512, 368)), [cv2.IMWRITE_JPEG_QUALITY, 85])
print(len(Q), 'pictures')
