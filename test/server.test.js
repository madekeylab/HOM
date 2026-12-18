// 서버 API 테스트: node --test test/
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hom-test-"));
const procs = [];

function start(port, env) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ["--no-warnings=ExperimentalWarning", "server.js"], {
      cwd: ROOT, env: { ...process.env, PORT: String(port), DB_PATH: path.join(tmp, `${port}.db`), NODE_ENV: "test", ...env },
    });
    procs.push(p);
    p.stdout.on("data", (d) => String(d).includes("HOM 서버") && resolve());
    p.stderr.on("data", (d) => process.stderr.write(d));
    p.on("exit", (c) => c && reject(new Error("server exited " + c)));
  });
}

// 쿠키를 들고 다니는 간단한 클라이언트
function client(base) {
  let cookie = "";
  return async (method, url, body, headers = {}) => {
    const r = await fetch(base + url, {
      method, redirect: "manual",
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: r.status, json, location: r.headers.get("location") };
  };
}

const MOCK = "http://localhost:4801";
const TOSS = "http://localhost:4802";
let fakeToss, tossCalls = [];

before(async () => {
  // 가짜 토스 승인 API
  fakeToss = http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      const body = JSON.parse(b);
      tossCalls.push({ auth: req.headers.authorization, body });
      const ok = body.paymentKey !== "bad_key";
      res.writeHead(ok ? 200 : 400, { "Content-Type": "application/json" });
      res.end(JSON.stringify(ok ? { status: "DONE", method: "카드", orderId: body.orderId } : { code: "INVALID", message: "유효하지 않은 결제입니다." }));
    });
  }).listen(4803);
  await start(4801, { PAYMENT_MODE: "mock" });
  await start(4802, { TOSS_CLIENT_KEY: "test_ck_x", TOSS_SECRET_KEY: "test_sk_secret", TOSS_API_BASE: "http://localhost:4803" });
});
after(() => { procs.forEach((p) => p.kill()); fakeToss.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const signupBody = (email) => ({ name: "테스트", email, password: "password123", userType: "사업가", agreeTerms: true, agreePrivacy: true });

test("정적 파일과 설정", async () => {
  const c = client(MOCK);
  assert.equal((await c("GET", "/")).status, 200);
  assert.equal((await c("GET", "/server.js")).status, 404);
  assert.deepEqual((await c("GET", "/api/config")).json, { mode: "server", payment: "mock", tossClientKey: null });
  assert.equal((await client(TOSS)("GET", "/api/config")).json.tossClientKey, "test_ck_x");
});

test("회원가입 검증과 로그인", async () => {
  const c = client(MOCK);
  assert.equal((await c("POST", "/api/signup", { ...signupBody("a@hom.kr"), password: "short" })).status, 400);
  assert.equal((await c("POST", "/api/signup", { ...signupBody("a@hom.kr"), agreePrivacy: false })).status, 400);
  assert.equal((await c("POST", "/api/signup", { ...signupBody("bad-email") })).status, 400);
  const ok = await c("POST", "/api/signup", signupBody("A@hom.kr"));
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user.email, "a@hom.kr");
  assert.equal(ok.json.user.password_hash, undefined);
  assert.equal((await c("GET", "/api/me")).json.user.name, "테스트");
  assert.equal((await c("POST", "/api/signup", signupBody("a@hom.kr"))).status, 409);

  await c("POST", "/api/logout", {});
  assert.equal((await c("GET", "/api/me")).json.user, null);
  assert.equal((await c("POST", "/api/login", { email: "a@hom.kr", password: "wrongpass1" })).status, 401);
  assert.equal((await c("POST", "/api/login", { email: "a@hom.kr", password: "password123" })).status, 200);
  assert.equal((await c("GET", "/api/me")).json.user.email, "a@hom.kr");
});

test("다른 사이트에서 보낸 요청과 JSON이 아닌 요청은 막는다", async () => {
  const c = client(MOCK);
  assert.equal((await c("POST", "/api/login", { email: "x", password: "y" }, { Origin: "https://evil.example" })).status, 403);
  const r = await fetch(MOCK + "/api/login", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" });
  assert.equal(r.status, 415);
});

test("주문 금액은 서버가 계산하고, 테스트 결제로 완료된다", async () => {
  const c = client(MOCK);
  assert.equal((await c("POST", "/api/orders", { kind: "rental", itemId: "h01", plan: "hour", qty: 1 })).status, 401);
  await c("POST", "/api/signup", signupBody("b@hom.kr"));
  assert.equal((await c("POST", "/api/orders", { kind: "rental", itemId: "h01", plan: "hour", qty: 0 })).status, 400);
  assert.equal((await c("POST", "/api/orders", { kind: "rental", itemId: "h01", plan: "hour", qty: 1.5 })).status, 400);
  assert.equal((await c("POST", "/api/orders", { kind: "rental", itemId: "nope", plan: "hour", qty: 1 })).status, 400);

  // 클라이언트가 보낸 amount는 무시됨. h01은 S티어(시간당 30만원), 일 단위 3일 = 300000*7.2*3
  const o = (await c("POST", "/api/orders", { kind: "rental", itemId: "h01", plan: "day", qty: 3, amount: 100 })).json.order;
  assert.equal(o.amount, 6480000);
  assert.equal(o.status, "pending");
  const course = (await c("POST", "/api/orders", { kind: "course", itemId: 2 })).json.order;
  assert.equal(course.amount, 490000);

  const paid = await c("POST", `/api/orders/${o.id}/mock-pay`, {});
  assert.equal(paid.json.order.status, "paid");
  assert.equal((await c("POST", `/api/orders/${o.id}/mock-pay`, {})).status, 409);
  assert.equal((await c("POST", `/api/orders/${course.id}/cancel`, {})).json.order.status, "canceled");
  const list = (await c("GET", "/api/orders")).json.orders;
  assert.deepEqual(list.map((x) => x.status).sort(), ["canceled", "paid"]);

  // 다른 회원은 남의 주문을 보거나 결제할 수 없음
  const other = client(MOCK);
  await other("POST", "/api/signup", signupBody("c@hom.kr"));
  assert.equal((await other("GET", "/api/orders")).json.orders.length, 0);
  const o2 = (await c("POST", "/api/orders", { kind: "course", itemId: 1 })).json.order;
  assert.equal((await other("POST", `/api/orders/${o2.id}/mock-pay`, {})).status, 404);
});

test("토스 모드: 금액 검증 후 승인 API를 호출한다", async () => {
  const c = client(TOSS);
  await c("POST", "/api/signup", signupBody("d@hom.kr"));
  const o = (await c("POST", "/api/orders", { kind: "course", itemId: 1 })).json.order;
  assert.equal((await c("POST", `/api/orders/${o.id}/mock-pay`, {})).status, 403);

  // 금액이 다르면 승인 API를 부르지 않음
  let r = await c("GET", `/pay/success?paymentKey=pk_1&orderId=${o.id}&amount=1000`);
  assert.equal(r.status, 303);
  assert.match(new URLSearchParams(r.location.split("?")[1]).get("fail"), /결제 금액이 주문 금액과 달라/);
  assert.equal(tossCalls.length, 0);

  // 승인 실패
  r = await c("GET", `/pay/success?paymentKey=bad_key&orderId=${o.id}&amount=${o.amount}`);
  assert.match(new URLSearchParams(r.location.split("?")[1]).get("fail"), /유효하지 않은 결제/);
  assert.equal((await c("GET", "/api/orders")).json.orders[0].status, "pending");

  // 승인 성공: 시크릿 키로 Basic 인증
  r = await c("GET", `/pay/success?paymentKey=pk_ok&orderId=${o.id}&amount=${o.amount}`);
  assert.equal(r.location, `/#/mypage?paid=${o.id}`);
  const last = tossCalls.at(-1);
  assert.equal(last.auth, "Basic " + Buffer.from("test_sk_secret:").toString("base64"));
  assert.deepEqual(last.body, { paymentKey: "pk_ok", orderId: o.id, amount: o.amount });
  const saved = (await c("GET", "/api/orders")).json.orders[0];
  assert.equal(saved.status, "paid");
  assert.equal(saved.method, "카드");

  // 같은 주소를 다시 열어도 두 번 승인하지 않음
  const n = tossCalls.length;
  await c("GET", `/pay/success?paymentKey=pk_ok&orderId=${o.id}&amount=${o.amount}`);
  assert.equal(tossCalls.length, n);

  // 결제창에서 취소
  const o2 = (await c("POST", "/api/orders", { kind: "course", itemId: 1 })).json.order;
  r = await c("GET", `/pay/fail?code=PAY_PROCESS_CANCELED&message=${encodeURIComponent("사용자가 결제를 취소했습니다")}&orderId=${o2.id}`);
  assert.equal(r.status, 303);
  const pending = (await c("GET", "/api/orders")).json.orders.find((x) => x.id === o2.id);
  assert.equal(pending.status, "pending");
  assert.equal(pending.failReason, "사용자가 결제를 취소했습니다");
});

test("모임 신청: 무료는 바로 완료, 중복·정원 초과는 거부", async () => {
  const seats = async () => (await client(MOCK)("GET", "/api/meetups")).json.seats;
  const before = await seats();
  const c = client(MOCK);
  await c("POST", "/api/signup", signupBody("m1@hom.kr"));

  // 무료 모임(m2): 결제 없이 신청 완료
  const free = (await c("POST", "/api/orders", { kind: "meetup", itemId: "m2", goal: "질문 있어요" })).json.order;
  assert.equal(free.amount, 0);
  assert.equal(free.status, "paid");
  assert.equal(free.method, "무료");
  assert.equal((await seats()).m2.taken, before.m2.taken + 1);
  assert.equal((await c("POST", "/api/orders", { kind: "meetup", itemId: "m2" })).status, 409);
  // 무료 신청은 취소할 수 있고, 취소하면 자리가 돌아옴
  assert.equal((await c("POST", `/api/orders/${free.id}/cancel`, {})).json.order.status, "canceled");
  assert.equal((await seats()).m2.taken, before.m2.taken);

  // 유료 모임(m1): 결제 대기 → 결제 후 완료, 결제 완료된 유료 신청은 취소 불가
  const paid = (await c("POST", "/api/orders", { kind: "meetup", itemId: "m1" })).json.order;
  assert.equal(paid.amount, 20000);
  assert.equal(paid.status, "pending");
  assert.match((await c("POST", "/api/orders", { kind: "meetup", itemId: "m1" })).json.error, /결제 대기/);
  await c("POST", `/api/orders/${paid.id}/mock-pay`, {});
  assert.equal((await c("POST", `/api/orders/${paid.id}/cancel`, {})).status, 409);

  // 정원(m4: 40명 중 38명)
  const left = before.m4.seats - before.m4.taken;
  for (let i = 0; i < left; i++) {
    const u = client(MOCK);
    await u("POST", "/api/signup", signupBody(`full${i}@hom.kr`));
    assert.equal((await u("POST", "/api/orders", { kind: "meetup", itemId: "m4" })).status, 200);
  }
  const late = client(MOCK);
  await late("POST", "/api/signup", signupBody("late@hom.kr"));
  const r = await late("POST", "/api/orders", { kind: "meetup", itemId: "m4" });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /마감/);
});

test("도입 결과: 결제 완료 렌탈만 한 번 등록, 태그는 정리되어 쌓인다", async () => {
  const c = client(MOCK);
  await c("POST", "/api/signup", signupBody("r@hom.kr"));
  const before = (await c("GET", "/api/results")).json.results;
  assert.ok(before.length >= 7);
  assert.ok(before.every((r) => r.source === "sample"));

  const o = (await c("POST", "/api/orders", { kind: "rental", itemId: "h03", plan: "hour", qty: 2 })).json.order;
  const body = {
    orderId: o.id, companyName: "카페 H", industry: "외식", size: "직원 6명", project: "단체 주문 응대 자동화",
    problem: "단체 주문 문의가 몰렸습니다.", solution: "주문서를 챗봇으로 받았습니다.",
    outcomes: [{ label: "응대 시간", before: "2시간", after: "20분" }, { label: "", after: "무시됨" }],
    tags: { problem: [" CS 과부하 >  단체 주문 ", "CS 과부하>단체 주문"], solution: ["CS 자동화>카카오 채널 챗봇>주문서"], tech: ["ChatGPT", "a>b>c>d"] },
  };
  // 결제 전에는 등록 불가
  assert.equal((await c("POST", "/api/results", body)).status, 409);
  await c("POST", `/api/orders/${o.id}/mock-pay`, {});
  assert.equal((await c("POST", "/api/results", { ...body, tags: { ...body.tags, tech: [] } })).status, 400);
  const r = await c("POST", "/api/results", body);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.result.tags, { problem: ["CS 과부하>단체 주문"], solution: ["CS 자동화>카카오 채널 챗봇>주문서"], tech: ["ChatGPT", "a>b>c"] });
  assert.equal(r.json.result.outcomes.length, 1);
  assert.equal(r.json.result.humanId, "h03");
  assert.equal((await c("POST", "/api/results", body)).status, 409);
  assert.equal((await c("GET", "/api/orders")).json.orders.find((x) => x.id === o.id).hasResult, true);

  const after = (await c("GET", "/api/results")).json.results;
  assert.equal(after.length, before.length + 1);
  assert.equal(after[0].company.name, "카페 H");
  assert.equal(after[0].source, "user");

  // 남의 주문이나 교육 주문으로는 등록 불가
  const other = client(MOCK);
  await other("POST", "/api/signup", signupBody("r2@hom.kr"));
  assert.equal((await other("POST", "/api/results", body)).status, 404);
  const course = (await other("POST", "/api/orders", { kind: "course", itemId: 1 })).json.order;
  await other("POST", `/api/orders/${course.id}/mock-pay`, {});
  assert.equal((await other("POST", "/api/results", { ...body, orderId: course.id })).status, 404);
});
