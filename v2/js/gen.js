// ── v2: 무료 AI로 "내가 고른 선택" 장면을 그려 인생 앨범 만들기 ──
// 1순위: Hugging Face 무료 공간 PuLID-FLUX — 올린 사진의 얼굴을 유지한 채 그려요 (사용자 브라우저에서 바로 호출, 키 없음)
// 2순위: Pollinations 무료 API — 얼굴 없이 장면만 그려요 (사진이 없거나, 동의하지 않았거나, 무료 한도를 다 썼을 때)
const AIGEN = (() => {
  const ROOT = 'https://yanze-pulid-flux.hf.space';   // Hugging Face 무료 공간 yanze/PuLID-FLUX
  const STYLE = 'soft pastel anime illustration, delicate pencil sketch texture, mauve and blush color palette, warm cinematic light, detailed background, high quality';
  const NEG = 'bad quality, worst quality, text, letters, watermark, signature, deformed hands, extra fingers, extra limbs, nsfw';
  const W = 640, H = 832, FACE_TIMEOUT = 150000;
  const jobs = new Map();      // key → { st: 'wait'|'run'|'ok'|'fail', url, face, note }
  const queue = [];
  let faceOff = '', running = false, listeners = new Set();

  const keyOf = it => `${it.age}-${it.q}-${it.k}`;
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { /* 화면이 바뀌었으면 무시 */ } });

  // 나이·성별에 맞는 인물 묘사
  function subject(age, sex) {
    const f = sex !== 'm';
    if (age <= 7) return `a cute little ${f ? 'girl' : 'boy'} about ${Math.max(4, age)} years old`;
    if (age <= 12) return `a ${f ? 'girl' : 'boy'} elementary school student about ${age} years old`;
    if (age <= 19) return `a teenage ${f ? 'girl' : 'boy'} high school student`;
    if (age <= 29) return `a young ${f ? 'woman' : 'man'} in ${f ? 'her' : 'his'} twenties`;
    const dec = Math.floor(age / 10) * 10;
    if (age < 60) return `a ${f ? 'woman' : 'man'} in ${f ? 'her' : 'his'} ${dec}s`;
    return `an elderly ${f ? 'woman' : 'man'} in ${f ? 'her' : 'his'} ${dec}s with gray hair`;
  }
  function prompt(it, ctx) {
    const [scene, acts] = QE[it.q] || ['', []];
    return `${STYLE}, ${subject(it.age, ctx.sex)}, ${scene}, ${acts[it.k] || ''}, set in ${ctx.country}`;
  }

  async function dataUrlToBlob(u) { return (await fetch(u)).blob(); }
  // 받은 그림을 내 주소(blob:)로 옮겨 두면 캔버스에 그려 저장할 수 있어요
  async function toLocal(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = await r.blob();
    if (!b.type.startsWith('image/')) throw new Error('not image');
    return URL.createObjectURL(b);
  }

  // gradio 공식 클라이언트는 쿠키를 함께 보내 다른 사이트(CORS) 검사에 걸려요 → HTTP API를 직접 불러요
  async function byFace(p, photo) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), FACE_TIMEOUT);
    try {
      const fd = new FormData();
      fd.append('files', await dataUrlToBlob(photo), 'face.jpg');
      const up = await fetch(`${ROOT}/gradio_api/upload`, { method: 'POST', body: fd, signal: ctl.signal });
      if (!up.ok) throw new Error('upload ' + up.status);
      const [path] = await up.json();
      const img = { path, meta: { _type: 'gradio.FileData' } };
      const call = await fetch(`${ROOT}/gradio_api/call/generate_image`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ data: [p, img, 0, 4, '-1', 1, W, H, 16, 1, NEG, 1, 128] })
      });
      if (!call.ok) throw new Error('call ' + call.status);
      const { event_id } = await call.json();
      // 결과는 서버가 보내는 이벤트 스트림(event: complete / error)으로 와요
      const res = await fetch(`${ROOT}/gradio_api/call/generate_image/${event_id}`, { signal: ctl.signal });
      const text = await res.text();
      const blocks = text.split(/\n\n+/).map(b => ({ ev: (b.match(/^event: *(.+)$/m) || [])[1], data: (b.match(/^data: *(.*)$/m) || [])[1] }));
      const done = blocks.find(b => b.ev === 'complete');
      if (!done) { const er = blocks.find(b => b.ev === 'error'); throw new Error((er && er.data) || 'no result'); }
      const out = JSON.parse(done.data)[0];
      const url = out?.url || (out?.path && `${ROOT}/gradio_api/file=${out.path}`);
      if (!url) throw new Error('no image');
      return await toLocal(url);
    } finally { clearTimeout(timer); }
  }
  async function byText(p, seed) {
    const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(p + ', ' + NEG.replace(/,/g, ' no'))}?width=${W}&height=${H}&seed=${seed}&nologo=true&model=flux`;
    return toLocal(u);
  }

  async function pump() {
    if (running) return;
    running = true;
    while (queue.length) {
      const { key, it, ctx } = queue.shift(), j = jobs.get(key);
      if (!j || j.st !== 'wait') continue;
      j.st = 'run'; emit();
      const p = prompt(it, ctx), seed = (it.age * 131 + it.q * 17 + it.k) % 100000;
      try {
        if (ctx.photo && ctx.face && !faceOff) {
          try { j.url = await byFace(p, ctx.photo); j.face = true; }
          catch (e) {
            // 무료 GPU 한도·대기 초과 등: 이번 판의 나머지는 얼굴 없이 그려요
            faceOff = /quota|GPU|limit|exceeded/i.test(e.message) ? '무료 AI의 오늘 사용 한도를 다 써서' : '얼굴 그림 서버가 바빠서';
            j.url = await byText(p, seed); j.face = false; j.note = faceOff;
          }
        } else { j.url = await byText(p, seed); j.face = false; }
        j.st = 'ok';
      } catch (e) { j.st = 'fail'; j.note = e.message; }
      emit();
    }
    running = false;
  }

  return {
    // ctx: { photo, face(동의 여부), sex, country }
    enqueue(it, ctx) {
      const key = keyOf(it);
      if (jobs.has(key) && jobs.get(key).st !== 'fail') return;
      jobs.set(key, { st: 'wait' });
      queue.push({ key, it, ctx });
      emit(); pump();
    },
    retry(it, ctx) { jobs.delete(keyOf(it)); this.enqueue(it, ctx); },
    get: it => jobs.get(keyOf(it)),
    faceOff: () => faceOff,
    resetFace() { faceOff = ''; },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    clear() { queue.length = 0; jobs.forEach(j => j.url && URL.revokeObjectURL(j.url)); jobs.clear(); faceOff = ''; },
    prompt,
  };
})();
