import { computeNextRun, describeSchedule, formatDateTime, relative, DAY_NAMES } from './schedule.js';
import { TEMPLATES } from './templates.js';

// ---------- 저장소 ----------
const KEY = 'hom.automations.v1';
const HKEY = 'hom.history.v1';
const SKEY = 'hom.settings.v1';

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* 저장 불가 */ }
}

const state = {
  automations: load(KEY, []),
  history: load(HKEY, []),
  settings: { apiKey: '', model: 'claude-opus-5-5', effort: 'medium', persona: '', notify: false, ...load(SKEY, {}) },
  running: new Set(),
  editingId: null,
  tplCat: '전체',
};

const persist = () => { save(KEY, state.automations); save(HKEY, state.history.slice(0, 300)); };
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 2600);
}

// ---------- Claude 호출 ----------
let clientPromise = null;
let clientKey = null;
async function getClient() {
  const key = state.settings.apiKey.trim();
  if (!clientPromise || clientKey !== key) {
    clientKey = key;
    clientPromise = import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.8.0/+esm').then(
      ({ default: Anthropic }) => new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }),
    );
  }
  return clientPromise;
}

function systemPrompt() {
  const now = new Date();
  return [
    '당신은 사용자의 반복 작업을 대신 수행하는 개인 AI 에이전트입니다.',
    '예약된 자동화 작업으로 실행되었으므로 추가 질문 없이 바로 결과물을 작성하세요.',
    '특별한 요청이 없으면 한국어로, Markdown 형식으로 간결하게 작성하세요.',
    state.settings.persona ? `사용자 기본 지침: ${state.settings.persona}` : '',
    `현재 시각: ${now.toLocaleString('ko-KR')} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`,
  ].filter(Boolean).join('\n');
}

