"""공장 템플릿 PDF의 칸 좌표를 읽어 레이어가 분리된 도안(SVG/PDF/PNG)을 만든다.
사용: python3 tools/build_design.py   (필요: pymupdf, fonttools, pillow, playwright+chromium)"""
import base64, html, io, os, re, subprocess, sys, tempfile
import pymupdf as fz
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=R+'/design/'
SRC=R+'/template/키캡_도안템플릿_원본.pdf'; NAME='망자의날_도안시안_v2_한영'
MM=72/25.4
pg=fz.open(SRC)[0]; PW,PH=pg.rect.width,pg.rect.height

# ── 폰트 치수 ──
F=TTFont(D+'fonts/Pretendard-Bold.otf'); GS=F.getGlyphSet(); CM=F.getBestCmap(); UPM=F['head'].unitsPerEm
def ink(t):
    x=0; b=[1e9,1e9,-1e9,-1e9]
    for c in t:
        g=CM[ord(c)]; p=BoundsPen(GS); GS[g].draw(p)
        if p.bounds: b=[min(b[0],x+p.bounds[0]),min(b[1],p.bounds[1]),max(b[2],x+p.bounds[2]),max(b[3],p.bounds[3])]
        x+=GS[g].width
    return [v/UPM for v in b]
CAP=ink('H')[3]
bg,art,txt,wire,defs,boxes=[],[],[],[],[],[]

# ── 템플릿 칸 읽기 ──
dr=[x for x in pg.get_drawings() if x['width'] and x['width']<1]
def path(x):
    s='';last=None
    for it in x['items']:
        if it[0]=='re': r=it[1]; s+=f'M{r.x0:.3f} {r.y0:.3f}H{r.x1:.3f}V{r.y1:.3f}H{r.x0:.3f}Z'; continue
        P=it[1:]
        if it[0]=='qu': q=it[1]; P=[q.ul,q.ur,q.lr,q.ll]; s+='M'+'L'.join(f'{p.x:.3f} {p.y:.3f}' for p in P)+'Z'; continue
        if last is None or abs(last-P[0])>.01: s+=f'M{P[0].x:.3f} {P[0].y:.3f}'
        s+=('L' if it[0]=='l' else 'C')+' '.join(f'{p.x:.3f} {p.y:.3f}' for p in P[1:]); last=P[-1]
    return s
outer=sorted((x['rect'] for x in dr if x['rect'].width>84.5 and x['rect'].height>84.5),key=lambda r:(round(r.y0/6),r.x0))
inner=[x['rect'] for x in dr if x['rect'] not in outer]
for x in dr: wire.append(f'<path d="{path(x)}"/>')
def cell(x,y):
    c=[r for r in outer if r.contains(fz.Point(x,y))]; assert len(c)==1,(x,y,c)
    i=[r for r in inner if c[0].contains(r)]; assert len(i)==1; return c[0],i[0]

# ── 색 ──
CREAM=('#FBE9D6','#F6DDC4'); ORANGE=('#D9541E','#B23A14'); PURPLE=('#6B3AA0','#4A2380'); DARK=('#43216B','#2A1348')
WINE=('#7A2A33','#541B2B'); RUST=('#C44A22','#8E2C1C'); NAVY=('#33204A','#1E1030')
INK='#2A1540'; LITE='#FFF6E8'; GOLD='#FFC65A'
grads={}
def back(o,c,k):
    if c not in grads:
        grads[c]=f'g{len(grads)}'; defs.append(f'<linearGradient id="{grads[c]}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c[0]}"/><stop offset="1" stop-color="{c[1]}"/></linearGradient>')
    bg.append(f'<rect id="배경_{k}" x="{o.x0:.3f}" y="{o.y0:.3f}" width="{o.width:.3f}" height="{o.height:.3f}" fill="url(#{grads[c]})"/>')
sizes={}
def b64(n):
    p=D+'assets/'+n; im=Image.open(p); sizes[n]=im.size
    return f'data:image/{"png" if n.endswith("png") else "jpeg"};base64,'+base64.b64encode(open(p,'rb').read()).decode()
