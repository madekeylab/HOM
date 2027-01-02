import {THREE,W,H,LOOP,B,C,cl,lp,sg,eo,ei,io,back,spr,sps,rnd,V,toon,loft,box,capG,solid,insts,load,tex,canvasTex,flat,pic,Cast,disc,font,legend,KEYS,keyMesh,switchGeo,keyboard} from './core.js';
let R,ctx,out;const col=c=>new THREE.Color().setStyle(c,THREE.LinearSRGBColorSpace);
const mk=(bg,fov=42)=>{const s=new THREE.Scene;s.background=col(bg);const c=new THREE.PerspectiveCamera(fov,W/H,.1,400);return{s,c,cast:new Cast(s)}};
const look=(c,p,t,roll=0)=>{c.position.copy(p);c.up.set(0,1,0);c.lookAt(t);c.rotateZ(roll);c.updateMatrixWorld()};
const shake=(u,a)=>u<0?[0,0]:[a*Math.exp(-7*u)*Math.sin(u*71),a*Math.exp(-7*u)*Math.sin(u*93+1)];
function dots(x,cx,cy,r0,r1,c,st=22){x.fillStyle=c;for(let j=-60;j<60;j++)for(let i=-60;i<60;i++){const X=cx+(i+(j&1)/2)*st,Y=cy+j*st*.87,d=Math.hypot(X-cx,Y-cy);if(d<r0||d>r1)continue;const k=1-(d-r0)/(r1-r0);x.beginPath();x.arc(X,Y,k*st*.5,0,7);x.fill()}}
const sunTex=(c,d)=>canvasTex(1024,1024,x=>{dots(x,512,512,330,510,c);x.fillStyle=c;x.beginPath();x.arc(512,512,345,0,7);x.fill();x.save();x.clip();dots(x,700,760,10,420,d,20);x.restore()});
const ringTex=c=>canvasTex(512,512,x=>{x.strokeStyle=c;x.lineWidth=26;x.beginPath();x.arc(256,256,238,0,7);x.stroke()});
let shadowT;const blob=(s)=>{const m=pic(shadowT,1,1,{po:true,dw:false});m.rotation.x=-Math.PI/2;m.renderOrder=3;s.add(m);return m};
// ---------- key world: run, assembly and the dive back share one board
const K={};
function initK(){Object.assign(K,mk(C.sky));const kb=K.kb=keyboard();K.s.add(kb);K.sun=pic(sunTex(C.coral,C.coralD),60,60,{dw:false});K.s.add(K.sun);K.sh=blob(K.s);K.floor=blob(K.s);
 K.float=[];for(let i=0;i<14;i++){const m=keyMesh('QWERTYUIOPASDF'[i],1,i%4==1?'g':i%4==2?'r':'c');K.s.add(m);K.float.push(m)}
 K.title=canvasTex(1600,620,(x,w)=>{x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle=C.ink;x.font=font(92,800);x.letterSpacing='26px';x.fillText('CUSTOM KEYBOARD',w/2+13,540)});}
