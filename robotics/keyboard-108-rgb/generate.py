#!/usr/bin/env python3
"""108키 RGB 핫스왑 키보드 기판 생성기 (KiCad 7 pcbnew, 4층, RP2040 내장). 단위 mm, 좌표는 앞면에서 본 방향.
python3 generate.py place   부품 배치, 전원 비아, pcb/board.dsn 출력
xvfb-run -a java -jar freerouting-1.9.0.jar -de pcb/board.dsn -do pcb/board.ses -mp 25 -mt 1
python3 generate.py finish  배선(pcb/board.ses) 반영, 구리 채움, DRC, 제작 파일"""
import csv, heapq, json, math, os, re, subprocess, sys, zipfile
import numpy as np, pcbnew
HERE = os.path.dirname(os.path.abspath(__file__)); FP = '/usr/share/kicad/footprints/'
PCB = f'{HERE}/pcb/keyboard-108-rgb.kicad_pcb'; DSN = f'{HERE}/pcb/board.dsn'; SES = f'{HERE}/pcb/board.ses'
U = 19.05; KX, KY = 5.0, 18.0
W = KX*2 + 22.5*U; H = KY + 6.25*U + 3
MX, MY = 209.5, 12.5                            # RP2040 위치
V33 = (166.0, 1.0, MX+30, 20.0)                 # In2 층에서 3.3V로 쓰는 영역, 나머지는 5V
def psize(p):                                   # 패드 가로, 세로 (90도 단위 회전 반영)
    w,h = pcbnew.ToMM(p.GetSize()); return (h,w) if round(p.GetOrientation().AsDegrees()/90) % 2 else (w,h)
mm = pcbnew.FromMM; V = lambda x, y: pcbnew.VECTOR2I(mm(round(float(x),4)), mm(round(float(y),4)))
Fc, Bc, I1, I2 = pcbnew.F_Cu, pcbnew.B_Cu, pcbnew.In1_Cu, pcbnew.In2_Cu

# ── 배열: keyboard-108과 같은 108키. (이름, 폭u, 열, 전기적 행)
def layout():
    out = []
    def row(r, y, x, items):
        for it in items:
            if it[0] is None: x += it[1]; continue
            n, w, c = it[:3]; rr = it[3] if len(it) > 3 else r
            out.append(dict(name=n, w=w, h=1, x=x+w/2, y=y+.5, r=rr, c=c, line=r)); x += w
    f = lambda names, c0: [(n, 1, c0+i) for i, n in enumerate(names)]
    G = (None, .25)
    row(0, 0, 0, [('Esc',1,0),(None,1)]+f(['F1','F2','F3','F4'],1)+[(None,.5)]+f(['F5','F6','F7','F8'],5)+[(None,.5)]
        +f(['F9','F10','F11','F12'],9)+[G]+f(['PrtSc','ScrLk','Pause'],13)+[G]+f(['Mute','Vol-','Vol+','Calc'],16))
    row(1, 1.25, 0, f(['`']+list('1234567890-='),0)+[('Backspace',2,14,3),G]+f(['Ins','Home','PgUp'],13)+[G]+f(['Num','Num/','Num*','Num-'],16))
    row(2, 2.25, 0, [('Tab',1.5,0)]+f(list('QWERTYUIOP[]'),1)+[('\\',1.5,13,3),G]+f(['Del','End','PgDn'],13)+[G]+f(['Num7','Num8','Num9'],16))
    out.append(dict(name='Num+',w=1,h=2,x=22,y=3.25,r=2,c=19,line=2))
    row(3, 3.25, 0, [('Caps',1.75,0)]+f(list("ASDFGHJKL;'"),1)+[('Enter',2.25,12),(None,3.5)]+f(['Num4','Num5','Num6'],16))
    row(4, 4.25, 0, [('LShift',2.25,0)]+f(list('ZXCVBNM,./'),1)+[('RShift',2.75,12),(None,1.25),('Up',1,14),(None,1.25)]+f(['Num1','Num2','Num3'],16))
    out.append(dict(name='NumEnter',w=1,h=2,x=22,y=5.25,r=4,c=19,line=4))
    row(5, 5.25, 0, [('LCtrl',1.25,0),('LWin',1.25,1),('LAlt',1.25,2),('Space',6.25,5),('RAlt',1.25,9),('RWin',1.25,10),
        ('Menu',1.25,11),('RCtrl',1.25,12),G]+f(['Left','Down','Right'],13)+[G,('Num0',2,16),('Num.',1,18)])
    return out
keys = layout()
assert len(keys) == 108 and len({(k['r'],k['c']) for k in keys}) == 108
for i,k in enumerate(keys,1): k.update(id=i, px=KX+k['x']*U, py=KY+k['y']*U)
# LED 연결 순서: 줄마다 방향을 바꾸는 지그재그
chain = [k for l in range(6) for k in sorted((k for k in keys if k['line']==l), key=lambda k:k['x'], reverse=l%2==1)]
for i,k in enumerate(chain,1): k['led'] = i

# ── RP2040 핀 (GPIO 번호는 칩 둘레에서 가까운 열/행으로 골랐다)
COLS = [26,25,24,23,22,21,20,19,18] + [11-i for i in range(11)]; ROWS = [17,16,12,13,14,15]; LEDPIN = 29; SPARE = [0,27,28]
gpio_pad = {**{g:g+2 for g in range(8)}, **{g:g+3 for g in range(8,16)}, **{g:g+11 for g in range(16,22)}, **{g:g+12 for g in range(22,30)}}
mcu = {**{p:'+3V3' for p in (1,10,22,33,42,49,43,44,48)}, **{p:'+1V1' for p in (23,45,50)}, 19:'GND', 57:'GND', 20:'XIN', 21:'XOUT', 24:'SWCLK', 25:'SWDIO', 26:'RUN',
    46:'MCU_DM', 47:'MCU_DP', 51:'QSPI_SD3', 52:'QSPI_SCLK', 53:'QSPI_SD0', 54:'QSPI_SD2', 55:'QSPI_SD1', 56:'QSPI_SS', gpio_pad[LEDPIN]:'LED_3V3',
    **{gpio_pad[g]:f'COL{c}' for c,g in enumerate(COLS)}, **{gpio_pad[g]:f'ROW{r}' for r,g in enumerate(ROWS)}, **{gpio_pad[g]:f'GP{g}' for g in SPARE}}
