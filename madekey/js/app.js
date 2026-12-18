/* 메이드키 — 화면 동작 */
(function () {
  const { $, $$, esc, won } = MK;
  const S = {};                 // 화면 상태
  const MM = MK.CONFIG.keycapMM;  // 키캡 인쇄 한 변 (mm)

  /* ═════════ 공용 ═════════ */
  function radioGroup(host, items, current, render, onPick) {
    host.innerHTML = items.map(it => render(it, it.id === current)).join('');
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-v]');
      if (!b || !host.contains(b)) return;
      $$('[data-v]', host).forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.classList.toggle('on', on); });
      onPick(b.dataset.v);
    });
  }
  function bindStepper(wrap, input, onChange) {
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-step]'); if (!b) return;
      const v = MK.clamp((parseInt(input.value, 10) || 0) + parseInt(b.dataset.step, 10), +input.min, +input.max);
      input.value = v; onChange(v);
    });
    input.addEventListener('input', () => { const v = parseInt(input.value, 10); if (v >= +input.min && v <= +input.max) onChange(v); });
    input.addEventListener('change', () => { input.value = MK.clamp(parseInt(input.value, 10) || +input.min, +input.min, +input.max); onChange(+input.value); });
  }
  function bindDrop(label, onFiles) {
    const input = $('input[type=file]', label);
    input.addEventListener('change', () => { if (input.files.length) onFiles(Array.from(input.files)); input.value = ''; });
    ['dragenter', 'dragover'].forEach(t => label.addEventListener(t, e => { e.preventDefault(); label.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => label.addEventListener(t, e => { e.preventDefault(); label.classList.remove('over'); }));
    label.addEventListener('drop', e => { const f = Array.from(e.dataTransfer.files || []).filter(x => /^image\//.test(x.type)); if (f.length) onFiles(f); });
  }
  function checkCustomer(prefix) {
    const n = $('#' + prefix + 'Name'), p = $('#' + prefix + 'Phone');
    let ok = MK.fieldError(n, n.value.trim().length >= 2 ? '' : '이름을 2자 이상 입력하세요');
    ok = MK.fieldError(p, MK.validPhone(p.value) ? '' : '연락처를 010-0000-0000 형식으로 입력하세요') && ok;
    return ok;
  }
  function thumbOf(canvas, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    const w = canvas.width, h = canvas.height, s = Math.min(w, h);
    g.drawImage(canvas, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.82);
  }
  async function finishSubmit(rec, form) {
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    const r = await MK.submit(rec);
    btn.disabled = false;
    updateBadge();
    const rows = summary(rec).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('');
    MK.openModal(
      '<div class="done-art"><img src="assets/mascot-sm.webp" alt=""><span class="done-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg></span></div>' +
      '<h2>의뢰가 등록되었습니다</h2>' +
      '<p class="hint">접수번호</p><p class="done-no">' + esc(rec.id) + '</p>' +
      '<dl class="kv">' + rows + '</dl>' +
      '<p class="hint">' + (r.remote ? '담당자에게 전달되었습니다. ' : '이 브라우저의 접수 내역에 저장되었습니다. ') + '1영업일 안에 ' + esc(rec.customer.phone) + '로 연락드립니다.</p>' +
      '<div class="btns" style="margin-top:16px"><a class="cap" href="#/history" data-close>접수 내역 보기</a><button type="button" class="cap primary" data-close autofocus>확인</button></div>'
    );
  }
  function bindViewbar(scope, viewer) {
    $$(scope + ' .viewbar [data-view]').forEach(b => b.addEventListener('click', () => {
      $$(scope + ' .viewbar button').forEach(x => x.classList.toggle('on', x === b));
      if (viewer()) viewer().setMode(b.dataset.view);
    }));
  }
  /* 등록 전 남은 필수 항목 안내 */
  const FORM_OF = { kc: 'keycap', kb: 'keyboard', rp: 'repair' };
  function todo(prefix) {
    const miss = [];
    if (prefix === 'kc' && (!S.kc.img || S.kc.sample)) miss.push('내 이미지');
    if (prefix === 'rp') {
      if (!$('#rpModel').value.trim()) miss.push('키보드 모델');
      if (!S.rp.sym.size) miss.push('고장 증상');
    }
    if ($('#' + prefix + 'Name').value.trim().length < 2) miss.push('이름');
    if (!MK.validPhone($('#' + prefix + 'Phone').value)) miss.push('연락처');
    const el = $('#p-' + FORM_OF[prefix] + ' [data-todo]');
    el.classList.toggle('ready', !miss.length);
    const last = miss.length ? miss[miss.length - 1] : '', code = last.charCodeAt(last.length - 1) - 0xAC00;
    const josa = code >= 0 && code < 11172 && code % 28 ? '을' : '를';
    el.textContent = miss.length ? miss.join(', ') + josa + ' 입력하면 등록할 수 있어요' : '등록할 준비가 됐어요';
    return miss;
  }
  function customer(prefix) { return { name: $('#' + prefix + 'Name').value.trim(), phone: $('#' + prefix + 'Phone').value.trim() }; }

  /* ═════════ 1. 키캡 크기 변환기 ═════════ */
  S.conv = { items: [], urls: new Map(), seq: 0 };
  const TILE_PX = MK.CAP_PX * 2;            // 600dpi 상당으로 여유 있게 렌더

  function convInit() {
    $('#capPx').textContent = MK.CAP_PX;
    bindDrop($('#convDrop'), files => files.forEach(f => MK.loadFile(f).then(img => convAdd(img, f.name, 1, { blob: f })).catch(err => MK.toast(f.name + ': ' + err.message, 'bad'))));
    $('#sheetGap').addEventListener('change', convSheet);
    $('#sheetMarks').addEventListener('change', convSheet);
    $('#convClear').addEventListener('click', () => {
      if (!S.conv.items.length) return;
      MK.openModal('<h2>이미지를 모두 지울까요?</h2><p class="hint">인쇄 시트에 담긴 ' + S.conv.items.length + '장의 이미지와 저장된 작업이 지워집니다.</p><div class="btns" style="margin-top:16px"><button type="button" class="cap" data-close>취소</button><button type="button" class="cap primary" id="convClearOk">모두 지우기</button></div>');
      $('#convClearOk').addEventListener('click', () => { S.conv.items = []; S.conv.urls.clear(); $('#convItems').innerHTML = ''; convSheet(); MK.closeModal(); });
    });
    $('#sheetPrint').addEventListener('click', () => { if (!convTiles().length) return MK.toast('인쇄할 이미지가 없습니다', 'bad'); MK.printSheets(convTiles(), convOpt()); });
    $('#sheetPng').addEventListener('click', () => {
      const t = convTiles(); if (!t.length) return MK.toast('저장할 이미지가 없습니다', 'bad');
      MK.sheetPNGs(t, convOpt()).forEach((c, i) => MK.download('madekey-' + MM + 'mm-A4-' + (i + 1) + '.png', c.toDataURL('image/png')));
    });
    convRestore().then(ok => {
      if (ok) return;
      return Promise.all([MK.sample('mascot'), MK.sample('cat'), MK.sample('wave'), MK.sample('night')]).then(([m, a, b, c]) => {
        if (S.conv.items.length) return;
        convAdd(m, '예시 · 메이드키 공룡.png', 6); convAdd(a, '예시 · 고양이.png', 4); convAdd(b, '예시 · 파도.png', 4); convAdd(c, '예시 · 밤하늘.png', 4);
      });
    }).finally(() => { S.conv.ready = true; });
  }

  /* ── 작업 자동 저장: 이미지 원본(Blob)·위치·수량·배경·시트 설정을 IndexedDB에 ── */
  const imgBlob = img => new Promise(ok => {
    const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0); c.toBlob(ok, 'image/png');
  });
  let saveT = 0;
  function convSave() {
    if (!S.conv.ready) return;
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      try {
        const items = [];
        for (const it of S.conv.items) {
          if (!it.blob) it.blob = await imgBlob(it.img);
          items.push({ name: it.name, blob: it.blob, crop: it.crop, copies: it.copies, bg: it.bg, tol: it.tol });
        }
        await MK.idb.set('conv', { v: 1, gap: $('#sheetGap').value, marks: $('#sheetMarks').checked, items, at: Date.now() });
        convSavedMark('자동 저장됨');
      } catch (e) { convSavedMark('이 환경에서는 저장되지 않아요', true); }
    }, 500);
  }
  function convSavedMark(t, bad) { const el = $('#convSaved'); el.hidden = false; el.textContent = t; el.classList.toggle('bad', !!bad); }
  async function convRestore() {
    let st;
    try { st = await MK.idb.get('conv'); } catch (e) { return false; }
    if (!st || !st.items) return false;
    $('#sheetGap').value = st.gap; $('#sheetMarks').checked = st.marks;
    const imgs = await Promise.all(st.items.map(r => MK.loadFile(r.blob).catch(() => null)));
    imgs.forEach((img, i) => { if (img) { const r = st.items[i]; convAdd(img, r.name, r.copies, r); } });
    convSheet();
    if (st.items.length) convSavedMark('저장된 작업을 불러왔어요');
    return true;
  }
  const convOpt = () => ({ gap: +$('#sheetGap').value, marks: $('#sheetMarks').checked, margin: 10 });
  const convTiles = () => S.conv.items.map(it => ({ canvas: it.tile, copies: it.copies, item: it }));

  const BG_OPTS = [['orig', '원본'], ['white', '흰색'], ['clear', '투명']];
  function convAdd(img, name, copies, saved) {
    saved = saved || {};
    const it = { id: ++S.conv.seq, img, name, crop: Object.assign(MK.defaultCrop(), saved.crop), copies: copies == null ? 1 : copies, bg: saved.bg || 'orig', tol: saved.tol || 24, blob: saved.blob || null, tile: document.createElement('canvas') };
    S.conv.items.push(it);
    const el = document.createElement('article');
    el.className = 'item'; el.dataset.id = it.id;
    el.innerHTML =
      '<canvas width="400" height="400" aria-label="' + esc(name) + ' 크롭, 드래그로 위치 이동"></canvas>' +
      '<div class="item-body">' +
      '<div class="item-name" title="' + esc(name) + '">' + esc(name) + '</div>' +
      '<label class="zoom"><span>확대</span><input type="range" min="1" max="4" step="0.01" value="' + it.crop.zoom + '" data-zoom aria-label="확대"></label>' +
      '<div class="bgrow"><span>배경</span><div class="seg mini" role="radiogroup" aria-label="배경">' + BG_OPTS.map(([v, t]) => '<button type="button" role="radio" data-bg="' + v + '" aria-checked="' + (it.bg === v) + '">' + t + '</button>').join('') + '</div></div>' +
      '<label class="zoom tol"' + (it.bg === 'orig' ? ' hidden' : '') + '><span>민감도</span><input type="range" min="6" max="80" step="1" value="' + it.tol + '" data-tol aria-label="배경 지우기 민감도"></label>' +
      '<div class="item-row"><div class="stepper"><button type="button" data-step="-1" aria-label="수량 줄이기">−</button><input type="number" min="0" max="117" value="' + it.copies + '" aria-label="인쇄 수량"><button type="button" data-step="1" aria-label="수량 늘리기">+</button></div>' +
      '<div class="icons">' +
      '<button type="button" class="icon-btn" data-rot aria-label="90도 회전" title="90° 회전"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5"/></svg></button>' +
      '<button type="button" class="icon-btn" data-png aria-label="PNG 저장" title="PNG 저장"><svg viewBox="0 0 24 24"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/></svg></button>' +
      '<button type="button" class="icon-btn danger" data-del aria-label="삭제" title="삭제"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12"/></svg></button>' +
      '</div></div></div>';
    $('#convItems').appendChild(el);
    it.view = $('canvas', el);
    const src = () => MK.bgSource(it.img, it.bg, it.tol), clear = () => it.bg === 'clear';
    const draw = final => {
      el.classList.toggle('clear', clear());
      MK.renderSquare(src(), it.crop, 400, it.view, clear());
      if (final) { MK.renderSquare(src(), it.crop, TILE_PX, it.tile, clear()); S.conv.urls.set(it, clear() ? it.tile.toDataURL('image/png') : it.tile.toDataURL('image/jpeg', 0.9)); convSheet(); }
    };
    const redraw = () => { el.classList.add('busy'); setTimeout(() => { draw(true); el.classList.remove('busy'); }, 20); };
    $('.bgrow', el).addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      it.bg = b.dataset.bg;
      $$('[data-bg]', el).forEach(x => x.setAttribute('aria-checked', x === b));
      $('.tol', el).hidden = it.bg === 'orig';
      redraw();
    });
    const tolIn = $('[data-tol]', el);
    tolIn.addEventListener('change', () => { it.tol = +tolIn.value; redraw(); });
    MK.attachCropper(it.view, () => it, draw);
    const zoom = $('[data-zoom]', el);
    zoom.addEventListener('input', () => { it.crop.zoom = +zoom.value; draw(false); });
    zoom.addEventListener('change', () => draw(true));
    it.view.addEventListener('wheel', () => { zoom.value = it.crop.zoom; });
    $('[data-rot]', el).addEventListener('click', () => { it.crop.rot = (it.crop.rot + 90) % 360; draw(true); });
    bindStepper($('.stepper', el), $('.stepper input', el), v => { it.copies = v; convSheet(); });
    $('[data-png]', el).addEventListener('click', () => {
      const c = MK.renderSquare(src(), it.crop, MK.CAP_PX, null, clear());
      MK.download(it.name.replace(/\.[^.]+$/, '') + '-' + MM + 'mm-300dpi.png', c.toDataURL('image/png'));
    });
    $('[data-del]', el).addEventListener('click', () => {
      S.conv.items = S.conv.items.filter(x => x !== it); S.conv.urls.delete(it); el.remove(); convSheet();
    });
    draw(true);
    return it;
  }

  function convSheet() {
    const tiles = convTiles();
    const urls = new Map(tiles.map(t => [t, S.conv.urls.get(t.item)]));
    const { html, L } = MK.previewHTML(tiles, convOpt(), urls);
    $('#sheetPreview').innerHTML = html;
    $('#sheetCount').textContent = L.count + '개 · ' + L.pages.length + '장';
    $('#convEmpty').hidden = S.conv.items.length > 0;
    $('#convN').textContent = S.conv.items.length;
    $('#convClear').hidden = !S.conv.items.length;
    convSave();
  }

  /* ═════════ 2-2. 커스텀 키캡 ═════════ */
  S.kc = { img: null, crop: MK.defaultCrop(), style: 'anime', base: 'white', qty: 4, styled: null, name: '', bg: 'orig', tol: 24 };
  const kcSrc = () => MK.bgSource(S.kc.img, S.kc.bg, S.kc.tol), kcClear = () => S.kc.bg === 'clear';

  function kcInit() {
    radioGroup($('#kcStyles'), MK.STYLES, S.kc.style,
      (s, on) => '<button type="button" role="radio" aria-checked="' + on + '" data-v="' + s.id + '"><canvas width="128" height="128" data-thumb="' + s.id + '"></canvas>' + esc(s.name) + '</button>',
      v => { S.kc.style = v; kcStyle(); });
    radioGroup($('#kcBase'), MK.CAP_BASES, S.kc.base,
      (b, on) => '<button type="button" class="sw labeled" role="radio" aria-checked="' + on + '" data-v="' + b.id + '"><i style="background:' + b.hex + '"></i>' + esc(b.name) + '</button>',
      v => { S.kc.base = v; kcBase(); kcTex(); kcPrice(); });
    bindStepper($('#kcQty').parentElement, $('#kcQty'), v => { S.kc.qty = v; kcPrice(); });
    bindDrop($('#kcDrop'), files => MK.loadFile(files[0]).then(img => { S.kc.img = img; S.kc.name = files[0].name; S.kc.sample = false; S.kc.crop = MK.defaultCrop(); $('#kcZoom').value = 1; kcCrop(true); }).catch(e => MK.toast(e.message, 'bad')));
    const cv = $('#kcCrop');
    MK.attachCropper(cv, () => S.kc, final => { $('#kcZoom').value = S.kc.crop.zoom; kcCrop(final); });
    $('#kcZoom').addEventListener('input', e => { S.kc.crop.zoom = +e.target.value; kcCrop(false); });
    $('#kcZoom').addEventListener('change', () => kcCrop(true));
    $('#kcRot').addEventListener('click', () => { S.kc.crop.rot = (S.kc.crop.rot + 90) % 360; kcCrop(true); });
    $('#kcBg').addEventListener('click', e => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      S.kc.bg = b.dataset.bg;
      $$('[data-bg]', $('#kcBg')).forEach(x => x.setAttribute('aria-checked', x === b));
      $('#kcTolWrap').hidden = S.kc.bg === 'orig';
      setTimeout(() => kcCrop(true), 20);
    });
    $('#kcTol').addEventListener('change', e => { S.kc.tol = +e.target.value; kcCrop(true); });
    MK.bindPhone($('#kcPhone'));
    bindViewbar('#p-keycap', () => S.kcV);
    $('#kcMake').addEventListener('click', kcMake);
    $('#p-keycap').addEventListener('submit', kcSubmit);
    $('#p-keycap').addEventListener('input', () => todo('kc'));
    MK.sample('mascot').then(img => { if (!S.kc.img) { S.kc.img = img; S.kc.name = '예시 이미지'; S.kc.sample = true; kcCrop(true); } });
    kcPrice(); todo('kc');
  }

  /* 미리 보기 썸네일: 각 스타일을 작은 크기로 미리 적용 */
  function kcThumbs() {
    const small = document.createElement('canvas'); small.width = small.height = 128;
    small.getContext('2d').drawImage(S.kc.square, 0, 0, 128, 128);
    MK.STYLES.forEach((s, i) => setTimeout(() => {
      const c = MK.applyStyle(small, s.id, 128), t = $('[data-thumb="' + s.id + '"]');
      if (t) t.getContext('2d').drawImage(c, 0, 0);
    }, 60 + i * 20));
  }

  function kcCrop(final) {
    if (!S.kc.img) return;
    const src = kcSrc(), clear = kcClear();
    $('#kcCrop').classList.toggle('checker', clear);
    MK.renderSquare(src, S.kc.crop, 480, $('#kcCrop'), clear);
    if (!final) return;
    S.kc.square = MK.renderSquare(src, S.kc.crop, 512);                       // 흰 바탕 (스타일 변환용)
    S.kc.alpha = clear ? MK.renderSquare(src, S.kc.crop, 512, null, true) : null; // 투명 영역
    const bc = $('#kcBefore').getContext('2d'); bc.clearRect(0, 0, 240, 240);
    bc.drawImage(S.kc.alpha || S.kc.square, 0, 0, 240, 240);
    $('#kcBefore').classList.toggle('checker', clear); $('#kcAfter').classList.toggle('checker', clear);
    $('#kcSample').hidden = !S.kc.sample;
    kcStyle(); kcThumbs(); todo('kc');
  }
  function kcStyle() {
    if (!S.kc.square) return;
    const cmp = $('.compare'); cmp.classList.add('busy');
    $('#kcAfterCap').textContent = (MK.STYLES.find(s => s.id === S.kc.style).name) + ' 스타일';
    setTimeout(() => {                         // 버튼 반응을 먼저 그린 뒤 변환
      S.kc.styled = MK.applyStyle(S.kc.square, S.kc.style, 512);
      if (S.kc.alpha) MK.keepAlpha(S.kc.styled, S.kc.alpha);
      const ac = $('#kcAfter').getContext('2d'); ac.clearRect(0, 0, 240, 240);
      ac.drawImage(S.kc.styled, 0, 0, 240, 240);
      cmp.classList.remove('busy');
      if (S.kcV) kcTex(); else kcFallback();
    }, 30);
  }
  /* 3D 키캡 윗면: 투명 부분은 키캡 바탕색이 보이도록 바탕색 위에 합성 */
  function kcTex() {
    if (!S.kcV || !S.kc.styled) return;
    if (!S.kc.alpha) return S.kcV.setImage(S.kc.styled);
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = MK.CAP_BASES.find(x => x.id === S.kc.base).hex; g.fillRect(0, 0, 512, 512);
    g.drawImage(S.kc.styled, 0, 0);
    S.kcV.setImage(c);
  }
  function kcBase() { const b = MK.CAP_BASES.find(x => x.id === S.kc.base); if (S.kcV) S.kcV.setBase(b.hex, b.clear); }
  function kcFallback() {
    const st = $('#kcStage');
    if (MK.has3D || !S.kc.styled) return;
    st.innerHTML = '<div class="no3d"><div><img alt="변환된 키캡 이미지" src="' + S.kc.styled.toDataURL('image/png') + '"><p>이 기기에서는 3D 미리보기를 사용할 수 없어 평면으로 보여드립니다.</p></div></div>';
  }
  function kcPrice() {
    const p = MK.keycapPrice(S.kc.qty, S.kc.base);
    $('#kcPrice').textContent = won(p.total);
    $('#kcPriceNote').textContent = '개당 ' + won(p.unit) + ' × ' + S.kc.qty + '개' + (p.rate < 1 ? ' · 수량 할인 ' + Math.round((1 - p.rate) * 100) + '%' : ' · 10개부터 할인');
  }
  function kcPrintCanvas() {
    const src = kcSrc(), c = MK.applyStyle(MK.renderSquare(src, S.kc.crop, TILE_PX), S.kc.style, TILE_PX);
    return kcClear() ? MK.keepAlpha(c, MK.renderSquare(src, S.kc.crop, TILE_PX, null, true)) : c;
  }

  function kcMake() {
    if (!S.kc.styled) return MK.toast('먼저 이미지를 올려주세요', 'bad');
    const tile = kcPrintCanvas();
    const tiles = [{ canvas: tile, copies: S.kc.qty }];
    const opt = { gap: 3, marks: true, margin: 10 };
    const url = tile.toDataURL('image/png');
    const { html, L } = MK.previewHTML(tiles, opt, new Map([[tiles[0], url]]));
    const body = MK.openModal(
      '<h2>' + MM + 'mm 키캡 인쇄 파일</h2>' +
      '<div class="make"><div>' +
      '<div class="real"><img alt="' + MM + 'mm 실제 크기 미리보기" src="' + url + '"><p class="hint">화면에서 약 ' + MM + 'mm<br>(모니터에 따라 다름)</p></div>' +
      '<dl class="kv"><dt>크기</dt><dd>' + MM + ' × ' + MM + ' mm</dd><dt>해상도</dt><dd>' + MK.CAP_PX + ' px @300dpi</dd><dt>스타일</dt><dd>' + esc(MK.STYLES.find(s => s.id === S.kc.style).name) + '</dd><dt>수량</dt><dd>' + S.kc.qty + '개 · A4 ' + L.pages.length + '장</dd></dl>' +
      '<div class="btns"><button type="button" class="cap primary" data-act="print">인쇄하기</button><button type="button" class="cap" data-act="png">PNG 1개</button><button type="button" class="cap" data-act="a4">A4 PNG</button><button type="button" class="cap" data-act="conv">변환기에 담기</button></div>' +
      '<p class="hint" style="margin-top:10px">인쇄 시 배율 100%(실제 크기)를 선택하세요.</p>' +
      '</div><div class="a4wrap">' + html + '</div></div>', { wide: true });
    body.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'print') MK.printSheets(tiles, opt);
      if (a.dataset.act === 'png') MK.download('madekey-keycap-' + MM + 'mm.png', MK.renderSquare(tile, MK.defaultCrop(), MK.CAP_PX, null, kcClear()).toDataURL('image/png'));
      if (a.dataset.act === 'a4') MK.sheetPNGs(tiles, opt).forEach((c, i) => MK.download('madekey-keycap-A4-' + (i + 1) + '.png', c.toDataURL('image/png')));
      if (a.dataset.act === 'conv') {
        const img = new Image();
        img.onload = () => { convAdd(img, (S.kc.name || '키캡') + ' · ' + MK.STYLES.find(s => s.id === S.kc.style).name, S.kc.qty, kcClear() ? { bg: 'clear' } : null); MK.closeModal(); location.hash = '#/convert'; MK.toast(MM + 'mm 변환기에 담았습니다'); };
        img.src = url;
      }
    });
  }

  function kcSubmit(e) {
    e.preventDefault();
    let ok = checkCustomer('kc');
    if (!S.kc.img || S.kc.sample) { MK.toast('키캡에 넣을 내 이미지를 올려주세요', 'bad'); $('#kcDrop').classList.add('over'); setTimeout(() => $('#kcDrop').classList.remove('over'), 1600); $('#kcDrop').scrollIntoView({ block: 'center' }); return; }
    if (!ok) return MK.toast('필수 항목을 확인해 주세요', 'bad');
    const p = MK.keycapPrice(S.kc.qty, S.kc.base);
    finishSubmit({
      id: MK.newId('KC'), type: 'keycap', createdAt: MK.stamp(), status: '접수됨',
      customer: customer('kc'),
      spec: { style: S.kc.style, background: S.kc.bg, base: S.kc.base, qty: S.kc.qty, sizeMM: MM, memo: $('#kcMemo').value.trim(), imageName: S.kc.name },
      estimate: p.total,
      thumb: thumbOf(S.kc.styled, 160)
    }, $('#p-keycap'));
  }

  /* ═════════ 2-1. 커스텀 키보드 ═════════ */
  S.kb = { layout: '75', material: 'aluminum', color: 'silver', sw: 'gat-yellow', caps: 'milk', extras: new Set(['foam']) };

  function switchSVG(stem) {
    return '<svg viewBox="0 0 60 54" aria-hidden="true"><rect x="22" y="2" width="16" height="16" rx="2" fill="' + stem + '"/><rect x="27" y="0" width="6" height="14" rx="1" fill="' + stem + '"/>' +
      '<path d="M8 18h44l-4 18H12z" fill="#e9ebf0" stroke="#9aa0ad"/><path d="M6 36h48v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="#3a3d46"/><rect x="10" y="22" width="40" height="3" rx="1.5" fill="#fff" opacity=".7"/></svg>';
  }

  function kbInit() {
    radioGroup($('#kbLayout'), Object.keys(MK.LAYOUTS).map(id => Object.assign({ id }, MK.LAYOUTS[id])), S.kb.layout,
      (L, on) => '<button type="button" role="radio" aria-checked="' + on + '" data-v="' + L.id + '">' + miniKb(L.id) + '<span><b>' + esc(L.id === '87' ? 'TKL' : L.id === '104' || L.id === '108' ? L.id + '키' : L.id + '%') + '</b> <small>' + L.keys + '키</small></span></button>',
      v => { S.kb.layout = v; if (S.kbV) S.kbV.build(v); kbRender(); });
    radioGroup($('#kbMaterial'), MK.MATERIALS, S.kb.material,
      (m, on) => '<button type="button" class="mat" role="radio" aria-checked="' + on + '" data-v="' + m.id + '"><b>' + esc(m.name) + '</b><small>' + esc(m.desc) + ' · ' + (m.price ? '+' + won(m.price) : '기본') + '</small></button>',
      v => { S.kb.material = v; kbApply(); kbRender(); });
    radioGroup($('#kbColor'), MK.CASE_COLORS, S.kb.color,
      (c, on) => '<button type="button" class="sw" role="radio" aria-checked="' + on + '" data-v="' + c.id + '" style="background:' + c.hex + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '"></button>',
      v => { S.kb.color = v; kbApply(); kbRender(); });
    radioGroup($('#kbSwitch'), MK.SWITCHES, S.kb.sw,
      (s, on) => '<button type="button" class="opt" role="radio" aria-checked="' + on + '" data-v="' + s.id + '"><span class="sw-ill">' + switchSVG(s.stem) + '</span><b>' + esc(s.name) + '</b><span class="tag t-' + esc(s.type) + '">' + esc(s.type) + '</span><small>' + s.force + 'g · ' + s.travel + 'mm · ' + esc(s.sound) + '</small><span class="price">개당 ' + won(s.price) + '</span></button>',
      v => { S.kb.sw = v; kbRender(); });
    radioGroup($('#kbCaps'), MK.KEYCAP_SETS, S.kb.caps,
      (c, on) => '<button type="button" class="opt" role="radio" aria-checked="' + on + '" data-v="' + c.id + '"><span class="capset"><i style="background:' + c.accent + ';height:80%"></i><i style="background:' + c.alpha + '"></i><i style="background:' + c.alpha + '"></i><i style="background:' + c.mod + ';height:90%"></i></span><b>' + esc(c.name) + '</b><small>' + esc(c.profile) + ' 프로파일' + (c.clear ? ' · 반투명' : '') + '</small><span class="price">' + won(c.price) + '</span></button>',
      v => { S.kb.caps = v; kbApply(); kbRender(); });
    $('#kbExtras').innerHTML = MK.KB_EXTRAS.map(x => '<label class="chip"><input type="checkbox" value="' + x.id + '"' + (S.kb.extras.has(x.id) ? ' checked' : '') + '>' + esc(x.name) + ' <small>+' + won(x.price) + '</small></label>').join('');
    $('#kbExtras').addEventListener('change', e => { e.target.checked ? S.kb.extras.add(e.target.value) : S.kb.extras.delete(e.target.value); kbRender(); });
    $$('#p-keyboard .slide-nav').forEach(nav => {
      const tr = $('#' + nav.dataset.for);
      $('.nav-prev', nav).addEventListener('click', () => tr.scrollBy({ left: -182 }));
      $('.nav-next', nav).addEventListener('click', () => tr.scrollBy({ left: 182 }));
    });
    bindViewbar('#p-keyboard', () => S.kbV);
    MK.bindPhone($('#kbPhone'));
    $('#p-keyboard').addEventListener('submit', kbSubmit);
    $('#p-keyboard').addEventListener('input', () => todo('kb'));
    kbRender(); todo('kb');
  }
  function miniKb(id) {
    const L = MK.parseLayout(id);
    return '<svg class="mini-kb" viewBox="0 0 ' + L.width + ' ' + L.height + '" preserveAspectRatio="xMinYMid meet" aria-hidden="true" style="stroke:none">' +
      L.keys.map(k => '<rect x="' + (k.x + 0.08) + '" y="' + (k.y + 0.08) + '" width="' + (k.w - 0.16) + '" height="' + (k.h - 0.16) + '" rx="0.18" fill="currentColor"/>').join('') + '</svg>';
  }
  function kbApply() {
    if (!S.kbV) return;
    S.kbV.setCase(MK.CASE_COLORS.find(c => c.id === S.kb.color).hex, S.kb.material);
    S.kbV.setCaps(MK.KEYCAP_SETS.find(c => c.id === S.kb.caps));
  }
  function kbQuote() {
    const L = MK.LAYOUTS[S.kb.layout], M = MK.MATERIALS.find(m => m.id === S.kb.material), W = MK.SWITCHES.find(s => s.id === S.kb.sw), C = MK.KEYCAP_SETS.find(c => c.id === S.kb.caps);
    const lines = [
      [L.name + ' 키트 (기판·보강판·스테빌)', L.base],
      ['하우징 ' + M.name, M.price],
      [W.name + ' × ' + L.keys + '개', W.price * L.keys],
      ['키캡 ' + C.name, C.price]
    ];
    MK.KB_EXTRAS.forEach(x => { if (S.kb.extras.has(x.id)) lines.push([x.name, x.price]); });
    lines.push(['조립·타건 테스트', 20000]);
    return { lines, total: lines.reduce((s, l) => s + l[1], 0), L, M, W, C };
  }
  function kbRender() {
    const q = kbQuote();
    $('#kbLayoutNote').textContent = q.L.name + ' · ' + q.L.note;
    const col = MK.CASE_COLORS.find(c => c.id === S.kb.color);
    $('#kbColorName').textContent = col.name;
    $('#kbSummary').innerHTML = [q.L.name, q.M.name + ' · ' + col.name, q.W.name, q.C.name].map(t => '<span>' + esc(t) + '</span>').join('');
    $('#kbLines').innerHTML = q.lines.map(l => '<li><span>' + esc(l[0]) + '</span><span>' + (l[1] ? won(l[1]) : '포함') + '</span></li>').join('');
    $('#kbTotal').textContent = won(q.total);
  }
  function kbSubmit(e) {
    e.preventDefault();
    if (!checkCustomer('kb')) return MK.toast('필수 항목을 확인해 주세요', 'bad');
    const q = kbQuote();
    let thumb = null;
    if (S.kbV) thumb = S.kbV.snapshot();
    const rec = {
      id: MK.newId('KB'), type: 'keyboard', createdAt: MK.stamp(), status: '접수됨',
      customer: customer('kb'),
      spec: { layout: S.kb.layout, material: S.kb.material, caseColor: S.kb.color, switch: S.kb.sw, keycaps: S.kb.caps, extras: Array.from(S.kb.extras), memo: $('#kbMemo').value.trim() },
      estimate: q.total, thumb: null
    };
    if (thumb) {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); rec.thumb = thumbOf(c, 160); finishSubmit(rec, $('#p-keyboard')); };
      img.onerror = () => finishSubmit(rec, $('#p-keyboard'));
      img.src = thumb;
    } else finishSubmit(rec, $('#p-keyboard'));
  }

  /* ═════════ 2-3. 키보드 수리 ═════════ */
  S.rp = { method: 'visit', type: 'mech', sym: new Set(['chatter']), keys: 2, rush: false, photos: [] };

  function rpInit() {
    const p2 = n => String(n).padStart(2, '0');
    const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
    const sat = (() => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return d; })();
    const quick = [['오늘', plus(0)], ['내일', plus(1)], ['모레', plus(2)], ['이번 토요일', sat]];
    $('#rpDate').min = MK.today();
    $('#rpDate').value = ymd(plus(1));
    $('#rpQuick').innerHTML = quick.map(([k, d]) => '<button type="button" data-d="' + ymd(d) + '">' + k + ' ' + (d.getMonth() + 1) + '/' + d.getDate() + '</button>').join('');
    const markQuick = () => $$('#rpQuick button').forEach(b => b.classList.toggle('on', b.dataset.d === $('#rpDate').value));
    $('#rpQuick').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; $('#rpDate').value = b.dataset.d; MK.fieldError($('#rpDate'), ''); markQuick(); });
    $('#rpDate').addEventListener('change', markQuick);
    markQuick();
    radioGroup($('#rpType'), MK.REPAIR_TYPES, S.rp.type,
      (t, on) => '<button type="button" class="' + (on ? 'on' : '') + '" role="radio" aria-checked="' + on + '" data-v="' + t.id + '">' + esc(t.name) + '</button>',
      v => { S.rp.type = v; rpRender(); });
    $('#rpMethod').addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      $$('#rpMethod button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
      S.rp.method = b.dataset.v; rpRender();
    });
    $('#rpSymptoms').innerHTML = MK.SYMPTOMS.map(s => '<label class="chip"><input type="checkbox" value="' + s.id + '"' + (S.rp.sym.has(s.id) ? ' checked' : '') + '>' + esc(s.name) + '</label>').join('');
    $('#rpSymptoms').addEventListener('change', e => { e.target.checked ? S.rp.sym.add(e.target.value) : S.rp.sym.delete(e.target.value); MK.fieldError($('#rpSymptoms'), ''); rpRender(); });
    bindStepper($('#rpKeysWrap .stepper'), $('#rpKeys'), v => { S.rp.keys = v; rpRender(); });
    $('#rpRush').addEventListener('change', e => { S.rp.rush = e.target.checked; rpRender(); });
    bindDrop($('#rpPhotos .drop'), files => {
      files.slice(0, 4 - S.rp.photos.length).forEach(f => MK.loadFile(f).then(img => {
        const c = document.createElement('canvas'), s = Math.min(1, 1024 / Math.max(img.width, img.height));
        c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        S.rp.photos.push({ name: f.name, url: thumbOf(c, 240) }); rpPhotos();
      }));
    });
    $('#rpPhotos').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { S.rp.photos.splice(+b.dataset.rm, 1); rpPhotos(); } });
    MK.bindPhone($('#rpPhone'));
    $('#p-repair').addEventListener('submit', rpSubmit);
    $('#p-repair').addEventListener('input', () => todo('rp'));
    $('#p-repair').addEventListener('change', () => todo('rp'));
    rpRender(); todo('rp');
  }
  function rpPhotos() {
    $$('#rpPhotos figure').forEach(f => f.remove());
    const drop = $('#rpPhotos .drop');
    S.rp.photos.forEach((p, i) => drop.insertAdjacentHTML('beforebegin', '<figure><img alt="첨부 사진 ' + (i + 1) + '" src="' + p.url + '"><button type="button" data-rm="' + i + '" aria-label="사진 삭제">×</button></figure>'));
    drop.hidden = S.rp.photos.length >= 4;
  }
  function rpQuote() {
    const T = MK.REPAIR_TYPES.find(t => t.id === S.rp.type);
    const lines = [];
    let lo = 0, hi = 0;
    MK.SYMPTOMS.forEach(s => {
      if (!S.rp.sym.has(s.id)) return;
      const n = s.perKey ? S.rp.keys : 1;
      const a = s.min * n * T.mult, b = s.max * n * T.mult;
      lo += a; hi += b;
      lines.push([s.name + (s.perKey ? ' × ' + n + '키' : ''), a, b, s.note]);
    });
    if (S.rp.rush && lo) { lines.push(['당일 수리 할증 30%', lo * MK.REPAIR_RUSH, hi * MK.REPAIR_RUSH]); lo *= 1 + MK.REPAIR_RUSH; hi *= 1 + MK.REPAIR_RUSH; }
    if (S.rp.method === 'ship') { lines.push(['택배 왕복', MK.REPAIR_SHIP * 2, MK.REPAIR_SHIP * 2]); lo += MK.REPAIR_SHIP * 2; hi += MK.REPAIR_SHIP * 2; }
    const r100 = v => Math.round(v / 1000) * 1000;
    return { lines, lo: r100(lo), hi: r100(hi), T };
  }
  function rpRender() {
    const q = rpQuote();
    $('#rpKeysWrap').hidden = !MK.SYMPTOMS.some(s => s.perKey && S.rp.sym.has(s.id));
    const r = n => Math.round(n / 1000) * 1000;
    if (!S.rp.sym.size) {
      $('#rpRange').textContent = '증상을 골라주세요';
      $('#rpLines').innerHTML = '<li><span>기본 진단비</span><span>' + won(MK.REPAIR_DIAG) + '</span></li>';
      $('#rpBar').style.cssText = 'left:0;width:0';
      return;
    }
    $('#rpRange').textContent = (q.lo === q.hi ? won(q.lo) : q.lo.toLocaleString('ko-KR') + ' ~ ' + won(q.hi));
    $('#rpLines').innerHTML = q.lines.map(l => '<li><span>' + esc(l[0]) + '</span><span>' + (l[1] === l[2] ? won(r(l[1])) : r(l[1]).toLocaleString('ko-KR') + '–' + won(r(l[2]))) + '</span></li>' + (l[3] ? '<li class="sub"><span>' + esc(l[3]) + '</span><span></span></li>' : '')).join('') +
      (q.T.mult !== 1 ? '<li class="sub"><span>' + esc(q.T.name) + ' 기준 ' + (q.T.mult > 1 ? '+' : '') + Math.round((q.T.mult - 1) * 100) + '% 반영</span><span></span></li>' : '');
    const MAX = 300000;
    $('#rpBar').style.cssText = 'left:' + Math.min(96, q.lo / MAX * 100) + '%;width:' + Math.max(4, Math.min(100, q.hi / MAX * 100) - Math.min(96, q.lo / MAX * 100)) + '%';
  }
  function rpSubmit(e) {
    e.preventDefault();
    let ok = checkCustomer('rp');
    const date = $('#rpDate'), model = $('#rpModel');
    ok = MK.fieldError(date, date.value && date.value >= MK.today() ? '' : '오늘 이후 날짜를 선택하세요') && ok;
    ok = MK.fieldError(model, model.value.trim() ? '' : '키보드 모델을 입력하세요') && ok;
    if (!S.rp.sym.size) { MK.fieldError($('#rpSymptoms'), '고장 증상을 하나 이상 고르세요'); ok = false; }
    if (!ok) return MK.toast('필수 항목을 확인해 주세요', 'bad');
    const q = rpQuote();
    finishSubmit({
      id: MK.newId('RP'), type: 'repair', createdAt: MK.stamp(), status: '접수됨',
      customer: customer('rp'),
      spec: { date: date.value, method: S.rp.method, model: model.value.trim(), kind: S.rp.type, symptoms: Array.from(S.rp.sym), keys: S.rp.keys, rush: S.rp.rush, desc: $('#rpDesc').value.trim(), photos: S.rp.photos.length },
      estimate: [q.lo, q.hi],
      thumb: S.rp.photos[0] ? S.rp.photos[0].url : null
    }, $('#p-repair'));
  }

  /* ═════════ 3. 접수 내역 ═════════ */
  const TYPE_NAME = { keycap: '커스텀 키캡', keyboard: '커스텀 키보드', repair: '키보드 수리' };
  function summary(r) {
    const s = r.spec, out = [['종류', TYPE_NAME[r.type]], ['접수일시', r.createdAt], ['이름', r.customer.name], ['연락처', r.customer.phone]];
    if (r.type === 'keycap') {
      out.push(['스타일', (MK.STYLES.find(x => x.id === s.style) || {}).name], ['이미지 배경', { white: '흰색', clear: '투명' }[s.background] || '원본'], ['바탕', (MK.CAP_BASES.find(x => x.id === s.base) || {}).name], ['수량', s.qty + '개 (' + (s.sizeMM || 18) + '×' + (s.sizeMM || 18) + 'mm)']);
      if (s.memo) out.push(['요청사항', s.memo]);
      out.push(['예상 금액', won(r.estimate)]);
    } else if (r.type === 'keyboard') {
      out.push(['배열', MK.LAYOUTS[s.layout].name], ['재질', MK.MATERIALS.find(x => x.id === s.material).name + ' · ' + MK.CASE_COLORS.find(x => x.id === s.caseColor).name],
        ['스위치', MK.SWITCHES.find(x => x.id === s.switch).name], ['키캡', MK.KEYCAP_SETS.find(x => x.id === s.keycaps).name]);
      if (s.extras.length) out.push(['추가 작업', s.extras.map(id => MK.KB_EXTRAS.find(x => x.id === id).name).join(', ')]);
      if (s.memo) out.push(['요청사항', s.memo]);
      out.push(['예상 금액', won(r.estimate)]);
    } else {
      out.push(['희망 날짜', s.date + ' · ' + (s.method === 'ship' ? '택배' : '방문')], ['모델', s.model + ' (' + MK.REPAIR_TYPES.find(x => x.id === s.kind).name + ')'],
        ['증상', s.symptoms.map(id => MK.SYMPTOMS.find(x => x.id === id).name).join(', ')]);
      if (s.desc) out.push(['상세', s.desc]);
      out.push(['예상 금액', r.estimate[0].toLocaleString('ko-KR') + ' ~ ' + won(r.estimate[1])]);
    }
    return out;
  }
  function histRender() {
    const list = MK.store.all();
    $('#histList').innerHTML = list.length ? list.map(r => {
      const sm = summary(r);
      const price = sm[sm.length - 1][1];
      return '<article class="rec"><div class="th">' + (r.thumb ? '<img alt="" src="' + esc(r.thumb) + '">' : esc(r.type === 'repair' ? '수리' : r.type === 'keyboard' ? 'KB' : 'KC')) + '</div>' +
        '<div><span class="status">' + esc(r.status || '접수됨') + '</span><h3>' + esc(TYPE_NAME[r.type]) + '</h3><p class="no">' + esc(r.id) + '</p><p>' + esc(r.createdAt) + ' · ' + esc(r.customer.name) + ' · ' + esc(price) + '</p></div>' +
        '<div class="acts"><button type="button" class="cap sm" data-view="' + esc(r.id) + '">상세 보기</button><button type="button" class="cap sm" data-del="' + esc(r.id) + '">삭제</button></div></article>';
    }).join('') : '<div class="hist-empty"><img class="empty-m" src="assets/mascot-sm.webp" alt=""><p>아직 등록한 의뢰가 없어요.</p><p style="margin-top:14px"><a class="cap primary" href="#/request/keycap">의뢰서 작성하기</a></p></div>';
    updateBadge();
  }
  function histInit() {
    $('#histList').addEventListener('click', e => {
      const v = e.target.closest('[data-view]'), d = e.target.closest('[data-del]');
      if (v) {
        const r = MK.store.all().find(x => x.id === v.dataset.view); if (!r) return;
        MK.openModal('<h2>' + esc(TYPE_NAME[r.type]) + '</h2><p class="done-no">' + esc(r.id) + '</p>' + (r.thumb ? '<img alt="" src="' + esc(r.thumb) + '" style="width:120px;border-radius:12px">' : '') +
          '<dl class="kv">' + summary(r).map(([k, x]) => '<dt>' + esc(k) + '</dt><dd>' + esc(x) + '</dd>').join('') + '</dl><div class="btns"><button type="button" class="cap primary" data-close>닫기</button></div>');
      }
      if (d) {
        const body = MK.openModal('<h2>의뢰를 삭제할까요?</h2><p class="hint">' + esc(d.dataset.del) + ' 내역이 이 브라우저에서 지워집니다.</p><div class="btns" style="margin-top:16px"><button type="button" class="cap" data-close>취소</button><button type="button" class="cap accent" data-yes>삭제</button></div>');
        $('[data-yes]', body).addEventListener('click', () => { MK.store.remove(d.dataset.del); MK.closeModal(); histRender(); MK.toast('삭제했습니다'); });
      }
    });
    $('#histCsv').addEventListener('click', () => {
      const list = MK.store.all(); if (!list.length) return MK.toast('내보낼 내역이 없습니다', 'bad');
      const q = v => '"' + String(v).replace(/"/g, '""') + '"';
      const rows = [['접수번호', '종류', '접수일시', '이름', '연락처', '상세', '예상금액'].map(q).join(',')].concat(list.map(r => {
        const sm = summary(r);
        return [r.id, TYPE_NAME[r.type], r.createdAt, r.customer.name, r.customer.phone, sm.slice(4, -1).map(x => x[0] + ': ' + x[1]).join(' / '), sm[sm.length - 1][1]].map(q).join(',');
      }));
      MK.download('madekey-requests-' + MK.today() + '.csv', new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    });
  }
  function updateBadge() { const n = MK.store.all().length, b = $('#histCount'); b.hidden = !n; b.textContent = n; }

  /* ═════════ 라우터 ═════════ */
  function route() {
    const h = location.hash.replace(/^#\/?/, '') || 'convert';
    const [view, sub] = h.split('/');
    const v = ['convert', 'request', 'history'].includes(view) ? view : 'convert';
    if (!$('#modal').hidden) MK.closeModal();
    $$('.view').forEach(s => { s.hidden = s.id !== 'view-' + v; });
    $$('.nav [data-route]').forEach(a => { if (a.dataset.route === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (v === 'request') {
      const t = ['keycap', 'keyboard', 'repair'].includes(sub) ? sub : 'keycap';
      $('.nav [data-route=request]').href = '#/request/' + t;
      $$('.tabs .tab').forEach(a => a.setAttribute('aria-selected', a.dataset.tab === t));
      $$('#view-request .req').forEach(f => { f.hidden = f.id !== 'p-' + t; });
      requestAnimationFrame(() => ensure3D(t));
    }
    if (v === 'history') histRender();
    if (!route.first) window.scrollTo(0, 0);
    route.first = false;
  }
  function ensure3D(t) {
    if (!MK.has3D) { if (t === 'keycap') kcFallback(); if (t === 'keyboard') $('#kbStage').innerHTML = '<div class="no3d"><p>이 기기에서는 3D 미리보기를 사용할 수 없습니다. 선택한 사양은 그대로 접수됩니다.</p></div>'; return; }
    try {
      if (t === 'keycap' && !S.kcV) { S.kcV = new MK.KeycapViewer($('#kcStage')); kcBase(); kcTex(); }
      if (t === 'keyboard' && !S.kbV) { S.kbV = new MK.KeyboardViewer($('#kbStage')); S.kbV.mode = 'tilt'; S.kbV.build(S.kb.layout); kbApply(); }
      if (S.kcV) S.kcV.resize(); if (S.kbV) S.kbV.resize();
    } catch (err) { console.error(err); MK.has3D = false; ensure3D(t); }
  }

  /* ═════════ 시작 ═════════ */
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) MK.closeModal(); });
  $('#shopPhone').textContent = MK.CONFIG.shop.phone;
  $('#shopHours').textContent = MK.CONFIG.shop.hours;
  route.first = true;
  convInit(); kcInit(); kbInit(); rpInit(); histInit();
  window.addEventListener('hashchange', route);
  route();
  updateBadge();
})();
