#!/usr/bin/env python3
"""108키 키보드 PCB 생성기 (KiCad 7 pcbnew). 실행: python3 generate.py
배치 -> 배선 -> GND 채움 -> DRC -> 거버/드릴/BOM/좌표 파일. 단위 mm."""
import csv, heapq, json, math, os, subprocess, sys, zipfile
import numpy as np, pcbnew
HERE = os.path.dirname(os.path.abspath(__file__))
FP = '/usr/share/kicad/footprints/'
U = 19.05; KX, KY = 5.0, 29.0                   # 키 배열 왼쪽 위
W = KX*2 + 22.5*U; H = KY + 6.25*U + 3          # 기판 크기
TW, CLR, VIA, VDR = 0.25, 0.2, 0.6, 0.3

# ── 배열: (이름, 폭u, 행, 열). None은 빈칸
def layout():
    out = []
    def row(r, y, x, items):
        for it in items:
            if it[0] is None: x += it[1]; continue
            n, w, c = it[:3]; rr = it[3] if len(it) > 3 else r
            out.append(dict(name=n, w=w, h=1, x=x+w/2, y=y+.5, r=rr, c=c, pr=r)); x += w
    f = lambda names, c0: [(n, 1, c0+i) for i, n in enumerate(names)]
    G = (None, .25)
    row(0, 0, 0, [('Esc',1,0),(None,1)]+f(['F1','F2','F3','F4'],1)+[(None,.5)]+f(['F5','F6','F7','F8'],5)+[(None,.5)]
        +f(['F9','F10','F11','F12'],9)+[G]+f(['PrtSc','ScrLk','Pause'],13)+[G]+f(['Mute','Vol-','Vol+','Calc'],16))
    # Backspace와 \ 는 전기적으로 3행 13/14열의 빈자리를 쓴다 (GPIO 26개 제한)
    row(1, 1.25, 0, f(['`']+list('1234567890-='),0)+[('Backspace',2,14,3),G]+f(['Ins','Home','PgUp'],13)+[G]+f(['Num','Num/','Num*','Num-'],16))
    row(2, 2.25, 0, [('Tab',1.5,0)]+f(list('QWERTYUIOP[]'),1)+[('\\',1.5,13,3),G]+f(['Del','End','PgDn'],13)+[G]+f(['Num7','Num8','Num9'],16))
    row(3, 3.25, 0, [('Caps',1.75,0)]+f(list("ASDFGHJKL;'"),1)+[('Enter',2.25,12),(None,3.5)]+f(['Num4','Num5','Num6'],16))
    row(4, 4.25, 0, [('LShift',2.25,0)]+f(list('ZXCVBNM,./'),1)+[('RShift',2.75,12),(None,1.25),('Up',1,14),(None,1.25)]+f(['Num1','Num2','Num3'],16))
    row(5, 5.25, 0, [('LCtrl',1.25,0),('LWin',1.25,1),('LAlt',1.25,2),('Space',6.25,5),('RAlt',1.25,9),('RWin',1.25,10),
        ('Menu',1.25,11),('RCtrl',1.25,12),G]+f(['Left','Down','Right'],13)+[G,('Num0',2,16),('Num.',1,18)])
    out.append(dict(name='Num+',w=1,h=2,x=22,y=3.25,r=2,c=19,pr=None))
    out.append(dict(name='NumEnter',w=1,h=2,x=22,y=5.25,r=4,c=19,pr=None))
    return out
keys = layout()
assert len(keys) == 108 and len({(k['r'],k['c']) for k in keys}) == 108
for k in keys: k['px'] = KX+k['x']*U; k['py'] = KY+k['y']*U

# ── Pico (USB가 왼쪽 모서리). 핀 1-20 아래줄, 40-21 윗줄
PY = 2.4; YT, YB = PY+1.61, PY+19.39
pinpos = lambda n: (1.37+2.54*(n-1), YB) if n <= 20 else (1.37+2.54*(40-n), YT)
GPIO = {**dict(zip([1,2,4,5,6,7,9,10,11,12,14,15,16,17,19,20,21,22,24,25,26,27,29], range(23))), 31:26, 32:27, 34:28}
COLPINS = [1,2,4,5,6,7,9,10,11,12,14,15,16,17,19,20,21,22,24,25]; ROWPINS = [26,27,29,31,32,34]
pinnet = {**{p:f'COL{i}' for i,p in enumerate(COLPINS)}, **{p:f'ROW{i}' for i,p in enumerate(ROWPINS)},
          **{p:'GND' for p in (3,8,13,18,23,28,33,38)}}