assert len(set(COLS+ROWS+[LEDPIN]+SPARE)) == 30 and len(mcu) == 57
mcu = {str(k):v for k,v in mcu.items()}
C0402, R0402 = ('Capacitor_SMD','C_0402_1005Metric'), ('Resistor_SMD','R_0402_1005Metric'); C0805 = ('Capacitor_SMD','C_0805_2012Metric')
POWER = ('GND','+5V','+3V3')

def place():
    b = pcbnew.NewBoard(PCB); b.SetCopperLayerCount(4); ds = b.GetDesignSettings()
    ds.m_TrackMinWidth = mm(.15); ds.m_MinClearance = mm(.15); ds.m_CopperEdgeClearance = mm(.2); ds.m_ViasMinSize = mm(.5); ds.m_MinThroughDrill = mm(.2); ds.m_HoleClearance = mm(.2)
    nc = ds.m_NetSettings.m_DefaultNetClass; nc.SetClearance(mm(.15)); nc.SetTrackWidth(mm(.2)); nc.SetViaDiameter(mm(.6)); nc.SetViaDrill(mm(.3))
    nets = {}
    def net(n):
        if n not in nets: nets[n] = pcbnew.NETINFO_ITEM(b, n); b.Add(nets[n])
        return nets[n]
    def silk(s, x, y, h=1.0, layer=pcbnew.F_SilkS):
        t = pcbnew.PCB_TEXT(b); t.SetText(s); t.SetPosition(V(x,y)); t.SetTextSize(V(h,h)); t.SetTextThickness(mm(h*.15)); t.SetLayer(layer); t.SetMirrored(layer==pcbnew.B_SilkS); b.Add(t)
    def seg(parent, p, q, layer, w, mid=None):
        g = pcbnew.PCB_SHAPE(b); g.SetLayer(layer); g.SetWidth(mm(w))
        if mid: g.SetShape(pcbnew.SHAPE_T_ARC); g.SetArcGeometry(V(*p),V(*mid),V(*q))
        else: g.SetShape(pcbnew.SHAPE_T_SEGMENT); g.SetStart(V(*p)); g.SetEnd(V(*q))
        b.Add(g)
    def keepout(pts):
        z = pcbnew.ZONE(b); z.SetIsRuleArea(True); z.SetDoNotAllowTracks(True); z.SetDoNotAllowVias(True); z.SetDoNotAllowCopperPour(False); z.SetDoNotAllowPads(False); z.SetDoNotAllowFootprints(False)
        ls = pcbnew.LSET(); [ls.AddLayer(l) for l in (Fc,Bc)]; z.SetLayerSet(ls); o = z.Outline(); o.NewOutline(); [o.Append(V(*p)) for p in pts]; b.Add(z)
    def fp_new(ref, value, x, y, attr):
        f = pcbnew.FOOTPRINT(b); f.SetReference(ref); f.SetValue(value); f.SetPosition(V(x,y)); f.SetAttributes(attr); f.Reference().SetVisible(False); f.Value().SetVisible(False); return f
    def npth(f, x, y, d):
        p = pcbnew.PAD(f); p.SetAttribute(pcbnew.PAD_ATTRIB_NPTH); p.SetShape(pcbnew.PAD_SHAPE_CIRCLE); p.SetSize(V(d,d)); p.SetDrillSize(V(d,d)); p.SetLayerSet(p.UnplatedHoleMask())
        f.Add(p); p.SetPosition(V(x,y)); p.SetPos0(V(x,y)-f.GetPosition()); holes.append((x,y,d))
    def via_stub(pad, n, reach):           # 전원 패드 바깥쪽에 비아를 박아 안쪽 층과 잇는다
        x,y = pcbnew.ToMM(pad.GetPosition())
        dx,dy = reach; q = (x+dx, y+dy)
        t = pcbnew.PCB_TRACK(b); t.SetStart(V(x,y)); t.SetEnd(V(*q)); t.SetWidth(mm(.4)); t.SetLayer(Bc); t.SetNet(net(n)); t.SetLocked(True); b.Add(t)
        v = pcbnew.PCB_VIA(b); v.SetPosition(V(*q)); v.SetWidth(mm(.6)); v.SetDrill(mm(.3)); v.SetNet(net(n)); v.SetLocked(True); b.Add(v); vias.append(q)
    def part(ref, lib, value, x, y, rot, pins, stub=1.0):
        f = pcbnew.FootprintLoad(FP+lib[0]+'.pretty', lib[1]); f.SetReference(ref); f.SetValue(value); f.SetPosition(V(x,y)); b.Add(f)
        f.Flip(f.GetPosition(), False); f.SetOrientationDegrees(rot); f.Reference().SetVisible(False); f.Value().SetVisible(False)
        for p in f.Pads():
            n = pins.get(p.GetNumber())
            if n: p.SetNet(net(n))
            if stub and n in POWER and p.GetAttribute() == pcbnew.PAD_ATTRIB_SMD:
                px,py = pcbnew.ToMM(p.GetPosition()); dx,dy = px-x,py-y; s = psize(p)
                two = len(pins) == 2; horiz = abs(dx) > abs(dy) if two else s[0] > s[1]
                r = (s[0] if horiz else s[1])/2 + .35
                via_stub(p, n, (math.copysign(r,dx),0) if horiz else (0,math.copysign(r,dy)))
        return f
    holes, vias = [], []
    for n in POWER: net(n)
    for a,c,m in (((3,0),(W-3,0),0),((W,3),(W,H-3),0),((W-3,H),(3,H),0),((0,H-3),(0,3),0)): seg(b,a,c,pcbnew.Edge_Cuts,.1)
    q = 3*(1-math.sqrt(.5))
    for a,c,m in (((W-3,0),(W,3),(W-q,q)),((W,H-3),(W-3,H),(W-q,H-q)),((3,H),(0,H-3),(q,H-q)),((0,3),(3,0),(q,q))): seg(b,a,c,pcbnew.Edge_Cuts,.1,m)

    # ── 키 108개: 소켓, 다이오드, LED, LED 콘덴서
    for k in keys:
        x,y,i = k['px'],k['py'],k['id']; cn,rn,dn = f"COL{k['c']}",f"ROW{k['r']}",f'D{i}_A'; w = max(k['w'],k['h'])
        f = fp_new(f'SW{i}', 'MX_HOTSWAP', x, y, pcbnew.FP_SMD)
        for dx,d in ((0,4.0),(-5.08,1.7),(5.08,1.7)): npth(f,x+dx,y,d)
        for num,hx,hy,sx,n in (('1',2.54,-5.08,6.09,dn),('2',-3.81,-2.54,-7.36,cn)):        # Kailh CPG151101S11
            def pad(attr, shape, cx, size, layers, drill=None):
                p = pcbnew.PAD(f); p.SetNumber(num); p.SetAttribute(attr); p.SetShape(shape); p.SetSize(V(*size)); p.SetLayerSet(layers)
                if drill: p.SetDrillSize(V(drill,drill))
                p.SetNet(net(n)); f.Add(p); p.SetPosition(V(x+cx,y+hy)); p.SetPos0(V(cx,hy))
            pad(pcbnew.PAD_ATTRIB_PTH, pcbnew.PAD_SHAPE_CIRCLE, hx, (3.4,3.4), pcbnew.PAD.PTHMask(), 3.0)
            ls = pcbnew.LSET(); [ls.AddLayer(l) for l in (Bc,pcbnew.B_Mask,pcbnew.B_Paste)]; pad(pcbnew.PAD_ATTRIB_SMD, pcbnew.PAD_SHAPE_RECT, sx, (2.55,2.5), ls)
            cu = pcbnew.LSET(); cu.AddLayer(Bc); pad(pcbnew.PAD_ATTRIB_SMD, pcbnew.PAD_SHAPE_RECT, (hx+sx)/2, (abs(sx-hx),2.5), cu)
        if w >= 2:
            s = {2:11.938,2.25:11.938,2.75:11.938,6.25:50.0}[w]
            for sg in (-1,1):
                for off,d in ((-6.985,3.048),(8.255,3.988)): npth(f, *((x+sg*s,y+off) if k['h']==1 else (x+off,y+sg*s)), d)
        b.Add(f)
        c4 = [(-7,-7),(7,-7),(7,7),(-7,7),(-7,-7)]
        for p,q_ in zip(c4,c4[1:]): seg(b,(x+p[0],y+p[1]),(x+q_[0],y+q_[1]),pcbnew.F_SilkS,.12)
        seg(b,(x-3.9,y-6.9),(x+.2,y-6.9),pcbnew.B_SilkS,.12)
        part(f'D{i}', ('Diode_SMD','D_SOD-123'), '1N4148W', x+7.6, y+.6, 270, {'1':rn,'2':dn}, 0)
        # SK6812MINI-E: 뒷면에 납땜하고 구멍으로 앞면을 비춘다 (스위치 아래쪽, south-facing)
        n = k['led']; lx,ly = x,y+5.08; k['lx'],k['ly'] = lx,ly; dirn = k['line']%2==0                 # 짝수 줄은 왼쪽 -> 오른쪽
        f = fp_new(f'LED{n}', 'SK6812MINI-E', lx, ly, pcbnew.FP_SMD); sgn = -1 if dirn else 1
        pins = {'1':(-2.725,-.75,'+5V'),'2':(-2.725,.75,f'LED_D{n}' if n<108 else None),'3':(2.725,.75,'GND'),'4':(2.725,-.75,f'LED_D{n-1}')}   # 앞면에서 본 위치
        ls = pcbnew.LSET(); [ls.AddLayer(l) for l in (Bc,pcbnew.B_Mask,pcbnew.B_Paste)]; b.Add(f); pw = []
        f.SetLayer(Bc); f.SetOrientationDegrees(180 if dirn else 0)
        for num,(px,py,nn) in pins.items():
            p = pcbnew.PAD(f); p.SetNumber(num); p.SetAttribute(pcbnew.PAD_ATTRIB_SMD); p.SetShape(pcbnew.PAD_SHAPE_ROUNDRECT); p.SetRoundRectRadiusRatio(.1); p.SetSize(V(1.35,.82)); p.SetLayerSet(ls)
            if nn: p.SetNet(net(nn))
            f.Add(p); p.SetPosition(V(lx+sgn*px, ly+sgn*py)); p.SetPos0(V(px,py))
            if nn in POWER: via_stub(p, nn, (math.copysign(1.2,sgn*px),0))
        cut = [(-1.7,-.7),(-1.7,.7),(-.9,1.5),(.9,1.5),(1.7,.7),(1.7,-.7),(.9,-1.5),(-.9,-1.5)]; a = .2343
        R = .8; L = [((-1.7,-.7),(-1.7,.7)),((-.9,1.5),(.9,1.5)),((1.7,.7),(1.7,-.7)),((.9,-1.5),(-.9,-1.5))]
        # 모서리는 공구가 들어가도록 바깥으로 둥글게 파낸다 (KiCad 공식 풋프린트와 같은 창 크기 3.4 x 3.0)
        for p,q_ in L: seg(b,(lx+p[0],ly+p[1]),(lx+q_[0],ly+q_[1]),pcbnew.Edge_Cuts,.1)
        for p,m,q_ in (((-1.7,.7),(-1.67,1.47),(-.9,1.5)),((.9,1.5),(1.67,1.47),(1.7,.7)),((1.7,-.7),(1.67,-1.47),(.9,-1.5)),((-.9,-1.5),(-1.67,-1.47),(-1.7,-.7))):
            seg(b,(lx+p[0],ly+p[1]),(lx+q_[0],ly+q_[1]),pcbnew.Edge_Cuts,.1,(lx+m[0],ly+m[1]))
        keepout([(lx-1.98,ly-1.83),(lx+1.98,ly-1.83),(lx+1.98,ly+1.83),(lx-1.98,ly+1.83)])
        part(f'C{100+n}', C0402, '100nF', lx, ly+2.75, 0, {'1':'+5V','2':'GND'})

    # ── USB-C, 보호, 전원
    ux = MX-22
    part('J1', ('Connector_USB','USB_C_Receptacle_HRO_TYPE-C-31-M-12'), 'TYPE-C-31-M-12', ux, 3.5, 0, {**{p:'GND' for p in ('A1','A12','B1','B12','S1')}, **{p:'VBUS' for p in ('A4','A9','B4','B9')},
        'A5':'CC1','B5':'CC2','A6':'USB_DP','B6':'USB_DP','A7':'USB_DM','B7':'USB_DM'}, 0)
    part('U4', ('Package_TO_SOT_SMD','SOT-23-6'), 'USBLC6-2SC6', ux, 12.3, 90, {'1':'USB_DM','6':'USB_DM','3':'USB_DP','4':'USB_DP','2':'GND','5':'VBUS'})
    part('R1', R0402, '5.1k', ux-6.5, 10.5, 90, {'1':'CC1','2':'GND'}); part('R2', R0402, '5.1k', ux+6.5, 10.5, 90, {'1':'CC2','2':'GND'})
    part('R3', R0402, '27', MX-10.5, 7.6, 0, {'1':'USB_DM','2':'MCU_DM'}); part('R4', R0402, '27', MX-10.5, 9.0, 0, {'1':'USB_DP','2':'MCU_DP'})
    part('F1', ('Fuse','Fuse_1206_3216Metric'), 'PTC_500mA', 157, 4, 180, {'1':'VBUS','2':'+5V'})
    part('C1', C0805, '10uF', 157, 7.5, 180, {'1':'+5V','2':'GND'})
    part('U2', ('Package_TO_SOT_SMD','SOT-23-5'), 'AP2112K-3.3', 166, 7, 0, {'1':'+5V','2':'GND','3':'+5V','5':'+3V3'})
    part('C2', C0805, '10uF', 171.5, 5, 90, {'1':'+3V3','2':'GND'})
    part('U5', ('Package_TO_SOT_SMD','SOT-23-5'), 'SN74AHCT1G125DBV', 157, 13, 180, {'1':'GND','2':'LED_3V3','3':'GND','4':'LED_BUF','5':'+5V'})
    part('C3', C0402, '100nF', 161.5, 13.5, 90, {'1':'+5V','2':'GND'}); part('R5', R0402, '330', 152, 13, 0, {'1':'LED_BUF','2':'LED_D0'})
    # ── RP2040, 플래시, 수정
    part('U1', ('Package_DFN_QFN','QFN-56-1EP_7x7mm_P0.4mm_EP3.2x3.2mm_ThermalVias'), 'RP2040', MX, MY, 180, mcu, 0)
    part('U3', ('Package_SO','SOIC-8_5.23x5.23mm_P1.27mm'), 'W25Q16JVSSIQ', MX+12.5, 4.6, 0, {'1':'QSPI_SS','2':'QSPI_SD1','3':'QSPI_SD2','4':'GND','5':'QSPI_SD0','6':'QSPI_SCLK','7':'QSPI_SD3','8':'+3V3'})
    part('C4', C0402, '100nF', MX+19.5, 5.5, 90, {'1':'+3V3','2':'GND'})
    part('R6', R0402, '10k', MX+5.2, 2.0, 90, {'1':'QSPI_SS','2':'+3V3'}); part('R7', R0402, '1k', MX+3.4, 2.0, 90, {'1':'QSPI_SS','2':'BOOT'})
    part('Y1', ('Crystal','Crystal_SMD_3225-4Pin_3.2x2.5mm'), 'ABM8-272-T3', MX, 21.5, 0, {'1':'XIN','3':'XTAL2','2':'GND','4':'GND'}, 0)
    part('R8', R0402, '1k', MX-3.5, 19.2, 0, {'1':'XOUT','2':'XTAL2'})
    part('C5', C0402, '15pF', MX+4.0, 21.5, 90, {'1':'XIN','2':'GND'}); part('C6', C0402, '15pF', MX-4.0, 21.5, 270, {'1':'XTAL2','2':'GND'})
    k_ = MX; near = [('C7',k_-3.3,6.3,90,'+3V3','100nF'),('C8',k_-1.7,5.0,90,'+1V1','1uF'),('C9',k_-4.9,6.3,90,'+3V3','1uF'),('C10',k_+.1,5.0,90,'+3V3','100nF'),('C11',k_+1.7,5.0,90,'+1V1','100nF'),
        ('C12',k_-6.9,9.9,180,'+3V3','100nF'),('C13',k_-6.9,13.5,180,'+3V3','100nF'),('C14',k_+6.9,9.9,0,'+3V3','100nF'),('C15',k_+6.9,13.5,0,'+3V3','100nF'),('C16',k_-4.2,17.6,0,'+1V1','100nF'),('C17',k_+4.2,17.6,180,'+3V3','100nF')]
    for ref,x,y,r,n,v in near: part(ref, C0402, v, x, y, r, {'1':n,'2':'GND'})
    u1 = {p.GetNumber():pcbnew.ToMM(p.GetPosition()) for p in b.FindFootprintByReference('U1').Pads()}
    t = pcbnew.PCB_TRACK(b); t.SetStart(V(*u1['19'])); t.SetEnd(V(u1['19'][0],MY+1.3)); t.SetWidth(mm(.2)); t.SetLayer(Bc); t.SetNet(net('GND')); t.SetLocked(True); b.Add(t)      # TESTEN -> 칩 중앙 GND
    for pin,cap in (('42','C12'),('33','C13'),('1','C14'),('10','C15')):                            # 전원 핀 -> 비아 -> 콘덴서를 곧게 잇는다
        q_ = next(pcbnew.ToMM(p.GetPosition()) for p in b.FindFootprintByReference(cap).Pads() if p.GetNumber()=='1'); assert abs(u1[pin][1]-q_[1]) < .05 and abs(q_[0]-MX) < 6.9
        t = pcbnew.PCB_TRACK(b); t.SetStart(V(*u1[pin])); t.SetEnd(V(q_[0],u1[pin][1])); t.SetWidth(mm(.2)); t.SetLayer(Bc); t.SetNet(net('+3V3')); t.SetLocked(True); b.Add(t)
    part('R9', R0402, '10k', MX+12, 11, 0, {'1':'RUN','2':'+3V3'})
    SWF = ('Button_Switch_SMD','SW_SPST_PTS810'); part('S1', SWF, 'BOOT', MX+24, 4.5, 0, {'1':'BOOT','2':'GND'}); part('S2', SWF, 'RESET', MX+24, 11.5, 0, {'1':'RUN','2':'GND'})
    HD = lambda n: ('Connector_PinHeader_2.54mm', f'PinHeader_1x0{n}_P2.54mm_Vertical')
    part('J2', HD(5), 'EXP', 262, 4, 90, {'1':'GND','2':'+3V3','3':'GP0','4':'GP27','5':'GP28'}, 0); part('J3', HD(3), 'SWD', 262, 10, 90, {'1':'SWCLK','2':'GND','3':'SWDIO'}, 0)
    for s,x,y in (('BOOT',MX+24,7.8),('RESET',MX+24,14.8)): silk(s,x,y,1,pcbnew.B_SilkS)
    for ref,names in (('J2',['GND','3V3','GP0','GP27','GP28']),('J3',['CLK','GND','DIO'])):
        for p,n in zip(sorted(b.FindFootprintByReference(ref).Pads(),key=lambda p:int(p.GetNumber())),names): x,y = pcbnew.ToMM(p.GetPosition()); silk(n,x,y+(2.1 if int(p.GetNumber())%2 else 3.1),.8,pcbnew.B_SilkS)
    silk('KEYBOARD-108 RGB  REV A', 80, 7, 2.0); silk('RP2040 / USB-C / SK6812MINI-E / MX HOTSWAP', 80, 11, 1.1)

    # ── 나사 구멍 M2
    pads = [(pcbnew.ToMM(p.GetPosition()), max(psize(p))/2) for f in b.GetFootprints() for p in f.Pads()]
    def clear(x,y): return min(min(math.dist((x,y),p)-r for p,r in pads), min(math.dist((x,y),v)-.3 for v in vias), min(math.dist((x,y),(k['lx'],k['ly']))-2.4 for k in keys))
    mounts = [(4,4),(118,5),(282,5),(W-4,4)]
    for tx,ty in ((KX+U*1,KY+U*5.25),(KX+U*4.75,KY+U*2.25),(KX+U*9,KY+U*5.25),(KX+U*10.5,KY+U*2.25),(KX+U*15.1,KY+U*4.25),(KX+U*18.4,KY+U*2.25),(KX+U*18.4,KY+U*5.25),(KX+U*21,KY+U*4.25)):
        c = [(tx+i*.25,ty+j*.25) for i in range(-70,71) for j in range(-8,9)]
        c = [p for p in c if clear(*p) > 2.25 and not any(max(k['w'],k['h'])>=2 and abs(p[0]-k['px'])<k['w']*U/2+1 and abs(p[1]-k['py'])<k['h']*U/2+1 for k in keys)]
        mounts.append(min(c, key=lambda p:math.dist(p,(tx,ty))))
    for i,(x,y) in enumerate(mounts,1):
        f = fp_new(f'H{i}','M2',x,y,pcbnew.FP_EXCLUDE_FROM_BOM|pcbnew.FP_EXCLUDE_FROM_POS_FILES); npth(f,x,y,2.2); b.Add(f)
        assert clear(x,y) > 2, (x,y); keepout([(x+2.1*math.cos(a*math.pi/8),y+2.1*math.sin(a*math.pi/8)) for a in range(16)])
    for k in keys: silk(k['name'].replace('\\','\\\\'), k['px']+(4.6 if any(math.dist(p,(k['px'],k['py']+8.3))<4 for p in mounts) else 0), k['py']+8.3, .9)

    # ── 구리 면
    def zone(layer, n, box, prio=0):
        z = pcbnew.ZONE(b); z.SetLayer(layer); z.SetNet(net(n)); z.SetAssignedPriority(prio); z.SetLocalClearance(mm(.2)); z.SetMinThickness(mm(.2)); z.SetThermalReliefGap(mm(.25)); z.SetThermalReliefSpokeWidth(mm(.35))
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS); o = z.Outline(); o.NewOutline(); x0,y0,x1,y1 = box; [o.Append(V(*p)) for p in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]; b.Add(z)
    full = (.5,.5,W-.5,H-.5); zone(I1,'GND',full); zone(I2,'+5V',full); zone(I2,'+3V3',V33,1)
    b.SetLayerType(I1, pcbnew.LT_POWER); b.SetLayerType(I2, pcbnew.LT_POWER)
    b.BuildListOfNets(); b.BuildConnectivity(); pcbnew.SaveBoard(PCB,b); b = pcbnew.LoadBoard(PCB); assert pcbnew.ExportSpecctraDSN(b, DSN)
    json.dump(dict(holes=holes, mounts=mounts), open(f'{HERE}/pcb/mech.json','w'))
    print(f'기판 {W:.2f} x {H:.2f} mm, 부품 {len(b.GetFootprints())}, 넷 {b.GetNetCount()}, 나사 구멍', [tuple(round(v,1) for v in m) for m in mounts])

