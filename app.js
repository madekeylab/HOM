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
  // HOM 점수 = 리뷰 평점(60) + 완료 프로젝트(25) + 교육 레벨(16), 최대 100
  const score = (h) => Math.min(100, Math.round((h.rating * 12 + (Math.min(h.projects, 60) / 60) * 25 + h.level * 4) * 10) / 10);
  const tierOf = (s) => Object.keys(D.tiers).find((t) => s >= D.tiers[t].min);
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

  function openDialog(html, onSubmit) {
    dialog.innerHTML = `<button class="dialog-close" aria-label="닫기">닫기</button>${html}`;
    $(".dialog-close", dialog).onclick = () => dialog.close();
    const form = $("form", dialog);
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        data.tags = new FormData(form).getAll("tags");
        if (onSubmit(data, form) !== false) dialog.close();
      });
      form.addEventListener("input", () => form.dispatchEvent(new Event("recalc")));
    }
    dialog.showModal();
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

  // ---------- 렌탈 신청 ----------
  function rentDialog(id) {
    const h = byId[id];
    const rate = D.tiers[h.tier].hourly;
    openDialog(`
      <h2>${esc(h.name)} 렌탈 신청</h2>
      <p class="muted">${h.tier}티어 / 시간당 ${won(rate)}. 신청 후 24시간 안에 휴먼이 직접 연락드립니다.</p>
      <form class="form">
        <label>의뢰자 유형
          <select name="clientType" required>
            <option>기업</option><option>인플루언서</option><option>사업가</option>
          </select>
        </label>
        <div class="row">
          <label>렌탈 방식
            <select name="plan">${Object.entries(D.plans).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join("")}</select>
          </label>
          <label>기간
            <input type="number" name="qty" min="1" max="99" value="1" required>
          </label>
        </div>
        <label>맡기고 싶은 일
          <textarea name="goal" rows="3" required placeholder="예: 매주 고객 문의 300건을 정리하고 답변 초안을 만들어야 합니다."></textarea>
        </label>
        <label>연락처
          <input name="contact" required placeholder="이메일 또는 전화번호">
        </label>
        <p class="quote">예상 금액 <b id="quote"></b></p>
        <button class="btn btn-ink">렌탈 신청하기</button>
      </form>`, (data) => {
        store.push("rentals", { ...data, humanId: id, at: Date.now() });
        toast(`${h.name} 렌탈을 신청했습니다. 24시간 안에 연락드립니다.`);
      });
    const form = $("form", dialog);
    const recalc = () => {
      const p = D.plans[form.plan.value];
      $("#quote", dialog).textContent = `${won(rate * p.factor * (+form.qty.value || 0))} (${form.qty.value || 0}${p.unit})`;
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
    const c = D.courses.find((x) => x.level === +b.dataset.course);
    openDialog(`
      <h2>Lv.${c.level} ${c.title} 수강 신청</h2>
      <p class="muted">${fmtDate(c.next)} 개강 / ${c.weeks}주 / ${won(c.price)}</p>
      <form class="form">
        <label>이름<input name="name" required></label>
        <label>연락처<input name="contact" required placeholder="이메일 또는 전화번호"></label>
        <label>지금 하는 일<input name="job" placeholder="예: 쇼핑몰 운영, 마케터, 회사원"></label>
        <label class="check"><input type="checkbox" name="rental" checked> 수료 후 휴먼으로 렌탈 활동을 하고 싶습니다</label>
        <button class="btn btn-ink">수강 신청하기</button>
      </form>`, (data) => {
        store.push("enrollments", { ...data, level: c.level, at: Date.now() });
        toast(`Lv.${c.level} ${c.title} 수강을 신청했습니다.`);
      });
  });

  // ---------- 페이지: 모임 ----------
  function meetup() {
    const going = store.get("rsvp", []);
    return `
    <section class="page-head">
      <h1 class="h1">모임</h1>
      <p class="lead">AI를 잘 쓰는 사람들이 만나 서로의 자동화를 보여주는 자리입니다. 휴먼, 수강생, 의뢰자 모두 참여할 수 있습니다.</p>
    </section>
    <ul class="meetups">
      ${D.meetups.map((m) => {
        const joined = going.includes(m.id);
        const taken = m.taken + (joined ? 1 : 0);
        const full = taken >= m.seats && !joined;
        return `
        <li class="meetup">
          <time datetime="${m.date}"><b>${fmtDate(m.date).split(" (")[0]}</b><span>${fmtDate(m.date).split(" ")[2]} ${m.time}</span></time>
          <div>
            <h2>${m.title}</h2>
            <p class="muted">${m.place} / ${m.type}</p>
            <div class="seats" aria-label="정원 ${m.seats}명 중 ${taken}명 참여"><span style="width:${Math.min(100, (taken / m.seats) * 100)}%"></span></div>
            <small class="muted">${taken} / ${m.seats}명${full ? " / 마감" : ""}</small>
          </div>
          <button class="btn btn-small ${joined ? "btn-line" : "btn-ink"}" data-rsvp="${m.id}" ${full ? "disabled" : ""}>${joined ? "참여 취소" : full ? "마감" : "참여하기"}</button>
        </li>`;
      }).join("")}
    </ul>`;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rsvp]");
    if (!b) return;
    const id = b.dataset.rsvp;
    let going = store.get("rsvp", []);
    const m = D.meetups.find((x) => x.id === id);
    if (going.includes(id)) { going = going.filter((x) => x !== id); toast(`${m.title} 참여를 취소했습니다.`); }
    else { going.push(id); toast(`${m.title}에 참여합니다.`); }
    store.set("rsvp", going);
    render();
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

  // ---------- 라우터 ----------
  const routes = { "": home, ranking, education, meetup, hire, reviews, about };
  const titles = { "": "", ranking: "랭킹·렌탈", education: "교육", meetup: "모임", hire: "고용", reviews: "리뷰·추천", about: "소개" };

  function render() {
    const [path, qs] = location.hash.replace(/^#\/?/, "").split("?");
    const page = routes[path] ? path : "";
    main.innerHTML = routes[page](new URLSearchParams(qs || ""));
    document.title = (titles[page] ? titles[page] + " | " : "") + "HOM — AI를 탑재한 인간을 빌려드립니다";
    $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#/" + page ? "page" : "false"));
    $(".nav").classList.remove("open");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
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
  render();
})();
