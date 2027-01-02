/* 구매처 탭 하나를 열고, 로그인을 기다리고, 그 안에서 읽기 함수를 실행 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rest = () => sleep(1500 + Math.random() * 1500); // 사람이 넘기는 속도로
class Stop extends Error {}

class Tab {
  constructor(name, ui) { this.name = name; this.ui = ui; this.id = null; }
  async front() { if (this.id !== null) await chrome.tabs.update(this.id, { active: true }).catch(() => {}); }
  async close() { if (this.id !== null) await chrome.tabs.remove(this.id).catch(() => {}); this.id = null; }

  /** 주소로 이동하고 다 열릴 때까지 기다림. 목록(quick 아님)에서 로그인 화면이 나오면 탭을 보여 주고 로그인을 기다림 */
  async open(url, { go = true, quick = false } = {}) {
    if (go) { if (this.id === null) this.id = (await chrome.tabs.create({ url, active: false })).id; else await chrome.tabs.update(this.id, { url }); }
    await sleep(800);
    const want = new URL(url), same = (a) => { const x = new URL(a); return x.host === want.host && x.pathname === want.pathname && ['orderId', 'order_sn'].every((k) => x.searchParams.get(k) === want.searchParams.get(k)); };
    let shown = false, lost = 0;
    for (;;) {
      this.ui.check();
      let t; try { t = await chrome.tabs.get(this.id); } catch (e) { this.id = null; throw new Error(`${this.name} 탭이 닫혔습니다.`); }
      if (t.status === 'complete') { // 권한이 없는 주소(로그인 화면 등)는 url이 보이지 않음
        if (t.url && same(t.url)) { if (shown) { const me = await chrome.tabs.getCurrent(); await chrome.tabs.update(me.id, { active: true }); } return true; }
        lost++;
        if (quick && lost > 20) return false;
        if (!quick && !shown && lost > 6) { shown = true; lost = 0; await this.front(); this.ui.say(`${this.name} 로그인이 필요합니다. 열린 탭에서 로그인하면 이어서 읽습니다.`); }
        // 로그인한 뒤 다른 화면으로 갔으면 주문 목록으로 다시 이동
        if (shown && t.url && new URL(t.url).host === want.host && !/login/i.test(t.url) && lost > 6) { lost = 0; await chrome.tabs.update(this.id, { url }); }
      }
      await sleep(500);
    }
  }
  async run(func, arg) {
    try {
      const [r] = await chrome.scripting.executeScript({ target: { tabId: this.id }, world: 'MAIN', func, args: arg === undefined ? [] : [arg] });
      return (r && r.result) || { error: 'noresult' };
    } catch (e) { console.warn(e); return { error: 'noresult' }; } // 읽는 중에 화면이 바뀜
  }
  /** 목록 읽기. 로그인 화면으로 넘어가면 기다렸다가 다시, 한 번의 오류는 다시 시도 */
  async list(url, func, arg) {
    for (let t = 1, moved = 0; ; t++) {
      this.ui.check();
      const r = await this.run(func, arg);
      if (!r.error) return r;
      if (r.error === 'noresult' && moved++ < 3) { await this.open(url, { go: false }); continue; }
      if (t === 1 && r.error !== 'noservice') { await sleep(3000); continue; }
      const why = { noservice: '주문 목록을 알아보지 못했습니다.', timeout: '응답이 없습니다.', noresult: '화면이 중간에 바뀌었습니다.', page: '다음 쪽으로 넘어가지 않습니다.' }[r.error] || '오류가 났습니다: ' + r.error;
      const e = new Error(`${this.name}: ${why} 열린 탭에 확인 창이 있으면 처리한 뒤 다시 눌러 주세요.`); e.shape = await this.run(readShape); throw e;
    }
  }
}