for n in ['skull','candles','marigold','candle','cluster','petals','petal']:
    d=b64(n+'.png'); w,h=sizes[n+'.png']; defs.append(f'<image id="{n}" width="{w}" height="{h}" xlink:href="{d}"/>')
def put(n,cx,cy,w,k,rot=0):
    W,H=sizes[n+'.png']; s=w/W
    art.append(f'<use id="그림_{k}_{len(art)}" xlink:href="#{n}" transform="translate({cx:.2f} {cy:.2f}) rotate({rot}) scale({s:.5f}) translate({-W/2} {-H/2})"/>')
def scene(o,n,k,fx=.5,fy=.5):
    d=b64(n+'.jpg'); W,H=sizes[n+'.jpg']; s=max(o.width/W,o.height/H); w,h=W*s,H*s
    # 실제 필요한 부분만 잘라 넣어 칸 밖으로 새지 않게 한다
    im=Image.open(D+f'assets/{n}.jpg'); cw,ch=o.width/s,o.height/s; x=(W-cw)*fx; y=(H-ch)*fy
    b=io.BytesIO(); im.crop((round(x),round(y),round(x+cw),round(y+ch))).save(b,'JPEG',quality=95,subsampling=0)
    dpi.append((k,round(cw/o.width*72)))
    art.append(f'<image id="그림_{k}" x="{o.x0:.3f}" y="{o.y0:.3f}" width="{o.width:.3f}" height="{o.height:.3f}" preserveAspectRatio="none" xlink:href="data:image/jpeg;base64,{base64.b64encode(b.getvalue()).decode()}"/>')
dpi=[]
# ── 글자/기호 ──
def text(t,cx,cy,fs,col,k,top,anchor='m',maxw=None):
    b=ink(t); w=b[2]-b[0]
    if maxw and w*fs>maxw: fs=maxw/w
    x=(cx-(b[0]+b[2])/2*fs) if anchor=='m' else cx-b[0]*fs
    y=cy+(CAP/2 if re.fullmatch('[A-Za-z0-9 ]+',t) else (b[1]+b[3])/2)*fs   # 영문/숫자는 대문자 높이로 기준선 통일
    box=fz.Rect(x+b[0]*fs,y-b[3]*fs,x+b[2]*fs,y-b[1]*fs); boxes.append((k,t,box,top))
    txt.append(f'<text id="글자_{k}_{len(txt)}" x="{x:.3f}" y="{y:.3f}" font-size="{fs:.2f}" fill="{col}">{html.escape(t)}</text>'); return box
ICON={ # 24x24 기준 벡터 기호
 'up':'M12 3L20 12H14.6V21H9.4V12H4Z','shift':'M12 3L21 12.5H16V20H8V12.5H3Z',
 'win':'M3 4.5L11 3.4V11.4H3ZM12.4 3.2L21 2V11.4H12.4ZM3 12.8H11V20.8L3 19.7ZM12.4 12.8H21V22L12.4 20.9Z',
 'menu':'M4 3H20V21H4ZM6 5V19H18V5ZM8 7.4H16V9H8ZM8 11.2H16V12.8H8ZM8 15H16V16.6H8Z',
 'ret':'M18 4H20.6V15H9V19.5L2.5 13.7L9 8V12.4H18Z','left':'M2.5 12L10 5V10.4H21.5V13.6H10V19Z',
 'tab':'M2 8L7 4V6.8H19V9.2H7V12ZM22 16L17 12V14.8H5V17.2H17V20Z'}
def icon(n,cx,cy,s,col,k,top,rot=0):
    boxes.append((k,n,fz.Rect(cx-s*.42,cy-s*.42,cx+s*.42,cy+s*.42),top)); f=s/24
    ex=' fill="none" stroke="%s" stroke-width="2.2" stroke-linejoin="round"'%col if n=='shift' else f' fill="{col}"'
    txt.append(f'<path id="기호_{k}_{len(txt)}" d="{ICON[n]}" fill-rule="evenodd"{ex} transform="translate({cx:.2f} {cy:.2f}) rotate({rot}) scale({f:.4f}) translate(-12 -12)"/>')
