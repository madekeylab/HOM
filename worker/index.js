// LIFE TYPE v2 · fal.ai(Meta Muse Image 2) 그림 중계 서버 (Cloudflare Worker)
// 사이트(브라우저)에는 fal.ai 키를 넣으면 안 돼요. 이 서버가 키를 숨긴 채 대신 불러 줘요.
// 설정: wrangler secret put FAL_KEY   (키는 코드나 저장소에 넣지 않아요)
//       ALLOWED_ORIGINS = "https://madekeylab.github.io"  (wrangler.toml의 vars)

const EDIT = 'https://fal.run/meta/muse-image-2/edit';   // 사진(참고 이미지)으로 얼굴을 유지해 그리기
const T2I = 'https://fal.run/meta/muse-image-2';         // 사진 없이 그리기
const MAX_PROMPT = 1500, MAX_PHOTO = 1_500_000;          // 글자 수, 사진 data URL 크기 제한

function cors(origin, env) {
  const allow = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = allow.includes(origin);
  return { ok, headers: ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' } : {} };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const c = cors(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
    if (!c.ok) return json({ error: 'origin not allowed' }, 403, {});
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405, c.headers);
    if (!env.FAL_KEY) return json({ error: 'server key missing' }, 500, c.headers);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400, c.headers); }
    const prompt = String(body.prompt || '').slice(0, MAX_PROMPT);
    const photo = typeof body.photo === 'string' && body.photo.startsWith('data:image/') && body.photo.length <= MAX_PHOTO ? body.photo : '';
    if (!prompt) return json({ error: 'prompt required' }, 400, c.headers);
    const w = Math.min(1024, Math.max(512, +body.width || 768)), h = Math.min(1344, Math.max(512, +body.height || 1008));

    const input = { prompt, image_size: { width: w, height: h }, num_images: 1, output_format: 'jpeg', sync_mode: true };
    if (photo) input.image_urls = [photo];
    const r = await fetch(photo ? EDIT : T2I, {
      method: 'POST',
      headers: { Authorization: `Key ${env.FAL_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: (out && (out.detail?.[0]?.msg || out.detail)) || 'fal error', status: r.status }, r.status === 403 || r.status === 402 ? 402 : 502, c.headers);
    const url = out.images?.[0]?.url;
    if (!url) return json({ error: 'no image' }, 502, c.headers);
    // sync_mode라 그림이 data URL로 와요 (fal 기록에 남지 않아요)
    return json({ image: url, face: !!photo }, 200, c.headers);
  },
};