def read_ses(b):                                 # 화면 없는 환경에서는 KiCad 7이 ses를 못 읽어서 직접 읽는다 (단위 0.1um)
    tok = re.findall(r'"[^"]*"|[()]|[^\s()]+', open(SES).read()); pos = 0
    def node():
        nonlocal pos
        pos += 1; out = []
        while tok[pos] != ')':
            if tok[pos] == '(': out.append(node())
            else: out.append(tok[pos].strip('"')); pos += 1
        pos += 1; return out
    sub = lambda n, k: [c for c in n if isinstance(c, list) and c[0] == k]
    routes = sub(node(), 'routes')[0]; assert sub(routes,'resolution')[0][1:] == ['um','10']; net_out = sub(routes,'network_out')[0]
    at = lambda x, y: pcbnew.VECTOR2I(int(x)*100, -int(y)*100)
    have = {(t.GetNetname(), t.GetPosition().x, t.GetPosition().y) for t in b.GetTracks() if t.GetClass() == 'PCB_VIA'}; nv = nt = 0
    for n in sub(net_out, 'net'):
        net = b.FindNet(n[1]); assert net, n[1]
        for w in sub(n, 'wire'):
            _, layer, width, *xy = sub(w, 'path')[0]; pts = [at(*xy[i:i+2]) for i in range(0, len(xy), 2)]
            for p,q in zip(pts, pts[1:]):
                t = pcbnew.PCB_TRACK(b); t.SetStart(p); t.SetEnd(q); t.SetWidth(int(width)*100); t.SetLayer(b.GetLayerID(layer)); t.SetNet(net); b.Add(t); nt += 1
        for _, name, x, y in sub(n, 'via'):
            p = at(x, y)
            if any((n[1], p.x+i, p.y+j) in have for i in (-100,0,100) for j in (-100,0,100)): continue      # 미리 박아 둔 전원 비아
            v = pcbnew.PCB_VIA(b); v.SetPosition(p); v.SetWidth(mm(.6)); v.SetDrill(mm(.3)); v.SetNet(net); b.Add(v); nv += 1
    print('ses 배선', nt, '비아', nv)