def label(t,x,y,fs,col,k,top,pre=None,post=None,center=False):
    """글자와 앞뒤 기호를 한 줄로 배치"""
    b=ink(t); w=(b[2]-b[0])*fs; g=fs*.28; s=fs*1.1; W=w+(s+g if pre else 0)+(s+g if post else 0)
    if center: x-=W/2
    if pre: icon(pre,x+s/2,y,s,col,k,top); x+=s+g
    text(t,x,y,fs,col,k,top,'l'); x+=w+g
    if post: icon(post,x+s/2,y,s,col,k,top)

Y=[1111,1196,1281,1366,1451,1536]          # 본 배열 행
def at(x,row): return cell(x,Y[row])
used=[]
def start(x,y,c,k): o,t=cell(x,y); assert o not in used,k; used.append(o); back(o,c,k); return o,t,(t.x0+t.x1)/2,(t.y0+t.y1)/2
KO=dict(zip('QWERTYUIOPASDFGHJKLZXCVBNM','ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'))
hangul=[]
def bilingual(cx,cy,t,k,q):
    text(t,cx-6.5,cy-8,16,INK,k,q); text(KO[t],cx+7.5,cy+9,14,INK,k,q); hangul.append(t)
def alpha(x,y,t,k=None):
    k=k or t; o,q,cx,cy=start(x,y,CREAM,k)
    if t in KO: bilingual(cx,cy,t,k,q)
    else: text(t,cx,cy,20,INK,k,q)
    return q,cx,cy
def dual(x,y,a,b,c=CREAM,col=INK,k=None):
    k=k or 'dual'+b; o,q,cx,cy=start(x,y,c,k); text(a,cx,cy-8.6,14.5,col,k,q,maxw=20); text(b,cx,cy+9,14.5,col,k,q,maxw=20); return q,cx,cy
def small(x,y,t,c,col,k,motif=None,w=8,dy=9.5,fs=9.6):
    o,q,cx,cy=start(x,y,c,k); text(t,cx,cy-8.5,fs,col,k,q,maxw=28)
    if motif: put(motif,cx,cy+dy,w,k)
    return q,cx,cy
def accent(x,y,m,k):
    if m=='skull':
        o,q,cx,cy=start(x,y,NAVY,k)
        for sx,sy,r in [(-1,-1,14),(1,-1,14),(-1,1,14),(1,1,14)]: put('marigold',cx+sx*28,cy+sy*29,r,k,sx*20)
        put('skull',cx,cy,32,k)
    elif m=='marigold': o,q,cx,cy=start(x,y,PURPLE,k); put('marigold',cx,cy,31,k)
    elif m=='candles': o,q,cx,cy=start(x,y,DARK,k); put('candles',cx,cy,29,k)
    else:
        o,q,cx,cy=start(x,y,PURPLE,k)
        for dx,dy,w,r in [(-7,-9,13,-25),(8,-2,12,40),(-5,9,14,160),(27,20,9,70),(-26,24,9,10),(24,-26,8,200)]: put('petal',cx+dx,cy+dy,w,k,r)

# R4 기능키
accent(180,Y[0],'skull','Esc')
for i in range(12):
    x=[351,436,521,606,723,808,893,978,1088,1173,1258,1343][i]; n=f'F{i+1}'
    if i<4: small(x,Y[0],n,CREAM,INK,n,'petals',19,9,12.5)
    elif i<8: small(x,Y[0],n,ORANGE,LITE,n,'marigold',15,8.5,12.5)
    else:
        q,cx,cy=small(x,Y[0],n,PURPLE,LITE,n,None,0,0,12.5); put('petal',cx,cy+9,13,n,20)
