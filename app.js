(() => {
  "use strict";
  const D = window.HOM_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $("#main");
  const dialog = $("#dialog");

  // ---------- 저장소 ----------
  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem("hom_" + key)) ?? fallback; } catch { return fallback; }
    },
    set(key, val) { localStorage.setItem("hom_" + key, JSON.stringify(val)); },
    push(key, item) { const list = store.get(key, []); list.push(item); store.set(key, list); return list; },
  };

  // ---------- 계산 ----------
  const API = window.HOM_API;
  const score = D.scoreOf;
  const tierOf = D.tierOf;
  let me = null; // 로그인한 회원
  const humans = D.humans
    .map((h) => ({ ...h, score: score(h) }))
    .map((h) => ({ ...h, tier: tierOf(h.score) }))
    .sort((a, b) => b.score - a.score)
    .map((h, i) => ({ ...h, rank: i + 1 }));
  const byId = Object.fromEntries(humans.map((h) => [h.id, h]));
  const won = (n) => "₩" + Math.round(n).toLocaleString("ko-KR");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const allReviews = () => [...D.reviews, ...store.get("reviews", [])];
  const fmtDate = (iso) => {
    const d = new Date(iso + "T00:00:00");
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`;
  };

  // ---------- 공통 UI ----------
  function toast(msg) {
    const t = $(".toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // onSubmit이 false를 돌려주면 창을 닫지 않고, 함수를 돌려주면 창을 닫은 뒤 실행합니다.
  // 에러를 던지면 폼 안에 메시지를 보여줍니다.
  function openDialog(html, onSubmit) {
    dialog.innerHTML = `<button class="dialog-close" aria-label="닫기">닫기</button>${html}`;
    $(".dialog-close", dialog).onclick = () => dialog.close();
    const form = $("form", dialog);
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const data = Object.fromEntries(fd);
        data.tags = fd.getAll("tags");
        const btn = $("button:not([type=button])", form);
        btn.disabled = true;
        try {
          const r = await onSubmit(data, form);
          if (r !== false) { dialog.close(); if (typeof r === "function") r(); }
        } catch (err) {
          formError(form, err.message);
        } finally { btn.disabled = false; }
      });
      form.addEventListener("input", () => form.dispatchEvent(new Event("recalc")));
    }
    dialog.showModal();
  }
  function formError(form, msg) {
    let el = $(".form-error", form);
    if (!el) { el = document.createElement("p"); el.className = "form-error"; el.setAttribute("role", "alert"); form.prepend(el); }
    el.textContent = msg;
  }
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  function tag(h, { big = false } = {}) {
    return `
    <article class="tag ${big ? "tag-big" : ""} tier-${h.tier}">
      <div class="tag-hole" aria-hidden="true"></div>
      <header class="tag-head">
        <span class="tag-rank">${h.rank}위</span>
        <span class="tier-badge">${h.tier}티어</span>
      </header>
      <h3 class="tag-name">${esc(h.name)}</h3>
      <p class="tag-role">${esc(h.role)} / ${D.fields[h.field]}</p>
      <dl class="tag-spec">
        <div><dt>탑재 AI</dt><dd>${h.stack.map(esc).join(", ")}</dd></div>
        <div><dt>HOM 점수</dt><dd>${h.score}</dd></div>
        <div><dt>교육 레벨</dt><dd>Lv.${h.level}</dd></div>
        <div><dt>리뷰</dt><dd>★ ${h.rating} (${h.reviews}건)</dd></div>
      </dl>
      <footer class="tag-foot">
        <span><b>${won(D.tiers[h.tier].hourly)}</b> / 시간</span>
        <button class="btn btn-ink btn-small" data-rent="${h.id}">렌탈 신청</button>
      </footer>
    </article>`;
  }

  // ---------- 로그인 확인 ----------
  function requireLogin(what, nextHash) {
    if (me) return true;
    const next = encodeURIComponent(nextHash || location.hash || "#/");
    openDialog(`
      <h2>로그인이 필요합니다</h2>
      <p class="muted">${what}하려면 HOM 회원이어야 합니다. 신청 내역과 결제 내역은 마이페이지에서 확인할 수 있습니다.</p>
      <div class="actions">
        <a class="btn btn-ink" href="#/login?next=${next}">로그인</a>
        <a class="btn btn-line" href="#/signup?next=${next}">회원가입</a>
      </div>`);
    $$(".actions a", dialog).forEach((a) => a.addEventListener("click", () => dialog.close()));
    return false;
  }

  // ---------- 결제 ----------
  const PAY_METHODS = { CARD: "신용·체크카드", TRANSFER: "계좌이체", MOBILE_PHONE: "휴대폰" };
  const loadScript = (src) => new Promise((ok, no) => {
    if (window.TossPayments) return ok();
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => no(new Error("결제 모듈을 불러오지 못했습니다. 네트워크를 확인하세요."));
    document.head.append(s);
  });

  function checkout(order) {
    const toss = API.config.payment === "toss";
    openDialog(`
      <h2>결제하기</h2>
      <dl class="receipt">
        <div><dt>주문</dt><dd>${esc(order.orderName)}</dd></div>
        <div><dt>주문번호</dt><dd>${esc(order.id)}</dd></div>
        <div class="receipt-total"><dt>결제 금액</dt><dd>${won(order.amount)}</dd></div>
      </dl>
      <form class="form">
        <fieldset>
          <legend>결제 수단</legend>
          <div class="chips">${Object.entries(PAY_METHODS).map(([k, v], i) => `<label class="chip"><input type="radio" name="method" value="${k}" ${i ? "" : "checked"}>${v}</label>`).join("")}</div>
        </fieldset>
        ${toss ? `<p class="muted small">토스페이먼츠 결제창으로 이동합니다. 결제가 끝나면 마이페이지로 돌아옵니다.</p>`
          : `<p class="notice">테스트 결제입니다. 실제로 돈이 나가지 않고 바로 결제 완료로 처리됩니다.${API.mode === "demo" ? " 서버 없이 열려 있어 결제 내역은 이 브라우저에만 저장됩니다." : ""}</p>`}
        <label class="check"><input type="checkbox" name="agree" required> 주문 내용과 환불 규정을 확인했고 결제에 동의합니다</label>
        <button class="btn btn-ink">${won(order.amount)} 결제하기</button>
      </form>`, async (data) => {
        if (!toss) {
          await API.mockPay(order.id);
          if (order.kind === "meetup") return () => meetupDone(order);
          return () => { toast(`${order.orderName} 결제를 완료했습니다.`); location.hash = "#/mypage"; };
        }
        await loadScript("https://js.tosspayments.com/v2/standard");
        const payment = window.TossPayments(API.config.tossClientKey).payment({ customerKey: me.customerKey });
        try {
          await payment.requestPayment({
            method: data.method,
            amount: { currency: "KRW", value: order.amount },
            orderId: order.id,
            orderName: order.orderName.slice(0, 100),
            successUrl: location.origin + "/pay/success",
            failUrl: location.origin + "/pay/fail",
            customerEmail: me.email,
            customerName: me.name,
          });
        } catch (err) {
          if (err && err.code === "USER_CANCEL") return () => toast("결제를 취소했습니다. 마이페이지에서 다시 결제할 수 있습니다.");
          throw err;
        }
        return false; // 결제창으로 이동 중
      });
  }

  // ---------- 렌탈 신청 ----------
  function rentDialog(id) {
    if (!requireLogin("휴먼을 렌탈")) return;
    const h = byId[id];
    const rate = D.tiers[h.tier].hourly;
    const defaultType = ["기업", "인플루언서", "사업가"].includes(me.userType) ? me.userType : "기업";
    openDialog(`
      <h2>${esc(h.name)} 렌탈 신청</h2>
      <p class="muted">${h.tier}티어 / 시간당 ${won(rate)}. 결제 후 24시간 안에 휴먼이 직접 연락드립니다.</p>
      <form class="form">
        <label>의뢰자 유형
          <select name="clientType" required>
            ${["기업", "인플루언서", "사업가"].map((t) => `<option ${t === defaultType ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </label>
        <div class="row">
          <label>렌탈 방식
            <select name="plan">${Object.entries(D.plans).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join("")}</select>
          </label>
          <label>기간
            <input type="number" name="qty" min="1" max="${D.MAX_QTY}" step="1" value="1" required>
          </label>
        </div>
        <label>맡기고 싶은 일
          <textarea name="goal" rows="3" required maxlength="1000" placeholder="예: 매주 고객 문의 300건을 정리하고 답변 초안을 만들어야 합니다."></textarea>
        </label>
        <label>연락처
          <input name="contact" required maxlength="120" value="${esc(me.email)}">
        </label>
        <p class="quote">결제 금액 <b id="quote"></b></p>
        <button class="btn btn-ink">신청하고 결제하기</button>
      </form>`, async (data) => {
        const order = await API.createOrder({ kind: "rental", itemId: id, ...data, qty: Number(data.qty) });
        return () => checkout(order);
      });
    const form = $("form", dialog);
    const recalc = () => {
      const p = D.plans[form.plan.value];
      const qt = D.rentalQuote(id, form.plan.value, Number(form.qty.value));
      $("#quote", dialog).textContent = qt ? `${won(qt.amount)} (${form.qty.value}${p.unit})` : `기간은 1~${D.MAX_QTY} 사이 정수로 입력하세요`;
    };
    form.addEventListener("recalc", recalc);
    recalc();
  }

  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-rent]");
    if (r) rentDialog(r.dataset.rent);
  });

  // ---------- 페이지: 홈 ----------
  function home() {
    ensureResults();
    const top = humans[0];
    return `
    <section class="hero">
      <div class="hero-copy">
        <h1>AI를 탑재한<br>인간을<br>빌려드립니다</h1>
        <p class="lead">HOM은 AI 교육을 마친 사람을 필요한 만큼 빌려드리는 서비스입니다. 기업의 AI 도입, 인플루언서의 콘텐츠 자동화, 사업가의 반복 업무 정리를 사람이 직접 맡아 끝냅니다.</p>
        <div class="actions">
          <a class="btn btn-ink" href="#/ranking">랭킹에서 휴먼 고르기</a>
          <a class="btn btn-line" href="#/education">AI 휴먼 되기</a>
        </div>
      </div>
      <div class="hero-tag">${tag(top, { big: true })}</div>
    </section>

    <section class="section">
      <h2 class="h2">누가 빌리나요</h2>
      <div class="audience">
        <div><h3>기업</h3><p>사내 AI 도입을 맡을 사람이 없을 때. 현업 진단, 자동화 구축, 직원 교육까지 한 명이 상주하며 끝냅니다.</p><a href="#/ranking?field=corp">기업 AI 도입 휴먼 보기</a></div>
        <div><h3>인플루언서</h3><p>기획, 편집, 업로드, 댓글 응대에 시간을 뺏길 때. 콘텐츠 파이프라인을 자동화하고 운영까지 맡깁니다.</p><a href="#/ranking?field=creator">인플루언서 자동화 휴먼 보기</a></div>
        <div><h3>사업가</h3><p>CS, 주문, 정산 같은 반복 업무가 쌓일 때. 사장님이 직접 고칠 수 있는 자동화를 만들어 드립니다.</p><a href="#/ranking?field=biz">사업 운영 자동화 휴먼 보기</a></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="h2">이번 주 랭킹</h2>
        <a href="#/ranking">전체 랭킹 보기</a>
      </div>
      ${rankTable(humans.slice(0, 5))}
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="h2">최근 도입 결과</h2>
        <a href="#/results">결과 모두 보기</a>
      </div>
      <div class="cases">${resultsState.list.slice(0, 2).map(caseCard).join("")}</div>
    </section>

    <section class="section">
      <h2 class="h2">렌탈은 이렇게 진행됩니다</h2>
      <ol class="steps">
        <li><b>휴먼 고르기</b><span>랭킹, 분야, 리뷰 기반 추천으로 맞는 사람을 찾습니다.</span></li>
        <li><b>렌탈 신청</b><span>시간, 일, 월 상주 중에서 고르고 맡길 일을 적습니다.</span></li>
        <li><b>작업과 인수인계</b><span>휴먼이 자동화를 만들고, 직접 운영할 수 있게 넘겨드립니다.</span></li>
        <li><b>리뷰 남기기</b><span>남긴 리뷰가 휴먼의 점수와 다음 의뢰자의 추천에 반영됩니다.</span></li>
      </ol>
    </section>`;
  }

  function rankTable(list) {
    if (!list.length) return `<p class="empty">조건에 맞는 휴먼이 없습니다. 필터를 줄여 보세요.</p>`;
    return `
    <div class="rank-table" role="table" aria-label="휴먼 랭킹">
      <div class="rank-row rank-headrow" role="row">
        <span role="columnheader">순위</span><span role="columnheader">휴먼</span><span role="columnheader" class="hide-sm">탑재 AI</span>
        <span role="columnheader">점수</span><span role="columnheader" class="hide-sm">시간당</span><span role="columnheader"><span class="sr-only">렌탈</span></span>
      </div>
      ${list.map((h) => `
      <div class="rank-row tier-${h.tier}" role="row">
        <span class="rank-no" role="cell">${h.rank}</span>
        <span role="cell"><b>${esc(h.name)}</b> <span class="tier-badge">${h.tier}</span><small>${esc(h.role)}</small></span>
        <span role="cell" class="hide-sm stack">${h.stack.slice(0, 3).map(esc).join(", ")}${h.stack.length > 3 ? ` 외 ${h.stack.length - 3}` : ""}</span>
        <span role="cell" class="num">${h.score}</span>
        <span role="cell" class="hide-sm num">${won(D.tiers[h.tier].hourly)}</span>
        <span role="cell"><button class="btn btn-small btn-line" data-rent="${h.id}">렌탈</button></span>
      </div>`).join("")}
    </div>`;
  }

  // ---------- 페이지: 랭킹·렌탈 ----------
  function ranking(params) {
    const field = params.get("field") || "all";
    const tier = params.get("tier") || "all";
    const q = (params.get("q") || "").trim();
    const view = params.get("view") || "list";
    const list = humans.filter((h) =>
      (field === "all" || h.field === field) &&
      (tier === "all" || h.tier === tier) &&
      (!q || [h.name, h.role, ...h.stack, ...h.tags].join(" ").toLowerCase().includes(q.toLowerCase())));
    const link = (k, v) => { const p = new URLSearchParams(params); v === "all" ? p.delete(k) : p.set(k, v); return "#/ranking?" + p; };
    const chip = (k, v, label, cur) => `<a class="chip" aria-current="${cur === v}" href="${link(k, v)}">${label}</a>`;
    return `
    <section class="page-head">
      <h1 class="h1">휴먼 랭킹</h1>
      <p class="lead">리뷰 평점, 완료한 프로젝트, 교육 레벨로 매긴 HOM 점수 순입니다. 티어가 높을수록 맡길 수 있는 일의 범위가 넓고 단가가 높습니다.</p>
    </section>

    <section class="tiers" aria-label="티어별 렌탈 단가">
      ${Object.entries(D.tiers).map(([t, v]) => `
        <a class="tier-card tier-${t}" href="${link("tier", tier === t ? "all" : t)}" aria-current="${tier === t}">
          <span class="tier-letter">${t}</span>
          <span><b>${won(v.hourly)}</b> / 시간<br><small>${v.desc}</small><br><small>HOM 점수 ${v.min ? v.min + "점 이상" : "70점 미만"}</small></span>
        </a>`).join("")}
    </section>

    <section class="filters">
      <div class="chips" aria-label="분야">${chip("field", "all", "전체 분야", field)}${Object.entries(D.fields).map(([k, v]) => chip("field", k, v, field)).join("")}</div>
      <form class="search" data-search>
        <label class="sr-only" for="q">이름, 툴, 업무로 찾기</label>
        <input id="q" name="q" value="${esc(q)}" placeholder="이름, 툴, 업무로 찾기 (예: n8n, CS 자동화)">
        <div class="view-switch">${chip("view", "list", "목록", view)}${chip("view", "card", "태그", view)}</div>
      </form>
    </section>

    <section class="section-tight">
      <p class="count">${list.length}명</p>
      ${view === "card" ? (list.length ? `<div class="tag-grid">${list.map((h) => tag(h)).join("")}</div>` : rankTable([])) : rankTable(list)}
    </section>`;
  }

  // ---------- 도입 결과 ----------
  const TAG_TYPES = D.resultTagTypes;
  const resultsState = { list: D.results.slice().reverse().map((r) => ({ ...r, source: "sample" })), loaded: false };
  function ensureResults() {
    if (resultsState.loaded || resultsState.loading) return;
    resultsState.loading = API.ready.then(() => API.results()).then((list) => { resultsState.list = list; }).catch(() => {})
      .finally(() => {
        resultsState.loaded = true; resultsState.loading = null;
        const path = location.hash.split("?")[0];
        if (["", "#", "#/", "#/results"].includes(path)) render();
      });
  }

  // 태그 인덱스: 분야 → 종류 → "상위>하위" 경로 → { count: 사례 수, first: 처음 등장한 날 }
  // 하위 태그가 붙은 사례는 상위 태그에도 셉니다.
  function tagIndex(list) {
    const idx = {};
    for (const r of list) {
      const h = byId[r.humanId];
      if (!h) continue;
      for (const type of Object.keys(TAG_TYPES)) {
        const paths = new Set();
        for (const tag of (r.tags && r.tags[type]) || []) {
          const parts = tag.split(">");
          parts.forEach((_, i) => paths.add(parts.slice(0, i + 1).join(">")));
        }
        for (const path of paths) {
          const byType = ((idx[h.field] ??= {})[type] ??= {});
          const node = (byType[path] ??= { count: 0, first: r.createdAt });
          node.count++;
          if (r.createdAt < node.first) node.first = r.createdAt;
        }
      }
    }
    return idx;
  }
  // 여러 분야 인덱스 합치기 (전체 보기)
  function mergeIndex(idx, fields) {
    const out = {};
    for (const f of fields) for (const [type, nodes] of Object.entries(idx[f] || {})) for (const [path, n] of Object.entries(nodes)) {
      const m = ((out[type] ??= {})[path] ??= { count: 0, first: n.first });
      m.count += n.count;
      if (n.first < m.first) m.first = n.first;
    }
    return out;
  }
  const isNewTag = (first) => (Date.now() - new Date(first + "T00:00:00").getTime()) / 864e5 <= 14;
  const tagLabel = (path) => path.split(">").join(" › ");
  const resultsLink = (field, type, tag) => {
    const p = new URLSearchParams();
    if (field && field !== "all") p.set("field", field);
    if (type && tag) { p.set("type", type); p.set("tag", tag); }
    return "#/results" + (p.toString() ? "?" + p : "");
  };
  const matchesTag = (r, type, tag) => ((r.tags && r.tags[type]) || []).some((t) => t === tag || t.startsWith(tag + ">"));

  function tagTree(nodes, field, type, active, parent = "") {
    const depth = parent ? parent.split(">").length : 0;
    const kids = Object.entries(nodes || {})
      .filter(([p]) => p.split(">").length === depth + 1 && (!parent || p.startsWith(parent + ">")))
      .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "ko"));
    if (!kids.length) return "";
    return `<ul>${kids.map(([p, n]) => {
      const on = active.type === type && active.tag === p;
      return `<li><a class="gtag" aria-current="${on}" href="${resultsLink(field, on ? "" : type, on ? "" : p)}">${esc(p.split(">").pop())}<span class="cnt">${n.count}</span>${isNewTag(n.first) ? `<span class="new">새 태그</span>` : ""}</a>${tagTree(nodes, field, type, active, p)}</li>`;
    }).join("")}</ul>`;
  }

  function caseCard(r) {
    const h = byId[r.humanId];
    if (!h) return "";
    return `
    <article class="case">
      <div class="case-match">
        <div class="case-human tier-${h.tier}">
          <span class="case-label">참여 휴먼</span>
          <b class="case-name">${esc(h.name)}</b>
          <span><span class="tier-badge">${h.tier}티어</span> ${h.rank}위 / 점수 ${h.score}</span>
          <small>${esc(h.role)}</small>
          <small>${h.stack.slice(0, 3).map(esc).join(", ")}</small>
        </div>
        <div class="case-company">
          <span class="case-label">도입 기업</span>
          <b class="case-name">${esc(r.company.name)}</b>
          <small>${esc(r.company.industry)}${r.company.size ? " / " + esc(r.company.size) : ""}</small>
          ${r.period ? `<small>기간 ${esc(r.period)}</small>` : ""}
          <small>${D.fields[h.field]}</small>
        </div>
      </div>
      <h3 class="case-title">${esc(r.project)}</h3>
      <div class="case-flow">
        <section><h4>문제</h4><p>${esc(r.problem)}</p></section>
        <section><h4>해결</h4><p>${esc(r.solution)}</p></section>
      </div>
      <section class="case-out">
        <h4>결과</h4>
        <ul>${r.outcomes.map((o) => `<li><span>${esc(o.label)}</span>${o.before ? `<s>${esc(o.before)}</s>` : ""}<b>${esc(o.after)}</b></li>`).join("")}</ul>
      </section>
      <footer class="case-tags">${Object.entries(TAG_TYPES).map(([type, name]) => `
        <div><span class="tag-type">${name}</span>${((r.tags && r.tags[type]) || []).map((t) => `<a class="ctag ctag-${type}" href="${resultsLink(h.field, type, t)}">${esc(tagLabel(t))}</a>`).join("")}</div>`).join("")}
      </footer>
      <div class="case-foot">
        <small class="muted">${r.source === "user" ? "의뢰자가 등록한 결과" : "예시 사례"} / ${esc(r.createdAt)}</small>
        <button class="btn btn-small btn-ink" data-rent="${h.id}">${esc(h.name)} 렌탈</button>
      </div>
    </article>`;
  }

  function results(params) {
    ensureResults();
    const field = D.fields[params.get("field")] ? params.get("field") : "all";
    const type = TAG_TYPES[params.get("type")] ? params.get("type") : "";
    const tag = type ? params.get("tag") || "" : "";
    const idx = tagIndex(resultsState.list);
    const nodes = field === "all" ? mergeIndex(idx, Object.keys(D.fields)) : idx[field] || {};
    const list = resultsState.list.filter((r) => byId[r.humanId] && (field === "all" || byId[r.humanId].field === field) && (!tag || matchesTag(r, type, tag)));
    const chip = (f, label) => `<a class="chip" aria-current="${field === f}" href="${resultsLink(f)}">${label}</a>`;
    return `
    <section class="page-head">
      <h1 class="h1">도입 결과</h1>
      <p class="lead">HOM 휴먼을 렌탈한 기업이 어떤 문제를 어떻게 풀었고 숫자가 어떻게 바뀌었는지 모았습니다. 휴먼 카드와 기업 카드를 한 장으로 묶었습니다.</p>
    </section>
    <div class="chips" aria-label="분야">${chip("all", "전체 분야")}${Object.entries(D.fields).map(([k, v]) => chip(k, v)).join("")}</div>

    <details class="guide" ${tag || innerWidth > 760 ? "open" : ""}>
      <summary class="section-head">
        <h2 class="h2">태그 가이드</h2>
        <p class="muted small">의뢰 결과가 등록될 때마다 분야별로 태그가 새로 생기고 세분화됩니다. 숫자는 사례 수입니다. 태그를 누르면 그 사례만 봅니다.</p>
      </summary>
      <div class="guide-cols">${Object.entries(TAG_TYPES).map(([t, name]) => `
        <div class="guide-col"><h3>${name}</h3>${tagTree(nodes[t], field, t, { type, tag }) || `<p class="muted small">아직 태그가 없습니다.</p>`}</div>`).join("")}
      </div>
    </details>

    <section class="section-tight">
      <p class="count">${tag ? `${TAG_TYPES[type]} 태그 ‘${esc(tagLabel(tag))}’ 사례 ` : ""}${list.length}건${tag ? ` <a href="${resultsLink(field)}">태그 해제</a>` : ""}</p>
      ${list.length ? `<div class="cases">${list.map(caseCard).join("")}</div>` : `<p class="empty">이 조건의 결과가 아직 없습니다. 다른 분야나 상위 태그를 골라 보세요.</p>`}
    </section>`;
  }

  // ---------- 결과 등록 (결제 완료된 렌탈) ----------
  async function resultDialog(order) {
    const h = byId[order.itemId];
    if (!resultsState.loaded) { ensureResults(); await resultsState.loading; }
    const known = tagIndex(resultsState.list)[h.field] || {};
    const plan = order.detail && D.plans[order.detail.plan];
    const suggest = (type) => Object.entries(known[type] || {}).sort((a, b) => b[1].count - a[1].count).slice(0, 12)
      .map(([p]) => `<button type="button" class="chip chip-sm" data-add-tag="${type}" data-tag="${esc(p)}">${esc(tagLabel(p))}</button>`).join("");
    openDialog(`
      <p class="dialog-kicker">결과 등록</p>
      <h2>${esc(h.name)} 렌탈의 결과</h2>
      <p class="muted">등록한 결과는 도입 결과 페이지에 휴먼 카드와 함께 공개되고, 태그는 ${D.fields[h.field]} 분야 가이드에 쌓입니다. 회사 실명 대신 “생활용품 쇼핑몰 C”처럼 써도 됩니다.</p>
      <form class="form">
        <div class="row">
          <label>회사 이름 (공개용)<input name="companyName" id="res-company" maxlength="40" required></label>
          <label>업종<input name="industry" id="res-industry" maxlength="30" required placeholder="예: 온라인 커머스"></label>
        </div>
        <div class="row">
          <label>규모<input name="size" id="res-size" maxlength="30" placeholder="예: 직원 12명"></label>
          <label>기간<input name="period" id="res-period" maxlength="30" value="${plan ? esc(order.detail.qty + plan.unit) : ""}"></label>
        </div>
        <label>프로젝트 이름<input name="project" id="res-project" maxlength="80" required placeholder="예: 야간 문의 자동응답 만들기"></label>
        <label>어떤 문제가 있었나요<textarea name="problem" id="res-problem" rows="3" maxlength="600" required></textarea></label>
        <label>어떻게 해결했나요<textarea name="solution" id="res-solution" rows="3" maxlength="800" required></textarea></label>
        <fieldset>
          <legend>결과 (전과 후, 최대 3개)</legend>
          ${[1, 2, 3].map((i) => `<div class="out-row">
            <input name="o${i}l" id="res-o${i}l" maxlength="40" placeholder="항목 (예: 하루 CS 시간)" aria-label="결과 ${i} 항목" ${i === 1 ? "required" : ""}>
            <input name="o${i}b" id="res-o${i}b" maxlength="20" placeholder="전" aria-label="결과 ${i} 전">
            <input name="o${i}a" id="res-o${i}a" maxlength="20" placeholder="후" aria-label="결과 ${i} 후" ${i === 1 ? "required" : ""}>
          </div>`).join("")}
        </fieldset>
        <p class="notice">태그는 쉼표로 나눠 적고, 세부 태그는 <b>상위&gt;하위</b>로 적습니다. 예: CS 자동화&gt;카카오 채널 챗봇&gt;예약 변경. 처음 쓰는 태그는 새로 만들어집니다.</p>
        ${Object.entries(TAG_TYPES).map(([type, name]) => `
        <div class="tag-field">
          <label>${name} 태그<input name="tag_${type}" id="res-tag-${type}" required></label>
          ${suggest(type) ? `<div class="chips"><span class="tag-hint">자주 쓰인 태그</span>${suggest(type)}</div>` : ""}
          <div class="tag-preview" data-preview="${type}"></div>
        </div>`).join("")}
        <button class="btn btn-ink">결과 등록하기</button>
      </form>`, async (data) => {
        const outcomes = [1, 2, 3].map((i) => ({ label: data[`o${i}l`], before: data[`o${i}b`], after: data[`o${i}a`] })).filter((o) => o.label && o.after);
        const tags = Object.fromEntries(Object.keys(TAG_TYPES).map((t) => [t, D.normTags(data["tag_" + t])]));
        const empty = Object.entries(tags).find(([, v]) => !v.length);
        if (empty) throw new Error(`${TAG_TYPES[empty[0]]} 태그를 하나 이상 넣으세요.`);
        await API.createResult({ orderId: order.id, companyName: data.companyName, industry: data.industry, size: data.size, period: data.period, project: data.project, problem: data.problem, solution: data.solution, outcomes, tags });
        resultsState.loaded = false;
        return () => { toast("결과를 등록했습니다. 태그 가이드에 반영되었습니다."); location.hash = resultsLink(h.field); };
      });
    const form = $("form", dialog);
    const preview = () => Object.keys(TAG_TYPES).forEach((type) => {
      const tags = D.normTags(form["tag_" + type].value);
      $(`[data-preview="${type}"]`, form).innerHTML = (tags.length ? `<span class="tag-hint">등록될 태그</span>` : "") + tags.map((t) => {
        const fresh = !(known[type] && known[type][t]);
        return `<span class="ptag ${fresh ? "ptag-new" : ""}">${esc(tagLabel(t))}${fresh ? " (새 태그)" : ""}</span>`;
      }).join("");
    });
    form.addEventListener("recalc", preview);
    $$("[data-add-tag]", form).forEach((b) => b.addEventListener("click", () => {
      const input = form["tag_" + b.dataset.addTag];
      const cur = D.normTags(input.value);
      if (!cur.includes(b.dataset.tag)) input.value = [...cur, b.dataset.tag].join(", ");
      input.focus();
      preview();
    }));
  }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-result]");
    if (!b) return;
    const order = ($("#orders") && $("#orders")._orders || []).find((o) => o.id === b.dataset.result);
    if (order) resultDialog(order);
  });

  // ---------- 페이지: 교육 ----------
  function education() {
    return `
    <section class="page-head">
      <h1 class="h1">AI 교육</h1>
      <p class="lead">HOM 교육은 렌탈 가능한 사람을 만드는 과정입니다. 레벨을 수료하면 랭킹에 등록되고, 다음 레벨을 마칠 때마다 HOM 점수와 단가가 올라갑니다.</p>
    </section>
    <ol class="courses">
      ${D.courses.map((c) => `
      <li class="course">
        <div class="course-lv">Lv.${c.level}</div>
        <div class="course-body">
          <h2>${c.title}</h2>
          <p class="muted">${c.who} / ${c.weeks}주 / 다음 기수 ${fmtDate(c.next)} 개강</p>
          <ul class="ticks">${c.topics.map((t) => `<li>${t}</li>`).join("")}</ul>
        </div>
        <div class="course-side">
          <b>${won(c.price)}</b>
          <button class="btn btn-ink btn-small" data-course="${c.level}">수강 신청</button>
        </div>
      </li>`).join("")}
    </ol>
    <section class="callout">
      <h2 class="h2">수료 후에는</h2>
      <p>Lv.1 수료와 동시에 C티어 휴먼으로 랭킹에 등록됩니다. 실제 의뢰를 맡고 리뷰를 받으면서 점수를 올리고, 상위 레벨을 수료하면 기업 상주 렌탈까지 맡을 수 있습니다.</p>
    </section>`;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-course]");
    if (!b) return;
    if (!requireLogin("수강 신청")) return;
    const c = D.courses.find((x) => x.level === +b.dataset.course);
    openDialog(`
      <h2>Lv.${c.level} ${c.title} 수강 신청</h2>
      <p class="muted">${fmtDate(c.next)} 개강 / ${c.weeks}주 / ${won(c.price)}</p>
      <form class="form">
        <label>연락처<input name="contact" required maxlength="120" value="${esc(me.email)}"></label>
        <label>지금 하는 일<input name="job" maxlength="120" placeholder="예: 쇼핑몰 운영, 마케터, 회사원"></label>
        <label class="check"><input type="checkbox" name="rental" checked> 수료 후 휴먼으로 렌탈 활동을 하고 싶습니다</label>
        <button class="btn btn-ink">신청하고 결제하기</button>
      </form>`, async (data) => {
        const order = await API.createOrder({ kind: "course", itemId: c.level, contact: data.contact, job: data.job, rental: !!data.rental });
        return () => checkout(order);
      });
  });

  // ---------- 페이지: 모임 ----------
  // seats: 모임별 신청 인원, mine: 내가 신청한(취소 안 한) 모임 주문
  const meetupState = { seats: null, mine: {} };
  const meetupById = (id) => D.meetups.find((m) => m.id === id);
  const priceText = (m) => (m.price ? won(m.price) : "무료");
  const whenText = (m) => `${new Date(m.date + "T00:00:00").getFullYear()}년 ${fmtDate(m.date)} ${m.time}~${m.end}`;
  const seatOf = (m) => (meetupState.seats && meetupState.seats[m.id]) || { taken: m.taken, seats: m.seats };

  async function refreshMeetups() {
    try {
      const [seats, orders] = await Promise.all([API.meetupSeats(), me ? API.orders() : []]);
      meetupState.seats = seats;
      meetupState.mine = Object.fromEntries(orders.filter((o) => o.kind === "meetup" && o.status !== "canceled").map((o) => [o.itemId, o]));
    } catch { /* 목록은 기본값으로 보여줌 */ }
    const box = $("#meetup-list");
    if (box) box.innerHTML = meetupItems();
  }

  function meetupItems() {
    return D.meetups.map((m) => {
      const { taken, seats } = seatOf(m);
      const mine = meetupState.mine[m.id];
      const full = taken >= seats && !mine;
      const btn = mine
        ? (mine.status === "paid"
          ? `<button class="btn btn-small btn-line" data-meetup="${m.id}">신청 완료</button>`
          : `<button class="btn btn-small btn-ink" data-meetup="${m.id}">결제 대기</button>`)
        : `<button class="btn btn-small btn-ink" data-meetup="${m.id}">${full ? "마감 / 내용 보기" : "참여하기"}</button>`;
      return `
        <li class="meetup">
          <time datetime="${m.date}"><b>${fmtDate(m.date).split(" (")[0]}</b><span>${fmtDate(m.date).split(" ")[2]} ${m.time}~${m.end}</span></time>
          <div>
            <h2>${esc(m.title)}</h2>
            <p class="muted">${esc(m.place)} / ${m.type} / <b class="price">${priceText(m)}</b></p>
            <div class="seats" aria-label="정원 ${seats}명 중 ${taken}명 신청"><span style="width:${Math.min(100, (taken / seats) * 100)}%"></span></div>
            <small class="muted">${taken} / ${seats}명${full ? " / 마감" : ""}</small>
          </div>
          ${btn}
        </li>`;
    }).join("");
  }

  function meetup(params) {
    const open = params.get("open");
    if (open && meetupById(open)) setTimeout(() => { history.replaceState(null, "", "#/meetup"); meetupDialog(open); });
    refreshMeetups();
    return `
    <section class="page-head">
      <h1 class="h1">모임</h1>
      <p class="lead">AI를 잘 쓰는 사람들이 만나 서로의 자동화를 보여주는 자리입니다. 휴먼, 수강생, 의뢰자 모두 참여할 수 있습니다. 참여하기를 누르면 일정, 장소, 비용, 내용을 확인한 뒤 신청합니다.</p>
    </section>
    <ul class="meetups" id="meetup-list">${meetupItems()}</ul>`;
  }

  function meetupInfo(m) {
    const { taken, seats } = seatOf(m);
    return `
      <dl class="receipt">
        <div><dt>일정</dt><dd>${whenText(m)}</dd></div>
        <div><dt>장소</dt><dd>${esc(m.place)}<br><small class="muted">${esc(m.address)}</small></dd></div>
        <div><dt>비용</dt><dd><b>${priceText(m)}</b>${m.includes ? `<br><small class="muted">포함: ${esc(m.includes)}</small>` : ""}</dd></div>
        <div><dt>정원</dt><dd>${seats}명 중 ${taken}명 신청${taken >= seats ? " / 마감" : ` / ${seats - taken}자리 남음`}</dd></div>
      </dl>`;
  }

  function meetupDialog(id) {
    const m = meetupById(id);
    const mine = meetupState.mine[id];
    const { taken, seats } = seatOf(m);
    const full = taken >= seats && !mine;
    let action;
    if (mine && mine.status === "paid") {
      action = `<p class="notice">신청 완료된 모임입니다. 주문번호 ${esc(mine.id)}</p>
        <div class="actions"><a class="btn btn-line" href="#/mypage">마이페이지에서 보기</a></div>`;
    } else if (mine) {
      action = `<p class="notice">결제 대기 중인 신청이 있습니다. 결제를 마치면 신청이 완료됩니다.</p>
        <div class="actions"><button class="btn btn-ink" data-pay-meetup="${id}">${won(mine.amount)} 결제하기</button></div>`;
    } else if (full) {
      action = `<p class="notice">정원이 마감되었습니다. 다음 모임을 기다려 주세요.</p>`;
    } else if (!me) {
      action = `<div class="actions"><button class="btn btn-ink" data-login-meetup="${id}">로그인하고 신청하기</button></div>`;
    } else {
      action = `
      <form class="form">
        <label>질문이나 바라는 점 (선택)<textarea name="goal" id="meetup-note" rows="2" maxlength="500" placeholder="예: CS 자동화 사례를 많이 듣고 싶어요"></textarea></label>
        <label class="check"><input type="checkbox" name="agree" required> 위 일정, 장소, 비용, 내용을 확인했습니다</label>
        <button class="btn btn-ink">${m.price ? `${won(m.price)} 결제하고 신청하기` : "신청하기"}</button>
      </form>`;
    }
    openDialog(`
      <p class="dialog-kicker">${m.type} 모임</p>
      <h2>${esc(m.title)}</h2>
      ${meetupInfo(m)}
      <section class="meetup-body">
        <h3>주제</h3>
        <p>${esc(m.topic)}</p>
        <p class="muted small">이런 분께 맞습니다: ${esc(m.who)}</p>
        <h3>커리큘럼</h3>
        <ol class="timeline">${m.curriculum.map((c) => `
          <li><time>${c.time}</time><div><b>${esc(c.title)}</b>${c.desc ? `<span>${esc(c.desc)}</span>` : ""}</div></li>`).join("")}
          <li><time>${m.end}</time><div><b>종료</b></div></li>
        </ol>
      </section>
      ${action}`, async (data) => {
        const order = await API.createOrder({ kind: "meetup", itemId: id, goal: data.goal, contact: me.email });
        return order.status === "paid" ? () => meetupDone(order) : () => checkout(order);
      });
    const pay = $("[data-pay-meetup]", dialog);
    if (pay) pay.onclick = () => { dialog.close(); checkout(mine); };
    const login = $("[data-login-meetup]", dialog);
    if (login) login.onclick = () => { dialog.close(); requireLogin("모임을 신청", `#/meetup?open=${id}`); };
    $$(".actions a", dialog).forEach((a) => a.addEventListener("click", () => dialog.close()));
  }

  function meetupDone(order) {
    const m = meetupById(order.itemId);
    openDialog(`
      <p class="dialog-kicker">신청 완료</p>
      <h2>${esc(m.title)}</h2>
      <p class="muted">신청이 완료되었습니다. 모임 하루 전에 ${esc(me.email)}로 안내 메일을 보내드립니다.${m.type === "온라인" ? " 접속 링크도 그 메일에 들어 있습니다." : ""}</p>
      <dl class="receipt">
        <div><dt>일정</dt><dd>${whenText(m)}</dd></div>
        <div><dt>장소</dt><dd>${esc(m.place)}<br><small class="muted">${esc(m.address)}</small></dd></div>
        <div><dt>비용</dt><dd>${order.amount ? `${won(order.amount)} 결제 완료` : "무료"}</dd></div>
        <div><dt>신청번호</dt><dd>${esc(order.id)}</dd></div>
      </dl>
      <div class="actions"><a class="btn btn-ink" href="#/mypage">마이페이지에서 보기</a><button class="btn btn-line" type="button" data-close>닫기</button></div>`);
    $("[data-close]", dialog).onclick = () => dialog.close();
    $$(".actions a", dialog).forEach((a) => a.addEventListener("click", () => dialog.close()));
    refreshMeetups();
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-meetup]");
    if (b) meetupDialog(b.dataset.meetup);
  });

  // ---------- 페이지: 고용 ----------
  function hire() {
    const ready = humans.filter((h) => h.level >= 3);
    return `
    <section class="page-head">
      <h1 class="h1">고용</h1>
      <p class="lead">렌탈로 먼저 함께 일해 보고, 맞으면 프로젝트 계약이나 채용으로 이어갈 수 있습니다.</p>
    </section>
    <section class="compare" aria-label="고용 방식 비교">
      <div><h2>렌탈</h2><p>시간, 일, 월 단위로 빌립니다. 바로 시작할 일이 있을 때.</p><small>티어별 시간당 단가</small></div>
      <div><h2>프로젝트 계약</h2><p>범위와 결과물을 정해 맡깁니다. 자동화 구축처럼 끝이 분명한 일에.</p><small>견적 후 계약, 수수료 10%</small></div>
      <div><h2>채용</h2><p>렌탈해 본 휴먼을 정규직이나 장기 계약으로 데려갑니다.</p><small>연봉의 15% 소개 수수료</small></div>
    </section>
    <section class="section">
      <div class="section-head"><h2 class="h2">채용 가능한 휴먼</h2><button class="btn btn-ink btn-small" data-job>채용 요청 보내기</button></div>
      <p class="muted">교육 Lv.3 이상을 수료하고 장기 고용 의사를 밝힌 휴먼입니다.</p>
      <div class="tag-grid">${ready.map((h) => tag(h)).join("")}</div>
    </section>`;
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-job]")) return;
    openDialog(`
      <h2>채용 요청</h2>
      <p class="muted">필요한 역할을 적어 주시면 맞는 휴먼 세 명을 추려 2영업일 안에 보내드립니다.</p>
      <form class="form">
        <label>회사 또는 브랜드 이름<input name="company" required></label>
        <div class="row">
          <label>고용 방식<select name="type"><option>프로젝트 계약</option><option>정규직 채용</option><option>장기 계약직</option></select></label>
          <label>분야<select name="field">${Object.values(D.fields).map((f) => `<option>${f}</option>`).join("")}</select></label>
        </div>
        <label>하게 될 일<textarea name="role" rows="3" required></textarea></label>
        <label>연락처<input name="contact" required></label>
        <button class="btn btn-ink">채용 요청 보내기</button>
      </form>`, (data) => {
        store.push("jobs", { ...data, at: Date.now() });
        toast("채용 요청을 보냈습니다. 2영업일 안에 후보를 보내드립니다.");
      });
  });

  // ---------- 페이지: 리뷰·추천 ----------
  const allTags = () => [...new Set([...humans.flatMap((h) => h.tags), ...D.reviews.flatMap((r) => r.tags)])];

  function recommend(clientType, needs) {
    const reviews = allReviews();
    return humans
      .map((h) => {
        const mine = reviews.filter((r) => r.humanId === h.id);
        const tagHits = needs.filter((n) => h.tags.includes(n));
        const reviewHits = mine.filter((r) => r.tags.some((t) => needs.includes(t)));
        const typeHits = mine.filter((r) => r.clientType === clientType);
        const pts = tagHits.length * 10 + reviewHits.length * 14 + typeHits.length * 6 + h.score / 10;
        const why = [];
        if (reviewHits.length) why.push(`요청한 업무로 받은 리뷰 ${reviewHits.length}건`);
        if (typeHits.length) why.push(`${clientType} 의뢰 리뷰 ${typeHits.length}건`);
        if (tagHits.length) why.push(`전문 분야: ${tagHits.join(", ")}`);
        return { h, pts, why, matched: tagHits.length + reviewHits.length };
      })
      .filter((x) => x.matched > 0)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 3);
  }

  function reviews(params) {
    const type = params.get("type") || "기업";
    const needs = (params.get("needs") || "").split(",").filter(Boolean);
    const recs = needs.length ? recommend(type, needs) : [];
    const list = allReviews().slice().reverse();
    return `
    <section class="page-head">
      <h1 class="h1">리뷰와 추천</h1>
      <p class="lead">실제 의뢰자가 남긴 리뷰를 바탕으로 추천합니다. 맡기고 싶은 일을 고르면, 그 일로 좋은 리뷰를 받은 휴먼이 먼저 나옵니다.</p>
    </section>

    <section class="recommender">
      <form data-rec>
        <fieldset>
          <legend>나는</legend>
          <div class="chips">${["기업", "인플루언서", "사업가"].map((t) => `<label class="chip"><input type="radio" name="type" value="${t}" ${t === type ? "checked" : ""}>${t}</label>`).join("")}</div>
        </fieldset>
        <fieldset>
          <legend>맡기고 싶은 일 (여러 개 선택)</legend>
          <div class="chips">${allTags().map((t) => `<label class="chip"><input type="checkbox" name="needs" value="${t}" ${needs.includes(t) ? "checked" : ""}>${t}</label>`).join("")}</div>
        </fieldset>
        <button class="btn btn-ink">추천 받기</button>
      </form>
      <div class="recs" aria-live="polite">
        ${!needs.length ? `<p class="empty">맡기고 싶은 일을 하나 이상 고르면 추천 휴먼 세 명이 나옵니다.</p>` :
          !recs.length ? `<p class="empty">고른 업무와 맞는 리뷰가 아직 없습니다. 다른 업무를 함께 골라 보세요.</p>` :
          recs.map(({ h, why }, i) => `
          <div class="rec">
            <span class="rec-no">${i + 1}</span>
            <div><b>${esc(h.name)}</b> <span class="tier-badge">${h.tier}</span><small>${esc(h.role)} / 점수 ${h.score}</small>
              <ul class="why">${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>
            <button class="btn btn-small btn-ink" data-rent="${h.id}">렌탈</button>
          </div>`).join("")}
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="h2">최근 리뷰</h2><button class="btn btn-line btn-small" data-write>리뷰 쓰기</button></div>
      <ul class="reviews">
        ${list.map((r) => { const h = byId[r.humanId]; return `
        <li class="review">
          <div class="review-top"><span class="stars" aria-label="별점 ${r.rating}점">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span><b>${esc(h.name)}</b> 휴먼에 대한 ${esc(r.clientType)} 리뷰</div>
          <p>${esc(r.text)}</p>
          <small class="muted">${esc(r.author)} / ${r.tags.map(esc).join(", ")}</small>
        </li>`; }).join("")}
      </ul>
    </section>`;
  }

  document.addEventListener("submit", (e) => {
    const rec = e.target.closest("[data-rec]");
    if (rec) {
      e.preventDefault();
      const fd = new FormData(rec);
      const p = new URLSearchParams({ type: fd.get("type"), needs: fd.getAll("needs").join(",") });
      location.hash = "#/reviews?" + p;
    }
    const s = e.target.closest("[data-search]");
    if (s) {
      e.preventDefault();
      const p = new URLSearchParams(location.hash.split("?")[1] || "");
      const q = s.q.value.trim();
      q ? p.set("q", q) : p.delete("q");
      location.hash = "#/ranking?" + p;
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-write]")) return;
    openDialog(`
      <h2>리뷰 쓰기</h2>
      <p class="muted">리뷰는 휴먼의 HOM 점수와 다른 의뢰자의 추천에 반영됩니다.</p>
      <form class="form">
        <div class="row">
          <label>휴먼<select name="humanId">${humans.map((h) => `<option value="${h.id}">${esc(h.name)} (${esc(h.role)})</option>`).join("")}</select></label>
          <label>별점<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n}점</option>`).join("")}</select></label>
        </div>
        <div class="row">
          <label>의뢰자 유형<select name="clientType"><option>기업</option><option>인플루언서</option><option>사업가</option></select></label>
          <label>이름 또는 소속<input name="author" required placeholder="예: 카페 운영자"></label>
        </div>
        <fieldset><legend>맡긴 일</legend><div class="chips">${allTags().map((t) => `<label class="chip"><input type="checkbox" name="tags" value="${t}">${t}</label>`).join("")}</div></fieldset>
        <label>리뷰<textarea name="text" rows="4" required placeholder="무엇이 어떻게 달라졌는지 적어 주세요."></textarea></label>
        <button class="btn btn-ink">리뷰 등록</button>
      </form>`, (data) => {
        if (!data.tags.length) { toast("맡긴 일을 하나 이상 골라 주세요."); return false; }
        store.push("reviews", { ...data, rating: +data.rating });
        toast("리뷰를 등록했습니다.");
        render();
      });
  });

  // ---------- 페이지: 소개 ----------
  function about() {
    return `
    <section class="page-head">
      <h1 class="h1">HOM 소개</h1>
      <p class="lead">AI가 일을 대신하는 시대에, AI를 잘 다루는 사람의 가치는 더 높아집니다. HOM은 사람을 교육하고, 증명하고, 그 가치에 맞는 값으로 일하게 만드는 프로젝트입니다.</p>
    </section>
    <section class="cycle" aria-label="HOM의 순환 구조">
      <ol>
        <li><b>교육</b><span>Lv.1부터 Lv.4까지 실무 중심으로 배웁니다.</span></li>
        <li><b>랭킹 등록</b><span>수료하면 C티어 휴먼으로 랭킹에 오릅니다.</span></li>
        <li><b>렌탈</b><span>기업, 인플루언서, 사업가의 실제 일을 맡습니다.</span></li>
        <li><b>리뷰</b><span>의뢰자의 리뷰가 점수와 추천에 쌓입니다.</span></li>
        <li><b>티어 상승</b><span>점수가 오르면 단가와 맡을 수 있는 일이 커집니다.</span></li>
      </ol>
      <p class="muted">그리고 다음 레벨 교육으로 돌아갑니다. 모임에서는 서로의 자동화를 공유합니다.</p>
    </section>
    <section class="split">
      <div>
        <h2 class="h2">휴먼으로 지원하기</h2>
        <p>이미 AI를 업무에 잘 쓰고 있다면 교육 없이 바로 심사를 받을 수 있습니다. 포트폴리오 심사와 실습 과제를 통과하면 실력에 맞는 레벨로 등록됩니다.</p>
        <button class="btn btn-ink" data-apply>휴먼 지원하기</button>
      </div>
      <dl class="faq">
        <dt>렌탈한 휴먼이 맞지 않으면요?</dt><dd>첫 2시간 안에 말씀하시면 비용 없이 다른 휴먼으로 바꿔 드립니다.</dd>
        <dt>회사 데이터 보안은요?</dt><dd>모든 휴먼은 렌탈 시작 전 비밀유지 서약을 하고, 기업 상주 렌탈은 별도 보안 계약을 맺습니다.</dd>
        <dt>휴먼은 얼마를 받나요?</dt><dd>렌탈 금액의 80%를 받습니다. 나머지는 교육, 매칭, 보증에 쓰입니다.</dd>
      </dl>
    </section>`;
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-apply]")) return;
    openDialog(`
      <h2>휴먼 지원하기</h2>
      <form class="form">
        <label>이름<input name="name" required></label>
        <label>연락처<input name="contact" required></label>
        <label>주로 맡고 싶은 분야<select name="field">${Object.values(D.fields).map((f) => `<option>${f}</option>`).join("")}</select></label>
        <label>잘 쓰는 AI 툴<input name="stack" placeholder="예: Claude, n8n, Midjourney"></label>
        <label>포트폴리오 링크<input name="portfolio" type="url" placeholder="https://"></label>
        <button class="btn btn-ink">지원서 보내기</button>
      </form>`, (data) => {
        store.push("applications", { ...data, at: Date.now() });
        toast("지원서를 보냈습니다. 5영업일 안에 심사 결과를 알려드립니다.");
      });
  });

  // ---------- 페이지: 로그인·회원가입 ----------
  const safeNext = (params) => { const n = params.get("next") || ""; return /^#\/[\w\-?=&%.,/]*$/.test(n) && !/^#\/(login|signup)/.test(n) ? n : "#/mypage"; };
  const demoNote = () => API.mode === "demo"
    ? `<p class="notice">지금은 서버 없이 열린 체험 모드입니다. 가입 정보와 결제 내역은 이 브라우저에만 저장되고, 결제는 테스트로만 진행됩니다.</p>` : "";

  function login(params) {
    if (me) return `<section class="page-head"><h1 class="h1">이미 로그인했습니다</h1><p class="lead">${esc(me.name)}님으로 로그인되어 있습니다.</p><div class="actions"><a class="btn btn-ink" href="#/mypage">마이페이지로 가기</a></div></section>`;
    return `
    <section class="auth-page">
      <h1 class="h1">로그인</h1>
      ${demoNote()}
      <form class="form" data-auth="login" data-next="${esc(safeNext(params))}">
        <label>이메일<input type="email" name="email" id="login-email" autocomplete="email" required></label>
        <label>비밀번호<input type="password" name="password" id="login-password" autocomplete="current-password" required></label>
        <button class="btn btn-ink">로그인</button>
      </form>
      <p class="auth-switch">아직 회원이 아니라면 <a href="#/signup?next=${encodeURIComponent(safeNext(params))}">회원가입</a></p>
    </section>`;
  }

  function signup(params) {
    if (me) return login(params);
    return `
    <section class="auth-page">
      <h1 class="h1">회원가입</h1>
      <p class="lead">가입하면 휴먼 렌탈, 교육 수강, 결제 내역 확인을 한곳에서 할 수 있습니다.</p>
      ${demoNote()}
      <form class="form" data-auth="signup" data-next="${esc(safeNext(params))}">
        <fieldset>
          <legend>어떤 회원인가요</legend>
          <div class="chips">${[["기업", "기업 담당자"], ["인플루언서", "인플루언서"], ["사업가", "사업가"], ["휴먼", "휴먼 (교육·렌탈 활동)"]]
            .map(([v, l], i) => `<label class="chip"><input type="radio" name="userType" value="${v}" ${i ? "" : "checked"}>${l}</label>`).join("")}</div>
        </fieldset>
        <label>이름 또는 회사 이름<input name="name" id="signup-name" autocomplete="name" maxlength="40" required></label>
        <label>이메일<input type="email" name="email" id="signup-email" autocomplete="email" maxlength="120" required></label>
        <label>비밀번호 (8자 이상)<input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>
        <label>비밀번호 확인<input type="password" name="password2" autocomplete="new-password" minlength="8" maxlength="128" required></label>
        <div class="agree">
          <label class="check"><input type="checkbox" name="agreeTerms" required> (필수) 이용약관에 동의합니다</label>
          <label class="check"><input type="checkbox" name="agreePrivacy" required> (필수) 개인정보 수집·이용에 동의합니다</label>
          <label class="check"><input type="checkbox" name="marketing"> (선택) 교육·모임 소식을 이메일로 받겠습니다</label>
        </div>
        <button class="btn btn-ink">가입하기</button>
      </form>
      <p class="auth-switch">이미 회원이라면 <a href="#/login?next=${encodeURIComponent(safeNext(params))}">로그인</a></p>
    </section>`;
  }

  document.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-auth]");
    if (!form) return;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    const btn = $("button", form);
    btn.disabled = true;
    try {
      if (form.dataset.auth === "signup") {
        if (fd.password !== fd.password2) throw new Error("비밀번호 확인이 일치하지 않습니다.");
        me = await API.signup({ ...fd, agreeTerms: !!fd.agreeTerms, agreePrivacy: !!fd.agreePrivacy, marketing: !!fd.marketing });
        toast(`${me.name}님, 가입을 환영합니다.`);
      } else {
        me = await API.login(fd);
        toast(`${me.name}님, 다시 오셨네요.`);
      }
      renderAuth();
      location.hash = form.dataset.next;
    } catch (err) {
      formError(form, err.message);
      btn.disabled = false;
    }
  });

  // ---------- 페이지: 마이페이지 ----------
  const STATUS = { pending: "결제 대기", paid: "결제 완료", canceled: "취소" };
  const KIND = { rental: "렌탈", course: "교육", meetup: "모임" };
  const statusText = (o) => (o.status === "paid" && o.amount === 0 ? "신청 완료" : STATUS[o.status] || esc(o.status));
  function mypage() {
    if (!me) return `
      <section class="page-head"><h1 class="h1">마이페이지</h1><p class="lead">로그인하면 신청 내역과 결제 내역을 볼 수 있습니다.</p>
      <div class="actions"><a class="btn btn-ink" href="#/login?next=%23%2Fmypage">로그인</a><a class="btn btn-line" href="#/signup?next=%23%2Fmypage">회원가입</a></div></section>`;
    return `
    <section class="page-head">
      <h1 class="h1">마이페이지</h1>
      <p class="lead">${esc(me.name)}님 / ${esc(me.userType)} 회원 / ${esc(me.email)}</p>
      <div class="actions"><button class="btn btn-line btn-small" data-logout>로그아웃</button></div>
    </section>
    ${demoNote()}
    <section class="section-tight">
      <h2 class="h2">신청·결제 내역</h2>
      <div id="orders"><p class="muted">불러오는 중입니다.</p></div>
    </section>`;
  }

  async function loadOrders() {
    const box = $("#orders");
    if (!box) return;
    let list;
    try { list = await API.orders(); } catch (err) { box.innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
    box.innerHTML = !list.length
      ? `<p class="empty">아직 신청 내역이 없습니다. <a href="#/ranking">랭킹에서 휴먼을 골라</a> 렌탈을 신청하거나 <a href="#/education">교육을 신청</a>해 보세요.</p>`
      : `<ul class="orders">${list.map((o) => `
        <li class="order">
          <div>
            <b>${esc(o.orderName)}</b>
            <small class="muted">${KIND[o.kind] || ""} / 주문번호 ${esc(o.id)} / ${esc((o.paidAt || o.createdAt || "").slice(0, 16))}${o.method && o.amount ? " / " + esc(o.method) : ""}</small>
            ${o.status === "pending" && o.failReason ? `<small class="fail">최근 결제 시도: ${esc(o.failReason)}</small>` : ""}
          </div>
          <span class="num">${o.amount ? won(o.amount) : "무료"}</span>
          <span class="status status-${esc(o.status)}">${statusText(o)}</span>
          <span class="order-actions">${o.status === "pending" ? `<button class="btn btn-ink btn-small" data-pay="${esc(o.id)}">결제하기</button><button class="btn btn-line btn-small" data-cancel="${esc(o.id)}">취소</button>`
            : o.status === "paid" && o.amount === 0 ? `<button class="btn btn-line btn-small" data-cancel="${esc(o.id)}">신청 취소</button>`
            : o.status === "paid" && o.kind === "rental" ? (o.hasResult ? `<a class="btn btn-line btn-small" href="#/results">결과 보기</a>` : `<button class="btn btn-ink btn-small" data-result="${esc(o.id)}">결과 등록</button>`) : ""}</span>
        </li>`).join("")}</ul>`;
    box._orders = list;
  }

  document.addEventListener("click", async (e) => {
    const pay = e.target.closest("[data-pay]");
    const cancel = e.target.closest("[data-cancel]");
    const logout = e.target.closest("[data-logout]");
    try {
      if (pay) checkout($("#orders")._orders.find((o) => o.id === pay.dataset.pay));
      if (cancel) { await API.cancelOrder(cancel.dataset.cancel); toast("주문을 취소했습니다."); loadOrders(); }
      if (logout) { await API.logout(); me = null; renderAuth(); toast("로그아웃했습니다."); location.hash = "#/"; }
    } catch (err) { toast(err.message); }
  });

  function renderAuth() {
    $(".auth-link").innerHTML = me
      ? `<a href="#/mypage">마이페이지</a>`
      : `<a href="#/login">로그인</a>`;
  }

  // ---------- 라우터 ----------
  const routes = { "": home, ranking, results, education, meetup, hire, reviews, about, login, signup, mypage };
  const titles = { "": "", ranking: "랭킹·렌탈", results: "도입 결과", education: "교육", meetup: "모임", hire: "고용", reviews: "리뷰·추천", about: "소개", login: "로그인", signup: "회원가입", mypage: "마이페이지" };

  function render() {
    const [path, qs] = location.hash.replace(/^#\/?/, "").split("?");
    const page = routes[path] ? path : "";
    const params = new URLSearchParams(qs || "");
    main.innerHTML = routes[page](params);
    document.title = (titles[page] ? titles[page] + " | " : "") + "HOM — AI를 탑재한 인간을 빌려드립니다";
    $$(".nav a, .auth-link a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#/" + page ? "page" : "false"));
    $(".nav").classList.remove("open");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
    if (page === "mypage" && me) {
      loadOrders();
      // 결제창에서 돌아온 결과 알림
      if (params.get("paid")) toast("결제를 완료했습니다. 24시간 안에 담당자가 연락드립니다.");
      if (params.get("fail")) toast("결제하지 못했습니다: " + params.get("fail"));
      if (params.has("paid") || params.has("fail")) history.replaceState(null, "", "#/mypage");
    }
  }

  let lastPath = null;
  window.addEventListener("hashchange", () => {
    const path = location.hash.split("?")[0];
    render();
    if (path !== lastPath) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    lastPath = path;
  });
  $(".menu-toggle").addEventListener("click", (e) => {
    const open = $(".nav").classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", open);
  });
  lastPath = location.hash.split("?")[0];

  API.ready
    .then(() => API.me())
    .catch(() => null)
    .then((u) => { me = u || null; renderAuth(); render(); });
})();