async function callClaude(automation) {
  const client = await getClient();
  const messages = [{ role: 'user', content: automation.prompt }];
  const tools = automation.webSearch ? [{ type: 'web_search_20260209', name: 'web_search', max_uses: 5 }] : undefined;

  let response;
  // 웹 검색 같은 서버 도구는 pause_turn 으로 중간에 멈출 수 있어 이어서 요청한다.
  for (let i = 0; i < 4; i++) {
    response = await client.beta.messages.create({
      model: state.settings.model,
      max_tokens: 16000,
      system: systemPrompt(),
      messages,
      ...(tools ? { tools } : {}),
      output_config: { effort: state.settings.effort },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    if (response.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: response.content });
  }

  if (response.stop_reason === 'refusal') {
    const why = response.stop_details?.explanation || '안전 정책에 따라 요청이 거절되었습니다.';
    throw new Error(why);
  }
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const truncated = response.stop_reason === 'max_tokens' ? '\n\n_(출력 길이 제한으로 잘렸습니다)_' : '';
  return { text: (text || '(빈 응답)') + truncated, model: response.model };
}

function demoOutput(a) {
  return {
    text: [
      `### ${a.name}`,
      '',
      '> 데모 모드 결과입니다. **설정**에서 Anthropic API 키를 입력하면 실제 AI 에이전트가 작업을 수행합니다.',
      '',
      `**요청한 작업:** ${a.prompt}`,
      '',
      `- 실행 시각: ${new Date().toLocaleString('ko-KR')}`,
      `- 일정: ${describeSchedule(a.schedule)}`,
      `- 웹 검색: ${a.webSearch ? '사용' : '사용 안 함'}`,
    ].join('\n'),
    model: 'demo',
  };
}

// ---------- 실행 ----------
async function runAutomation(id, { manual = false } = {}) {
  const a = state.automations.find((x) => x.id === id);
  if (!a || state.running.has(id)) return;
  state.running.add(id);
  render();

  const started = Date.now();
  const entry = { id: uid(), automationId: a.id, name: a.name, startedAt: started, manual };
  try {
    const out = state.settings.apiKey.trim() ? await callClaude(a) : demoOutput(a);
    Object.assign(entry, { status: 'success', output: out.text, model: out.model });
  } catch (err) {
    Object.assign(entry, { status: 'error', output: `실행 중 오류가 발생했습니다.\n\n\`${err?.message || err}\`` });
  }
  entry.finishedAt = Date.now();

  state.history.unshift(entry);
  a.lastRunAt = started;
  a.lastStatus = entry.status;
  a.runCount = (a.runCount || 0) + 1;
  if (!manual || a.schedule.freq === 'interval') a.nextRunAt = computeNextRun(a.schedule, Date.now(), a.lastRunAt);
  if (a.schedule.freq === 'once' && !manual) a.enabled = false;
  state.running.delete(id);
  persist();
  render();
  notify(a, entry);
  toast(entry.status === 'success' ? `“${a.name}” 실행 완료` : `“${a.name}” 실행 실패`);
}

function notify(a, entry) {
  if (!state.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(`${entry.status === 'success' ? '✅' : '⚠️'} ${a.name}`, {
      body: entry.output.replace(/[#*>`_]/g, '').slice(0, 140),
    });
    n.onclick = () => { window.focus(); openViewer(entry.id); };
  } catch { /* 일부 브라우저는 페이지에서 Notification 생성을 막는다 */ }
}

function tick() {
  const now = Date.now();
  for (const a of state.automations) {
    if (a.enabled && a.nextRunAt && a.nextRunAt <= now && !state.running.has(a.id)) {
      runAutomation(a.id);
    }
  }
  renderEngine();
}

// ---------- 렌더링 ----------
function render() {
  renderStats();
  renderList();
  renderHistory();
  renderEngine();
}

function renderEngine() {
  const el = $('#engine-status');
  const demo = !state.settings.apiKey.trim();
  el.className = 'pill ' + (demo ? '' : 'ok');
  el.textContent = demo ? '● 데모 모드' : '● 에이전트 연결됨';
  // 목록의 상대 시간 갱신
  document.querySelectorAll('[data-next]').forEach((n) => {
    const ms = Number(n.dataset.next);
    n.textContent = `다음 실행 ${relative(ms)}`;
  });
}

function renderStats() {
  const total = state.automations.length;
  const active = state.automations.filter((a) => a.enabled && a.schedule.freq !== 'manual').length;
  const today = state.history.filter((h) => new Date(h.startedAt).toDateString() === new Date().toDateString()).length;
  const ok = state.history.length ? Math.round((state.history.filter((h) => h.status === 'success').length / state.history.length) * 100) : 0;
  $('#stats').innerHTML = [
    [total, '전체 자동화'], [active, '활성 예약'], [today, '오늘 실행'], [state.history.length ? ok + '%' : '-', '성공률'],
  ].map(([v, l]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join('');
}

function renderList() {
  const list = $('#automation-list');
  $('#empty-state').classList.toggle('hidden', state.automations.length > 0);
  $('#stats').classList.toggle('hidden', state.automations.length === 0);
  list.innerHTML = state.automations.map((a) => {
    const running = state.running.has(a.id);
    const statusPill = running ? '<span class="pill run"><span class="spin">◌</span> 실행 중</span>'
      : a.lastStatus === 'success' ? '<span class="pill ok">✓ 성공</span>'
      : a.lastStatus === 'error' ? '<span class="pill err">! 실패</span>' : '';
    const next = a.enabled && a.nextRunAt ? `<span class="pill" data-next="${a.nextRunAt}" title="${formatDateTime(a.nextRunAt)}">다음 실행 ${relative(a.nextRunAt)}</span>` : '';
    return `
      <div class="card auto ${a.enabled ? '' : 'off'}" data-id="${a.id}">
        <div>
          <h3>${esc(a.name)} ${a.webSearch ? '<span class="pill">🌐 웹</span>' : ''}</h3>
          <div class="prompt">${esc(a.prompt)}</div>
          <div class="meta">
            <span class="pill accent">⏰ ${esc(describeSchedule(a.schedule))}</span>
            ${next}
            ${a.lastRunAt ? `<span class="pill">최근 ${relative(a.lastRunAt)}</span>` : ''}
            ${statusPill}
          </div>
        </div>
        <div class="auto-actions">
          <label class="switch" title="활성화"><input type="checkbox" data-act="toggle" ${a.enabled ? 'checked' : ''}/><span></span></label>
          <div class="row">
            <button class="btn sm" data-act="run" ${running ? 'disabled' : ''}>▶ 지금 실행</button>
            <button class="btn sm" data-act="last" ${a.lastRunAt ? '' : 'disabled'}>결과</button>
            <button class="btn sm" data-act="edit">편집</button>
            <button class="btn sm ghost" data-act="del" title="삭제">🗑</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderHistory() {
  const el = $('#history-list');
  if (!state.history.length) {
    el.innerHTML = '<div class="empty"><div class="empty-icon">🕘</div><p class="muted">아직 실행 기록이 없습니다.</p></div>';
    return;
  }
  el.innerHTML = state.history.slice(0, 200).map((h) => `
    <div class="card hist" data-hid="${h.id}">
      <div class="row between">
        <b>${esc(h.name)}</b>
        <div class="row">
          ${h.manual ? '<span class="pill">수동</span>' : '<span class="pill accent">예약</span>'}
          <span class="pill ${h.status === 'success' ? 'ok' : 'err'}">${h.status === 'success' ? '✓ 성공' : '! 실패'}</span>
          <span class="muted small">${formatDateTime(h.startedAt)}</span>
        </div>
      </div>
      <div class="snippet">${esc((h.output || '').replace(/[#*>`_]/g, '').slice(0, 220))}</div>
    </div>`).join('');
}

function renderTemplates() {
  const cats = ['전체', ...new Set(TEMPLATES.map((t) => t.cat))];
  $('#template-cats').innerHTML = cats.map((c) => `<button class="chip ${c === state.tplCat ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('');
  $('#template-grid').innerHTML = TEMPLATES.map((t, i) => ({ t, i }))
    .filter(({ t }) => state.tplCat === '전체' || t.cat === state.tplCat)
    .map(({ t, i }) => `
      <div class="card tpl" data-tpl="${i}">
        <div class="emoji">${t.emoji}</div>
        <h3>${esc(t.name)}</h3>
        <p>${esc(t.desc)}</p>
        <div class="meta"><span class="pill accent">⏰ ${esc(describeSchedule(t.schedule))}</span>${t.webSearch ? '<span class="pill">🌐 웹</span>' : ''}</div>
      </div>`).join('');
}

// 간단한 Markdown 렌더러 (이스케이프 후 변환)
function md(src) {
  const lines = esc(src).split('\n');
  const out = [];
  let list = null, code = false, buf = [];
  const inline = (s) => s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of lines) {
    if (line.startsWith('```')) {
      if (code) { out.push(`<pre><code>${buf.join('\n')}</code></pre>`); buf = []; code = false; } else { closeList(); code = true; }
      continue;
    }
    if (code) { buf.push(line); continue; }
    let m;
    if ((m = line.match(/^(#{1,6})\s+(.*)/))) { closeList(); const l = Math.min(m[1].length + 2, 6); out.push(`<h${l}>${inline(m[2])}</h${l}>`); }
    else if ((m = line.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^\s*\d+\.\s+(.*)/))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^&gt;\s?(.*)/))) { closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); }
    else if (!line.trim()) { closeList(); }
    else { closeList(); out.push(`<p>${inline(line)}</p>`); }
  }
  if (code) out.push(`<pre><code>${buf.join('\n')}</code></pre>`);
  closeList();
  return out.join('\n');
}

// ---------- 결과 보기 ----------
function openViewer(hid) {
  const h = state.history.find((x) => x.id === hid);
  if (!h) return;
  $('#viewer-title').textContent = h.name;
  const secs = h.finishedAt ? ((h.finishedAt - h.startedAt) / 1000).toFixed(1) + '초' : '';
  $('#viewer-meta').textContent = `${formatDateTime(h.startedAt)} · ${h.status === 'success' ? '성공' : '실패'} · ${secs}${h.model ? ' · ' + h.model : ''}`;
  $('#viewer-body').innerHTML = md(h.output || '');
  $('#viewer').dataset.hid = hid;
  $('#viewer').showModal();
}

// ---------- 편집기 ----------
const editor = $('#editor');
const form = $('#editor-form');

$('#days').innerHTML = DAY_NAMES.map((d, i) => `<label><input type="checkbox" name="days" value="${i}"/>${d}</label>`).join('');

function readSchedule() {
  const f = new FormData(form);
  return {
    freq: f.get('freq'),
    time: f.get('time') || '09:00',
    days: f.getAll('days').map(Number),
    onceAt: f.get('onceAt') || '',
    every: Number(f.get('every')) || 1,
    unit: f.get('unit'),
  };
}

function syncFreq() {
  const s = readSchedule();
  form.querySelectorAll('.freq-opt').forEach((el) => {
    el.classList.toggle('hidden', !el.dataset.for.split(' ').includes(s.freq));
  });
  const next = computeNextRun(s, Date.now(), null);
  $('#schedule-preview').textContent = `${describeSchedule(s)}${next ? ` · 첫 실행 ${formatDateTime(next)}` : ''}`;
}
form.addEventListener('input', syncFreq);
form.addEventListener('change', syncFreq);

function toLocalInput(ms) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

function openEditor(data = null, { fromTemplate = false } = {}) {
  state.editingId = data && !fromTemplate ? data.id : null;
  $('#editor-title').textContent = state.editingId ? '자동화 편집' : '새 자동화';
  form.reset();
  const s = data?.schedule || { freq: 'daily', time: '09:00' };
  form.name.value = data?.name || '';
  form.prompt.value = data?.prompt || '';
  form.webSearch.checked = !!data?.webSearch;
  form.querySelector(`input[name="freq"][value="${s.freq}"]`).checked = true;
  form.time.value = s.time || '09:00';
  form.every.value = s.every || 1;
  form.unit.value = s.unit || 'hours';
  form.onceAt.value = s.onceAt || toLocalInput(Date.now() + 3600_000);
  const days = s.days?.length ? s.days : [1, 2, 3, 4, 5];
  form.querySelectorAll('input[name="days"]').forEach((c) => { c.checked = days.includes(Number(c.value)); });
  syncFreq();
  editor.showModal();
  form.name.focus();
}

$('#editor-save').addEventListener('click', (e) => {
  if (!form.reportValidity()) { e.preventDefault(); return; }
  const schedule = readSchedule();
  if (schedule.freq === 'weekly' && !schedule.days.length) { e.preventDefault(); toast('요일을 하나 이상 선택하세요'); return; }
  if (schedule.freq === 'once' && !schedule.onceAt) { e.preventDefault(); toast('실행할 날짜와 시간을 선택하세요'); return; }
  const payload = { name: form.name.value.trim(), prompt: form.prompt.value.trim(), webSearch: form.webSearch.checked, schedule };
  if (state.editingId) {
    const a = state.automations.find((x) => x.id === state.editingId);
    Object.assign(a, payload);
    if (schedule.freq === 'once') a.lastRunAt = a.lastRunAt && a.lastRunAt < new Date(schedule.onceAt).getTime() ? a.lastRunAt : null;
    a.nextRunAt = computeNextRun(schedule, Date.now(), schedule.freq === 'interval' ? null : a.lastRunAt);
    if (schedule.freq !== 'manual' && a.nextRunAt) a.enabled = true;
    toast('자동화를 수정했어요');
  } else {
    state.automations.unshift({
      id: uid(), ...payload, enabled: true, createdAt: Date.now(),
      lastRunAt: null, lastStatus: null, runCount: 0,
      nextRunAt: computeNextRun(schedule, Date.now(), null),
    });
    toast('자동화를 만들었어요');
    go('automations');
  }
  persist();
  render();
});

// ---------- 이벤트 ----------
$('#automation-list').addEventListener('click', (e) => {
  const card = e.target.closest('[data-id]');
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (card && !act && !e.target.closest('.switch')) {
    const ids = state.automations.map((x) => x.id);
    openSlider('auto', ids, ids.indexOf(card.dataset.id));
    return;
  }
  if (!card || !act || act === 'toggle') return;
  const a = state.automations.find((x) => x.id === card.dataset.id);
  if (act === 'run') runAutomation(a.id, { manual: true });
  if (act === 'edit') openEditor(a);
  if (act === 'last') {
    const h = state.history.find((x) => x.automationId === a.id);
    if (h) openViewer(h.id);
  }
  if (act === 'del' && confirm(`“${a.name}” 자동화를 삭제할까요?`)) {
    state.automations = state.automations.filter((x) => x.id !== a.id);
    persist(); render(); toast('삭제했어요');
  }
});

$('#automation-list').addEventListener('change', (e) => {
  if (e.target.dataset.act !== 'toggle') return;
  const a = state.automations.find((x) => x.id === e.target.closest('[data-id]').dataset.id);
  a.enabled = e.target.checked;
  if (a.enabled) a.nextRunAt = computeNextRun(a.schedule, Date.now(), a.schedule.freq === 'interval' ? null : a.lastRunAt);
  persist(); render();
  toast(a.enabled ? '자동화를 켰어요' : '자동화를 일시정지했어요');
});

$('#history-list').addEventListener('click', (e) => {
  const c = e.target.closest('[data-hid]');
  if (c) openViewer(c.dataset.hid);
});

$('#template-cats').addEventListener('click', (e) => {
  const c = e.target.closest('[data-cat]');
  if (!c) return;
  state.tplCat = c.dataset.cat;
  renderTemplates();
});
$('#template-grid').addEventListener('click', (e) => {
  const c = e.target.closest('[data-tpl]');
  if (!c) return;
  const visible = TEMPLATES.map((t, i) => i).filter((i) => state.tplCat === '전체' || TEMPLATES[i].cat === state.tplCat);
  openSlider('tpl', visible, visible.indexOf(Number(c.dataset.tpl)));
});

$('#btn-new').addEventListener('click', () => openEditor());
$('#btn-new-empty').addEventListener('click', () => openEditor());
$('#viewer-close').addEventListener('click', () => $('#viewer').close());
$('#viewer-copy').addEventListener('click', async () => {
  const h = state.history.find((x) => x.id === $('#viewer').dataset.hid);
  try { await navigator.clipboard.writeText(h?.output || ''); toast('복사했어요'); } catch { toast('복사할 수 없습니다'); }
});
$('#btn-clear-history').addEventListener('click', () => {
  if (!state.history.length || !confirm('실행 기록을 모두 지울까요?')) return;
  state.history = []; persist(); render();
});

// 네비게이션
function go(view) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
  if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
}
document.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.view); }));
document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => go(b.dataset.goto)));

// 설정
const sf = $('#settings-form');
function fillSettings() {
  sf.apiKey.value = state.settings.apiKey;
  sf.model.value = state.settings.model;
  sf.effort.value = state.settings.effort;
  sf.persona.value = state.settings.persona;
  sf.notify.checked = state.settings.notify;
}
sf.addEventListener('submit', async (e) => {
  e.preventDefault();
  state.settings = {
    apiKey: sf.apiKey.value.trim(), model: sf.model.value, effort: sf.effort.value,
    persona: sf.persona.value.trim(), notify: sf.notify.checked,
  };
  if (state.settings.notify && 'Notification' in window && Notification.permission === 'default') {
    await Notification.requestPermission();
  }
  save(SKEY, state.settings);
  $('#settings-msg').textContent = '저장했어요.';
  renderEngine();
});
$('#btn-test').addEventListener('click', async () => {
  const msg = $('#settings-msg');
  const key = sf.apiKey.value.trim();
  if (!key) { msg.textContent = 'API 키를 먼저 입력하세요.'; return; }
  state.settings.apiKey = key;
  state.settings.model = sf.model.value;
  msg.textContent = '확인 중…';
  try {
    const client = await getClient();
    const r = await client.models.retrieve(state.settings.model);
    msg.textContent = `✓ 연결 성공: ${r.display_name || r.id}`;
  } catch (err) {
    msg.textContent = `✗ 연결 실패: ${err?.message || err}`;
  }
});

$('#btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ automations: state.automations, history: state.history }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hom-automations-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});
$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.automations)) throw new Error('형식 오류');
    state.automations = data.automations;
    state.history = Array.isArray(data.history) ? data.history : [];
    persist(); render(); toast('가져왔어요');
  } catch { toast('올바른 JSON 파일이 아닙니다'); }
  e.target.value = '';
});