PCB = f'{HERE}/pcb/keyboard-108.kicad_pcb'
b = pcbnew.NewBoard(PCB); mm = pcbnew.FromMM
V = lambda x, y: pcbnew.VECTOR2I(mm(round(x,4)), mm(round(y,4)))
Fc, Bc = pcbnew.F_Cu, pcbnew.B_Cu; LAY = [Fc, Bc]
ds = b.GetDesignSettings(); ds.m_TrackMinWidth = mm(.2); ds.m_MinClearance = mm(.2); ds.m_CopperEdgeClearance = mm(.4)
ds.m_ViasMinSize = mm(.6); ds.m_MinThroughDrill = mm(.3); ds.m_HoleClearance = mm(.25)
nets = {}
def net(n):
    if n not in nets: nets[n] = pcbnew.NETINFO_ITEM(b, n); b.Add(nets[n])
    return nets[n]
for i in range(20): net(f'COL{i}')
for i in range(6): net(f'ROW{i}')
net('GND'); ids = lambda n: net(n).GetNetCode()

# ── 배선용 장애물 격자
G = .25; NX, NY = int(W/G)+1, int(H/G)+1
T = np.zeros((2,NX,NY),np.int16); VV = np.zeros((NX,NY),np.int16)
def paint(a, dist, nid, x0,x1,y0,y1, r):
    i0,i1 = max(0,int((x0-r)/G)-1), min(NX,int((x1+r)/G)+3); j0,j1 = max(0,int((y0-r)/G)-1), min(NY,int((y1+r)/G)+3)
    X,Y = np.meshgrid(np.arange(i0,i1)*G, np.arange(j0,j1)*G, indexing='ij'); m = dist(X,Y) < r-1e-6
    s = a[i0:i1,j0:j1]; s[m & (s!=0) & (s!=nid)] = -1; s[m & (s==0)] = nid
def obstacle(p, q, half, nid, layers, clr=CLR):       # 선분(캡슐) 모양
    (x1,y1),(x2,y2) = p,q; dx,dy = x2-x1,y2-y1; L = dx*dx+dy*dy
    def d(X,Y):
        t = np.clip(((X-x1)*dx+(Y-y1)*dy)/L,0,1) if L else 0
        return np.hypot(X-x1-t*dx, Y-y1-t*dy)
    box = (min(x1,x2),max(x1,x2),min(y1,y2),max(y1,y2))
    for l in layers: paint(T[l], d, nid, *box, half+clr+TW/2)
    paint(VV, d, nid, *box, half+clr+VIA/2)
e = int(.7/G)+1
for a in (T[0],T[1],VV): a[:e,:]=a[-e:,:]=-1; a[:,:e]=a[:,-e:]=-1

def track(pts, l, n):
    clean = [pts[0]]
    for p in pts[1:]:
        if math.dist(p, clean[-1]) > 1e-4: clean.append(p)
    for p,q in zip(clean, clean[1:]):
        t = pcbnew.PCB_TRACK(b); t.SetStart(V(*p)); t.SetEnd(V(*q)); t.SetWidth(mm(TW)); t.SetLayer(LAY[l]); t.SetNet(net(n)); b.Add(t)
        obstacle(p,q,TW/2,ids(n),[l])
def chamfer(pts, r=.8):
    o = [pts[0]]
    for a,p,c in zip(pts,pts[1:],pts[2:]):
        for z in (a,c):
            d = math.dist(p,z); k = min(r, d/2.01)/d if d else 0; o.append((p[0]+(z[0]-p[0])*k, p[1]+(z[1]-p[1])*k))
    return o+[pts[-1]]
def via(x,y,n):
    v = pcbnew.PCB_VIA(b); v.SetPosition(V(x,y)); v.SetWidth(mm(VIA)); v.SetDrill(mm(VDR)); v.SetNet(net(n)); b.Add(v)
    obstacle((x,y),(x,y),VIA/2,ids(n),[0,1])
def hole_fp(ref, x, y, d):
    f = pcbnew.FOOTPRINT(b); f.SetReference(ref); f.SetPosition(V(x,y)); npth(f,x,y,d); f.Reference().SetVisible(False); f.Value().SetVisible(False)
    f.SetAttributes(pcbnew.FP_EXCLUDE_FROM_BOM|pcbnew.FP_EXCLUDE_FROM_POS_FILES); b.Add(f)
