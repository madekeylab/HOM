const W=1080,H=1920,LOOP=31.25,BEAT=LOOP/64;
const C={red:'#ee2036',mint:'#66ffa6',mintD:'#2fc97a',mintDD:'#1fa463',pink:'#ff70b4',or:'#fb8b1e',orD:'#e27208',pu:'#8f24ea',puD:'#7412cc',ye:'#f1e01c',yeD:'#d8c400',bl:'#2cb1f4',blD:'#0f86c6',ink:'#120d10',cream:'#fff3dc',green:'#2f8a4d'};
const IMG={};let g;
const PPM={star:880,star_low:880,medium:1457,voguekb:1750,vogue:1800,stand:1257,robot:1163,side:1287,side_rim:1287,side_dark:1287,walkA:870,walkB:870,walkC:870,fullkb:880,glance:1443,beckon:1350,grab:930,push:1550,reach:1750};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lp=(a,b,k)=>a+(b-a)*k,sg=(t,a,b)=>cl((t-a)/(b-a));
const eo=k=>1-Math.pow(1-k,4),ei=k=>k*k*k,io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,back=k=>1+2.4*Math.pow(k-1,3)+1.4*Math.pow(k-1,2);
const E=(t,a,b,x,y,e=io)=>lp(x,y,e(sg(t,a,b)));
const spr=(u,a=9,w=24)=>u<0?0:Math.exp(-a*u)*Math.cos(w*u);
const rnd=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const inR=(t,a,b)=>t>=a&&t<b;
function fill(c){g.fillStyle=c;g.fillRect(-W,-H,3*W,3*H)}
function poly(p,f,lw=0,st=C.ink){g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();if(f){g.fillStyle=f;g.fill()}if(lw){g.lineWidth=lw;g.strokeStyle=st;g.lineJoin='round';g.stroke()}}
function line(a,b,lw=2.5){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=lw;g.strokeStyle=C.ink;g.stroke()}
function rr(x,y,w,h,r,f,lw=0,st=C.ink){g.beginPath();g.roundRect(x,y,w,h,Math.max(0,r));if(f){g.fillStyle=f;g.fill()}if(lw){g.lineWidth=lw;g.strokeStyle=st;g.stroke()}}
// sprite centred at cx,cy with height h; horizontal strips let the body bend and sway
function D(n,cx,cy,h,o={}){const im=IMG[n],w=h*im.width/im.height,{rot=0,bend=0,sq=0,sway=.004,flip=1,sx=1,T=0,ph=0,pin=1}=o;
 g.save();g.translate(cx,cy);g.rotate(rot);g.scale(flip*sx*(1-sq*.6),1);const N=44,sh=im.height/N,H2=h*(1+sq),top=h/2-H2;
 for(let i=0;i<N;i++){const v=(i+.5)/N,k=pin?1-v:1,dx=w*(bend*k*k+sway*k*Math.sin(T*5.2+ph+v*3.2));const y0=top+H2*i/N;
  g.drawImage(im,0,i*sh,im.width,Math.min(sh+1.5,im.height-i*sh),-w/2+dx,y0,w,H2/N+(i<N-1?1.5*H2/im.height:0))}
 g.restore()}
let cam={x:0,y:1.3,d:2.6,f:1600};
const P=(x,y,z)=>{const s=cam.f/Math.max(.05,z+cam.d);return[W/2+(x-cam.x)*s,H/2-(y-cam.y)*s]};
function WS(n,o={}){const{x=0,z=0,top=1.86,lift=0}=o,s=cam.f/(z+cam.d),h=IMG[n].height/PPM[n]*s,p=P(x,top+lift,z);D(n,p[0],p[1]+h/2,h,o)}
function shadow(x,z,r,c){const p=P(x,0.13,z),s=cam.f/(z+cam.d);g.fillStyle=c;g.beginPath();g.ellipse(p[0]+r*s*.18,p[1]+6,r*s,r*s*.2,0,0,7);g.fill()}
const R={w:1.25,h:3.15,z:3.6};
function room(c,o={}){fill(c);const{w,h,z}={...R,...o},n=-cam.d+.15;const b=[P(-w,0,z),P(w,0,z),P(w,h,z),P(-w,h,z)],f=[P(-w,0,n),P(w,0,n),P(w,h,n),P(-w,h,n)];
 poly([b[0],b[1],f[1],f[0]],'rgba(0,0,0,.045)');poly([b[2],b[3],f[3],f[2]],'rgba(255,255,255,.05)');for(let i=0;i<4;i++)line(b[i],f[i]);poly(b,null,2.5)}
function panelQuad(a,b,c,d,f,dark){poly([a,b,c,d],f,3);const q=(u,v)=>{const t=[lp(a[0],b[0],u),lp(a[1],b[1],u)],s=[lp(d[0],c[0],u),lp(d[1],c[1],u)];return[lp(t[0],s[0],v),lp(t[1],s[1],v)]};
 for(const[v0,v1]of[[.07,.5],[.57,.93]]){poly([q(.14,v0),q(.86,v0),q(.86,v1),q(.14,v1)],dark,2.5);poly([q(.22,v0+.035),q(.78,v0+.035),q(.78,v1-.035),q(.22,v1-.035)],f,2)}return q}