def patch(b):                                    # 자동 배선이 남긴 구간을 0.1mm 격자에서 잇는다
    tmp = f'{HERE}/pcb/drc.rpt'; b.BuildConnectivity(); pcbnew.ZONE_FILLER(b).Fill(b.Zones()); pcbnew.WriteDRCReport(b, tmp, pcbnew.EDA_UNITS_MILLIMETRES, True)
    item = re.compile(r'@\(([\d.]+) mm, ([\d.]+) mm\): .*?\[([^\]]+)\]'); gaps = []
    for m in re.finditer(r'^\[unconnected_items\].*\n.*\n(.*)\n(.*)\n', open(tmp).read(), re.M):
        u, v = (item.search(l).groups() + ('F.Cu' if ' on F.Cu' in l else 'B.Cu',) for l in m.groups()); gaps.append((*u, *v[:2], v[3]))
    G = .1; CL = .15+.005
    for x1,y1,n,l1,x2,y2,l2 in gaps:
        a, z = (float(x1),float(y1)), (float(x2),float(y2)); M = 14
        X0, Y0 = max(.4,min(a[0],z[0])-M), max(.4,min(a[1],z[1])-M); X1, Y1 = min(W-.4,max(a[0],z[0])+M), min(H-.4,max(a[1],z[1])+M)
        X0 = a[0]-math.floor((a[0]-X0)/G)*G; Y0 = a[1]-math.floor((a[1]-Y0)/G)*G                      # 시작점을 격자에 맞춘다
        nx, ny = int((X1-X0)/G)+1, int((Y1-Y0)/G)+1; gx, gy = np.meshgrid(X0+np.arange(nx)*G, Y0+np.arange(ny)*G, indexing='ij')
        T = np.zeros((2,nx,ny), bool); VB = np.zeros((nx,ny), bool)
        def block(dist, layers, clr):            # dist: 물체 가장자리까지의 거리
            for l in layers: T[l] |= dist < clr+.1
            VB[:] |= dist < clr+.3
        def rect(c, w, h): return np.hypot(np.maximum(abs(gx-c[0])-w/2,0), np.maximum(abs(gy-c[1])-h/2,0))
        def near(c, r): return X0-r < c[0] < X1+r and Y0-r < c[1] < Y1+r
        for f in b.GetFootprints():
            for p in f.Pads():
                c = pcbnew.ToMM(p.GetPosition())
                if not near(c,6): continue
                ls = [i for i,l in enumerate((Fc,Bc)) if p.IsOnLayer(l)]; w,h = psize(p); d = max(pcbnew.ToMM(p.GetDrillSize()))
                if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH: block(rect(c,0,0)-d/2, (0,1), .21)
                elif p.GetNetname() != n and ls: block(rect(c,w,h), ls, CL)
                if d and p.GetNetname() == n: VB[:] |= rect(c,0,0)-d/2 < .45
                elif p.GetNetname() == n and ls: VB[:] |= rect(c,w,h) < .3                                # 패드 위에는 비아를 놓지 않는다
        for t in b.GetTracks():
            p,q = pcbnew.ToMM(t.GetStart()), pcbnew.ToMM(t.GetEnd()); L = (q[0]-p[0])**2+(q[1]-p[1])**2
            u = np.clip(((gx-p[0])*(q[0]-p[0])+(gy-p[1])*(q[1]-p[1]))/L,0,1) if L else 0
            d = np.hypot(gx-p[0]-u*(q[0]-p[0]), gy-p[1]-u*(q[1]-p[1]))-pcbnew.ToMM(t.GetWidth())/2
            v = t.GetClass() == 'PCB_VIA'
            if t.GetNetname() != n: block(d, (0,1) if v else ([0] if t.GetLayer()==Fc else [1]), CL)
            elif v: VB[:] |= d < .25
        for k in keys: block(rect((k['px'],k['py']+5.08),3.96,3.66), (0,1), 0)
        for x,y in json.load(open(f'{HERE}/pcb/mech.json'))['mounts']: block(rect((x,y),0,0)-2.1, (0,1), 0)
        cell = lambda p: (round((p[0]-X0)/G), round((p[1]-Y0)/G)); LI = {'F.Cu':0,'B.Cu':1}; s0 = (*cell(a),LI[l1]); g0 = (*cell(z),LI[l2])
        for c in (s0,g0): T[c[2],c[0],c[1]] = False
        D = [(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]; best = {s0:0}; prev = {}; pq = [(0,0,s0)]
        while pq:
            _,g,c = heapq.heappop(pq)
            if c == g0: break
            if g > best[c]: continue
            i,j,l = c; nxt = []
            for dx,dy in D:
                u,v = i+dx,j+dy
                if 0<=u<nx and 0<=v<ny and not T[l,u,v]: nxt.append(((u,v,l), math.hypot(dx,dy)))
            if not VB[i,j]: nxt.append(((i,j,1-l), 15))
            for m,co in nxt:
                if g+co < best.get(m,1e9): best[m] = g+co; prev[m] = c; dx,dy = abs(m[0]-g0[0]),abs(m[1]-g0[1]); heapq.heappush(pq,(g+co+max(dx,dy)+.414*min(dx,dy), g+co, m))
        else: print('잇지 못함', n, a, z); continue
        path = [g0]
        while path[-1] != s0: path.append(prev[path[-1]])
        path.reverse(); P = [(X0+i*G, Y0+j*G, l) for i,j,l in path]; P[-1] = (*z,P[-1][2]); net = b.FindNet(n); k = 0
        while k < len(P)-1:
            p,q = P[k],P[k+1]
            if p[2] != q[2]: v = pcbnew.PCB_VIA(b); v.SetPosition(V(p[0],p[1])); v.SetWidth(mm(.6)); v.SetDrill(mm(.3)); v.SetNet(net); b.Add(v); k += 1; continue
            e = k+1
            while e+1 < len(P) and P[e+1][2] == p[2] and abs((P[e+1][0]-P[e][0])-(P[k+1][0]-p[0]))+abs((P[e+1][1]-P[e][1])-(P[k+1][1]-p[1])) < 1e-6: e += 1
            t = pcbnew.PCB_TRACK(b); t.SetStart(V(p[0],p[1])); t.SetEnd(V(P[e][0],P[e][1])); t.SetWidth(mm(.2)); t.SetLayer((Fc,Bc)[p[2]]); t.SetNet(net); b.Add(t); k = e
        print('마무리 배선', n, a, '->', z)

def stitch(b):                                   # 앞뒤 GND 면을 비아로 안쪽 GND 층에 꿰맨다
    isl = []
    for z in b.Zones():
        if z.GetIsRuleArea() or z.GetNetname() != 'GND' or z.GetFirstLayer() not in (Fc,Bc): continue
        ps = z.GetFilledPolysList(z.GetFirstLayer())
        for i in range(ps.OutlineCount()):
            o = ps.Outline(i); isl.append((z.GetFirstLayer(), np.array([pcbnew.ToMM(o.CPoint(j)) for j in range(o.PointCount())])))
    G = .25; nx, ny = int(W/G), int(H/G); lab = {l: np.full((nx,ny),-1) for l in (Fc,Bc)}
    for n,(l,P) in enumerate(isl):               # 줄마다 경계와 만나는 점을 세어 섬 안쪽을 칠한다
        Q = np.roll(P,-1,0)
        for j in range(max(0,int(P[:,1].min()/G)), min(ny,int(P[:,1].max()/G)+2)):
            y = j*G+1e-5; m = (P[:,1] > y) != (Q[:,1] > y); xs = np.sort(P[m,0]+(y-P[m,1])*(Q[m,0]-P[m,0])/(Q[m,1]-P[m,1]))
            for a,c in zip(xs[::2],xs[1::2]): lab[l][int(math.ceil(a/G)):int(c/G)+1, j] = n
    R = 2; f, k = lab[Fc], lab[Bc]; good = np.zeros((nx,ny),bool)
    core = (f >= 0) & (k >= 0)
    good[R:-R,R:-R] = core[R:-R,R:-R]
    for dx in range(-R,R+1):
        for dy in range(-R,R+1):
            for a in (f,k): good[R:-R,R:-R] &= a[R+dx:nx-R+dx, R+dy:ny-R+dy] == a[R:-R,R:-R]
    for x,y in [(h['px'],h['py']+5.08) for h in keys]: good[int((x-4)/G):int((x+4)/G)+1, int((y-2.6)/G):int((y+4)/G)+1] = False
    for x,y in json.load(open(f'{HERE}/pcb/mech.json'))['mounts']: good[max(0,int((x-2.8)/G)):int((x+2.8)/G)+1, max(0,int((y-2.8)/G)):int((y+2.8)/G)+1] = False
    for p in (p for q in b.GetFootprints() for p in q.Pads()):
        x,y = pcbnew.ToMM(p.GetPosition()); w,h = psize(p); good[max(0,int((x-w/2-.5)/G)):int((x+w/2+.5)/G)+2, max(0,int((y-h/2-.5)/G)):int((y+h/2+.5)/G)+2] = False
    done = {n for l in (Fc,Bc) for t in b.GetTracks() if t.GetClass()=='PCB_VIA' and t.GetNetname()=='GND' for n in [lab[l][min(nx-1,round(t.GetPosition().x/1e6/G)), min(ny-1,round(t.GetPosition().y/1e6/G))]]}
    spots = []; I,J = np.nonzero(good)
    for n in range(len(isl)):                    # 비아가 없는 섬부터, 그다음 12mm 간격
        if n in done: continue
        m = (f[I,J] == n) | (k[I,J] == n)
        if m.any(): i,j = I[m][m.sum()//2], J[m][m.sum()//2]; spots.append((i*G,j*G)); done |= {f[i,j],k[i,j]}
    for i,j in zip(I,J):
        if (i*G)%12 < 3 and (j*G)%12 < 3 and all(math.dist((i*G,j*G),q) > 9 for q in spots): spots.append((i*G,j*G))
    for x,y in spots: v = pcbnew.PCB_VIA(b); v.SetPosition(V(x,y)); v.SetWidth(mm(.6)); v.SetDrill(mm(.3)); v.SetNet(b.FindNet('GND')); b.Add(v)
    print('GND 섬', len(isl), '꿰맴 비아', len(spots))

def finish():
    place(); b = pcbnew.LoadBoard(PCB); read_ses(b); pcbnew.SaveBoard(PCB,b); b = pcbnew.LoadBoard(PCB); patch(b)
    def pour(l, n, box, prio=0, solid=False):
        z = pcbnew.ZONE(b); z.SetLayer(l); z.SetNet(b.FindNet(n)); z.SetAssignedPriority(prio); z.SetLocalClearance(mm(.2)); z.SetMinThickness(mm(.2)); z.SetThermalReliefGap(mm(.25)); z.SetThermalReliefSpokeWidth(mm(.35)); z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
        if solid: z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL)
        x0,y0,x1,y1 = box; o = z.Outline(); o.NewOutline(); [o.Append(V(*p)) for p in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]; b.Add(z)
    for p in b.FindFootprintByReference('J1').Pads():
        if p.GetNetname() == 'GND': p.SetZoneConnection(pcbnew.ZONE_CONNECTION_FULL)
    b.GetDesignSettings().m_MinResolvedSpokes = 1
    # LED 전류가 모두 지나는 길: USB -> 퓨즈 -> 5V 층을 넓은 구리와 비아 여러 개로 잇는다
    pour(Bc, 'VBUS', (157.4,1.2,191,9.4), 2, True); pour(Bc, '+5V', (152.6,1.2,156.6,8.6), 2, True)
    for y in (2.2,3.1,4.9,5.8):
        v = pcbnew.PCB_VIA(b); v.SetPosition(V(153.8,y)); v.SetWidth(mm(.6)); v.SetDrill(mm(.3)); v.SetNet(b.FindNet('+5V')); b.Add(v)
    for l in (Fc,Bc): pour(l, 'GND', (.5,.5,W-.5,H-.5))          # 바깥층 남는 자리는 GND
    b.BuildConnectivity(); out = PCB; pcbnew.SaveBoard(out, b)
    b = pcbnew.LoadBoard(out); b.BuildConnectivity(); pcbnew.ZONE_FILLER(b).Fill(b.Zones()); stitch(b); pcbnew.SaveBoard(out, b)
    b = pcbnew.LoadBoard(out); b.BuildConnectivity(); pcbnew.ZONE_FILLER(b).Fill(b.Zones()); pcbnew.SaveBoard(out, b)
    b = pcbnew.LoadBoard(out); pcbnew.WriteDRCReport(b, f'{HERE}/pcb/drc.rpt', pcbnew.EDA_UNITS_MILLIMETRES, True)
    fab = f'{HERE}/fab'; gd = f'{HERE}/.gerber'; os.makedirs(gd, exist_ok=True); run = lambda *a: subprocess.run(['kicad-cli','pcb','export',*a], check=True, stdout=subprocess.DEVNULL)
    run('gerbers','-l','F.Cu,In1.Cu,In2.Cu,B.Cu,F.Mask,B.Mask,B.Paste,F.SilkS,B.SilkS,Edge.Cuts','-o',gd+'/',out); run('drill','--excellon-separate-th','-o',gd+'/',out)
    with zipfile.ZipFile(fab+'/keyboard-108-rgb-gerbers.zip','w',zipfile.ZIP_DEFLATED) as zf:
        for n in sorted(os.listdir(gd)): zf.write(f'{gd}/{n}',n)
    for n in os.listdir(gd): os.remove(f'{gd}/{n}')
    os.rmdir(gd)
    fps = [f for f in b.GetFootprints() if f.GetReference()[0] != 'H']
    num = lambda r: (r.rstrip('0123456789'), int(r[len(r.rstrip('0123456789')):])); groups = {}
    val = {'MX_HOTSWAP':'Kailh CPG151101S11 MX hotswap socket'}
    for f in sorted(fps, key=lambda f: num(f.GetReference())): groups.setdefault((val.get(f.GetValue(),f.GetValue()), f.GetFPID().GetUniStringLibItemName() or f.GetValue()), []).append(f.GetReference())
    with open(fab+'/bom.csv','w',newline='',encoding='utf-8-sig') as fh:
        w = csv.writer(fh); w.writerow(['Comment','Designator','Footprint','Quantity']); [w.writerow([v,','.join(r),p,len(r)]) for (v,p),r in groups.items()]
    with open(fab+'/positions.csv','w',newline='') as fh:
        w = csv.writer(fh); w.writerow(['Designator','Mid X','Mid Y','Layer','Rotation'])
        for f in sorted(fps, key=lambda f: num(f.GetReference())):
            if f.GetReference() in ('J2','J3'): continue
            x,y = pcbnew.ToMM(f.GetPosition()); ps = [pcbnew.ToMM(p.GetPosition()) for p in f.Pads() if p.IsOnLayer(pcbnew.B_Paste)]
            if f.GetReference()[:2] == 'SW': x = (min(p[0] for p in ps)+max(p[0] for p in ps))/2; y = (min(p[1] for p in ps)+max(p[1] for p in ps))/2
            w.writerow([f.GetReference(),f'{x:.3f}mm',f'{-y:.3f}mm','Bottom',f'{f.GetOrientationDegrees()%360:.0f}'])
    with open(HERE+'/matrix.csv','w',newline='',encoding='utf-8-sig') as fh:
        w = csv.writer(fh); w.writerow(['번호','키','폭u','높이u','행','행 GPIO','열','열 GPIO','LED 순서','LED x','LED y'])
        for k in keys: w.writerow([k['id'],k['name'],k['w'],k['h'],k['r'],f"GP{ROWS[k['r']]}",k['c'],f"GP{COLS[k['c']]}",k['led'],round(k['px'],3),round(k['py']+5.08,3)])
    rd = lambda *v: [round(x,3) for x in v]; tr, vi, pads, holes, smd = [], [], [], [], []
    for t in b.GetTracks():
        p = pcbnew.ToMM(t.GetStart())
        if t.GetClass() == 'PCB_VIA': vi.append(rd(*p)); continue
        tr.append([*rd(*p, *pcbnew.ToMM(t.GetEnd())), 0 if t.GetLayer()==Fc else 1, t.GetNetname()])
    for f in b.GetFootprints():
        for p in f.Pads():
            x,y = pcbnew.ToMM(p.GetPosition()); w_,h_ = psize(p); d = pcbnew.ToMM(p.GetDrillSize())
            if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH: holes.append(rd(x,y,d[0]))
            elif p.GetAttribute() == pcbnew.PAD_ATTRIB_PTH and w_ == h_ and d[0] > .5: pads.append(rd(x,y,w_,d[0]))
            elif p.GetAttribute() == pcbnew.PAD_ATTRIB_SMD and p.IsOnLayer(pcbnew.B_Mask): smd.append(rd(x,y,w_,h_))
    parts = []
    for f in fps:
        if f.GetReference()[:2] in ('SW','J2','J3') or f.GetReference()[:3] == 'LED': continue
        x,y = pcbnew.ToMM(f.GetPosition()); lib = f.GetFPID().GetUniStringLibItemName(); w_,h_ = (2.7,1.6) if 'SOD' in lib else (2,1.25) if '0805' in lib else (1,.5)
        parts.append([f.GetValue(), *rd(x,y), *((h_,w_) if round(f.GetOrientationDegrees()/90)%2 else (w_,h_))])
    data = dict(W=W,H=H,U=U,tracks=tr,vias=vi,holes=holes,pads=pads,smd=smd,parts=parts,rg=ROWS,cg=COLS,
        keys=[dict(id=k['id'],n=k['name'],w=k['w'],h=k['h'],x=round(k['px'],3),y=round(k['py'],3),r=k['r'],c=k['c'],led=k['led'],d=[round(v,3) for v in (k['px']+7.6,k['py']+2.25,k['px']+7.6,k['py']-1.05)]) for k in keys])
    tpl = open(HERE+'/viewer.template.html',encoding='utf-8').read()
    open(HERE+'/viewer.html','w',encoding='utf-8').write(tpl.replace('/*DATA*/null', json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')))
    nt = b.GetTracks(); print('배선', sum(t.GetClass()!='PCB_VIA' for t in nt), '비아', sum(t.GetClass()=='PCB_VIA' for t in nt))

if __name__ == '__main__':
    {'place':place,'finish':finish}[sys.argv[1]]()
