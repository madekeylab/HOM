/* HOM — 공통 스크립트: 헤더/푸터, 캐릭터 일러스트, 카드, 검색, FAQ, 데모 인증 */
(function () {
  const D = window.HOM_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('hom:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('hom:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- 아이콘 ---------- */
  const icon = {
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    verified: '<svg class="vbadge" viewBox="0 0 24 24" width="16" height="16" aria-label="Verified"><path fill="#3366B6" d="M12 1.5l2.6 1.9 3.2-.1 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.1L12 22.5l-2.6-1.9-3.2.1-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.1z"/><path d="m8 12 2.7 2.7L16.5 9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    crown: '<svg viewBox="0 0 24 24" width="12" height="12"><path fill="#FDCC53" d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 21s-7.5-4.6-9.5-9.3C1 8.2 3.2 4.5 6.9 4.5c2.2 0 3.6 1.2 5.1 3 1.5-1.8 2.9-3 5.1-3 3.7 0 5.9 3.7 4.4 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0z"/></svg>'
  };

  /* ---------- 절차적 캐릭터 일러스트 (원본 SVG) ---------- */
  function charSVG(ip, opt = {}) {
    const [bg, body] = ip.palette;
    const s = ip.species;
    const seed = ip.id.charCodeAt(ip.id.length - 1);
    const dark = '#2B2B2B';
    let ears = '', extra = '';
    if (s === 'bear') ears = `<circle cx="62" cy="62" r="16" fill="${body}"/><circle cx="138" cy="62" r="16" fill="${body}"/><circle cx="62" cy="62" r="8" fill="#fff" opacity=".45"/><circle cx="138" cy="62" r="8" fill="#fff" opacity=".45"/>`;
    if (s === 'cat') ears = `<path d="M52 82 60 40 88 66Z" fill="${body}"/><path d="M148 82 140 40 112 66Z" fill="${body}"/>`;
    if (s === 'rabbit') ears = `<rect x="66" y="10" width="22" height="70" rx="11" fill="${body}"/><rect x="112" y="10" width="22" height="70" rx="11" fill="${body}"/><rect x="72" y="20" width="10" height="50" rx="5" fill="#fff" opacity=".5"/><rect x="118" y="20" width="10" height="50" rx="5" fill="#fff" opacity=".5"/>`;
    if (s === 'dino') ears = `<path d="M80 58l8-18 8 16 8-18 8 18 8-16 6 20" fill="${body}" stroke="${body}" stroke-width="4" stroke-linejoin="round"/>`;
    if (s === 'chick') ears = `<path d="M96 50c-4-14 8-18 6-30 10 8 8 20 2 30" fill="${body}"/>`;
    if (s === 'frog') ears = `<circle cx="72" cy="70" r="20" fill="${body}"/><circle cx="128" cy="70" r="20" fill="${body}"/>`;
    if (s === 'ghost') extra = `<path d="M50 150q12 18 25 0t25 0 25 0 25 0V110H50z" fill="${body}"/>`;
    const eyeY = s === 'frog' ? 70 : 112;
    const eyeX = s === 'frog' ? [72, 128] : [80, 120];
    const eyes = seed % 3 === 0
      ? `<path d="M${eyeX[0] - 7} ${eyeY}q7-8 14 0M${eyeX[1] - 7} ${eyeY}q7-8 14 0" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : `<circle cx="${eyeX[0]}" cy="${eyeY}" r="6" fill="${dark}"/><circle cx="${eyeX[1]}" cy="${eyeY}" r="6" fill="${dark}"/><circle cx="${eyeX[0] + 2}" cy="${eyeY - 2}" r="2" fill="#fff"/><circle cx="${eyeX[1] + 2}" cy="${eyeY - 2}" r="2" fill="#fff"/>`;
    const mouth = s === 'chick'
      ? `<path d="M92 126l8 8 8-8z" fill="#FF8A4C"/>`
      : `<path d="M92 128q8 8 16 0" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    const deco = [0, 1, 2].map(k => {
      const x = 20 + ((seed * (k + 3) * 37) % 160), y = 18 + ((seed * (k + 5) * 23) % 40);
      return `<path transform="translate(${x} ${y}) scale(.5)" d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0z" fill="#fff" opacity=".8"/>`;
    }).join('');
    return `<svg class="char-svg" viewBox="0 0 200 200" ${opt.label === false ? 'aria-hidden="true"' : `role="img" aria-label="${esc(ip.name)} 일러스트"`} preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="200" fill="${bg}"/>${deco}
      <ellipse cx="100" cy="186" rx="60" ry="8" fill="#000" opacity=".08"/>
      ${ears}${extra}
      <path d="M50 118c0-36 22-58 50-58s50 22 50 58-18 62-50 62-50-26-50-62z" fill="${body}"/>
      <ellipse cx="100" cy="150" rx="28" ry="22" fill="#fff" opacity=".35"/>
      ${eyes}<circle cx="68" cy="126" r="7" fill="#FF7B9C" opacity=".55"/><circle cx="132" cy="126" r="7" fill="#FF7B9C" opacity=".55"/>${mouth}
    </svg>`;
  }

  /* ---------- 카드 ---------- */
  function ipCard(ip) {
    return `<a class="ip-card" href="ip.html?id=${ip.id}">
      <div class="ip-thumb">${charSVG(ip, { label: false })}${ip.enterprise ? `<span class="chip-enterprise">${icon.crown} Enterprise</span>` : ''}</div>
      <div class="ip-meta"><strong>${esc(ip.name)} ${ip.verified ? icon.verified : ''}</strong><span>${esc(ip.owner.name)}</span></div>
    </a>`;
  }

  function sectionRow({ title, sub, items, href }) {
    return `<section class="row-section container">
      <a class="row-head" href="${href || 'explore.html'}"><h2>${title}</h2>${icon.right}</a>
      <p class="row-sub">${sub}</p>
      <div class="scroller-wrap">
        <button class="scroll-btn prev" aria-label="이전">‹</button>
        <div class="scroller">${items.map(ipCard).join('')}</div>
        <button class="scroll-btn next" aria-label="다음">›</button>
      </div>
    </section>`;
  }

  function bindScrollers(root = document) {
    $$('.scroller-wrap', root).forEach(w => {
      const sc = $('.scroller', w);
      const by = () => sc.clientWidth * 0.8;
      $('.prev', w).onclick = () => sc.scrollBy({ left: -by(), behavior: 'smooth' });
      $('.next', w).onclick = () => sc.scrollBy({ left: by(), behavior: 'smooth' });
      const upd = () => {
        $('.prev', w).hidden = sc.scrollLeft < 8;
        $('.next', w).hidden = sc.scrollLeft + sc.clientWidth > sc.scrollWidth - 8;
      };
      sc.addEventListener('scroll', upd, { passive: true }); upd();
    });
  }

  /* ---------- 검색바 ---------- */
  function searchBar(cls = '') {
    return `<form class="searchbar ${cls}" action="explore.html" role="search">
      <input name="q" type="search" placeholder="무엇을 찾고 계신가요?" aria-label="검색어" />
      <div class="sb-select">
        <button type="button" class="sb-toggle">캐릭터 ${icon.chevron}</button>
        <ul class="sb-menu" hidden><li data-v="ip">캐릭터</li><li data-v="owner">IP 홀더</li><li data-v="matchup">매치업</li></ul>
        <input type="hidden" name="type" value="ip" />
      </div>
      <button class="sb-go" aria-label="검색">${icon.search}</button>
    </form>`;
  }
  function bindSearch(root = document) {
    $$('.searchbar', root).forEach(f => {
      const t = $('.sb-toggle', f), m = $('.sb-menu', f), h = $('input[name=type]', f);
      t.onclick = e => { e.stopPropagation(); m.hidden = !m.hidden; };
      $$('li', m).forEach(li => li.onclick = () => {
        h.value = li.dataset.v; t.innerHTML = li.textContent + ' ' + icon.chevron; m.hidden = true;
        f.action = li.dataset.v === 'matchup' ? 'matchup.html' : 'explore.html';
      });
      document.addEventListener('click', () => (m.hidden = true));
    });
  }

  /* ---------- 헤더 / 푸터 ---------- */
  function header() {
    const user = store.get('user', null);
    const page = location.pathname.split('/').pop() || 'index.html';
    const nav = [['explore.html', '탐색'], ['matchup.html', '매치업'], ['insights.html', '인사이트']];
    return `<header class="site-header" id="siteHeader">
      <div class="container hdr">
        <a href="index.html" class="logo" aria-label="HOM 홈">${logoMark()}<span>HOM</span></a>
        <nav class="gnb">${nav.map(([h, t]) => `<a href="${h}" class="${page === h ? 'on' : ''}">${t}</a>`).join('')}</nav>
        <div class="hdr-search">${searchBar('sm')}</div>
        <div class="hdr-auth">${user
          ? `<span class="hello">${esc(user.name)}님</span><button class="btn btn-ghost" id="logoutBtn">로그아웃</button>`
          : `<a href="login.html" class="link-login">로그인</a><a href="signup.html" class="btn btn-primary">회원가입</a>`}</div>
        <button class="hamburger" aria-label="메뉴" id="menuBtn"><span></span><span></span><span></span></button>
      </div>
      <div class="mobile-menu" id="mobileMenu" hidden>
        ${nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}
        ${user ? '<a href="#" id="logoutBtn2">로그아웃</a>' : '<a href="login.html">로그인</a><a href="signup.html">회원가입</a>'}
      </div>
    </header>`;
  }
  function logoMark() {
    return `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#3366B6"/><path d="M11 29V12h4v7h10v-7h4v17h-4v-6.5H15V29z" fill="#fff"/><circle cx="31" cy="9" r="4" fill="#FDCC53"/></svg>`;
  }
  function footer() {
    return `<footer class="site-footer">
      <svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V30C240 0 480 0 720 22s480 30 720 0v38z" fill="#2D5FB0"/></svg>
      <div class="ft-main"><div class="container ft-grid">
        <a href="index.html" class="logo light">${logoMark()}<span>HOM</span></a>
        <ul><li><a href="#">회사소개</a></li><li><a href="#">컨시어지 서비스</a></li><li><a href="#">멤버십</a></li></ul>
        <ul><li><a href="#">이용약관</a></li><li><a href="#">개인정보처리방침</a></li><li><a href="calculator.html">라이선싱 계산기</a></li></ul>
        <ul><li><a href="index.html#faq">자주 묻는 질문</a></li><li><a href="#">헬프센터</a></li><li><a href="#">공지사항</a></li></ul>
        <div class="ft-side">
          <div class="sns"><a href="#" aria-label="Instagram">IG</a><a href="#" aria-label="LinkedIn">in</a><a href="#" aria-label="Blog">B</a></div>
          <select class="lang" aria-label="언어"><option>🇰🇷 한국어</option><option>🇺🇸 English</option><option>🇯🇵 日本語</option></select>
        </div>
      </div></div>
      <div class="ft-bottom"><div class="container"><details><summary>사업자정보</summary><p>상호: HOM (데모) · 대표: — · 사업자등록번호: 000-00-00000 · 주소: 서울특별시</p></details><span>© 2026 HOM. All Rights Reserved.</span></div></div>
    </footer>`;
  }

  /* ---------- FAQ ---------- */
  function faqList(items) {
    return `<div class="faq-list">${items.map(([q, a]) => `<details class="faq-item"><summary><span class="spark">${icon.spark}</span>${esc(q)}<span class="faq-chev">${icon.chevron}</span></summary><p>${esc(a)}</p></details>`).join('')}</div>`;
  }

  /* ---------- 토스트 ---------- */
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- 등장 애니메이션 ---------- */
  function reveal() {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    $$('.reveal').forEach(el => io.observe(el));
  }

  function init() {
    const h = $('#header'); if (h) h.outerHTML = header();
    const f = $('#footer'); if (f) f.outerHTML = footer();
    bindSearch();
    const hdr = $('#siteHeader');
    const onScroll = () => hdr && hdr.classList.toggle('scrolled', scrollY > 10);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const mb = $('#menuBtn'); if (mb) mb.onclick = () => { const m = $('#mobileMenu'); m.hidden = !m.hidden; mb.classList.toggle('open'); };
    ['#logoutBtn', '#logoutBtn2'].forEach(id => { const b = $(id); if (b) b.onclick = e => { e.preventDefault(); store.set('user', null); toast('로그아웃되었어요'); setTimeout(() => location.reload(), 600); }; });
    reveal();
  }

  window.HOM = { D, $, $$, esc, store, icon, charSVG, ipCard, sectionRow, bindScrollers, searchBar, bindSearch, faqList, toast, init };
  document.addEventListener('DOMContentLoaded', init);
})();