// hinged door: hx hinge, dir direction to free edge, a angle (0 closed), swings to viewer
function door(hx,z,w,h,a,dir,c,cd){const fx=hx+dir*w*Math.cos(a),fz=Math.max(z-w*Math.sin(a),-cam.d+.12);const q=panelQuad(P(hx,h,z),P(fx,h,fz),P(fx,0,fz),P(hx,0,z),c,cd);const k=q(.91,.53),s=cam.f/(fz+cam.d)*.035;g.fillStyle=cd;g.beginPath();g.arc(k[0],k[1],s,0,7);g.fill();g.lineWidth=2.5;g.strokeStyle=C.ink;g.stroke()}
function frame(x0,x1,h,z,t,c){const o=[P(x0-t,0,z),P(x0-t,h+t,z),P(x1+t,h+t,z),P(x1+t,0,z)],i=[P(x1,0,z),P(x1,h,z),P(x0,h,z),P(x0,0,z)];poly([...o,...i],c,3);const m=t*.5;poly([P(x0-m,0,z),P(x0-m,h+m,z),P(x1+m,h+m,z),P(x1+m,0,z)],null,2)}
function rect(x0,x1,y0,y1,z,c,lw=3){poly([P(x0,y0,z),P(x0,y1,z),P(x1,y1,z),P(x1,y0,z)],c,lw)}
// --- props
function keycap(cx,cy,s,o={}){const{top=C.cream,side='#d9c6a2',leg='',rot=0,press=0,ink='#2b2b2b'}=o;g.save();g.translate(cx,cy+press*s*.18);g.rotate(rot);const lw=Math.max(2,s*.022);rr(-s/2,-s/2,s,s,s*.13,side,lw);rr(-s*.37,-s*.44,s*.74,s*.72,s*.12,top,lw);for(const[x,y,X,Y]of[[-.5,-.5,-.37,-.44],[.5,-.5,.37,-.44],[-.5,.5,-.36,.27],[.5,.5,.36,.27]])line([x*s*.94,y*s*.94],[X*s*.96,Y*s*.96],lw*.7);if(leg){g.fillStyle=ink;g.font=`800 ${s*.34}px Inter`;g.textAlign='center';g.textBaseline='middle';g.fillText(leg,0,-s*.07)}g.restore()}
// fan of stripes built from giant keycaps running to a vanishing point
function keyfan(vx,vy,rot,scroll,n=22,alpha=1){g.save();g.globalAlpha=alpha;g.translate(vx,vy);g.rotate(rot);fill('#fff');
 for(let i=0;i<n;i++){const a0=i/n*6.2832,a1=(i+1)/n*6.2832;const dark=i%2;poly([[0,0],[Math.cos(a0)*4200,Math.sin(a0)*4200],[Math.cos(a1)*4200,Math.sin(a1)*4200]],dark?'#0b0a0c':'#fffdf8');
  for(let j=0;j<9;j++){const r0=70*Math.pow(1.62,j+scroll%1),r1=r0*1.54,m=(a1-a0)*.1,A0=a0+m,A1=a1-m;const q=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r];poly([q(r0,A0),q(r1,A0),q(r1,A1),q(r0,A1)],null,Math.min(5,r0*.012+.8),dark?'#3b383e':'#cfc7b8');const mm=(a1-a0)*.22,d=(r1-r0)*.13;poly([q(r0+d,a0+mm),q(r1-d*1.5,a0+mm),q(r1-d*1.5,a1-mm),q(r0+d,a1-mm)],dark?'#1a181c':'#fff',Math.min(4,r0*.01+.6),dark?'#4b474f':'#ddd4c2')}}
 g.restore()}
// --- torn paper hole
function hole(s,o,sd){const p=[],N=44;for(let i=0;i<N;i++){const a=i/N*6.2832-1.57,big=rnd(Math.floor(i/4)+sd*50),r=.84+.16*big+.085*rnd(i*3+sd);const yy=Math.sin(a),xx=Math.cos(a);p.push([W/2+xx*r*560*s*o+(rnd(i*3+sd)-.5)*24*s,H*.52+yy*r*930*s*(.5+.5*Math.min(1,o*1.6))])}return p}
// curled paper flaps peeled back from the edge, heavier toward the bottom
function flaps(p,s,c,cd,op){const cx=W/2,cy=H*.52,N=p.length;const G=[[1,6],[7,5],[12,6],[18,5],[23,5],[28,6],[34,5],[39,5]];G.forEach(([st,n],gi)=>{const a=p[st%N],b=p[(st+n)%N],m=p[(st+(n>>1))%N],low=cl((m[1]-cy)/(900*s)*.5+.5),L=(.16+.26*low+.10*rnd(gi+3))*Math.min(1,op*1.3);const dx=m[0]-cx,dy=m[1]-cy,tip=[m[0]+dx*L*1.25,m[1]+dy*L*.55+90*s*low],q=(u,v)=>[lp(u[0],v[0],.5)+(v[0]-cx)*.05,lp(u[1],v[1],.5)-34*s];
 const c1=q(a,tip),c2=q(b,tip);g.beginPath();g.moveTo(...a);g.quadraticCurveTo(c1[0],c1[1],tip[0],tip[1]);g.quadraticCurveTo(c2[0]+30*s,c2[1]+60*s,b[0],b[1]);for(let k=n-1;k>0;k--)g.lineTo(...p[(st+k)%N]);g.closePath();
 g.save();g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=26*s;g.shadowOffsetY=16*s;const gr=g.createLinearGradient(m[0],m[1],tip[0],tip[1]);gr.addColorStop(0,cd);gr.addColorStop(.45,c);gr.addColorStop(1,c);g.fillStyle=gr;g.fill();g.restore();g.lineWidth=3;g.strokeStyle=C.ink;g.lineJoin='round';g.stroke();
 for(const f of[.3,.62]){const e=p[(st+Math.round(n*f))%N];g.beginPath();g.moveTo(...e);g.quadraticCurveTo(lp(e[0],tip[0],.4),lp(e[1],tip[1],.4)-22*s,lp(e[0],tip[0],.78),lp(e[1],tip[1],.78));g.lineWidth=1.8;g.stroke()}})}