const RUN=[...KEYS.filter(k=>k.r==0&&k.x<7)].reverse();
const press=u=>u<0?0:u<.05?u/.05:Math.exp(-(u-.05)*9)*Math.cos((u-.05)*20);
function sK(t){const{c,kb,sun,sh}=K;K.cast.hide();const Q=[],cast={show:(...a)=>Q.push(a)};const s=B/2,inEnd=t>40*B;const v=t-46*B,tt=t>40*B?t-LOOP:t; // tt: run clock, negative before the seam
 kb.cs.position.y=-1.15;for(const l of[kb.pcb,kb.plate,kb.sw])l.visible=false;kb.rotation.set(0,0,0);kb.position.set(0,0,0);K.float.forEach(m=>m.visible=false);sh.visible=false;K.floor.visible=false;
 for(const m of kb.keys){m.position.set(m.k.x,0,m.k.z);m.rotation.set(0,0,0);m.visible=true;m.hit(0);m.scale.setScalar(1)}
 // --- running across the number row, one key per eighth note
 const pos=q=>{const i=Math.floor(q),f=q-i;if(q<=0)return RUN[0].x;if(i>=13)return RUN[13].x;return lp(RUN[i].x,RUN[i+1].x,f)};
 const st=tt/s,x=pos(st),esc=sg(tt,7*B-.03,7*B+.06),drop=ei(sg(tt,7*B+.08,8*B));
 if(!inEnd||tt>-2*B){RUN.forEach((k,i)=>{const m=kb.key(k.l)&&kb.keys.find(q=>q.k===k),u=tt-i*s,p=press(u);if(u>=0){m.position.y=-.34*p*(i<13?1:.6);m.hit(i<13?cl(1.25-u*.9):cl(Math.sin(u*26)*.5+.5))}if(i==13&&tt>7*B-.03){m.position.y=-.3*esc-16*drop;m.hit(0)}});
  // neighbours bounce with the footfalls
  for(const m of kb.keys)if(m.k.r>0){const d=Math.abs(m.k.x-x)+m.k.r*1.3;m.position.y-=.12*Math.max(0,1-d/4)*Math.abs(spr(((st%1)+1)%1*s,9,12))*(st>0&&st<13.5?1:0)}}
 const dive=io(sg(t,58.9*B,63.5*B));
 const runCam=(tt)=>{const a=io(sg(tt,0,1.5)),b=io(sg(tt,1.35,2.75)),e=eo(sg(tt,7*B,7*B+.34)),x=pos(tt/s);let p=V(x+3.6,3.9,7.2).lerp(V(x-.2,.95,4.6),a).lerp(V(x-4.3,1.5,2.6),b),l=V(x-.6,.9,-2).lerp(V(x-.3,1.35,-2),a).lerp(V(x-.1,1.2,-2),b);p.lerp(V(-7.5,7.5,-1.4),e);l.lerp(V(-7.5,0,-2.0),e);const d=ei(sg(tt,7*B+.1,8*B));p.y=lp(p.y,-.5,d);p.x=lp(p.x,-7.5,d);p.z=lp(p.z,-1.99,d);l.y=lp(l.y,-9,d);return[p,l,lp(.10,-.09,a)+.16*b-.07*e]};
 if(!inEnd||dive>0&&v<0){}
 const ty=V(0,0,0);let P,L,ro;
 if(!inEnd){[P,L,ro]=runCam(tt);const q=shake(tt-7*B,.12);P.x+=q[0];P.y+=q[1]}
 if(!inEnd||tt>-1.3){const f=((st%1)+1)%1;let y=.55-.3*Math.max(0,press(f*s))*(st<13?1:0)+.34*Math.sin(Math.PI*cl((f-.3)/.7))*(st>0&&st<13?1:0),pose=f<.42?'runB':'runA',px=x,pz=-2,o={flip:-1,h:2.75,bend:-.05,rot:.05};
  if(tt<0){const k=sg(tt,-1.3,0);px=lp(4.2,RUN[0].x,k);y=lp(-3.5,.55,k)+2.7*Math.sin(Math.PI*k);pz=lp(-7,-2,k);o.rot=lp(.5,.05,k);pose='runA'}
  if(st>=13){const u=tt-13*s;if(tt<7*B-.001){pose='star';o={flip:1,h:2.75,rot:.10*Math.sin(u*34)*cl(u*6),sq:.10*spr(u)};y=.55-.3*esc}else{pose='fall';o={flip:1,h:2.9,rot:drop*1.2,full:true,mid:true};y=1.5+.6*Math.sin(Math.PI*sg(tt,7*B+.05,7*B+.3))-12*drop}}
  cast.show(pose,c,{x:px,y,z:pz,T:t,sway:.012,...o});if(pose!='fall'&&tt>-.3){sh.visible=true;const g=cl(1-(y-.5)*.5,.2);sh.position.set(px,.57-.25*Math.max(0,press(f*s)),pz+.12);sh.scale.set(1.7*g,.7*g,1);sh.material.uniforms.op.value=.34*g}}
 K.title.vis=0;
 if(inEnd){ // --- exploded stack, then it is built on the beat
  const b=v/B,at=(n,d=.16)=>back(sg(b,n-d*2,n)),hit=[1,2,3,4,8].map(n=>v-n*B);
  const ly=(n,y0)=>lp(y0,0,ei(sg(b,n-.55,n)));
  kb.pcb.visible=kb.plate.visible=kb.sw.visible=b<11;
  kb.cs.position.y=-1.15-lp(5.4,0,ei(sg(b,.45,1)));kb.pcb.position.y=-.62+ly(1,-1.2)-lp(1.6,0,ei(sg(b,.45,1)));kb.plate.position.y=-.34+ly(2,1.6);kb.sw.position.y=-.36+ly(3,5.2);
  for(const m of kb.keys){const d=(m.k.x+8)/16,t0=4.0+d*2.6+m.k.r*.09+rnd(m.k.x*7+m.k.r)*.25,isE=m.k.l=='Enter';const k=sg(b,t0-.8,t0);if(isE){const q=ei(sg(b,7.45,8)),r=sg(b,5.6,6.6);m.visible=b>5.4;if(b<8){m.position.set(lp(5.4,m.k.x,q),lp(lp(16,6.2,eo(r)),0,q),lp(1.2,m.k.z,q));m.rotation.set(lp(.5,0,q),lp(b*1.5-9+0,0,q),lp(.15,0,q));m.scale.setScalar(lp(2.3,1,q))}}
   else{m.visible=true;if(k<1){const e=ei(k);m.position.y=lp(8.6+1.6*rnd(m.k.x*3+m.k.r*5)+.25*Math.sin(t*3+m.k.x),0,e);m.rotation.set((1-e)*(rnd(m.k.x+m.k.r)-.5)*.9,(1-e)*(rnd(m.k.x+9+m.k.r)-.5)*1.4,0)}else m.position.y-=.2*Math.max(0,press((b-t0)*B))}
   if(b>=8){const e=kb.key('Enter').k,dd=Math.hypot(m.k.x-e.x,(m.k.z-e.z)*1.3),u=(b-8)*B-dd*.045;if(u>0){const w=Math.max(0,press(u));m.position.y-=.34*w;m.hit(cl(Math.exp(-u*5)*1.3))}
    const S=[...'MADEKEY'],i=S.findIndex((l,i)=>{const z=b-10-i*.25;return l==m.k.l&&z>0&&z<1.6&&!(S.indexOf(l,i+1)>0&&b-10-S.indexOf(l,i+1)*.25>0)});if(i>=0){const z=(b-10-i*.25)*B;m.position.y-=.34*Math.max(0,press(z));m.hit(cl(1.2-z*1.6))}}}
  if(dive>0)for(const m of kb.keys){const q=sg(t,59*B,63.6*B)*26-9-m.k.x;m.position.y+=.55*Math.exp(-q*q*.35)}
  const a=io(sg(b,2.6,5)),h=io(sg(b,6.7,8)),fin=1-dive;let p=V(lp(24,30,sg(b,0,3)),17,34).lerp(V(-13,17,31),a).lerp(V(0,23,34.5),h),l=V(0,2.2,0).lerp(V(0,3.2,0),a).lerp(V(0,4.3,0),h);
  ro=lp(-.10,.05,a)*(1-h);kb.rotation.y=lp(-.15,0,h);kb.rotation.x=.16*h*(1-dive);p.multiplyScalar(1-.025*cl((b-8)/6));
  if(dive>0){const[p1,l1,r1]=runCam(0);const m=V(13,7,12);p=p.clone().multiplyScalar((1-dive)**2).add(m.multiplyScalar(2*dive*(1-dive))).add(p1.clone().multiplyScalar(dive*dive));l.lerp(l1,io(sg(dive,0,.9)));ro=r1*dive}
  for(const[i,q]of hit.entries()){const[sx,sy]=shake(q,i==4?.55:.28);p.x+=sx;p.y+=sy}
  P=p;L=l;
  const up=b<5?0:back(sg(b,4.9,5.35))*(1-ei(sg(t,59.3*B,60.3*B)));if(up>0.01){const won=b>=8;cast.show(won?'lean':'leanB',c,{x:0,y:lp(-13,-1.3,up)+(won?.12*Math.abs(Math.sin(v/B*Math.PI))*(b<13?1:0):0),clip:-3.5,z:-4.2,h:12.6,T:t*.6,sway:.005,rot:won?.02*Math.sin(t*2.2):.0,sq:.08*spr(v-5.3*B)+.07*spr(v-8*B)-(b>7.4&&b<8?.03*sg(b,7.4,8):0),tint:[0,0,0,0]})}
  if(b<8.6)for(let i=0;i<14;i++){const m=K.float[i];m.visible=dive==0;const an=i*.9+t*.25,r=11+5*rnd(i);m.position.set(Math.cos(an)*r,-4+20*rnd(i+4)+Math.sin(t+i)*.6,Math.sin(an)*r-10);m.rotation.set(t*.8+i,t*.6+i*2,0);m.scale.setScalar((1.5+rnd(i))*(1-ei(sg(b,7.9,8.5))))}
  K.floor.visible=true;K.floor.position.set(0,lp(-7.2,-1.9,ei(sg(b,.45,1))),1);K.floor.scale.set(24,10,1);K.floor.material.uniforms.op.value=.16}
 else{K.floor.visible=true;K.floor.position.set(0,-1.9,1);K.floor.scale.set(24,10,1);K.floor.material.uniforms.op.value=.16}
 look(c,P,L,ro);Q.forEach(a=>K.cast.show(...a));
 const sd=V(0,0,-1).applyQuaternion(c.quaternion);sd.y=0;sd.normalize();const sx=inEnd&&dive<.999?lp(0,2,dive):2;sun.quaternion.copy(c.quaternion);const sp=V(sx-5*sg(tt,0,3.2)*(inEnd?0:1),6,0).add(sd.multiplyScalar(85)).add(V(c.position.x,0,c.position.z));if(inEnd)sp.y=lp(9,6,dive);sun.position.copy(sp);sun.scale.setScalar(inEnd?lp(58,60,dive):60);
 return{...K,post:inEnd?x=>title(x,v/B,1-sg(t,58.7*B,59.5*B)):null}}
