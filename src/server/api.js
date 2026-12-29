// Supabase 연결 (로그인·피드·가게·점주·관리자). 공개용 키만 쓰고, 권한은 서버 규칙(supabase/migrations)이 지킨다.
export const URL_ = 'https://oozwhvgegpcuasrdadwf.supabase.co', KEY = 'sb_publishable_FZpD-pel6W942lX0XpNDOA_CO78Svkb', PROVIDER = 'kakao', BUCKET = 'moran4pc';
const SK = 'moran4pc-session', VK = 'moran4pc-pkce';
export const me = { id: null, nick: '', admin: false, online: false, loginReady: false };
const read = () => { try { return JSON.parse(localStorage.getItem(SK)); } catch { return null; } }, write = (s) => { try { s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); } catch {} };
const keep = (s) => { write({ at: s.access_token, rt: s.refresh_token, exp: Date.now() + s.expires_in * 1000, id: s.user.id }); return s.access_token; };
class ApiError extends Error { constructor(m, code, status) { super(m); this.code = code; this.status = status; } }
async function raw(path, { method = 'GET', body, token, headers = {}, blob } = {}) {
  let r; try { r = await fetch(URL_ + path, { method, headers: { apikey: KEY, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(blob ? { 'content-type': blob.type } : body ? { 'content-type': 'application/json' } : {}), ...headers }, body: blob || (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(blob ? 180000 : 15000) }); } catch { throw new ApiError('서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요', 'offline', 0); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) { const c = j?.code || j?.error_code || j?.error; throw new ApiError(r.status === 401 || c === '42501' ? '권한이 없거나 로그인이 끝났어요' : c === '23505' ? '이미 처리했어요' : c === '23514' ? '입력한 내용을 확인해 주세요' : '처리하지 못했어요. 잠시 뒤 다시 해 주세요', c, r.status); }
  return j;
}
// 탭 여러 개가 동시에 갱신하지 않도록 잠근다
const lock = (f) => (navigator.locks ? navigator.locks.request(SK, f) : f());
async function token() {
  const s = read(); if (!s) return null; if (s.exp - Date.now() > 60000) return s.at;
  return lock(async () => { const n = read(); if (!n) return null; if (n.exp - Date.now() > 60000) return n.at; try { return keep(await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: n.rt } })); } catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { write(null); me.id = null; me.admin = false; } throw e; } });
}
const call = async (p, o = {}) => raw(p, { ...o, token: await token() });
const rest = (p, o) => call('/rest/v1/' + p, o), back = { Prefer: 'return=representation' }, q = encodeURIComponent;
const rpc = (f, body = {}) => rest('rpc/' + f, { method: 'POST', body });

