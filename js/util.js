/* 메이드키 — 공용 유틸 */
window.MK = window.MK || {};
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const pad2 = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const stamp = d => { d = d || new Date(); return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };

  /* 연락처 자동 하이픈 */
  function formatPhone(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.startsWith('02')) {
      if (d.length <= 2) return d;
      if (d.length <= 5) return d.slice(0, 2) + '-' + d.slice(2);
      if (d.length <= 9) return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
      return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6, 10);
    }
    if (d.length <= 3) return d;
    if (d.length <= 7) return d.slice(0, 3) + '-' + d.slice(3);
    if (d.length <= 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }
  const validPhone = v => /^(0\d{1,2})-?\d{3,4}-?\d{4}$/.test(v.trim());
  function bindPhone(input) {
    input.addEventListener('input', () => { input.value = formatPhone(input.value); });
  }

  /* 토스트 */
  let toastT;
  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + (kind || '');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* 모달 */
  function openModal(html, opts) {
    const m = $('#modal');
    $('#modalBody').innerHTML = html;
    m.classList.toggle('wide', !!(opts && opts.wide));
    m.hidden = false;
    document.body.classList.add('modal-open');
    const f = $('#modalBody [autofocus], #modalBody button');
    if (f) f.focus();
    return $('#modalBody');
  }
  function closeModal() {
    $('#modal').hidden = true;
    document.body.classList.remove('modal-open');
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  /* 저장소 — 의뢰 내역 */
  const KEY = 'madekey.requests.v1';
  const store = {
    all() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } },
    save(list) { localStorage.setItem(KEY, JSON.stringify(list)); },
    add(rec) {
      const list = store.all();
      list.unshift(rec);
      try { store.save(list); }
      catch (e) { // 용량 초과 시 이미지 제외하고 저장
        rec.thumb = null; list[0] = rec;
        try { store.save(list); } catch (e2) { list.pop(); store.save(list); }
      }
    },
    remove(id) { store.save(store.all().filter(r => r.id !== id)); },
    update(id, patch) { store.save(store.all().map(r => r.id === id ? Object.assign(r, patch) : r)); }
  };

  function newId(prefix) {
    const d = new Date();
    const ymd = String(d.getFullYear()).slice(2) + pad2(d.getMonth() + 1) + pad2(d.getDate());
    const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
    return prefix + '-' + ymd + '-' + rnd;
  }

  /* 서버 전송 (설정 시) */
  async function submit(rec) {
    store.add(rec);
    if (MK.CONFIG.submitEndpoint) {
      try {
        const res = await fetch(MK.CONFIG.submitEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) });
        if (!res.ok) throw new Error(res.status);
        store.update(rec.id, { synced: true });
        return { ok: true, remote: true };
      } catch (e) {
        return { ok: true, remote: false, error: String(e) };
      }
    }
    return { ok: true, remote: false };
  }

  function download(name, dataUrlOrBlob) {
    const a = document.createElement('a');
    a.download = name;
    a.href = typeof dataUrlOrBlob === 'string' ? dataUrlOrBlob : URL.createObjectURL(dataUrlOrBlob);
    document.body.appendChild(a); a.click(); a.remove();
    if (typeof dataUrlOrBlob !== 'string') setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* 필드 오류 표시 */
  function fieldError(input, msg) {
    const wrap = input.closest('.field') || input.parentElement;
    let e = wrap.querySelector('.err');
    if (!msg) { if (e) e.remove(); wrap.classList.remove('bad'); return true; }
    if (!e) { e = document.createElement('p'); e.className = 'err'; wrap.appendChild(e); }
    e.textContent = msg; wrap.classList.add('bad');
    return false;
  }

  /* IndexedDB 키-값 저장 (이미지 Blob 포함). 막힌 환경에서는 실패를 그대로 알린다 */
  const idb = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((ok, no) => {
      try {
        const r = indexedDB.open('madekey', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      } catch (e) { no(e); }
    }));
    const tx = (mode, fn) => open().then(db => new Promise((ok, no) => {
      const t = db.transaction('kv', mode), req = fn(t.objectStore('kv'));
      t.oncomplete = () => ok(req && req.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
    }));
    return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)) };
  })();

  Object.assign(MK, { idb, $, $$, esc, won, today, stamp, formatPhone, validPhone, bindPhone, toast, openModal, closeModal, store, newId, submit, download, fieldError });
})();
