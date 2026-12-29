"""원본 PNG(img/NN.png) + 깊이(eye/NN_d.npy) + 눈 감은 편집본(eye/NN.png) → 엔진이 읽는 텍스처."""
import sys,json,os,numpy as np,cv2,mediapipe as mp
from mediapipe.tasks.python import vision,BaseOptions
OUT=sys.argv[1]; G=cv2.GaussianBlur
seg=vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path='seg.tflite'),output_confidence_masks=True))
def guided(I,p,r,e):
    b=lambda x:cv2.blur(x,(r,r)); mi,mpp=b(I),b(p); a=(b(I*p)-mi*mpp)/(b(I*I)-mi*mi+e); return b(a)*I+b(mpp-a*mi)
def segm(rgb):
    m=seg.segment(mp.Image(mp.ImageFormat.SRGB,np.ascontiguousarray(rgb))).confidence_masks; return np.stack([q.numpy_view().squeeze() for q in m],-1)
def fill(x,m,w,h):
    """마스크 밖을 바깥쪽으로 번지게 채운다."""
    o=np.zeros_like(x);wt=np.zeros_like(m)
    for s in (2,6,18,50,120):
        k=np.maximum(G(m,(0,0),s),1e-9);v=G(x*m,(0,0),s)/k;c=np.clip(k*30,0,1)*(1-wt);o+=v*c;wt+=c
    o/=np.maximum(wt,1e-6);return x*m+o*(1-m)
