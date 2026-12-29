/** 몸을 놓는 식. stage.ts의 `project`가 CPU에서 똑같이 계산한다. */
const POSE = `
uniform vec4 uView; /* yaw, pitch, 크기, 화면비 */ uniform vec2 uCam; uniform vec4 uHead; /* yaw, pitch, roll, 숨 */ uniform vec4 uPivot; /* 목 x, y, z, 몸 흔들림 */ uniform vec2 uShake;
const float DIST = 3.4;
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y + s * p.z, c * p.z - s * p.y); }
vec3 headTurn(vec3 p, float w) { p -= uPivot.xyz; float c = cos(uHead.z * w), s = sin(uHead.z * w); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); return rotX(rotY(p, uHead.x * w), uHead.y * w) + uPivot.xyz; }
vec3 place(vec2 uv, float z, vec2 d, float w) { vec3 p = vec3(uv.x - .5 + d.x, .75 - 1.5 * uv.y - d.y, z); p = headTurn(p, w); p.y += uHead.w * .004 * (.4 + .6 * w); p.xy += uShake; p.x += uPivot.w * (1.1 - uv.y); return rotX(rotY(p, uView.x), uView.y); }
vec4 project(vec3 p) { float w = (DIST - p.z) / DIST; return vec4((p.x - uCam.x) * uView.z / uView.w, (p.y - uCam.y) * uView.z, -p.z * .4 * w, w); }
`;
const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.03 + 7.1) * .25 + noise(p * 4.1 + 3.7) * .125; }
`;
export const BODY_VS = `
layout(location = 0) in vec2 aUv; uniform sampler2D uRelief, uAux, uMove; uniform float uGrid; out vec2 vUv; out vec2 vWind; ${POSE}
void main() { vec4 m = texture(uMove, (aUv * vec2(64., 96.) + .5) / vec2(65., 97.)); float z = texture(uRelief, aUv).b * .8 - .4; vUv = aUv; vWind = m.zw; gl_Position = project(place(aUv, z, m.xy, texture(uAux, aUv).g)); }`;
export const BODY_FS = `
in vec2 vUv; in vec2 vWind; out vec4 o; uniform sampler2D uColor, uRelief, uMask, uAux, uLids, uEyes, uDrops, uWet; uniform vec4 uEyeBox; uniform vec4 uPupils; uniform float uIris, uBlink, uPupil, uTime, uSnow, uCold, uHot, uTorch, uLight, uYaw, uWind; uniform vec2 uGaze; uniform vec3 uLamp; ${NOISE}
vec3 lin(vec3 c) { return pow(max(c, 0.), vec3(2.2)); }
float relief(vec2 u) { return texture(uRelief, u).b * .8 - .4; }
void main() {
  vec2 uv = vUv; vec4 mask = texture(uMask, uv); float hair = mask.r, wind = vWind.x;
  /* 바람에 가닥가닥 갈라지는 머리 */ if (hair * wind > .01) { float n = noise(vec2(uv.x * 150., uv.y * 22. - uTime * 7.)) - .5, n2 = noise(vec2(uv.x * 420., uv.y * 30. - uTime * 11.)) - .5; uv += hair * wind * vec2(.0075 * n + .003 * n2, .003 * n2); }
  /* 물방울의 높이 → 기울기 */ vec2 px = vec2(1. / 1024., 1. / 1536.); float h = texture(uDrops, uv).r; vec2 dg = vec2(texture(uDrops, uv + vec2(px.x, 0)).r - texture(uDrops, uv - vec2(px.x, 0)).r, texture(uDrops, uv + vec2(0, px.y)).r - texture(uDrops, uv - vec2(0, px.y)).r); float drop = smoothstep(.02, .1, h); vec2 src = uv - dg * vec2(.012, .008) * drop;
  /* 눈: 시선과 동공 */ vec2 q = (src - uEyeBox.xy) / uEyeBox.zw; vec4 eye = vec4(0); if (all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)))) {
    eye = texture(uEyes, q); vec2 c = q.x < .5 ? uPupils.xy : uPupils.zw, g = uGaze * uIris * vec2(1., .5), r = (src - g - c) * vec2(1., 1.5); float l = length(r) / uIris; vec2 s = src - g; if (l < 1. && l > .001) s = c + r * pow(l, uPupil - 1.) / vec2(1., 1.5); src = mix(src, s, eye.b); }
  vec4 t = texture(uColor, src); float a = t.a; if (a < .015) discard; vec3 c = t.rgb / a;
  /* 눈꺼풀이 위에서 내려온다 */ if (eye.g > .001 && uBlink > .001) { float s = (eye.r - .25) * 2., front = mix(-.45, 1.75, uBlink), k = smoothstep(front + .14, front - .14, s) * eye.g; vec3 lid = texture(uLids, q).rgb; c = mix(c, lid, k); c *= 1. - .35 * eye.g * (1. - abs(uBlink * 2. - 1.)) * exp(-pow((s - front) / .16, 2.)); }
  float skin = mask.g, wet = texture(uWet, uv).r, cloth = clamp(1. - skin - hair, 0., 1.), flush = mask.b; c = lin(c); float lum = dot(c, vec3(.3, .59, .11));
  /* 핏기: 당긴 살은 창백했다가 붉어진다. 추우면 코와 볼, 더우면 얼굴 전체 */ float blood = clamp(vWind.y, -1., 1.) * skin + flush * (uCold * .75 + uHot * .5) - (skin * uCold * .18) + skin * uHot * .1; vec3 rosy = vec3(1.12, .74, .76), pale = vec3(1.02, 1.1, 1.1); c *= blood > 0. ? mix(vec3(1), rosy, min(blood, 1.)) : mix(vec3(1), pale, min(-blood, 1.));
  /* 젖으면: 옷과 머리는 어두워지고 살은 번들거린다 */ float w = smoothstep(.05, .7, wet); c *= 1. - w * (cloth * .42 + hair * .38 + skin * .05); 
  vec3 N = normalize(vec3(texture(uRelief, uv).rg * 2. - 1., .35) ); N = normalize(vec3((texture(uRelief, uv).rg * 2. - 1.), sqrt(max(.05, 1. - dot(texture(uRelief, uv).rg * 2. - 1., texture(uRelief, uv).rg * 2. - 1.)))));
  float e = .0011; vec2 det = vec2(dot(texture(uColor, uv + vec2(e, 0)).rgb - texture(uColor, uv - vec2(e, 0)).rgb, vec3(.33)), dot(texture(uColor, uv + vec2(0, e)).rgb - texture(uColor, uv - vec2(0, e)).rgb, vec3(.33))); vec3 Nd = normalize(N + vec3(-det.x, det.y, 0.) * 1.1);
  float cy = cos(uYaw), sy = sin(uYaw); vec3 Nr = vec3(cy * N.x + sy * N.z, N.y, cy * N.z - sy * N.x), K = normalize(vec3(-.55, .6, .62)); /* 몸을 돌리면 조명은 제자리에 있다 */ vec3 studio = c * clamp(1. + 1.1 * (max(dot(Nr, K), 0.) - max(dot(N, K), 0.)), .35, 1.8);
  vec3 Nw = normalize(mix(Nd, N, w * .7) + vec3(-dg.x, dg.y, 0.) * 5. * drop); vec3 H = normalize(K + vec3(0, 0, 1)), H2 = normalize(vec3(.75, .25, .6) + vec3(0, 0, 1)); float shine = w * (skin * .8 + hair * .5 + cloth * .12) + drop + uHot * skin * .4; float gloss = mix(38., 260., drop);
  float sp = pow(max(dot(Nw, H), 0.), gloss) + .45 * pow(max(dot(Nw, H2), 0.), gloss); studio += vec3(1., .97, .92) * sp * shine * mix(.22, 1.5, drop);
  /* 방울: 아래쪽은 빛이 모이고 위쪽은 어둡다 */ if (drop > 0.) studio *= 1. + drop * clamp(dg.y * -1.6 + dg.x * -.5, -.45, .7);
  /* 손전등: 방을 어둡게 하고, 깊이맵 위에서 빛과 그림자를 다시 계산한다 */ vec3 lit = studio * uLight;
  if (uTorch > .001) { vec3 P = vec3(uv.x, 1.5 * uv.y, relief(uv)), L = uLamp - P; float d = length(L); vec3 l = L / d; l.y = -l.y; float sh = 1.; vec3 st = (uLamp - P) * .32 / 14.; float jit = hash(gl_FragCoord.xy); for (int i = 1; i <= 14; i++) { vec3 s = P + st * (float(i) - jit * .7); float over = relief(vec2(s.x, s.y / 1.5)) - s.z; if (texture(uColor, vec2(s.x, s.y / 1.5)).a > .5) sh = min(sh, 1. - smoothstep(.004, .03, over)); }
    vec2 off = P.xy - uLamp.xy; float cone = exp(-dot(off, off) / .075) + .1 * exp(-dot(off, off) / .5); float ndl = max(dot(Nd, l), 0.), wrap = max((dot(N, l) + .35) / 1.35, 0.); vec3 alb = c / (.42 + .9 * max(dot(N, K), 0.)); vec3 diff = alb * mix(vec3(ndl), vec3(mix(wrap, ndl, .55), ndl, ndl * .97), skin); vec3 Ht = normalize(l + vec3(0, 0, 1)); float gl = pow(max(dot(Nw, Ht), 0.), mix(28., 240., drop)) * (.1 + shine * .5);
    lit = mix(lit, studio * .035 * vec3(.75, .85, 1.1) + (diff * 1.5 + gl) * cone * mix(.12, 1., sh) * vec3(1., .95, .86), uTorch); }
  /* 쌓인 눈 */ if (uSnow > .002) { float sn = texture(uAux, uv).r, n = fbm(uv * vec2(90., 135.)) * 1.1 + noise(uv * vec2(260., 390.)) * .16; float k = smoothstep(-.04, .34, sn * (1. - .8 * skin) * (1. - .45 * hair) * (.3 + uSnow * .85) - (1. - uSnow * .6) * .6 - (n - .45) * .5); vec3 flake = vec3(.8, .86, .95) * (.74 + .22 * noise(uv * vec2(380., 570.))) * (.55 + .55 * max(dot(Nr, K), 0.)); lit = mix(lit, flake * mix(uLight, .3, uTorch), k * .9); }
  /* 아래는 어둠 속으로 */ a *= 1. - smoothstep(.86, .995, vUv.y); o = vec4(pow(max(lit, 0.), vec3(1. / 2.2)) * a, a);
}`;
export const QUAD_VS = `out vec2 vP; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; vP = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
export const BACK_FS = `
in vec2 vP; out vec4 o; uniform float uLight, uTorch, uAspect, uTime, uFlakes; uniform vec2 uShift; ${NOISE}
float layer(vec2 p, float s, float v) { p = p * s + vec2(sin(uTime * .4 + s) * .4, uTime * v); vec2 i = floor(p), f = fract(p) - .5; float r = hash(i); if (r > .55) return 0.; vec2 c = (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .6; c.x += sin(uTime * 1.3 + r * 40.) * .12; return smoothstep(.09 + r * .08, .0, length(f - c)); }
void main() { vec2 p = (vP - vec2(.5, .52)) * vec2(uAspect, 1.); float g = exp(-dot(p, p) * 2.4); vec3 c = mix(vec3(.018, .018, .021), vec3(.115, .115, .128), g) * mix(uLight, .22, uTorch); if (uFlakes > .01) { vec2 q = p + uShift; c += uFlakes * vec3(.6, .66, .74) * mix(uLight, .25, uTorch) * (layer(q, 13., 1.6) * .3 + layer(q + 5.3, 19., 1.9) * .2 + layer(q + 9.1, 27., 2.2) * .13); } o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1); }`;
export const DROP_VS = `
layout(location = 0) in vec4 aDrop; /* x, y, r, 속도 */ out vec2 vQ; out float vR; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = q; vR = aDrop.z; float st = 1. + min(aDrop.w * 3., .8); vec2 p = aDrop.xy + q * aDrop.z * 1.25 * vec2(1., st); gl_Position = vec4(p.x * 2. - 1., p.y / .75 - 1., 0, 1); }`;
export const DROP_FS = `in vec2 vQ; in float vR; out vec4 o; void main() { vec2 q = vQ * 1.25; q.x *= 1. + .28 * -q.y; float d = 1. - dot(q, q); if (d <= 0.) discard; o = vec4(min(1., sqrt(d) * vR / .0095), 0, 0, 1); }`;
export const FLY_VS = `
layout(location = 0) in vec4 aA; /* x, y, z, r */ layout(location = 1) in vec2 aV; out vec2 vQ; out float vS; ${POSE}
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = q; vec4 c = project(rotX(rotY(vec3(aA.x - .5, .75 - aA.y, aA.z + .12), uView.x), uView.y)); vec2 v = vec2(aV.x, -aV.y); float s = length(v); v = s > .01 ? v / s : vec2(0, 1); float st = 1. + min(s * .55, 2.2); vec2 e = q.x * vec2(v.y, -v.x) + q.y * v * st; vS = 1.; gl_Position = vec4(c.xy + e * aA.w * 1.75 * uView.z / vec2(uView.w, 1.), 0, c.w); }`;
export const FLY_FS = `in vec2 vQ; out vec4 o; void main() { float d = 1. - dot(vQ, vQ); if (d <= 0.) discard; o = vec4(d * d * .8); }`;
export const PUFF_VS = `
layout(location = 0) in vec4 aA; /* x, y, 크기, 나이 0–1 */ out vec2 vQ; out float vAge; out float vId; ${POSE}
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = q; vAge = aA.w; vId = float(gl_InstanceID); vec4 c = project(rotX(rotY(vec3(aA.x - .5, .75 - aA.y, .25), uView.x), uView.y)); gl_Position = vec4(c.xy + q * aA.z * uView.z / vec2(uView.w, 1.), 0, c.w); }`;
export const PUFF_FS = `in vec2 vQ; in float vAge, vId; out vec4 o; uniform float uAmount; ${NOISE} void main() { float d = length(vQ); float a = smoothstep(1., .1, d) * (.35 + fbm(vQ * 1.7 + vId * 3.1 + vAge * 1.2)) * sin(3.1416 * pow(vAge, .55)) * uAmount; o = vec4(vec3(.8, .86, .92) * a, a); }`;
export const FINAL_FS = `
in vec2 vP; out vec4 o; uniform sampler2D uScene, uFluid; uniform vec2 uPx; uniform float uAspect, uTime, uFlakes, uLight, uTorch, uHeat, uGrain; uniform vec2 uShift; ${NOISE}
float flake(vec2 p, float s, float v) { p = p * s + vec2(sin(uTime * .5 + s) * .5, uTime * v); vec2 i = floor(p), f = fract(p) - .5; float r = hash(i + 11.); if (r > .3) return 0.; vec2 c = (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .5; return smoothstep(.1 + r * .2, .0, length(f - c)); }
void main() {
  vec2 uv = vP; if (uHeat > .01) uv += uHeat * .0011 * vec2(noise(vec2(vP.x * 9., vP.y * 14. - uTime * 1.6)) - .5, noise(vec2(vP.x * 11. + 5., vP.y * 12. - uTime * 1.9)) - .5) * 2.;
  float h = texture(uFluid, uv).r; vec3 c; if (h > .12) { vec2 g = vec2(texture(uFluid, uv + vec2(uPx.x, 0)).r - texture(uFluid, uv - vec2(uPx.x, 0)).r, texture(uFluid, uv + vec2(0, uPx.y)).r - texture(uFluid, uv - vec2(0, uPx.y)).r); float k = smoothstep(.14, .26, h); vec3 n = normalize(vec3(-g * 1.05, .5)); vec3 b = texture(uScene, uv - n.xy * .02).rgb; float fr = pow(1. - n.z, 2.5), sp = pow(max(dot(n, normalize(vec3(-.42, .5, .8))), 0.), 26.) + .5 * pow(max(dot(n, normalize(vec3(.6, .1, .8))), 0.), 18.); b = b * (1. - .3 * fr) + (vec3(.75, .84, .93) * fr * .4 + sp * 1.) * mix(uLight, .4, uTorch); c = mix(texture(uScene, uv).rgb, b, k); } else c = texture(uScene, uv).rgb;
  if (uFlakes > .01) { vec2 p = (vP - .5) * vec2(uAspect, 1.) + uShift * 1.6; c += uFlakes * vec3(.85, .9, .97) * mix(uLight, .4, uTorch) * (flake(p, 7., 1.7) * .55 + flake(p + 3.7, 4., 1.35) * .3); }
  vec2 v = vP - .5; c *= 1. - dot(v, v) * .35; c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * uGrain; o = vec4(c, 1);
}`;
