"""Join whatever the autorouter left open (both layers, 0.1 mm grid).

Each open connection takes the cheapest path. It may cross another net's track at a high price: that track is then
taken up and joined again the same way, and ground gets dearer each time it is fought over, so the nets settle.
"""
import heapq
import numpy as np
from PIL import Image, ImageDraw
import pcbnew
from pcbnew import VECTOR2I, FromMM, F_Cu, B_Cu

G = 0.1            # grid, mm
CLEAR, EDGE, HOLE = 0.155, 0.35, 0.22
VIA_R, VIA_DRILL, VIA_COST = 0.3, 0.3, 12


def _raster(size, org, polys):
    im = Image.new("1", size); d = ImageDraw.Draw(im)
    for poly in polys:
        for i in range(poly.OutlineCount()):
            o = poly.Outline(i)
            d.polygon([((o.CPoint(j).x / 1e6 - org[0]) / G, (o.CPoint(j).y / 1e6 - org[1]) / G) for j in range(o.PointCount())], fill=1, outline=1)
    return np.array(im).T


def _poly(item, layer, grow):
    p = pcbnew.SHAPE_POLY_SET()
    item.TransformShapeToPolygon(p, layer, FromMM(grow), FromMM(0.01), pcbnew.ERROR_OUTSIDE)
    return p


def _circle(pos, r):
    import math
    p = pcbnew.SHAPE_POLY_SET(); p.NewOutline()
    for k in range(32): p.Append(int(pos.x + FromMM(r) * math.cos(k * math.pi / 16)), int(pos.y + FromMM(r) * math.sin(k * math.pi / 16)))
    return p


def complete(board, skip=("GND",), rounds=60):
    """Add tracks for every open connection. Returns (joined, failed) net names."""
    bb = board.GetBoardEdgesBoundingBox()
    org = (bb.GetX() / 1e6, bb.GetY() / 1e6)
    size = (int(bb.GetWidth() / 1e6 / G) + 1, int(bb.GetHeight() / 1e6 / G) + 1)
    joined, failed = [], []
    queue = [n for n in sorted({p.GetNetname() for p in board.GetPads()} - {""})
             if n not in skip and not n.startswith("unconnected") and len(_groups(board, n)) > 1]
    history = np.zeros((2,) + size, np.float32)
    while queue and rounds:
        rounds -= 1
        net = queue.pop(0)
        groups = _groups(board, net)
        if len(groups) < 2: continue
        w = board.FindNet(net).GetNetClassSlow().GetTrackWidth() / 1e6
        path = _search(board, net, groups, org, size, w, history)
        if path is None:
            failed.append(net); continue
        new = _add(board, net, path, org, w)
        ripped = _rip(board, net, new)
        for k, x, y in path: history[k, max(x - 1, 0):x + 2, max(y - 1, 0):y + 2] += 3 if ripped else 0
        print("joined", net, "taking up", sorted(ripped), flush=True)
        joined.append(net)
        for n in [net] + sorted(ripped):
            if n not in queue: queue.append(n)
    return joined, failed + queue


def _rip(board, net, new):
    """Remove other nets' tracks that the new copper touches."""
    names = set()
    for t in list(board.GetTracks()):
        if t.GetNetname() == net or t.IsLocked(): continue
        if any(t.IsOnLayer(l) and n.IsOnLayer(l) and t.GetEffectiveShape(l).Collide(n.GetEffectiveShape(l), FromMM(0.15))
               for n in new for l in (F_Cu, B_Cu)):
            names.add(t.GetNetname()); board.Delete(t)
    return names


def _groups(board, net):
    """Copper of one net, split into the pieces that touch."""
    items = [p for p in board.GetPads() if p.GetNetname() == net] + [t for t in board.GetTracks() if t.GetNetname() == net]
    parent = list(range(len(items)))
    def find(i):
        while parent[i] != i: i = parent[i]
        return i
    for i, a in enumerate(items):
        for j in range(i):
            b = items[j]
            if any(a.IsOnLayer(l) and b.IsOnLayer(l) and a.GetEffectiveShape(l).Collide(b.GetEffectiveShape(l), 0) for l in (F_Cu, B_Cu)):
                parent[find(i)] = find(j)
    g = {}
    for i, it in enumerate(items): g.setdefault(find(i), []).append(it)
    return sorted(g.values(), key=len)