// --- text
const LN=['Madekey','×','Kiryong','×','Custom Keyboard'];
function credits(t,x=W/2,y=H*.447){let sp=0,sc=0;sp=Math.max(1-sg(t,.1,.7),sg(t,30.6,31.1))*9;if(inR(t,14.9,15.75))sp=9*Math.sin(Math.PI*sg(t,14.9,15.75));for(const[a,b]of[[7.05,7.5],[11,11.4],[19.7,20.1],[27.1,27.55]])if(inR(t,a,b))sc=Math.sin(Math.PI*sg(t,a,b));if(inR(t,20.15,22.95))return;if(inR(t,22.95,23.5))sc=1-sg(t,22.95,23.5);
 g.fillStyle='#fff';g.textBaseline='middle';g.textAlign='center';g.font='700 31px Inter';g.letterSpacing=(1+sp)+'px';g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=7;LN.forEach((l,i)=>{let s=l;if(sc>.05&&l.length>1)s=[...l].map((c,j)=>c!==' '&&rnd(j*13+i*7+Math.floor(t*24))<sc*.8?'ESCTABFN⌘⌥0179#'[Math.floor(rnd(j+Math.floor(t*24)*3+i)*15)]:c).join('');g.fillText(s,x,y+i*47)});g.shadowBlur=0;g.letterSpacing='0px'}
// ================= SHOTS
function shotRed(t,u){ // u in (-.25 .. 2.1), also the loop seam
 fill(C.red);
 if(u<.16){const k=sg(u,-.3,.16);const z=lp(1,2.5,ei(k));const h=1750*z;D('reach',W*.5+lp(-20,330,ei(k)),H*.56+h*.2*ei(k)+lp(140,0,eo(k)),h,{T:t,bend:-.05*(1-k),rot:-.12*ei(k)});return}
 const r=E(u,.3,.75,1.25,0,eo),sh=E(u,.3,.7,900,0,eo);if(u>.3){g.save();g.beginPath();const y=lp(H*1.1,H*.40,eo(sg(u,.3,.7)));const sl=lp(-.45,-.1,eo(sg(u,.3,.9)));poly([[-50,y-sl*W/2+120],[W+50,y+sl*W/2],[W+50,H+50],[-50,H+50]],null);g.clip();keyfan(W*.55,H*.36,-r,u*.9);g.restore()}
 const e=eo(sg(u,.16,.5)),w=sg(u,1.78,2.1);let rot=lp(.5,0,e)+.02*Math.sin(u*2.4)-ei(w)*2.4;const h=lp(2400,1740,e)+u*55;
 if(w>0){keyfan(W*.5,lp(H*.5,H*.35,w),ei(w)*-2,u*.9,22,cl(w*3))}
 D(u<1.08?'shoulder':'shoulder_smile',lp(-250,W*.45,e)+ei(w)*120,H*.585+lp(250,0,e)+ei(w)*200,h*(1+.6*ei(w)),{rot,T:t,bend:-.10*spr(u-.3,7,16)+.02*spr(u-1.08,10,26),sq:.05*spr(u-1.08,11,28),sway:.006})}
function shotLaugh(t,u){ // 2.05..4.35 upside down
 const o=sg(u,1.68,2.3),k=ei(o);fill(C.pink);const s=1-.0*k;
 if(u<2.02){g.save();const q=ei(sg(u,1.66,1.98));if(q>0){g.beginPath();g.ellipse(W/2,lp(H*.5,-300,q),lp(1700,80,q),lp(1900,60,q),0,0,7);g.clip()}keyfan(W*.5,lp(H*.4,-150,q),.1428,-u*.35);g.restore()}
 const en=eo(sg(u,0,.3)),h=lp(5200,3500,en)*lp(1,.43,eo(sg(u,1.68,2.05)))+u*40*(u<1.68);
 const bob=u<1.7?Math.abs(Math.sin(u*Math.PI/BEAT*2))*22*Math.exp(-u*.5):0;
 const fy=lp(.30,.24,en);const y=H*.70-bob-h*(.5-fy)-lp(0,H*1.35,ei(sg(u,1.85,2.26)));
 D('laughdown',W/2-16,y,h,{rot:Math.PI+lp(.8,0,en)+.02*Math.sin(u*7),T:t,sway:.005,sq:.04*spr(u-.25)})}