function title(x,b,a){if(b<8.9||a<=0)return;x.save();x.textAlign='center';x.textBaseline='middle';const n=7,y=H*.15;x.font=font(190);const cw=[...'MADEKEY'].map(l=>x.measureText(l).width+6),tw=cw.reduce((a,b)=>a+b),X=i=>W/2-tw/2+cw.slice(0,i).reduce((a,b)=>a+b,0);const on=i=>b-10-i*.25;
 for(const pass of[0,1])for(let i=0;i<n;i++){const u=on(i);if(u<0)continue;const k=back(sg(u,0,.3)),q=sg(1-a,i*.06,i*.06+.5);x.save();x.translate(X(i)+cw[i]/2,y-q*q*700);x.scale(k,k);x.font=font(190);x.lineJoin='round';x.lineWidth=26;x.strokeStyle=C.cream;if(!pass)x.strokeText('MADEKEY'[i],0,0);else{x.fillStyle=C.greenD;x.fillText('MADEKEY'[i],0,0)}x.restore()}
 const d=Math.min(n,Math.floor((b-10)/.25)+1);if(a==1&&b<12.4&&Math.floor(b*2)%2==0||b>9.9&&b<11.8){const i=Math.max(0,d);x.fillStyle=C.ink;x.fillRect(X(i)+4,y-82,14,164)}
 if(b>12){x.globalAlpha=sg(b,12,12.3)*a;x.fillStyle=C.ink;x.font=font(58,900);x.letterSpacing='16px';x.fillText('CUSTOM KEYBOARD',W/2+8,H*.865)}x.restore()}
// ---------- ESC: falling through the layers of a keyboard
const F={};const LAY=[['KEYCAP',C.cream,C.ink,'#d9c193'],['SWITCH',C.coral,C.cream,C.coralD],['PLATE',C.gold,C.ink,'#b98a25'],['FOAM','#f7a9b4',C.ink,'#d77f8d'],['PCB','#1f7a45','#bdf2c9','#124d2b'],['BATTERY','#2c2a31',C.yellow,'#17161b']];
function initF(){Object.assign(F,mk('#120e18',62));F.l=LAY.map(([n,c,i,sd],q)=>{const t=canvasTex(1400,1400,(x,w)=>{x.fillStyle=c;x.fillRect(0,0,w,w);x.save();x.globalAlpha=.9;
  if(q==0)for(let a=0;a<7;a++)for(let b=0;b<7;b++){x.lineWidth=7;x.strokeStyle=sd;x.beginPath();x.roundRect(a*200+12,b*200+12,176,176,30);x.stroke();x.beginPath();x.roundRect(a*200+42,b*200+30,116,120,24);x.stroke()}
  if(q==1)for(let a=0;a<7;a++)for(let b=0;b<7;b++){x.fillStyle=sd;x.beginPath();x.roundRect(a*200+24,b*200+24,152,152,18);x.fill();x.fillStyle=C.yellow;x.fillRect(a*200+88,b*200+52,24,96);x.fillRect(a*200+52,b*200+88,96,24)}
  if(q==2)for(let a=0;a<10;a++)for(let b=0;b<10;b++){x.fillStyle=sd;x.beginPath();x.roundRect(a*140+28,b*140+28,84,84,10);x.fill()}
  if(q==3)for(let a=0;a<1100;a++){x.fillStyle=sd;x.beginPath();x.arc(rnd(a)*w,rnd(a+5000)*w,4+rnd(a+9)*13,0,7);x.fill()}
  if(q==4){x.strokeStyle='#58c27e';x.lineWidth=9;for(let a=0;a<120;a++){let X=Math.floor(rnd(a)*35)*40,Y=Math.floor(rnd(a+300)*35)*40;x.beginPath();x.moveTo(X,Y);x.lineTo(X+120,Y);x.lineTo(X+180,Y+60);x.lineTo(X+180,Y+200);x.stroke();x.fillStyle=C.gold;x.beginPath();x.arc(X,Y,15,0,7);x.arc(X+180,Y+200,15,0,7);x.fill()}}
  if(q==5)for(let a=-14;a<14;a++){x.fillStyle=C.yellow;x.beginPath();x.moveTo(a*100,0);x.lineTo(a*100+50,0);x.lineTo(a*100+50+1400,1400);x.lineTo(a*100+1400,1400);x.fill()}
  x.restore();x.fillStyle=c;x.strokeStyle=C.ink;x.lineWidth=14;x.beginPath();x.roundRect(310,310,780,780,150);x.fill();x.stroke();
  x.fillStyle=i;x.font=font(104);x.textAlign='center';x.textBaseline='middle';for(let r=0;r<4;r++){x.save();x.translate(700,700);x.rotate(r*Math.PI/2);x.letterSpacing='16px';x.fillText(n,8,-322);x.restore()}
  x.globalCompositeOperation='destination-out';x.beginPath();x.roundRect(445,445,510,510,110);x.fill();x.globalCompositeOperation='source-over';x.lineWidth=16;x.beginPath();x.roundRect(445,445,510,510,110);x.stroke()});return{t,sd}});
 F.r=[];const tube=loft([[0,2.55,2.55,1.1],[1.6,2.55,2.55,1.1]],8);tube.setIndex([...tube.index.array].slice(0,tube.index.count-4*9*6));for(let i=0;i<15;i++){const d=F.l[i%6],g=new THREE.Group,p=pic(d.t,14,14,{});const w=new THREE.Mesh(tube,toon(d.sd,{side:2}));w.rotation.x=-Math.PI/2;w.position.z=-.02;g.add(p,w);F.s.add(g);F.r.push(g)}
 F.it=[];const S=switchGeo();for(let i=0;i<16;i++){let g;if(i%2){g=new THREE.Group;const a=solid(S.base,'#2c2a31'),b=solid(S.stem,C.coral);b.position.y=.42;g.add(a,b)}else g=keyMesh('FALLKEYS'[i/2],1,['c','g','r'][i/2%3]);F.s.add(g);F.it.push(g)}}