for x,n in [(1428,'Print'),(1513,'Scroll'),(1598,'Pause')]: small(x,Y[0],n,DARK,LITE,n,'candle',5.4)
for i,x in enumerate([1684,1769,1854,1939]): accent(x,Y[0],'marigold',f'추가{i+1}')
# 숫자열
for i,(a,b) in enumerate(zip('~!@#$%^&*()_+','`1234567890-=')): dual(181+i*85.04,Y[1],a,b)
o,q,cx,cy=start(1315,Y[1],DARK,'Backspace'); scene(o,'backspace','Backspace'); label('Backspace',cx,q.y0+10,11,LITE,'Backspace',q,pre='left',center=True)
for r,L in [(1,['Insert','Home','PgUp']),(2,['Delete','End','PgDn'])]:
    for x,n in zip([1428,1513,1598],L): small(x,Y[r],n,DARK,LITE,n,'candle',5.4)
small(1684,Y[1],'Num',DARK,LITE,'Num','candle',5.4)
for x,n,k in [(1769,'/','나누기'),(1854,'*','곱하기'),(1939,'-','빼기')]:
    o,q,cx,cy=start(x,Y[1],DARK,k); text(n,cx,cy-9.5,14 if n=='/' else 18,LITE,k,q); put('candle',cx,cy+10.5,5,k)
# QWERTY
o,q,cx,cy=start(195,Y[2],WINE,'Tab'); scene(o,'tab','Tab'); label('Tab',q.x0+4,q.y0+9,11,LITE,'Tab',q,post='tab')
for i,c in enumerate('QWERTYUIOP'):
    if c=='Q':
        o,q,cx,cy=start(295,Y[2],CREAM,'Q'); bilingual(cx,cy,'Q','Q',q); put('petals',cx-8,cy+11,12,'Q')
    else: alpha(295+i*85.04,Y[2],c)
dual(1145,Y[2],'{','['); dual(1230,Y[2],'}',']')
def pipe(x,y,k):
    q,cx,cy=dual(x,y,'|','\\',PURPLE,LITE,k)
    for dx,dy,w,r in [(-10,-9,8,-20),(11,8,9,40),(25,-20,8,100),(-25,22,9,15),(20,26,7,220)]: put('petal',cx+dx,cy+dy,w,k,r)
pipe(1330,Y[2],'역슬래시')
# ASDF
def wine(x,y,t,k,c=WINE,ic=None,fs=11,w=40,ko=None):
    o,q,cx,cy=start(x,y,c,k)
    if ic: icon(ic,cx,cy-7.5,15,GOLD,k,q)
    if ko: text(t,cx,cy-13,10,LITE,k,q); text(ko,cx,cy-1.5,8.6,GOLD,k,q)
    elif t: label(t,cx,cy-9,fs,LITE,k,q,center=True)
    put('cluster',cx,q.y1-4,w,k); return o,q,cx,cy
o,q,cx,cy=start(205,Y[3],WINE,'CapsLock'); label('Caps Lock',cx,cy-9,11.5,LITE,'CapsLock',q,center=True)
put('cluster',q.x0+13,q.y1-3,38,'CapsLock'); put('marigold',q.x1-13,q.y1-6,12,'CapsLock'); put('petal',cx+6,q.y1-6,9,'CapsLock',10)
for i,c in enumerate('ASDFGHJKL'): alpha(325+i*85.04,Y[3],c)
dual(1090,Y[3],':',';'); dual(1175,Y[3],'"',"'",k='따옴표')
o,q,cx,cy=start(1308,Y[3],DARK,'Enter'); scene(o,'enter','Enter'); label('Enter',q.x0+6,q.y0+9.5,11.5,LITE,'Enter',q,post='ret')
# ZXCV
def lshift(x,y,k):
    o,q,cx,cy=start(x,y,WINE,k); scene(o,'lshift',k,.5,.6); label('Shift',q.x0+5,q.y0+9.5,11.5,LITE,k,q,pre='shift')
    put('cluster',q.x0+14,q.y1-3,36,k)