def npth(f,x,y,d):
    p = pcbnew.PAD(f); p.SetAttribute(pcbnew.PAD_ATTRIB_NPTH); p.SetShape(pcbnew.PAD_SHAPE_CIRCLE); p.SetSize(V(d,d)); p.SetDrillSize(V(d,d))
    p.SetLayerSet(p.UnplatedHoleMask()); f.Add(p); p.SetPosition(V(x,y)); p.SetPos0(V(x,y)-f.GetPosition()); holes.append((x,y,d)); obstacle((x,y),(x,y),d/2,-1,[0,1],.3)
def silk(s,x,y,h=1.0,layer=pcbnew.F_SilkS):
    t = pcbnew.PCB_TEXT(b); t.SetText(s); t.SetPosition(V(x,y)); t.SetTextSize(V(h,h)); t.SetTextThickness(mm(h*.15)); t.SetLayer(layer); t.SetMirrored(layer==pcbnew.B_SilkS); b.Add(t)

# ── 외곽선 (모서리 R3)
R=3.0
def edge(s,e_,mid=None):
    g = pcbnew.PCB_SHAPE(b); g.SetLayer(pcbnew.Edge_Cuts); g.SetWidth(mm(.1))
    if mid: g.SetShape(pcbnew.SHAPE_T_ARC); g.SetArcGeometry(V(*s),V(*mid),V(*e_))
    else: g.SetShape(pcbnew.SHAPE_T_SEGMENT); g.SetStart(V(*s)); g.SetEnd(V(*e_))
    b.Add(g)
q=R*(1-math.sqrt(.5))
edge((R,0),(W-R,0)); edge((W-R,0),(W,R),(W-q,q)); edge((W,R),(W,H-R)); edge((W,H-R),(W-R,H),(W-q,H-q))
edge((W-R,H),(R,H)); edge((R,H),(0,H-R),(q,H-q)); edge((0,H-R),(0,R)); edge((0,R),(R,0),(q,q))