function sF(t){const u=t-8*B,{c,cast}=F;cast.hide();const sp=6/(B/2),tr=u*sp*(1+.0*u);
 F.r.forEach((g,i)=>{const z=-i*6+tr-5;g.position.z=z;g.visible=z<2&&z>-58;g.rotation.z=i*.21;g.position.x=Math.sin(i*1.3)*.25;g.position.y=Math.cos(i*1.7)*.25});
 F.it.forEach((g,i)=>{const z=-34+((rnd(i)*36+u*(9+5*rnd(i+3)))%36),a=i*2.4+u*.8,r=1.25+.55*rnd(i+8);g.position.set(Math.cos(a)*r,Math.sin(a)*r,z);g.rotation.set(u*4+i,u*3+i*2,u);g.scale.setScalar(.55)});
 const k=eo(sg(u,-.1,.45)),e=ei(sg(u,5*B,6*B));look(c,V(.25*Math.sin(u*3),.2*Math.cos(u*2.3),0),V(0,0,-10),.5*Math.sin(u*1.25)-e*.8);
 cast.show('fall',c,{x:.15*Math.sin(u*5),y:.2*Math.sin(u*3.7),z:lp(-1.6,-5.4,k)+e*1.6,h:3.9,full:true,mid:true,rot:lp(-1.4,0,k)+.28*Math.sin(u*3.1)-u*.12+e*1.5,sq:.05*Math.sin(u*13),bend:.03*Math.sin(u*8),sway:.02,T:t*2});
 return{...F,post:x=>{x.save();x.translate(W/2,H/2);x.strokeStyle='rgba(255,243,220,.75)';for(let i=0;i<34;i++){const a=rnd(i+Math.floor(t*20)*7)*6.28,r=720+420*rnd(i*3+Math.floor(t*20)),l=160+260*rnd(i);x.lineWidth=2+5*rnd(i+2);x.beginPath();x.moveTo(Math.cos(a)*r,Math.sin(a)*r);x.lineTo(Math.cos(a)*(r+l),Math.sin(a)*(r+l));x.stroke()}x.restore()}}}
// ---------- TAB: flipping through four jobs
const T={};const JOB=[['dj','DJ',C.coral,'#ffd9c9',C.cream],['builder','BUILDER','#bfe9c4','#2f8a4d',C.greenD],['gamer','GAMER','#1d1a26','#66f0a0','#66f0a0'],['painter','ARTIST',C.yellow,C.coral,C.coralD]];
function initT(){Object.assign(T,mk('#f3e3c0',40));T.cards=JOB.map(([p,n,bg,a,tc],q)=>{const t=canvasTex(1000,1560,(x,w,h)=>{x.beginPath();x.roundRect(10,10,w-20,h-20,90);x.fillStyle=bg;x.fill();x.save();x.clip();x.strokeStyle=x.fillStyle=a;
  if(q==0)for(let i=1;i<16;i++){x.lineWidth=i%3?8:34;x.beginPath();x.arc(500,760,i*72,0,7);x.stroke()}
  if(q==1){x.lineWidth=9;for(let i=0;i<46;i++){const X=Math.floor(rnd(i)*20)*50,Y=Math.floor(rnd(i+70)*31)*50;x.beginPath();x.moveTo(X,Y);x.lineTo(X+100,Y);x.lineTo(X+150,Y+50);x.lineTo(X+150,Y+200);x.stroke();x.beginPath();x.arc(X,Y,15,0,7);x.arc(X+150,Y+200,15,0,7);x.fill()}}
  if(q==2)for(let Y=0;Y<32;Y++)for(let X=0;X<20;X++){const r=rnd(X*31+Y*7);if(r>.55){x.globalAlpha=.10+.5*(r-.55);x.fillRect(X*50+4,Y*50+4,42,42)}}
  if(q==3)for(let i=0;i<15;i++){x.fillStyle=[C.coral,C.green,C.cream][i%3];const X=rnd(i*9)*1000,Y=rnd(i*5+2)*1500,r=40+90*rnd(i);x.beginPath();x.arc(X,Y,r,0,7);x.fill();for(let j=0;j<9;j++){const an=j*.7+i,R=r*(1.2+.7*rnd(i+j));x.beginPath();x.arc(X+Math.cos(an)*R,Y+Math.sin(an)*R,r*.16*(1+rnd(j)),0,7);x.fill()}x.fillRect(X-9,Y,18,r*2.6);x.beginPath();x.arc(X,Y+r*2.6,15,0,7);x.fill()}
  x.globalAlpha=1;x.fillStyle=tc;x.textAlign='center';x.textBaseline='middle';x.font=font(300);const m=x.measureText(n).width;x.save();x.translate(500,215);x.scale(880/m,1.12);x.lineWidth=40;x.lineJoin='round';x.strokeStyle=bg;x.strokeText(n,0,0);x.fillText(n,0,0);x.restore();x.restore();x.lineWidth=16;x.strokeStyle=C.ink;x.beginPath();x.roundRect(10,10,w-20,h-20,90);x.stroke()});const g=new THREE.Group,m=pic(t,4,6.24,{});const bk=solid(loft([[0,1.98,3.1,.36],[.16,1.98,3.1,.36]],8),C.cream);bk.rotation.x=Math.PI/2;bk.position.z=-.19;g.add(bk,m);T.s.add(g);return{g,p}});
 const wt=canvasTex(1200,2000,x=>{for(let j=0;j<14;j++)for(let i=-1;i<9;i++){x.lineWidth=6;x.strokeStyle='#dcc597';x.beginPath();x.roundRect(i*160+(j%3)*50,j*150,136,126,26);x.stroke();x.beginPath();x.roundRect(i*160+(j%3)*50+24,j*150+10,88,88,18);x.stroke()}});T.w=pic(wt,24,40,{dw:false});T.w.position.z=-14;T.s.add(T.w)}
