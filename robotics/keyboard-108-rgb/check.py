#!/usr/bin/env python3
"""저장된 기판을 matrix.csv, 칩 핀 번호와 대조한다. 패드의 넷을 확인하고, 실제 구리가 그 넷대로 이어졌는지는 DRC의 끊김·합선 0건으로 확인한다."""
import csv, os, re, sys, collections, pcbnew
H = os.path.dirname(os.path.abspath(__file__)); b = pcbnew.LoadBoard(f'{H}/pcb/keyboard-108-rgb.kicad_pcb'); bad = 0
def ok(c, m):
    global bad
    if not c: bad += 1; print('실패', m)
F = {f.GetReference(): f for f in b.GetFootprints()}
def pads(ref, num): return [p for p in F[ref].Pads() if p.GetNumber() == str(num)]
def same(*specs):
    n = {p.GetNetname() for s in specs for p in pads(*s)}; return len(n) == 1 and '' not in n and all(pads(*s) for s in specs)
gp = {**{g:g+2 for g in range(8)}, **{g:g+3 for g in range(8,16)}, **{g:g+11 for g in range(16,22)}, **{g:g+12 for g in range(22,30)}}   # RP2040 데이터시트 QFN-56
rows = list(csv.DictReader(open(f'{H}/matrix.csv', encoding='utf-8-sig'))); ok(len(rows) == 108, '키 108개'); ok(len({(r['행'],r['열']) for r in rows}) == 108, '행/열 중복')
for r in rows:
    i, n = r['번호'], int(r['LED 순서']); g = lambda c: gp[int(r[c][2:])]
    ok(same((f'SW{i}',2),('U1',g('열 GPIO'))), f"{r['키']} 열"); ok(same((f'SW{i}',1),(f'D{i}',2)), f"{r['키']} 다이오드"); ok(same((f'D{i}',1),('U1',g('행 GPIO'))), f"{r['키']} 행")
    ok(same((f'LED{n}',1),('F1',2)), f'LED{n} 5V'); ok(same((f'LED{n}',3),('U1',57)), f'LED{n} GND'); ok(same((f'LED{n}',4),(f'LED{n-1}',2) if n > 1 else ('R5',2)), f'LED{n} 데이터')
    ok(same((f'C{100+n}',1),('F1',2)) and same((f'C{100+n}',2),('U1',57)), f'C{100+n}')
net = [('3.3V',[('U2',5)]+[('U1',p) for p in (1,10,22,33,42,49,43,44,48)]+[('U3',8),('J2',2)]), ('1.1V',[('U1',p) for p in (45,23,50)]+[('C8',1)]), ('5V',[('F1',2),('U2',1),('U2',3),('U5',5)]),
  ('VBUS',[('J1','A4'),('J1','B4'),('J1','A9'),('F1',1),('U4',5)]), ('GND',[('U1',57),('U1',19),('U2',2),('U3',4),('U4',2),('U5',1),('U5',3),('J1','A1'),('J1','B12'),('J1','S1'),('Y1',2),('Y1',4),('S1',2),('S2',2)]),
  ('D+',[('J1','A6'),('J1','B6'),('U4',3),('U4',4),('R4',1)]), ('D-',[('J1','A7'),('J1','B7'),('U4',1),('U4',6),('R3',1)]), ('D+ 칩',[('R4',2),('U1',47)]), ('D- 칩',[('R3',2),('U1',46)]),
  ('CC1',[('J1','A5'),('R1',1)]), ('CC2',[('J1','B5'),('R2',1)]), ('CS',[('U1',56),('U3',1),('R7',1),('R6',1)]), ('SD1',[('U1',55),('U3',2)]), ('SD2',[('U1',54),('U3',3)]), ('SD0',[('U1',53),('U3',5)]), ('CLK',[('U1',52),('U3',6)]), ('SD3',[('U1',51),('U3',7)]),
  ('XIN',[('U1',20),('Y1',1),('C5',1)]), ('XOUT',[('U1',21),('R8',1)]), ('XTAL',[('R8',2),('Y1',3),('C6',1)]), ('RUN',[('U1',26),('S2',1),('R9',1)]), ('BOOT',[('R7',2),('S1',1)]), ('LED 신호',[('U1',gp[29]),('U5',2)]), ('LED 버퍼',[('U5',4),('R5',1)]),
  ('SWCLK',[('U1',24),('J3',1)]), ('SWDIO',[('U1',25),('J3',3)])]
for n, s in net: ok(same(*s), n)
roots = collections.defaultdict(set)
for n, s in net:
    for q in s:
        for p in pads(*q): roots[p.GetNetname()].add(n)
ok(all(len(v) == 1 for v in roots.values()), f'서로 다른 넷이 붙음 {[v for v in roots.values() if len(v) > 1]}')
t = open(f'{H}/pcb/drc.rpt').read(); c = collections.Counter(re.findall(r'^\[(\w+)\]', t, re.M)); err = len(re.findall(r'Severity: error', t)); print('DRC', dict(c))
ok(not any(c[k] for k in c if k not in ('lib_footprint_issues','silk_overlap','silk_edge_clearance','silk_over_copper','via_dangling','track_dangling')), 'DRC 오류')
print(f'키 {len(rows)}, 넷 {len(net)}종 확인, 실패 {bad}'); sys.exit(bool(bad))
