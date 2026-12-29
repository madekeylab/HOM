// 무광 점토 재질. 모든 지면·건물·소품이 같은 탐험 마스크(월드 좌표)를 읽어 미탐험 지역을 흑백으로 보인다.
import * as THREE from 'three';
export const shared = {
  uMask: { value: null }, uHalf: { value: 620 }, uFog: { value: 1 }, uNoise: { value: null }, uAO: { value: null }, uPave: { value: null }, uGlow: { value: 1 },
  uHaze: { value: new THREE.Color('#F6E3CF') }, uHazeR: { value: new THREE.Vector2(140, 340) }, uC: { value: new THREE.Vector3() }, uNear: { value: 55 }, uFar: { value: 900 }, uYou: { value: new THREE.Vector4() },
};
const NOISE = () => { // 크게 일렁이는 손자국 + 고운 알갱이 (타일링)
  const n = 128, d = new Uint8Array(n * n * 4), oct = (s, k) => { const g = Array.from({ length: s * s }, (_, i) => { const v = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }); return (x, y) => { const u = x * s, v = y * s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = (t) => t * t * (3 - 2 * t), G = (p, q) => g[(q % s) * s + p % s]; return (G(i, j) * (1 - w(a)) + G(i + 1, j) * w(a)) * (1 - w(b)) + (G(i, j + 1) * (1 - w(a)) + G(i + 1, j + 1) * w(a)) * w(b); }; };
  const f = [0, 1, 2].map((k) => [oct(5, k), oct(11, k + 5), oct(31, k + 9)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; f.forEach(([a, b, c], k) => { d[o + k] = 255 * (a(x / n, y / n) * .5 + b(x / n, y / n) * .3 + c(x / n, y / n) * .2); }); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
};
export function clay({ inst = 0, ground = null, kitUV = false, side = THREE.FrontSide, rough = .84 } = {}) {   // inst 1=근거리 2=원거리
  shared.uNoise.value ||= NOISE();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, side, dithering: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying float vGlow; ${inst ? 'attribute vec3 itint; attribute float iao;' : ''} ${inst === 2 ? 'uniform vec3 uC; uniform float uNear, uFar;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
      vGlow = ${kitUV ? 'uv.y' : '0.'}; ${inst ? 'vColor.rgb *= mix(vec3(1.), itint, uv.x) * iao;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${inst === 2 ? 'float dC = distance(instanceMatrix[3].xz, uC.xz); if (dC < uNear || dC > uFar) transformed *= 0.;' : ''}`)
      .replace('#include <fog_vertex>', `vec4 w4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        w4 = instanceMatrix * w4;
      #endif
      vW = (modelMatrix * w4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying float vGlow; uniform sampler2D uMask, uNoise, uAO, uPave; uniform float uHalf, uFog, uGlow; uniform vec3 uHaze; uniform vec2 uHazeR; uniform vec4 uYou;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${inst ? `if (uYou.w > .5) { // 카메라와 키룡이 사이를 가리는 가로등·나무는 점점이 비친다
        vec3 ab = uYou.xyz - cameraPosition; float L = length(ab), h = dot(vW - cameraPosition, ab / L); float off = distance(vW, cameraPosition + ab / L * h);
        if (h < L - .8 && off < .35 + h * .22 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > .16) discard; }` : ''}
      vec2 nuv = vW.xz * .21 + vW.y * vec2(.17, .23); vec3 nz = texture2D(uNoise, nuv).rgb; vec3 nf = texture2D(uNoise, nuv * 4.7).rgb;
      diffuseColor.rgb *= .93 + .10 * nz.r + .05 * nf.g;
      ${ground ? `diffuseColor.rgb *= texture2D(uAO, (vW.xz + uHalf) / (2. * uHalf)).r;` : ''}
      ${ground === 'alley' ? 'vec4 pv = texture2D(uPave, vW.xz / 4.); diffuseColor.rgb *= mix(.80, 1.07, pv.r) * (.95 + .1 * pv.g);' : ''}
      ${ground === 'major' ? 'diffuseColor.rgb *= .95 + .09 * nf.b;' : ''}
      ${ground === 'walk' ? 'vec4 pv = texture2D(uPave, vW.xz / 4.); diffuseColor.rgb *= mix(.88, 1.03, pv.b) * (.97 + .06 * pv.g);' : ''}
      ${ground === 'grass' ? 'diffuseColor.rgb *= .86 + .28 * nf.b;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + (nz - .5) * .16 + (nf - .5) * ${ground ? '.10' : '.07'});`)
      .replace('#include <opaque_fragment>', `
      outgoingLight += diffuseColor.rgb * vGlow * uGlow;
      float seen = texture2D(uMask, (vW.xz + uHalf) / (2. * uHalf)).r; seen = mix(1., smoothstep(.04, .75, seen), uFog);
      float g0 = dot(outgoingLight, vec3(.30, .59, .11)); outgoingLight = mix(vec3(g0), outgoingLight, .86); outgoingLight = mix(vec3(g0) * vec3(.94, .935, .93) + .035, outgoingLight, seen);
      float hz = smoothstep(uHazeR.x, uHazeR.y, distance(vW, cameraPosition)); outgoingLight = mix(outgoingLight, uHaze, hz * .92);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `m4-${inst}-${ground}-${kitUV}`; return m;
}