function sT(t){const u=t-14*B,{c,cast}=T;cast.hide();let p=0;for(const n of[2,4,6])p+=back(sg(u,n*B-.05,n*B+.24));const near=Math.round(p),z=.5*Math.sin(Math.PI*(p-Math.floor(p)));
 look(c,V(.35*Math.sin(u*1.1),.15,11.2+3.2*Math.abs(Math.sin(Math.PI*p))-.10*((u/B)%2)),V(0,.1,0),.05*Math.sin(u*1.7)+.12*Math.sin(2*Math.PI*p)*.5);T.w.position.x=-p*2.2;
 T.cards.forEach((q,i)=>{const d=i-p,a=d*.95;q.g.visible=Math.abs(d)<2.2;q.g.position.set(Math.sin(a)*6.2,-Math.abs(d)*.25,Math.cos(a)*6.2-6.2);q.g.rotation.set(0,a*1.15,-d*.05);
  if(Math.abs(d)<1.3){const on=u-i*2*B,b=((u/B)%1)*B;const f=V(0,-3.05,.55).applyEuler(q.g.rotation).add(q.g.position);cast.show(q.p,c,{x:f.x,y:f.y,z:f.z,h:(i==0||i==2?5.35:5.6)*lp(.86,1,back(sg(on,0,.22))),rot:-d*.12+(i==0?.035*Math.sin(u*Math.PI/B):i==2?.012*Math.sin(u*60):.02*Math.sin(u*4)),bend:.06*spr(on-.1,7,16)+(i==0?.02*Math.sin(u*Math.PI/B):0),sq:.05*spr(on-.1)+.025*spr(b,10,20),T:t})}});return{...T}}
// ---------- CTRL C / V: an army of copies, then backspace
const A={};const GX=11,GZ=13;
function initA(){Object.assign(A,mk(C.coral,40));A.s.background=col(C.coral);const ft=canvasTex(2000,2000,x=>{for(let j=0;j<20;j++)for(let i=0;i<20;i++){x.strokeStyle='rgba(120,25,15,.30)';x.lineWidth=5;x.beginPath();x.roundRect(i*100+6,j*100+6,88,88,18);x.stroke()}});A.f=pic(ft,40,40,{dw:false});A.f.rotation.x=-Math.PI/2;A.s.add(A.f);A.g=[];for(let j=0;j<GZ;j++)for(let i=-(GX-1)/2;i<=(GX-1)/2;i++){const r=Math.max(Math.abs(i),j);A.g.push({i,j,r,s:blob(A.s)})}
 A.bar=solid(box(.35,9,.35,.08,.05),C.ink);A.s.add(A.bar)}
const PASTE=[2,3,3.5,4,4.25,4.5,4.75,5,5.1,5.2,5.3,5.4,5.5];
function sA(t){const u=t-22*B,b=u/B,{c,cast}=A;cast.hide();const n=PASTE.filter(x=>b>=x).length,lst=n?PASTE[n-1]:0;
 const z=io(sg(b,1.8,4.6)),e=eo(sg(b,7.15,7.7));look(c,V(lp(0,1.6,z)*(1-e),lp(lp(1.9,5.9,z),1.9,e),lp(lp(6.6,11.6,z),5.4,e)),V(0,lp(lp(1.45,1.3,z),1.55,e),lp(0,-4.5,z)*(1-e)),.05*Math.sin(b)*z*(1-e));
 const cut=lp(13,-13,sg(b,6,7.15));A.bar.visible=b>5.9&&b<7.2;A.bar.position.set(cut,0,-6);A.bar.scale.set(1,1,1);
 const beat=Math.floor(b*1);for(const q of A.g){const born=q.r==0?-9:PASTE[q.r-1]??99,a=b-born,x=q.i*1.75,zz=-q.j*1.75;let k=a<0?0:q.r?back(sg(a,0,.35)):1;if(q.r&&b>6){k*=1-ei(sg(cut,x+.1,x-1.2))}q.s.visible=k>.02;if(k<=.02)continue;
  const alt=b<2?0:(beat+q.i+q.j+40)%2,hop=b<2?0:Math.abs(Math.sin(Math.PI*(b%1)))*.34*(b<7.1?1:0),alone=b>=7.15;
  cast.show(alone?'star':alt?'star':'fullkb',c,{id:q.i+'_'+q.j,x,y:hop,z:zz,h:2.75*k,T:t+q.i,sq:.07*spr((b%1)*B,10,24)+(a<1?.12*spr(a*B):0),bend:.02*Math.sin(b*Math.PI+q.i)});q.s.position.set(x,.01,zz+.05);q.s.scale.set(1.5*k,.6*k,1);q.s.material.uniforms.op.value=.3*(1-hop)}
 return{...A,post:x=>{if(b<2.25){const k=eo(sg(b,.35,.9)),p0=V(-1.05,2.95,0).project(c),p1=V(1.05,-.1,0).project(c),X=p0.x*W/2+W/2,Y=H/2-p0.y*H/2,X1=p1.x*W/2+W/2,Y1=H/2-p1.y*H/2;if(k<=0)return;const w=(X1-X)*k,h=(Y1-Y)*k;x.save();x.globalAlpha=1-sg(b,2,2.25);x.strokeStyle=C.cream;x.lineWidth=8;x.setLineDash([34,20]);x.lineDashOffset=-u*160;x.strokeRect(X,Y,w,h);x.setLineDash([]);x.fillStyle=C.cream;x.strokeStyle=C.ink;x.lineWidth=5;for(const[a,d]of[[0,0],[1,0],[0,1],[1,1],[.5,0],[.5,1],[0,.5],[1,.5]]){x.beginPath();x.rect(X+w*a-15,Y+h*d-15,30,30);x.fill();x.stroke()}
   if(b>1){const f=1-sg(b,1,1.35);x.globalAlpha=f*.55;x.fillStyle=C.cream;x.fillRect(X,Y,w,h)}x.restore()}
  if(n&&b<6){const u=b-lst,k=back(sg(u,0,.14)),N=Math.min(143,[1,6,15,28,45,66,77,88,99,110,121,132,143][n]||143);x.save();x.translate(W/2,H*.115);x.scale(.75+.25*k,.75+.25*k);x.font=font(190);x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=30;x.strokeStyle=C.ink;x.strokeText('×'+N,0,0);x.fillStyle=C.cream;x.fillText('×'+N,0,0);x.restore()}}}}