// ---------- 전체 화면 슬라이드 ----------
const slider = { kind: null, items: [], index: 0, busy: false };

function slideHTML(kind, key) {
  if (kind === 'tpl') {
    const t = TEMPLATES[key];
    return `<div class="slide-inner">
      <div class="slide-hero">
        <div class="emoji">${t.emoji}</div>
        <h2>${esc(t.name)}</h2>
        <p>${esc(t.desc)}</p>
        <div class="meta" style="margin-top:14px"><span class="pill">${esc(t.cat)}</span><span class="pill">⏰ ${esc(describeSchedule(t.schedule))}</span>${t.webSearch ? '<span class="pill">🌐 웹 검색</span>' : ''}</div>
      </div>
      <div class="slide-section"><h3>에이전트가 하는 일</h3><div class="slide-prompt">${esc(t.prompt)}</div></div>
      <div class="slide-actions"><button class="btn primary" data-slide-act="use">이 템플릿으로 만들기</button></div>
    </div>`;
  }
  const a = state.automations.find((x) => x.id === key);
  if (!a) return '<div class="slide-inner"><p class="muted">삭제된 자동화입니다.</p></div>';
  const runs = state.history.filter((h) => h.automationId === a.id).slice(0, 5);
  return `<div class="slide-inner">
    <div class="slide-hero">
      <div class="emoji">⚡</div>
      <h2>${esc(a.name)}</h2>
      <p>${a.enabled ? '활성' : '일시정지'} · 실행 ${a.runCount || 0}회</p>
      <div class="meta" style="margin-top:14px"><span class="pill">⏰ ${esc(describeSchedule(a.schedule))}</span>${a.enabled && a.nextRunAt ? `<span class="pill">다음 ${formatDateTime(a.nextRunAt)}</span>` : ''}${a.webSearch ? '<span class="pill">🌐 웹 검색</span>' : ''}</div>
    </div>
    <div class="slide-section"><h3>에이전트가 하는 일</h3><div class="slide-prompt">${esc(a.prompt)}</div></div>
    <div class="slide-actions">
      <button class="btn primary" data-slide-act="run" ${state.running.has(a.id) ? 'disabled' : ''}>▶ 지금 실행</button>
      <button class="btn" data-slide-act="edit">편집</button>
    </div>
    <div class="slide-section"><h3>최근 실행</h3>
      ${runs.length ? `<div class="list">${runs.map((h) => `<div class="card hist" data-hid="${h.id}"><div class="row between"><span class="pill ${h.status === 'success' ? 'ok' : 'err'}">${h.status === 'success' ? '✓ 성공' : '! 실패'}</span><span class="muted small">${formatDateTime(h.startedAt)}</span></div><div class="snippet">${esc((h.output || '').replace(/[#*>`_]/g, '').slice(0, 200))}</div></div>`).join('')}</div>` : '<p class="muted">아직 실행 기록이 없습니다.</p>'}
    </div>
  </div>`;
}

function sliderChrome() {
  $('#slider-count').textContent = `${slider.index + 1} / ${slider.items.length}`;
  $('#slider-prev').disabled = slider.index === 0;
  $('#slider-next').disabled = slider.index === slider.items.length - 1;
  $('#slider-dots').innerHTML = slider.items.map((_, i) => `<button data-dot="${i}" class="${i === slider.index ? 'active' : ''}" aria-label="${i + 1}번째"></button>`).join('');
}

function openSlider(kind, items, index) {
  if (index < 0) return;
  Object.assign(slider, { kind, items, index, busy: false });
  const el = $('#slider');
  el.classList.remove('hidden', 'closing');
  $('#slider-stage').innerHTML = `<div class="slide">${slideHTML(kind, items[index])}</div>`;
  sliderChrome();
  document.body.style.overflow = 'hidden';
}

function closeSlider() {
  const el = $('#slider');
  if (el.classList.contains('hidden')) return;
  el.classList.add('closing');
  setTimeout(() => { el.classList.add('hidden'); el.classList.remove('closing'); document.body.style.overflow = ''; }, 240);
}

function goSlide(to) {
  if (slider.busy || to === slider.index || to < 0 || to >= slider.items.length) return;
  slider.busy = true;
  const dir = to > slider.index ? 1 : -1;
  const stage = $('#slider-stage');
  const old = stage.querySelector('.slide');
  const next = document.createElement('div');
  next.className = `slide ${dir > 0 ? 'enter-right' : 'enter-left'}`;
  next.innerHTML = slideHTML(slider.kind, slider.items[to]);
  stage.appendChild(next);
  next.getBoundingClientRect(); // 레이아웃 확정 후 전환 시작
  old.classList.add(dir > 0 ? 'leave-left' : 'leave-right');
  next.classList.remove('enter-right', 'enter-left');
  slider.index = to;
  sliderChrome();
  setTimeout(() => { old.remove(); slider.busy = false; }, 460);
}

$('#slider-prev').addEventListener('click', () => goSlide(slider.index - 1));
$('#slider-next').addEventListener('click', () => goSlide(slider.index + 1));
$('#slider-close').addEventListener('click', closeSlider);
$('#slider-dots').addEventListener('click', (e) => { const d = e.target.closest('[data-dot]'); if (d) goSlide(Number(d.dataset.dot)); });
document.addEventListener('keydown', (e) => {
  if ($('#slider').classList.contains('hidden') || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowRight') goSlide(slider.index + 1);
  if (e.key === 'ArrowLeft') goSlide(slider.index - 1);
  if (e.key === 'Escape') closeSlider();
});
let touchX = null;
$('#slider-stage').addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
$('#slider-stage').addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 50) goSlide(slider.index + (dx < 0 ? 1 : -1));
});
$('#slider-stage').addEventListener('click', (e) => {
  const h = e.target.closest('[data-hid]');
  if (h) { openViewer(h.dataset.hid); return; }
  const act = e.target.closest('[data-slide-act]')?.dataset.slideAct;
  if (!act) return;
  const key = slider.items[slider.index];
  if (act === 'use') { closeSlider(); openEditor(TEMPLATES[key], { fromTemplate: true }); }
  if (act === 'edit') { closeSlider(); openEditor(state.automations.find((x) => x.id === key)); }
  if (act === 'run') {
    runAutomation(key, { manual: true }).then(() => {
      if (!$('#slider').classList.contains('hidden') && slider.items[slider.index] === key) {
        $('#slider-stage .slide').innerHTML = slideHTML(slider.kind, key);
      }
    });
  }
});

// ---------- 시작 ----------
fillSettings();
renderTemplates();
render();
go(['automations', 'templates', 'history', 'settings'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'automations');
tick();
setInterval(tick, 15_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
