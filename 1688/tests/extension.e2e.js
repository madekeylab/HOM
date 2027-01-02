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
// 타오바오: 글자만 있는 목록 2쪽. 둘째 쪽 끝은 한 달보다 오래된 주문
const day = (n) => new Date(Date.now() + 8 * 3600e3 - n * 864e5).toISOString().slice(0, 10);
const TAOBAO = `<div id="l"></div><ul><li class="pagination-item">1</li><li class="pagination-next" title="下一页"><a>下一页</a></li></ul><script>
const P=[[[1,'${day(1)}','卖家已发货'],[2,'${day(2)}','买家已付款']],[[3,'${day(5)}','交易成功'],[4,'${day(300)}','交易成功']]];let p=0;
const draw=()=>{l.innerText=P[p].map(([n,d,s])=>d+'\\n订单号: 43000000000000000'+n+'\\n复制\\n淘宝店'+n+'\\n测试机械键盘 淘宝款 '+n+'\\n颜色分类：白色\\n￥120.00\\n￥99.00\\n2\\n￥198.00\\n(含运费：￥0.00)\\n'+s+'\\n订单详情').join('\\n');document.querySelector('.pagination-next').classList.toggle('disabled',p===1)};
document.querySelector('.pagination-next').onclick=()=>{if(p<1){p=1;setTimeout(draw,700)}};setTimeout(draw,500)</script>`;
const TBWAY = `<div id="w"></div><script>const id=new URLSearchParams(location.search).get('orderId');setTimeout(()=>{w.innerText='物流详情\\n圆通速递\\nYT99000000000'+id.slice(-1)+'\\n复制\\n订单号 '+id+'\\n送至 SECRET-ADDRESS'},600)</script>`;
// 핀둬둬: 실제 코드에서 확인한 저장소 모양(ordersStore, itemsStore)과 스크롤로 이어 불러오기
const PDD = `<div id="app" style="height:5000px">我的订单</div><script>
const t=(n)=>Math.floor(Date.now()/1000)-n*86400;
const raw=(n,d,st,x={})=>({order_sn:'261201-00000000000000'+n,order_time:t(d),order_amount:2500,combined_order_status:st,order_status_prompt:'x',mall:{mall_name:'拼店'+n},tracking_number:st===3?'JT000000000000'+n:'',shipping:{shipping_name:'极兔速递'},receive_name:'SECRET',order_goods:[{goods_id:'88'+n,goods_name:'测试键帽 拼多多 '+n,goods_number:2,goods_price:1250,spec:'黑色'}],...x});
const fmt=(o)=>({orderSn:o.order_sn,orderTime:o.order_time,orderAmount:'25.00',orderAmountCent:2500,combinedOrderStatus:o.combined_order_status,mall:{mallName:o.mall.mall_name},trackingNumber:o.tracking_number,shippingName:'极兔速递',orderGoods:o.order_goods.map((g,i)=>({goodsId:g.goods_id,goodsName:g.goods_name,goodsNumber:g.goods_number,goodsPrice:i?g.goods_price:(g.goods_price/100).toFixed(2),spec:g.spec}))});
const A=[raw(1,1,3),raw(2,2,1),raw(3,3,5)],B=[raw(4,8,3,{order_goods:[raw(4,8,3).order_goods[0],{goods_id:'99',goods_name:'测试轴体 第二件',goods_number:1,goods_price:300,spec:''}]}),raw(5,9,4)],Z=[raw(6,200,4)];
const store={currentType:0,orders:[],currentList:{},initOdersList:{},loadAll:{0:null},hasOrder:{0:true}},comp={itemsStore:[]};let busy=0,step=0;
app['__reactFiber$x1']={memoizedProps:{},stateNode:app,return:{memoizedProps:{},stateNode:comp,return:{memoizedProps:{ordersStore:store},stateNode:{},return:null}}};
setTimeout(()=>{store.orders=A.map(fmt)},500);
window.addEventListener('scroll',()=>{if(busy||step>1)return;busy=1;setTimeout(()=>{const n=step++?Z:B;store.initOdersList={0:(store.initOdersList[0]||[]).concat(n)};comp.itemsStore=comp.itemsStore.concat(n.map(fmt));if(step>1)store.loadAll={0:{}};busy=0},400)});</script>`;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mk1688-'));
  // 모든 주소를 이 컴퓨터의 가짜 서버로 돌려 실제 1688에는 접속하지 않음
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=air.1688.com', '-keyout', dir + '/k.pem', '-out', dir + '/c.pem'], { stdio: 'ignore' });
  let details = 0, login = true, broken = false;
  const server = https.createServer({ key: fs.readFileSync(dir + '/k.pem'), cert: fs.readFileSync(dir + '/c.pem') }, (q, r) => {
    const h = q.headers.host, body = h.startsWith('buyertrade') ? (broken ? '<h1>new page 138-0000-1111 张三</h1>' : TAOBAO) : h.startsWith('market.m') ? (details++, TBWAY) : h.startsWith('mobile.yang') ? (q.url.includes('orders.html') ? PDD : '') : h.startsWith('login.test') ? '<h1>login</h1>' : q.url.includes('buyer-order-list.html') ? (login ? '<script>location.href="https://login.test/"</script>' : LIST) : q.url.includes('trade-order-detail') ? (details++, DETAIL) : '';
    r.writeHead(body ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(body && '<!DOCTYPE html><meta charset="utf-8">' + body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const ctx = await chromium.launchPersistentContext(dir + '/profile', { channel: 'chromium', headless: true, acceptDownloads: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-proxy-server', '--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const app = await ctx.newPage(), errors = []; app.on('pageerror', (e) => errors.push(e.message));
  await app.goto(`chrome-extension://${new URL(sw.url()).host}/app.html`);
  let last = ''; const t0 = Date.now(), log = setInterval(async () => { const s = await app.textContent('#state').catch(() => last); if (s !== last) console.log(((Date.now() - t0) / 1000).toFixed(1), last = s); }, 300);
  const go = async () => { const d = app.waitForEvent('download', { timeout: 40000 }); await app.click('#go'); return d; };
  let wait = go(); // 로그인 화면이 나오면 기다렸다가 이어서
  await app.waitForFunction(() => document.querySelector('#state').textContent.includes('로그인'), null, { timeout: 15000 }).catch(async (e) => { console.log('상태:', await app.textContent('#state'), ctx.pages().map((p) => p.url()), errors); throw e; });
  login = false; await ctx.pages().find((p) => p.url().includes('login.test')).goto('https://air.1688.com/app/ctf-page/trade-order-list/buyer-order-list.html');
  const file = await (await wait).path(), [rows] = await app.evaluate((b) => MKC.readXlsx(Uint8Array.from(b).buffer), [...fs.readFileSync(file)]);
  await app.waitForSelector('#go:not([disabled])');
  const all = rows.slice(1), body = all.filter((r) => r[1] === '1688'), by = (k) => body.find((r) => r[3] === '测试键盘 ' + k), pick = (r) => [r[2], r[3], r[4], r[5], r[6], r[13], r[14], r[16], r[17]].join('|');
  assert.deepEqual(all.filter((r) => r[1] === '타오바오').map(pick), ['430000000000000001|测试机械键盘 淘宝款 1|白色|2|99|圆通|YT990000000001|배송중|淘宝店1', '430000000000000002|测试机械键盘 淘宝款 2|白色|2|99|||발송 전|淘宝店2', '430000000000000003|测试机械键盘 淘宝款 3|白色|2|99|圆通|YT990000000003|완료|淘宝店3']);
  assert.deepEqual(all.filter((r) => r[1] === '핀둬둬').map(pick).sort(), ['261201-000000000000001|测试键帽 拼多多 1|黑色|2|12.5|极兔|JT0000000000001|배송중|拼店1', '261201-000000000000002|测试键帽 拼多多 2|黑色|2|12.5|||발송 전|拼店2', '261201-000000000000004|测试轴体 第二件||1|3|极兔|JT0000000000004|배송중|拼店4', '261201-000000000000004|测试键帽 拼多多 4|黑色|2|12.5|极兔|JT0000000000004|배송중|拼店4', '261201-000000000000005|测试键帽 拼多多 5|黑色|2|12.5|||완료|拼店5']);
  assert.equal(body.length, N - 1); assert.equal(by(4), undefined);
  assert.equal(by(0)[14], '770000000000000'); assert.equal(by(0)[13], '顺丰'); assert.match(by(1)[14], /^7800000/); assert.equal(by(1)[13], '中通'); assert.equal(by(2)[14], 'SF0000000003'); assert.equal(by(2)[13], '顺丰'); assert.equal(by(3)[14] || '', ''); assert.equal(Number(by(6)[8]), 5); assert.deepEqual(by(0).slice(9, 13).map(Number), [2048, 4095, 975, 195]);
  await app.fill('#rate', '200'); console.log('합계', await app.textContent('#sum'));
  assert.ok(!JSON.stringify(rows).includes('SECRET')); assert.ok(!(await app.content()).includes('SECRET'));
  const first = details; console.log('상세 연 횟수', first, '| 상태:', await app.textContent('#state'), '| 안내:', await app.textContent('#warn'));
  await app.screenshot({ path: path.join(process.env.SHOT || dir, 'app.png') });
  // 두 번째: 읽은 송장을 기억하고, 타오바오가 안 읽혀도 나머지는 저장
  broken = true; await app.evaluate(() => { const f = readTaobaoPage; SITES.taobao.read = async function (tab) { await tab.list(this.url, f, { tries: 2 }); }; });
  await (await go()).path(); await app.waitForSelector('#go:not([disabled])');
  assert.match(await app.textContent('#state'), /타오바오는 읽지 못했습니다/); const shape = JSON.stringify(await app.evaluate(() => shapes)); assert.ok(shape.includes('buyertrade') && !/138|张|new page/.test(shape)); assert.ok(await app.isVisible('#shape'));
  console.log('두 번째 상세', details - first, '| 오류', errors); assert.equal(errors.length, 0); assert.equal(details, first);
  clearInterval(log); await ctx.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log('통과');
})().catch((e) => { console.error(e); process.exit(1); });