const WX=[0,1,2,3,4,5,6,7];
function shotWall(t,u){ // 4.3..7.55
 const zo=eo(sg(u,0,.5)),S=lp(3.4,1,zo);const pan=E(u,.3,2.9,0,1,k=>k)*3350;
 g.save();g.translate(W/2,H*.455);g.scale(S,S);g.translate(-W/2-40+(1-zo)*40,-H*.455);fill(C.mint);
 const sz=560,pi=690,y=H*.455-sz/2;const px=i=>W*.5-sz/2+i*pi-pan;
 // the wall is a giant mint keyboard
 for(const r of[-2,-1,1,2])for(let i=-2;i<9;i++){const x=px(i)+(r%2?190:-70)+Math.abs(r)*40,yy=y+r*pi;if(x>-700&&x<W+700){rr(x,yy,sz,sz,70,null,2.5,'rgba(18,60,40,.38)');rr(x+62,yy+36,sz-124,sz-136,60,'rgba(255,255,255,.10)',2.5,'rgba(18,60,40,.38)')}}
 const op=(x)=>[x+62,y+62,sz-124,sz-124,46];
 for(let i=-1;i<8;i++){const x=px(i);if(x<-700||x>W+700)continue;rr(x+14,y+26,sz,sz,70,'rgba(10,110,60,.45)');rr(x,y,sz,sz,70,C.mint,4);rr(x+62,y+62,sz-124,sz-124,46,C.mintD,4);
  const sh=cl((x+sz/2-W/2)/W,-1,1)*46;g.save();g.beginPath();g.roundRect(...op(x));g.clip();rr(x+62+Math.max(0,-sh)-Math.max(0,sh)*0+(sh<0?0:0),y+62+50,sz-124-Math.abs(sh),sz,24,C.pink,3);g.restore()}
 g.save();g.beginPath();for(let i=-1;i<8;i++){const x=px(i);g.roundRect(x+66,y+112,sz-132,sz-178,30)}g.clip();
 const base=y+sz-62;
 if(inR(u,.02,.42)){const k=sg(u,.02,.42);D('laughdown',px(0)+sz/2+30,lp(y-320,y+sz+420,k),620,{rot:Math.PI+k*1.3,T:t})}
 const pop=(a,b)=>back(sg(u,a,a+.16))*(1-ei(sg(u,b-.14,b)));
 if(inR(u,.72,1.42)){const k=pop(.72,1.42);D('profile',W*.42+E(u,.72,1.42,0,290,x=>x),base+230-k*395,500,{T:t*2,bend:.09*spr(u-.85,7,18),sq:.10*spr(u-.86,10,25)})}
 if(inR(u,1.72,2.5)){const k=pop(1.72,2.5);D('grin',W*.36+E(u,1.72,2.5,0,330,x=>x),base+230-k*395,500,{T:t*2,bend:-.05*spr(u-1.85,7,18),sq:.12*spr(u-1.86,10,25),rot:.05*Math.sin(u*13)})}
 g.restore();g.restore();
 if(u>2.72){const k=sg(u,2.72,3.02);D('popup',W/2,lp(H*1.55,H*.60,back(k))-E(u,3.0,3.3,0,50),lp(1960,2120,eo(sg(u,2.9,3.3))),{T:t*2,sq:.14*spr(u-2.9,8,20),sway:.008})}}
function shotDoors(t,u){ // 7.55..9.0 ; u=0 at 7.55
 if(u<.42){const k=eo(sg(u,0,.12));fill(C.or);cam={x:0,y:1.45,d:2.2,f:1600};room(C.or);const c2=ei(sg(u,.16,.40));
  D('popup_cool',W/2,lp(H*.60,H*.575,c2),lp(lp(2250,1980,k),1700,c2),{T:t,sq:-.06*spr(u,9,22)});
  const x=ei(sg(u,.2,.40));cam.d=1.9;const w=1.0;for(const s of[-1,1]){const off=s*lp(1.3,0,x);const a=P(s*w+off,3.1,-.4),b=P(off,3.1,-.4),c=P(off,-.25,-.4),d=P(s*w+off,-.25,-.4);panelQuad(a,b,c,d,C.or,C.orD)}return}
 cam={x:0,y:1.32,d:E(u,.42,.75,2.1,2.75,eo)-u*.03,f:1600};room(C.or);rect(-.34,.34,0,2.15,R.z,C.pu);frame(-.34,.34,2.15,R.z,.08,C.or);
 const a=lp(.12,1.64,back(sg(u,.42,.66)))+.03*Math.sin(u*6);const dr=()=>{for(const s of[-1,1])door(s*.85,.45,.92,2.7,a,-s,C.or,C.orD)};if(a>1)dr();shadow(0,0,.55,C.orD);WS(u<.58?'star_low':'star',{T:t,lift:.02*Math.sin(u*9)+.10*Math.max(0,Math.sin(sg(u,.42,.62)*Math.PI)),sq:.10*spr(u-.48,9,24)});if(a<=1)dr();
 }