LU=[33,246,161,160,159,158,157,173,133];LD=[33,7,163,144,145,153,154,155,133];RU=[362,398,384,385,386,387,388,466,263];RD=[362,382,381,380,374,373,390,249,263]
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
def one(i):
    a=cv2.imread(f'img/{i}.png',-1);H,W=a.shape[:2];al=a[...,3].astype(np.float32)/255;al=np.clip((al-.02)/.96,0,1);bgr=a[...,:3].astype(np.float32)
    os.makedirs(f'{OUT}/{i}',exist_ok=True);lm=np.load(f'eye/{i}_lm.npy');box=json.load(open(f'eye/{i}_box.json'))
    comp=(bgr*al[...,None]+42*(1-al[...,None])).astype(np.uint8);rgb=comp[...,::-1]
    # 색: 투명한 곳은 이웃 색으로 (압축 테두리 방지)
    sm=cv2.resize(al,(W//4,H//4),interpolation=cv2.INTER_AREA);fc=np.dstack([fill(cv2.resize(bgr[...,c],(W//4,H//4),interpolation=cv2.INTER_AREA),(sm>.9).astype(np.float32),0,0) for c in range(3)])
    col=np.where(al[...,None]>.05,bgr,cv2.resize(fc,(W,H)));cv2.imwrite(f'{OUT}/{i}/color.webp',np.dstack([col,al*255]).clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
    # 깊이: 얼굴 랜드마크 z로 실제 비율을 맞춘다 (단위: 이미지 폭)
    w,h=512,768;am=cv2.resize(al,(w,h),interpolation=cv2.INTER_AREA);d=cv2.resize(np.load(f'eye/{i}_d.npy').astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    core=(cv2.erode(am,np.ones((5,5)))>.85).astype(np.float32);p=lm.copy();p[:,0]*=w/W;p[:,1]*=h/H;ip=p[:,:2].astype(int).clip(0,[w-1,h-1]);dv=d[ip[:,1],ip[:,0]];zv=-lm[:,2]/W
    k,b=np.polyfit(dv,zv,1);ref=np.median(dv);k=float(np.clip(k,.0006,.0024));z=(d-ref)*k;z=np.clip(z,-.38,.3);z=fill(z,core,0,0);z=G(z,(0,0),1.6)
    zs=G(z,(0,0),1.2);nx=-cv2.Sobel(zs,-1,1,0,ksize=3)/8*w;ny=cv2.Sobel(zs,-1,0,1,ksize=3)/8*w;n=np.dstack([nx,ny,np.ones_like(nx)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
    mA=np.dstack([(z+.4)/.8,n[...,1]*.5+.5,n[...,0]*.5+.5]);cv2.imwrite(f'{OUT}/{i}/relief.png',(mA*255).round().clip(0,255).astype(np.uint8))
    # 분할: 전체 + 머리만 크게
    S=cv2.resize(segm(rgb),(W,H));fh=int((box[3]-box[1])*1.0);cx=(box[0]+box[2])//2;cy=(box[1]+box[3])//2;x0,x1,y0,y1=max(0,cx-fh),min(W,cx+fh),max(0,cy-fh),min(H,cy+fh);S[y0:y1,x0:x1]=cv2.resize(segm(rgb[y0:y1,x0:x1]),(x1-x0,y1-y0))
    g=cv2.resize(rgb,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32).mean(2)/255;q=lambda m:np.clip(guided(g,cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA),9,1e-3),0,1)*am
    hair=q(S[...,1]);skin=q(S[...,2]+S[...,3])
    ov=np.zeros((h,w),np.float32);cv2.fillPoly(ov,[p[OVAL,:2].astype(np.int32)],1.);fw=np.ptp(p[OVAL,0]);face=G(ov,(0,0),fw*.03)
    fl=np.zeros((h,w),np.float32);yy,xx=np.mgrid[:h,:w].astype(np.float32)
    for j,r,s in((4,.12,1.),(50,.17,.75),(280,.17,.75),(152,.12,.35),(234,.1,.6),(454,.1,.6)): fl=np.maximum(fl,s*np.exp(-((xx-p[j,0])**2+(yy-p[j,1])**2)/(2*(r*fw)**2)))
    cv2.imwrite(f'{OUT}/{i}/mask.png',(np.dstack([fl*skin,skin,hair])*255).clip(0,255).astype(np.uint8))
    # 눈이 쌓이는 곳 / 머리(목 위) 무게 / 잡을 수 있는 얼굴
    up=np.clip((n[...,1]-.12)/.5,0,1);top=np.clip(am-np.roll(am,7,0),0,1)
    for t in(3,5,10,14): top=np.maximum(top,np.clip(am-np.roll(am,t,0),0,1)*(1-t/24))
    snow=G(np.clip(up*.75+top,0,1)*(1-.92*np.clip(face*1.3,0,1)),(0,0),1.5)*am
    chin=p[152,1];neck=chin+fw*.12;head=1/(1+np.exp((yy-neck)/(fw*.13)));grab=np.clip(np.maximum(face,np.where(yy<chin+fw*.1,skin,0)),0,1)
    aux=np.dstack([G(grab,(0,0),2),head,snow]);cv2.imwrite(f'{OUT}/{i}/zones.png',cv2.resize((aux*255).clip(0,255).astype(np.uint8),(256,384),interpolation=cv2.INTER_AREA))
    # 눈: 감은 사진을 정렬해 조각으로
    x0,y0,x1,y1=box;bw=x1-x0;ed=cv2.resize(cv2.imread(f'eye/{i}.png')[...,:3],(1024,1024));px=np.clip(np.arange(x0,x1),0,W-1);py=np.clip(np.arange(y0,y1),0,H-1);cr=cv2.resize(comp[np.ix_(py,px)],(1024,1024),interpolation=cv2.INTER_CUBIC);L=(lm[:,:2]-[x0,y0])*1024/bw
    msk=np.full((1024,1024),255,np.uint8);msk[:60]=msk[-60:]=0;msk[:,:60]=msk[:,-60:]=0
    for U,D in((LU,LD),(RU,RD)): c=L[U+D].mean(0);r=np.ptp(L[U,0]);cv2.ellipse(msk,(int(c[0]),int(c[1])),(int(r*.95),int(r*.75)),0,0,360,0,-1)
    M=np.eye(2,3,dtype=np.float32);gy=lambda im:cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
    try: cc,M=cv2.findTransformECC(gy(cr),gy(ed),M,cv2.MOTION_AFFINE,(3,120,1e-6),msk,5)
    except cv2.error as e: cc=-1;print(i,'ECC',e)
    ed=cv2.warpAffine(ed,M,(1024,1024),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE).astype(np.float32);mf=(msk>0).astype(np.float32)[...,None]
    ed+=G((cr.astype(np.float32)-ed)*mf,(0,0),45)/np.maximum(G(mf,(0,0),45),.02)[...,None]
    E=L[LU+LD+RU+RD];r=np.ptp(L[LU,0]);ex=[int(E[:,0].min()-r*.55),int(E[:,1].min()-r*.75),int(E[:,0].max()+r*.55),int(E[:,1].max()+r*.6)]
    yy,xx=np.mgrid[:1024,:1024].astype(np.float32);lid=np.zeros((1024,1024),np.float32);wt=lid.copy();gz=lid.copy()
    for U,D in((LU,LD),(RU,RD)):
        u=L[U];dn=L[D];r=np.ptp(u[:,0]);o=np.argsort(u[:,0]);yu=np.interp(xx[0],u[o,0],u[o,1]);o=np.argsort(dn[:,0]);yd=np.interp(xx[0],dn[o,0],dn[o,1]);op=np.maximum(yd-yu,r*.06);s=(yy-yu)/op
        c=(u.mean(0)+dn.mean(0))/2;e=np.sqrt(((xx-c[0])/(r*.82))**2+((yy-c[1])/(r*.52))**2);m=np.clip((1-e)/.35,0,1);m=m*m*(3-2*m);sel=m>wt;lid=np.where(sel,np.clip(s*.5+.25,0,1),lid);wt=np.maximum(wt,m)
        side=np.clip(1-np.abs((xx-c[0])/(r*.5)),0,1);inn=np.clip(np.minimum(s,1-s)*4,0,1)*np.clip(side*3,0,1);gz=np.maximum(gz,np.where((s>0)&(s<1),inn,0))
    X0,Y0,X1,Y1=ex;size=(512,round(512*(Y1-Y0)/(X1-X0)));cut=lambda im:cv2.resize(im[Y0:Y1,X0:X1],size,interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{OUT}/{i}/lids.webp',cut(ed).clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,90]);cv2.imwrite(f'{OUT}/{i}/eyes.png',(cut(np.dstack([G(gz,(0,0),2),wt,lid]))*255).clip(0,255).astype(np.uint8))
    s=bw/1024;uv=lambda q:[round(float(q[0]/W),5),round(float(q[1]/H),5)]
    info=dict(eyes=[round((x0+X0*s)/W,5),round((y0+Y0*s)/H,5),round((X1-X0)*s/W,5),round((Y1-Y0)*s/H,5)],pupils=[uv(lm[468]),uv(lm[473])],iris=round(float(np.linalg.norm(lm[469,:2]-lm[471,:2])/2/W),5),nose=uv(lm[4]),mouth=uv((lm[13]+lm[14])/2),chin=uv(lm[152]),brow=uv(lm[9]),faceW=round(float(np.ptp(lm[OVAL,0])/W),5),top=round(float(np.argmax(al.max(1)>.5)/H),4))
    print(i,'cc %.4f k %.5f z %.2f..%.2f'%(cc,k,z.min(),z.max()),info,flush=True);json.dump(info,open(f'{OUT}/{i}/info.json','w'))
    t=np.zeros((768,512*4,3),np.uint8);t[:,:512]=mA*255;t[:,512:1024]=cv2.imread(f'{OUT}/{i}/mask.png');t[:,1024:1536]=cv2.resize(aux*255,(512,768))
    f=cr.astype(np.float32)*(1-wt[...,None])+ed*wt[...,None];t[:512,1536:]=cv2.resize(f,(512,512)).clip(0,255);t[512:512+min(256,size[1]),1536:]=cv2.imread(f'{OUT}/{i}/eyes.png')[:256];cv2.imwrite(f'eye/{i}_dbg.jpg',t)
for i in sys.argv[2:]: one(i)