// ---------- 로그인 (PKCE: 주소창에 토큰이 남지 않는다) ----------
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function login() {
  const v = b64(crypto.getRandomValues(new Uint8Array(48))), c = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))); localStorage.setItem(VK, v);
  location.href = `${URL_}/auth/v1/authorize?provider=${PROVIDER}&redirect_to=${q(location.origin + location.pathname)}&code_challenge=${c}&code_challenge_method=s256`;
}
export async function logout() { const t = await token().catch(() => null); write(null); Object.assign(me, { id: null, nick: '', admin: false }); if (t) raw('/auth/v1/logout?scope=local', { method: 'POST', token: t }).catch(() => {}); }
export async function start() {   // → 로그인에서 돌아온 경우 'in' | 'fail'
  const u = new URL(location.href), code = u.searchParams.get('code'), err = u.searchParams.get('error'); let out = null;
  if (code || err) { for (const k of ['code', 'error', 'error_code', 'error_description', 'sb']) u.searchParams.delete(k); if (err) u.hash = ''; history.replaceState(null, '', u.pathname + u.search + u.hash); const v = localStorage.getItem(VK); localStorage.removeItem(VK); out = 'fail'; if (code && v) try { keep(await raw('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: code, code_verifier: v } })); out = 'in'; } catch {} }
  try { const s = await raw('/auth/v1/settings'); me.online = true; me.loginReady = !!s.external?.[PROVIDER]; } catch { return out; }
  await who().catch(() => {}); return out;
}
export async function who() { const s = read(); if (!s || !(await token())) { me.id = null; return; } me.id = s.id; const [p, a] = await Promise.all([rest('profiles?select=nick&id=eq.' + s.id), rpc('is_admin')]); me.nick = p[0]?.nick || ''; me.admin = a === true; }
export async function setNick(nick) { if (me.nick) await rest('profiles?id=eq.' + me.id, { method: 'PATCH', body: { nick } }); else await rest('profiles', { method: 'POST', body: { id: me.id, nick } }); me.nick = nick; }
export async function deleteMe() { const f = await call(`/storage/v1/object/list/${BUCKET}`, { method: 'POST', body: { prefix: me.id, limit: 1000 } }); await dropFiles(f.map((x) => me.id + '/' + x.name)); await rpc('delete_me'); write(null); Object.assign(me, { id: null, nick: '', admin: false }); }

// ---------- 가게 ----------
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
export const live = (e) => e.starts_on <= today() && (!e.ends_on || e.ends_on >= today());
export const shops = () => rest('shops?select=*,events(*)&order=created_at&limit=1000');
export const addShop = async (s) => (await rest('shops', { method: 'POST', body: s, headers: back }))[0];
export const editShop = (id, d) => rest('shops?id=eq.' + q(id), { method: 'PATCH', body: d });
export const addEvent = (e) => rest('events', { method: 'POST', body: e });
export const delEvent = (id) => rest('events?id=eq.' + id, { method: 'DELETE' });
export const claim = (shop_id, note) => rest('owner_claims', { method: 'POST', body: { shop_id, note } });
export const myClaims = () => rest(`owner_claims?select=shop_id,status&user_id=eq.${me.id}`);

// ---------- 피드 ----------
const POST = 'id,shop_id,author_id,body,vis,by_owner,hidden,created_at,edited_at,author:profiles!posts_author_id_fkey(nick),media:post_media(path,type),replies(id,body,author_id,created_at,author:profiles!replies_author_id_fkey(nick))';
export async function feed(shop) {
  const r = await rest(`posts?select=${POST}&shop_id=eq.${q(shop)}&order=created_at.desc&limit=40`), paths = r.flatMap((p) => p.media.map((x) => x.path)), url = {};
  if (paths.length) for (const s of await call(`/storage/v1/object/sign/${BUCKET}`, { method: 'POST', body: { expiresIn: 3600, paths } })) if (s.signedURL) url[s.path] = URL_ + '/storage/v1' + s.signedURL;
  return r.map((p) => ({ remote: true, id: p.id, shop: p.shop_id, mine: p.author_id === me.id, author: p.author?.nick || '탈퇴한 탐험가', owner: p.by_owner, text: p.body, vis: p.vis, hidden: p.hidden, at: Date.parse(p.created_at), edited: !!p.edited_at, media: p.media.map((x) => ({ type: x.type, url: url[x.path], path: x.path })), replies: p.replies.sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).map((x) => ({ id: x.id, author: x.author?.nick || '탈퇴한 탐험가', text: x.body, mine: x.author_id === me.id })) }));
}
const dropFiles = (paths) => (paths.length ? call('/storage/v1/object/' + BUCKET, { method: 'DELETE', body: { prefixes: paths } }) : null);
export async function addPost(shop_id, body, vis, files) {   // files: [{type, blob}]. 사진이 다 올라간 뒤에 공개한다
  const [p] = await rest('posts', { method: 'POST', body: { shop_id, body, vis: files.length ? 'private' : vis }, headers: back }), done = [];
  try { for (const f of files) { const path = `${me.id}/${crypto.randomUUID()}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[f.blob.type]}`; await call(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', blob: f.blob }); done.push(path); await rest('post_media', { method: 'POST', body: { path, post_id: p.id, type: f.type } }); } if (files.length && vis === 'public') await editPost(p.id, { vis }); }
  catch (e) { await Promise.resolve(dropFiles(done)).catch(() => {}); await rest('posts?id=eq.' + p.id, { method: 'DELETE' }).catch(() => {}); throw e; }
}
export const editPost = (id, d) => rest('posts?id=eq.' + id, { method: 'PATCH', body: d });
export async function delPost(p) { if (p.mine) await dropFiles(p.media.map((x) => x.path)); await rest('posts?id=eq.' + p.id, { method: 'DELETE' }); }
export const reply = (post_id, body) => rest('replies', { method: 'POST', body: { post_id, body } });
export const delReply = (id) => rest('replies?id=eq.' + id, { method: 'DELETE' });
export const report = (post_id) => rest('reports', { method: 'POST', body: { post_id } });
export const addVisit = (shop_id) => rest('visits', { method: 'POST', body: { shop_id } });
export const visits = () => rest('visits?select=shop_id,day&order=day&limit=1000');

// ---------- 관리자 (서버가 매번 관리자인지 다시 확인한다) ----------
export const pending = async () => { const [s, c, r] = await Promise.all([rest('shops?select=*&status=eq.pending&order=created_at'), rest('owner_claims?select=id,note,created_at,shop:shops(id,name),user:profiles(nick)&status=eq.pending&order=created_at'), rest('reports?select=post:posts(id,body,hidden,shop_id,author:profiles!posts_author_id_fkey(nick))&order=created_at.desc&limit=200')]); const m = new Map(); for (const { post } of r) if (post) { const x = m.get(post.id) || m.set(post.id, { ...post, n: 0 }).get(post.id); x.n++; } return { shops: s, claims: c, reports: [...m.values()] }; };
export const reviewShop = (s, ok, is_verified = false) => rpc('review_shop', { s, ok, is_verified });
export const reviewClaim = (c, ok) => rpc('review_claim', { c, ok });
export const hidePost = (p, h) => rpc('hide_post', { p, h });