function shotVogue(t,u){ // 9.0..10.55
 const z=E(u,0,.26,2.72,.98,eo);cam={x:0,y:lp(1.32,1.68,eo(sg(u,0,.26))),d:z-.03*u+.03*spr(u-.72,9,20),f:1600};room(C.or);rect(-.34,.34,0,2.15,R.z,C.pu);frame(-.34,.34,2.15,R.z,.08,C.or);
 const a=1.28+.5*sg(u,0,.2);if(u<.2)for(const s of[-1,1])door(s*.85,.45,.92,2.7,1.64,-s,C.or,C.orD);
 if(u<.10)WS('star',{T:t});else if(u<.72)WS('medium',{T:t,bend:.06*spr(u-.1,6,15),sq:.05*spr(u-.2)});
 else if(u<1.2){const q=u-.72;WS('voguekb',{T:t,bend:.12*spr(q,8,18),sq:.07*spr(q,9,22),rot:.03*Math.sin(q*6)})}
 else WS('vogue',{T:t,bend:-.10*spr(u-1.2,8,18),sq:-.08*spr(u-1.2,9,22)})
 if(inR(u,.66,1.15)){const k=sg(u,.66,1.15);'KIRYONG'.split('').forEach((l,i)=>{const an=i/7*6.28+.4,r=lp(260,1150,eo(k));keycap(W/2+Math.cos(an)*r,H*.52+Math.sin(an)*r*1.25+k*k*260,150,{leg:l,rot:an+k*4,top:i%2?'#3f9a5c':C.cream,side:i%2?'#23663a':'#d9c6a2',ink:i%2?'#fff':'#2b2b2b'})})}}
function shotPurple(t,u){ // 10.55..11.6 pull back through the door
 const k=io(sg(u,0,.5));cam={x:0,y:lp(1.68,1.58,k),d:lp(.94,1.25,k),f:1600};room(C.or);const c=ei(sg(u,.55,.8));const fz=lp(lp(3.2,.25,k),-.75,c);rect(-.42,.42,0,2.3,fz,C.pu);panelQuad(P(-.38,2.25,fz),P(.38,2.25,fz),P(.38,.02,fz),P(-.38,.02,fz),C.pu,C.puD);frame(-.42,.42,2.3,fz,.08,C.or);
 if(c>=1)fillClip(1);
 if(u<.1)WS('vogue',{T:t});else if(u<.78)WS('stand',{T:t,bend:.10*spr(u-.1,7,17),sq:.06*spr(u-.1,9,22)});else WS(u<.93?'glance':'side',{T:t,flip:u<.93?-1:1,sx:u<.93?lp(1,.55,sg(u,.78,.93)):lp(.5,1,eo(sg(u,.93,1.05)))})}
function fillClip(c){const w=W*1.4*c,x=W/2-w/2;g.save();g.beginPath();g.rect(x,0,w,H);g.clip();fill(C.pu);panelQuad([W*.28,lp(200,60,c)],[W*.98,lp(260,150,c)],[W*.98,H*1.02],[W*.28,H*1.1],C.pu,C.puD);g.restore()}
function shotDark(t,u){ // 11.6..12.6
 const z=E(u,.6,1.0,1,1.5,ei);g.save();g.translate(W*.5,H*.42);g.scale(z,z);g.translate(-W*.5,-H*.42);fill('#2a0560');cam={x:0,y:1.56,d:1.45,f:1600};
 poly([P(-1,0,1.5),P(1,0,1.5),P(1,2.9,1.5),P(-1,2.9,1.5)],'#300a6c',2.5);poly([P(-1,0,1.5),P(1,0,1.5),[W*1.4,H*1.3],[-W*.4,H*1.3]],'#21034f',2.5);
 const fl=u<.1?(Math.floor(u*40)%2?.35:1):1,lx=W*.735,ly=H*.385;const gr=g.createRadialGradient(lx,ly,30,lx,ly,760);gr.addColorStop(0,`rgba(255,190,70,${.75*fl})`);gr.addColorStop(.3,`rgba(190,80,160,${.35*fl})`);gr.addColorStop(1,'rgba(60,10,120,0)');g.fillStyle=gr;g.fillRect(-W,-H,3*W,3*H);
 g.strokeStyle='#4a2418';g.lineWidth=14;g.beginPath();g.moveTo(lx,ly);g.lineTo(lx,H*.86);g.stroke();g.fillStyle='#4a2418';g.beginPath();g.ellipse(lx,H*.86,92,22,0,0,7);g.fill();
 // rim light, then the figure
 g.save();g.globalAlpha=fl;const o={T:t,x:-.11,sway:.003,bend:.05*spr(u,5,11)};WS('side_rim',{...o,x:-.099});g.restore();g.save();WS('side_dark',o);g.restore();
 g.fillStyle='rgba(50,0,150,.16)';g.fillRect(-W,-H,3*W,3*H);
 const q=s=>s;poly([[lx-150,ly+115],[lx-98,ly-120],[lx+98,ly-120],[lx+150,ly+115]],fl>.5?'#ffdf63':'#a8822e',4);rr(lx-98,ly-150,196,60,26,fl>.5?'#fff0a0':'#b8963e',4);g.fillStyle='rgba(90,40,10,.75)';g.font='800 62px Inter';g.textAlign='center';g.textBaseline='middle';g.fillText('esc',lx,ly+10);
 g.restore()}