// ---------- SHIFT: giant in a city of switches
const G={};
function initG(){Object.assign(G,mk(C.night,54));G.moon=pic(sunTex(C.yellow,'#e79a35'),46,46,{dw:false});G.s.add(G.moon);const gr=canvasTex(1000,1000,x=>{x.fillStyle='#143c2c';x.fillRect(0,0,1000,1000);x.strokeStyle='#2c6b4c';x.lineWidth=5;for(let i=0;i<=10;i++){x.strokeRect(i*100-50,-20,100,1040);x.strokeRect(-20,i*100-50,1040,100)}});const f=pic(gr,90,90,{});f.rotation.x=-Math.PI/2;f.position.z=-15;G.s.add(f);
 const wl=(n,h)=>canvasTex(160,160*h,(x)=>{for(let j=0;j<3*h;j++)for(let i=0;i<3;i++)if(rnd(n*9+j*3+i)>.3){x.fillStyle=rnd(n+j+i*4)>.25?C.yellow:'#fff3dc';x.fillRect(14+i*48,12+j*52,34,30)}});
 G.b=[];const S=switchGeo();let id=0;for(let i=-5;i<=5;i++)for(let j=-7;j<=1;j++){const d=Math.hypot(i*3,j*3);if(d<4.6||(Math.abs(i)<2&&j>0))continue;id++;const g=new THREE.Group,ty=id%3,s=1.9;if(ty==0){const h=1.6+rnd(id)*3.2,b=solid(box(.95*s,h,.95*s,.12,.06),'#2a5a78'),a=solid(S.base,'#3b3947'),m=solid(S.stem,C.coral);a.scale.setScalar(s*1.1);a.position.y=h;m.scale.setScalar(s*1.1);m.position.y=h+.42*s*1.1;const w=pic(wl(id,2),1.3,h*.8,{po:true});w.position.set(0,h*.48,.951*s/2+.02);g.add(b,a,m,w)}else{const n=2+Math.floor(rnd(id)*(j<-3?6:3));for(let q=0;q<n;q++){const m=solid(G.cap??=capG(1),[C.cream,C.green,C.coral,'#8fd3a5'][(id+q*(ty))%4]);m.scale.setScalar(s);m.position.y=q*.56*s;m.rotation.y=(rnd(id+q)-.5)*.35;g.add(m);if(q<n-1||1){const w=pic(wl(id+q,1),.85*s*.8,.5,{po:true});w.position.set(0,q*.56*s+.42,.455*s+.03);w.rotation.x=-.16;g.add(w)}}}
  g.position.set(i*3+(rnd(id)-.5)*.5,0,j*3);G.s.add(g);G.b.push(g)}
 G.ring=pic(ringTex(C.cream),1,1,{po:true,dw:false});G.ring.rotation.x=-Math.PI/2;G.ring.position.y=.04;G.s.add(G.ring);const bt=canvasTex(64,512,(x)=>{const g=x.createLinearGradient(0,512,0,0);g.addColorStop(0,'rgba(255,243,200,.55)');g.addColorStop(1,'rgba(255,243,200,0)');x.fillStyle=g;x.beginPath();x.moveTo(26,512);x.lineTo(38,512);x.lineTo(64,0);x.lineTo(0,0);x.fill()});G.beam=[0,1,2].map(i=>{const g=new THREE.Group,m=pic(bt,7,34,{dw:false});m.position.y=17;g.add(m);g.position.set([-9,8,1][i],0,-17);G.s.add(g);return g});
 G.deb=[];for(let i=0;i<22;i++){const m=keyMesh('MADEKEYKIRYONGESCTABZX'[i],1,['c','g','r'][i%3]);G.s.add(m);G.deb.push(m)}G.sh=blob(G.s)}
function sG(t){const u=t-30*B,b=u/B,{c,cast}=G;cast.hide();let h=1.5;for(const[n,a,d]of[[.5,1.5,2.4],[1,2.4,4.6],[1.5,4.6,11]])if(b>=n-.001)h=lp(a,d,back(sg(b,n,n+.35)));
 const st=b>=2?Math.floor(b):-9,su=(b-st)*B,up=ei(sg(b,7.05,8.05));const amp=b>=2&&b<7.3?1:0,[sx,sy]=b>=2?shake(su,.38):[0,0];
 const z=eo(sg(b,1.35,2)),or=lp(-.5,.5,sg(b,1.5,7.5));look(c,V(Math.sin(or)*lp(6.2,12.5,z)+sx,lp(1.0,.9,z)+sy,Math.cos(or)*lp(6.2,12.5,z)),V(0,lp(1.35,5.3,z)+up*15,0),.07*Math.sin(b*.8)*z);
 const low=V(0,0,-1).applyQuaternion(c.quaternion);G.moon.quaternion.copy(c.quaternion);G.moon.position.copy(c.position).add(V(low.x,0,low.z).normalize().multiplyScalar(90)).add(V(5,46,0));
 const k=Math.floor((b-2)/1),pose=b<2?'kaijuA':(k%4<2?'kaijuA':'kaijuB'),pre=b>=1.6&&b<7?Math.pow(Math.max(0,Math.sin(Math.PI*cl((b%1-.45)/.55))),1)*.9:0;
 cast.show(pose,c,{x:0,y:pre+up*26,z:0,h,T:t,flip:k%2&&b>=2?-1:1,sq:amp*.07*spr(su,9,22)+(b<2?.12*spr((b%.5)*B,9,24):0)-up*.15+(b>6.6&&b<7.05?-.1*sg(b,6.6,7.05)*1:0),bend:.015*Math.sin(b*Math.PI),rot:amp*.02*Math.sin(b*Math.PI),sway:.006});
 G.sh.position.set(0,.03,.3);G.sh.scale.set(h*.62*(1-up),h*.22*(1-up)+.01,1);G.sh.material.uniforms.op.value=.5;
 G.b.forEach((g,i)=>{const d=Math.hypot(g.position.x,g.position.z),q=su-d*.016;g.position.y=b>=2&&q>0&&b<8?Math.max(0,Math.sin(q*15))*Math.exp(-q*7)*1.5:0;g.rotation.z=b>=2&&q>0?.10*(rnd(i)-.5)*Math.exp(-q*5)*Math.sin(q*22):0});
 const rk=b>=2&&b<7.5?su/B:1;G.ring.visible=rk<1;G.ring.scale.setScalar(lp(3,34,eo(rk)));G.ring.material.uniforms.op.value=(1-rk)*.8;
 G.beam.forEach((g,i)=>{g.rotation.z=.45*Math.sin(t*1.5+i*2.1);g.visible=b>1.2;g.rotation.y=or});
 G.deb.forEach((m,i)=>{m.visible=b>=2&&b<7.6;const a=i*.61+st*1.7,v=3+5*rnd(i+st*3),q=su;m.position.set(Math.cos(a)*(2.2+v*q*1.6),.2+(7+6*rnd(i+st))*q-17*q*q*1.2,Math.sin(a)*(2.2+v*q*1.6));if(m.position.y<0)m.visible=false;m.rotation.set(q*9+i,q*7,i);m.scale.setScalar(.8)});return{...G}}