# ── 스위치, 스태빌라이저 구멍, 다이오드
holes = []; thpads = []; smd = []
for i,k in enumerate(keys,1):
    x,y = k['px'],k['py']; k['id']=i; cn,rn,dn = f"COL{k['c']}",f"ROW{k['r']}",f'D{i}_A'; w=max(k['w'],k['h'])
    # Kailh MX 핫스왑 소켓 CPG151101S11: 뒷면 SMD 패드 + 도금 구멍. 도금 구멍이 앞면 열 배선과 이어 준다
    f = pcbnew.FOOTPRINT(b); f.SetReference(f'SW{i}'); f.SetValue(k['name']); f.SetPosition(V(x,y)); f.SetAttributes(pcbnew.FP_SMD)
    f.Reference().SetVisible(False); f.Value().SetVisible(False)
    for dx,d in ((0,4.0),(-5.08,1.7),(5.08,1.7)): npth(f,x+dx,y,d)
    for num,hx,hy,sx,n in (('1',2.54,-5.08,6.09,dn),('2',-3.81,-2.54,-7.36,cn)):
        def pad(attr,shape,cx,size,layers,drill=None):
            p = pcbnew.PAD(f); p.SetNumber(num); p.SetAttribute(attr); p.SetShape(shape); p.SetSize(V(*size)); p.SetLayerSet(layers)
            if drill: p.SetDrillSize(V(drill,drill))
            p.SetNet(net(n)); f.Add(p); p.SetPosition(V(x+cx,y+hy)); p.SetPos0(V(cx,hy))
        pad(pcbnew.PAD_ATTRIB_PTH,pcbnew.PAD_SHAPE_CIRCLE,hx,(3.4,3.4),pcbnew.PAD.PTHMask(),3.0)
        ls = pcbnew.LSET(); [ls.AddLayer(l) for l in (Bc,pcbnew.B_Mask,pcbnew.B_Paste)]
        pad(pcbnew.PAD_ATTRIB_SMD,pcbnew.PAD_SHAPE_RECT,sx,(2.55,2.5),ls)
        cu = pcbnew.LSET(); cu.AddLayer(Bc); g = (hx+sx)/2; pad(pcbnew.PAD_ATTRIB_SMD,pcbnew.PAD_SHAPE_RECT,g,(abs(sx-hx),2.5),cu)   # 구멍과 패드를 잇는 넓은 구리
        obstacle((x+hx,y+hy),(x+hx,y+hy),1.7,ids(n),[0,1]); thpads.append((x+hx,y+hy,3.4,3.0,n))
        obstacle((x+hx,y+hy),(x+sx,y+hy),1.8,ids(n),[1]); smd.append((x+sx,y+hy,2.55,2.5))
    def line(p,q_,l):
        t = pcbnew.PCB_SHAPE(b); t.SetShape(pcbnew.SHAPE_T_SEGMENT); t.SetStart(V(x+p[0],y+p[1])); t.SetEnd(V(x+q_[0],y+q_[1])); t.SetWidth(mm(.12)); t.SetLayer(l); b.Add(t)
    c4 = [(-7,-7),(7,-7),(7,7),(-7,7),(-7,-7)]
    for p,q_ in zip(c4,c4[1:]): line(p,q_,pcbnew.F_SilkS)
    line((-3.9,-6.9),(0.2,-6.9),pcbnew.B_SilkS); line((-2.4,-.55),(-3.6,-.55),pcbnew.B_SilkS)      # 소켓 위치 표시
    if w>=2:
        s = {2:11.938,2.25:11.938,2.75:11.938,6.25:50.0}[w]
        for sg in (-1,1):
            for off,d in ((-6.985,3.048),(8.255,3.988)):
                hx,hy = (x+sg*s,y+off) if k['h']==1 else (x+off,y+sg*s)
                npth(f,hx,hy,d)
    b.Add(f)
    d = pcbnew.FootprintLoad(FP+'Diode_SMD.pretty','D_SOD-123'); d.SetReference(f'D{i}'); d.SetValue('1N4148W')
    d.SetPosition(V(x+7.6,y+1.5)); b.Add(d); d.Flip(d.GetPosition(),False); d.SetOrientationDegrees(90)
    P={p.GetNumber():p for p in d.Pads()}
    if P['1'].GetPosition().y < P['2'].GetPosition().y: d.SetOrientationDegrees(270)
    d.Reference().SetVisible(False)
    for num,n in (('1',rn),('2',dn)):
        P[num].SetNet(net(n)); pp=pcbnew.ToMM(P[num].GetPosition()); obstacle(pp,pp,.75,ids(n),[1]); k['cath' if num=='1' else 'an']=pp
    assert k['cath'][1]>k['an'][1]

# ── Pico 풋프린트
f = pcbnew.FOOTPRINT(b); f.SetReference('U1'); f.SetValue('Raspberry_Pi_Pico'); f.SetPosition(V(0,PY)); f.SetAttributes(pcbnew.FP_THROUGH_HOLE)
for n in range(1,41):
    x,y = pinpos(n); p = pcbnew.PAD(f); p.SetNumber(str(n)); p.SetAttribute(pcbnew.PAD_ATTRIB_PTH)
    p.SetShape(pcbnew.PAD_SHAPE_RECT if n==1 else pcbnew.PAD_SHAPE_CIRCLE); p.SetSize(V(1.7,1.7)); p.SetDrillSize(V(1.0,1.0)); p.SetLayerSet(p.PTHMask())
    nn = pinnet.get(n) or f'PICO_{n}'; p.SetNet(net(nn)); f.Add(p); p.SetPosition(V(x,y)); p.SetPos0(V(x,y)-f.GetPosition())
    obstacle((x,y),(x,y),.85,ids(nn),[0,1]); thpads.append((x,y,1.7,1.0,nn))
f.Reference().SetPosition(V(25.5,PY+8)); f.Value().SetPosition(V(25.5,PY+10.5)); f.Value().SetLayer(pcbnew.F_SilkS); b.Add(f)
for s,xy in (('< USB',(5,PY+10.5)),('1',(1.6,YB-1.8)),('40',(1.8,YT+1.8))): silk(s,*xy)
silk('KEYBOARD-108  REV B',150,8,2.2); silk('20 COL x 6 ROW  /  RP2040 PICO  /  1N4148W: BAR = ROW SIDE',150,12,1.1)

