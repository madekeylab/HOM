// HOM 클라이언트 API
// 서버(server.js)가 있으면 서버 API를 쓰고, 파일로 열었거나 정적 호스팅이면 브라우저 안에서만 도는 체험 모드로 동작합니다.
window.HOM_API = (() => {
  "use strict";
  const D = window.HOM_DATA;

  // ---------- 서버 모드 ----------
  async function call(method, url, body) {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || "요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.");
    return data;
  }
  const server = {
    me: () => call("GET", "/api/me").then((d) => d.user),
    signup: (data) => call("POST", "/api/signup", data).then((d) => d.user),
    login: (data) => call("POST", "/api/login", data).then((d) => d.user),
    logout: () => call("POST", "/api/logout"),
    orders: () => call("GET", "/api/orders").then((d) => d.orders),
    createOrder: (data) => call("POST", "/api/orders", data).then((d) => d.order),
    cancelOrder: (id) => call("POST", `/api/orders/${encodeURIComponent(id)}/cancel`, {}).then((d) => d.order),
    mockPay: (id) => call("POST", `/api/orders/${encodeURIComponent(id)}/mock-pay`, {}).then((d) => d.order),
    meetupSeats: () => call("GET", "/api/meetups").then((d) => d.seats),
    results: () => call("GET", "/api/results").then((d) => d.results),
    createResult: (data) => call("POST", "/api/results", data).then((d) => d.result),
  };

  // ---------- 체험 모드 (localStorage) ----------
  const ls = {
    get(k, f) { try { return JSON.parse(localStorage.getItem("hom_demo_" + k)) ?? f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem("hom_demo_" + k, JSON.stringify(v)); } catch {} },
  };
  const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
  async function digest(salt, pw) {
    if (!crypto.subtle) throw new Error("이 브라우저에서는 체험 모드 가입을 쓸 수 없습니다.");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pw));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const pub = (u) => u && { name: u.name, email: u.email, userType: u.userType, customerKey: u.customerKey, createdAt: u.createdAt };
  const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");
  const meDemo = () => ls.get("users", {})[ls.get("session", null)] || null;
  const fail = (m) => { throw new Error(m); };

  const demo = {
    async me() { return pub(meDemo()); },
    async signup(d) {
      const email = String(d.email || "").trim().toLowerCase();
      if (!String(d.name || "").trim()) fail("이름을 입력하세요.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("이메일 형식이 올바르지 않습니다.");
      if (String(d.password || "").length < 8) fail("비밀번호는 8자 이상으로 정하세요.");
      if (!d.agreeTerms || !d.agreePrivacy) fail("필수 약관에 동의해야 가입할 수 있습니다.");
      const users = ls.get("users", {});
      if (users[email]) fail("이미 가입한 이메일입니다. 로그인하세요.");
      const salt = rand(16);
      users[email] = { name: d.name.trim(), email, userType: d.userType, salt, hash: await digest(salt, d.password), customerKey: "cus_" + rand(12), createdAt: now() };
      ls.set("users", users);
      ls.set("session", email);
      return pub(users[email]);
    },
    async login(d) {
      const u = ls.get("users", {})[String(d.email || "").trim().toLowerCase()];
      if (!u || (await digest(u.salt, d.password || "")) !== u.hash) fail("이메일 또는 비밀번호가 맞지 않습니다.");
      ls.set("session", u.email);
      return pub(u);
    },
    async logout() { ls.set("session", null); },
    async orders() {
      const u = meDemo() || fail("로그인이 필요합니다.");
      const done = new Set(ls.get("results", []).map((r) => r.orderId));
      return ls.get("orders", []).filter((o) => o.email === u.email).reverse().map((o) => ({ ...o, hasResult: done.has(o.id) }));
    },
    async createOrder(d) {
      const u = meDemo() || fail("로그인이 필요합니다.");
      const quote = d.kind === "rental" ? D.rentalQuote(d.itemId, d.plan, Number(d.qty))
        : d.kind === "meetup" ? D.meetupQuote(d.itemId) : D.courseQuote(d.itemId);
      if (!quote) fail("주문 내용이 올바르지 않습니다.");
      if (d.kind === "meetup") {
        const mine = ls.get("orders", []).find((o) => o.email === u.email && o.kind === "meetup" && o.itemId === d.itemId && o.status !== "canceled");
        if (mine) fail(mine.status === "paid" ? "이미 신청한 모임입니다." : "결제 대기 중인 신청이 있습니다. 마이페이지에서 결제를 마쳐 주세요.");
        const s = (await demo.meetupSeats())[d.itemId];
        if (s.taken >= s.seats) fail("정원이 마감된 모임입니다.");
      }
      const free = quote.amount === 0;
      const order = {
        id: "HOM-" + Date.now().toString(36) + "-" + rand(6), email: u.email, kind: d.kind, itemId: String(d.itemId),
        ...quote, status: free ? "paid" : "pending", method: free ? "무료" : null, failReason: null, paidAt: free ? now() : null, createdAt: now(),
        detail: { plan: d.plan, qty: d.qty && Number(d.qty), clientType: d.clientType, goal: d.goal, contact: d.contact, job: d.job, rental: d.rental },
      };
      ls.set("orders", [...ls.get("orders", []), order]);
      return order;
    },
    async cancelOrder(id) { return update(id, { status: "canceled" }, true); },
    async mockPay(id) { return update(id, { status: "paid", method: "테스트 결제", paidAt: now(), failReason: null }); },
    async results() {
      const mine = ls.get("results", []).slice().reverse().map((r) => ({ ...r, source: "user" }));
      return [...mine, ...D.results.slice().reverse().map((r) => ({ ...r, source: "sample" }))];
    },
    async createResult(b) {
      const u = meDemo() || fail("로그인이 필요합니다.");
      const o = ls.get("orders", []).find((x) => x.id === b.orderId && x.email === u.email && x.kind === "rental") || fail("결과를 등록할 렌탈 주문을 찾을 수 없습니다.");
      if (o.status !== "paid") fail("결제를 마친 렌탈만 결과를 등록할 수 있습니다.");
      const list = ls.get("results", []);
      if (list.some((r) => r.orderId === o.id)) fail("이 렌탈의 결과는 이미 등록했습니다.");
      const t = (v, n) => String(v || "").trim().slice(0, n);
      const r = {
        id: "r-" + rand(6), orderId: o.id, humanId: o.itemId, createdAt: now().slice(0, 10),
        company: { name: t(b.companyName, 40), industry: t(b.industry, 30), size: t(b.size, 30) },
        project: t(b.project, 80), period: t(b.period, 30), problem: t(b.problem, 600), solution: t(b.solution, 800),
        outcomes: (b.outcomes || []).slice(0, 3).map((x) => ({ label: t(x.label, 40), before: t(x.before, 20), after: t(x.after, 20) })).filter((x) => x.label && x.after),
        tags: { problem: D.normTags(b.tags.problem), solution: D.normTags(b.tags.solution), tech: D.normTags(b.tags.tech) },
      };
      if (!r.company.name || !r.company.industry) fail("회사(공개용) 이름과 업종을 입력하세요.");
      if (!r.project || !r.problem || !r.solution) fail("프로젝트, 문제, 해결 방법을 입력하세요.");
      if (!r.outcomes.length) fail("성과를 하나 이상 입력하세요.");
      if (!r.tags.problem.length || !r.tags.solution.length || !r.tags.tech.length) fail("문제, 해결, AI 기술 태그를 하나 이상씩 넣으세요.");
      ls.set("results", [...list, r]);
      return { ...r, source: "user" };
    },
    async meetupSeats() {
      const active = ls.get("orders", []).filter((o) => o.kind === "meetup" && o.status !== "canceled");
      return Object.fromEntries(D.meetups.map((m) => [m.id, { seats: m.seats, taken: m.taken + active.filter((o) => o.itemId === m.id).length }]));
    },
  };
  function update(id, patch, isCancel) {
    const u = meDemo() || fail("로그인이 필요합니다.");
    const list = ls.get("orders", []);
    const o = list.find((x) => x.id === id && x.email === u.email) || fail("주문을 찾을 수 없습니다.");
    const freeCancel = isCancel && o.status === "paid" && o.amount === 0;
    if (o.status !== "pending" && !freeCancel) fail("결제 대기 중인 주문만 처리할 수 있습니다.");
    Object.assign(o, patch);
    ls.set("orders", list);
    return o;
  }

  // ---------- 모드 감지 ----------
  const api = { mode: "demo", config: { payment: "mock" } };
  api.ready = (async () => {
    try {
      if (location.protocol.startsWith("http")) {
        const r = await fetch("/api/config", { credentials: "same-origin" });
        const c = r.ok && (r.headers.get("content-type") || "").includes("json") ? await r.json() : null;
        if (c && c.mode === "server") { api.mode = "server"; api.config = c; }
      }
    } catch {}
    Object.assign(api, api.mode === "server" ? server : demo);
    return api;
  })();
  return api;
})();