// ---------- SPACE
const S={};
function initS(){Object.assign(S,mk(C.space,46));const p=[];for(let i=0;i<900;i++){const a=rnd(i)*6.28,z=rnd(i+999)*2-1,r=Math.sqrt(1-z*z);p.push(150*r*Math.cos(a),150*z,150*r*Math.sin(a))}const st=canvasTex(64,64,x=>{x.fillStyle=C.cream;x.translate(32,32);x.beginPath();for(let i=0;i<8;i++){const r=i%2?7:30,a=i*Math.PI/4;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.fill()});S.stars=new THREE.Group;for(let i=0;i<260;i++){const m=pic(st,1,1,{dw:false});const s=(1+2.6*rnd(i)**3);m.scale.set(s,s,1);m.position.set(p[i*3],p[i*3+1],p[i*3+2]);S.stars.add(m)}S.s.add(S.stars);S.moon=pic(sunTex('#2f2a5c','#3d3775'),150,150,{dw:false});S.moon.position.set(-25,22,-120);S.moon.renderOrder=-1;S.s.add(S.moon);
 S.pl=[['M','c',9,-9,8,-30],['A','g',6,10,-9,-24],['D','r',13,15,15,-46],['E','c',5,-10,-12,-22],['K','g',16,-22,-4,-60],['Y','r',5,7,10,-20]].map(([l,k,s,x,y,z],i)=>{const g=new THREE.Group,m=keyMesh(l,1,k);m.position.y=-.27;const w=new THREE.Group;w.add(m);w.scale.setScalar(s*.62);g.add(w);if(i%2==0){const r=pic(ringTex([C.coral,C.yellow,C.mint][i/2]),s*1.5,s*1.5,{});r.rotation.x=-1.2;g.add(r)}g.position.set(x,y,z);g.w=w;g.b=[x,y,z];S.s.add(g);return g});
 S.bd=new THREE.Group;const m=solid(capG(6.25),C.cream);S.bd.add(m);S.s.add(S.bd);S.sh=blob(S.bd);S.sh.position.set(0,.57,-.03);S.sh.scale.set(3.4,.5,1);S.sh.material.uniforms.op.value=.35;
 S.rb=[C.coral,C.yellow,C.mint].map((c,q)=>{const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(61*6),3));const id=[];for(let i=0;i<60;i++){const a=i*2;id.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(id);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:2,color:col(c)}));m.material.toneMapped=false;m.frustumCulled=false;S.s.add(m);return m});
 S.it=[];for(let i=0;i<9;i++){const m=keyMesh('SPACEKEYS'[i],1,['c','g','r'][i%3]);S.s.add(m);S.it.push(m)}}
function sS(t){const u=t-38*B,b=u/B,{c,cast}=S;cast.hide();const ride=eo(sg(b,2.3,3.1)),warp=Math.max(0,b-3)*B,roll=io(sg(b,4.6,6.6))*Math.PI*2;
 look(c,V(lp(.5,-.6,sg(b,0,8)),lp(.6,-.3,ride),11.2+.6*ride+.25*Math.sin(u*2)),V(0,.2,0),lp(.25,-.12,ride)+.06*Math.sin(u*1.6)+roll);S.stars.rotation.y=-u*.05-warp*.22;S.stars.children.forEach(m=>m.quaternion.copy(S.stars.quaternion).invert().multiply(c.quaternion));
 S.pl.forEach((g,i)=>{const[x,y,z]=g.b,v=34/(-z)*6;g.position.set(x-u*.25-(warp*v*.9),y+.4*Math.sin(u+i),z);if(warp>0){const sp=Math.abs(z)*1.1;g.position.x=((g.position.x+sp/2)%sp+sp)%sp-sp/2}g.w.rotation.set(.9+u*.25+i,u*.4+i*2,.3)});
 const by=-1.55+.3*Math.sin(u*5)*ride,bx=lp(-13,0,ride),tl=.16+.10*Math.sin(u*4.2);S.bd.position.set(bx,by-.40,0);S.bd.rotation.set(.28,0,tl);S.bd.scale.setScalar(.72);S.bd.visible=b>2.2;
 if(b<2.75){const k=eo(sg(b,0,.8)),f=sg(b,2.3,2.75);cast.show('float',c,{x:lp(0,-.1,f),y:lp(lp(-7,.35,k)+.25*Math.sin(u*2.4),.9,f),z:0,h:3.7,full:true,mid:true,rot:lp(-1.5,.25,k)-u*.55,sway:.012,T:t*.5})}
 else{const a=b-2.75;cast.show('surf',c,{x:bx-.05,y:by+.02-.02,z:.02,h:3.75,full:false,rot:tl+roll*0,sq:.12*spr(a*B)+.02*Math.sin(u*9),bend:-.03-.02*Math.sin(u*5),T:t*2,sway:.016});}
 S.rb.forEach((m,q)=>{m.visible=b>2.35;const a=m.geometry.attributes.position;for(let i=0;i<61;i++){const k=i/60,x=bx-2.1*Math.cos(tl)-k*16,y=by-.2-2.1*Math.sin(tl)+(1-q)*.26*(1+k*1.6)+Math.sin(k*9-u*10)*.55*k-k*1.5,w=.13*(1+k*1.6);a.setXYZ(i*2,x,y+w,-.35);a.setXYZ(i*2+1,x,y-w,-.35)}a.needsUpdate=true});
 S.it.forEach((m,i)=>{const sp=18,x0=rnd(i)*sp-warp*(9+6*rnd(i+2))-u*.3;m.position.set(((x0%sp)+sp)%sp-sp/2,(rnd(i+5)-.5)*13,-3-3*rnd(i+1));m.rotation.set(u*1.2+i,u+i*2,i);m.scale.setScalar(.8)});
 return{...S,post:b>3?x=>{x.save();x.translate(W/2,H/2);x.rotate(-(lp(.25,-.12,ride)+roll)*-1);x.fillStyle='rgba(255,243,220,.55)';for(let i=0;i<16;i++){const k=((rnd(i)+u*(1.8+rnd(i+3)))%1),y=(rnd(i+7)-.5)*2300;x.fillRect(1500-k*3200,y,240+300*rnd(i),3+4*rnd(i+1))}x.restore()}:null}}