# ── 나사 구멍 M2: 구리 부품과 떨어진 위치
mounts = [(62,6),(W/2,6),(W-4,4)]
def clear(x,y): return min(min(math.dist((x,y),h[:2])-h[2]/2 for h in holes), min(math.dist((x,y),t[:2])-t[2]/2 for t in thpads))
for tx,ty in ((KX+U*1,KY+U*5.25),(KX+U*4.75,KY+U*2.25),(KX+U*9,KY+U*5.25),(KX+U*10.5,KY+U*2.25),(KX+U*15.1,KY+U*4.25),(KX+U*18.4,KY+U*2.25),(KX+U*18.4,KY+U*5.25),(KX+U*21,KY+U*4.25)):
    c=[(tx+i*.25,ty+j*.25) for i in range(-60,61) for j in range(-6,7)]
    c=[p for p in c if clear(*p)>3.0 and all(math.dist(p,(k['cath'][0],k['py']+1.5))>4.2 for k in keys) and all(abs(p[1]-k['py']-4.5)>1.8 for k in keys)
       and not any(max(k['w'],k['h'])>=2 and abs(p[0]-k['px'])<k['w']*U/2+1 and abs(p[1]-k['py'])<k['h']*U/2+1 for k in keys)]   # 스태빌라이저 철사 피하기
    mounts.append(min(c,key=lambda p:math.dist(p,(tx,ty))))
for i,(x,y) in enumerate(mounts,1): hole_fp(f'H{i}',x,y,2.2); obstacle((x,y),(x,y),2.0,-1,[0,1],.1)

for k in keys:                                                       # 키 이름: 나사 구멍 근처면 옆으로 민다
    near=any(math.dist(p,(k['px'],k['py']+8.3))<4 for p in mounts)
    silk(k['name'].replace('\\','\\\\'), k['px']+(4.6 if near else 0), k['py']+8.3, .9)

# ── 배선 1: 규칙적인 부분
def pad2(k): return (k['px']-3.81,k['py']-2.54)
bykey = {(k['r'],k['c']):k for k in keys}
for c,p in enumerate(COLPINS):                                       # 앞면: Pico -> F열
    px,py = pinpos(p); tx,ty = pad2(bykey[0,c]); yb = 24.2+(15-c)*.5
    if c<16: pts=[(px,py),(px,yb),(tx,yb),(tx,ty)]
    else:
        ye = YT if c==16 else YT-1.3-(c-17)*.45; xd = 53.3+(c-16)*.5
        pts=[(px,py)]+([(px,ye)] if c>16 else [])+[(xd,ye),(xd,yb),(tx,yb),(tx,ty)]
    track(chamfer(pts,.4),0,f'COL{c}')
for r,p in enumerate(ROWPINS):                                       # 뒷면: Pico -> 왼쪽 버스 -> 행
    ks=[k for k in keys if k['r']==r and k['pr']==r]; yr=ks[0]['py']+4.5; xb=4.1-r*.5; yh=27-r*.5
    px,py=pinpos(p)
    track(chamfer([(px,py),(px,YB-3),(px+1.27,YB-1.73),(px+1.27,yh),(xb,yh),(xb,yr),(max(k['cath'][0] for k in ks),yr)],.4),1,f'ROW{r}')
    for k in ks: track([k['cath'],(k['cath'][0],yr)],1,f'ROW{r}')
for k in keys:                                                       # 뒷면: 소켓 -> 다이오드
    a=(k['px']+6.09,k['py']-5.08); an=k['an']; track([a,(an[0],a[1]+an[0]-a[0]),an],1,f"D{k['id']}_A")

# ── 배선 2: 나머지는 A* 탐색 (45도, 2층, 비아)
def astar(src, goals, n, sl=(0,1), prefer=0):
    nid=ids(n); cell=lambda p:(round(p[0]/G),round(p[1]/G)); s=cell(src); goalset={(*cell(p),l) for p,ls in goals for l in ls}
    gx=[g[0] for g in goalset]; gy=[g[1] for g in goalset]; bx=(min(gx),max(gx),min(gy),max(gy))
    def h(i,j):
        dx=max(bx[0]-i,0,i-bx[1]); dy=max(bx[2]-j,0,j-bx[3]); return max(dx,dy)+.414*min(dx,dy)
    pq=[]; best={}; prev={}
    for l in sl: st=(*s,l,-1); best[st]=0; heapq.heappush(pq,(h(*s),0,st))
    D=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]
    while pq:
        _,g,st=heapq.heappop(pq)
        if g>best[st]: continue
        i,j,l,d=st
        if (i,j,l) in goalset:
            path=[st]
            while st in prev: st=prev[st]; path.append(st)
            return path[::-1]
        if len(best)>1500000: return None
        nxt=[]
        for nd,(dx,dy) in enumerate(D):
            t=0 if d<0 else min((nd-d)%8,(d-nd)%8)
            if t>2: continue
            a,c=i+dx,j+dy
            if T[l,a,c] in (0,nid): nxt.append((a,c,l,nd,(1.414 if nd%2 else 1)*(1 if l==prefer else 1.15)+t*.4))
        if VV[i,j] in (0,nid): nxt.append((i,j,1-l,-1,14))
        for a,c,l2,nd,co in nxt:
            q_=(a,c,l2,nd); ng=g+co
            if ng<best.get(q_,1e9): best[q_]=ng; prev[q_]=st; heapq.heappush(pq,(ng+h(a,c),ng,q_))