function macro(n,cx,cy,h,o,tint){D(n,cx,cy,h,{sway:0,...o});if(tint>0){g.save();g.globalCompositeOperation='multiply';g.globalAlpha=tint;fill('#7a35c8');g.restore()}}
function shotMacro(t,u){ // 12.6..14.95, ear and eye sit side by side so the whip pan never shows a gap
 const pn=io(sg(u,.45,.86)),DD=1560;fill('#4a1a78');const o=ei(sg(u,1.95,2.1)),li=sg(u,1.84,1.9),nm=inR(u,1.28,1.40)?'eye_closed':'eye';
 if(u>.45&&u<2.06)macro(nm,W*.44-DD*(1-pn)+lp(0,90,sg(u,1,1.9)),H*.56,(2900-u*120)*lp(1,.72,o),{},1-li);
 if(u<.9)macro('ear',W*.47+DD*pn,H*.44-60*u,2250+u*330,{rot:.05*Math.sin(u*9)*Math.exp(-u*2)*(1-pn)},0);
 if(u>=2.06){const k=eo(sg(u,2.06,2.35));cam={x:0,y:lp(1.6,1.15,k),d:lp(.95,2.72,k),f:1600};room(C.or);const fz=lp(.5,1.6,k);rect(-.55,.55,0,2.3,fz,C.pu);frame(-.55,.55,2.3,fz,.1,C.or);if(k<.25)D('shoulder_smile',W*.52,H*.56,lp(1900,1500,k*4),{T:t});else WS('walkA',{T:t})}}
const RIP=[[15.6,C.ye,'#f8ec4a','#d6c410'],[16.53,C.bl,'#5cc8ff','#1590d4'],[17.5,C.red,'#ff4a5c','#c20f26']];
function rooms(t,lv){if(lv<0){room(C.or);rect(-.42,.42,0,2.2,R.z,C.pu);frame(-.42,.42,2.2,R.z,.09,C.or);for(const s of[-1,1])door(s*1.2,.4,1.1,2.7,1.25,-s,C.or,C.orD);return}
 const[t0,c,cl1,cd]=RIP[lv],u=t-t0;if(u<0)return rooms(t,lv-1);
 const k=eo(sg(u,.1,.75)),s=lp(1.2,.50,k)*lp(1,.9,sg(u,.7,1.6)),o=lp(.03,1,back(sg(u,0,.24)));
 const rz=cam.f*.0+lp(-.9,R.z,k);room(c,{z:rz});
 const p=hole(s,o,lv+1);g.save();poly(p,null);g.clip();rooms(t,lv-1);g.restore();flaps(p,s,cl1,cd,o);poly(p,null,3.5)}
function walker(t,x){const st=(t-14.9)/(BEAT/1);const i=Math.floor(st),f=st-i;WS(i%2?'walkA':'walkC',{T:t,lift:.035*Math.sin(f*Math.PI),rot:(i%2?1:-1)*.018*Math.sin(f*Math.PI),x:(i%2?1:-1)*.02,sq:.035*spr(f*BEAT,10,26),sway:.006,...x})}
function shotWalk(t,u){ // 14.95..18.2
 cam={x:0,y:1.15,d:2.75-.10*Math.sin(u*1.4),f:1600};let lv=-1;RIP.forEach((r,i)=>{if(t>=r[0])lv=i});const v=lv<0?9:t-RIP[lv][0];rooms(t,lv);const q=()=>{shadow(0,0,.33,'rgba(0,0,0,.20)');walker(t)};
 if(v<.14){const p=hole(1.15,lp(.03,1,back(sg(v,0,.24))),lv+1);g.save();poly(p,null);g.clip();q();g.restore()}else q();
 if(v<.7)for(let i=0;i<11;i++){const a=rnd(i+lv*9)*6.28,r=lp(150,1300,eo(v/.7))*(.5+rnd(i*5)),kx=W/2+Math.cos(a)*r,ky=H*.5+Math.sin(a)*r+v*v*1500;keycap(kx,ky,70+70*rnd(i*3),{rot:a+v*9*(rnd(i)-.5),leg:'MADEKEYQWERTYFN'[i],top:i%3?C.cream:'#3f9a5c',side:i%3?'#d9c6a2':'#23663a',ink:i%3?'#2b2b2b':'#fff'})}}
function yroom(ins,fz=-.3){fill(C.ye);g.save();poly([P(-.68,0,fz),P(.68,0,fz),P(.68,2.35,fz),P(-.68,2.35,fz)],C.red);g.clip();ins();g.restore();frame(-.68,.68,2.35,fz,.13,C.ye)}
function shotYellow(t,u){ // 18.2..20.2
 const redin=()=>{const s={...cam};room(C.red,{w:1,h:2.8,z:2.6});const p=hole(.34*2.6/cam.d,1,3);poly(p,C.bl,3);flaps(p,.34,'#ff4a5c','#c20f26',1)};
 const fc=sg(u,.18,.42);let d=u<.42?lp(2.7,.72,ei(fc)):u<.9?.72:lp(1.0,2.9,eo(sg(u,.9,1.5)));cam={x:0,y:u<.42?lp(1.15,1.58,ei(fc)):u<.9?1.58:lp(1.5,1.2,eo(sg(u,.9,1.45))),d,f:1600};
 const fz=u<.42?lp(-2.2,-.25,eo(sg(u,0,.3))):-.25;yroom(redin,Math.max(fz,-cam.d+.3));
 if(u<.38)walker(t);
 else if(u<.88){const w=u>.72;D(w?'face_wink':'face',W/2,H*.60+10*Math.sin(u*9),2150+(u-.38)*140,{T:t,sq:w?.06*spr(u-.72,10,28):.08*spr(u-.38,9,24),sway:.004,rot:w?-.05*eo(sg(u,.72,.8)):0})}
 else if(u<1.28){const k=eo(sg(u,.88,1.2));const h=lp(3100,1750,k);D('push',W/2,lp(H*.42,H*.60,k),h,{T:t,rot:.05*spr(u-.9,6,16),sq:.05*spr(u-.9)})}
 else if(u<1.5)WS('fullkb',{T:t,bend:.08*spr(u-1.28,8,20),sq:.07*spr(u-1.28)});else WS('grab',{T:t,bend:-.07*spr(u-1.5,8,20),x:E(u,1.75,1.98,0,-.12,ei)});
 if(u>1.3){const a=lp(1.45,0,ei(sg(u,1.68,1.96)));cam.d=Math.max(cam.d,2);door(.68,-.26,1.36,2.35,a,-1,C.ye,C.yeD)}
 if(u>1.965)fill('#000')}
