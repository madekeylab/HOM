// LIFE TYPE · fal.ai(Meta Muse Image 2) 그림 중계 서버 (Cloudflare Worker)
// 사이트(브라우저)에는 fal.ai 키를 넣으면 안 돼요. 이 서버가 키를 숨긴 채 대신 불러 줘요.
// 설정: wrangler secret put FAL_KEY   (키는 코드나 저장소에 넣지 않아요)
//       ALLOWED_ORIGINS = "https://madekeylab.github.io"  (wrangler.toml의 vars)
// 방어:
//  - 허용한 사이트에서 온 요청만 받아요 (Origin 검사)
//  - 한 사람(IP)당 1분에 12장, 서버 전체 1분에 120장까지만 그려요 (wrangler.toml의 ratelimits)
//  - 요청 크기·형식을 엄격히 검사하고, fal.ai 쪽 오류 내용은 밖으로 보내지 않아요
//  - 사진과 그림은 저장하지 않고, 로그에도 남기지 않아요

const EDIT = 'https://fal.run/meta/muse-image-2/edit';   // 사진(참고 이미지)으로 얼굴을 유지해 그리기
const T2I = 'https://fal.run/meta/muse-image-2';         // 사진 없이 그리기
const MAX_BODY = 2_000_000, MAX_PROMPT = 1500, MAX_PHOTO = 1_500_000;
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,/;
const BASE_HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

function cors(origin, env) {
  const allow = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = !!origin && allow.includes(origin);
  return { ok, headers: ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' } : { Vary: 'Origin' } };
}
const json = (body, status, headers = {}) => new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });

async function limited(env, ip) {
  try {
    if (env.LIMIT_IP && !(await env.LIMIT_IP.limit({ key: ip })).success) return true;
    if (env.LIMIT_ALL && !(await env.LIMIT_ALL.limit({ key: 'all' })).success) return true;
  } catch { /* 제한 장치가 없으면 건너뛰어요 */ }
  return false;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const c = cors(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
    if (!c.ok) return json({ error: 'origin not allowed' }, 403, c.headers);
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405, c.headers);
    if (!(req.headers.get('Content-Type') || '').startsWith('application/json')) return json({ error: 'json only' }, 415, c.headers);
    if (+(req.headers.get('Content-Length') || 0) > MAX_BODY) return json({ error: 'too large' }, 413, c.headers);
    if (!env.FAL_KEY) return json({ error: 'server not ready' }, 503, c.headers);
    if (await limited(env, req.headers.get('CF-Connecting-IP') || 'unknown')) return json({ error: 'too many requests' }, 429, { ...c.headers, 'Retry-After': '60' });

    let body;
    try {
      const raw = await req.text();
      if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413, c.headers);
      body = JSON.parse(raw);
    } catch { return json({ error: 'bad json' }, 400, c.headers); }
    if (!body || typeof body !== 'object') return json({ error: 'bad json' }, 400, c.headers);

    // 글자: 제어 문자를 지우고 길이를 잘라요
    const prompt = String(body.prompt || '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, MAX_PROMPT).trim();
    if (!prompt) return json({ error: 'prompt required' }, 400, c.headers);
    let photo = '';
    if (body.photo != null && body.photo !== '') {
      if (typeof body.photo !== 'string' || body.photo.length > MAX_PHOTO || !PHOTO_RE.test(body.photo)) return json({ error: 'bad photo' }, 400, c.headers);
      photo = body.photo;
    }
    const w = Math.min(1024, Math.max(512, Math.round(+body.width) || 768)), h = Math.min(1344, Math.max(512, Math.round(+body.height) || 1008));

    const input = { prompt, image_size: { width: w, height: h }, num_images: 1, output_format: 'jpeg', sync_mode: true };
    if (photo) input.image_urls = [photo];
    let r, out;
    try {
      r = await fetch(photo ? EDIT : T2I, {
        method: 'POST',
        headers: { Authorization: `Key ${env.FAL_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(110000),
      });
      out = await r.json().catch(() => ({}));
    } catch { return json({ error: 'upstream timeout' }, 504, c.headers); }
    // fal.ai 쪽 오류 내용(계정 정보가 들어 있을 수 있어요)은 밖으로 보내지 않아요
    if (r.status === 402 || r.status === 403) return json({ error: 'balance' }, 402, c.headers);
    if (r.status === 429) return json({ error: 'too many requests' }, 429, { ...c.headers, 'Retry-After': '60' });
    if (!r.ok) return json({ error: 'upstream error' }, 502, c.headers);
    const url = out.images?.[0]?.url;
    // sync_mode라 그림이 data URL로 와요 (fal 기록에 남지 않아요). 그림 데이터가 아니면 보내지 않아요
    if (typeof url !== 'string' || !IMAGE_RE.test(url)) return json({ error: 'no image' }, 502, c.headers);
    return json({ image: url, face: !!photo }, 200, c.headers);
  },
};
