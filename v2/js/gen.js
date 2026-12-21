// ── v2: 무료 AI로 "내가 고른 선택" 장면을 그려 인생 앨범 만들기 ──
// 1순위: Hugging Face 무료 공간 PuLID-FLUX — 올린 사진의 얼굴을 유지한 채 그려요 (사용자 브라우저에서 바로 호출, 키 없음)
// 2순위: Pollinations 무료 API — 얼굴 없이 장면만 그려요 (사진이 없거나, 동의하지 않았거나, 무료 한도를 다 썼을 때)
const AIGEN = (() => {
  const SPACE = 'yanze/PuLID-FLUX';   // Hugging Face 무료 공간
  const CLIENT_URL = 'https://cdn.jsdelivr.net/npm/@gradio/client@1.19.1/dist/browser.js';
  const STYLE = 'soft pastel anime illustration, delicate pencil sketch texture, mauve and blush color palette, warm cinematic light, high quality';
  // 얼굴만 크게 나오지 않도록: 전신·넓은 구도, 장소와 소품을 또렷하게
  const FRAME = 'medium-wide shot, full body visible, the surrounding place and props clearly drawn with rich detail, storytelling composition, the person is part of the scene';
  const NEG = 'bad quality, worst quality, text, letters, watermark, signature, deformed hands, extra fingers, extra limbs, nsfw';
  const W = 640, H = 832, FW = 576, FH = 752, FACE_TIMEOUT = 150000;   // 얼굴 그림은 조금 작게 그려 무료 한도를 아껴요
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
  // 고른 선택지 문구의 핵심 키워드를 먼저, 모자라면 질문 문구에서 채워요 (최대 5개)
  function keys(it) {
    const q = Q[it.q], pick = keywordsOf(q[2][it.k][0], 5);
    const more = keywordsOf(q[1], 5).filter(x => !pick.some(p => p.en === x.en || p.ko.includes(x.ko) || x.ko.includes(p.ko)));
    return pick.concat(more).slice(0, 5);
  }
  function prompt(it, ctx) {
    const [scene, acts] = QE[it.q] || ['', []];
    const kw = keys(it).map(k => k.en).join(', ');
    return `${STYLE}, ${subject(it.age, ctx.sex)} ${acts[it.k] || ''}, ${scene}, key elements in the picture: ${kw}, set in ${ctx.country}, ${FRAME}`;
  }

  async function dataUrlToBlob(u) { return (await fetch(u)).blob(); }
  // 받은 그림을 내 주소(blob:)로 옮겨 두면 캔버스에 그려 저장할 수 있어요
  async function toLocal(url, tries = 1) {
    let r;
    // 결과 파일은 그림을 만든 서버(복제본)에만 있어요. 다른 복제본에 닿으면 403이라 몇 번 다시 받아요
    for (let i = 0; i < tries; i++) { r = await fetch(url, { cache: 'no-store' }); if (r.ok || r.status !== 403) break; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = await r.blob();
    if (!b.type.startsWith('image/')) throw new Error('not image');
    return URL.createObjectURL(b);
  }

  // gradio 공식 클라이언트는 쿠키를 함께 보내 다른 사이트(CORS) 검사에 걸려요 → 같은 대기열(queue) 방식을 직접 불러요
  // gradio 공식 클라이언트를 써요. 다만 쿠키까지 보내면(credentials) 다른 사이트 호출(CORS)이 막혀서, hf.space 요청은 쿠키 없이 보내요
  let lib = null, app = null;
  async function client() {
    if (!lib) {
      if (typeof window !== 'undefined' && !window.__hfNoCred) {
        window.__hfNoCred = true;
        const of = window.fetch.bind(window);
        window.fetch = (u, o) => {
          const url = typeof u === 'string' ? u : (u && u.url) || String(u);
          if (o && o.credentials === 'include' && /\.hf\.space|huggingface\.co/.test(url)) o = { ...o, credentials: 'omit' };
          return of(u, o);
        };
      }
      lib = await import(globalThis.__GRADIO_URL || CLIENT_URL);
    }
    if (!app) app = await lib.Client.connect(SPACE);
    return app;
  }
  async function byFace(p, photo) {
    let timer;
    const work = (async () => {
      const a = await client();
      const res = await a.predict('/generate_image', [p, lib.handle_file(await dataUrlToBlob(photo)), 0, 4, '-1', 1, FW, FH, 14, 1, NEG, 1, 128]);
      const out = res.data?.[0], url = out?.url;
      if (!url) throw new Error('no image');
      return toLocal(url, 12);
    })();
    try {
      return await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), FACE_TIMEOUT); })]);
    } catch (e) {
      app = null;   // 다음 그림은 새로 연결해요
      throw new Error(e?.message || e?.original_msg || (typeof e === 'object' ? JSON.stringify(e).slice(0, 200) : String(e)));
    } finally { clearTimeout(timer); }
  }

  // Pollinations 무료: 네트워크마다 45초에 1장. 간격을 지키고, 한도에 걸리면 기다렸다 다시 해요
  let lastText = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function byText(p, seed) {
    const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=${W}&height=${H}&seed=${seed}&nologo=true`;
    for (let tries = 0; tries < 10; tries++) {
      const wait = lastText + 46000 - Date.now();
      if (wait > 0) await sleep(wait);
      lastText = Date.now();
      const r = await fetch(u);
      if (r.status === 402 || r.status === 429) {
        const t = await r.text(), s = +((t.match(/after (\d+)s/) || [])[1] || 45);
        lastText = Date.now() + s * 1000 - 46000 + 1500;
        continue;
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = await r.blob();
      if (!b.type.startsWith('image/')) throw new Error('not image');
      return URL.createObjectURL(b);
    }
    throw new Error('busy');
  }

  // ── Muse Image 2 (fal.ai, 중계 서버 경유): 사진을 참고 이미지로 넣어 같은 얼굴로, 장면마다 다른 장소·소품을 그려요 ──
  const PROXY = ((typeof window !== 'undefined' && window.LIFETYPE_CONFIG && window.LIFETYPE_CONFIG.aiProxy) || '').replace(/\/$/, '');
  let museOff = '', smallPhoto = new Map();
  async function shrink(photo) {   // 사진을 짧은 쪽 768px 이하 JPEG로 줄여 보내요
    if (smallPhoto.has(photo)) return smallPhoto.get(photo);
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = photo; });
    const s = Math.min(1, 768 / Math.min(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const out = cv.toDataURL('image/jpeg', .88); smallPhoto.set(photo, out); return out;
  }
  async function byMuse(p, photo) {
    const body = { prompt: photo ? `Use the person in the reference photo as the main character and keep the same face, hairstyle and identity. ${p}. No text, no letters.` : `${p}. No text, no letters.`, width: 768, height: 1008 };
    if (photo) body.photo = await shrink(photo);
    const r = await fetch(PROXY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(out.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
    const b = await (await fetch(out.image)).blob();   // data URL → blob
    return URL.createObjectURL(b);
  }
  async function museJob(j, it, ctx) {
    const p = prompt(it, ctx), face = !!(ctx.photo && ctx.face);
    try { j.url = await byMuse(p, face ? ctx.photo : ''); j.face = face; j.muse = true; j.st = 'ok'; }
    catch (e) {
      if (e.status === 402) museOff = 'Muse 이용 잔액이 없어서';
      j.note = e.message;
      throw e;
    }
  }
  let museRunning = 0;
  async function pumpMuse() {   // 두 장씩 동시에 그려요
    while (museRunning < 2 && queue.length && PROXY && !museOff) {
      const { key, it, ctx } = queue.shift(), j = jobs.get(key);
      if (!j || j.st !== 'wait') continue;
      museRunning++; j.st = 'run'; emit();
      museJob(j, it, ctx).catch(() => { j.tries = (j.tries || 0) + 1; if (j.tries >= 2) museOff = museOff || 'Muse 서버에 연결하지 못해서'; j.st = 'wait'; queue.unshift({ key, it, ctx }); })
        .finally(() => { museRunning--; emit(); if (museOff) pump(); else pumpMuse(); });
    }
  }

  async function pump() {
    if (PROXY && !museOff) return pumpMuse();
    if (running) return;
    running = true;
    while (queue.length) {
      const { key, it, ctx } = queue.shift(), j = jobs.get(key);
      if (!j || j.st !== 'wait') continue;
      j.st = 'run'; emit();
      const p = prompt(it, ctx), seed = (it.age * 131 + it.q * 17 + it.k) % 100000;
      try {
        if (ctx.photo && ctx.face && !faceOff) {
          try { j.url = await byFace(p, ctx.photo).catch(e => { if (/quota|GPU|limit|exceeded|404/i.test(e.message)) throw e; return byFace(p, ctx.photo); }); j.face = true; }
          catch (e) {
            // 무료 GPU 한도·대기 초과 등: 이번 판의 나머지는 얼굴 없이 그려요
            faceOff = /quota|GPU|limit|exceeded|404/i.test(e.message) ? '무료 AI의 오늘 사용 한도를 다 써서' : '얼굴 그림 서버가 바빠서';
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
    faceOff: () => museOff ? museOff + ' 무료 도구로 바꿨어요.' : faceOff,
    muse: () => !!PROXY && !museOff,
    resetFace() { faceOff = ''; museOff = ''; },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    clear() { queue.length = 0; jobs.forEach(j => j.url && URL.revokeObjectURL(j.url)); jobs.clear(); faceOff = ''; },
    prompt,
    keys,
    _face: byFace,
  };
})();