function shotLogo(t,u){ // 20.2..22.05
 fill('#000');const w='MADEKEY';g.textAlign='center';g.textBaseline='middle';
 if(u<.82){const st=Math.floor(u*16);g.save();g.translate(W*.5,H*.5);const gr=sg(u,0,.12);[['#ff2b4e',-6],['#21e0ff',6],['#fff',0]].forEach(([c,o],ci)=>{g.globalCompositeOperation='lighter';[...w].forEach((l,i)=>{const m=1-Math.abs(i-3)/4.2,sy=(1.2+m*3.4*(.55+.45*rnd(st+i*3)))*(u<.1?3.5*(i==3):1);g.save();g.translate((i-3)*lp(5,46,gr)+o*(1+rnd(st+ci)),0);g.scale(.62,sy);g.fillStyle=ci==2?'#fff':c;g.globalAlpha=ci==2?.96:.8;g.font='900 74px Inter';g.fillText(l,0,0);g.restore()})});g.restore();
  if(st%3<2){g.fillStyle='#fff';const h=520*(1-sg(u,0,.8));g.fillRect(W/2-2,H/2-h/2,4,h)}}
 else{const v=u-.82;[...w].forEach((l,i)=>{const a=i*.085,k=sg(v,a,a+.07),pr=Math.sin(Math.PI*sg(v,a,a+.13));if(v<a)return;keycap(W/2+(i-3)*112,H/2,104,{leg:l,press:pr,top:i==3||i==0?'#3f9a5c':C.cream,side:i==3||i==0?'#23663a':'#d9c6a2',ink:i==3||i==0?'#fff':'#2b2b2b'})})
  const o=sg(v,.72,.85);g.globalAlpha=o;g.fillStyle='#fff';g.font='600 27px Inter';g.letterSpacing='9px';g.fillText('CUSTOM KEYBOARD',W/2+4,H/2+118);g.letterSpacing='0px';g.globalAlpha=1}}
function shotNeck(t,u){ // 22.05..26
 if(u<3.05){const k=ei(sg(u,2.4,3.0));fill(C.ye);const n=inR(u,.42,.62)?'neck_blink':u<.62?'neck':inR(u,1.95,2.05)?'neck_blink':'neck_smirk';const h=lp(2080,4000,k)+u*22;D(n,W*.53+lp(0,520,k),H*.585+lp(0,1000,k),h,{T:t*.55,sway:.005,rot:-.02+.012*Math.sin(u*1.6)+k*.12,bend:.03*spr(u,4,9)});return}
 const v=u-3.05;const fly=ei(sg(v,.42,.82));cam={x:0,y:1.3,d:lp(2.3,.05,fly),f:1600};const op=lp(0,1.35,io(sg(v,.28,.62)));fill(C.ye);const z=0,w=.75;
 g.save();if(cam.d>.25){poly([P(-w,-.2,z),P(w,-.2,z),P(w,2.5,z),P(-w,2.5,z)],C.bl,3);frame(-w,w,2.5,z,.14,C.ye);if(op<1.3||v<.75){const fx=w-1.5*Math.cos(op),fz=1.3*Math.sin(op);panelQuad(P(w,2.5,z),P(fx,2.5,fz),P(fx,-.2,fz),P(w,-.2,z),C.ye,C.yeD)}}else fill(C.bl);g.restore();
 const e=eo(sg(v,0,.15)),f=ei(sg(v,.15,.72));D('tilt',W/2+f*160,H*.60+f*1900,lp(2900,1950,e)*(1-.1*f),{T:t*3,rot:f*.7,sq:.10*spr(v,8,20),sway:.012})}
