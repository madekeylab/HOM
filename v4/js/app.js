// 인생게임 LIFE TYPE — 게임 진행, 결과 리포트, 포스터, 결제(테스트), 공유
{
// ── 설정 ─────────────────────────────────────────────
const CFG = window.LIFETYPE_CONFIG || {};
const PRICE = CFG.price || 2900;
const PAYMENT_TEST_MODE = CFG.paymentTestMode !== false;
const IN_ARTIFACT = !!window.claude;
const SHARE_URL = CFG.shareUrl || (IN_ARTIFACT ? 'https://claude.ai/artifact/SFQgsnXb85cADu2Djgg5Kw' : location.origin + location.pathname);
const KAKAO_JS_KEY = CFG.kakaoKey || '';

// ── 도구 ─────────────────────────────────────────────
const $ = id => document.getElementById(id);
const app = $('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const clamp = v => Math.max(0, Math.min(100, v));
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const weighted = ws => { let r = Math.random() * ws.reduce((a, b) => a + b, 0); return ws.findIndex(w => (r -= w) < 0); };
const pct = c => (c[1] / TOTAL * 100);
const fmtPct = p => p >= 1 ? p.toFixed(1) + '%' : p.toFixed(2) + '%';
const won = n => n.toLocaleString('ko-KR') + '원';
// 만원 단위 금액 → '1억 2,300만원'
const man = v => {
  const sg = v < 0 ? '-' : ''; v = Math.abs(Math.round(v));
  if (v >= 10000) { v = Math.round(v / 100) * 100; const e = Math.floor(v / 10000), r = v % 10000; return `${sg}${e.toLocaleString('ko-KR')}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''}원`; }
  return sg + v.toLocaleString('ko-KR') + '만원';
};
const nice = v => { const k = v >= 10000 ? 1000 : v >= 1000 ? 100 : 10; return Math.max(k, Math.round(v / k) * k); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nameOf = () => S.name.trim() ? esc(S.name.trim()) : '나';
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? a : b; };
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); }

// 한글 이름 → 성을 뺀 영문 이름 (국어의 로마자 표기법 기준, 간단 규칙)
const CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const JUNG = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const LINK = { 1: 'g', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 21: 'ng', 22: 'j', 23: 'ch', 25: 't', 26: 'p', 27: '' };
const COMPOUND = ['남궁', '제갈', '선우', '황보', '독고', '사공', '서문', '동방', '어금', '망절'];
function givenName(full) {
  const n = full.trim();
  if (!n) return '';
  if (/^[\uac00-\ud7a3]+$/.test(n)) return n.length >= 3 && COMPOUND.includes(n.slice(0, 2)) ? n.slice(2) : n.length >= 2 ? n.slice(1) : n;
  return n.split(/\s+/)[0];
}
function romanize(w) {
  let out = '';
  const syl = [...w].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c <= 11171 ? [Math.floor(c / 588), Math.floor(c % 588 / 28), c % 28] : ch; });
  syl.forEach((s, i) => {
    if (typeof s === 'string') { out += s; return; }
    const [cho, jung, jong] = s, next = syl[i + 1];
    const prev = syl[i - 1];
    const linked = Array.isArray(prev) && prev[2] && cho === 11;
    out += (linked ? '' : (Array.isArray(prev) && prev[2] === 8 && cho === 5 ? 'l' : CHO[cho])) + JUNG[jung];
    if (jong) out += Array.isArray(next) && next[0] === 11 ? (LINK[jong] ?? JONG[jong]) : JONG[jong];
  });
  return out.replace(/[^A-Za-z]/g, '');
}
const autoEn = full => { const g = givenName(full); const r = /[\uac00-\ud7a3]/.test(g) ? romanize(g) : g.replace(/[^A-Za-z]/g, ''); return r ? r[0].toUpperCase() + r.slice(1).toLowerCase() : ''; };
// 포스터 이름: 입력한 이름에서 성을 빼고 자동으로 영문 변환
const enName = () => (autoEn(S.name || '') || '').replace(/[^A-Za-z]/g, '').toUpperCase() || 'ME';

// 머리카락 같은 연필 선
function strands(n = 46, w = 1000, h = 320) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, len = h * (.12 + Math.random() * .38), sway = (Math.random() - .5) * 90;
    d += `<path d="M${x.toFixed(0)} -10 Q${(x + sway).toFixed(0)} ${(len / 2).toFixed(0)} ${(x + sway * 1.6).toFixed(0)} ${len.toFixed(0)}" stroke-width="${(.4 + Math.random() * .8).toFixed(2)}" opacity="${(.12 + Math.random() * .3).toFixed(2)}"/>`;
  }
  return `<svg class="strands" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="var(--hair)" stroke-linecap="round">${d}</g></svg>`;
}

// ── 상태 ─────────────────────────────────────────────
let S = { screen: 'intro', name: '', en: '', enTouched: false, photo: '', sex: Math.random() < .5 ? 'f' : 'm' };
// 성별별 유형 일러스트: 여자 assets/types/{키}.webp, 남자 assets/types/m/{키}.webp
// v3는 이미지(assets)만 v1·v2와 같이 쓰고, 코드는 따로예요
const ASSET = window.ASSET_BASE || 'assets/';
// v3: 단단(e=1) 유형은 원래 16유형 그림(abcd.webp), 섬세(e=0) 유형은 새 그림(abcd0.webp) · 아직 없으면 대체 그림
const typeImg = (k, sex = S.sex) => k[4] === '0' && !ART_READY.includes(k) ? typeArtFallback(k) : `${ASSET}types/${sex === 'm' ? 'm/' : ''}${k[4] === '1' ? k.slice(0, 4) : k}.webp`;
const randKey = (not) => { const ks = Object.keys(TYPES).filter(k => k !== not); return ks[rnd(ks.length)]; };
let heroKey = null;
let timer = null;
const save = () => window.claude?.hot?.snapshot(() => S);

// ── 인생 회차와 찾은 성향 ──────────────────────────────
// 이 기기(브라우저)에만 저장해요. 회차 수와 찾은 유형 키뿐이고, 이름·사진·선택 내용은 저장하지 않아요
const PROG_KEY = 'lifetype-v4-progress';
function progLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(PROG_KEY) || '{}') || {};
    const lives = Number.isInteger(d.lives) && d.lives >= 0 && d.lives < 1e6 ? d.lives : 0;
    const found = {};
    if (d.found && typeof d.found === 'object') for (const k of Object.keys(d.found)) if (/^[01]{5}$/.test(k) && TYPES[k] && Number.isInteger(d.found[k])) found[k] = d.found[k];
    return { lives, found };
  } catch { return { lives: 0, found: {} }; }
}
function progSave(p) { try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch { /* 저장할 수 없는 브라우저면 이번 화면에서만 세요 */ } }
let PROG = progLoad();
const typeTotal = () => Object.keys(TYPES).length;
const foundN = () => Object.keys(PROG.found).length;
const allFound = () => foundN() >= typeTotal();
// 한 판이 끝날 때 한 번만 세요
function countLife(R) {
  if (S.lifeNo) return;
  const before = allFound();
  PROG = progLoad();
  PROG.lives++;
  S.lifeNo = PROG.lives;
  if (R.enough && !PROG.found[R.key]) { PROG.found[R.key] = S.lifeNo; S.newFound = true; }
  S.justCompleted = !before && allFound();
  progSave(PROG); save();
}
function progReset() { PROG = { lives: 0, found: {} }; progSave(PROG); }

// ── 명예의 전당 ─────────────────────────────────────────
// 돈 · 행복 · 기술 · 인맥 네 부문, 부문마다 10명. 순위에 오르면 인생에 남기고 싶은 한마디를 남겨요
// Firebase가 연결돼 있으면 모든 플레이어가 함께 보는 랭킹, 아니면 이 기기에서 한 인생들만 모아요
const HOF_CATS = [
  ['won', '💰', '돈', '가장 돈을 많이 번 사람', v => man(v)],
  ['joy', '😊', '행복', '가장 행복했던 사람', v => `행복 ${v.toLocaleString('ko-KR')}점`],
  ['sk', '🛠', '기술', '가장 기술이 많은 사람', v => `기술 ${v}점`],
  ['net', '👥', '인맥', '가장 인맥이 많았던 사람', v => `인맥 ${v}명`],
];
const HOF_N = 10, HOF_LOCAL = 'lifetype-v4-hall';
const BAD_WORDS = /(시발|씨발|씨빨|ㅅㅂ|병신|ㅂㅅ|좆|존나|개새|새끼|fuck|shit|bitch)/i;
const cleanText = (v, n) => String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const finalScores = () => ({ won: Math.min(1e9, Math.max(0, Math.round(S.won))), joy: Math.max(0, Math.round(S.joy)), sk: skillScore(), net: netScore() });
const hofOnline = () => !!(CFG.firebase && fb);
function hofLocalLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(HOF_LOCAL) || '{}') || {}, out = {};
    for (const [c] of HOF_CATS) out[c] = (Array.isArray(d[c]) ? d[c] : []).filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score)).slice(0, HOF_N);
    return out;
  } catch { return Object.fromEntries(HOF_CATS.map(([c]) => [c, []])); }
}
async function hofTop(cat) {
  if (!hofOnline()) return hofLocalLoad()[cat];
  const snap = await fb.db.collection('hall').doc(cat).collection('top').orderBy('score', 'desc').limit(HOF_N).get();
  return snap.docs.map(d => ({ ...d.data(), id: d.id }));
}
async function hofAll() {
  const out = {};
  await Promise.all(HOF_CATS.map(async ([c]) => { try { out[c] = await hofTop(c); } catch { out[c] = null; } }));
  return out;
}
const hofRank = (list, score) => score > 0 && list ? list.filter(e => e.score >= score).length + 1 : 99;
async function hofAdd(cats, entry) {
  if (!hofOnline()) {
    const d = hofLocalLoad();
    for (const c of cats) { d[c].push({ ...entry, score: entry.scores[c], scores: undefined, at: Date.now(), id: 'me' + Date.now() }); d[c].sort((a, b) => b.score - a.score); d[c] = d[c].slice(0, HOF_N); }
    try { localStorage.setItem(HOF_LOCAL, JSON.stringify(d)); } catch { throw new Error('local'); }
    return;
  }
  if (!user) throw new Error('login');
  // 한 계정은 부문마다 한 줄. 더 높은 기록일 때만 바뀌어요 (서버 규칙으로도 막아요)
  for (const c of cats) await fb.db.collection('hall').doc(c).collection('top').doc(user.uid).set({
    name: entry.name, age: entry.age, score: entry.scores[c], quote: entry.quote, key: entry.key, lives: entry.lives,
    createdAt: window.firebase.firestore.FieldValue.serverTimestamp() });
}
function hofListHTML(all, mark = {}) {
  return HOF_CATS.map(([c, ic, short, title, fmt]) => {
    const list = all[c];
    const rows = !list ? '<li class="muted">랭킹을 불러오지 못했어요</li>' : !list.length ? '<li class="muted">아직 아무도 없어요. 첫 번째 주인공이 되어 보세요!</li>'
      : list.map((e, i) => `<li class="${mark[c] && (e.id === mark[c]) ? 'me' : ''}"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><div>
          <b>${esc(e.name)}${Number.isInteger(e.age) ? `(${e.age}세)` : ''}</b>${TYPES[e.key] ? `<span class="hk">${TYPE_ART[e.key][1]} ${esc(TYPES[e.key][0])}</span>` : ''}
          <span class="sc">${fmt(e.score)}</span>${e.quote ? `<q>${esc(e.quote)}</q>` : ''}</div></li>`).join('');
    return `<div class="hof-col"><h3>${ic} ${title}</h3><ol>${rows}</ol></div>`;
  }).join('');
}
// 결과 화면: 이번 인생 성적 + 순위에 들면 한마디 남기기 + 랭킹
function hofSectionHTML() {
  const sc = finalScores();
  return `<section class="sec hof" id="hof">
    <h2>🏆 명예의 전당</h2>
    <p class="muted" style="margin-top:0">${hofOnline() ? '모든 플레이어의 인생 기록이에요. 부문마다 10명까지 이름이 남아요.' : '지금은 이 기기에서 살아 본 인생들만 모여요. 서버(Firebase)를 연결하면 모든 플레이어가 함께 겨루는 랭킹이 돼요.'}</p>
    <div class="hof-me">${HOF_CATS.map(([c, ic, short, , fmt]) => `<div><small>${ic} ${short}</small><b>${fmt(sc[c])}</b><span id="hr-${c}" class="muted">순위 확인 중…</span></div>`).join('')}</div>
    <div id="hofform"></div>
    <div class="hof-grid" id="hofgrid"><p class="muted">랭킹을 불러오는 중…</p></div>
  </section>`;
}
async function hofMount(R) {
  const sc = finalScores(), all = await hofAll();
  if (!$('hofgrid')) return;
  const ranks = {};
  for (const [c] of HOF_CATS) {
    ranks[c] = hofRank(all[c], sc[c]);
    const el = $('hr-' + c); if (el) el.textContent = S.hofDone?.[c] ? '이름을 올렸어요' : ranks[c] <= HOF_N ? `${ranks[c]}위 진입 가능!` : '순위 밖';
  }
  $('hofgrid').innerHTML = hofListHTML(all, S.hofIds || {});
  const can = HOF_CATS.filter(([c]) => ranks[c] <= HOF_N && !(S.hofDone && S.hofDone[c]));
  if (!can.length) { $('hofform').innerHTML = ''; return; }
  if (hofOnline() && !user) { $('hofform').innerHTML = '<p class="hof-cta">순위에 들었어요! 로그인하면 명예의 전당에 이름을 올릴 수 있어요.</p>'; return; }
  $('hofform').innerHTML = `<div class="hof-cta">
      <p class="big">🎉 ${can.map(([c, ic, short]) => `${ic} ${short} ${ranks[c]}위`).join(' · ')}에 오를 수 있어요!</p>
      <p>인생에 남기고 싶은 한마디를 적어 주세요. 적은 그대로 랭킹에 보여요.</p>
      <div class="hof-in">
        <input id="hname" maxlength="10" placeholder="랭킹에 보일 이름" value="${esc(cleanText(S.name, 10))}" aria-label="랭킹에 보일 이름">
        <input id="hquote" maxlength="40" placeholder="예: 노력해도 의미 없는 게 삶이다" aria-label="인생에 남기고 싶은 한마디">
      </div>
      <label class="consent"><input type="checkbox" id="hok"> 이름, 나이(${S.myAge}세), 한마디가 명예의 전당에 공개되는 것에 동의해요</label>
      <button class="btn" id="hsend">🏆 명예의 전당에 올리기</button>
    </div>`;
  $('hsend').onclick = async () => {
    const name = cleanText($('hname').value, 10), quote = cleanText($('hquote').value, 40);
    if (!name) return toast('랭킹에 보일 이름을 적어 주세요');
    if (BAD_WORDS.test(name + quote)) return toast('랭킹에 쓸 수 없는 말이 있어요');
    if (!$('hok').checked) return toast('공개 동의에 체크해 주세요');
    $('hsend').disabled = true;
    try {
      await hofAdd(can.map(([c]) => c), { name, quote, age: S.myAge, key: R.key, lives: S.lifeNo, scores: sc });
      S.hofDone = Object.fromEntries(can.map(([c]) => [c, true]));
      const fresh = await hofAll();
      S.hofIds = Object.fromEntries(can.map(([c]) => [c, hofOnline() ? user.uid : (fresh[c].find(e => e.name === name && e.score === sc[c]) || {}).id]));
      save(); toast('명예의 전당에 이름을 올렸어요!'); hofMount(R);
    } catch { $('hsend').disabled = false; toast('명예의 전당에 올리지 못했어요. 잠시 뒤 다시 해 주세요'); }
  };
}
// 첫 화면: 접어 두었다가 열면 불러와요
function hofIntroHTML() {
  return `<details class="hof hof-intro" id="hofintro"><summary>🏆 명예의 전당 보기 <small>돈 · 행복 · 기술 · 인맥</small></summary><div class="hof-grid" id="hofgrid2"><p class="muted">불러오는 중…</p></div></details>`;
}
function hofIntroBind() {
  const d = $('hofintro'); if (!d) return;
  d.ontoggle = async () => { if (d.open) $('hofgrid2').innerHTML = hofListHTML(await hofAll()); };
}