def commit(path, a, z, n):
    seg=[a]; l=path[0][2]
    for u,v in zip(path,path[1:]+[None]):
        P=(u[0]*G,u[1]*G)
        if v and v[2]!=l: seg.append(P); emit(seg,l,n); via(*P,n); seg=[P]; l=v[2]
        else: seg.append(P)
    if z: seg.append(z)
    emit(seg,l,n)
def emit(seg,l,n):
    o=[]
    for p in seg:
        if o and math.dist(o[-1],p)<1e-6: continue
        while len(o)>1 and abs((o[-1][0]-o[-2][0])*(p[1]-o[-1][1])-(o[-1][1]-o[-2][1])*(p[0]-o[-1][0]))<1e-7: o.pop()
        o.append(p)
    if len(o)>1: track(o,l,n)
jobs=[]
for c in range(20):
    ks=sorted((k for k in keys if k['c']==c and k['r']==(k['pr'] if k['pr'] is not None else k['r'])),key=lambda k:k['r'])
    jobs+=[(math.dist(pad2(a),pad2(z)),pad2(a),[(pad2(z),(0,1))],pad2(z),f'COL{c}',(0,1),0) for a,z in zip(ks,ks[1:])]
nm={k['name']:k for k in keys}
for a,z in (('\\','Del'),('Backspace','Home')): jobs.append((40,pad2(nm[a]),[(pad2(nm[z]),(0,1))],pad2(nm[z]),f"COL{nm[a]['c']}",(0,1),0))
def rowgoal(r):
    y=next(k for k in keys if k['pr']==r)['py']+4.5; return [((round(i*G,3),y),(1,)) for i in range(int(8/G),int(max(k['cath'][0] for k in keys if k['pr']==r and k['r']==r)/G))]
for k in (nm['\\'],nm['Backspace'],nm['Num+'],nm['NumEnter']): jobs.append((60,k['cath'],rowgoal(k['r']),None,f"ROW{k['r']}",(1,),1))
fails=0
for _,a,g,z,n,sl,pf in sorted(jobs,key=lambda j:j[0]):
    p=astar(a,g,n,sl,pf)
    if not p: print('배선 실패',n,a); fails+=1; continue
    if z is None:                                                     # 행 배선의 실제 y로 끝점을 맞춘다
        yr=g[0][0][1]; z=(p[-1][0]*G,yr)
    commit(p,a,z,n)
print('A* 배선',len(jobs),'실패',fails)

# ── GND 채움, 저장, DRC
for l in LAY:
    z=pcbnew.ZONE(b); z.SetLayer(l); z.SetNet(net('GND')); z.SetLocalClearance(mm(.25)); z.SetMinThickness(mm(.25)); z.SetThermalReliefGap(mm(.3)); z.SetThermalReliefSpokeWidth(mm(.4))
    z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS); o=z.Outline(); o.NewOutline()
    for x,y in ((.5,.5),(W-.5,.5),(W-.5,H-.5),(.5,H-.5)): o.Append(V(x,y))
    b.Add(z)
b.BuildListOfNets(); b.BuildConnectivity(); pcbnew.SaveBoard(PCB,b)
# 다시 불러온 뒤 채워야 구멍 간격 규칙이 적용된다
b=pcbnew.LoadBoard(PCB); b.BuildConnectivity(); pcbnew.ZONE_FILLER(b).Fill(b.Zones()); pcbnew.SaveBoard(PCB,b)
b=pcbnew.LoadBoard(PCB); rpt=f'{HERE}/pcb/drc.rpt'; pcbnew.WriteDRCReport(b,rpt,pcbnew.EDA_UNITS_MILLIMETRES,True)

