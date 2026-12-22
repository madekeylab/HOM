// ── AI 인생 앨범: "내가 고른 선택" 장면을 그림으로 ──
// fal.ai Meta Muse Image 2만 써요. 키를 숨긴 중계 서버(worker 폴더)를 거쳐서만 부르고,
// 무료 공개 도구(Hugging Face, Pollinations 등)는 쓰지 않아요. 중계 서버가 없거나 실패하면 기본 그림(캔버스)으로 보여 줘요.
const AIGEN = (() => {
  const STYLE = 'soft pastel anime illustration, delicate pencil sketch texture, mauve and blush color palette, warm cinematic light, high quality';
  // 얼굴만 크게 나오지 않도록: 전신·넓은 구도, 장소와 소품을 또렷하게
  const FRAME = 'medium-wide shot, full body visible, the surrounding place and props clearly drawn with rich detail, storytelling composition, the person is part of the scene';
  const TIMEOUT = 120000;
  // 중계 서버 주소는 https만 받아요
  const RAW = ((typeof window !== 'undefined' && window.LIFETYPE_CONFIG && window.LIFETYPE_CONFIG.aiProxy) || '').replace(/\/$/, '');
  const PROXY = /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/.test(RAW) ? RAW : '';
  const jobs = new Map();      // key → { st: 'wait'|'run'|'ok'|'fail', url, face, note }
  const queue = [];
  const listeners = new Set();
  let off = PROXY ? '' : 'AI 그림 서버가 아직 꺼져 있어서';
  let running = 0;
  const smallPhoto = new Map();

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
  // 프롬프트에는 이름 같은 개인 정보를 넣지 않아요 (나이대, 성별, 나라, 장면만)
  function prompt(it, ctx) {
    const [scene, acts] = QE[it.q] || ['', []];
    const kw = keys(it).map(k => k.en).join(', ');
    return `${STYLE}, ${subject(it.age, ctx.sex)} ${acts[it.k] || ''}, ${scene}, key elements in the picture: ${kw}, set in ${ctx.country}, ${FRAME}`;
  }

  // 사진은 짧은 쪽 768px 이하 JPEG로 다시 그려 보내요 (촬영 위치 같은 사진 속 정보는 이 과정에서 빠져요)
  async function shrink(photo) {
    if (smallPhoto.has(photo)) return smallPhoto.get(photo);
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = photo; });
    const s = Math.min(1, 768 / Math.min(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const out = cv.toDataURL('image/jpeg', .88); smallPhoto.set(photo, out); return out;
  }
  const IMG_DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  async function byMuse(p, photo) {
    const body = { prompt: photo ? `Use the person in the reference photo as the main character and keep the same face, hairstyle and identity. ${p}. No text, no letters.` : `${p}. No text, no letters.`, width: 768, height: 1008 };
    if (photo) body.photo = await shrink(photo);
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const r = await fetch(PROXY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'strict-origin', signal: ac.signal });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(String(out.error || 'HTTP ' + r.status).slice(0, 120)); e.status = r.status; throw e; }
      // 받은 값이 그림 데이터일 때만 써요 (다른 주소를 불러오지 않아요)
      if (typeof out.image !== 'string' || !IMG_DATA.test(out.image)) throw new Error('not image');
      const b = await (await fetch(out.image)).blob();
      return URL.createObjectURL(b);
    } finally { clearTimeout(t); }
  }
  async function work(j, it, ctx) {
    const face = !!(ctx.photo && ctx.face);
    j.url = await byMuse(prompt(it, ctx), face ? ctx.photo : ''); j.face = face; j.st = 'ok';
  }
  function failAll() {   // 서버를 못 쓰게 되면 남은 장면은 기본 그림으로
    while (queue.length) { const { key } = queue.shift(), j = jobs.get(key); if (j && j.st === 'wait') { j.st = 'fail'; j.note = off; } }
    emit();
  }
  function pump() {   // 두 장씩 동시에 그려요
    if (off) return failAll();
    while (running < 2 && queue.length) {
      const { key, it, ctx } = queue.shift(), j = jobs.get(key);
      if (!j || j.st !== 'wait') continue;
      running++; j.st = 'run'; emit();
      work(j, it, ctx).catch(e => {
        j.tries = (j.tries || 0) + 1;
        if (e.status === 402) off = 'AI 그림 이용 잔액이 없어서';
        else if (e.status === 429) off = '잠시 너무 많이 그려서';
        else if (j.tries >= 2) off = 'AI 그림 서버에 연결하지 못해서';
        if (off) { j.st = 'fail'; j.note = off; } else { j.st = 'wait'; queue.unshift({ key, it, ctx }); }
      }).finally(() => { running--; emit(); pump(); });
    }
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
    faceOff: () => off,
    enabled: () => !!PROXY,
    muse: () => !!PROXY && !off,
    resetFace() { if (PROXY) off = ''; },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    clear() { queue.length = 0; jobs.forEach(j => j.url && URL.revokeObjectURL(j.url)); jobs.clear(); smallPhoto.clear(); },
    prompt,
    keys,
  };
})();
