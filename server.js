// HOM 서버 — 외부 패키지 없이 Node 22 내장 모듈만 사용합니다.
// 회원가입·로그인(세션 쿠키), 주문 생성, 토스페이먼츠 결제 승인, 정적 파일 제공.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const PROD = process.env.NODE_ENV === "production";
const TOSS_CLIENT_KEY = process.env.TOSS_CLIENT_KEY || "";
const TOSS_SECRET_KEY = process.env.TOSS_SECRET_KEY || "";
const PAYMENT_MODE = process.env.PAYMENT_MODE || (TOSS_CLIENT_KEY && TOSS_SECRET_KEY ? "toss" : "mock");
const SESSION_DAYS = 30;
const TOSS_API = process.env.TOSS_API_BASE || "https://api.tosspayments.com"; // 테스트에서 가짜 서버로 바꿀 때만 지정

if (PAYMENT_MODE === "toss" && !(TOSS_CLIENT_KEY && TOSS_SECRET_KEY)) {
  console.error("PAYMENT_MODE=toss 인데 TOSS_CLIENT_KEY / TOSS_SECRET_KEY 가 없습니다.");
  process.exit(1);
}
if (PROD && PAYMENT_MODE === "mock" && process.env.PAYMENT_MODE !== "mock") {
  console.error("운영 모드에서는 토스 키가 필요합니다. 테스트 결제로 띄우려면 PAYMENT_MODE=mock 을 명시하세요.");
  process.exit(1);
}

// ---------- 공유 데이터(data.js) 로드 ----------
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8"), sandbox);
const D = sandbox.window.HOM_DATA;

