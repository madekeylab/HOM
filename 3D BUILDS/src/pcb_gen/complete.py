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
CLEAR, EDGE, HOLE = 0.16, 0.35, 0.22
VIA_R, VIA_DRILL, VIA_COST = 0.25, 0.3, 12


def _raster(size, org, polys):
    # drawn four times finer and sampled at the grid points, so a 0.4 mm pitch pad keeps its way out
    im = Image.new("1", (size[0] * 4, size[1] * 4)); d = ImageDraw.Draw(im)
    for poly in polys:
        for i in range(poly.OutlineCount()):
            o = poly.Outline(i)
            d.polygon([((o.CPoint(j).x / 1e6 - org[0]) / G * 4, (o.CPoint(j).y / 1e6 - org[1]) / G * 4) for j in range(o.PointCount())], fill=1, outline=1)
    return np.array(im)[::4, ::4].T


def _poly(item, layer, grow):
    p = pcbnew.SHAPE_POLY_SET()
    item.TransformShapeToPolygon(p, layer, FromMM(grow), FromMM(0.01), pcbnew.ERROR_OUTSIDE)
    return p


def _circle(pos, r):
    import math
    p = pcbnew.SHAPE_POLY_SET(); p.NewOutline()
    for k in range(32): p.Append(int(pos.x + FromMM(r) * math.cos(k * math.pi / 16)), int(pos.y + FromMM(r) * math.sin(k * math.pi / 16)))
    return p


def complete(board, skip=("GND",), rounds=90):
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
        new = _add(board, net, path, org, w, groups)
        ripped = _rip(board, net, new)
        for k, x, y in path: history[k, max(x - 1, 0):x + 2, max(y - 1, 0):y + 2] += 12 if ripped else 0
        print("joined", net, "taking up", sorted(ripped), flush=True)
        joined.append(net)
        for n in [net] + sorted(ripped - set(skip)):   # the ground pour makes good its own
            if n not in queue: queue.append(n)
    _prune(board, ())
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


def _ends(i):
    return [i.GetPosition()] if i.Type() in (pcbnew.PCB_PAD_T, pcbnew.PCB_VIA_T) else [i.GetStart(), i.GetEnd()]


def _touch(a, b):
    """KiCad counts two items as joined when an end of one lies on the other, so ask for the same."""
    return any(a.IsOnLayer(l) and b.IsOnLayer(l) for l in (F_Cu, B_Cu)) and (any(b.HitTest(p) for p in _ends(a)) or any(a.HitTest(p) for p in _ends(b)))


def _prune(board, skip):
    """Drop track ends that lead nowhere."""
    nets = {}
    for i in list(board.GetPads()) + list(board.GetTracks()): nets.setdefault(i.GetNetname(), []).append(i)
    n = 0
    for net, items in nets.items():
        if net in skip: continue
        again = True
        while again:
            again = False
            for t in [i for i in items if i.Type() != pcbnew.PCB_PAD_T and not i.IsLocked()]:
                rest = [o for o in items if o is not t and _touch(t, o)]
                if t.Type() == pcbnew.PCB_VIA_T:
                    if len({l for o in rest for l in (F_Cu, B_Cu) if o.IsOnLayer(l)}) < 2 and len(rest) < 2:
                        items.remove(t); board.Delete(t); n += 1; again = True
                    continue
                a, b = _ends(t)
                loose = [e for e in (a, b) if not any(o.HitTest(e) or any((p - e).EuclideanNorm() < t.GetWidth() / 2 for p in _ends(o)) for o in rest)]
                if t.GetLength() < t.GetWidth() and any(all(o.HitTest(e) for o in rest) for e in (a, b)):   # its neighbours meet without it
                    items.remove(t); board.Delete(t); n += 1; again = True
                    continue
                if not loose: continue
                # cut back to the last thing joined along the way, or take the whole piece out
                keep = [p for o in rest for p in _ends(o) if t.HitTest(p)]
                far = b if loose[0] == a else a
                end = max(keep, key=lambda p: (p - far).EuclideanNorm(), default=None) if len(loose) == 1 else None
                if end is None or (end - far).EuclideanNorm() < FromMM(0.02):
                    if not all(o.HitTest(far) for o in rest): continue
                    items.remove(t); board.Delete(t); n += 1; again = True
                elif (end - loose[0]).EuclideanNorm() > FromMM(0.02):
                    (t.SetStart if loose[0] == a else t.SetEnd)(end); n += 1; again = True
    return n


def _snap(items, at, layer):
    """The point on the nearest copper centre line (or pad or via centre) to join a path end to."""
    best = None
    for i in items:
        if not i.IsOnLayer(layer): continue
        e = _ends(i)
        if len(e) == 1: p = e[0]
        else: p = pcbnew.SEG(e[0], e[1]).NearestPoint(at)
        d = (p - at).EuclideanNorm()
        if best is None or d < best[0]: best = (d, p)
    return best[1] if best else at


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
            if _touch(a, b):
                parent[find(i)] = find(j)
    g = {}
    for i, it in enumerate(items): g.setdefault(find(i), []).append(it)
    return sorted(g.values(), key=len)


def _search(board, net, groups, org, size, w, history):
    other = [i for i in list(board.GetPads()) + [t for t in board.GetTracks() if t.IsLocked()] if i.GetNetname() != net or i.GetNetname() == ""]
    soft = [t for t in board.GetTracks() if t.GetNetname() != net and not t.IsLocked()]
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


def _add(board, net, path, org, w, groups):
    code = board.FindNet(net)
    at = lambda n: VECTOR2I(FromMM(round(org[0] + n[1] * G, 3)), FromMM(round(org[1] + n[2] * G, 3)))
    i, new = 0, []
    for n, items in ((path[0], groups[0]), (path[-1], [i for g in groups[1:] for i in g])):
        l = (F_Cu, B_Cu)[n[0]]; a = at(n); b = _snap(items, a, l)
        if a != b:
            t = pcbnew.PCB_TRACK(board); t.SetStart(a); t.SetEnd(b); t.SetLayer(l); t.SetWidth(FromMM(w)); t.SetNet(code); board.Add(t); new.append(t)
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