# ── 제작 파일
fab=f'{HERE}/fab'; gd=f'{HERE}/.gerber'; os.makedirs(gd,exist_ok=True); run=lambda *a: subprocess.run(['kicad-cli','pcb','export',*a],check=True,stdout=subprocess.DEVNULL)
run('gerbers','-l','F.Cu,B.Cu,F.Mask,B.Mask,F.Paste,B.Paste,F.SilkS,B.SilkS,Edge.Cuts','-o',gd+'/',PCB); run('drill','--excellon-separate-th','-o',gd+'/',PCB)
with zipfile.ZipFile(fab+'/keyboard-108-gerbers.zip','w',zipfile.ZIP_DEFLATED) as zf:
    for n in sorted(os.listdir(gd)): zf.write(f'{gd}/{n}',n)
for n in os.listdir(gd): os.remove(f'{gd}/{n}')
os.rmdir(gd)
with open(fab+'/bom.csv','w',newline='',encoding='utf-8-sig') as fh:
    w=csv.writer(fh); w.writerow(['Comment','Designator','Footprint','Quantity'])
    w.writerow(['1N4148W',','.join(f'D{i}' for i in range(1,109)),'SOD-123',108]); w.writerow(['Kailh CPG151101S11 MX hotswap socket',','.join(f'SW{i}' for i in range(1,109)),'SW_MX_HS_CPG151101S11',108]); w.writerow(['MX compatible switch (not soldered)','','',108]); w.writerow(['Raspberry Pi Pico','U1','2x20 2.54mm',1])
with open(fab+'/diode-positions.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['Designator','Mid X','Mid Y','Layer','Rotation'])
    for d in sorted((f for f in b.GetFootprints() if f.GetReference()[0]=='D'),key=lambda f:int(f.GetReference()[1:])):
        p=pcbnew.ToMM(d.GetPosition()); w.writerow([d.GetReference(),f'{p[0]:.3f}mm',f'{-p[1]:.3f}mm','Bottom',f'{d.GetOrientationDegrees():.0f}'])
with open(HERE+'/matrix.csv','w',newline='',encoding='utf-8-sig') as fh:
    w=csv.writer(fh); w.writerow(['번호','키','폭u','높이u','행','행 GPIO','열','열 GPIO'])
    for k in keys: w.writerow([k['id'],k['name'],k['w'],k['h'],k['r'],f"GP{GPIO[ROWPINS[k['r']]]}",k['c'],f"GP{GPIO[COLPINS[k['c']]]}"])
tr=[];vi=[]
for t in b.GetTracks():
    s=pcbnew.ToMM(t.GetStart()); q_=pcbnew.ToMM(t.GetEnd()); n=t.GetNetname()
    if t.GetClass()=='PCB_VIA': vi.append([round(s[0],3),round(s[1],3),n])
    else: tr.append([*(round(v,3) for v in (*s,*q_)),LAY.index(t.GetLayer()),n])
data=dict(W=W,H=H,U=U,PY=PY,tracks=tr,vias=vi,holes=[[round(v,3) for v in h] for h in holes],smd=[[round(v,3) for v in p] for p in smd],pads=[[*(round(v,3) for v in p[:4]),p[4]] for p in thpads],
  keys=[dict(id=k['id'],n=k['name'],w=k['w'],h=k['h'],x=round(k['px'],3),y=round(k['py'],3),r=k['r'],c=k['c'],d=[round(v,3) for v in (*k['an'],*k['cath'])]) for k in keys],
  rg=[GPIO[p] for p in ROWPINS],cg=[GPIO[p] for p in COLPINS])
tpl=open(HERE+'/viewer.template.html',encoding='utf-8').read()
cm=HERE+'/case/case-mesh.json'; tpl=tpl.replace('/*CASE*/null',open(cm).read() if os.path.exists(cm) else 'null')
open(HERE+'/viewer.html','w',encoding='utf-8').write(tpl.replace('/*DATA*/null',json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')))
print(f'기판 {W:.2f} x {H:.2f} mm, 배선 {len(tr)}, 비아 {len(vi)}, 나사 구멍',[tuple(round(v,1) for v in m) for m in mounts])
sys.exit(bool(fails))