// ---------- DB ----------
const db = new DatabaseSync(process.env.DB_PATH || path.join(ROOT, "hom.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    user_type TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    customer_key TEXT NOT NULL UNIQUE,
    marketing INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL,
    item_id TEXT NOT NULL,
    order_name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    detail TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    payment_key TEXT,
    method TEXT,
    fail_reason TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id, created_at);
  CREATE TABLE IF NOT EXISTS results (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
    human_id TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
const q = (sql) => db.prepare(sql);

// ---------- 비밀번호 ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}
function verifyPassword(pw, stored) {
  const [, saltHex, keyHex] = stored.split("$");
  const key = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  return crypto.timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}
// 없는 이메일로 로그인할 때도 같은 시간이 걸리게
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString("hex"));

// ---------- 세션 ----------
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
function createSession(res, req, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(sha256(token), userId, Date.now() + SESSION_DAYS * 864e5);
  setCookie(res, req, token, SESSION_DAYS * 86400);
}
function setCookie(res, req, value, maxAge) {
  const secure = PROD || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `hom_sid=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}
function cookieToken(req) {
  const m = /(?:^|;\s*)hom_sid=([^;]+)/.exec(req.headers.cookie || "");
  return m ? m[1] : null;
}
function currentUser(req) {
  const token = cookieToken(req);
  if (!token) return null;
  const row = q(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                 WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(token), Date.now());
  return row || null;
}
const publicUser = (u) => u && { name: u.name, email: u.email, userType: u.user_type, customerKey: u.customer_key, createdAt: u.created_at };

// ---------- 로그인 시도 제한 (IP+이메일, 15분에 10회) ----------
const attempts = new Map();
function tooMany(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60e3);
  attempts.set(key, list);
  return list.length >= 10;
}
const recordFail = (key) => attempts.get(key).push(Date.now());

// ---------- 주문 ----------
const ORDER_STATUS = ["pending", "paid", "canceled"];
const newOrderId = () => "HOM-" + Date.now().toString(36) + "-" + crypto.randomBytes(6).toString("hex");
const orderView = (o) => ({
  hasResult: !!q("SELECT 1 FROM results WHERE order_id = ?").get(o.id),
  id: o.id, kind: o.kind, itemId: o.item_id, orderName: o.order_name, amount: o.amount,
  status: o.status, method: o.method, failReason: o.fail_reason, paidAt: o.paid_at, createdAt: o.created_at,
  detail: JSON.parse(o.detail),
});

function quoteFor(body) {
  if (body.kind === "rental") return D.rentalQuote(String(body.itemId), String(body.plan), Number(body.qty));
  if (body.kind === "course") return D.courseQuote(Number(body.itemId));
  if (body.kind === "meetup") return D.meetupQuote(String(body.itemId));
  return null;
}

// 모임별 신청 인원 = 사이트 밖 신청(taken) + 결제 대기·완료 주문
function meetupSeats() {
  const rows = q("SELECT item_id, COUNT(*) AS n FROM orders WHERE kind = 'meetup' AND status IN ('pending', 'paid') GROUP BY item_id").all();
  const counted = Object.fromEntries(rows.map((r) => [r.item_id, r.n]));
  return Object.fromEntries(D.meetups.map((m) => [m.id, { taken: m.taken + (counted[m.id] || 0), seats: m.seats }]));
}

async function tossConfirm({ paymentKey, orderId, amount }) {
  const r = await fetch(TOSS_API + "/v1/payments/confirm", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(TOSS_SECRET_KEY + ":").toString("base64"),
      "Content-Type": "application/json",
      "Idempotency-Key": orderId,
    },
    body: JSON.stringify({ paymentKey, orderId, amount }),
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

// ---------- HTTP 유틸 ----------
const STATIC = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/api.js": ["api.js", "text/javascript; charset=utf-8"],
  "/data.js": ["data.js", "text/javascript; charset=utf-8"],
};
function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
const fail = (res, status, message) => send(res, status, { error: message });
function redirect(res, to) { res.writeHead(303, { Location: to }); res.end(); }
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > 64e3) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(new Error("bad json")); } });
    req.on("error", reject);
  });
}
// 다른 사이트에서 보낸 요청 차단: JSON 본문 + Origin 확인
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_TYPES = ["기업", "인플루언서", "사업가", "휴먼"];

// ---------- 라우트 ----------
const routes = {
  "GET /api/config": () => ({ mode: "server", payment: PAYMENT_MODE, tossClientKey: PAYMENT_MODE === "toss" ? TOSS_CLIENT_KEY : null }),

  "GET /api/me": (req) => ({ user: publicUser(currentUser(req)) }),

  "GET /api/meetups": () => ({ seats: meetupSeats() }),

  // 도입 결과: 샘플 + 의뢰자가 등록한 결과 (최신순)
  "GET /api/results": () => ({
    results: [
      ...q("SELECT * FROM results ORDER BY created_at DESC, rowid DESC").all().map((r) => ({
        ...JSON.parse(r.data), id: r.id, humanId: r.human_id, createdAt: r.created_at.slice(0, 10), source: "user",
      })),
      ...D.results.slice().reverse().map((r) => ({ ...r, source: "sample" })),
    ],
  }),

  // 결제 완료된 내 렌탈 주문 하나에 결과 하나
  "POST /api/results": (req, res, body) => {
    const u = currentUser(req);
    if (!u) return fail(res, 401, "로그인이 필요합니다.");
    const o = q("SELECT * FROM orders WHERE id = ? AND user_id = ?").get(String(body.orderId || ""), u.id);
    if (!o || o.kind !== "rental") return fail(res, 404, "결과를 등록할 렌탈 주문을 찾을 수 없습니다.");
    if (o.status !== "paid") return fail(res, 409, "결제를 마친 렌탈만 결과를 등록할 수 있습니다.");
    if (q("SELECT 1 FROM results WHERE order_id = ?").get(o.id)) return fail(res, 409, "이 렌탈의 결과는 이미 등록했습니다.");
    const data = {
      company: { name: str(body.companyName, 40), industry: str(body.industry, 30), size: str(body.size, 30) },
      project: str(body.project, 80), period: str(body.period, 30),
      problem: str(body.problem, 600), solution: str(body.solution, 800),
      outcomes: (Array.isArray(body.outcomes) ? body.outcomes : []).slice(0, 3)
        .map((x) => ({ label: str(x && x.label, 40), before: str(x && x.before, 20), after: str(x && x.after, 20) }))
        .filter((x) => x.label && x.after),
      tags: {
        problem: D.normTags(body.tags && body.tags.problem),
        solution: D.normTags(body.tags && body.tags.solution),
        tech: D.normTags(body.tags && body.tags.tech),
      },
    };
    if (!data.company.name || !data.company.industry) return fail(res, 400, "회사(공개용) 이름과 업종을 입력하세요.");
    if (!data.project || !data.problem || !data.solution) return fail(res, 400, "프로젝트, 문제, 해결 방법을 입력하세요.");
    if (!data.outcomes.length) return fail(res, 400, "성과를 하나 이상 입력하세요.");
    if (!data.tags.problem.length || !data.tags.solution.length || !data.tags.tech.length) return fail(res, 400, "문제, 해결, AI 기술 태그를 하나 이상씩 넣으세요.");
    const id = "r-" + crypto.randomBytes(6).toString("hex");
    q("INSERT INTO results (id, user_id, order_id, human_id, data) VALUES (?, ?, ?, ?, ?)").run(id, u.id, o.id, o.item_id, JSON.stringify(data));
    return { result: { ...data, id, humanId: o.item_id, source: "user", createdAt: new Date().toISOString().slice(0, 10) } };
  },

  "POST /api/signup": (req, res, body) => {
    const name = str(body.name, 40), email = str(body.email, 120).toLowerCase(), password = typeof body.password === "string" ? body.password : "";
    const userType = USER_TYPES.includes(body.userType) ? body.userType : null;
    if (!name) return fail(res, 400, "이름을 입력하세요.");
    if (!EMAIL_RE.test(email)) return fail(res, 400, "이메일 형식이 올바르지 않습니다.");
    if (password.length < 8 || password.length > 128) return fail(res, 400, "비밀번호는 8자 이상 128자 이하로 정하세요.");
    if (!userType) return fail(res, 400, "회원 유형을 고르세요.");
    if (!body.agreeTerms || !body.agreePrivacy) return fail(res, 400, "필수 약관에 동의해야 가입할 수 있습니다.");
    if (q("SELECT 1 FROM users WHERE email = ?").get(email)) return fail(res, 409, "이미 가입한 이메일입니다. 로그인하세요.");
    const info = q("INSERT INTO users (email, name, user_type, password_hash, customer_key, marketing) VALUES (?, ?, ?, ?, ?, ?)")
      .run(email, name, userType, hashPassword(password), "cus_" + crypto.randomUUID().replace(/-/g, ""), body.marketing ? 1 : 0);
    createSession(res, req, info.lastInsertRowid);
    return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid)) };
  },

  "POST /api/login": (req, res, body) => {
    const email = str(body.email, 120).toLowerCase(), password = typeof body.password === "string" ? body.password : "";
    const key = req.socket.remoteAddress + "|" + email;
    if (tooMany(key)) return fail(res, 429, "로그인 시도가 너무 많습니다. 15분 뒤에 다시 시도하세요.");
    const u = q("SELECT * FROM users WHERE email = ?").get(email);
    const ok = verifyPassword(password, u ? u.password_hash : DUMMY_HASH) && !!u;
    if (!ok) { recordFail(key); return fail(res, 401, "이메일 또는 비밀번호가 맞지 않습니다."); }
    createSession(res, req, u.id);
    return { user: publicUser(u) };
  },

  "POST /api/logout": (req, res) => {
    const token = cookieToken(req);
    if (token) q("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
    setCookie(res, req, "", 0);
    return { ok: true };
  },

  "GET /api/orders": (req, res) => {
    const u = currentUser(req);
    if (!u) return fail(res, 401, "로그인이 필요합니다.");
    return { orders: q("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, rowid DESC").all(u.id).map(orderView) };
  },

  "POST /api/orders": (req, res, body) => {
    const u = currentUser(req);
    if (!u) return fail(res, 401, "로그인이 필요합니다.");
    const quote = quoteFor(body);
    if (!quote) return fail(res, 400, "주문 내용이 올바르지 않습니다.");
    if (body.kind === "meetup") {
      const mine = q("SELECT status FROM orders WHERE user_id = ? AND kind = 'meetup' AND item_id = ? AND status IN ('pending', 'paid')").get(u.id, String(body.itemId));
      if (mine) return fail(res, 409, mine.status === "paid" ? "이미 신청한 모임입니다." : "결제 대기 중인 신청이 있습니다. 마이페이지에서 결제를 마쳐 주세요.");
      const s = meetupSeats()[String(body.itemId)];
      if (s.taken >= s.seats) return fail(res, 409, "정원이 마감된 모임입니다.");
    }
    const detail = {
      plan: body.kind === "rental" ? String(body.plan) : undefined,
      qty: body.kind === "rental" ? Number(body.qty) : undefined,
      clientType: str(body.clientType, 20) || undefined,
      goal: str(body.goal, 1000) || undefined,
      contact: str(body.contact, 120) || undefined,
      job: str(body.job, 120) || undefined,
      rental: body.kind === "course" ? !!body.rental : undefined,
    };
    const id = newOrderId();
    q("INSERT INTO orders (id, user_id, kind, item_id, order_name, amount, detail) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, u.id, body.kind, String(body.itemId), quote.orderName, quote.amount, JSON.stringify(detail));
    // 무료 모임은 결제 없이 바로 신청 완료
    if (quote.amount === 0) q("UPDATE orders SET status = 'paid', method = '무료', paid_at = datetime('now') WHERE id = ?").run(id);
    return { order: orderView(q("SELECT * FROM orders WHERE id = ?").get(id)) };
  },
};

// /api/orders/:id/(cancel|mock-pay)
async function orderAction(req, res, id, action) {
  const u = currentUser(req);
  if (!u) return fail(res, 401, "로그인이 필요합니다.");
  const o = q("SELECT * FROM orders WHERE id = ? AND user_id = ?").get(id, u.id);
  if (!o) return fail(res, 404, "주문을 찾을 수 없습니다.");
  // 무료 신청은 완료 후에도 취소 가능. 유료 결제 취소(환불)는 아직 지원하지 않음
  const freeCancel = action === "cancel" && o.status === "paid" && o.amount === 0;
  if (o.status !== "pending" && !freeCancel) return fail(res, 409, "결제 대기 중인 주문만 처리할 수 있습니다.");
  if (action === "cancel") {
    q("UPDATE orders SET status = 'canceled' WHERE id = ?").run(id);
  } else if (action === "mock-pay") {
    if (PAYMENT_MODE !== "mock") return fail(res, 403, "테스트 결제가 꺼져 있습니다.");
    q("UPDATE orders SET status = 'paid', method = '테스트 결제', payment_key = ?, paid_at = datetime('now'), fail_reason = NULL WHERE id = ?")
      .run("mock_" + crypto.randomBytes(8).toString("hex"), id);
  } else return fail(res, 404, "없는 주소입니다.");
  return send(res, 200, { order: orderView(q("SELECT * FROM orders WHERE id = ?").get(id)) });
}

// 토스 결제창이 돌려보내는 주소
async function paySuccess(res, url) {
  const paymentKey = url.searchParams.get("paymentKey") || "";
  const orderId = url.searchParams.get("orderId") || "";
  const amount = Number(url.searchParams.get("amount"));
  const o = q("SELECT * FROM orders WHERE id = ?").get(orderId);
  const back = (params) => redirect(res, "/#/mypage?" + new URLSearchParams(params));
  if (!o) return back({ fail: "주문을 찾을 수 없습니다." });
  if (o.status === "paid") return back({ paid: o.id });
  if (o.status !== "pending") return back({ fail: "결제할 수 없는 주문입니다." });
  // 결제창에서 넘어온 금액이 서버가 만든 주문 금액과 다르면 승인하지 않음
  if (amount !== o.amount) {
    q("UPDATE orders SET fail_reason = ? WHERE id = ?").run("결제 금액이 주문 금액과 다릅니다.", o.id);
    return back({ fail: "결제 금액이 주문 금액과 달라 승인하지 않았습니다." });
  }
  if (PAYMENT_MODE !== "toss") return back({ fail: "토스 결제가 설정되지 않았습니다." });
  try {
    const { ok, data } = await tossConfirm({ paymentKey, orderId, amount });
    if (!ok || data.status !== "DONE") {
      q("UPDATE orders SET fail_reason = ? WHERE id = ?").run(data.message || "결제 승인에 실패했습니다.", o.id);
      return back({ fail: data.message || "결제 승인에 실패했습니다." });
    }
    q("UPDATE orders SET status = 'paid', payment_key = ?, method = ?, paid_at = datetime('now'), fail_reason = NULL WHERE id = ?")
      .run(paymentKey, data.method || null, o.id);
    return back({ paid: o.id });
  } catch (e) {
    console.error("toss confirm", e);
    return back({ fail: "결제사 서버에 연결하지 못했습니다. 잠시 후 마이페이지에서 다시 결제하세요." });
  }
}
function payFail(res, url) {
  const orderId = url.searchParams.get("orderId");
  const message = (url.searchParams.get("message") || "결제를 완료하지 않았습니다.").slice(0, 200);
  if (orderId) q("UPDATE orders SET fail_reason = ? WHERE id = ? AND status = 'pending'").run(message, orderId);
  redirect(res, "/#/mypage?" + new URLSearchParams({ fail: message }));
}

// ---------- 서버 ----------
const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/pay/success") return await paySuccess(res, url);
    if (req.method === "GET" && url.pathname === "/pay/fail") return payFail(res, url);

    if (url.pathname.startsWith("/api/")) {
      let body = {};
      if (req.method === "POST") {
        if (!sameOrigin(req)) return fail(res, 403, "허용되지 않은 요청입니다.");
        if (!(req.headers["content-type"] || "").startsWith("application/json")) return fail(res, 415, "JSON으로 보내야 합니다.");
        body = await readJson(req).catch(() => null);
        if (!body || typeof body !== "object") return fail(res, 400, "요청 본문이 올바르지 않습니다.");
      }
      const m = /^\/api\/orders\/([\w-]{6,64})\/(cancel|mock-pay)$/.exec(url.pathname);
      if (m && req.method === "POST") return await orderAction(req, res, m[1], m[2]);
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) return fail(res, 404, "없는 주소입니다.");
      const out = await handler(req, res, body);
      if (out !== undefined && !res.writableEnded) send(res, 200, out);
      return;
    }

    const file = req.method === "GET" && STATIC[url.pathname];
    if (!file) return send(res, 404, "Not found", "text/plain; charset=utf-8");
    res.writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-cache" });
    fs.createReadStream(path.join(ROOT, file[0])).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) fail(res, 500, "서버 오류가 났습니다. 잠시 후 다시 시도하세요.");
  }
});

// 만료 세션 정리
setInterval(() => q("DELETE FROM sessions WHERE expires_at < ?").run(Date.now()), 3600e3).unref();

server.listen(PORT, () => {
  console.log(`HOM 서버: http://localhost:${PORT}  (결제: ${PAYMENT_MODE === "toss" ? "토스페이먼츠" : "테스트 결제"})`);
});

module.exports = { server, ORDER_STATUS };
