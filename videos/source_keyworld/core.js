import * as THREE from 'three';
export {THREE};
export const W=1080,H=1920,LOOP=31.25,B=LOOP/64;
export const C={ink:'#17130f',cream:'#fff3dc',creamD:'#e6d3ab',sky:'#fbe7bd',green:'#2f8a4d',greenD:'#1c5a33',mint:'#a9e8b8',coral:'#ff6a55',coralD:'#d94433',yellow:'#ffcf4a',night:'#0d2b20',space:'#141226',gold:'#e8b64c'};
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lp=(a,b,k)=>a+(b-a)*k,sg=(t,a,b)=>cl((t-a)/(b-a));
export const eo=k=>1-Math.pow(1-k,4),ei=k=>k*k*k,io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,back=k=>1+2.4*Math.pow(k-1,3)+1.4*Math.pow(k-1,2);
export const spr=(u,a=9,w=24)=>u<0?0:Math.exp(-a*u)*Math.cos(w*u),sps=(u,a=9,w=24)=>u<0?0:Math.exp(-a*u)*Math.sin(w*u);
export const rnd=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const hex=c=>{const n=parseInt(c.slice(1),16);return new THREE.Vector3((n>>16)/255,(n>>8&255)/255,(n&255)/255)};
// flat cel shading from face normals + constant-width ink hull
const inst='vec4 P=vec4(position,1.);\n#ifdef USE_INSTANCING\nP=instanceMatrix*P;\n#endif\n';
export function toon(c,o={}){return new THREE.ShaderMaterial({uniforms:{c:{value:hex(c)},mixc:{value:hex(o.to||C.coral)},k:{value:0},lo:{value:o.lo??.70},amb:{value:hex(o.sh||'#3a1f3f')}},side:o.side??0,vertexShader:`varying vec3 w;varying vec3 ic;void main(){ic=vec3(1.);
#ifdef USE_INSTANCING_COLOR
ic=instanceColor;
#endif
${inst}vec4 q=modelMatrix*P;w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,fragmentShader:`uniform vec3 c,mixc,amb;uniform float k,lo;varying vec3 w,ic;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float d=dot(n,normalize(vec3(.35,.9,.45)));float s=d>.72?0.:d>.3?.35:d>-.05?.7:1.;vec3 b=mix(c*ic,mixc,k);gl_FragColor=vec4(mix(b,mix(b,amb,.5)*lo*1.15,s),1.);}`})}
export function ink(px=3.2,c=C.ink){return new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{c:{value:hex(c)},px:{value:px}},vertexShader:`uniform float px;void main(){${inst}vec3 N=normal;
#ifdef USE_INSTANCING
N=mat3(instanceMatrix)*N;
#endif
vec4 q=projectionMatrix*modelViewMatrix*P;vec4 n=projectionMatrix*vec4(normalize(mat3(modelViewMatrix)*N),0.);q.xy+=normalize(n.xy+1e-5)*px*min(1.,26./q.w)*vec2(2./${W}.,2./${H}.)*q.w;gl_Position=q;}`,fragmentShader:`uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}`})}
const INK=ink();
// loft through rounded-rect sections [y, half width, half depth, radius, z offset]
export function loft(S,seg=5){const p=[],id=[],n=4*(seg+1);for(const[y,a,b,r,zo=0]of S)for(let q=0;q<4;q++)for(let i=0;i<=seg;i++){const an=(q+i/seg)*Math.PI/2,sx=[1,-1,-1,1][q],sz=[1,1,-1,-1][q];p.push(sx*(a-r)+Math.cos(an)*r,y,sz*(b-r)+Math.sin(an)*r+zo)}
 const m=S.length;for(let s=0;s<m-1;s++)for(let i=0;i<n;i++){const a=s*n+i,b=s*n+(i+1)%n,c=a+n,d=b+n;id.push(a,c,b,b,c,d)}
 const t=p.length/3;p.push(0,S[m-1][0],S[m-1][4]||0,0,S[0][0],S[0][4]||0);for(let i=0;i<n;i++){id.push((m-1)*n+i,t,(m-1)*n+(i+1)%n);id.push((i+1)%n,t+1,i)}
 const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(id);g.computeVertexNormals();return g}
export const box=(w,h,d,r=.1,e=.05)=>loft([[0,w/2-e,d/2-e,r],[e,w/2,d/2,r],[h-e,w/2,d/2,r],[h,w/2-e,d/2-e,r]]);
export const capG=(w=1)=>{const a=w/2-.03,b=.47,t=w/2-.155;return loft([[0,a,b,.09],[.05,a,b,.09],[.50,t+.02,.345,.10,-.03],[.55,t-.02,.305,.10,-.03]])};
export function solid(geo,c,o={}){const g=new THREE.Group,m=new THREE.Mesh(geo,toon(c,o));g.add(m,new THREE.Mesh(geo,o.ink?ink(o.ink):INK));g.m=m;return g}
export function insts(geo,c,n,cols){const g=new THREE.Group,a=new THREE.InstancedMesh(geo,toon(c),n),b=new THREE.InstancedMesh(geo,INK,n);a.frustumCulled=b.frustumCulled=false;b.instanceMatrix=a.instanceMatrix;if(cols){for(let i=0;i<n;i++)a.setColorAt(i,new THREE.Color().setRGB(...hex(cols(i)).toArray()))}g.add(a,b);g.set=(i,x,y,z,s=1,rx=0,ry=0,rz=0,sy=1)=>{a.setMatrixAt(i,new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(s,s*sy,s)));a.instanceMatrix.needsUpdate=true};return g}
// --- pictures
const TX={},BB={};
export function tex(src){const t=new THREE.Texture(src);t.premultiplyAlpha=true;t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t}
export function canvasTex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return tex(c)}
export async function load(names){await Promise.all(names.map(async n=>{const i=new Image;i.src='/img/'+n+'.png';await i.decode();TX[n]=tex(i);const c=document.createElement('canvas'),w=c.width=i.width/4,h=c.height=i.height/4,x=c.getContext('2d');x.drawImage(i,0,0,w,h);const d=x.getImageData(0,0,w,h).data;let a=w,b=0,p=h,q=0;for(let y=0;y<h;y++)for(let X=0;X<w;X++)if(d[(y*w+X)*4+3]>128){a=Math.min(a,X);b=Math.max(b,X);p=Math.min(p,y);q=Math.max(q,y)}BB[n]={w:i.width,h:i.height,top:p/h,bot:(q+1)/h,cx:(a+b)/2/w}}))}
const PG=new THREE.PlaneGeometry(1,1,1,28);
export function flat(t,o={}){return new THREE.ShaderMaterial({transparent:true,depthWrite:o.dw??true,depthTest:o.dt??true,side:2,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,polygonOffset:!!o.po,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{t:{value:t},bend:{value:0},T:{value:0},sway:{value:o.sway||0},op:{value:1},cy:{value:-1e4},tint:{value:new THREE.Vector4(0,0,0,0)}},vertexShader:`uniform float bend,T,sway;varying vec2 v;varying float wy;void main(){v=uv;vec3 p=position;float k=uv.y;p.x+=bend*k*k+sway*k*sin(T*6.-uv.y*3.2);wy=(modelMatrix*vec4(p,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`uniform sampler2D t;uniform float op,cy;varying float wy;uniform vec4 tint;varying vec2 v;void main(){if(wy<cy)discard;vec4 c=texture2D(t,v);if(c.a*op<.04)discard;c.rgb=mix(c.rgb,tint.rgb*c.a,tint.a);gl_FragColor=c*op;}`})}
export const pic=(t,w,h,o)=>{const m=new THREE.Mesh(PG,flat(t,o));m.scale.set(w,h,1);return m};
// a cast of pose cut-outs: only the pose asked for this frame is shown. y = lowest ink pixel (feet)
export class Cast{constructor(scene){this.s=scene;this.m={};this.g=new THREE.Group;scene.add(this.g)}
 hide(){for(const k in this.m)this.m[k].visible=false}
 show(n,cam,{x=0,y=0,z=0,h=1,flip=1,rot=0,bend=0,sq=0,sway=.008,T=0,full=false,mid=false,tint,op=1,clip=-1e4,id=''}){const key=n+id,b=BB[n];let m=this.m[key];if(!m){m=this.m[key]=pic(TX[n],1,1,{});m.matrixAutoUpdate=false;this.g.add(m)}m.visible=true;
  const fh=h/(b.bot-b.top),fw=fh*b.w/b.h,M=new THREE.Matrix4,q=new THREE.Quaternion;if(full)q.copy(cam.quaternion);else q.setFromEuler(new THREE.Euler(0,Math.atan2(cam.position.x-x,cam.position.z-z),0));
  M.compose(V(x,y,z),q,V(1,1,1)).multiply(new THREE.Matrix4().makeRotationZ(rot)).multiply(new THREE.Matrix4().makeScale(flip*(1-sq*.6),1+sq,1)).multiply(new THREE.Matrix4().makeTranslation((.5-b.cx)*fw,mid?0:-(.5-b.bot)*fh,0));if(mid)M.multiply(new THREE.Matrix4().makeTranslation(0,((b.bot+b.top)/2-.5)*fh,0));M.multiply(new THREE.Matrix4().makeScale(fw,fh,1));m.matrix.copy(M);
  const u=m.material.uniforms;u.bend.value=bend;u.T.value=T;u.sway.value=sway;u.op.value=op;u.cy.value=clip;u.tint.value.set(...(tint||[0,0,0,0]));return m}}
export const disc=(c,a=1,n=256)=>canvasTex(n,n,(x)=>{x.globalAlpha=a;x.fillStyle=c;x.beginPath();x.arc(n/2,n/2,n/2-2,0,7);x.fill()});
export const font=(s,w=900)=>`${w} ${s}px Inter`;
const LG={};
export function legend(s,col){const k=s+col;return LG[k]??=canvasTex(128,128,(x)=>{x.fillStyle=col;x.textAlign='center';x.textBaseline='middle';x.font=font(s.length>2?40:s.length>1?50:72,800);x.fillText(s,64,68)})}
// --- full 68-key board
const ROWS=[[['Esc',1],...'1234567890-='.split('').map(c=>[c,1]),['Back',2],['Home',1]],[['Tab',1.5],...'QWERTYUIOP[]'.split('').map(c=>[c,1]),['\\',1.5],['PgU',1]],[['Caps',1.75],...'ASDFGHJKL;\''.split('').map(c=>[c,1]),['Enter',2.25],['PgD',1]],[['Shift',2.25],...'ZXCVBNM,./'.split('').map(c=>[c,1]),['Shift',1.75],['↑',1],['End',1]],[['Ctrl',1.25],['Opt',1.25],['Cmd',1.25],['',6.25],['Cmd',1],['Fn',1],['Ctrl',1],['←',1],['↓',1],['→',1]]];
export const KEYS=ROWS.flatMap((r,ri)=>{let x=-8;return r.map(([l,w],ci)=>{const k={l,w,x:x+w/2,z:ri-2,r:ri};x+=w;return k})});
const GEO={};
export function keyMesh(l,w,kind){const c={c:C.cream,g:C.green,r:C.coral}[kind],g=solid(GEO[w]??=capG(w),c,{to:kind=='r'?C.yellow:C.coral});const L=pic(legend(l,kind=='c'?C.ink:'#ffffff'),.5,.5,{po:true,dw:false});L.rotation.x=-Math.PI/2;L.position.set(0,.556,-.03);L.renderOrder=2;if(l)g.add(L);g.hit=k=>g.m.material.uniforms.k.value=k;return g}
export function switchGeo(){return{base:box(.78,.42,.78,.08,.06),stem:box(.3,.2,.3,.05,.03)}}
export function keyboard(){const g=new THREE.Group,keys=KEYS.map(k=>{const kind=k.l=='Enter'||k.l=='Esc'?'r':(k.w>1&&k.l!=''||k.x>7||k.l.length>1||'←↓→↑'.includes(k.l)&&k.l)?'g':'c';const m=keyMesh(k.l,k.w,kind);m.position.set(k.x,0,k.z);g.add(m);return Object.assign(m,{k})});
 const cs=solid(box(17,1.0,6,.5,.12),C.greenD);cs.position.y=-1.15;const rim=solid(box(16.3,.12,5.3,.25,.03),'#123a22');rim.position.y=-.2;g.add(cs);cs.add(rim);rim.position.y=.95;
 const pcb=solid(box(16,.16,5,.2,.03),'#1f7a45');const pt=canvasTex(1600,500,(x)=>{x.strokeStyle='#58c27e';x.lineWidth=5;for(let i=0;i<70;i++){let X=rnd(i)*1600,Y=rnd(i+90)*500;x.beginPath();x.moveTo(X,Y);x.lineTo(X+=120*rnd(i+7),Y);x.lineTo(X+50,Y+(i%2?50:-50));x.lineTo(X+190,Y+(i%2?50:-50));x.stroke()}for(const k of KEYS){x.fillStyle=C.gold;for(const[a,b]of[[-18,-14],[16,-20],[0,16]]){x.beginPath();x.arc((k.x+8)*100+a,(k.z+2.5)*100+b,8,0,7);x.fill()}x.fillStyle=C.ink;x.beginPath();x.arc((k.x+8)*100,(k.z+2.5)*100,11,0,7);x.fill()}});const pp=pic(pt,16,5,{po:true});pp.rotation.x=-Math.PI/2;pp.position.y=.165;pcb.add(pp);g.add(pcb);
 const plate=solid(box(16.1,.12,5.1,.2,.03),C.gold);const qt=canvasTex(1600,500,x=>{x.fillStyle=C.ink;for(const k of KEYS){x.beginPath();x.roundRect((k.x+8)*100-36,(k.z+2.5)*100-36,72,72,6);x.fill()}});const qp=pic(qt,16,5,{po:true});qp.rotation.x=-Math.PI/2;qp.position.y=.125;plate.add(qp);g.add(plate);
 const sw=new THREE.Group,sgx=switchGeo(),a=insts(sgx.base,'#2c2a31',KEYS.length),b=insts(sgx.stem,C.coral,KEYS.length);KEYS.forEach((k,i)=>{a.set(i,k.x,0,k.z);b.set(i,k.x,.42,k.z)});sw.add(a,b);g.add(sw);
 Object.assign(g,{keys,cs,pcb,plate,sw,key:l=>keys.find(q=>q.k.l==l)});return g}