function pillar(x,w){g.fillStyle=C.blD;g.fillRect(x,-50,w*.35,H+100);line([x,-50],[x,H+50],4);line([x+w*.35,-50],[x+w*.35,H+50],4);line([x+w,-50],[x+w,H+50],4)}
function shotBlue(t,u){ // 25.95..31
 fill(C.bl);const pan=E(u,2.3,3.15,0,1,io)*2600;
 if(u<2.95){const x=-pan;if(u<.42){const k=eo(sg(u,0,.28));D('whirl',lp(W*1.35,W*.52,k),lp(H*.95,H*.56,k),lp(2700,1950,k),{T:t*3,rot:lp(-1.5,0,k),sway:.012,sq:.06*spr(u-.2)})}
  else if(u<1.62){const q=u-.42;D('glance',W*lp(.56,.44,q/1.2)+x,H*.68,lp(1750,1440,eo(sg(q,0,.5))),{T:t,bend:.10*spr(q,6,14),sway:.006,sq:.05*spr(q)})}
  else{const q=u-1.62;D('beckon',W*.56+x,H*.68,1400,{T:t,bend:-.08*spr(q,7,16)+.018*Math.sin(q*13),sq:.05*spr(q),sway:.006})}}
 pillar(W*1.45-pan,110);
 const cx0=W*.5+2600-pan;const zo=ei(sg(u,4.72,5.05)),S=lp(1,3.1,zo),r=500*S,cx=cx0,cy=lp(H*.5,H*.50,zo);
 if(cx<W*2){g.fillStyle=C.blD;g.beginPath();g.arc(cx,cy,r+58*S,0,7);g.fill();g.lineWidth=5;g.strokeStyle=C.ink;g.stroke();g.save();g.beginPath();g.arc(cx,cy,r,0,7);g.fillStyle=C.red;g.fill();g.stroke();g.clip();
  const bt=((t%BEAT)/BEAT),pr=u>3.45&&u<4.75?Math.max(0,Math.sin(Math.min(1,bt*2.2)*Math.PI)):0,alt=Math.floor(t/BEAT)%2;
  const h=880*S,y0=cy+150*S;
  if(u<3.4)D('stand',cx,y0,h,{T:t,bend:-.10*spr(u-3.0,6,14)});
  else if(u<4.86){D('robot',cx+(alt?10:-10)*pr*S,y0+pr*16*S,h,{T:t,rot:(alt?1:-1)*.025*pr,sq:.07*spr(u-3.4,9,24)-.035*pr,sway:.004});
   const ks=160*S,up=lp(330,0,back(sg(u,3.45,3.65)))*S;for(const s of[-1,1]){const on=(s>0)==!!alt;keycap(cx+s*246*S,cy+175*S+up+ (on?pr*26*S:0),ks,{leg:s<0?'Z':'X',press:on?pr:0,top:s<0?C.cream:'#3f9a5c',side:s<0?'#d9c6a2':'#23663a',ink:s<0?'#2b2b2b':'#fff'})}}
  g.restore();
  if(u>=4.86){const k=sg(u,4.86,5.05);D('reach',W*.5-20,H*.56+lp(420,140,eo(k)),lp(1300,1750,eo(k)),{T:t,bend:.05*(1-k)})}}}
function scene(t){t=((t%LOOP)+LOOP)%LOOP;
 if(t>=31)shotRed(t,t-LOOP);else if(t<2.05)shotRed(t,t);else if(t<4.35)shotLaugh(t,t-2.05);else if(t<7.58)shotWall(t,t-4.35);else if(t<9)shotDoors(t,t-7.58);else if(t<10.55)shotVogue(t,t-9);else if(t<11.6)shotPurple(t,t-10.55);else if(t<12.6)shotDark(t,t-11.6);else if(t<14.95)shotMacro(t,t-12.6);else if(t<18.2)shotWalk(t,t-14.95);else if(t<20.2)shotYellow(t,t-18.2);else if(t<22.05)shotLogo(t,t-20.2);else if(t<25.95)shotNeck(t,t-22.05);else shotBlue(t,t-25.95)}
// motion blur: average sub-frames inside a 180-degree shutter, never across a hard cut
const CUTS=[.16,1.08,8,8.16,9.1,9.72,10.2,10.65,11.33,14.72,18.58,18.92,19.08,19.48,19.7,26.37,27.57,28.95,29.35,30.81,22.47,22.67,0,2.05,7.58,11.6,12.6,18.2,20.2,22.05,25.1,25.95];
async function init(names){await Promise.all(names.map(n=>new Promise((r,j)=>{const i=new Image;i.onload=()=>{IMG[n]=i;r()};i.onerror=j;i.src='/img/'+n+'.png'})));for(const[n,f]of[['side_rim','brightness(0) invert(78%) sepia(85%) saturate(900%) hue-rotate(345deg)'],['side_dark','brightness(.42) saturate(.9)']]){const c=document.createElement('canvas');c.width=IMG.side.width;c.height=IMG.side.height;const x=c.getContext('2d');x.filter=f;x.drawImage(IMG.side,0,0);IMG[n]=c}await document.fonts.load('700 30px Inter');for(const id of['a','b']){const c=document.createElement('canvas');c.width=W;c.height=H;window[id+'C']=c;window[id+'X']=c.getContext('2d')}document.body.append(bC)}
let sC,sX;function thumb(){if(!sC){sC=document.createElement('canvas');sC.width=54;sC.height=96;sX=sC.getContext('2d',{willReadFrequently:true})}sX.drawImage(aC,0,0,54,96);return sX.getImageData(0,0,54,96).data.slice()}
function renderFrame(i,fps,n){const t=i/fps,dt=.5/fps,at=tt=>{if(CUTS.some(c=>c>t&&c<=tt))tt=t;g=aX;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';scene(tt)};
 at(t+dt*.9);const A=n>1&&thumb();at(t);if(n>1){const B=thumb();let d=0;for(let k=0;k<A.length;k+=4)d+=Math.abs(A[k]-B[k])+Math.abs(A[k+1]-B[k+1]);d/=A.length/4;n=d<2?1:d<7?3:n}
 bX.globalAlpha=1;bX.drawImage(aC,0,0);for(let k=1;k<n;k++){at(t+dt*k/n);bX.globalAlpha=1/(k+1);bX.drawImage(aC,0,0)}bX.globalAlpha=1;g=bX;credits(t%LOOP);return bC.toDataURL('image/jpeg',.95)}
