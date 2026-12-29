// 저장 어댑터. 지금은 이 기기(localStorage + IndexedDB)에만 저장한다. 서버가 생기면 이 파일만 바꾼다.
// 기존 모란한조각·세조각 저장소 키와 겹치지 않는 전용 이름공간을 쓴다.
const KEY = 'moran4pc-v1', DB = 'moran4pc-media';
const DEF = { nick: '', pos: null, explore: { virtual: [], gps: [] }, found: {}, visits: {}, shops: [], posts: [], courses: [], plan: [], set: { fog: true, voice: true, time: 'day', quality: '' } };
export const state = (() => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...structuredClone(DEF), ...s, set: { ...DEF.set, ...s.set } }; } catch { return structuredClone(DEF); } })();
export let persistent = true;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); persistent = true; } catch { persistent = false; } return persistent; }
let dbp; const open = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const tx = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('m', mode), r = f(t.objectStore('m')); t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); }); };
const urls = new Map();
export const media = {
  async put(blob) { const k = crypto.randomUUID(); await tx('readwrite', (s) => s.put(blob, k)); return k; },
  async url(k) { if (urls.has(k)) return urls.get(k); const b = await tx('readonly', (s) => s.get(k)).catch(() => null); if (!b) return null; const u = URL.createObjectURL(b); urls.set(k, u); return u; },
  del(k) { if (urls.has(k)) URL.revokeObjectURL(urls.get(k)); urls.delete(k); return tx('readwrite', (s) => s.delete(k)).catch(() => {}); },
};
export const LIMIT = { image: 15e6, video: 40e6 };
export async function checkFile(f) {   // 확장자가 아니라 파일 머리글로 형식을 확인
  const b = new Uint8Array(await f.slice(0, 16).arrayBuffer()), hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''), asc = String.fromCharCode(...b);
  const type = hex.startsWith('ffd8ff') || hex.startsWith('89504e47') || (asc.startsWith('RIFF') && asc.slice(8, 12) === 'WEBP') ? 'image' : asc.slice(4, 8) === 'ftyp' || hex.startsWith('1a45dfa3') ? 'video' : null;
  if (!type) throw Error('JPG·PNG·WebP 사진이나 MP4·WebM 영상만 올릴 수 있어요'); if (f.size > LIMIT[type]) throw Error(`${type === 'image' ? '사진은 15MB' : '영상은 40MB'}까지 올릴 수 있어요`); return type;
}
export async function shrink(f, max = 1400) { // 다시 그려 저장하므로 사진 속 위치정보(EXIF)가 지워진다
  const i = await createImageBitmap(f), k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(Error('사진을 읽지 못했어요'))), 'image/jpeg', .86));
}
