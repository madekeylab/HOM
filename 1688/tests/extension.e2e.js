/* 확장 프로그램을 크롬에 넣고 가짜 1688로 끝까지 실행: node 1688/tests/extension.e2e.js */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), https = require('https'), { execFileSync } = require('child_process'), assert = require('assert');
const EXT = path.join(__dirname, '../extension'), N = 23;
const LIST = `<app-root></app-root><script>
const all=Array.from({length:${N}},(_,k)=>{const id=String(5000000000000000001n+BigInt(k));return {id,status:k===3?'waitsellersend':k===4?'cancel':'waitbuyerreceive',gmtCreate:'2026-12-'+String(28-k).padStart(2,'0')+' 10:00:00',sumPayment:2600,carriage:k===6?undefined:500,
 receiveAddress:'SECRET-ADDRESS',sellerInfo:{companyName:'测试店'+k,loginId:'x'},orderEntries:[{entryId:id+'1',productName:'测试键盘 '+k,sourceId:'600000000001',price:'10.50',quantity:{realAmountStr:'2'},specInfo:{specItems:[{specName:'颜色',specValue:'白色'}]},entryExtension:k===0?{trackingNo:'770000000000000'}:{}}]}});
class S{constructor(){this.orders=null;this.pageSize=10;this.params={};setTimeout(()=>this.searchOrders(1),300)}getDefaultParams(){return{}}changeParams(p){Object.assign(this.params,p)}changePageSize(n){this.pageSize=n}
async searchOrders(p){await new Promise(r=>setTimeout(r,100));if(this.params.orderDate===undefined){}this.page=p;this.total=all.length;this.orders=all.slice((p-1)*this.pageSize,p*this.pageSize);
 setTimeout(()=>{this.orders=this.orders.map((o,i)=>o.status!=='waitbuyerreceive'||o.id.endsWith('03')||o.id.endsWith('01')?o:{...o,fulfillmentSummary:{validWaybillCount:1,displayItems:[{lines:[{segments:[{text:'中通快递',semanticType:'NORMAL'},{text:'x',semanticType:'WAYBILL_NO',copyValue:'7800000'+o.id.slice(-8)}]}]}]}})},500)}}
const svc=new S();customElements.define('order-list',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'});this.orderListService=svc}});
customElements.define('app-root',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'}).innerHTML='<order-list></order-list>'}});
</script>`;
const DETAIL = `<d-root></d-root><script>const id=new URLSearchParams(location.search).get('orderId');
customElements.define('logistics-info',class extends HTMLElement{connectedCallback(){this.id=id;setTimeout(()=>{this.usersData=[{mailNo:id.endsWith('01')?'770000000000000':'SF'+id.slice(-10),logisticsCompanyName:'顺丰速运',deliveryOrderItemPackDTOList:[{orderEntryId:id+'1'}]}]},600)}});
customElements.define('d-root',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'}).innerHTML='<logistics-info></logistics-info>';this.orderModel={id,carriage:'500',gmtCreate:'2026-12-01 10:00:00'}}});</script>`;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mk1688-'));
  // 모든 주소를 이 컴퓨터의 가짜 서버로 돌려 실제 1688에는 접속하지 않음
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=air.1688.com', '-keyout', dir + '/k.pem', '-out', dir + '/c.pem'], { stdio: 'ignore' });
  let details = 0, login = true;
  const server = https.createServer({ key: fs.readFileSync(dir + '/k.pem'), cert: fs.readFileSync(dir + '/c.pem') }, (q, r) => {
    const body = q.headers.host.startsWith('login.test') ? '<h1>login</h1>' : q.url.includes('buyer-order-list.html') ? (login ? '<script>location.href="https://login.test/"</script>' : LIST) : q.url.includes('trade-order-detail') ? (details++, DETAIL) : '';
    r.writeHead(body ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(body && '<!DOCTYPE html><meta charset="utf-8">' + body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const ctx = await chromium.launchPersistentContext(dir + '/profile', { channel: 'chromium', headless: true, acceptDownloads: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-proxy-server', '--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const app = await ctx.newPage(), errors = []; app.on('pageerror', (e) => errors.push(e.message));
  await app.goto(`chrome-extension://${new URL(sw.url()).host}/app.html`);
  let last = ''; const t0 = Date.now(), log = setInterval(async () => { const s = await app.textContent('#state').catch(() => last); if (s !== last) console.log(((Date.now() - t0) / 1000).toFixed(1), last = s); }, 300);
  const go = async () => { const d = app.waitForEvent('download', { timeout: 25000 }); await app.click('#go'); return d; };
  let wait = go(); // 로그인 화면이 나오면 기다렸다가 이어서
  await app.waitForFunction(() => document.querySelector('#state').textContent.includes('로그인'), null, { timeout: 15000 }).catch(async (e) => { console.log('상태:', await app.textContent('#state'), ctx.pages().map((p) => p.url()), errors); throw e; });
  login = false; await ctx.pages().find((p) => p.url().includes('login.test')).goto('https://air.1688.com/app/ctf-page/trade-order-list/buyer-order-list.html');
  const file = await (await wait).path(), [rows] = await app.evaluate((b) => MKC.readXlsx(Uint8Array.from(b).buffer), [...fs.readFileSync(file)]);
  await app.waitForSelector('#go:not([disabled])');
  const body = rows.slice(1), by = (k) => body.find((r) => r[3] === '测试键盘 ' + k);
  assert.equal(body.length, N - 1); assert.equal(by(4), undefined);
  assert.equal(by(0)[14], '770000000000000'); assert.equal(by(0)[13], '顺丰'); assert.match(by(1)[14], /^7800000/); assert.equal(by(1)[13], '中通'); assert.equal(by(2)[14], 'SF0000000003'); assert.equal(by(2)[13], '顺丰'); assert.equal(by(3)[14] || '', ''); assert.equal(Number(by(6)[8]), 5); assert.deepEqual(by(0).slice(9, 13).map(Number), [2048, 4095, 975, 195]);
  await app.fill('#rate', '200'); assert.match(await app.textContent('#sum'), /¥572 = 114,400원/);
  assert.ok(!JSON.stringify(rows).includes('SECRET')); assert.ok(!(await app.content()).includes('SECRET'));
  const first = details; console.log('상세 연 횟수', first, '| 상태:', await app.textContent('#state'), '| 안내:', await app.textContent('#warn'));
  await app.screenshot({ path: path.join(process.env.SHOT || dir, 'app.png') });
  await (await go()).path(); await app.waitForSelector('#go:not([disabled])'); // 두 번째에는 읽은 송장을 기억
  console.log('두 번째 상세', details - first, '| 오류', errors); assert.equal(errors.length, 0); assert.equal(details, first);
  clearInterval(log); await ctx.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log('통과');
})().catch((e) => { console.error(e); process.exit(1); });
