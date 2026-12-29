/** 한 사람의 텍스처와, CPU 물리가 읽는 작은 지도. */
import { type GL, texture } from './gl.ts';
export interface Info { eyes: number[]; pupils: number[][]; iris: number; nose: number[]; mouth: number[]; chin: number[]; brow: number[]; faceW: number; top: number }
/** CPU 지도의 크기 */ export const MW = 256, MH = 384;
export interface Person { info: Info; color: WebGLTexture; relief: WebGLTexture; mask: WebGLTexture; aux: WebGLTexture; lids: WebGLTexture; eyes: WebGLTexture; /** MW×MH, 0–1 */ m: { alpha: Float32Array; z: Float32Array; hair: Float32Array; skin: Float32Array; head: Float32Array; grab: Float32Array } }
/* ImageBitmap은 WebGL의 UNPACK_PREMULTIPLY를 무시하므로 여기서 미리 곱한다 */ const bitmap = async (u: string, premul = false): Promise<ImageBitmap> => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: premul ? 'premultiply' : 'none' }); };
function read(b: ImageBitmap): Uint8ClampedArray { const c = new OffscreenCanvas(MW, MH), x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, MW, MH); return x.getImageData(0, 0, MW, MH).data; }
export async function load(gl: GL, id: string, step: (p: number) => void): Promise<Person> {
  const u = `${import.meta.env.BASE_URL}women/${id}/`; let n = 0; const files = ['color.webp', 'relief.png', 'mask.png', 'zones.png', 'lids.webp', 'eyes.png'];
  const [info, ...b] = await Promise.all([fetch(`${u}info.json`).then((r) => r.json() as Promise<Info>), ...files.map(async (f) => { const q = await bitmap(u + f, f === 'color.webp'); step(++n / files.length); return q; })] as const) as [Info, ...ImageBitmap[]];
  const pick = (d: Uint8ClampedArray, k: number, f = (x: number) => x): Float32Array => Float32Array.from({ length: MW * MH }, (_, i) => f(d[i * 4 + k] / 255)), c = read(b[0]), r = read(b[1]), m = read(b[2]), a = read(b[3]);
  const o = { info, color: texture(gl, b[0], { mip: true, premul: true }), relief: texture(gl, b[1]), mask: texture(gl, b[2]), aux: texture(gl, b[3]), lids: texture(gl, b[4], { mip: true }), eyes: texture(gl, b[5]), m: { alpha: pick(c, 3), z: pick(r, 2, (x) => x * 0.8 - 0.4), hair: pick(m, 0), skin: pick(m, 1), head: pick(a, 1), grab: pick(a, 2) } };
  for (const q of b) q.close(); return o;
}
export function free(gl: GL, p: Person): void { for (const t of [p.color, p.relief, p.mask, p.aux, p.lids, p.eyes]) gl.deleteTexture(t); }
/** 겹선형 읽기. u, v: 0–1 */
export function at(m: Float32Array, u: number, v: number): number { const x = Math.max(0, Math.min(MW - 1.001, u * MW - 0.5)), y = Math.max(0, Math.min(MH - 1.001, v * MH - 0.5)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * MW + i; return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + MW] * (1 - a) + m[k + MW + 1] * a) * b; }