// ── 회원가입 · 로그인 (Firebase) ─────────────────────────
const FB_VER = '10.12.2';
let fb = null, user = null, authReady = !CFG.firebase;
// 외부 스크립트는 정해 둔 파일과 한 글자라도 다르면 실행하지 않아요 (SRI). FB_VER를 바꾸면 해시도 새로 넣어야 해요
const FB_SRI = { app: 'sha384-AQ3POAMqIhwS81FrUH95ekxqBZHeP5tG2JfEL3+7GuTtfRLWnrRh32UxwzM+//A9', auth: 'sha384-TnlRYaR4JYz/lpaGuaiU61PjNberSA4vjLjtF+oRC/IkohkJqnWxw5EmDSOt1vA1', firestore: 'sha384-qn4Jh88HhJA8dplNQyGjOh9OGI4izVhrfj/qIFgaKcdgOE06pXqIKGlsCILZcLAC' };
const loadScript = (src, integrity) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; } s.referrerPolicy = 'strict-origin'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
async function initAuth() {
  if (!CFG.firebase) return;
  try {
    for (const m of ['app', 'auth', 'firestore']) await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-${m}-compat.js`, FB_SRI[m]);
    window.firebase.initializeApp(CFG.firebase);
    fb = { auth: window.firebase.auth(), db: window.firebase.firestore() };
    fb.auth.onAuthStateChanged(u => { user = u; authReady = true; if (S.screen === 'intro') intro(); });
  } catch { authReady = true; toast('로그인 서비스를 불러오지 못했어요'); if (S.screen === 'intro') intro(); }
}
const authMsg = e => ({ 'auth/invalid-email': '이메일 주소를 확인해 주세요', 'auth/email-already-in-use': '이미 가입된 이메일이에요. 로그인해 주세요',
  'auth/weak-password': '비밀번호는 6자 이상으로 해 주세요', 'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않아요',
  'auth/popup-closed-by-user': '로그인 창이 닫혔어요' }[e?.code] || '로그인하지 못했어요');
function loginPanel() {
  return `<div class="login" id="login">
      <button class="btn" id="g">Google로 시작하기</button>
      <div class="or">또는 이메일로</div>
      <input id="em" type="email" autocomplete="email" placeholder="이메일" aria-label="이메일">
      <input id="pw" type="password" autocomplete="current-password" placeholder="비밀번호 (6자 이상)" aria-label="비밀번호">
      <div class="lrow"><button class="btn blue" id="signin">로그인</button><button class="btn ghostb" id="signup">회원가입</button></div>
      <small class="muted">가입하면 내 결과 기록이 계정에 저장돼요.</small>
    </div>`;
}
function bindLogin() {
  const run = async f => { try { await f(); } catch (e) { toast(authMsg(e)); } };
  $('g').onclick = () => run(() => fb.auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()));
  $('signin').onclick = () => run(() => fb.auth.signInWithEmailAndPassword($('em').value.trim(), $('pw').value));
  $('signup').onclick = () => run(async () => {
    const r = await fb.auth.createUserWithEmailAndPassword($('em').value.trim(), $('pw').value);
    await fb.db.collection('users').doc(r.user.uid).set({ email: r.user.email, createdAt: window.firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}
async function saveResult(R) {
  if (!fb || !user) return;
  const T = TYPES[R.key], c = COUNTRIES[S.ci];
  try {
    await fb.db.collection('users').doc(user.uid).collection('results').add({
      type: T[0], key: R.key, mbti: R.mbti.code, country: c[0], age: S.age, paid: !!S.paid,
      createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    });
  } catch { /* 기록 저장 실패는 게임 진행을 막지 않아요 */ }
}
async function loadHistory() {
  if (!fb || !user || !$('hist')) return;
  try {
    const q = await fb.db.collection('users').doc(user.uid).collection('results').orderBy('createdAt', 'desc').limit(5).get();
    if (q.empty) return;
    $('hist').innerHTML = '<h2 class="hand" style="font-size:30px">지난 인생들</h2>' + q.docs.map(d => { const v = d.data();
      return `<div class="hrow"><b>${esc(v.type)}</b><span class="muted">${esc(v.country)} · ${Number(v.age) || 0}년</span></div>`; }).join('');
  } catch { /* 기록이 없어도 괜찮아요 */ }
}

// ── 처음 화면 ─────────────────────────────────────────
// 친구가 보낸 결과 링크(#t-유형키)면 그 유형을 첫 화면에 보여 줘요. 형식이 맞는 유형 키만 받아요
function sharedHTML() {
  const m = /^#t-([01]{5})(?:&n=([^&]{0,90}))?(?:&a=(\d{0,3}))?$/.exec(location.hash || ''), k = m && TYPES[m[1]] ? m[1] : '';
  if (!k) return '';
  let nm = ''; try { nm = cleanText(decodeURIComponent(m[2] || ''), 10); } catch { nm = ''; }
  if (BAD_WORDS.test(nm)) nm = '';
  const age = parseInt(m[3], 10), T = TYPES[k];
  const who = nm ? `${esc(nm)}${age >= 5 && age <= 110 ? `(${age}세)` : ''}님의 LIFE TYPE` : '친구가 보낸 LIFE TYPE';
  return `<div class="shared" style="--tc:${TYPE_COLORS[k]}"><img src="${typeImg(k)}" alt=""><div><small>${who}</small><b>${TYPE_ART[k][1]} ${T[0]}</b><span>${T[1]}</span>
    <p class="sh-desc">${T[2]}</p><p class="sh-desc">✨ ${T[3]}</p><span class="muted">나는 어떤 인생을 살게 될까? 아래에서 태어나 보세요</span></div></div>`;
}
function intro() {
  stop();
  app.innerHTML = `
    <div class="hero-wrap"><img class="hero" id="hero" src="${typeImg(heroKey || (heroKey = randKey()))}" alt="${heroAlt()}"><span class="hero-tag" id="herotag">${heroTag()}</span></div>
    <section class="band intro-band">${strands(40)}
      <div class="giant" aria-hidden="true">LIFE TYPE</div>
      <div class="wrap">
        <div class="vlinks"><span class="v2badge">v4 · LIFE TYPE 32</span>${PROG.lives ? `<span class="v2badge soft">인생 ${PROG.lives}회차까지 · 찾은 성향 ${foundN()} / ${typeTotal()}</span> <button class="ghost sm" id="progreset">기록 지우기</button>` : ''}</div>
        ${sharedHTML()}
        ${hofIntroHTML()}
        <h1>오늘 태어나는 ${BIRTHS_PER_DAY.toLocaleString('ko-KR')}명 중 한 명, 그게 나야</h1>
        <p>어느 나라, 어떤 집에서 태어날지는 아무도 몰라요. 인생의 고비마다 고른 선택이 쌓여 <b>내가 어떤 사람인지</b> 알려주고,
          내 사진으로 <b>나만의 LIFE TYPE 포스터</b>를 만들어 줘요.</p>
        ${CFG.firebase && !user ? (authReady ? loginPanel() : '<p class="muted">로그인 확인 중…</p>') : `
        ${user ? `<div class="acct"><span>${esc(user.displayName || user.email || '')}</span><button class="ghost" id="logout">로그아웃</button></div>` : ''}
        <div class="form">
          <div class="sexsel" role="radiogroup" aria-label="성별">
            ${[['f', '여자'], ['m', '남자']].map(([v, t]) => `<button role="radio" data-s="${v}" aria-checked="${S.sex === v}">${t}</button>`).join('')}
          </div>
          <div class="frow">
            <label class="photo ${S.photo ? 'has' : ''}" id="ph" style="${S.photo ? `background-image:url(${S.photo})` : ''}">
              <input type="file" id="file" accept="image/*" aria-label="내 사진">${S.photo ? '' : '＋<br>내 사진'}
            </label>
            <div class="fields">
              <input id="nm" maxlength="12" placeholder="이름 (예: 김민지)" value="${esc(S.name)}" aria-label="이름">
              <input id="myage" type="number" inputmode="numeric" min="5" max="110" placeholder="지금 내 나이 (예: 27)" value="${S.myAge || ''}" aria-label="지금 내 나이">
            </div>
          </div>
          ${AIGEN.enabled() ? `<label class="aiok"><input type="checkbox" id="aiok" ${S.aiok ? 'checked' : ''}><span><b>내 사진으로 AI 인생 앨범 만들기</b><small>체크하면 줄인 사진이 AI 그림 서비스(fal.ai · Meta Muse Image 2)로 보내져 내 얼굴을 닮은 장면 그림을 만드는 데만 쓰이고, 어디에도 저장되지 않아요. 체크하지 않으면 사진은 이 기기 밖으로 나가지 않고 얼굴 없이 그려요.</small></span></label>` : ''}
          <button class="btn blue go" id="go">태어나기 <span aria-hidden="true">→</span></button>
          <small class="hint">포스터에는 성을 빼고 이름만 영문으로 들어가요 · 나이는 인생 그래프에 '지금 나'를 표시하는 데 써요 · 사진은 위에 동의할 때만 AI 그림에 쓰이고, 그 밖에는 이 기기 안에서만 쓰여요</small>
        </div>
        <div id="hist" class="hist"></div>`}
      </div>
    </section>`;
  if (CFG.firebase && !user) { if (authReady && fb) bindLogin(); return; }
  if (user) { $('logout').onclick = () => fb.auth.signOut(); loadHistory(); }
  $('nm').oninput = e => {
    S.name = e.target.value;
    save();
  };
  $('file').onchange = e => { const f = e.target.files[0]; if (f) loadPhoto(f); };
  if ($('aiok')) $('aiok').onchange = e => { S.aiok = e.target.checked; save(); };
  hofIntroBind();
  if ($('progreset')) $('progreset').onclick = () => { progReset(); toast('인생 회차와 찾은 성향 기록을 지웠어요'); intro(); };
  $('myage').oninput = e => { const v = parseInt(e.target.value, 10); S.myAge = v >= 5 && v <= 110 ? v : null; save(); };
  $('go').onclick = () => {
    if (!S.myAge) { toast('지금 나이를 입력해 주세요 (5–110세)'); $('myage').focus(); return; }
    born();
  };
  document.querySelectorAll('.sexsel [data-s]').forEach(b => b.onclick = () => {
    if (S.sex === b.dataset.s) return;
    S.sex = b.dataset.s; save();
    document.querySelectorAll('.sexsel [data-s]').forEach(x => x.setAttribute('aria-checked', x === b));
    heroKey = randKey(heroKey);
    const h = $('hero'), next = typeImg(heroKey);
    h.classList.add('fade');
    const im = new Image();
    im.onload = im.onerror = () => { h.src = next; h.alt = heroAlt(); $('herotag').textContent = heroTag(); h.classList.remove('fade'); };
    im.src = next;
  });
}
function heroTag() { const a = TYPE_ART[heroKey]; return `${a[1]} ${TYPES[heroKey][0]}`; }
function heroAlt() { const a = TYPE_ART[heroKey]; return `${a[2]}${josa(a[2], '을', '를')} 든 ${S.sex === 'm' ? '남자' : '여자'} 캐릭터가 LIFE TYPE 글자 앞에 서 있는 일러스트 · ${TYPES[heroKey][0]}`; }

function loadPhoto(file, done) {
  // 그림 파일만, 20MB 이하만 받아요. 받은 사진은 다시 그려 저장해서 촬영 위치 같은 사진 속 정보가 남지 않아요
  if (!file || !/^image\/(jpeg|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.type) || file.size > 20 * 1024 * 1024) { toast('사진 파일(JPG·PNG·WEBP, 20MB 이하)만 올릴 수 있어요'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1000 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    S.photo = c.toDataURL('image/jpeg', .85); avatarCv = null;
    URL.revokeObjectURL(url);
    const ph = $('ph');
    if (ph) { ph.classList.add('has'); ph.style.backgroundImage = `url(${S.photo})`; ph.childNodes.forEach(n => { if (n.nodeType === 3 || n.tagName === 'BR') n.remove(); }); }
    save();
    if (done) done();
  };
  img.onerror = () => toast('사진을 읽을 수 없어요');
  img.src = url;
}

// ── 이번 판 질문 고르기 ────────────────────────────────
// 단계마다 질문을 무작위로 뽑고, 성향 축 9개(도전·함께·계획·성취·단단 + E/I·S/N·T/F·J/P)가
// 모두 MIN_COVER개 이상 질문에서 갈리도록 다시 뽑아요
function coverage(plan) {
  const n = {};
  plan.forEach(({ q }) => {
    const o = Q[q][2];
    for (const x of 'abcde') { const v = o.map(p => p[1][x] || 0); if (Math.max(...v) !== Math.min(...v)) n[x] = (n[x] || 0) + 1; }
    MBTI_AXES.forEach(([A, B]) => { const v = o.map(p => (p[2].includes(A) ? 1 : 0) - (p[2].includes(B) ? 1 : 0)); if (Math.max(...v) !== Math.min(...v)) n[A] = (n[A] || 0) + 1; });
  });
  return Math.min(...['a', 'b', 'c', 'd', 'e', 'E', 'S', 'T', 'J'].map(k => n[k] || 0));
}
function makePlan() {
  let best = null, bs = -1;
  for (let t = 0; t < 400 && bs < MIN_COVER; t++) {
    const plan = [];
    PLAN_COUNT.forEach((cnt, st) => {
      const ids = shuffle(Q.map((q, i) => q[0] === st ? i : -1).filter(i => i >= 0)).slice(0, cnt);
      const [lo, hi] = STAGE_AGES[st], ages = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, ids.length).sort((x, y) => x - y);
      ids.forEach((q, i) => plan.push({ q, age: ages[i] }));
    });
    const sc = coverage(plan);
    if (sc > bs) { bs = sc; best = plan; }
  }
  return best;
}

// ── 탄생 ─────────────────────────────────────────────
function born() {
  const ci = weighted(COUNTRIES.map(c => c[1]));
  const c = COUNTRIES[ci];
  const fi = weighted(FAMILY_ODDS[c[3]]);
  const gender = S.sex === 'm' ? '남자아이' : '여자아이';
  const childRisk = c[2] < 60 ? .05 : c[2] < 70 ? .025 : c[2] < 76 ? .01 : .003;
  const deathAge = Math.random() < childRisk ? 1 + rnd(4) : Math.round(Math.max(12, Math.min(106, c[2] + 3 + gauss() * 11)));
  const st = { h: 70 + rnd(20), j: 60, m: FAMILY[fi][1], r: 55 };
  const sib = weighted([3, 4, 2, 1]);
  AIGEN.clear();
  S = { ...S, screen: 'birth', ci, fi, gender, deathAge, age: 0, speed: 1, paused: false, st, ans: [], log: [], hist: [[0, st.h, st.j, st.m, st.r]], paid: false,
    plan: makePlan(), album: [],
    won: 0, wh: [[0, 0]], job: null, jobAge: 19 + rnd(6) + (fi === 2 ? 1 : 0), retire: 58 + rnd(8), earned: 0, trades: [], biz: null, bizLog: [], career: [],
    sk: {}, net: { fr: 1 + rnd(3), fam: 2 + sib, partner: '', kids: 0, single: false }, joy: 0, evq: [], evDone: {}, dating: false, lifeNo: 0, newFound: false, justCompleted: false, hofDone: false };
  save();
  birthScreen(true);
}

function birthScreen(animate) {
  stop();
  const c = COUNTRIES[S.ci];
  app.innerHTML = `
    <section class="band birth">${strands(45)}
      <div class="giant" aria-hidden="true">HELLO</div>
      <div class="wrap">
        <div class="hand">${nameOf()}${josa(nameOf(), '은', '는')} 지금 막 태어났어요</div>
        <div class="slot" id="slot">${animate ? '' : c[0]}</div>
        <div class="facts" id="facts" style="${animate ? 'opacity:0' : ''}">
          <div><span>이 나라에서 태어날 확률</span><b>${fmtPct(pct(c))}</b></div>
          <div><span>오늘 이 나라에서 함께 태어난 아기</span><b>약 ${Math.round(BIRTHS_PER_DAY * pct(c) / 100).toLocaleString('ko-KR')}명</b></div>
          <div><span>성별</span><b>${S.gender}</b></div>
          <div><span>가정 형편</span><b>${FAMILY[S.fi][0]}</b></div>
          <div><span>이 나라의 기대수명</span><b>${c[2]}세</b></div>
        </div>
        <button class="btn blue" id="live" style="${animate ? 'visibility:hidden' : ''}">인생 시작하기</button>
        <p class="note">나라별 비율과 기대수명은 공개 통계를 반올림한 근사값이에요. 이 게임은 지어낸 이야기이고 예측이 아니에요.</p>
      </div>
    </section>`;
  $('live').onclick = () => { S.screen = 'life'; S.log = [[0, `${c[0]}의 ${FAMILY[S.fi][0]}에서 ${S.gender}로 태어났다`, null, false]]; save(); life(); };
  if (!animate) return;
  let n = 0;
  const roll = () => {
    $('slot').textContent = COUNTRIES[rnd(COUNTRIES.length)][0];
    if (++n < 18) setTimeout(roll, 50 + n * 9);
    else { $('slot').textContent = c[0]; $('facts').style.cssText = 'opacity:1;transition:opacity .6s'; $('live').style.visibility = 'visible'; }
  };
  roll();
}

// ── 인생 ─────────────────────────────────────────────
const STAT_NAMES = { h: '건강', j: '행복', m: '형편', r: '관계' };
function lifeTop() {
  const c = COUNTRIES[S.ci];
  const bars = ['h', 'j', 'm', 'r'].map(k =>
    `<div class="stat"><div class="lb"><span>${STAT_NAMES[k]}</span><span>${Math.round(S.st[k])}</span></div><div class="bar"><i style="width:${S.st[k]}%"></i></div></div>`).join('');
  return `${strands(50)}
    <div class="giant" aria-hidden="true">${S.age}</div>
    <div class="wrap">
      <div class="who">${c[0]}에서 태어난 ${nameOf()}, ${S.age}살</div>
      <span class="stage">${stageName(S.age)}</span>
      <div class="stats">${bars}</div>
      ${lifeChips()}
    </div>`;
}
const skillScore = () => Object.values(S.sk).reduce((a, b) => a + b, 0);
const netScore = () => S.net.fr + S.net.fam;
function lifeChips() {
  const job = S.biz ? `🏪 ${S.biz.n} 사장` : S.job ? `${JOBS[S.job.i][1]} ${JOBS[S.job.i][0]}${S.age >= S.retire ? ' (은퇴)' : ' · ' + RANKS[S.job.rank]}` : S.age < 8 ? '🧸 꼬마' : '🎒 학생';
  const sk = Object.keys(S.sk).length, top = Object.entries(S.sk).sort((a, b) => b[1] - a[1])[0];
  return `<div class="chips">
    <span><small>돈</small><b>💰 ${man(S.won)}</b></span>
    <span><small>행복</small><b>😊 ${Math.round(S.joy)}점</b></span>
    <span><small>진로</small><b>${job}</b></span>
    <span><small>기술 ${skillScore()}점</small><b>🛠 ${sk ? `${top[0]} Lv${top[1]}${sk > 1 ? ` 외 ${sk - 1}개` : ''}` : '아직 없음'}</b></span>
    <span><small>인맥 ${netScore()}명</small><b>👥 친구 ${S.net.fr} · 가족 ${S.net.fam}</b></span>
  </div>`;
}
function feedItem([age, text, delta, isPick, note, kind]) {
  const d = delta ? Object.entries(delta).filter(([, v]) => v).map(([k, v]) => `${STAT_NAMES[k]} ${v > 0 ? '+' : ''}${v}`).join(' · ') : '';
  return `<li class="${isPick ? 'pick' : ''} ${kind || ''}"><span class="y">${age}세</span><span class="t">${esc(text)}${note ? `<small>${esc(note)}</small>` : ''}</span><span class="d">${d}</span></li>`;
}
function life() {
  stop();
  app.innerHTML = `
    <section class="band top" id="top">${lifeTop()}</section>
    <div class="wrap">
      <div class="ctrl" id="ctrl"></div>
      <div class="album" id="album"></div>
      <ul class="feed" id="feed">${S.log.slice().reverse().map(feedItem).join('')}</ul>
    </div>`;
  renderCtrl(); renderAlbum();
  const p = S.plan.find(p => p.age === S.age && !S.ans.some(a => a.q === p.q));
  if (p) ask(p.q, p.age); else run();
}
function renderCtrl() {
  $('ctrl').innerHTML = `
    <button id="pz">${S.paused ? '▶ 계속' : 'Ⅱ 멈춤'}</button>
    ${[1, 2, 4].map(v => `<button data-v="${v}" class="${S.speed === v ? 'on' : ''}">${v}배속</button>`).join('')}
    <span class="muted" style="margin-left:auto">선택 ${S.ans.length}번</span>`;
  $('pz').onclick = () => { S.paused = !S.paused; save(); renderCtrl(); S.paused ? stop() : run(); };
  $('ctrl').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.speed = +b.dataset.v; save(); renderCtrl(); if (!S.paused) run(); });
}
function stop() { clearTimeout(timer); timer = null; }
function run() {
  stop();
  if (S.paused || S.screen !== 'life') return;
  timer = setTimeout(tick, 1100 / S.speed);
}
function addLog(entry) { S.log.push(entry); $('feed').insertAdjacentHTML('afterbegin', feedItem(entry)); }
function applyDelta(dl) { for (const k in dl) S.st[k] = clamp(S.st[k] + dl[k]); }

function tick() {
  S.age++;
  if (S.age > 40) S.st.h = clamp(S.st.h - (S.age > 65 ? 2 : 1));
  S.st.j = clamp(S.st.j + (55 - S.st.j) * .04); S.st.r = clamp(S.st.r + (55 - S.st.r) * .03);
  if (S.st.h < 25) S.deathAge -= .6; else if (S.st.h > 75) S.deathAge += .15;
  if (S.age >= S.deathAge || S.age >= 110) return die();

  const p = S.plan.find(p => p.age === S.age);
  const pool = S.age < 13 ? EV.child : S.age < 20 ? EV.teen : S.age < 40 ? EV.young : S.age < 60 ? EV.mid : EV.old;
  let text, dl = null;
  if (S.age === 1) text = '첫걸음을 뗐다';
  else if (S.age === 7) {
    if (S.fi === 0 && COUNTRIES[S.ci][3] === 0 && Math.random() < .35) { text = '집안일을 돕느라 학교에 가지 못했다'; dl = { j: -3, m: 2 }; }
    else { text = '학교에 들어갔다'; dl = { r: 3, j: 2 }; }
  } else if (Math.random() < .3) text = pick(QUIET);
  else { const e = pick(pool); text = e[0]; dl = { ...e[1] }; if (dl.m && S.fi === 2 && dl.m < 0) dl.m = Math.round(dl.m / 2); if (e[2]) applyExtra(e[2]); }
  if (dl) applyDelta(dl);
  addLog([S.age, text, dl, false]);
  econ().forEach(addLog);
  S.joy += S.st.j / 10;
  evTriggers();
  S.hist.push([S.age, S.st.h, S.st.j, S.st.m, S.st.r]);
  S.wh.push([S.age, Math.round(S.won)]);
  $('top').innerHTML = lifeTop();
  save();
  if (p) return ask(p.q, p.age);
  const ev = dueEvent();
  if (ev) ask(EVQ[ev], S.age); else run();
}

// ── 인생 이벤트 ─────────────────────────────────────────
// 상황이 생기면 몇 년 뒤에 이어지는 선택을 예약해요. 한 인생에 같은 이벤트는 한 번만
function queueEv(id, inYears = 0) {
  if (!EVQ[id] && EVQ[id] !== 0) return;
  if (S.evDone[id] || S.evq.some(e => e.id === id)) return;
  S.evq.push({ id, at: S.age + inYears });
}
function dueEvent() {
  const i = S.evq.findIndex(e => e.at <= S.age);
  if (i < 0) return null;
  const { id } = S.evq.splice(i, 1)[0];
  if (id === 'biz_crisis' && !S.biz) return null;
  if (id === 'love_sulk' && !S.dating) return null;
  S.evDone[id] = true;
  return id;
}
// 해마다 확률로 생기는 일
function evTriggers() {
  const a = S.age;
  if (!S.net.partner && !S.dating && a >= 19 && a <= 30 && Math.random() < .22) queueEv('love_start');
  if (S.job && a < S.retire && a - S.job.start >= 2 && Math.random() < .12) queueEv('boss');
  if (a >= 28 && a <= 50 && Math.random() < .05) queueEv('guarantor');
  if (S.job && a >= 30 && a < S.retire && Math.random() < .06) queueEv('windfall');
  if (a >= 45 && a <= 62 && Math.random() < .06) queueEv('parents');
  if (S.job && a === S.retire + 1) queueEv('retire_life');
}

// 질문 속 {상대}를 성별에 맞게 바꿔요
const fillQ = t => t.replace(/\{상대\}/g, S.sex === 'm' ? '여자' : '남자');
function ask(qi, age) {
  stop();
  const [, text, opts, emo] = Q[qi];
  $('card').innerHTML = `
    ${strands(30, 600, 300)}
    <div class="giant" aria-hidden="true">${age}</div>
    <span class="stage">${emo} ${age}세 · ${stageName(age)}</span>
    <h2>${fillQ(text)}</h2>
    <div class="opts">${opts.map((o, k) => `<button class="opt" data-k="${k}">${fillQ(o[0])}</button>`).join('')}</div>`;
  $('sheet').classList.add('show');
  $('card').querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const k = +b.dataset.k, eff = opts[k][1];
    S.ans = S.ans.filter(a => a.q !== qi).concat({ q: qi, k });
    const dl = { r: (eff.b || 0) * 2, j: 1 - (eff.d || 0), m: (eff.d || 0) * 3 + (eff.a > 0 ? rnd(15) - 6 : 1), h: (eff.d > 0 ? -2 : 1) + (eff.c > 0 ? 1 : 0) };
    applyDelta(dl);
    const note = choiceEffects(qi, k);
    addLog([age, fillQ(opts[k][0]), dl, true, note.text]);
    note.logs.forEach(addLog);
    S.album.push({ age, q: qi, k });
    aiEnqueue(S.album[S.album.length - 1]);
    $('sheet').classList.remove('show');
    $('top').innerHTML = lifeTop();
    renderCtrl(); renderAlbum();
    toast(!AIGEN.enabled() ? '📸 이 장면을 인생 앨범에 담았어요' : S.photo && S.aiok ? '🎨 내 얼굴로 이 장면을 그리기 시작했어요' : '🎨 이 장면을 AI 앨범에 그리기 시작했어요');
    save();
    run();
  });
}

// ── 돈 · 진로 · 기술 · 인맥 ──────────────────────────────
// 금액은 모두 만원 단위. 나라 소득 수준과 집안 형편에 따라 벌이가 달라요
const incomeMult = () => INCOME_MULT[COUNTRIES[S.ci][3]] * (1 + (S.fi - 1) * .15);
function curAxes() {
  const sc = { a: 0, b: 0, c: 0, d: 0, e: 0 };
  S.ans.forEach(({ q, k }) => { const e = Q[q][2][k][1]; for (const x in e) sc[x] += e[x]; });
  return sc;
}
function addSkill(name, n = 1) { const was = S.sk[name] || 0; S.sk[name] = Math.min(5, was + n); return S.sk[name] > was; }
function applyExtra(x) {
  if (x.sk) addSkill(x.sk);
  if (x.fr) S.net.fr = Math.max(0, S.net.fr + x.fr);
  if (x.fam) S.net.fam = Math.max(0, S.net.fam + x.fam);
}
const finLog = (text, kind = 'fin') => [S.age, text, null, false, '', kind];
function setMoney(v) { S.won = v; }

// 선택이 남기는 것: 기술, 친구, 그리고 돈·결혼·사업 같은 큰 사건
// 결과 묶음을 적용하고, 보여 줄 짧은 글을 돌려줘요
function applyRes(r, logs) {
  const parts = [], m = incomeMult();
  if (r.won) { const v = Math.sign(r.won) * nice(Math.abs(r.won) * m); setMoney(S.won + v); parts.push(`💰 ${v > 0 ? '+' : ''}${man(v)}`); }
  if (r.wp && S.won > 0) { const v = Math.round(S.won * r.wp); setMoney(S.won + v); parts.push(`💰 ${v > 0 ? '+' : ''}${man(v)}`); }
  if (r.j) { S.st.j = clamp(S.st.j + r.j); S.joy += r.j; parts.push(`😊 행복 ${r.j > 0 ? '+' : ''}${r.j}`); }
  if (r.h) { S.st.h = clamp(S.st.h + r.h); parts.push(`❤️ 건강 ${r.h > 0 ? '+' : ''}${r.h}`); }
  if (r.fr) { S.net.fr = Math.max(0, S.net.fr + r.fr); parts.push(`👥 친구 ${r.fr > 0 ? '+' : ''}${r.fr}`); }
  if (r.fam) { S.net.fam = Math.max(0, S.net.fam + r.fam); parts.push(`🏠 가족 +${r.fam}`); }
  for (const n of [].concat(r.sk || [])) if (addSkill(n)) parts.push(`🛠 ${n} Lv${S.sk[n]}`);
  if (r.biz && S.biz) { S.biz.rev *= r.biz; parts.push(`🏪 매출 ${r.biz >= 1 ? '+' : ''}${Math.round((r.biz - 1) * 100)}%`); }
  if (r.job && S.job) { S.job.sal *= r.job; parts.push(`💼 연봉 ${r.job >= 1 ? '+' : ''}${Math.round((r.job - 1) * 100)}%`); }
  if (r.love > 0) S.marryBoost = (S.marryBoost || 0) + r.love;
  if (r.love === -1) { S.dating = false; S.marryBoost = 0; }
  if (r.inv) logs.push(invest(r.inv, true));
  if (r.startBiz) { const l = startBiz(true); if (l) logs.push(l); }
  if (r.endBiz && S.biz) { S.bizLog.push([S.age, `${S.biz.n} 폐업`]); S.career.push([S.age, '사업 정리']); S.biz = null; }
  return parts;
}
// 일반 질문의 보기도 성향 축에 따라 네 가지 자원이 다르게 쌓여요
// 계획·성취 → 돈과 기술, 함께 → 인맥, 여유·섬세 → 행복, 도전 → 돈이 크게 오르거나 내려요
function axisRes(eff, age) {
  const r = {}, adult = age >= 18;
  if (adult) {
    let w = 0;
    if (eff.c > 0) w += eff.c * 35;
    if (eff.d > 0) w += eff.d * 45;
    if (eff.d < 0) w += eff.d * 15;
    if (eff.a > 0) w += eff.a * 40 * (Math.random() < .45 ? -1 : 1.6);
    if (Math.abs(w) >= 10) r.won = Math.round(w);
  }
  const j = (eff.d < 0 ? -eff.d * 2 : 0) + (eff.b > 0 ? 1 : 0) + (eff.e < 0 ? -eff.e : 0) - (eff.d > 0 ? 1 : 0);
  if (j) r.j = j;
  if (eff.b > 0) r.fr = eff.b;
  const main = Object.entries(eff).filter(([x]) => SKILL_BY_AXIS[x]).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]))[0];
  if (main && !(main[0] === 'd' && main[1] < 0)) r.sk = pick(SKILL_BY_AXIS[main[0]][main[1] > 0 ? 0 : 1]);
  return r;
}
function choiceEffects(qi, k) {
  const [, , , tag] = Q[qi][2][k], eff = Q[qi][2][k][1], logs = [];
  const parts = Q[qi][0] === 9 ? [] : applyRes(axisRes(eff, S.age), logs);
  if (tag?.out) {
    const o = tag.out[weighted(tag.out.map(x => x[0]))];
    const p2 = applyRes(o[2], logs);
    logs.unshift(finLog(`${Q[qi][3]} ${fillQ(o[1])}`, 'ev'));
    parts.push(...p2);
    const nx = EV_NEXT[Object.keys(EVQ).find(id => EVQ[id] === qi)];
    if (nx && o[2].love !== -1 && (nx[0] !== 'biz_crisis' || S.biz)) queueEv(nx[0], nx[1]);
    if (Object.keys(EVQ).find(id => EVQ[id] === qi) === 'love_start') S.dating = true;
  }
  if (tag && !tag.out) {
    const m = incomeMult();
    if (tag.save && S.won > 0) { const amt = nice(S.won * .3 + 100 * m), back = Math.round(amt * (1.08 + Math.random() * .06)); setMoney(S.won - amt + back); logs.push(finLog(`🐷 ${man(amt)}을 적금에 넣었다 → 만기에 ${man(back)}을 받았다`)); addSkill('재무 관리'); }
    if (tag.inv) logs.push(invest('stock', true));
    if (tag.biz) { const l = startBiz(true); if (l) logs.push(l); }
    if (tag.home) logs.push(invest('home', true));
    if (tag.marry && !S.net.partner) S.marryBoost = .25;
    if (tag.single) S.net.single = true;
    if (tag.jump && S.job) { const up = 1.15 + Math.random() * .2; S.job.sal *= up; S.career.push([S.age, '이직']); logs.push(finLog(`💼 더 좋은 조건으로 옮겼다 · 연봉 ${man(S.job.sal * m)} (+${Math.round((up - 1) * 100)}%)`, 'job')); }
    if (tag.lend) { const amt = nice(Math.max(50, S.won * .1)); if (Math.random() < .6) { logs.push(finLog(`🤝 친구에게 ${man(amt)}을 빌려줬고, 1년 뒤 고맙다며 돌려받았다`)); S.net.fr += 1; } else { setMoney(S.won - amt); logs.push(finLog(`💸 친구에게 빌려준 ${man(amt)}을 끝내 돌려받지 못했다`)); S.net.fr = Math.max(0, S.net.fr - 1); } }
    if (tag.spend) { const amt = nice(Math.max(30 * m, S.won * .08)); setMoney(S.won - amt); logs.push(finLog(`🧳 ${man(amt)}을 여행과 경험에 썼다. 돈보다 추억이 남았다`)); }
  }
  return { text: parts.join(' · '), logs };
}

// 투자: 성향이 도전 쪽일수록 변동이 커요
function invest(kind, chosen) {
  const m = incomeMult(), ax = curAxes(), bold = ax.a > 0;
  const base = Math.max(100 * m, S.won * (chosen ? .35 : .15 + Math.random() * .2));
  const amt = nice(kind === 'home' ? Math.max(base, S.won * .6) : base);
  const outcomes = {
    stock: [[.08 + (bold ? .04 : 0), 2.2, 4], [.37, 1.15, 1.8], [.2, .92, 1.1], [.25, .5, .85], [.1, .2, .5]],
    coin: [[.12, 3, 8], [.2, 1.3, 2.5], [.18, .7, 1.2], [.5, .05, .5]],
    home: [[.15, 1.6, 2.4], [.55, 1.1, 1.6], [.2, .9, 1.1], [.1, .65, .9]],
  }[kind];
  const o = outcomes[weighted(outcomes.map(x => x[0]))], k = o[1] + Math.random() * (o[2] - o[1]);
  const res = Math.round(amt * k), diff = res - amt;
  const loan = S.won < amt;   // 모자란 돈은 대출로 (손해를 보면 빚이 남아요)
  setMoney(S.won + diff);
  S.trades.push([S.age, kind, amt, res]);
  addSkill('투자');
  const pctTxt = `${diff >= 0 ? '+' : ''}${Math.round((k - 1) * 100)}%`;
  const label = { stock: '주식', coin: '코인', home: '집' }[kind];
  const icon = diff >= 0 ? '📈' : '📉';
  const story = kind === 'home'
    ? `🏠 ${man(amt)}${loan ? '(대출 포함)' : ''}으로 집을 샀다 → 몇 년 뒤 시세 ${man(res)} (${pctTxt})`
    : `${icon} ${man(amt)}으로 ${label}에 투자했다 → ${k >= 2 ? '대박! ' : k < .6 ? '폭락… ' : ''}${man(res)}이 되었다 (${pctTxt})`;
  S.st.j = clamp(S.st.j + (diff > 0 ? 3 : -4));
  return finLog(story);
}
function startBiz(chosen) {
  if (S.biz || S.age < 20) return null;
  const m = incomeMult(), cap = nice(Math.max(500 * m, S.won * .5));
  S.biz = { n: pick(BIZ), cap, rev: cap * (1.2 + Math.random()), y: 0, shops: 1, peak: 0 };
  setMoney(S.won - cap);
  S.bizLog.push([S.age, `${S.biz.n} 창업`]);
  S.career.push([S.age, `${S.biz.n} 사장`]);
  addSkill('창업'); addSkill('리더십'); queueEv('biz_partner');
  return finLog(`🏪 ${man(cap)}${chosen ? '을 모아' : '으로'} ${S.biz.n}${josa(S.biz.n, '을', '를')} 차렸다`, 'biz');
}
function bizYear() {
  const b = S.biz, ax = curAxes();
  b.y++;
  const r = Math.random() + (ax.c > 0 ? .05 : 0) + (S.sk['기획'] || 0) * .01 + (b.y > 3 ? .04 : 0);
  if (r < .1 + (b.y < 3 ? .06 : 0)) {
    S.bizLog.push([S.age, `${b.n} 폐업`]); S.career.push([S.age, '사업 정리']); S.biz = null; S.st.j = clamp(S.st.j - 8);
    return finLog(`🥀 ${b.n}${josa(b.n, '이', '가')} 문을 닫았다. 투자금 ${man(b.cap)}을 잃었다`, 'biz');
  }
  if (r < .3) { const loss = Math.round(b.rev * .12); setMoney(S.won - loss); return b.y % 2 ? finLog(`😓 ${b.n} 매출이 줄어 ${man(loss)} 적자를 봤다`, 'biz') : null; }
  if (r < .9 || b.rev > 500000 * incomeMult()) { const prof = Math.round(b.rev * (.12 + Math.random() * .1)); setMoney(S.won + prof); b.rev *= 1.05; return b.y % 3 === 0 ? finLog(`🏪 ${b.n} ${b.y}년차 · 연 매출 ${man(b.rev)}, 순이익 ${man(prof)}`, 'biz') : null; }
  b.shops++; const add = Math.round(b.cap * .5); setMoney(S.won - add); b.cap += add; b.rev *= 1.4;
  const prof = Math.round(b.rev * .2); setMoney(S.won + prof); b.peak = Math.max(b.peak, b.rev);
  S.bizLog.push([S.age, `${b.n} ${b.shops}호점`]);
  S.st.j = clamp(S.st.j + 5);
  return finLog(`🚀 ${b.n} 사업을 확장해 ${b.shops}호점을 열었다 · 연 매출 ${man(b.rev)}, 올해 순이익 ${man(prof)}`, 'biz');
}
function pickJob() {
  const ax = curAxes(), sg = v => v > 0 ? 1 : v < 0 ? -1 : 0;
  const sc = JOBS.map((j, i) => [i, Object.entries(j[5]).reduce((s, [x, w]) => s + w * sg(ax[x]), 0) + j[4].reduce((s, n) => s + (S.sk[n] || 0) * .4, 0) + Math.random() * 2.2]);
  return sc.sort((p, q) => q[1] - p[1])[0][0];
}

// 해마다: 월급, 승진, 사업, 투자, 결혼, 아이
function econ() {
  const out = [], m = incomeMult(), ax = curAxes();
  if (S.age >= 14 && S.age < S.jobAge && Math.random() < .25) { const v = nice(60 * m + rnd(80) * m); setMoney(S.won + v); out.push(finLog(`🧃 아르바이트로 ${man(v)}을 모았다`)); addSkill(pick(['말하기', '임기응변', '요리'])); }
  if (!S.job && S.age === S.jobAge) {
    const i = pickJob(), j = JOBS[i];
    S.job = { i, sal: j[2] * (.9 + Math.random() * .25), rank: 0, start: S.age };
    j[4].forEach(n => addSkill(n));
    S.career.push([S.age, j[0]]);
    out.push(finLog(`${j[1]} ${j[0]}로 첫 출근했다 · 첫 연봉 ${man(S.job.sal * m)}`, 'job'));
    if (JOBS[i][0] === '스타트업 창업가') { const l = startBiz(false); if (l) out.push(l); }
  }
  if (S.job && S.age < S.retire) {
    const j = JOBS[S.job.i], inc = S.job.sal * m;
    const spend = .58 + (ax.d < 0 ? .08 : 0) - (ax.c > 0 ? .07 : 0) + S.net.kids * .05;
    setMoney(S.won + inc * (1 - spend)); S.earned += inc;
    S.job.sal *= 1 + j[3] * (.6 + Math.random() * .8);
    if (Math.random() < .3) addSkill(pick(j[4]));
    S.job.sal = Math.min(S.job.sal, j[2] * 3.2);
    const yrs = S.age - S.job.start;
    if (yrs && yrs % (4 + (ax.d > 0 ? 0 : 1)) === 0 && S.job.rank < RANKS.length - 1 && Math.random() < .75) {
      S.job.rank++; S.job.sal *= 1.12;
      out.push(finLog(`🎉 ${RANKS[S.job.rank]}${josa(RANKS[S.job.rank], '으로', '로')} 승진했다 · 연봉 ${man(S.job.sal * m)}`, 'job'));
      S.st.j = clamp(S.st.j + 3);
    }
  } else if (S.job && S.age === S.retire) {
    out.push(finLog(`🎊 ${S.age - S.job.start}년 일한 ${JOBS[S.job.i][0]} 일을 마치고 은퇴했다`, 'job'));
    S.career.push([S.age, '은퇴']);
  } else if (S.job && S.age > S.retire) {
    const pension = S.job.sal * m * .3, cost = S.job.sal * m * .38 + (S.age > 70 ? 150 * m : 0);
    setMoney(S.won + pension - cost);
  }
  if (S.biz) { const l = bizYear(); if (l) out.push(l); }
  // 결혼 · 아이
  if (!S.net.partner && S.age >= 24 && S.age <= 45) {
    const ch = (S.net.single ? .02 : .07) + (ax.b > 0 ? .04 : 0) + (S.marryBoost || 0);
    if (Math.random() < ch) {
      const who = pick(['동호회에서 만난 사람', '대학 동기', '소개팅 상대', '오랜 친구', '여행지에서 만난 사람', '직장 동료']);
      const cost = nice(Math.max(300 * m, S.won * .15));
      S.net.partner = who; S.net.fam += 1; S.marryBoost = 0; S.dating = false; setMoney(S.won - cost); queueEv('chores', 1);
      out.push(finLog(`💍 ${who}${josa(who, '과', '와')} 결혼했다 · 결혼 비용 ${man(cost)}`, 'net'));
      S.st.j = clamp(S.st.j + 6);
    }
  }
  if (S.net.partner && S.age >= 26 && S.age <= 43 && S.net.kids < 3 && Math.random() < .13) {
    S.net.kids++; S.net.fam++; if (S.net.kids === 1) { queueEv('kid_tv', 4 + rnd(3)); queueEv('kid_teen', 14); }
    out.push(finLog(`👶 ${S.net.kids === 1 ? '첫' : S.net.kids === 2 ? '둘째' : '셋째'} 아이가 태어났다`, 'net'));
    S.st.j = clamp(S.st.j + 6);
  }
  // 돈과 관련된 사건
  if (S.age >= 21 && Math.random() < .2) {
    const rich = S.won > 3000 * m;
    const ws = [3 + (ax.a > 0 ? 3 : 0), 1 + (ax.a > 0 ? 2 : 0) + (ax.c < 0 ? 1 : 0), rich ? 2 + (ax.a < 0 ? 2 : 0) : 0,
      2 + (ax.a < 0 ? 2 : 0) + (ax.c > 0 ? 2 : 0), !S.biz && S.age >= 25 && S.age <= 55 && S.won > 800 * m ? 1 + (ax.a > 0 ? 2 : 0) + (ax.d > 0 ? 1 : 0) : 0, .7, .5];
    const t = weighted(ws);
    if (t === 0) out.push(invest('stock'));
    else if (t === 1) out.push(invest('coin'));
    else if (t === 2) out.push(invest('home'));
    else if (t === 3 && S.won > 0) { const amt = nice(S.won * .25 + 50 * m), back = Math.round(amt * 1.12); setMoney(S.won - amt + back); out.push(finLog(`🐷 3년 적금이 만기됐다 · ${man(amt)} → ${man(back)}`)); addSkill('재무 관리'); }
    else if (t === 4) { const l = startBiz(false); if (l) out.push(l); }
    else if (t === 5 && S.won > 100) { const loss = nice(S.won * (.1 + Math.random() * .25)); setMoney(S.won - loss); out.push(finLog(`⚠️ 믿었던 사람의 투자 사기로 ${man(loss)}을 잃었다`)); S.st.j = clamp(S.st.j - 6); S.net.fr = Math.max(0, S.net.fr - 1); }
    else if (t === 6) {
      if (S.age > 45 && S.fi > 0) { const v = nice((S.fi === 2 ? 12000 : 2500) * m * (.5 + Math.random())); setMoney(S.won + v); out.push(finLog(`📜 부모님께 ${man(v)}을 물려받았다`)); }
      else { const v = nice(150 + rnd(2) * 1350); setMoney(S.won + v); out.push(finLog(`🎟️ 복권 ${v > 1000 ? '2' : '4'}등에 당첨됐다! +${man(v)}`)); }
    }
  }
  if (S.age > 70 && Math.random() < .12) S.net.fr = Math.max(0, S.net.fr - 1);
  // 체감 형편은 자산을 따라가요
  if (S.age >= 20) {
    const target = S.won <= 0 ? 25 + Math.max(-15, S.won / (200 * m)) : 40 + 11 * Math.log10(Math.max(1, S.won / m / 100));
    S.st.m = clamp(S.st.m * .7 + target * .3);
  }
  return out;
}

// ── 인생 앨범: 선택한 순간을 장면 그림으로 ────────────────
let avatarCv = null;
async function avatar() {
  if (avatarCv || !S.photo) return avatarCv;
  const img = await loadImg(S.photo);
  const c = document.createElement('canvas'); c.width = c.height = 220;
  cover(c.getContext('2d'), img, 0, 0, 220, 220, .5, .38, 1.6);
  sketch(c, { mix: .45, light: [250, 245, 245], r: 3 });
  return (avatarCv = c);
}
async function drawScene(cv, it) {
  await Promise.all(['200px Anton', '40px "Black Han Sans"'].map(f => document.fonts.load(f).catch(() => 0)));
  const [stage, qtext, opts, emo] = Q[it.q], opt = opts[it.k];
  const W = cv.width = 600, H = cv.height = 600, ctx = cv.getContext('2d');
  // 인생 이벤트(단계 9)는 그때 나이의 단계 색을 써요
  const [c1, c2] = STAGE_COLORS[stage] || STAGE_COLORS[STAGE_AGES.reduce((b, [lo], i) => it.age >= lo ? i : b, 0)];
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 연필 선
  ctx.strokeStyle = 'rgba(56,51,61,.28)'; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = ((i * 97 + it.age * 31) % W), len = H * (.12 + ((i * 37) % 30) / 100), sw = ((i * 53) % 80) - 40;
    ctx.lineWidth = .6 + (i % 3) * .5; ctx.beginPath(); ctx.moveTo(x, -10); ctx.quadraticCurveTo(x + sw, len / 2, x + sw * 1.6, len); ctx.stroke();
  }
  // 큰 나이 숫자
  ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.font = '330px Anton'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(it.age), W - 18, H * .66);
  // 장면 아이콘
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '190px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.fillText(emo, W * .36, H * .38);
  // 고른 쪽 배지
  const main = Object.entries(opt[1]).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]))[0];
  if (main) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W - 70, 70, 46, 0, Math.PI * 2); ctx.fill();
    ctx.font = '52px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillStyle = '#000';
    ctx.fillText(AXIS_BADGE[main[0]][main[1] > 0 ? 0 : 1], W - 70, 74);
  }
  // 내 얼굴 스케치
  const av = await avatar();
  if (av) {
    ctx.save(); ctx.beginPath(); ctx.arc(84, 84, 58, 0, Math.PI * 2); ctx.closePath();
    ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.clip(); ctx.drawImage(av, 26, 26, 116, 116); ctx.restore();
  }
  // 아래 자막
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(24, H - 196, W - 48, 172, 26) : ctx.rect(24, H - 196, W - 48, 172); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#6f6570';
  ctx.font = '24px "Gowun Dodum",sans-serif';
  let cap = `${it.age}세 · ${stageName(it.age)} · ${fillQ(qtext)}`;
  while (ctx.measureText(cap).width > W - 220 && cap.length > 4) cap = cap.slice(0, -2) + '…';
  ctx.fillText(cap, 48, H - 150);
  ctx.fillStyle = '#2f3047'; ctx.font = '38px "Black Han Sans",sans-serif';
  const words = fillQ(opt[0]).split(' '), lines = ['']; 
  words.forEach(w => { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (ctx.measureText(t).width > W - 96 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 48, H - 96 + i * 46));
  ctx.font = '22px Anton'; ctx.fillStyle = '#8ea7de'; ctx.textAlign = 'right';
  ctx.fillText('LIFE TYPE', W - 48, H - 150);
}
function renderAlbum() {
  const el = $('album');
  if (!el) return;
  el.innerHTML = S.album.length ? `<span class="muted">📸 인생 앨범 ${S.album.length}장</span><div class="thumbs">${S.album.map((_, i) => `<button class="thumb" data-i="${i}" aria-label="${S.album[i].age}세 장면 크게 보기"><canvas></canvas></button>`).join('')}</div>` : '';
  el.querySelectorAll('.thumb').forEach(b => { drawScene(b.querySelector('canvas'), S.album[+b.dataset.i]); b.onclick = () => showScene(+b.dataset.i); });
}
function showScene(i) {
  const it = S.album[i], wasPaused = S.paused;
  if (S.screen === 'life') { S.paused = true; stop(); }
  $('card').innerHTML = `<canvas id="scv" class="scene" aria-label="${it.age}세 장면"></canvas>
    <div class="opts"><button class="btn blue" id="ssv">이 장면 저장하기</button><button class="ghost" id="scl">닫기</button></div>`;
  drawScene($('scv'), it);
  $('sheet').classList.add('show');
  $('ssv').onclick = () => $('scv').toBlob(b => savePNG(b, `lifetype-${it.age}.png`), 'image/png');
  $('scl').onclick = () => { $('sheet').classList.remove('show'); if (S.screen === 'life') { S.paused = wasPaused; renderCtrl(); run(); } };
}
async function savePNG(blob, filename) {
  const dl = await window.claude?.use?.('downloads');
  if (dl) { try { await dl.save({ filename, data: blob }); toast('저장했어요'); } catch (e) { if (e?.code !== 'declined') toast('여기서는 저장할 수 없어요'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function die() {
  stop();
  S.screen = 'result';
  addLog([S.age, '눈을 감았다', null, true]);
  save();
  setTimeout(result, 1200);
}

// ── 결과 계산 ─────────────────────────────────────────
function analyze() {
  const sc = { a: 0, b: 0, c: 0, d: 0, e: 0 }, mx = { a: 0, b: 0, c: 0, d: 0, e: 0 };
  S.ans.forEach(({ q, k }) => {
    const opts = Q[q][2];
    for (const ax in sc) mx[ax] += Math.max(...opts.map(o => Math.abs(o[1][ax] || 0)));
    for (const ax in opts[k][1]) sc[ax] += opts[k][1][ax];
  });
  // 동점이면 가장 최근에 그 축을 움직인 선택을 따라가요
  const lastSign = x => { for (let i = S.ans.length - 1; i >= 0; i--) { const v = Q[S.ans[i].q][2][S.ans[i].k][1][x]; if (v) return v; } return 1; };
  for (const x in sc) if (sc[x] === 0) sc[x] = lastSign(x) > 0 ? 0 : -0.001;
  const key = ['a', 'b', 'c', 'd', 'e'].map(x => sc[x] >= 0 ? 1 : 0).join('');
  const lean = x => mx[x] ? Math.round(50 + Math.abs(sc[x]) / mx[x] * 50) : 50;
  const events = S.log.filter(l => l[2]);
  const score = d => Object.values(d).reduce((a, b) => a + b, 0);
  const best = events.reduce((b, l) => (!b || (l[2].j || 0) + (l[2].r || 0) / 2 > (b[2].j || 0) + (b[2].r || 0) / 2 ? l : b), null);
  const worst = events.reduce((b, l) => (!b || score(l[2]) < score(b[2]) ? l : b), null);
  let prime = null;
  for (let i = 0; i < S.hist.length; i++) {
    const win = S.hist.filter(h => h[0] >= S.hist[i][0] && h[0] < S.hist[i][0] + 10);
    if (win.length < 5) break;
    const avg = win.reduce((s, h) => s + h[2], 0) / win.length;
    if (!prime || avg > prime[1]) prime = [S.hist[i][0], avg];
  }
  return { sc, mx, key, lean, best, worst, prime, mbti: mbti(), enough: S.ans.length >= 4 };
}

// MBTI 스타일 추정
// 1) 질문마다 고른 보기가 그 질문 보기들의 평균에서 어느 쪽으로 벗어났는지(편차)를 더해요 → 보기 구성 때문에 생기는 쏠림을 없애요
// 2) 선호 명확도 = |편차 합| ÷ 가능한 최대 편차. 공식 MBTI의 선호 명확도처럼 '얼마나 일관되게 한쪽을 골랐나'이지 능력의 크기가 아니에요
// 3) 일관성 = 그 축이 갈린 문항 중 최종 방향과 같은 쪽을 고른 비율, 근거 = 방향을 가장 크게 움직인 선택
const CLARITY = [[.2, '약간'], [.45, '보통'], [.7, '분명'], [2, '매우 분명']];
function mbti() {
  const ageOf = q => (S.album.find(a => a.q === q) || S.plan?.find(p => p.q === q) || {}).age;
  const axes = MBTI_AXES.map(([A, B, an, bn]) => {
    let d = 0, mx = 0, last = 0;
    const items = [];
    S.ans.forEach(({ q, k }) => {
      const v = Q[q][2].map(([, , o]) => (o.includes(A) ? 1 : 0) - (o.includes(B) ? 1 : 0));
      const mean = v.reduce((x, y) => x + y, 0) / v.length, m = Math.max(...v.map(x => Math.abs(x - mean)));
      if (!m) return;
      const dev = v[k] - mean;
      d += dev; mx += m;
      if (dev) last = dev;
      items.push({ q, k, dev, age: ageOf(q), text: fillQ(Q[q][2][k][0]) });
    });
    const first = d > 0 || (d === 0 && last >= 0), sg = first ? 1 : -1;
    const ci = mx ? Math.abs(d) / mx : 0, p = Math.round(50 + ci * 50);
    const moved = items.filter(it => it.dev), agree = moved.filter(it => Math.sign(it.dev) === sg).length;
    const cons = moved.length ? agree / moved.length : 0;
    const ev = moved.filter(it => Math.sign(it.dev) === sg).sort((x, y) => Math.abs(y.dev) - Math.abs(x.dev)).slice(0, 2);
    const against = moved.filter(it => Math.sign(it.dev) !== sg).sort((x, y) => Math.abs(y.dev) - Math.abs(x.dev))[0];
    const clarity = CLARITY.find(([t]) => ci < t)[1];
    return { A, B, an, bn, first, p, ci, clarity, n: items.length, moved: moved.length, agree, cons, ev, against };
  });
  const code = axes.map(x => x.first ? x.A : x.B).join('');
  const minN = Math.min(...axes.map(x => x.n)), avgCons = axes.reduce((a, x) => a + x.cons, 0) / 4;
  const rel = minN >= 6 && avgCons >= .7 ? '높음' : minN >= 4 && avgCons >= .55 ? '보통' : '낮음';
  return { code, axes, minN, avgCons, rel, items: S.ans.length };
}

// ── 결과 화면 ─────────────────────────────────────────
function result() {
  stop();
  $('sheet').classList.remove('show');
  const c = COUNTRIES[S.ci], nm = nameOf(), R = analyze();
  countLife(R);
  const T = TYPES[R.key], X = EXTRA[R.key];
  document.documentElement.style.setProperty('--tc', TYPE_COLORS[R.key]);
  const diff = S.age - c[2];
  const head = `
    <section class="band res ${R.enough ? 'has-bg' : ''}">${R.enough ? `
      <div class="res-bg"><img src="${typeImg(R.key)}" alt="${TYPE_ART[R.key][2]}${josa(TYPE_ART[R.key][2], '을', '를')} 든 ${T[0]} 캐릭터 일러스트"></div>` : strands(45)}
      <div class="wrap">
        <div class="res-txt">
          <div class="res-badges"><span class="lifeno">인생 ${S.lifeNo}회차</span>${R.enough ? `<span class="ribbon res-ribbon">★ 나의 LIFE TYPE · ${TYPE_ART[R.key][1]} ${TYPE_ART[R.key][2]}</span>${S.newFound ? '<span class="newfound">✨ 새로 찾은 성향</span>' : ''}` : ''}</div>
          <div class="who">${c[0]}에서 ${S.age}년을 살다 간 ${nm}의 LIFE TYPE은</div>
          <h1 class="giant">${R.enough ? T[0] : '짧은 꿈'}</h1>
          ${R.enough ? `<div class="typechip" style="--tc:${TYPE_COLORS[R.key]}"><span>LIFE TYPE × MBTI</span><b>${T[0]} · ${R.mbti.code}</b></div>
          <div class="kw">${tagsHTML(R.key)}</div>` : ''}
          <div class="sign">${R.enough ? '이게 나야' : '다음 생에서 다시 만나'}</div>
        </div>
      </div>
    </section>`;
  const sum = `
    <div class="sum">
      <div><span class="muted">태어난 곳</span><b>${c[0]}</b><span class="muted">세계 아기 100명 중 ${pct(c) >= 1 ? pct(c).toFixed(1) : pct(c).toFixed(2)}명</span></div>
      <div><span class="muted">살아온 시간</span><b>${S.age}년</b><span class="muted">기대수명보다 ${diff >= 0 ? diff + '년 더' : -diff + '년 덜'}</span></div>
      <div><span class="muted">마지막 행복</span><b>${Math.round(S.st.j)}</b><span class="muted">관계 ${Math.round(S.st.r)} · 형편 ${Math.round(S.st.m)}</span></div>
    </div>
    ${S.age >= 20 ? lifeChips().replace('class="chips"', 'class="chips res-chips"') : ''}`;
  if (!R.enough) {
    app.innerHTML = head + `<div class="wrap">${sum}
      <p>너무 이른 나이에 생을 마쳐 어떤 사람인지 알 수 없었어요. 세상에는 이런 삶도 있어요. 다시 태어나 볼까요?</p>
      <div class="row"><span></span><button class="btn" id="again">다시 태어나기</button></div></div>`;
    $('again').onclick = restart;
    window.scrollTo({ top: 0 });
    return;
  }
  const report = reportHTML(R, T, X);
  app.innerHTML = head + `
    <div class="wrap">
      ${sum}
      <p style="font-size:19px;margin:0"><b>${T[1]}</b></p>
      ${progressHTML()}
      ${allFound() ? endingHTML() : ''}
      ${hofSectionHTML()}
      <section class="sec rshare">
        <h2>내 결과 공유하기</h2>
        <div class="rs">
          <canvas id="rc" width="1080" height="1520" aria-label="${T[0]} 결과 카드"></canvas>
          <div><p style="margin-top:0">내 사진, 이름, 나이와 결과 캐릭터, 해석을 한 장의 카드로 만들었어요. 공유하면 이 카드와 결과 내용이 함께 가요.</p>
            <label class="consent"><input type="checkbox" id="shme" ${S.shareMe === false ? '' : 'checked'}> 내 이름·나이·사진도 함께 보내기</label>
            <div class="share" id="share"></div></div>
        </div>
      </section>
      <div class="lock" id="lockwrap">
        <div class="${S.paid ? '' : 'blur'}" aria-hidden="${S.paid ? 'false' : 'true'}">${report}</div>
        ${S.paid ? '' : `<div class="gate">
          <div class="hand">${nm}의 인생, 끝까지 볼래?</div>
          <p style="margin:0">나만의 LIFE TYPE 포스터 · 성향 분석 · 자산 관리 · 진로와 적성 · 인맥 · 인생 앨범 · 궁합</p>
          <button class="btn blue" id="buy">${won(PRICE)}으로 전체 결과 보기</button>
        </div>`}
      </div>
      <div class="row"><button class="ghost" id="again">↺ 다시 태어나기</button><span class="muted">LIFE TYPE · 인생게임</span></div>
    </div>`;
  window.scrollTo({ top: 0 });
  $('again').onclick = restart;
  if ($('again2')) $('again2').onclick = restart;
  hofMount(R).catch(() => { if ($('hofgrid')) $('hofgrid').innerHTML = '<p class="muted">랭킹을 불러오지 못했어요</p>'; });
  if ($('shme')) $('shme').onchange = e => { S.shareMe = e.target.checked; save(); makeResultCard(R, T).then(() => renderShare(T, R)); };
  makeResultCard(R, T).then(() => renderShare(T, R)).catch(() => toast('결과 카드를 만들지 못했어요'));
  if (S.justCompleted) { S.justCompleted = false; setTimeout(() => $('ending')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 600); }
  if (!S.paid) $('buy').onclick = () => paySheet(R);
  else afterPaid(R, T);
}

// 찾은 성향 진행 막대
function progressHTML() {
  const n = foundN(), t = typeTotal();
  return `<div class="prog"><div class="prog-top"><b>찾은 성향 ${n} / ${t}</b><span class="muted">지금까지 ${PROG.lives}번의 인생</span></div>
    <div class="prog-bar"><i style="width:${Math.round(n / t * 100)}%"></i></div>
    <p class="muted">${n >= t ? '모든 성향을 찾았어요!' : `아직 ${t - n}개의 성향이 숨어 있어요. 다른 선택을 하며 다시 태어나 보세요.`}</p></div>`;
}
// 모든 성향을 찾았을 때의 엔딩
function endingHTML() {
  return `<section class="ending" id="ending">
    <div class="hand">ENDING</div>
    <p class="big">${PROG.lives}회차의 인생을 통해 총 ${typeTotal()}개의 성향을 전부 겪어 보았습니다.</p>
    <p>인생은 정해진 결과가 아닌 당신이 만드는 것.<br><b>당신만의 캐릭터를 만들어 보세요.</b></p>
    <button class="btn" id="again2">↺ 새 인생 시작하기</button>
  </section>`;
}

function reportHTML(R, T, X) {
  const nm = nameOf(), D = TYPE_DETAIL[R.key];
  const axes = Object.keys(AX).map(x => {
    const pos = R.sc[x] >= 0, w = Math.max(2, Math.round(Math.abs(R.sc[x]) / (R.mx[x] || 1) * 50));
    const p = R.lean(x), str = p < 60 ? '살짝' : p < 78 ? '뚜렷하게' : '아주 강하게';
    return `<div class="axis"><div class="lb"><span>${pos ? `<b>${AX[x][0]} ${p}%</b>` : AX[x][0]}</span><span>${pos ? AX[x][1] : `<b>${AX[x][1]} ${p}%</b>`}</span></div>
      <div class="axbar"><i style="${pos ? `right:50%;width:${w}%` : `left:50%;width:${w}%`}"></i></div>
      <p>${AX[x][pos ? 0 : 1]} 쪽으로 ${str} 기울었어요. ${AXIS_TEXT[x][pos ? 0 : 1]}</p></div>`;
  }).join('');
  const hl = l => l ? `<span class="big-n">${l[0]}세</span><p>${esc(l[1])}</p>` : '<p>-</p>';
  const picks = S.log.filter(l => l[3]).map(l => `<li><span>${l[0]}세</span>${esc(l[1])}</li>`).join('');
  return `
    <section class="sec">
      <h2>나만의 LIFE TYPE 포스터</h2>
      <div class="poster">
        <canvas id="pc" width="1080" height="1350" aria-label="${enName()} LIFE TYPE 포스터"></canvas>
        <div>
          <p style="margin-top:0">${S.photo ? '보내준 사진을' : '사진이 없어서 내 유형 일러스트를'} 연필 스케치 느낌의 포스터로 만들었어요. 이름은 성을 빼고 영문으로 넣었어요: <b>${esc(enName())}</b></p>
          <label class="btn blue pupl" id="pupl"><input type="file" id="pfile" accept="image/*" hidden>📷 ${S.photo ? '다른 사진으로 포스터 다시 만들기' : '내 사진으로 포스터 만들기'}</label>
          <button class="btn ghost" id="psave">⬇ 포스터 이미지 저장</button>
        </div>
      </div>
    </section>
    <section class="sec" id="aisec">
      <h2>AI 인생 앨범</h2>
      <p class="muted" style="margin-top:0">${S.photo && S.aiok ? '올린 사진의 얼굴을 바탕으로' : '사진 없이'}, ${esc(nameOf())}${josa(nameOf(), '이', '가')} 고른 선택 ${S.album.length}개를 ${AIGEN.enabled() ? 'AI(Muse Image 2)가 한 장씩 그렸어요' : '한 장씩 그림으로 담았어요'}. 누르면 크게 보고 저장할 수 있어요.</p>
      <div class="aistat" id="aistat"></div>
      <div class="aigrid" id="aigrid"></div>
      <p class="note">${AIGEN.enabled() ? 'AI 그림은 한 장에 수십 초가 걸려요. ' : ''}그림은 이 기기 화면에만 남고 서버에 저장되지 않으니 마음에 드는 장면은 저장해 두세요.</p>
    </section>
    <section class="sec">
      <h2>${T[0]} · ${R.mbti.code}${josa(R.mbti.code, '은', '는')} 어떤 사람일까</h2>
      <div class="kw">${tagsHTML(R.key)}</div>
      <div class="intro-txt">${D.intro.map(p => `<p>${p}</p>`).join('')}</div>
      <div class="cols two">
        <div class="box good"><h3>✨ 빛나는 점</h3><p class="muted" style="margin:0 0 8px">${T[3]}</p>
          <ul class="plist">${D.good.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul></div>
        <div class="box care"><h3>⚠️ 조심할 점</h3><p class="muted" style="margin:0 0 8px">${T[4]}</p>
          <ul class="plist">${D.care.map(([t, d, tip]) => `<li><b>${t}</b><span>${d}</span><em>👉 ${tip}</em></li>`).join('')}</ul></div>
      </div>
    </section>
    <section class="sec"><h2>성향 분석</h2><div class="axes">${axes}</div></section>
${mbtiHTML(R)}
    <section class="sec">
      <h2>인생 그래프</h2>
      <p class="muted" style="margin-top:0">점선은 지금 ${nm}의 나이(${S.myAge || '-'}세)예요. 시뮬레이션 속 인생에서 지금 내 나이대가 어디쯤인지 보여줘요.</p>
      <svg class="chart" id="chart" role="img" aria-label="나이에 따른 건강, 행복, 형편, 관계 변화와 지금 내 나이 표시"></svg>
      ${ageCompare()}
    </section>${lifeReport(R)}
    <section class="sec">
      <h2>인생 하이라이트</h2>
      <div class="cols">
        <div class="box"><h3>가장 빛난 순간</h3>${hl(R.best)}</div>
        <div class="box"><h3>가장 힘든 순간</h3>${hl(R.worst)}</div>
        <div class="box"><h3>인생의 전성기</h3>${R.prime ? `<span class="big-n">${R.prime[0]}–${R.prime[0] + 9}세</span><p>행복이 가장 높았던 10년이에요.</p>` : '<p>-</p>'}</div>
      </div>
    </section>
    <section class="sec">
      <h2>${nm}${josa(nm, '은', '는')} 이런 사람</h2>
      <div class="cols">
        <div class="box"><h3>일할 때</h3><p>${X.work}</p></div>
        <div class="box"><h3>사랑할 때</h3><p>${X.love}</p></div>
        <div class="box"><h3>힘들 때</h3><p>${X.stress}</p></div>
      </div>
    </section>
    <section class="sec">
      <h2>궁합</h2>
      <div class="cols two">${compatBox(R.key, matchKey(R.key), true)}${compatBox(R.key, hardKey(R.key), false)}</div>
    </section>
    <section class="sec">
      <h2>숫자로 본 인생</h2>
      <div class="cols">
        <div class="box"><span class="big-n">${(S.age * 365).toLocaleString('ko-KR')}일</span><p>살아온 날</p></div>
        <div class="box"><span class="big-n">${S.log.length}개</span><p>기억에 남은 일</p></div>
        <div class="box"><span class="big-n">1 / ${birthOdds().toLocaleString('ko-KR')}</span><p>${COUNTRIES[S.ci][0]}의 ${FAMILY[S.fi][0]}에 ${S.gender}로 태어날 확률</p></div>
      </div>
      <p class="note">세계에서 해마다 약 1억 3천만 명이 태어나요. ${COUNTRIES[S.ci][0]}에서 태어나는 아기는 그중 약 ${pct(COUNTRIES[S.ci]).toFixed(1)}%(${Math.round(100 / pct(COUNTRIES[S.ci]))}명 중 1명)이고, 여기에 집안 형편과 성별까지 같을 확률을 곱했어요.</p>
    </section>
    <section class="sec"><h2>다음 생의 나에게</h2><div class="letter">${X.advice}<br><span style="font-size:24px">— ${S.age}세의 ${nm}</span></div></section>
    <section class="sec"><h2>내가 고른 순간들</h2><ul class="tl">${picks}</ul></section>
    <section class="sec">
      <h2>LIFE TYPE 32가지 · 찾은 성향 ${foundN()} / ${typeTotal()}</h2>
      <p class="muted" style="margin-top:0">${allFound() ? '모든 성향을 찾았어요. 32가지 인생을 모두 살아 본 사람이에요.' : `황금색 카드가 ${nm}의 이번 생 유형이에요. 가려진 성향은 다른 인생에서 그 성향이 나오면 열려요.`}</p>
      <div class="tcards">${typeCards(R.key)}</div>
    </section>`;
}

function lifeReport(R) {
  const m = incomeMult();
  const peak = S.wh.reduce((b, w) => w[1] > b[1] ? w : b, [0, 0]);
  const tr = S.trades.map(([age, kind, amt, res]) => ({ age, kind, amt, res, d: res - amt }));
  const win = tr.filter(t => t.d > 0).length, bestT = tr.slice().sort((a, b) => b.d - a.d)[0], worstT = tr.slice().sort((a, b) => a.d - b.d)[0];
  const kname = { stock: '주식', coin: '코인', home: '집' };
  const tline = t => t ? `<span class="big-n">${t.d >= 0 ? '+' : ''}${man(t.d)}</span><p>${t.age}세 · ${kname[t.kind]} ${man(t.amt)} → ${man(t.res)}</p>` : '<p>-</p>';
  const ax = R.sc, sg = v => v >= 0 ? 1 : -1;
  const fit = JOBS.map(j => [j, Object.entries(j[5]).reduce((s, [x, w]) => s + w * sg(ax[x]), 0)]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const skills = Object.entries(S.sk).sort((a, b) => b[1] - a[1]);
  const path = S.career.map(([a, t]) => `<li><span>${a}세</span>${esc(t)}</li>`).join('') || '<li><span>-</span>일을 시작하기 전에 생을 마쳤어요</li>';
  const style = R.sc.a >= 0 ? (R.sc.c >= 0 ? '계산된 공격형' : '과감한 승부형') : (R.sc.c >= 0 ? '차곡차곡 저축형' : '흐르는 대로 소비형');
  const n = S.net;
  return `
    <section class="sec">
      <h2>💰 자산 관리</h2>
      <p style="margin-top:0">돈을 대하는 스타일: <b>${style}</b> · 남긴 자산 <b>${man(S.won)}</b></p>
      <div class="cols">
        <div class="box"><h3>최고 자산</h3><span class="big-n">${man(peak[1])}</span><p>${peak[0]}세 때</p></div>
        <div class="box"><h3>평생 번 돈 (근로소득)</h3><span class="big-n">${man(S.earned)}</span><p>${S.job ? `${JOBS[S.job.i][0]}로 일한 ${Math.min(S.age, S.retire) - S.job.start}년` : '일한 기록이 없어요'}</p></div>
        <div class="box"><h3>투자 성적</h3><span class="big-n">${tr.length ? `${win}승 ${tr.length - win}패` : '투자 안 함'}</span><p>${tr.length ? `수익을 낸 비율 ${Math.round(win / tr.length * 100)}%` : '안전한 길만 걸었어요'}</p></div>
      </div>
      <div class="cols">
        <div class="box"><h3>최고의 한 수</h3>${tline(bestT && bestT.d > 0 ? bestT : null)}</div>
        <div class="box"><h3>뼈아픈 한 수</h3>${tline(worstT && worstT.d < 0 ? worstT : null)}</div>
        <div class="box"><h3>사업</h3>${S.bizLog.length ? `<ul class="mini">${(S.bizLog.length > 5 ? [...S.bizLog.slice(0, 2), null, ...S.bizLog.slice(-2)] : S.bizLog).map(e => e ? `<li>${e[0]}세 · ${esc(e[1])}</li>` : `<li class="muted">… ${S.bizLog.length - 4}번 더 확장</li>`).join('')}</ul>` : '<p>사업은 하지 않았어요</p>'}</div>
      </div>
      <svg class="chart" id="wchart" role="img" aria-label="나이에 따른 자산 변화"></svg>
      <p class="note">금액은 태어난 나라의 소득 수준을 원화로 대략 바꾼 가상의 숫자예요.</p>
    </section>
    <section class="sec">
      <h2>💼 진로와 적성</h2>
      <div class="cols">
        <div class="box"><h3>걸어온 길</h3><ul class="mini">${path}</ul></div>
        <div class="box"><h3>성향에 잘 맞는 일</h3><ul class="mini">${fit.map(([j]) => `<li>${j[1]} ${j[0]}</li>`).join('')}</ul></div>
        <div class="box"><h3>최종 자리</h3><span class="big-n">${S.biz ? `${S.biz.n} 사장` : S.job ? RANKS[S.job.rank] : '-'}</span><p>${S.job ? JOBS[S.job.i][0] : ''}</p></div>
      </div>
    </section>
    <section class="sec">
      <h2>🛠 활용 기술</h2>
      <div class="skills">${skills.length ? skills.map(([k, v]) => `<span><b>${esc(k)}</b><i>${'●'.repeat(v)}${'○'.repeat(5 - v)}</i></span>`).join('') : '<p>-</p>'}</div>
      <p class="muted">${skills.length}개의 기술을 익혔어요. 가장 깊이 판 기술은 <b>${skills[0] ? esc(skills[0][0]) : '-'}</b>이에요.</p>
    </section>
    <section class="sec">
      <h2>👥 인맥</h2>
      <div class="cols">
        <div class="box"><h3>친구</h3><span class="big-n">${n.fr}명</span><p>${n.fr >= 15 ? '어디서든 아는 사람이 있는 마당발' : n.fr >= 7 ? '마음 터놓을 친구가 넉넉해요' : '적지만 깊은 관계'}</p></div>
        <div class="box"><h3>가족</h3><span class="big-n">${n.fam}명</span><p>${n.partner ? `배우자: ${esc(n.partner)}` : '혼자의 삶을 택했어요'}${n.kids ? ` · 자녀 ${n.kids}명` : ''}</p></div>
        <div class="box"><h3>관계 점수</h3><span class="big-n">${Math.round(S.st.r)}</span><p>${S.st.r >= 65 ? '사람이 곧 재산이었어요' : S.st.r >= 45 ? '적당한 거리의 관계' : '조금 외로운 시간도 있었어요'}</p></div>
      </div>
    </section>`;
}
function drawWealth() {
  const svg = $('wchart');
  if (!svg) return;
  const W = svg.clientWidth || 600, H = 200, L = 70, Rr = 16, Tp = 12, B = 26;
  const vals = S.wh.map(w => w[1]), lo = Math.min(0, ...vals), hi = Math.max(1, ...vals), maxA = Math.max(10, S.age);
  const x = a => L + (W - L - Rr) * a / maxA, y = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo));
  let g = `<line x1="${L}" y1="${y(0)}" x2="${W - Rr}" y2="${y(0)}" stroke="var(--line)"/>`;
  for (let a = 0; a <= maxA; a += maxA > 60 ? 20 : 10) g += `<text x="${x(a)}" y="${H - 6}" text-anchor="middle">${a}세</text>`;
  g += `<text x="4" y="${y(hi) + 10}">${man(hi)}</text>`;
  if (lo < 0) g += `<text x="4" y="${y(lo)}">${man(lo)}</text>`;
  const pts = S.wh.map(w => `${x(w[0]).toFixed(1)},${y(w[1]).toFixed(1)}`).join(' ');
  g += nowMark(x, Tp, H, B, maxA);
  g += `<polygon points="${x(0)},${y(0)} ${pts} ${x(S.wh[S.wh.length - 1][0])},${y(0)}" fill="var(--tc,#ffd6a5)" opacity=".55"/>`;
  g += `<polyline points="${pts}" fill="none" stroke="var(--navy)" stroke-width="2.5" stroke-linejoin="round"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
  svg.innerHTML = g;
}

const tagsHTML = k => (TYPE_TAGS[k] || EXTRA[k].kw).map(t => `<span>#${t}</span>`).join('');

// 성향 글자별 풀이
const MB_WORD = {
  E: ['외향', '사람들 속에서 에너지를 얻고, 생각을 말하면서 정리하는'], I: ['내향', '혼자만의 시간에서 힘을 채우고, 충분히 생각한 뒤 움직이는'],
  S: ['감각', '눈앞의 현실과 직접 겪은 경험을 믿는'], N: ['직관', '보이지 않는 가능성과 큰 그림을 먼저 보는'],
  T: ['사고', '논리와 원칙을 기준으로 판단하는'], F: ['감정', '사람의 마음과 내 가치를 기준으로 판단하는'],
  J: ['판단', '미리 정하고 계획대로 끝맺는 것이 편한'], P: ['인식', '열어 두고 상황에 맞춰 움직이는 것이 편한']
};
const FN_WORD = { S: '감각', N: '직관', T: '사고', F: '감정' };
function mbtiHTML(R) {
  const M = R.mbti, D = MBTI_DETAIL[M.code], N = MBTI_TYPES[M.code], c = M.code;
  const role = ['주기능', '부기능', '3차 기능', '열등 기능'];
  const q = t => `‘${esc(t)}’`;
  const axes = M.axes.map(x => {
    const w = Math.max(2, x.p - 50), W = x.first ? x.A : x.B, O = x.first ? x.B : x.A;
    const evs = x.ev.map(e => `${e.age ?? '-'}세에 ${q(e.text)}`);
    const lead = {
      '약간': `${W}(${MB_WORD[W][0]})와 ${O}(${MB_WORD[O][0]}) 사이에서 거의 반반이었어요. 상황에 따라 양쪽을 오가는 편이지만, 조금 더 자주 ${MB_WORD[W][1]} 쪽을 골랐어요.`,
      '보통': `${W}(${MB_WORD[W][0]}) 쪽이 어느 정도 드러났어요. 대체로 ${MB_WORD[W][1]} 사람이에요.`,
      '분명': `${W}(${MB_WORD[W][0]}) 쪽이 분명하게 나타났어요. 인생의 여러 시기에서 꾸준히 ${MB_WORD[W][1]} 선택을 했어요.`,
      '매우 분명': `${W}(${MB_WORD[W][0]}) 쪽이 아주 일관되게 나타났어요. 어느 나이에서든 ${MB_WORD[W][1]} 모습이 흔들리지 않았어요.`
    }[x.clarity];
    const ev = evs.length ? ` ${evs.join(', ')}를 고른 순간이 대표적이에요.` : '';
    const ag = x.against ? ` 다만 ${x.against.age ?? '-'}세에 ${q(x.against.text)}를 고른 것처럼, ${MB_WORD[O][1]} 면도 함께 갖고 있어요.` : '';
    return `<div class="axis mx">
      <div class="lb"><span>${x.first ? `<b>${x.A} ${x.an} ${x.p}%</b>` : `${x.A} ${x.an}`}</span><span>${x.first ? `${x.B} ${x.bn}` : `<b>${x.B} ${x.bn} ${x.p}%</b>`}</span></div>
      <div class="axbar"><i style="${x.first ? `right:50%;width:${w}%` : `left:50%;width:${w}%`}"></i></div>
      <p>${lead}${ev}${ag}</p>
    </div>`;
  }).join('');
  // 전체 요약도 문장으로 (영문 글자 뒤 조사: N(엔)만 '은')
  const lj = a => /N$/.test(a[a.length - 1]) ? '은' : '는';
  const clear = M.axes.filter(x => x.clarity === '분명' || x.clarity === '매우 분명').map(x => x.first ? x.A : x.B);
  const soft = M.axes.filter(x => x.clarity === '약간').map(x => x.first ? x.A : x.B);
  const summary = (clear.length ? `${c} 네 글자 중 <b>${clear.join('·')}</b>${lj(clear)} 인생 내내 뚜렷하게 드러난 ${esc(nameOf())}의 중심이에요. ` : '')
    + (soft.length ? `<b>${soft.join('·')}</b>${lj(soft)} 반대쪽과 거의 비슷하게 나와서, 그날의 상황이나 함께 있는 사람에 따라 다르게 나타날 수 있어요. 한 번 더 태어나 보면 이 글자가 바뀌는지 확인해 볼 수 있어요.`
      : clear.length === 4 ? '네 가지 모두 한쪽으로 또렷하게 기울어, 자기 색이 분명한 사람이에요.' : '양쪽을 모두 쓸 줄 아는 균형 잡힌 사람이에요.');
  // 인지 기능을 코드에서 어떻게 읽는지
  const [ei, , , jp] = c, ext = D.fn.find(f => f[1] === 'e');
  const how = `${c}의 마지막 글자 <b>${jp}</b>는 바깥 세상을 대할 때 ${jp === 'J' ? '판단 기능(사고·감정)' : '인식 기능(감각·직관)'}을 쓴다는 뜻이라, 외향으로 쓰는 기능은 <b>${ext}</b>(외향 ${FN_WORD[ext[0]]})예요.
    첫 글자 <b>${ei}</b>는 ${ei === 'E' ? '그 외향 기능이 가장 중심(주기능)이라는 뜻' : '중심이 안쪽에 있다는 뜻이라, 내향 기능이 주기능이고 외향 기능은 부기능'}이에요.
    그래서 ${c}의 순서는 <b>${D.fn.join(' → ')}</b>예요. 기능 이름의 대문자는 무엇을 하는지(S 감각, N 직관, T 사고, F 감정), 소문자 e/i는 그 힘을 바깥(외향)과 안쪽(내향) 중 어디에 쓰는지를 나타내요.
    그러니 MBTI 첫 글자 E/I와 기능의 e/i는 같은 말이 아니에요. ${ei === 'E' ? `${c}${josa(c, '은', '는')} 외향형이지만 부기능 ${D.fn[1]}처럼 안으로 쓰는 힘도 함께 가져요.` : `${c}${josa(c, '은', '는')} 내향형이지만 부기능 ${D.fn[1]}처럼 바깥으로 쓰는 힘도 함께 가져요.`}`;
  return `
    <section class="sec">
      <h2>MBTI 스타일 정밀 분석</h2>
      <div class="mbti">
        <span class="code">${c}</span>
        <b>${TYPES[R.key][0]} · ${c} · ${N[0]}</b>
        <p>${N[1]}</p>
      </div>
      <p>${D.core}</p>
      <p>${summary}</p>
      <h3 class="sub">인지 기능 순서</h3>
      <div class="fnstack">${D.fn.map((f, i) => `<div class="fn"><small>${role[i]}</small><b>${f}</b><span>${FN_NAMES[f][0]}</span><p>${FN_NAMES[f][1]}</p></div>`).join('')}</div>
      <p class="note" style="margin-top:0">${how}</p>
      <h3 class="sub">네 가지 선호 지표</h3>
      <div class="axes">${axes}</div>
      <div class="cols two">
        <div class="box good"><h3>💪 강점</h3><ul class="plist">${D.st.map(t => `<li><b>${t}</b></li>`).join('')}</ul></div>
        <div class="box care"><h3>🌀 약점</h3><ul class="plist">${D.wk.map(t => `<li><b>${t}</b></li>`).join('')}</ul></div>
      </div>
      <h3 class="sub">어울리는 일</h3>
      <div class="kw">${D.jobs.map(t => `<span>${t}</span>`).join('')}</div>
      <div class="cols">
        <div class="box"><h3>사랑할 때</h3><p>${D.love}</p></div>
        <div class="box"><h3>스트레스 받으면</h3><p>${D.stress}</p></div>
        <div class="box"><h3>성장 포인트</h3><p>${D.grow}</p></div>
      </div>
      <p class="note">인생의 각 시기에서 고른 선택을 모아, 보기 구성 때문에 생기는 쏠림을 빼고 어느 쪽을 얼마나 일관되게 골랐는지로 계산했어요. 퍼센트는 능력의 크기가 아니라 그쪽을 얼마나 꾸준히 골랐는지예요.
        공식 MBTI® 검사나 검증된 심리검사가 아니라, 재미와 자기 이해를 위한 참고용이에요.</p>
    </section>`;
}

// 지금 내 나이 때, 시뮬레이션 속 나는 어땠을까
function ageCompare() {
  if (!S.myAge) return '';
  const a = Math.min(S.myAge, S.age), h = S.hist.filter(x => x[0] <= a).pop() || S.hist[0];
  const w = (S.wh.filter(x => x[0] <= a).pop() || [0, 0])[1];
  const job = S.career.filter(([x]) => x <= a).pop();
  const picks = S.album.filter(x => x.age <= a), lastPick = picks[picks.length - 1];
  const lived = S.myAge <= S.age;
  const pctLife = Math.round(S.myAge / S.age * 100);
  return `<div class="agecmp">
    <h3>📍 지금 나 ${S.myAge}세 ${lived ? `— 이 인생의 ${pctLife}% 지점` : `— 이 인생은 ${S.age}세에 끝났어요`}</h3>
    <p class="muted" style="margin:0 0 10px">${lived ? `${S.myAge}세의 ${esc(nameOf())}${josa(nameOf(), '은', '는')} ${stageName(S.myAge)} 시기를 지나고 있어요. 이 시뮬레이션에서는 앞으로 ${S.age - S.myAge}년이 더 남아 있었어요.` : `시뮬레이션 속 나는 지금 내 나이까지 살지 못했어요. 마지막 ${S.age}세의 모습이에요.`}</p>
    <div class="cols">
      <div class="box"><h3>행복 · 건강</h3><span class="big-n">${Math.round(h[2])} · ${Math.round(h[1])}</span><p>관계 ${Math.round(h[4])} · 형편 ${Math.round(h[3])}</p></div>
      <div class="box"><h3>자산</h3><span class="big-n">${man(w)}</span><p>${w > 0 ? '모아 둔 돈' : w < 0 ? '갚아야 할 빚' : '아직 모은 돈이 없어요'}</p></div>
      <div class="box"><h3>하던 일</h3><span class="big-n" style="font-size:24px">${job ? esc(job[1]) : '학생 · 준비 중'}</span><p>${job ? `${job[0]}세부터` : '아직 일을 시작하기 전'}</p></div>
    </div>
    ${lastPick ? `<p style="margin:10px 0 0">그때까지 고른 선택 <b>${picks.length}개</b> · 가장 최근 선택: ${lastPick.age}세 ‘${esc(fillQ(Q[lastPick.q][2][lastPick.k][0]))}’</p>` : ''}
  </div>`;
}
// 그래프에 '지금 나' 세로선
function nowMark(x, Tp, H, B, maxA) {
  if (!S.myAge) return '';
  const a = Math.min(S.myAge, maxA), X = x(a), end = X > (x(maxA) + x(0)) / 2;
  return `<line x1="${X}" y1="${Tp}" x2="${X}" y2="${H - B}" stroke="#d4a72c" stroke-width="2.5" stroke-dasharray="6 4"/>
    <text x="${X + (end ? -6 : 6)}" y="${H - B - 8}" text-anchor="${end ? 'end' : 'start'}" style="fill:#9a7212;font-weight:700;paint-order:stroke;stroke:var(--paper);stroke-width:4px">지금 나 ${S.myAge}세${S.myAge > maxA ? ' ▶' : ''}</text>`;
}

// ── AI 인생 앨범 ─────────────────────────────────────
const aiCtx = () => ({ photo: S.photo, face: !!S.aiok, sex: S.sex, country: COUNTRY_EN[S.ci] || 'the world' });
// 사진은 동의했을 때만 보내요
function aiEnqueue(it) { AIGEN.enqueue(it, { ...aiCtx(), face: !!(S.aiok && AIGEN.enabled()) }); }
let aiT = null;
function renderAI() {
  const g = $('aigrid');
  if (!g) return;
  const st = S.album.map(it => AIGEN.get(it) || { st: 'wait' });
  const done = st.filter(j => j.st === 'ok').length, face = st.filter(j => j.face).length;
  const busy = st.filter(j => j.st === 'wait' || j.st === 'run').length, fail = st.filter(j => j.st === 'fail').length;
  $('aistat').innerHTML = `<b>AI 그림 ${done} / ${S.album.length}장</b>${face ? ` · 내 얼굴 반영 ${face}장` : ''}${busy ? ' · <span class="spin" aria-hidden="true"></span> 그리는 중이에요. 이 화면을 열어 두면 차례로 채워져요' : ''}${fail && !busy ? ` · ${AIGEN.faceOff() || 'AI 그림 서버에 연결하지 못해서'} ${fail}장은 기본 그림으로 보여 줘요${AIGEN.enabled() ? ' <button class="ghost sm" id="airetry">모두 다시 그리기</button>' : ''}` : ''}${S.photo && S.aiok && AIGEN.enabled() && !busy && done > face ? `<br><span class="muted">얼굴이 없는 ${done - face}장은</span> <button class="ghost sm" id="aiface">내 얼굴로 다시 그리기</button>` : ''}`;
  g.innerHTML = S.album.map((it, i) => {
    const j = st[i], ch = esc(fillQ(Q[it.q][2][it.k][0]));
    const cap = `<figcaption><b>${it.age}세</b>${ch}<span class="aikw">${AIGEN.keys(it).map(k => `#${k.ko}`).join(' ')}</span></figcaption>`;
    if (j.st === 'ok') return `<figure class="aicard"><button data-i="${i}" aria-label="${it.age}세 장면 크게 보기"><img src="${j.url}" alt="${it.age}세, ${esc(fillQ(Q[it.q][1]))} · ${ch} 장면 그림"><span class="tag">${j.face ? '내 얼굴' : '일러스트'}</span></button>${cap}</figure>`;
    if (j.st === 'fail') return `<figure class="aicard"><button data-c="${i}" aria-label="${it.age}세 기본 장면 크게 보기"><canvas></canvas><span class="tag">기본 그림</span></button>${cap}</figure>`;
    return `<figure class="aicard"><div class="ph"><span class="spin" aria-hidden="true"></span>${j.st === 'run' ? '그리는 중…' : '차례를 기다려요'}</div>${cap}</figure>`;
  }).join('');
  g.querySelectorAll('[data-i]').forEach(b => b.onclick = () => showAI(+b.dataset.i));
  g.querySelectorAll('[data-c]').forEach(b => { drawScene(b.querySelector('canvas'), S.album[+b.dataset.c]); b.onclick = () => showScene(+b.dataset.c); });
  const ar = $('airetry');
  if (ar) ar.onclick = () => { AIGEN.resetFace(); S.album.forEach(it => { if (AIGEN.get(it)?.st === 'fail') AIGEN.retry(it, { ...aiCtx(), face: !!S.aiok }); }); };
  const f = $('aiface');
  if (f) f.onclick = () => { AIGEN.resetFace(); S.album.forEach(it => { const j = AIGEN.get(it); if (j && j.st === 'ok' && !j.face) AIGEN.retry(it, aiCtx()); }); };
}
AIGEN.on(() => { if ($('aigrid')) { clearTimeout(aiT); aiT = setTimeout(renderAI, 80); } });
// 크게 보기: 그림 아래에 나이·선택을 적어 한 장으로 저장
async function aiCanvas(it) {
  const j = AIGEN.get(it), img = await loadImg(j.url);
  await Promise.all(['34px "Black Han Sans"', '22px "Gowun Dodum"', '22px Anton'].map(f => document.fonts.load(f).catch(() => 0)));
  const cv = document.createElement('canvas'), w = cv.width = img.width, ih = img.height, ctx = cv.getContext('2d');
  cv.height = ih + 140;
  ctx.fillStyle = '#f0ecec'; ctx.fillRect(0, 0, w, cv.height);
  ctx.drawImage(img, 0, 0);
  ctx.textAlign = 'left'; ctx.fillStyle = '#6f6570'; ctx.font = '22px "Gowun Dodum",sans-serif';
  const fit = (t, mw) => { while (ctx.measureText(t).width > mw && t.length > 4) t = t.slice(0, -2) + '…'; return t; };
  ctx.fillText(fit(`${it.age}세 · ${stageName(it.age)} · ${fillQ(Q[it.q][1])}`, w - 180), 32, ih + 48);
  ctx.fillStyle = '#2f3047'; ctx.font = '34px "Black Han Sans",sans-serif';
  ctx.fillText(fit(fillQ(Q[it.q][2][it.k][0]), w - 64), 32, ih + 102);
  ctx.font = '22px Anton'; ctx.fillStyle = '#8ea7de'; ctx.textAlign = 'right'; ctx.fillText('LIFE TYPE', w - 32, ih + 48);
  return cv;
}
async function showAI(i) {
  const it = S.album[i];
  $('card').innerHTML = `<div id="aibig" class="aibig"><span class="spin"></span></div>
    <div class="opts"><button class="btn blue" id="ssv">이 장면 저장하기</button><button class="ghost" id="scl">닫기</button></div>`;
  $('sheet').classList.add('show');
  $('scl').onclick = () => $('sheet').classList.remove('show');
  try {
    const cv = await aiCanvas(it);
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${it.age}세 장면 그림`);
    $('aibig').innerHTML = ''; $('aibig').appendChild(cv);
    $('ssv').onclick = () => cv.toBlob(b => savePNG(b, `lifetype-ai-${it.age}.png`), 'image/png');
  } catch (e) { $('aibig').innerHTML = '<p>그림을 불러오지 못했어요</p>'; }
}

function birthOdds() {
  const p = pct(COUNTRIES[S.ci]) / 100 * FAMILY_ODDS[COUNTRIES[S.ci][3]][S.fi] * (S.gender === '남자아이' ? .512 : .488);
  return Math.round(1 / p);
}
function compatBox(me, k, good) {
  const diff = [0, 1, 2, 3, 4].filter(i => me[i] !== k[i]).map(i => [AX['abcde'[i]][me[i] === '1' ? 0 : 1], AX['abcde'[i]][k[i] === '1' ? 0 : 1]]);
  const same = [0, 1, 2, 3, 4].filter(i => me[i] === k[i]).map(i => AX['abcde'[i]][me[i] === '1' ? 0 : 1]);
  const q = w => `'${w}'`, eul = w => q(w) + josa(w, '을', '를'), ga = w => q(w) + josa(w, '이', '가');
  const sj = same.join('·'), dm = diff.map(d => d[0]).join('·'), dy = diff.map(d => d[1]).join('·');
  const why = good
    ? `${diff.map(d => `나의 ${eul(d[0])} 상대의 ${ga(d[1])}`).join(', ')} 채워 줘요. 둘 다 ${eul(sj)} 중요하게 여겨 함께 가는 방향이 같아요.`
    : `둘 다 ${q(sj)} 성향이라 일하는 방식은 비슷하지만, 나는 ${eul(dm)}, 상대는 ${eul(dy)} 중요하게 여겨 우선순위가 자주 엇갈려요. 서로의 기준을 먼저 말로 확인하면 오히려 좋은 자극이 돼요.`;
  return `<div class="box compat ${good ? 'good' : 'hard'}" style="--tc:${TYPE_COLORS[k]}">
    <h3>${good ? '💞 잘 맞는 유형' : '⚡ 부딪히기 쉬운 유형'} <small class="muted">· ${S.sex === 'm' ? '여자' : '남자'} 캐릭터</small></h3>
    <img src="${typeImg(k, S.sex === 'm' ? 'f' : 'm')}" alt="${S.sex === 'm' ? '여자' : '남자'} ${TYPES[k][0]} 캐릭터 일러스트" loading="lazy">
    <p><b>${TYPE_ART[k][1]} ${TYPES[k][0]}</b><br><span class="muted">${TYPES[k][1]}</span></p>
    <p style="font-size:15px">${why}</p>
  </div>`;
}
function typeCards(mine) {
  const keys = Object.keys(TYPES), seen = k => k === mine || PROG.found[k];
  const order = [mine, ...keys.filter(k => k !== mine && seen(k)), ...keys.filter(k => !seen(k))];
  return order.map(k => {
    const [name, line] = TYPES[k], [chr, icon, obj, mean] = TYPE_ART[k], me = k === mine;
    if (!seen(k)) {
      const hint = [0, 1].map(i => AX['abcde'[i]][k[i] === '1' ? 0 : 1]).join('·');
      return `<article class="tcard locked" style="--tc:${TYPE_COLORS[k]}" aria-label="아직 찾지 못한 성향">
        <div class="art"><img src="${typeImg(k)}" alt="" loading="lazy"><span class="qm" aria-hidden="true">?</span><span class="obj">🔒 잠김</span></div>
        <div class="tbody">
          <h3>??? ???</h3>
          <p class="line">아직 만나지 못한 성향이에요</p>
          <p class="sym"><b>단서</b><br>${hint} 쪽 어딘가에 있는 사람</p>
          <div class="tags"><span>#???</span><span>#???</span><span>#???</span></div>
        </div>
      </article>`;
    }
    return `<article class="tcard${me ? ' mine' : ''}" style="--tc:${TYPE_COLORS[k]}">
      ${me ? '<span class="ribbon">★ 나의 유형</span>' : `<span class="ribbon got">${PROG.found[k]}회차에 찾음</span>`}
      <div class="art"><img src="${typeImg(k)}" alt="${obj}${josa(obj, "을", "를")} 든 ${name} 일러스트" loading="lazy"><span class="obj">${icon} ${obj}</span></div>
      <div class="tbody">
        <h3>${name}</h3>
        <p class="line">${line}</p>
        <p class="sym"><b>상징 물건 · ${obj}</b><br>${mean}</p>
        <div class="tags">${tagsHTML(k)}</div>
      </div>
    </article>`;
  }).join('');
}

// ── 결제 (테스트 모드) ─────────────────────────────────
function paySheet(R) {
  $('card').innerHTML = `
    ${strands(30, 600, 300)}
    <div class="giant" aria-hidden="true">₩</div>
    ${PAYMENT_TEST_MODE ? '<span class="testbadge">테스트 모드 · 실제로 돈이 나가지 않아요</span>' : ''}
    <h2>전체 결과 열기</h2>
    <div class="price">${won(PRICE)}</div>
    <ul class="incl"><li>내 사진으로 만든 LIFE TYPE 포스터 (저장·공유)</li><li>시뮬레이션을 통한 내 성향 상세 분석</li><li>MBTI 스타일 분석: 인지기능 4단계 · 선호 명확도 · 응답 일관성 · 선택 근거</li><li>지금 내 나이가 인생 그래프의 어디쯤인지</li><li>유형별 키워드 10개</li><li>자산 관리 · 진로와 적성 · 기술 · 인맥 리포트</li><li>LIFE TYPE 32가지 유형 카드</li><li>AI 인생 앨범: 내 사진으로 그린 선택 장면 (저장 가능)</li><li>인생 그래프와 하이라이트</li><li>일·사랑·스트레스 유형과 궁합</li></ul>
    <div class="opts">
      <button class="btn blue" id="paynow">${PAYMENT_TEST_MODE ? '테스트 결제 완료하기' : '결제하기'}</button>
      <button class="ghost" id="paycancel">다음에 할게요</button>
    </div>`;
  $('sheet').classList.add('show');
  $('paycancel').onclick = () => $('sheet').classList.remove('show');
  $('paynow').onclick = async () => {
    $('paynow').disabled = true;
    const ok = await requestPayment();
    $('sheet').classList.remove('show');
    if (!ok) { toast('결제가 완료되지 않았어요'); return; }
    S.paid = true; save(); saveResult(R);
    toast('결과가 열렸어요');
    result();
  };
}
// 실제 결제는 결제 대행사(PG) 연동과 서버 검증이 필요해요. 지금은 테스트로 바로 성공 처리해요.
async function requestPayment() {
  if (PAYMENT_TEST_MODE) { await new Promise(r => setTimeout(r, 600)); return true; }
  return false;
}

// ── 결제 뒤: 그래프, 포스터, 공유 ────────────────────────
function afterPaid(R, T) {
  drawChart();
  const chart = $('chart');
  const ro = new ResizeObserver(drawChart); ro.observe(chart);
  drawWealth(); new ResizeObserver(drawWealth).observe($('wchart'));
  S.album.forEach(aiEnqueue);   // 새로고침 등으로 빠진 그림은 다시 요청
  renderAI();
  makePoster(T).then(() => { $('psave').onclick = () => saveBlob(posterBlob(), `lifetype-poster-${enName().toLowerCase()}.png`, '포스터를 저장했어요'); }).catch(() => toast('포스터를 만들지 못했어요'));
  $('pfile').onchange = e => { const f = e.target.files[0]; if (f) loadPhoto(f, () => { toast('내 사진으로 포스터를 다시 만들었어요'); result(); setTimeout(() => $('pc')?.scrollIntoView({ block: 'center' }), 300); }); };
}

function drawChart() {
  const svg = $('chart');
  if (!svg) return;
  const W = svg.clientWidth || 600, H = 240, L = 30, Rr = 56, Tp = 12, B = 26;
  const maxA = Math.max(10, S.age);
  const x = a => L + (W - L - Rr) * a / maxA, y = v => Tp + (H - Tp - B) * (1 - v / 100);
  const series = [['행복', 2, '#8ea7de', 3], ['건강', 1, '#c98aa8', 2], ['관계', 4, '#6f6570', 1.5], ['형편', 3, '#c9b6b9', 1.5]];
  let g = `<line x1="${L}" y1="${y(50)}" x2="${W - Rr}" y2="${y(50)}" stroke="var(--line)" stroke-dasharray="3 5"/>`;
  for (let a = 0; a <= maxA; a += maxA > 60 ? 20 : 10) g += `<text x="${x(a)}" y="${H - 6}" text-anchor="middle">${a}세</text>`;
  g += `<text x="4" y="${y(100) + 10}">100</text><text x="4" y="${y(0)}">0</text>`;
  const last = S.hist[S.hist.length - 1], labels = [];
  series.forEach(([name, i, col, w]) => {
    const pts = S.hist.map(h => `${x(h[0]).toFixed(1)},${y(h[i]).toFixed(1)}`).join(' ');
    g += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"/>`;
    labels.push([y(last[i]) + 4, name, col]);
  });
  g += nowMark(x, Tp, H, B, maxA);
  labels.sort((p, q) => p[0] - q[0]).forEach((l, k, a) => { if (k && l[0] - a[k - 1][0] < 15) l[0] = a[k - 1][0] + 15; });
  labels.forEach(([ly, name, col]) => { g += `<text x="${x(last[0]) + 6}" y="${ly}" style="fill:${col};font-weight:700">${name}</text>`; });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
}

// ── 포스터: 사진을 연필 스케치 톤으로, 큰 흰 영문 이름 ──
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function cover(ctx, img, dx, dy, dw, dh, fx = .5, fy = .5, zoom = 1) {
  let sw = img.width, sh = sw * dh / dw;
  if (sh > img.height) { sh = img.height; sw = sh * dw / dh; }
  sw /= zoom; sh /= zoom;
  const sx = Math.max(0, Math.min(img.width - sw, fx * img.width - sw / 2));
  const sy = Math.max(0, Math.min(img.height - sh, fy * img.height - sh / 2));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[y * w + x] = s / n; s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
  return out;
}
// 연필 스케치(색 닷지) + 분홍 톤, mix = 원래 색을 남기는 비율
function sketch(cv, { mix = .3, dark = [56, 51, 61], light = [236, 222, 223], r = 5 } = {}) {
  const ctx = cv.getContext('2d'), { width: w, height: h } = cv;
  const id = ctx.getImageData(0, 0, w, h), d = id.data, g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114;
  const b = boxBlur(boxBlur(g, w, h, r), w, h, r);
  for (let i = 0; i < w * h; i++) {
    let s = Math.min(1, g[i] / (b[i] + 1));
    s = Math.pow(s, 3) * (.45 + .55 * g[i] / 255);
    for (let k = 0; k < 3; k++) d[i * 4 + k] = (dark[k] + (light[k] - dark[k]) * s) * (1 - mix) + d[i * 4 + k] * mix;
  }
  ctx.putImageData(id, 0, 0);
}
async function makePoster(T) {
  const cv = $('pc');
  if (!cv) return;
  await Promise.all(['200px Anton', '60px "Black Han Sans"'].map(f => document.fonts.load(f).catch(() => 0)));
  const PK = analyze().key;
  const img = await loadImg(S.photo || typeImg(PK));
  const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
  // 1. 얼굴 클로즈업 배경
  const bg = document.createElement('canvas'); bg.width = 540; bg.height = 675;
  cover(bg.getContext('2d'), img, 0, 0, bg.width, bg.height, S.photo ? .5 : .22, S.photo ? .38 : .2, S.photo ? 2.2 : 2.6);
  sketch(bg, { mix: .22, r: 4 });
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(218,200,200,.28)'; ctx.fillRect(0, 0, W, H);
  // 2. 머리카락 선
  ctx.strokeStyle = 'rgba(56,51,61,.35)'; ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * W, len = H * (.1 + Math.random() * .35), sw = (Math.random() - .5) * 120;
    ctx.lineWidth = .6 + Math.random() * 1.6; ctx.globalAlpha = .2 + Math.random() * .5;
    ctx.beginPath(); ctx.moveTo(x, -10); ctx.quadraticCurveTo(x + sw, len / 2, x + sw * 1.6, len); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 3. 큰 흰 영문 이름
  const name = enName();
  // 이름은 위쪽, 인물 카드는 이름 아래에 두어 겹치지 않게 해요
  let size = H * .26;
  ctx.font = `${size}px Anton`;
  const tw = ctx.measureText(name).width;
  if (tw > W * .92) size *= W * .92 / tw;
  ctx.font = `${size}px Anton`;
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const mt = ctx.measureText(name), asc = mt.actualBoundingBoxAscent || size * .75;
  const base = Math.max(H * .06 + asc, H * .36);
  ctx.fillText(name, W / 2, base);
  // 4. 인물 카드와 남색 그림자
  const cy = base + H * .03, cw = W * .36, ch = Math.min(H * .44, H * .84 - cy), cx = (W - cw) / 2 - W * .02;
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
  ctx.save(); ctx.fillStyle = 'rgba(47,48,71,.6)'; ctx.transform(1, 0, -.06, 1, 0, 0);
  rr(cx + cw * .3, cy - H * .015, cw, ch, 26); ctx.fill(); ctx.restore();
  const fg = document.createElement('canvas'); fg.width = Math.round(cw); fg.height = Math.round(ch);
  cover(fg.getContext('2d'), img, 0, 0, fg.width, fg.height, S.photo ? .5 : .5, S.photo ? .45 : .5, S.photo ? 1 : 1.02);
  sketch(fg, { mix: .55, light: [246, 240, 240], r: 3 });
  ctx.save(); rr(cx, cy, cw, ch, 26); ctx.clip(); ctx.drawImage(fg, cx, cy); ctx.restore();
  // 5. 손글씨와 유형 이름
  // 5. 유형별 파스텔 배지
  const R = analyze(), tc = TYPE_COLORS[R.key];
  ctx.textAlign = 'left';
  ctx.font = '36px Anton'; const l1 = 'LIFE TYPE × MBTI', w1 = ctx.measureText(l1).width;
  const l2 = `${T[0]} ${R.mbti.code}`;
  ctx.font = '62px "Black Han Sans"'; const w2 = ctx.measureText(l2).width;
  const pw = Math.max(w1, w2) + 76, ph = 168, px = 40, py = H - ph - 40;
  ctx.save(); ctx.shadowColor = 'rgba(47,48,71,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = tc; rr(px, py, pw, ph, 36); ctx.fill(); ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.85)'; rr(px, py, pw, ph, 36); ctx.stroke();
  ctx.fillStyle = '#2f3047';
  ctx.font = '36px Anton'; ctx.fillText(l1, px + 38, py + 62);
  ctx.font = '62px "Black Han Sans"'; ctx.fillText(l2, px + 38, py + 136);
}

function posterBlob() { return new Promise(ok => $('pc').toBlob(ok, 'image/png')); }

// 결과 카드: 내 유형 캐릭터, 이름, MBTI, 태그, 회차를 한 장에
const resultBlob = () => new Promise(ok => $('rc').toBlob(ok, 'image/png'));
function wrapText(ctx, text, x, y, maxW, lh) {
  let line = '';
  for (const ch of text) { if (ctx.measureText(line + ch).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = ch.trim() ? ch : ''; } else line += ch; }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}
function wrapLines(ctx, text, x, y, maxW, lh, maxLines = 99) {
  const words = text.split(''), lines = [];
  let line = '';
  for (const ch of words) { if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch.trim() ? ch : ''; } else line += ch; }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'; }
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}
const shareMe = () => S.shareMe !== false;
// 결과 카드: 내 사진·이름·나이 + 결과 캐릭터 + 해석
async function makeResultCard(R, T) {
  const cv = $('rc'); if (!cv) return;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, tc = TYPE_COLORS[R.key], me = shareMe();
  try { await document.fonts.ready; } catch { /* 글꼴 없이도 그려요 */ }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fbf9f8'; ctx.fillRect(0, 0, W, H);
  const img = await loadImg(typeImg(R.key));
  const ih = Math.round(W * img.height / img.width);
  ctx.drawImage(img, 0, 0, W, ih);
  const g = ctx.createLinearGradient(0, ih * .5, 0, ih);
  g.addColorStop(0, 'rgba(251,249,248,0)'); g.addColorStop(1, '#fbf9f8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, ih);
  ctx.fillStyle = tc; ctx.fillRect(0, H - 16, W, 16);
  const x = 70;
  // 내 사진 (동그랗게)
  const R0 = 105, cx = x + R0, cy = ih - 30;
  let tx = x;
  if (me) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R0 + 10, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R0, 0, Math.PI * 2); ctx.clip();
    if (S.photo) { try { const p = await loadImg(S.photo); cover(ctx, p, cx - R0, cy - R0, R0 * 2, R0 * 2, .5, .4, 1); } catch { ctx.fillStyle = tc; ctx.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2); } }
    else { ctx.fillStyle = tc; ctx.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2); ctx.fillStyle = '#2f3047'; ctx.font = '96px "Black Han Sans", sans-serif'; ctx.textAlign = 'center'; ctx.fillText((S.name || '나').trim().slice(0, 1), cx, cy + 34); ctx.textAlign = 'left'; }
    ctx.restore();
    tx = cx + R0 + 34;
    ctx.fillStyle = '#2f3047'; ctx.font = '62px "Black Han Sans", sans-serif';
    ctx.fillText(`${(S.name || '').trim().slice(0, 10) || '나'}${S.myAge ? ` · ${S.myAge}세` : ''}`, tx, cy + 4);
  }
  ctx.fillStyle = '#9a7212'; ctx.font = '700 32px "Gowun Dodum", sans-serif';
  ctx.fillText(`인생 ${S.lifeNo}회차 · ${COUNTRIES[S.ci][0]}에서 ${S.age}년`, tx, me ? cy + 56 : cy);
  let y = cy + R0 + 150;
  ctx.fillStyle = '#6f6570'; ctx.font = '34px "Gowun Dodum", sans-serif';
  ctx.fillText(`${me ? '' : '나의 '}LIFE TYPE`, x, y - 82);
  ctx.fillStyle = '#2f3047'; ctx.font = '88px "Black Han Sans", sans-serif';
  y = wrapLines(ctx, T[0], x, y, W - 140, 96, 2) - 22;
  ctx.font = '38px Anton, sans-serif'; const chip = `${TYPE_ART[R.key][1]} ${R.mbti.code}`;
  const cw = ctx.measureText(chip).width + 44;
  ctx.fillStyle = tc; ctx.beginPath(); ctx.roundRect(x, y - 42, cw, 60, 30); ctx.fill();
  ctx.fillStyle = '#2f3047'; ctx.fillText(chip, x + 22, y + 2);
  ctx.fillStyle = '#4a4350'; ctx.font = '700 36px "Gowun Dodum", sans-serif';
  y = wrapLines(ctx, T[1], x + cw + 20, y + 2, W - 140 - cw - 20, 46, 1) + 34;
  // 해석
  ctx.fillStyle = '#4a4350'; ctx.font = '34px "Gowun Dodum", sans-serif';
  y = wrapLines(ctx, T[2], x, y, W - 140, 48, 4) + 16;
  ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.beginPath(); ctx.roundRect(x - 14, y - 40, W - 112, 112, 20); ctx.fill();
  ctx.fillStyle = '#9a7212'; ctx.font = '700 30px "Gowun Dodum", sans-serif'; ctx.fillText('✨ 빛나는 점', x + 8, y);
  ctx.fillStyle = '#4a4350'; ctx.font = '32px "Gowun Dodum", sans-serif';
  y = wrapLines(ctx, T[3], x + 8, y + 46, W - 156, 44, 1) + 50;
  ctx.font = '30px "Gowun Dodum", sans-serif'; let px = x;
  for (const t of TYPE_TAGS[R.key].slice(0, 8)) {
    const w = ctx.measureText('#' + t).width + 30;
    if (px + w > W - 70) { px = x; y += 54; }
    if (y > H - 110) break;
    ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.beginPath(); ctx.roundRect(px, y - 34, w, 46, 23); ctx.fill();
    ctx.fillStyle = '#4a4350'; ctx.fillText('#' + t, px + 15, y); px += w + 10;
  }
  ctx.fillStyle = '#8b8190'; ctx.font = '30px Anton, sans-serif';
  ctx.fillText('LIFE TYPE', x, H - 48);
  ctx.textAlign = 'right'; ctx.font = '30px "Gowun Dodum", sans-serif';
  ctx.fillText(`찾은 성향 ${foundN()} / ${typeTotal()}`, W - 70, H - 48); ctx.textAlign = 'left';
}
async function saveBlob(blobP, filename, msg) {
  const blob = await blobP;
  const dl = await window.claude?.use?.('downloads');
  if (dl) { try { await dl.save({ filename, data: blob }); toast(msg); } catch (e) { if (e?.code !== 'declined') toast('여기서는 저장할 수 없어요'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// 공유 링크에는 유형 키만 넣어요 (이름·사진은 넣지 않아요). 받은 사람 첫 화면에 그 유형이 보여요
// 링크에는 유형 번호와(동의하면) 이름·나이만 넣어요. 사진은 링크로 보낼 수 없어서 결과 카드 이미지에 담아요
const resultLink = R => `${SHARE_URL}#t-${R.key}${shareMe() ? `&n=${encodeURIComponent(cleanText(S.name, 10))}&a=${S.myAge || ''}` : ''}`;
function renderShare(T, R) {
  const link = resultLink(R);
  const who = shareMe() ? `${cleanText(S.name, 10) || '나'}${S.myAge ? `(${S.myAge}세)` : ''}의` : '내';
  const text = `${who} LIFE TYPE은 「${T[0]} · ${R.mbti.code}」 — ${T[1]}\n${T[2]}\n✨ 빛나는 점: ${T[3]}\n인생 ${S.lifeNo}회차 · 찾은 성향 ${foundN()}/${typeTotal()}. 너는 어떤 인생을 살게 될까?`;
  const u = encodeURIComponent(link), t = encodeURIComponent(text);
  const ic = (bg, fg, path, fill) => `<span class="ico" style="background:${bg};color:${fg}"><svg viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}><path d="${path}"/></svg></span>`;
  const BUBBLE = 'M12 4C7 4 3 7.2 3 11.2c0 2.6 1.7 4.9 4.3 6.2l-.8 3c-.1.4.3.6.6.4l3.6-2.4c.4 0 .9.1 1.3.1 5 0 9-3.2 9-7.3S17 4 12 4z';
  const rows = [
    navigator.share && ['ns', null, ic('var(--blue)', '#fff', 'M12 15V4M8 8l4-4 4 4M6 12v8h12v-8'), '결과 카드 통째로 보내기', '사진·이름·나이·캐릭터·해석이 담긴 카드 + 링크'],
    KAKAO_JS_KEY && ['kk', null, ic('#FEE500', '#3A1D1D', BUBBLE, true), '카카오톡으로 공유하기', '친구·단톡방에 보내기'],
    ['x', `https://twitter.com/intent/tweet?text=${t}&url=${u}`, ic('#000', '#fff', 'M5 4l14 16M19 4L5 20'), 'X에 공유하기', '결과를 게시물로 올리기'],
    ['fb', `https://www.facebook.com/sharer/sharer.php?u=${u}`, ic('#1877F2', '#fff', 'M13.5 21v-7h2.4l.4-2.8h-2.8V9.4c0-.8.2-1.4 1.4-1.4h1.5V5.5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2.1H8.2V14h2.4v7z', true), '페이스북에 공유하기', '타임라인에 올리기'],
    ['ln', `https://social-plugins.line.me/lineit/share?url=${u}`, ic('#06C755', '#fff', BUBBLE, true), '라인으로 공유하기', '친구에게 보내기'],
    ['sv', null, ic('var(--navy)', '#fff', 'M12 4v11M7 10l5 5 5-5M5 20h14'), '결과 카드 저장', '이미지로 저장해 인스타그램·카톡에 올리기'],
    ['cp', null, ic('var(--line)', 'var(--ink)', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'), '결과 링크 복사', '어디든 붙여 넣어 공유하기'],
  ].filter(Boolean);
  $('share').innerHTML = rows.map(([id, href, icon, title, sub]) => {
    const inner = `${icon}<span class="lbl"><b>${title}</b><small>${sub}</small></span><span class="chev" aria-hidden="true">›</span>`;
    return href ? `<a id="${id}" href="${href}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<button id="${id}">${inner}</button>`;
  }).join('');
  $('sv').onclick = () => saveBlob(resultBlob(), `lifetype-${R.key}.png`, '결과 카드를 저장했어요');
  if ($('ns')) $('ns').onclick = async () => {
    try {
      const file = new File([await resultBlob()], 'lifetype.png', { type: 'image/png' });
      const data = { title: 'LIFE TYPE', text, url: link };
      if (navigator.canShare?.({ files: [file] })) data.files = [file];
      await navigator.share(data);
    } catch (e) { if (e?.name !== 'AbortError') toast('이 화면에서는 공유 창을 열 수 없어요'); }
  };
  $('cp').onclick = async () => {
    try { await navigator.clipboard.writeText(`${text}\n${link}`); toast('결과 링크를 복사했어요'); }
    catch { toast('복사할 수 없어요'); }
  };
  if ($('kk')) $('kk').onclick = () => kakaoShare(T, text, link);
}
// 카카오톡 공유: 카카오 SDK와 JavaScript 키가 필요해요 (직접 호스팅할 때). SDK 주소·버전은 카카오 개발자 문서에서 확인하세요
function kakaoShare(T, text, link = SHARE_URL) {
  const go = () => {
    if (!window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
    window.Kakao.Share.sendDefault({ objectType: 'text', text, link: { mobileWebUrl: link, webUrl: link } });
  };
  if (window.Kakao) return go();
  const s = document.createElement('script');
  s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
  s.integrity = 'sha384-DKYJZ8NLiK8MN4/C5P2dtSmLQ4KwPaoqAfyA/DfmEc1VDxu4yyC7wy6K1Hs90nka'; s.crossOrigin = 'anonymous';
  s.onload = go; s.onerror = () => toast('카카오톡 공유를 불러오지 못했어요');
  document.head.appendChild(s);
}

function restart() {
  S = { screen: 'intro', name: S.name, photo: S.photo, sex: S.sex, myAge: S.myAge, aiok: S.aiok };
  heroKey = null;
  avatarCv = null;
  save(); intro(); window.scrollTo({ top: 0 });
}

function start(d) {
  if (d && d.screen && !d.sex) d.sex = d.gender === '남자아이' ? 'm' : S.sex;
  if (d && d.screen) S = d.screen === 'intro' || d.plan ? d : { screen: 'intro', name: d.name || '', en: d.en || '', enTouched: d.enTouched, photo: d.photo || '', sex: d.sex || S.sex };
  if (S.screen === 'birth') birthScreen(false);
  else if (S.screen === 'life') { S.paused = true; life(); }
  else if (S.screen === 'result') result();
  else intro();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
initAuth();
}
