/*
 * 메이드키 의뢰 · 예약 · 고객 공통 기능 (오늘, 의뢰, 예약·일정, 고객 페이지가 함께 사용)
 * 할 일 계산(tasks)은 apps-script/Code.gs의 dailyReport와 규칙을 같게 유지하세요.
 */
(function () {
  const { CFG, $$, esc, num, won, pad, todayISO, nowISO, localDate, fmtDateTime, phoneFmt, asList, toast, openModal, guard,
    SERVICES, SERVICE_DETAILS, REQUEST_STATUSES, SOURCES } = MK;

  // ---------------- 자주 바꾸는 목록 ----------------
  const BOOKING_TYPES = [
    { label: '타건·상담', min: 60, color: '#2b6cb0' },
    { label: '맡기기', min: 30, color: '#6b4fb5' },
    { label: '찾으러 옴', min: 30, color: '#1f7a5a' },
    { label: '클래스', min: 120, color: '#b8611a' },
    { label: '기타', min: 60, color: '#6d6b64' },
  ];
  const BOOKING_STATUSES = ['예정', '방문완료', '노쇼', '취소'];
  // 관리자 의뢰서에만 보이는 서비스 (고객용 페이지에는 없음)
  const ADMIN_SERVICES = [...SERVICES, '수리', '타건·상담'];
  const INSPECT = ['키 눌림', '스위치 휨', '이염 5개 이하', '스테빌 균형'];
  const FINISH = ['사용 설명', '보증카드', '리뷰 요청'];
  // 완료 전에 검사 항목을 확인할 서비스
  const WORK_SERVICES = ['커스텀 주문제작', '윤활', '흡음', '청소', '수리'];
  const OPEN = ['접수', '상담중', '작업중'];

  // ---------------- 계산 ----------------
  const digits = (p) => String(p || '').replace(/\D/g, '');
  const owed = (r) => (r.status === '취소' ? 0 : Math.max(0, num(r.quote) - num(r.deposit) - num(r.balance)));
  const paid = (r) => num(r.deposit) + num(r.balance);
  // 같은 연락처면 같은 고객. 연락처가 없으면 이름으로 구분
  const custKey = (x) => digits(x.phone) || (x.name ? 'n:' + String(x.name).trim() : '');
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  const dow = (iso) => { const [y, m, d] = iso.split('-').map(Number); return '일월화수목금토'[new Date(y, m - 1, d).getDay()]; };
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const fmtDay = (iso) => (isDate(iso) ? `${+iso.slice(5, 7)}월 ${+iso.slice(8)}일(${dow(iso)})` : esc(iso || ''));
  const dday = (iso) => {
    if (!isDate(iso)) return '';
    const n = Math.round((new Date(iso) - new Date(todayISO())) / 864e5);
    return n === 0 ? '오늘' : n > 0 ? `${n}일 뒤` : `${-n}일 지남`;
  };
  const typeOf = (b) => BOOKING_TYPES.find((t) => t.label === b.type) || BOOKING_TYPES[BOOKING_TYPES.length - 1];
  const mins = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const endTime = (b) => { const e = mins(b.time) + (num(b.duration) || 60); return `${pad(Math.floor(e / 60) % 24)}:${pad(e % 60)}`; };
  const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);

  function overlaps(list, b) {
    if (!isDate(b.date) || !b.time) return [];
    const s = mins(b.time), e = s + (num(b.duration) || 60);
    return list.filter((x) => x.id !== b.id && x.date === b.date && x.status === '예정' && mins(x.time) < e && mins(x.time) + (num(x.duration) || 60) > s);
  }

  function tasks(D, today = todayISO()) {
    const live = D.requests.filter((r) => r.status !== '취소'), books = D.bookings.filter((b) => b.status === '예정');
    return {
      today: books.filter((b) => b.date === today).sort(byTime),
      unchecked: books.filter((b) => b.date < today).sort(byTime),
      follow: live.filter((r) => r.followUpDate && r.followUpDate <= today).sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)),
      due: live.filter((r) => OPEN.includes(r.status) && r.dueDate && r.dueDate <= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      fresh: live.filter((r) => r.status === '접수').sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
      unpaid: live.filter((r) => r.status === '완료' && owed(r) > 0),
    };
  }

  // 의뢰 · 예약 · 판매 기록을 연락처로 묶어 고객 목록을 만듦
  function buildCustomers(D) {
    const map = new Map();
    const get = (x) => {
      const key = custKey(x); if (!key) return null;
      if (!map.has(key)) map.set(key, { key, name: '', phone: '', card: null, requests: [], bookings: [], sales: [], last: '' });
      const c = map.get(key);
      if (!c.name && x.name) c.name = x.name;
      if (!c.phone && x.phone) c.phone = x.phone;
      return c;
    };
    const seen = (c, day) => { if (day && day > c.last && day <= todayISO()) c.last = day; };
    (D.customers || []).forEach((x) => { const c = get(x); if (c) c.card = x; });
    [...D.requests].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).forEach((r) => { const c = get(r); if (c) { c.requests.push(r); seen(c, localDate(r.createdAt)); } });
    [...D.bookings].sort((a, b) => byTime(b, a)).forEach((b) => { const c = get(b); if (c) { c.bookings.push(b); if (b.status === '방문완료') seen(c, b.date); } });
    (D.sales || []).forEach((s) => {
      const m = String(s.customer || '').match(/^(.*?)\s*(0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4})/); if (!m) return;
      const c = get({ name: m[1].trim(), phone: m[2] }); c.sales.push(s); seen(c, s.date);
    });
    return [...map.values()].map((c) => Object.assign(c, {
      paid: c.requests.filter((r) => r.status !== '취소').reduce((s, r) => s + paid(r), 0), bought: c.sales.reduce((s, x) => s + num(x.revenue), 0), owed: c.requests.reduce((s, r) => s + owed(r), 0),
    }));
  }

  async function load(sheets = ['requests', 'bookings', 'customers', 'sales']) {
    const res = await guard(() => Promise.all(sheets.map((s) => API.call('list', { sheet: s }))), '불러오기 실패');
    return Object.fromEntries(sheets.map((s, i) => [s, res[i]]));
  }
  const saveReq = (item) => guard(() => API.call('upsert', { sheet: 'requests', item }), '저장 실패');

  // ---------------- 화면 조각 ----------------
  const statusTag = (s) => `<span class="tag ${{ 접수: 'warn', 상담중: 'info', 작업중: 'info', 완료: 'good', 예정: 'info', 방문완료: 'good', 노쇼: 'bad' }[s] || ''}">${esc(s)}</span>`;
  const typeTag = (b) => `<span class="tag" style="background:${typeOf(b).color}1f;color:${typeOf(b).color}">${esc(b.type || '예약')}</span>`;
  const opts = (list, cur, blank) => (blank !== undefined ? `<option value="">${blank}</option>` : '') + (cur && !list.includes(cur) ? [...list, cur] : list).map((o) => `<option${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('');
  const chips = (name, list, cur) => `<div class="chips">${list.map((v) => `<label class="chip"><input type="checkbox" name="${name}" value="${esc(v)}"${cur.includes(v) ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
  const field = (id, label, html, cls = '') => `<div class="field ${cls}"><label for="${id}">${label}</label>${html}</div>`;
  const input = (id, label, v, attr = '', cls = '') => field(id, label, `<input id="${id}" value="${esc(v ?? '')}" ${attr}>`, cls);
  const picked = (el, name) => $$(`input[name=${name}]:checked`, el).map((x) => x.value);

  /** 완료로 바꾸기 전에 빠진 검사와 남은 금액을 확인. 계속하면 저장할 값을, 멈추면 null을 돌려줌 */
  function statusPatch(r, status) {
    if (status === '완료' && r.status !== '완료') {
      const warn = [];
      const checks = asList(r.checks), missing = INSPECT.filter((c) => !checks.includes(c));
      if (asList(r.services).some((s) => WORK_SERVICES.includes(s)) && missing.length) warn.push('검사하지 않은 항목: ' + missing.join(', '));
      if (owed(Object.assign({}, r, { status }))) warn.push('아직 받을 금액: ' + won(owed(r)));
      if (warn.length && !confirm(warn.join('\n') + '\n\n그래도 완료로 바꿀까요?')) return null;
      return { status, doneAt: nowISO() };
    }
    return status === '완료' ? { status } : { status, doneAt: '' };
  }

  /** 의뢰서 창. r에 id가 없으면 새 의뢰. onDone은 저장·삭제 뒤 호출 */
  function openRequest(r, D, onDone = () => {}) {
    r = Object.assign({ status: '접수', source: '매장 방문', services: [], details: [], checks: [] }, r);
    const isNew = !r.id;
    const m = openModal(`
      <h2>${isNew ? '새 의뢰 등록' : `의뢰 · ${esc(r.name)}`}</h2>
      ${isNew ? '' : `<p class="small muted" style="margin:-8px 0 14px">접수 ${fmtDateTime(r.createdAt)}${r.doneAt ? ` · 완료 ${fmtDateTime(r.doneAt)}` : ''}</p>`}
      <form id="rf" novalidate>
        <h3>고객</h3>
        <div class="form-grid">
          ${input('rName', '이름', r.name, 'autocomplete="off"')}
          ${input('rPhone', '연락처', r.phone, 'inputmode="tel" autocomplete="off" placeholder="010-0000-0000"')}
          ${field('rSource', '유입 경로', `<select id="rSource">${opts(SOURCES, r.source, '선택 안 함')}</select>`)}
          ${field('rContact', '연락 방법', `<select id="rContact">${opts(['전화', '문자', '카카오톡', '채널 메시지'], r.contactBy, '선택 안 함')}</select>`)}
        </div>
        <p class="small" id="custHint" style="margin:8px 0 0"></p>

        <h3 class="sec">의뢰 내용</h3>
        ${chips('services', [...new Set([...ADMIN_SERVICES, ...asList(r.services)])], asList(r.services))}
        <details class="more"${asList(r.details).length ? ' open' : ''}><summary>세부 작업 고르기</summary>${chips('details', [...new Set([...SERVICE_DETAILS.flatMap((g) => g.items), ...asList(r.details)])], asList(r.details))}</details>
        <div class="form-grid" style="margin-top:12px">
          ${input('rProduct', '제품 · 모델', r.product)}
          ${input('rBudget', '예산', r.budget)}
          ${field('rMsg', '요청사항', `<textarea id="rMsg">${esc(r.message || '')}</textarea>`, 'full')}
        </div>

        <h3 class="sec">일정과 연락</h3>
        <div class="form-grid">
          ${input('rWish', '고객 희망일', r.wishDate, isDate(r.wishDate) || !r.wishDate ? 'type="date"' : '')}
          ${input('rDue', '완료 예정일', r.dueDate, 'type="date"')}
          ${input('rFollow', '다음 연락일', r.followUpDate, 'type="date"')}
          ${input('rFollowNote', '연락할 내용', r.followUpNote, 'placeholder="예: 하우징 색상 확인"')}
        </div>
        <div class="chips" style="margin-top:8px" aria-label="다음 연락일 빠르게 고르기">${[[1, '내일'], [3, '3일 뒤'], [7, '1주 뒤'], [14, '2주 뒤']].map(([n, l]) => `<button type="button" class="sm" data-follow="${n}">${l} 연락</button>`).join('')}</div>

        <h3 class="sec">금액</h3>
        <div class="form-grid">
          ${input('rQuote', '견적 금액', r.quote, 'inputmode="numeric" class="money"')}
          ${input('rDeposit', '선금', r.deposit, 'inputmode="numeric" class="money"')}
          ${input('rBalance', '받은 잔금', r.balance, 'inputmode="numeric" class="money"')}
          <div class="field"><span class="label">남은 금액</span><output id="rOwed" class="owed"></output></div>
        </div>

        <h3 class="sec">검사와 마무리</h3>
        ${chips('checks', [...new Set([...INSPECT, ...FINISH, ...asList(r.checks)])], asList(r.checks))}

        <div class="form-grid" style="margin-top:18px">
          ${field('rStatus', '상태', `<select id="rStatus">${opts(REQUEST_STATUSES, r.status)}</select>`)}
          ${field('rMemo', '관리자 메모', `<textarea id="rMemo" placeholder="상담 내용, 견적 근거 등">${esc(r.adminMemo || '')}</textarea>`, 'full')}
          <label class="full small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="rAgree" style="width:18px;height:18px"${r.agree === true ? ' checked' : ''}> 개인정보 수집 · 이용 동의를 받았습니다</label>
        </div>
        <div class="actions sticky">
          ${isNew ? '' : '<button type="button" class="danger" id="rDel">삭제</button><button type="button" id="rMsgBtn">문자 문구</button>'}
          <span style="flex:1"></span>
          <button type="button" id="rBook">저장하고 예약 잡기</button>
          <button class="primary" type="submit">저장</button>
        </div>
      </form>`, { wide: true, confirmClose: true });
    const el = m.el, q = (s) => el.querySelector(s);

    const calc = () => {
      const o = num(q('#rQuote').value) - num(q('#rDeposit').value) - num(q('#rBalance').value);
      q('#rOwed').textContent = !num(q('#rQuote').value) ? '견적 없음' : o < 0 ? `${won(-o)} 더 받음` : won(o);
      q('#rOwed').className = 'owed ' + (num(q('#rQuote').value) && o ? 'neg' : '');
    };
    const hint = () => {
      const key = digits(q('#rPhone').value);
      const c = key.length >= 9 && buildCustomers(D).find((x) => x.key === key);
      const past = c ? c.requests.filter((x) => x.id !== r.id) : [];
      q('#custHint').innerHTML = c && (past.length || c.card) ? `<b>${esc(c.name)}</b> 고객 · 다른 의뢰 ${past.length}건${past[0] ? ` (최근 ${localDate(past[0].createdAt)} ${esc(asList(past[0].services).join(', '))})` : ''}${c.card && c.card.favSwitch ? ` · ${esc(c.card.favSwitch)}` : ''}${c.card && c.card.memo ? ` · ${esc(c.card.memo)}` : ''}` : '';
      if (c && !q('#rName').value.trim()) q('#rName').value = c.name;
    };
    $$('.money', el).forEach((i) => {
      const f = () => (i.value = i.value.trim() === '' ? '' : num(i.value).toLocaleString('ko-KR'));
      f(); i.addEventListener('blur', f); i.addEventListener('input', calc);
    });
    q('#rPhone').addEventListener('input', (e) => { e.target.value = phoneFmt(e.target.value); hint(); });
    $$('[data-follow]', el).forEach((b) => b.addEventListener('click', () => { q('#rFollow').value = addDays(todayISO(), +b.dataset.follow); q('#rFollow').dispatchEvent(new Event('input', { bubbles: true })); q('#rFollowNote').focus(); }));
    calc(); hint();

    async function save() {
      const money = (id) => (q(id).value.trim() === '' ? '' : num(q(id).value));
      const item = {
        name: q('#rName').value.trim(), phone: q('#rPhone').value.trim(), source: q('#rSource').value, contactBy: q('#rContact').value,
        services: picked(el, 'services'), details: picked(el, 'details'), product: q('#rProduct').value.trim(), budget: q('#rBudget').value.trim(), message: q('#rMsg').value.trim(),
        wishDate: q('#rWish').value, dueDate: q('#rDue').value, followUpDate: q('#rFollow').value, followUpNote: q('#rFollowNote').value.trim(),
        quote: money('#rQuote'), deposit: money('#rDeposit'), balance: money('#rBalance'),
        checks: picked(el, 'checks'), adminMemo: q('#rMemo').value.trim(), agree: q('#rAgree').checked,
      };
      if (!item.name) { q('#rName').focus(); toast('이름을 입력하세요 (모르면 채널 닉네임)'); return null; }
      if (!item.services.length && !item.message) { toast('서비스를 고르거나 요청사항을 적어 주세요'); return null; }
      const patch = statusPatch(Object.assign({}, r, item), q('#rStatus').value);
      if (!patch) return null;
      if (r.id) item.id = r.id;
      const btns = $$('.actions button', el); btns.forEach((b) => (b.disabled = true));
      try { r = await saveReq(Object.assign(item, patch)); m.setClean(); return r; }
      catch (e) { return null; }
      finally { btns.forEach((b) => (b.disabled = false)); }
    }
    q('#rf').addEventListener('submit', async (e) => { e.preventDefault(); if (await save()) { m.close(); toast('저장했습니다'); onDone(); } });
    q('#rBook').addEventListener('click', async () => {
      const s = await save(); if (!s) return;
      m.close(); await onDone();
      openBooking({ requestId: s.id, name: s.name, phone: s.phone, source: s.source, date: isDate(s.wishDate) && s.wishDate >= todayISO() ? s.wishDate : '' }, D, onDone);
    });
    if (!isNew) {
      q('#rMsgBtn').addEventListener('click', () => openMessage(r, 'request'));
      q('#rDel').addEventListener('click', async () => {
        if (!confirm('이 의뢰를 삭제할까요? 되돌릴 수 없습니다.')) return;
        await guard(() => API.call('remove', { sheet: 'requests', id: r.id }), '삭제 실패');
        m.close(); toast('삭제했습니다'); onDone();
      });
    }
  }

  /** 예약 창. b에 id가 없으면 새 예약 */
  function openBooking(b, D, onDone = () => {}) {
    const isNew = !b.id;
    b = Object.assign({ date: todayISO(), time: '14:00', type: BOOKING_TYPES[0].label, status: '예정', people: 1, source: '매장 방문' }, b);
    if (!b.date) b.date = todayISO();
    if (!b.duration) b.duration = typeOf(b).min;
    const m = openModal(`
      <h2>${isNew ? '새 예약' : '예약 수정'}</h2>
      <form id="bf" novalidate>
        <div class="form-grid">
          ${input('bDate', '날짜', b.date, 'type="date"')}
          ${input('bTime', '시간', b.time, 'type="time" step="600"')}
          ${field('bType', '종류', `<select id="bType">${opts(BOOKING_TYPES.map((t) => t.label), b.type)}</select>`)}
          ${input('bDur', '소요 시간(분)', b.duration, 'type="number" min="10" step="10"')}
          ${input('bName', '이름', b.name, 'autocomplete="off"')}
          ${input('bPhone', '연락처', b.phone, 'inputmode="tel" autocomplete="off"')}
          ${input('bPeople', '인원', b.people, 'type="number" min="1"')}
          ${field('bSource', '유입 경로', `<select id="bSource">${opts(SOURCES, b.source, '선택 안 함')}</select>`)}
          ${field('bStatus', '상태', `<select id="bStatus">${opts(BOOKING_STATUSES, b.status)}</select>`)}
          ${field('bMemo', '메모', `<textarea id="bMemo" placeholder="준비할 것, 요청한 내용">${esc(b.memo || '')}</textarea>`, 'full')}
        </div>
        <p id="bWarn" class="notice hidden" style="margin:12px 0 0"></p>
        <div class="actions">
          ${isNew ? '' : '<button type="button" class="danger" id="bDel">삭제</button><button type="button" id="bMsg">문자 문구</button>'}
          <span style="flex:1"></span><button class="primary" type="submit">저장</button>
        </div>
      </form>`, { confirmClose: true });
    const el = m.el, q = (s) => el.querySelector(s);
    const read = () => ({
      date: q('#bDate').value, time: q('#bTime').value, type: q('#bType').value, duration: num(q('#bDur').value) || 60, status: q('#bStatus').value,
      name: q('#bName').value.trim(), phone: q('#bPhone').value.trim(), people: num(q('#bPeople').value) || 1, source: q('#bSource').value, memo: q('#bMemo').value.trim(), requestId: b.requestId || '',
    });
    const warn = () => {
      const x = Object.assign(read(), { id: b.id }); const o = x.status === '예정' ? overlaps(D.bookings, x) : [];
      q('#bWarn').classList.toggle('hidden', !o.length);
      q('#bWarn').textContent = o.length ? '시간이 겹치는 예약: ' + o.map((y) => `${y.time}~${endTime(y)} ${y.name}(${y.type})`).join(', ') : '';
    };
    q('#bType').addEventListener('change', () => { q('#bDur').value = typeOf({ type: q('#bType').value }).min; warn(); });
    q('#bPhone').addEventListener('input', (e) => {
      e.target.value = phoneFmt(e.target.value);
      const c = digits(e.target.value).length >= 9 && buildCustomers(D).find((x) => x.key === digits(e.target.value));
      if (c && !q('#bName').value.trim()) q('#bName').value = c.name;
    });
    q('#bf').addEventListener('input', warn); warn();
    q('#bf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const item = read();
      if (!isDate(item.date) || !item.time) return toast('날짜와 시간을 입력하세요');
      if (!item.name) { q('#bName').focus(); return toast('이름을 입력하세요'); }
      if (b.id) item.id = b.id;
      const btn = q('[type=submit]'); btn.disabled = true;
      try {
        const s = await saveBooking(item);
        m.close(); if (!s.calendarError) toast('예약을 저장했습니다'); onDone();
      } catch (err) { btn.disabled = false; }
    });
    if (!isNew) {
      q('#bMsg').addEventListener('click', () => openMessage(Object.assign({}, b, read()), 'booking'));
      q('#bDel').addEventListener('click', async () => {
        if (!confirm('이 예약을 삭제할까요? 기록을 남기려면 상태를 취소로 바꾸세요.')) return;
        await guard(() => API.call('remove', { sheet: 'bookings', id: b.id }), '삭제 실패');
        m.close(); toast('삭제했습니다'); onDone();
      });
    }
  }
  async function saveBooking(item) {
    const s = await guard(() => API.call('upsert', { sheet: 'bookings', item }), '저장 실패');
    if (s.calendarError) toast('예약은 저장했지만 구글 캘린더에는 등록하지 못했습니다: ' + s.calendarError, 6000);
    return s;
  }

  /** 연락을 마쳤을 때: 메모에 남기고 다음 연락일을 지우거나 다시 잡음 */
  function openContacted(r, onDone = () => {}) {
    const m = openModal(`<h2>${esc(r.name)} 고객에게 연락했나요?</h2>
      <p style="margin:0 0 12px">${esc(r.followUpNote || '연락하기')} ${r.phone ? `· <a href="tel:${digits(r.phone)}">${esc(r.phone)}</a>` : ''}</p>
      <form id="cf">${field('cNote', '연락 결과', '<textarea id="cNote" placeholder="예: 다음 주에 방문하기로 함"></textarea>')}
      ${input('cNext', '다음 연락일 (필요할 때만)', '', 'type="date"')}
      <div class="actions"><button type="button" id="cMsg">문자 문구</button><span style="flex:1"></span><button class="primary" type="submit">연락 완료</button></div></form>`, { confirmClose: true });
    m.el.querySelector('#cMsg').addEventListener('click', () => openMessage(r, 'request', 'follow'));
    m.el.querySelector('#cf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const note = m.el.querySelector('#cNote').value.trim(), next = m.el.querySelector('#cNext').value;
      const line = `[${todayISO()} 연락] ${note || r.followUpNote || '연락함'}`;
      await saveReq({ id: r.id, adminMemo: [r.adminMemo, line].filter(Boolean).join('\n'), followUpDate: next, followUpNote: next ? r.followUpNote || '' : '' });
      m.close(); toast('기록했습니다'); onDone();
    });
  }

  // ---------------- 문자 문구 ----------------
  function messages(x, kind) {
    const hi = `안녕하세요 ${x.name}님, ${CFG.SHOP_NAME}입니다.`;
    const addr = CFG.SHOP_ADDRESS ? `\n위치: ${CFG.SHOP_ADDRESS}` : '';
    if (kind === 'booking') return {
      confirm: ['예약 확인', `${hi}\n${fmtDay(x.date)} ${x.time} ${x.type} 예약이 확정되었습니다.${addr}\n일정이 바뀌면 미리 알려 주세요.`],
      remind: ['방문 전 안내', `${hi}\n${fmtDay(x.date)} ${x.time}에 뵙겠습니다.${addr}\n일정이 바뀌면 미리 알려 주세요.`],
    };
    const o = owed(x), svc = asList(x.services).join(', ') || '의뢰';
    return {
      got: ['접수 안내', `${hi}\n${svc} 의뢰를 접수했습니다. 확인 후 안내드리겠습니다.`],
      quote: ['견적 안내', `${hi}\n${svc} 견적은 ${num(x.quote) ? won(x.quote) : '(금액)'}입니다.${isDate(x.dueDate) ? `\n완료 예정일은 ${fmtDay(x.dueDate)}입니다.` : ''}\n진행을 원하시면 답장 부탁드립니다.`],
      follow: ['후속 연락', `${hi}\n${x.followUpNote ? x.followUpNote + ' 건으로 ' : `${svc} 건으로 `}연락드립니다. 편하실 때 답장 부탁드립니다.`],
      done: ['작업 완료', `${hi}\n맡기신 ${svc} 작업이 완료되었습니다. 편하실 때 방문해 주세요.${o ? `\n남은 금액은 ${won(o)}입니다.` : ''}${addr}`],
      review: ['리뷰 요청', `${hi}\n키보드는 잘 쓰고 계신가요? 이용 후기를 남겨 주시면 큰 도움이 됩니다.${CFG.REVIEW_URL ? '\n' + CFG.REVIEW_URL : ''}`],
    };
  }
  function openMessage(x, kind, first) {
    const T = messages(x, kind); first = first || (kind === 'request' ? { 접수: 'got', 상담중: 'quote', 완료: 'review' }[x.status] || 'done' : 'confirm');
    const m = openModal(`<h2>문자 문구</h2>
      <div class="form-grid">${field('mKind', '종류', `<select id="mKind">${Object.entries(T).map(([k, v]) => `<option value="${k}"${k === first ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>`)}</div>
      ${field('mText', '내용 (고쳐서 쓸 수 있습니다)', '<textarea id="mText" rows="7"></textarea>', 'mt')}
      <p class="small muted" style="margin:8px 0 0">자동으로 보내지 않습니다. 복사해서 문자나 채팅에 붙여 넣으세요.</p>
      <div class="actions">${x.phone ? '<a class="btn" id="mSms">문자 앱 열기</a>' : ''}<button class="primary" id="mCopy">복사</button></div>`);
    const text = m.el.querySelector('#mText'), sms = m.el.querySelector('#mSms');
    const link = () => { if (sms) sms.href = `sms:${digits(x.phone)}?body=${encodeURIComponent(text.value)}`; };
    const fill = () => { text.value = T[m.el.querySelector('#mKind').value][1]; link(); };
    m.el.querySelector('#mKind').addEventListener('change', fill); text.addEventListener('input', link); fill();
    m.el.querySelector('#mCopy').addEventListener('click', () => copy(text.value, text));
  }
  async function copy(s, el) {
    try { await navigator.clipboard.writeText(s); toast('복사했습니다'); }
    catch (e) { // http·파일로 열었을 때
      if (el) el.select();
      toast(el && document.execCommand('copy') ? '복사했습니다' : '복사하지 못했습니다. 직접 선택해 복사하세요');
    }
  }

  window.MKW = {
    BOOKING_TYPES, BOOKING_STATUSES, ADMIN_SERVICES, INSPECT, FINISH, OPEN, digits, owed, paid, custKey, addDays, dow, isDate, fmtDay, dday, typeOf, endTime, byTime, overlaps,
    tasks, buildCustomers, load, saveReq, saveBooking, statusTag, typeTag, statusPatch, openRequest, openBooking, openContacted, openMessage, messages, copy, field, input,
  };
})();