def rshift(x,y,k,fx=.5):
    o,q,cx,cy=start(x,y,DARK,k); scene(o,'rshift',k,fx,.5); label('Shift',q.x0+5,q.y0+9.5,11.5,LITE,k,q,pre='shift')
lshift(217,Y[4],'왼쪽Shift')
for i,c in enumerate('ZXCVBNM'): alpha(363+i*85.04,Y[4],c)
for i,(a,b) in enumerate(['<,','>.','?/']): dual(958+i*85.04,Y[4],a,b,k='부호'+str(i))
rshift(1294,Y[4],'오른쪽Shift')
def arrow(x,y,rot,k,petal):
    o,q,cx,cy=start(x,y,DARK,k); icon('up',cx,cy-3,23,GOLD,k,q,rot)
    if petal: put('petal',cx,cy+14.5,10,k,15)
arrow(1513,Y[4],0,'위',False); arrow(1428,Y[5],270,'왼쪽',True); arrow(1513,Y[5],180,'아래',True); arrow(1598,Y[5],90,'오른쪽',True)
# 맨 아래 줄
wine(188,Y[5],'Ctrl','왼쪽Ctrl'); wine(288,Y[5],None,'왼쪽Win',ic='win'); wine(387,Y[5],'Alt','왼쪽Alt',RUST)
o,q,cx,cy=start(713,Y[5],DARK,'Space'); scene(o,'space','Space',.5,.50)
wine(1039,Y[5],'Alt','오른쪽Alt',PURPLE,w=28,ko='한/영'); wine(1138,Y[5],None,'오른쪽Win',DARK,'win',w=28); 
o,q,cx,cy=start(1237,Y[5],DARK,'Menu'); icon('menu',cx,cy-6,16,LITE,'Menu',q); put('petal',cx,cy+13,10,'Menu',15)
wine(1336,Y[5],'Ctrl','오른쪽Ctrl',PURPLE,w=32,ko='한자')
# 숫자패드
for r,s in [(2,'789'),(3,'456'),(4,'123')]:
    for x,c in zip([1684,1769,1854],s): alpha(x,Y[r],c,'숫자패드'+c)
alpha(1726,Y[5],'0','숫자패드0'); alpha(1854,Y[5],'.','숫자패드점')
o,q,cx,cy=start(1939,1340,PURPLE,'더하기'); text('+',cx,cy-12,22,LITE,'더하기',q)
for dx,dy,w,r in [(-9,30,11,-15),(8,24,10,40),(2,40,12,160),(25,38,9,80),(-27,20,8,10),(26,-30,8,200)]: put('petal',cx+dx,cy+dy,w,'더하기',r)
o,q,cx,cy=start(1939,1510,DARK,'숫자패드Enter'); scene(o,'numenter','숫자패드Enter'); label('Enter',cx,q.y0+10,7.8,LITE,'숫자패드Enter',q,post='ret',center=True)
# ── 추가 구성 키 ──
E=[1686,1771,1856,1941,2026]
for x,n in zip([181,266,351],['Delete','End','PgDn']): small(x,E[0],n,DARK,LITE,'추가_'+n+'_R4','candle',5.4)
for x,m in zip([437,522,607],['skull','marigold','candles']): accent(x,E[0],m,'포인트_R4_'+m)
small(181,E[1],'PgUp',DARK,LITE,'추가_PgUp_R3','candle',5.4); accent(267,E[1],'petals','포인트_R3')
for r,R_ in [(2,'R2'),(3,'R1')]:
    small(181,E[r],'PgDn',DARK,LITE,'추가_PgDn_'+R_,'candle',5.4); small(266,E[r],'PgUp',DARK,LITE,'추가_PgUp_'+R_,'candle',5.4)