// ---------- edit: each chapter opens out of the key that was pressed
const SC=[[0,sK],[8,sF],[14,sT,'TAB',C.cream,'#d6bd8a',C.ink],[22,sA,'CTRL+V',C.green,C.greenD,'#fff'],[30,sG,'SHIFT',C.cream,'#d6bd8a',C.ink],[38,sS,'SPACE',C.coral,C.coralD,'#fff'],[46,sK,'HOME',C.green,C.greenD,'#fff']];
function draw(f,t){const r=f(t);R.render(r.s,r.c);ctx.drawImage(R.domElement,0,0);r.post&&r.post(ctx)}
function rr(x,y,w,h,r,f,lw){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(f){ctx.fillStyle=f;ctx.fill()}if(lw){ctx.lineWidth=lw;ctx.strokeStyle=C.ink;ctx.stroke()}}
function capStamp(l,top,side,tx,k,pr,rot,wide){const s=500*k,w=s*(wide?1.55:1);ctx.save();ctx.translate(W/2,H/2);ctx.rotate(rot);ctx.fillStyle='rgba(20,10,10,.30)';ctx.beginPath();ctx.roundRect(-w/2+14,-s/2+44*(1-pr)+18,w,s,s*.15);ctx.fill();ctx.translate(0,pr*34);rr(-w/2,-s/2,w,s,s*.15,side,11*k);const a=w/2-s*.13,y0=-s*.455,h=s*.74;for(const[x,y,X,Y]of[[-w/2,-s/2,-a,y0],[w/2,-s/2,a,y0],[-w/2,s/2,-a,y0+h],[w/2,s/2,a,y0+h]]){ctx.beginPath();ctx.moveTo(x*.96,y*.96);ctx.lineTo(X*.97,Y+(y>0?-10:10)*k);ctx.lineWidth=8*k;ctx.strokeStyle=C.ink;ctx.stroke()}rr(-a,y0,a*2,h,s*.13,top,9*k);ctx.fillStyle=tx;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=font(150*k);const m=ctx.measureText(l).width,q=Math.min(1,(a*2-s*.16)/m);ctx.scale(q,q);ctx.fillText(l,0,(y0+h/2)/q+4);ctx.restore();return{w:a*2,h,y:y0+pr*34}}
function scene(t){t=((t%LOOP)+LOOP)%LOOP;ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;let i=SC.length-1;while(SC[i][0]*B>t+1e-6)i--;const nx=SC[i+1],cur=SC[i],u=t-cur[0]*B;
 const open=.30;if(cur[2]&&u<open){const[,f,l,top,side,tx]=cur,pf=SC[i-1][1],w=l.length>4;draw(pf,cur[0]*B-.001);const k=ei(sg(u,-.02,open)),z=capStamp(l,top,side,tx,1+k*2.2,1,0,w);ctx.save();ctx.beginPath();const ww=lp(z.w*.9,W*1.5,k),hh=lp(z.h*.9,H*1.35,k),g=sg(u,0,.07);ctx.roundRect(W/2-ww/2*g,H/2+lp(z.y+z.h/2,0,k)-hh/2*g,ww*g,hh*g,lp(70,160,k)*g);ctx.clip();draw(f,t);ctx.restore();ctx.beginPath();ctx.roundRect(W/2-ww/2*g,H/2+lp(z.y+z.h/2,0,k)-hh/2*g,ww*g,hh*g,lp(70,160,k)*g);ctx.lineWidth=14;ctx.strokeStyle=C.ink;ctx.stroke();return}
 draw(cur[1],t);if(nx&&nx[2]){const v=t-nx[0]*B;if(v>-.44){const k=back(sg(v,-.44,-.2)),p=sg(v,-.075,-.005);capStamp(nx[2],nx[3],nx[4],nx[5],k*lp(1,.95,p),p,lp(-.5,0,eo(sg(v,-.44,-.18))),nx[2].length>4)}}
 if(i==0&&t>8*B-.1){ctx.fillStyle='rgba(18,14,24,'+sg(t,8*B-.1,8*B-.01)+')';ctx.fillRect(0,0,W,H)}}
const swaps=[13/2,7,7.1,8,14,16,18,20,22,24,29.15,30,32,33,34,35,36,37,38,40.75,46,54,63.99].map(x=>x*B);for(let i=0;i<14;i++)swaps.push(i*B/2,(i+.42)*B/2);for(let i=24;i<30;i++)swaps.push(i*B);
let acc,ax,th,tx2;
window.init=async names=>{await Promise.all(['900 30px Inter','800 30px Inter'].map(f=>document.fonts.load(f)));await load(names);R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});R.setPixelRatio(1);R.setSize(W,H);R.outputColorSpace=THREE.LinearSRGBColorSpace;out=document.createElement('canvas');out.width=W;out.height=H;ctx=out.getContext('2d');acc=document.createElement('canvas');acc.width=W;acc.height=H;ax=acc.getContext('2d');th=document.createElement('canvas');th.width=54;th.height=96;tx2=th.getContext('2d',{willReadFrequently:true});shadowT=disc('#1a0e14');initK();initF();initT();initA();initG();initS()};
const thumb=()=>{tx2.drawImage(out,0,0,54,96);return tx2.getImageData(0,0,54,96).data.slice()};
window.renderFrame=(i,fps,n)=>{const t=i/fps,dt=.5/fps,at=q=>{if(swaps.some(c=>c>t+1e-4&&c<=q))q=t+1e-5;scene(q)};let m=n,A;if(n>1){at(t+dt*.85);A=thumb()}at(t+1e-5);if(n>1){const D=thumb();let d=0;for(let k=0;k<A.length;k+=4)d+=Math.abs(A[k]-D[k])+Math.abs(A[k+1]-D[k+1]);d/=A.length/4;m=d<1.5?1:d<6?3:d<20?5:n}
 ax.globalAlpha=1;ax.drawImage(out,0,0);for(let k=1;k<m;k++){at(t+dt*k/m);ax.globalAlpha=1/(k+1);ax.drawImage(out,0,0)}return acc.toDataURL('image/jpeg',.95)};