def _search(board, net, groups, org, size, w, history):
    other = [i for i in list(board.GetPads()) + [t for t in board.GetTracks() if t.IsLocked() or t.GetNetname() == "GND"] if i.GetNetname() != net or i.GetNetname() == ""]
    soft = [t for t in board.GetTracks() if t.GetNetname() != net and not t.IsLocked() and t.GetNetname() != "GND"]
    holes = [(p.GetPosition(), p.GetDrillSize().x / 2e6) for p in board.GetPads() if p.GetDrillSize().x]
    holes += [(t.GetPosition(), t.GetDrillValue() / 2e6) for t in board.GetTracks() if t.Type() == pcbnew.PCB_VIA_T]
    npth = [(p.GetPosition(), p.GetDrillSize().x / 2e6) for p in board.GetPads() if p.GetDrillSize().x and p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH]
    def blocked(half, via):
        out = []
        for l in (F_Cu, B_Cu):
            ps = [_poly(i, l, half + CLEAR) for i in other if i.IsOnLayer(l)]
            ps += [_circle(c, r + HOLE + half) for c, r in npth]
            if via: ps += [_circle(c, r + 0.27 + VIA_DRILL / 2) for c, r in holes]
            b = _raster(size, org, ps)
            m = int((EDGE + half) / G) + 1
            b[:m] = b[-m:] = True; b[:, :m] = b[:, -m:] = True
            out.append(b)
        return out
    trk = blocked(w / 2, False)
    near = [_raster(size, org, [_poly(i, l, w / 2 + CLEAR) for i in soft if i.IsOnLayer(l)]) for l in (F_Cu, B_Cu)]
    price = [np.where(n, 15 + h, 0).astype(float).tolist() for n, h in zip(near, history)]
    vnear = [_raster(size, org, [_poly(i, l, VIA_R + CLEAR) for i in soft if i.IsOnLayer(l)]) for l in (F_Cu, B_Cu)]
    vprice = np.where(vnear[0] | vnear[1], 60, 0).tolist()
    v = blocked(VIA_R, True); via_ok = ~(v[0] | v[1])
    start, goal = groups[0], [i for g in groups[1:] for i in g]
    def cells(items):
        r = []
        for k, l in enumerate((F_Cu, B_Cu)):
            ps = [_poly(i, l, 0) for i in items if i.IsOnLayer(l)]
            r.append(_raster(size, org, ps) & ~trk[k])
        return r
    src, dst = cells(start), cells(goal)
    dist, prev, heap = {}, {}, []
    for k in (0, 1):
        for x, y in zip(*np.nonzero(src[k])): dist[(k, int(x), int(y))] = 0; heapq.heappush(heap, (0, (k, int(x), int(y))))
    # Dijkstra; nets left open are few and the free space is small
    trk = [b.tolist() for b in trk]; dst = [b.tolist() for b in dst]; via_ok = via_ok.tolist()
    dirs = [(1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.415), (1, -1, 1.415), (-1, 1, 1.415), (-1, -1, 1.415)]
    while heap:
        d, n = heapq.heappop(heap)
        if d > dist[n]: continue
        k, x, y = n
        if dst[k][x][y]:
            path = [n]
            while n in prev: n = prev[n]; path.append(n)
            return path[::-1]
        nxt = [((k, x + dx, y + dy), c + price[k][x + dx][y + dy]) for dx, dy, c in dirs if not trk[k][x + dx][y + dy]]
        if via_ok[x][y]: nxt.append(((1 - k, x, y), VIA_COST + vprice[x][y]))
        for m, c in nxt:
            nd = d + c
            if nd < dist.get(m, 1e18): dist[m] = nd; prev[m] = n; heapq.heappush(heap, (nd, m))
    return None


def _add(board, net, path, org, w):
    code = board.FindNet(net)
    at = lambda n: VECTOR2I(FromMM(round(org[0] + n[1] * G, 3)), FromMM(round(org[1] + n[2] * G, 3)))
    i, new = 0, []
    while i < len(path) - 1:
        a, b = path[i], path[i + 1]
        if a[0] != b[0]:
            v = pcbnew.PCB_VIA(board); v.SetPosition(at(a)); v.SetDrill(FromMM(VIA_DRILL)); v.SetWidth(FromMM(2 * VIA_R)); v.SetNet(code); board.Add(v); new.append(v)
            i += 1; continue
        step = (b[1] - a[1], b[2] - a[2]); j = i + 1
        while j + 1 < len(path) and path[j + 1][0] == a[0] and (path[j + 1][1] - path[j][1], path[j + 1][2] - path[j][2]) == step: j += 1
        t = pcbnew.PCB_TRACK(board); t.SetStart(at(a)); t.SetEnd(at(path[j])); t.SetLayer((F_Cu, B_Cu)[a[0]]); t.SetWidth(FromMM(w)); t.SetNet(code); board.Add(t); new.append(t)
        i = j
    return new