pipe(485,E[2],'추가_역슬래시')
o,q,cx,cy=start(584,1820,DARK,'ISO_Enter'); scene(o,'numenter','ISO_Enter',.5,.6); label('Enter',cx,q.y0+11,12,LITE,'ISO_Enter',q,post='ret',center=True)
rshift(375,E[3],'추가_Shift47',.75); rshift(513,E[3],'추가_Shift50',.75)
wine(633,E[3],'Shift','추가_Shift35',PURPLE,fs=11,w=34)
for x,n in zip([181,266,351],['Alt','Fn','Ctrl']): wine(x,E[4],n,'추가_'+n,PURPLE,w=28,ko={'Alt':'한/영','Ctrl':'한자'}.get(n))
alpha(437,E[4],'0','추가_0')
for x,m in zip([522,607,692,777],['marigold','candles','skull','petals']): accent(x,E[4],m,'포인트_R1_'+m)

# ── 검사 ──
assert sorted(hangul)==sorted(KO),'한글 자판 누락'
miss=[r for r in outer if r not in used]
bad=[(k,t,[round(v,1) for v in b],[round(v,1) for v in q]) for k,t,b,q in boxes if not (q+(1,1,-1,-1)).contains(b)]
print(f'칸 {len(outer)}개 중 {len(used)}개 채움 / 빈칸 {len(miss)} / 윗면(여유 0.35mm)을 벗어난 글자 {len(bad)}'); [print(' ',b) for b in bad]
print('그림 해상도(dpi):',dpi)
if miss or bad: sys.exit('검사 실패')

# ── 출력 ──
HEAD=f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{PW}pt" height="{PH}pt" viewBox="0 0 {PW} {PH}">'
LAY=[('배경','',bg),('그림','',art),('글자',' font-family="Pretendard" font-weight="700"',txt),('외곽선',' fill="none" stroke="#FF0000" stroke-width="0.2"',wire)]
def svg(which): return HEAD+'<defs>'+''.join(defs)+'</defs>'+''.join(f'<g id="{n}"{a}>'+'\n'.join(L)+'</g>' for n,a,L in LAY if n in which)+'</svg>'
open(D+NAME+'.svg','w').write(svg([l[0] for l in LAY]))
tmp=tempfile.mkdtemp(); font=base64.b64encode(open(D+'fonts/Pretendard-Bold.ttf','rb').read()).decode()
for i,(n,_,_) in enumerate(LAY):
    open(f'{tmp}/{i}.html','w').write(f'<meta charset="utf-8"><style>@font-face{{font-family:Pretendard;font-weight:700;src:url(data:font/ttf;base64,{font})}}@page{{size:{PW}pt {PH}pt;margin:0}}body{{margin:0}}svg{{display:block}}</style>'+svg([n]))
open(tmp+'/r.js','w').write("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();await Promise.all([0,1,2,3].map(async i=>{const p=await b.newPage();await p.goto('file://%s/'+i+'.html');await p.evaluate(()=>document.fonts.ready);await p.pdf({path:'%s/'+i+'.pdf',preferCSSPageSize:true,printBackground:true,pageRanges:'1'})}));await b.close()})()"%(tmp,tmp))
subprocess.run(['node',tmp+'/r.js'],check=True)
out=fz.open(); p=out.new_page(width=PW,height=PH)
for i,(n,_,_) in enumerate(LAY): p.show_pdf_page(p.rect,fz.open(f'{tmp}/{i}.pdf'),0,oc=out.add_ocg(n))
out.set_metadata({'title':NAME})
out.save(D+NAME+'.pdf',garbage=4,deflate=True)
import shutil; shutil.copy(D+NAME+'.pdf',D+NAME+'.ai')   # PDF 호환 AI (Illustrator에서 열림)
fonts={f[3] for f in fz.open(D+NAME+'.ai')[0].get_fonts(full=True)}; kinds={f[2] for f in fz.open(D+NAME+'.ai')[0].get_fonts(full=True)}
print('폰트',fonts,kinds); assert 'Type3' not in kinds,'글자가 실제 폰트로 들어가지 않음'
q=fz.open(D+NAME+'.pdf')[0]; q.get_pixmap(clip=fz.Rect(125,1055,1996,2082),dpi=144).save(D+NAME+'_미리보기.png')
