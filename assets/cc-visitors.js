/* Website visitors, live view (website-visitors.html). Markup hooks come from tools/build_visitors.py.

   The rings mean time on site: a visitor arrives on the outer ring and moves inward as they stay.
     inner  > 15 min   (most engaged, deep navy)
            5–15 min
            1–5 min
     outer  < 1 min    (just arrived, light slate)
   Colours are formal on purpose: one navy-to-slate scale, sources drawn in navy on grey instead of
   each brand's colour; amber (ad) and mint (in a chat) are the only accents.
   Arrivals, departures and new chats are simulated here so the page can be judged live,
   each with its own sound from cc-sounds.js. */
(function () {
  'use strict';

  const root = document.querySelector('[data-ccv]');
  if (!root) return;
  const radarEl = root.querySelector('[data-ccv-radar]');
  const legendEl = root.querySelector('[data-ccv-legend]');
  const sideEl = root.querySelector('[data-ccv-side]');
  const Sound = window.CCSound;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const RINGS = [
    { key: 'r1', label: 'أكثر من 15 دقيقة', long: 'أكثر من 15 دقيقة', min: 900, color: '#0B1B3A', at: 0.36 },
    { key: 'r2', label: '5–15 دقيقة', long: '5–15 دقيقة', min: 300, color: '#2B4470', at: 0.56 },
    { key: 'r3', label: '1–5 دقائق', long: '1–5 دقائق', min: 60, color: '#51698F', at: 0.76 },
    { key: 'r4', label: 'أقل من دقيقة', long: 'أقل من دقيقة', min: 0, color: '#8095B3', at: 0.96 },
  ];
  const ringOf = (sec) => RINGS.findIndex((r) => sec >= r.min);

  const I = {
    vol: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    mute: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    back: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    ad: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    in: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    page: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  };
  const ico = (n, c) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${c || 'ccv-i'}" aria-hidden="true">${I[n]}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const clock = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (sec < 60) return `${s} ث`;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  };
  const words = (sec) => {
    if (sec < 60) return `${sec} ثانية`;
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? `${h} ساعة و${m} دقيقة` : sec % 60 ? `${m} دقيقة و${sec % 60} ثانية` : `${m} دقيقة`;
  };
  const srcName = (v) => v.src.split(' · ').slice(-2)[0];

  // ------------------------------------------------------------------ data
  let visitors = JSON.parse(document.getElementById('ccv-data').textContent).map((v) => ({ ...v }));
  const pool = visitors.slice();
  let filter = 'all';
  let focusRing = -1;
  let soundOn = true;

  const FILTERS = {
    all: () => true,
    new: (v) => !v.back,
    back: (v) => v.back,
    ad: (v) => v.ad,
    chat: (v) => v.chat,
  };

  // ------------------------------------------------------------------ radar skeleton
  radarEl.setAttribute('dir', 'ltr');
  radarEl.innerHTML =
    '<svg class="ccv-bands" viewBox="0 0 200 200" aria-hidden="true">' +
    '<defs><radialGradient id="ccv-glow"><stop offset="0" stop-color="#2B4470" stop-opacity=".07"/><stop offset="1" stop-color="#2B4470" stop-opacity="0"/></radialGradient></defs>' +
    RINGS.slice().reverse().map((r, i) => `<circle cx="100" cy="100" r="${r.at * 100}" class="ccv-band b${3 - i}"/>`).join('') +
    '<circle cx="100" cy="100" r="100" fill="url(#ccv-glow)"/>' +
    RINGS.map((r, i) => `<circle cx="100" cy="100" r="${r.at * 100}" class="ccv-ring" data-ring="${i}" style="stroke:${r.color}"/>`).join('') +
    '</svg>' +
    (reduced ? '' : '<div class="ccv-sweep" aria-hidden="true"></div>') +
    RINGS.map((r, i) => `<button type="button" class="ccv-rlabel" data-ring="${i}" style="--c:${r.color}" title="إبراز زوار ${r.long}">${r.label}<b></b></button>`).join('') +
    `<div class="ccv-core" dir="rtl"><span class="ccv-core-n" data-ccv-online>0</span><span class="ccv-core-t">متصل الآن</span></div>` +
    '<div class="ccv-nodes"></div>' +
    '<div class="ccv-card" role="dialog" aria-label="بيانات الزائر" dir="rtl" hidden></div>';
  const nodesEl = radarEl.querySelector('.ccv-nodes');
  const cardEl = radarEl.querySelector('.ccv-card');
  const labelEls = [...radarEl.querySelectorAll('.ccv-rlabel')];

  legendEl.innerHTML = '<span class="ccv-legend-t">الحلقات حسب مدة الزيارة</span>' +
    RINGS.map((r, i) => `<button type="button" aria-pressed="false" data-ring="${i}"><i style="--c:${r.color}"></i>${r.long}<b></b></button>`).join('') +
    '<span class="ccv-legend-k"><i class="k-ad"></i>حملة إعلانية</span><span class="ccv-legend-k"><i class="k-back"></i>زائر عائد</span><span class="ccv-legend-k"><i class="k-chat"></i>في محادثة</span>';
  const legendBtns = [...legendEl.querySelectorAll('button')];

  let S = 600;
  function size() {
    const box = root.querySelector('.ccv-stage').getBoundingClientRect();
    const legendH = legendEl.getBoundingClientRect().height;
    S = Math.max(380, Math.min(760, Math.floor(Math.min(box.width - 48, box.height - legendH - 40))));
    radarEl.style.width = radarEl.style.height = S + 'px';
    const R = S / 2 - 26;
    labelEls.forEach((el, i) => { el.style.left = S / 2 + 'px'; el.style.top = (S / 2 - RINGS[i].at * R) + 'px'; });
    return R;
  }

  // ------------------------------------------------------------------ nodes
  const nodeOf = new Map();

  function nodeHTML(v) {
    return `<span class="ccv-dot" style="--sb:${v.bg};--sf:${v.fg}"><span class="ccv-glyph">${v.glyph}</span>` +
      `<img class="ccv-flag" alt="" src="https://flagcdn.com/${v.cc}.svg" loading="lazy">` +
      (v.chat ? `<span class="ccv-badge chat" title="في محادثة">${ico('chat')}</span>` : v.back ? `<span class="ccv-badge back" title="زائر عائد">${ico('back')}</span>` : '') +
      `</span><span class="ccv-time" dir="ltr">${clock(v.sec)}</span>`;
  }

  function makeNode(v) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ccv-node';
    el.dataset.id = v.id;
    el.setAttribute('aria-label', `زائر ${v.id} · ${v.country} · ${srcName(v)} · ${words(v.sec)}`);
    el.innerHTML = nodeHTML(v);
    el.addEventListener('mouseenter', () => showCard(v, el));
    el.addEventListener('focus', () => showCard(v, el));
    el.addEventListener('mouseleave', () => hideCardSoon());
    el.addEventListener('blur', () => hideCardSoon());
    el.addEventListener('click', () => { cardEl.hidden = true; openDrawer(v.id); });
    nodesEl.appendChild(el);
    nodeOf.set(v.id, el);
    return el;
  }

  function classes(v, el) {
    el.classList.toggle('is-ad', !!v.ad);
    el.classList.toggle('is-back', !!v.back);
    el.classList.toggle('is-chat', !!v.chat);
  }

  function layout() {
    const R = size();
    const shown = visitors.filter(FILTERS[filter]);
    const byRing = RINGS.map(() => []);
    shown.forEach((v) => byRing[ringOf(v.sec)].push(v));
    const hidden = new Set(visitors.map((v) => v.id));

    byRing.forEach((list, ri) => {
      const r = RINGS[ri].at * R;
      const gap = Math.min(1.6, (labelEls[ri].offsetWidth + 44) / r); // room at the top of each ring for its label
      const span = 2 * Math.PI - gap;
      const cap = Math.max(4, Math.floor((span * r) / 46));
      list.sort((a, b) => a.sec - b.sec);
      const fits = list.slice(0, cap);
      const roomy = fits.length && (span * r) / fits.length >= 64; // enough room to print each timer
      fits.forEach((v, k) => {
        const n = fits.length;
        const theta = -Math.PI / 2 + gap / 2 + span * (k + 0.5) / n;
        const x = S / 2 + r * Math.cos(theta), y = S / 2 + r * Math.sin(theta);
        const el = nodeOf.get(v.id) || makeNode(v);
        classes(v, el);
        el.style.setProperty('--x', x + 'px');
        el.style.setProperty('--y', y + 'px');
        el.classList.toggle('is-dim', focusRing >= 0 && focusRing !== ri);
        el.classList.toggle('no-time', !roomy);
        el.hidden = false;
        hidden.delete(v.id);
      });
      const more = list.length - fits.length;
      labelEls[ri].querySelector('b').textContent = list.length ? (more > 0 ? `${list.length} · +${more} مخفي` : list.length) : '0';
      legendBtns[ri].querySelector('b').textContent = list.length;
    });
    hidden.forEach((id) => { const el = nodeOf.get(id); if (el && !el.classList.contains('is-leaving')) el.hidden = true; });
    counts();
    if (typeof drawMap === 'function' && view === 'map') drawMap();
  }

  // ------------------------------------------------------------------ hover card
  let pinned = null, hideTimer = null;
  function showCard(v, el) {
    clearTimeout(hideTimer);
    const tag = v.chat ? '<span class="ccv-pill chat">في محادثة</span>' : v.ad ? '<span class="ccv-pill ad">حملة إعلانية</span>'
      : v.back ? '<span class="ccv-pill back">زائر عائد</span>' : '<span class="ccv-pill new">زائر جديد</span>';
    cardEl.innerHTML =
      `<header><img alt="" src="https://flagcdn.com/${v.cc}.svg"><span><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${esc(v.country)}</small></span>${tag}</header>` +
      `<dl>` +
      `<div><dt>${ico('page')}الصفحة الحالية</dt><dd>${esc(v.page)}</dd></div>` +
      `<div><dt><span class="ccv-mini" style="--sb:${v.bg};--sf:${v.fg}">${v.glyph}</span>المصدر</dt><dd><bdi>${esc(v.src)}</bdi></dd></div>` +
      `<div><dt>${ico('clock')}مدة الزيارة</dt><dd data-ccv-card-time>${words(v.sec)}</dd></div>` +
      `<div><dt>${ico('layers')}الصفحات المُشاهدة</dt><dd>${v.pages}${v.back ? ' · زيارة متكررة' : ''}</dd></div>` +
      `</dl>` +
      `<footer>${v.chat
        ? `<a class="ccv-btn primary" href="inbox__conversation.html">${ico('chat')}فتح المحادثة</a>`
        : `<button type="button" class="ccv-btn primary" data-ccv-chat="${esc(v.id)}">${ico('chat')}بدء محادثة</button>`}` +
      `<button type="button" class="ccv-btn" data-ccv-open="${esc(v.id)}">عرض التفاصيل</button></footer>`;
    cardEl.hidden = false;
    cardEl.dataset.id = v.id;
    const x = parseFloat(el.style.getPropertyValue('--x')), y = parseFloat(el.style.getPropertyValue('--y'));
    const w = 270, h = cardEl.offsetHeight || 220;
    let left = x + 30, top = y - h / 2;
    if (left + w > S + 120) left = x - 30 - w;
    top = Math.max(-40, Math.min(S - h + 40, top));
    cardEl.style.left = left + 'px';
    cardEl.style.top = top + 'px';
  }
  function hideCardSoon() {
    if (pinned) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { cardEl.hidden = true; }, 160);
  }
  cardEl.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  cardEl.addEventListener('mouseleave', () => hideCardSoon());
  cardEl.addEventListener('click', (e) => {
    const o = e.target.closest('[data-ccv-open]');
    if (o) { cardEl.hidden = true; openDrawer(o.dataset.ccvOpen); return; }
    const b = e.target.closest('[data-ccv-chat]');
    if (b) { startChatWith(b.dataset.ccvChat); showCard(visitors.find((x) => x.id === b.dataset.ccvChat), nodeOf.get(b.dataset.ccvChat)); }
  });

  function startChatWith(id) {
    const v = visitors.find((x) => x.id === id);
    if (!v || v.chat) return;
    v.chat = true;
    const el = nodeOf.get(v.id);
    el.innerHTML = nodeHTML(v);
    classes(v, el);
    feed('chat', v, '— بُدئت محادثة معه');
    counts();
    if (drawerId === id) drawDrawer();
  }

  // ------------------------------------------------------------------ details drawer (click a visitor)
  /* Everything not in the snapshot (journey, device, city, past visits) is made up from the visitor id,
     so the same visitor always shows the same details. */
  const hash = (v, k) => { let h = 2166136261; for (const c of v.id + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.abs(h); };
  const pick = (v, k, list) => list[hash(v, k) % list.length];
  const CITIES = { sa: ['الرياض', 'الرياض', 'الرياض', 'جدة', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'الخبر'], ae: ['دبي', 'دبي', 'أبوظبي', 'الشارقة'],
    eg: ['القاهرة', 'الإسكندرية'], kw: ['مدينة الكويت'], qa: ['الدوحة'], bh: ['المنامة'], jo: ['عمّان'] };
  const PAGES = ['الصفحة الرئيسية', 'من نحن', 'المنتجات المتاحة', 'العروض الحالية', 'الأسعار والباقات', 'طلب خدمة - نموذج الطلب', 'تواصل معنا'];
  const PATHS = { 'الصفحة الرئيسية': '/', 'من نحن': '/about', 'المنتجات المتاحة': '/products', 'العروض الحالية': '/offers',
    'الأسعار والباقات': '/pricing', 'طلب خدمة - نموذج الطلب': '/request', 'تواصل معنا': '/contact' };
  const INVITES = ['مرحباً بك، هل تحتاج إلى مساعدة في اختيار الباقة المناسبة؟', 'لدينا عرض خاص اليوم، هل ترغب في الاطلاع على تفاصيله؟', 'هل تحتاج إلى مساعدة في إكمال طلب الخدمة؟'];

  const cityOf = (v) => pick(v, 'city', CITIES[v.cc] || [v.country]);

  function details(v) {
    const mobile = hash(v, 'dev') % 10 < 7;
    const n = Math.max(1, Math.min(v.pages, 7));
    const journey = [];
    let left = v.sec;
    for (let i = 0; i < n; i++) {
      const page = i === n - 1 ? v.page : PAGES[hash(v, 'p' + i) % PAGES.length];
      const spent = i === n - 1 ? left : Math.max(8, Math.floor(left / (n - i) * (0.5 + (hash(v, 's' + i) % 100) / 100)));
      left = Math.max(0, left - spent);
      journey.push({ page, spent, at: v.sec - (v.sec - left - (i === n - 1 ? 0 : 0)) });
    }
    const parts = v.src.split(' · ');
    return {
      city: cityOf(v),
      device: mobile ? 'جوال' : 'كمبيوتر',
      os: mobile ? pick(v, 'os', ['iOS 18', 'Android 15']) : pick(v, 'os', ['Windows 11', 'macOS 15']),
      browser: mobile ? pick(v, 'br', ['Safari', 'Chrome']) : pick(v, 'br', ['Chrome', 'Edge', 'Safari']),
      screen: mobile ? pick(v, 'sc', ['390×844', '412×915', '430×932']) : pick(v, 'sc', ['1920×1080', '1536×864', '1440×900']),
      ip: `${(hash(v, 'ip1') % 200) + 20}.${hash(v, 'ip2') % 255}.•••.•••`,
      channel: v.ad ? 'إعلان مدفوع' : parts.length > 1 ? parts[0] : v.src === 'دخول مباشر' ? 'دخول مباشر' : 'إحالة',
      campaign: v.ad ? parts[1] : null,
      referrer: parts.length > 2 ? parts[2] : v.ad ? null : v.src === 'دخول مباشر' ? '—' : v.src,
      landing: journey[0].page,
      visits: v.back ? 2 + (hash(v, 'vis') % 4) : 1,
      journey,
    };
  }

  const drawer = document.createElement('aside');
  drawer.className = 'ccv-drawer';
  drawer.setAttribute('aria-label', 'تفاصيل الزائر');
  drawer.hidden = true;
  root.appendChild(drawer);
  let drawerId = null;

  function openDrawer(id) {
    nodeOf.forEach((el) => el.classList.remove('is-sel'));
    drawerId = id;
    const el = nodeOf.get(id);
    if (el) el.classList.add('is-sel');
    drawDrawer();
    drawer.hidden = false;
    if (!root.classList.contains('has-drawer')) { root.classList.add('has-drawer'); layout(); }
    if (popEl && !popEl.hidden) { popEl.hidden = true; popCity = null; }
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    drawer.querySelector('.ccv-dr-x').focus({ preventScroll: true });
  }
  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove('is-open');
    root.classList.remove('has-drawer');
    layout();
    nodeOf.forEach((el) => el.classList.remove('is-sel'));
    const back = nodeOf.get(drawerId);
    drawerId = null;
    setTimeout(() => { if (!drawerId) drawer.hidden = true; }, 220);
    if (back && !back.hidden) back.focus({ preventScroll: true });
  }

  function drawDrawer() {
    const v = visitors.find((x) => x.id === drawerId);
    if (!v) { closeDrawer(); return; }
    const d = details(v);
    const tag = v.chat ? '<span class="ccv-pill chat">في محادثة</span>' : v.ad ? '<span class="ccv-pill ad">حملة إعلانية</span>'
      : v.back ? '<span class="ccv-pill back">زائر عائد</span>' : '<span class="ccv-pill new">زائر جديد</span>';
    const row = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`;
    const local = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: { sa: 'Asia/Riyadh', ae: 'Asia/Dubai', eg: 'Africa/Cairo', kw: 'Asia/Kuwait', qa: 'Asia/Qatar', bh: 'Asia/Bahrain', jo: 'Asia/Amman' }[v.cc] || 'Asia/Riyadh' });
    const ri = ringOf(v.sec);
    drawer.innerHTML =
      '<header class="ccv-dr-h">' +
      `<span class="ccv-dr-av"><span class="ccv-glyph">${v.glyph}</span><img alt="" src="https://flagcdn.com/${v.cc}.svg"></span>` +
      `<span class="ccv-dr-t"><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${esc(d.city)}، ${esc(v.country)} · ${d.device}</small></span>` +
      `<button type="button" class="ccv-ib ccv-dr-x" aria-label="إغلاق التفاصيل" title="إغلاق (Esc)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ccv-i"><path d="M18 6 6 18M6 6l12 12"/></svg></button>` +
      '</header>' +
      '<div class="ccv-dr-b">' +
      `<div class="ccv-dr-now"><span class="ccv-live"></span><span>الصفحة الحالية: <b>${esc(v.page)}</b></span>${tag}</div>` +
      '<div class="ccv-dr-kpis">' +
      `<div><b data-ccv-dr-time dir="ltr">${clock(v.sec)}</b><span>مدة الزيارة</span></div>` +
      `<div><b>${d.journey.length}</b><span>الصفحات</span></div>` +
      `<div><b>${d.visits}</b><span>${d.visits > 1 ? 'زيارات' : 'زيارة'}</span></div>` +
      `<div><b style="color:${RINGS[ri].color}">●</b><span>${RINGS[ri].long}</span></div>` +
      '</div>' +
      '<div class="ccv-dr-acts">' +
      (v.chat ? `<a class="ccv-btn primary" href="inbox__conversation.html">${ico('chat')}فتح المحادثة</a>`
        : `<button type="button" class="ccv-btn primary" data-ccv-dr-chat>${ico('chat')}بدء محادثة</button>`) +
      `<button type="button" class="ccv-btn" data-ccv-dr-invite>${ico('ad')}دعوة إلى المحادثة</button>` +
      '</div>' +
      `<div class="ccv-dr-invite" hidden><p>رسالة تظهر للزائر في نافذة الدردشة:</p>` +
      INVITES.map((t) => `<button type="button" data-ccv-dr-send>${t}</button>`).join('') + '</div>' +

      `<section><h3>${ico('page')}مسار التصفح</h3><ol class="ccv-dr-journey">` +
      d.journey.map((j, i) => `<li class="${i === d.journey.length - 1 ? 'is-now' : ''}"><i></i><span><b>${esc(j.page)}</b><small dir="ltr">${PATHS[j.page] || '/'}</small></span><time dir="ltr">${i === d.journey.length - 1 ? 'الآن' : clock(j.spent)}</time></li>`).join('') +
      '</ol></section>' +

      `<section><h3>${ico('ad')}مصدر الزيارة</h3><dl>` +
      row('القناة', `<span class="ccv-mini">${v.glyph}</span>${esc(d.channel)}`) +
      (d.campaign ? row('الحملة', `<bdi dir="ltr">utm_campaign=${esc(d.campaign)}</bdi>`) : '') +
      (d.referrer ? row('الموقع المُحيل', `<bdi>${esc(d.referrer)}</bdi>`) : '') +
      row('صفحة الدخول', esc(d.landing)) +
      '</dl></section>' +

      `<section><h3>${ico('globe')}الموقع الجغرافي والجهاز</h3>${miniMap(d.city)}<dl>` +
      row('المدينة', `<img class="ccv-dr-flag" alt="" src="https://flagcdn.com/${v.cc}.svg">${esc(d.city)}، ${esc(v.country)}`) +
      (geo.cities[d.city] ? row('الإحداثيات', `<bdi dir="ltr">${geo.cities[d.city][2].toFixed(2)}°N · ${geo.cities[d.city][3].toFixed(2)}°E</bdi><small class="ccv-dr-acc">± 25 كم</small>`) : '') +
      row('الوقت المحلي', `<bdi dir="ltr">${local}</bdi>`) +
      row('الجهاز', `${d.device} · <bdi dir="ltr">${d.os}</bdi>`) +
      row('المتصفح', `<bdi dir="ltr">${d.browser} · ${d.screen}</bdi>`) +
      row('اللغة', 'العربية') +
      row('عنوان IP', `<bdi dir="ltr">${d.ip}</bdi>`) +
      '</dl></section>' +

      `<section><h3>${ico('back')}الزيارات السابقة</h3>` +
      (d.visits > 1
        ? '<ul class="ccv-dr-visits">' + Array.from({ length: d.visits - 1 }, (_, i) => {
            const days = 1 + (hash(v, 'd' + i) % 20) + i * 7;
            return `<li><span>قبل ${days} ${days > 10 ? 'يوماً' : 'أيام'}</span><span>${2 + (hash(v, 'n' + i) % 5)} صفحات · ${3 + (hash(v, 'm' + i) % 9)} دقائق</span></li>`;
          }).join('') + '</ul>'
        : '<p class="ccv-dr-empty">هذه الزيارة الأولى لهذا الزائر.</p>') +
      '</section></div>';
  }

  drawer.addEventListener('click', (e) => {
    if (e.target.closest('.ccv-dr-x')) { closeDrawer(); return; }
    if (e.target.closest('[data-ccv-dr-chat]')) { startChatWith(drawerId); return; }
    if (e.target.closest('[data-ccv-dr-invite]')) { const box = drawer.querySelector('.ccv-dr-invite'); box.hidden = !box.hidden; return; }
    const send = e.target.closest('[data-ccv-dr-send]');
    if (send) {
      const v = visitors.find((x) => x.id === drawerId);
      const box = drawer.querySelector('.ccv-dr-invite');
      box.innerHTML = `<p class="ccv-dr-sent">${ico('chat')}أُرسلت الدعوة، وستظهر للزائر فوراً.</p>`;
      if (v) feed('chat', v, '— أُرسلت إليه دعوة للمحادثة');
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cardEl.hidden = true; closeDrawer(); } });
  document.addEventListener('pointerdown', (e) => {
    if (pinned && !e.target.closest('.ccv-card, .ccv-node')) { pinned = null; cardEl.hidden = true; }
  });

  // ------------------------------------------------------------------ side panel
  sideEl.innerHTML =
    '<header class="ccv-side-h"><b><span class="ccv-live"></span>النشاط المباشر</b>' +
    '<button type="button" class="ccv-snd" data-ccv-sound aria-pressed="true"></button></header>' +
    '<div class="ccv-stats">' +
    `<div><span>${ico('users')}متصلون</span><b data-ccv-stat="online">0</b></div>` +
    `<div><span>${ico('chat')}في محادثة</span><b data-ccv-stat="chat">0</b></div>` +
    `<div><span>${ico('ad')}من الحملات</span><b data-ccv-stat="ad">0</b></div>` +
    `<div><span>${ico('clock')}متوسط مدة الزيارة</span><b data-ccv-stat="avg" dir="ltr">0</b></div>` +
    '</div>' +
    '<section class="ccv-block"><h3>مصادر الزيارات</h3><ul class="ccv-sources" data-ccv-sources></ul></section>' +
    '<section class="ccv-block"><h3>أبرز المدن <small>(تقريبية)</small></h3><ul class="ccv-sources" data-ccv-cities-top></ul></section>' +
    '<section class="ccv-block ccv-feed-b"><h3>سجل الأحداث</h3><ol class="ccv-feed" data-ccv-feed aria-live="polite"></ol></section>';
  const feedEl = sideEl.querySelector('[data-ccv-feed]');
  const sndBtn = sideEl.querySelector('[data-ccv-sound]');
  const toolbarSnd = document.querySelector('button[aria-label="صوت وصول زائر"]');

  function soundUI() {
    const blocked = Sound && !Sound.unlocked();
    const muted = !soundOn || (Sound && Sound.prefs().muted);
    sndBtn.classList.toggle('is-off', muted);
    sndBtn.classList.toggle('is-blocked', !muted && blocked);
    sndBtn.setAttribute('aria-pressed', String(!muted));
    sndBtn.innerHTML = muted ? `${ico('mute')}التنبيهات الصوتية متوقفة`
      : blocked ? `${ico('mute')}تفعيل التنبيهات الصوتية` : `${ico('vol')}التنبيهات الصوتية مفعّلة`;
    sndBtn.title = muted ? 'تشغيل التنبيهات الصوتية' : 'إيقاف التنبيهات الصوتية';
    if (toolbarSnd) {
      toolbarSnd.setAttribute('aria-pressed', String(!muted));
      toolbarSnd.title = muted ? 'تشغيل التنبيهات الصوتية' : 'إيقاف التنبيهات الصوتية';
      toolbarSnd.classList.toggle('ccv-tb-off', muted);
    }
  }
  function toggleSound() {
    if (Sound && !Sound.unlocked() && soundOn) { Sound.preview('breeze'); return; } // the click itself unlocks audio
    soundOn = !soundOn;
    if (soundOn && Sound) Sound.preview(Sound.toneOf('visitor_arrived'));
    soundUI();
  }
  sndBtn.addEventListener('click', toggleSound);
  if (toolbarSnd) toolbarSnd.addEventListener('click', (e) => { e.preventDefault(); toggleSound(); });
  if (Sound) Sound.onChange(soundUI);
  soundUI();

  const KIND = {
    in: { icon: 'in', cls: 'in' },
    out: { icon: 'out', cls: 'out' },
    chat: { icon: 'chat', cls: 'chat' },
    ad: { icon: 'ad', cls: 'ad' },
    back: { icon: 'back', cls: 'back' },
  };
  const now = () => new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });

  function feed(kind, v, verb, when) {
    const k = KIND[kind];
    const li = document.createElement('li');
    li.className = 'ccv-ev ' + k.cls + (when ? '' : ' is-new');
    li.innerHTML = `<span class="ccv-ev-i">${ico(k.icon)}</span><span class="ccv-ev-t"><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b> ${verb}` +
      `<small><img alt="" src="https://flagcdn.com/${v.cc}.svg"><bdi>${esc(srcName(v))}</bdi> · ${esc(v.page)}</small></span><time>${when || now()}</time>`;
    li.addEventListener('mouseenter', () => { const el = nodeOf.get(v.id); if (el && !el.hidden) el.classList.add('is-hl'); });
    li.addEventListener('mouseleave', () => { const el = nodeOf.get(v.id); if (el) el.classList.remove('is-hl'); });
    feedEl.prepend(li);
    if (!when && !panelOpen && panelDot) panelDot.hidden = false;
    while (feedEl.children.length > 40) feedEl.lastElementChild.remove();
  }

  function counts() {
    const n = visitors.length;
    const set = (sel, val) => document.querySelectorAll(sel).forEach((el) => { el.textContent = val; });
    set('[data-ccv-online]', n);
    set('[data-ccv-stat="online"]', n);
    set('[data-ccv-stat="chat"]', visitors.filter((v) => v.chat).length);
    set('[data-ccv-stat="ad"]', visitors.filter((v) => v.ad).length);
    const avg = Math.round(visitors.reduce((a, v) => a + v.sec, 0) / Math.max(1, n));
    set('[data-ccv-stat="avg"]', clock(avg));

    // The page's segment chips: «الكل (46)» etc.
    Object.keys(FILTERS).forEach((k) => set(`[data-count="${k}"]`, visitors.filter(FILTERS[k]).length));

    const srcs = {};
    visitors.forEach((v) => {
      const k = srcName(v);
      srcs[k] = srcs[k] || { n: 0, v };
      srcs[k].n += 1;
    });
    const top = Object.entries(srcs).sort((a, b) => b[1].n - a[1].n).slice(0, 6);
    const max = top.length ? top[0][1].n : 1;
    sideEl.querySelector('[data-ccv-sources]').innerHTML = top.map(([name, { n: c, v }]) =>
      `<li><span class="ccv-mini" style="--sb:${v.bg};--sf:${v.fg}">${v.glyph}</span><span class="ccv-src-n">${esc(name)}</span>` +
      `<span class="ccv-meter"><i style="width:${Math.round((c / max) * 100)}%"></i></span><b>${c}</b></li>`).join('');
    const cities = {};
    visitors.forEach((v) => { const k = cityOf(v); cities[k] = (cities[k] || 0) + 1; });
    const topC = Object.entries(cities).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxC = topC.length ? topC[0][1] : 1;
    sideEl.querySelector('[data-ccv-cities-top]').innerHTML = topC.map(([name, c]) =>
      `<li><span class="ccv-mini">${ico('globe')}</span><span class="ccv-src-n">${esc(name)}</span>` +
      `<span class="ccv-meter"><i style="width:${Math.round((c / maxC) * 100)}%"></i></span><b>${c}</b></li>`).join('');
  }

  // ------------------------------------------------------------------ chips + legend
  const chips = [...document.querySelectorAll('.ccv-filters [data-filter]')];
  chips.forEach((c) => c.addEventListener('click', () => {
    filter = c.dataset.filter;
    chips.forEach((x) => x.setAttribute('aria-selected', String(x === c)));
    layout();
  }));

  // ---- header: activity panel toggle (closed by default, so the radar gets the whole page)
  const panelBtn = document.querySelector('[data-ccv-panel]');
  const panelDot = panelBtn && panelBtn.querySelector('.ccv-ib-dot');
  let panelOpen = false;
  try { panelOpen = localStorage.getItem('ccv.panel') === '1'; } catch (e) { /* ignore */ }
  function setPanel(open) {
    panelOpen = open;
    root.classList.toggle('has-side', open);
    sideEl.hidden = !open;
    if (panelBtn) panelBtn.setAttribute('aria-pressed', String(open));
    if (open && panelDot) panelDot.hidden = true;
    try { localStorage.setItem('ccv.panel', open ? '1' : '0'); } catch (e) { /* ignore */ }
    layout();
  }
  if (panelBtn) panelBtn.addEventListener('click', () => setPanel(!panelOpen));

  // ---- header: «خيارات» menu (display options + links to settings)
  const moreBtn = document.querySelector('.ccv-more > button');
  const moreMenu = document.querySelector('.ccv-more > .ccv-menu');
  const setMenu = (open) => { moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open)); };
  if (moreBtn) {
    moreBtn.addEventListener('click', () => setMenu(moreMenu.hidden));
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ccv-more')) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    let opts = {};
    try { opts = JSON.parse(localStorage.getItem('ccv.opts') || '{}'); } catch (e) { /* ignore */ }
    moreMenu.querySelectorAll('[data-ccv-opt]').forEach((box) => {
      const k = box.dataset.ccvOpt;
      if (k in opts) box.checked = opts[k];
      const apply = () => root.classList.toggle('hide-' + k, !box.checked);
      apply();
      box.addEventListener('change', () => {
        apply();
        opts[k] = box.checked;
        try { localStorage.setItem('ccv.opts', JSON.stringify(opts)); } catch (e) { /* ignore */ }
      });
    });
  }

  function setFocus(i) {
    focusRing = focusRing === i ? -1 : i;
    legendBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === focusRing)));
    labelEls.forEach((b, k) => b.classList.toggle('is-on', k === focusRing));
    radarEl.querySelectorAll('.ccv-ring').forEach((c, k) => c.classList.toggle('is-on', k === focusRing));
    layout();
  }
  legendBtns.forEach((b) => b.addEventListener('click', () => setFocus(+b.dataset.ring)));
  labelEls.forEach((b) => b.addEventListener('click', () => setFocus(+b.dataset.ring)));


  // ------------------------------------------------------------------ map view (visitors by city)
  /* Country outlines: Natural Earth 1:110m (public domain), projected by tools/build_visitors.py.
     A visitor's city is approximate (from the IP address), so the map says so and shows cities only. */
  const geo = JSON.parse(document.getElementById('ccv-geo').textContent);
  const mapEl = root.querySelector('[data-ccv-map]');
  const viewBtns = [...root.querySelectorAll('.ccv-views [data-view]')];
  const GCC = { SAU: 1, ARE: 1, QAT: 1, KWT: 1, BHR: 1, OMN: 1 };
  // Nudges (map units) pull apart cities that sit almost on top of each other; side = where the label goes.
  const PLACE = {
    'الرياض': [0, 0, 'e'], 'جدة': [-7, 3, 'w'], 'مكة المكرمة': [7, -3, 'e'], 'المدينة المنورة': [0, 0, 'w'],
    'الدمام': [-7, -6, 'w'], 'الخبر': [-7, 6, 'w'], 'المنامة': [6, -2, 'e'], 'الدوحة': [3, 4, 'e'],
    'دبي': [4, 3, 'e'], 'الشارقة': [5, -8, 'e'], 'أبوظبي': [0, 3, 's'], 'مدينة الكويت': [0, 0, 'e'],
    'القاهرة': [0, 0, 'e'], 'الإسكندرية': [0, 0, 'e'], 'عمّان': [0, 0, 'e'],
  };
  const CROWD_SAFE = { 'الرياض': 1, 'جدة': 1, 'المدينة المنورة': 1, 'مدينة الكويت': 1, 'القاهرة': 1, 'الإسكندرية': 1, 'عمّان': 1 };
  const countryPaths = geo.countries.map((c) => `<path d="${c.d}" class="${c.id === 'SAU' ? 'is-home' : GCC[c.id] ? 'is-gcc' : ''}"/>`).join('');

  function miniMap(city) {
    const pt = geo.cities[city];
    if (!pt) return '';
    const w = 220, h = 120;
    const x0 = Math.max(0, Math.min(geo.w - w, pt[0] - w / 2)), y0 = Math.max(0, Math.min(geo.h - h, pt[1] - h / 2));
    return `<div class="ccv-dr-map"><svg viewBox="${x0} ${y0} ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${countryPaths}</svg>` +
      `<span class="ccv-dr-pin" style="left:${((pt[0] - x0) / w) * 100}%;top:${((pt[1] - y0) / h) * 100}%"></span>` +
      `<small>${ico('globe')}موقع تقريبي وفق عنوان IP، على مستوى المدينة</small></div>`;
  }

  // Zoom: the SVG viewBox moves; markers and labels are HTML placed in % of the view, so they stay crisp.
  const provincePaths = (geo.provinces || []).map((p) => `<path d="${p.d}"/>`).join('');
  mapEl.innerHTML =
    '<div class="ccv-map-box">' +
    `<svg class="ccv-map-svg" viewBox="0 0 ${geo.w} ${geo.h}" aria-hidden="true"><g class="ccv-map-land">${countryPaths}</g>` +
    `<g class="ccv-map-prov">${provincePaths}</g><g class="ccv-map-acc" data-ccv-acc></g></svg>` +
    '<div class="ccv-map-labels" data-ccv-labels></div>' +
    '<div class="ccv-cities" data-ccv-cities></div>' +
    '<div class="ccv-zoom" role="group" aria-label="التكبير">' +
    '<button type="button" data-zoom="in" aria-label="تكبير" title="تكبير">+</button>' +
    '<button type="button" data-zoom="out" aria-label="تصغير" title="تصغير">−</button>' +
    '<button type="button" data-zoom="reset" aria-label="عرض المنطقة كاملة" title="عرض المنطقة كاملة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ccv-i"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></button></div>' +
    '<div class="ccv-coords" data-ccv-coords dir="ltr" hidden></div>' +
    '<div class="ccv-zoom-hint" data-ccv-hint>مرّر عجلة الفأرة للتكبير، واسحب للتنقل</div>' +
    '<div class="ccv-city-pop" role="dialog" dir="rtl" hidden></div></div>' +
    '<div class="ccv-map-foot"><span class="ccv-map-k"><i style="--s:10px"></i><i style="--s:16px"></i><i style="--s:24px"></i>حجم الدائرة يمثل عدد الزوار</span>' +
    `<span class="ccv-map-k">${ico('globe')}الموقع تقريبي وفق عنوان IP</span><span class="ccv-map-top" data-ccv-maptop></span></div>`;
  const citiesEl = mapEl.querySelector('[data-ccv-cities]');
  const labelsEl = mapEl.querySelector('[data-ccv-labels]');
  const accEl = mapEl.querySelector('[data-ccv-acc]');
  const coordsEl = mapEl.querySelector('[data-ccv-coords]');
  const popEl = mapEl.querySelector('.ccv-city-pop');
  const mapBox = mapEl.querySelector('.ccv-map-box');
  const mapSvg = mapEl.querySelector('.ccv-map-svg');
  let view = 'radar';
  try { view = localStorage.getItem('ccv.view') === 'map' ? 'map' : 'radar'; } catch (e) { /* ignore */ }
  let popCity = null;
  const vb = { x: 0, y: 0, w: geo.w, h: geo.h };
  const zoom = () => geo.w / vb.w;
  const ACC_KM = 25; // typical accuracy radius of city-level IP location
  const accUnits = (ACC_KM / 111) * geo.proj.k;

  const fmtCoord = (lat, lon) => `<bdi dir="ltr">${Math.abs(lat).toFixed(2)}°</bdi> ${lat >= 0 ? 'شمالاً' : 'جنوباً'} · <bdi dir="ltr">${Math.abs(lon).toFixed(2)}°</bdi> ${lon >= 0 ? 'شرقاً' : 'غرباً'}`;
  const toLatLon = (x, y) => [geo.proj.lat1 - y / geo.proj.k, x / (geo.proj.k * geo.proj.c) + geo.proj.lon0];
  const pct = (x, y) => [((x - vb.x) / vb.w) * 100, ((y - vb.y) / vb.h) * 100];
  const visible = (x, y, m) => x > vb.x - m && x < vb.x + vb.w + m && y > vb.y - m && y < vb.y + vb.h + m;

  function clampView() {
    vb.w = Math.max(geo.w / 10, Math.min(geo.w, vb.w));
    vb.h = vb.w * geo.h / geo.w;
    vb.x = Math.max(0, Math.min(geo.w - vb.w, vb.x));
    vb.y = Math.max(0, Math.min(geo.h - vb.h, vb.y));
  }
  /** Zoom by `f` keeping the map point under (fx, fy) — fractions of the box — where it is. */
  function zoomAt(f, fx = 0.5, fy = 0.5) {
    const px = vb.x + fx * vb.w, py = vb.y + fy * vb.h;
    vb.w /= f;
    vb.h = vb.w * geo.h / geo.w;
    vb.x = px - fx * vb.w;
    vb.y = py - fy * vb.h;
    clampView();
    popCity = null; popEl.hidden = true;
    mapBox.querySelector('[data-ccv-hint]').hidden = true;
    drawMap();
  }

  function byCity() {
    const groups = {};
    visitors.filter(FILTERS[filter]).forEach((v) => { const c = cityOf(v); (groups[c] = groups[c] || []).push(v); });
    return groups;
  }

  function drawMap() {
    if (view !== 'map') return;
    const box = root.querySelector('.ccv-stage').getBoundingClientRect();
    const foot = mapEl.querySelector('.ccv-map-foot').getBoundingClientRect().height;
    const pad = root.classList.contains('has-drawer') && window.innerWidth > 1100 ? 420 : 0;
    const avW = box.width - 48 - pad, avH = box.height - foot - 110;
    const w = Math.max(320, Math.min(avW, avH * geo.w / geo.h));
    mapBox.style.width = w + 'px';
    mapBox.style.height = (w * geo.h / geo.w) + 'px';
    mapSvg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const z = zoom();
    const pxPerUnit = w / vb.w;
    mapBox.dataset.z = z >= 3 ? 'near' : z >= 1.8 ? 'mid' : 'far';
    mapBox.querySelector('[data-zoom="in"]').disabled = z >= 9.9;
    mapBox.querySelector('[data-zoom="out"]').disabled = z <= 1.01;

    // Labels: countries always; Saudi regions from 1.8×; reference cities from 2.2×.
    const labels = [];
    geo.countries.filter((c) => c.lx && c.name && (z >= 1.8 ? c.id !== 'SAU' : !['KWT', 'QAT', 'ARE', 'BHR'].includes(c.id))).forEach((c) => {
      if (!visible(c.lx, c.ly, 0)) return;
      const [l, t] = pct(c.lx, c.ly);
      labels.push(`<span class="ccv-ml country${c.id === 'SAU' ? ' is-home' : ''}" style="left:${l}%;top:${t}%">${c.name}</span>`);
    });
    if (z >= 1.8) (geo.provinces || []).forEach((p) => {
      if (!visible(p.lx, p.ly, 0)) return;
      const [l, t] = pct(p.lx, p.ly);
      labels.push(`<span class="ccv-ml prov" style="left:${l}%;top:${t}%">${p.name}</span>`);
    });
    if (z >= 2.2) (geo.refs || []).forEach(([name, x, y]) => {
      if (!visible(x, y, 0)) return;
      const [l, t] = pct(x, y);
      labels.push(`<span class="ccv-ml ref" style="left:${l}%;top:${t}%"><i></i>${name}</span>`);
    });
    labelsEl.innerHTML = labels.join('');

    const groups = byCity();
    const max = Math.max(1, ...Object.values(groups).map((g) => g.length));
    const ringPx = (n) => Math.max(38, (n * 36) / (2 * Math.PI)); // room for n pins of 30px around the city
    const k = Math.max(0, 1 - (z - 1) / 1.5); // nudges fade out as you zoom in
    const placed = Object.entries(groups).map(([city, list]) => {
      const pt = geo.cities[city];
      if (!pt) return null;
      const [dx, dy, side] = PLACE[city] || [0, 0, 'e'];
      const x = pt[0] + dx * k, y = pt[1] + dy * k;
      return { city, list, pt, side, x, y, sx: (x - vb.x) * pxPerUnit, sy: (y - vb.y) * pxPerUnit };
    }).filter(Boolean);
    // Close up, a city opens into one pin per visitor, unless another city is too close for both rings.
    placed.forEach((c) => {
      c.near = z >= 3 && placed.every((o) => o === c || Math.hypot(o.sx - c.sx, o.sy - c.sy) > ringPx(c.list.length) + ringPx(o.list.length) + 24);
    });
    let acc = '';
    citiesEl.innerHTML = placed.sort((a, b) => a.list.length - b.list.length).map(({ city, list, pt, side, x, y, near }) => {
      if (!visible(x, y, 120 / pxPerUnit)) return '';
      const [l, t] = pct(x, y);
      const chat = list.some((v) => v.chat);
      const open = popCity === city ? ' is-open' : '';
      if (!near) {
        const size = Math.round(12 + Math.sqrt(list.length / max) * 30);
        const quiet = w < 820 && z < 1.5 && list.length < 2 && !CROWD_SAFE[city];
        return `<button type="button" class="ccv-city side-${side}${chat ? ' has-chat' : ''}${quiet ? ' no-label' : ''}${open}" data-city="${city}" ` +
          `style="left:${l}%;top:${t}%;--s:${size}px" aria-label="${city}: ${list.length} زائر">` +
          `<i class="ccv-city-dot"></i><span class="ccv-city-l">${city}<b>${list.length}</b></span></button>`;
      }
      // The accuracy ring is the real area the visitors are in; the pins are only spread out to be clickable.
      acc += `<circle cx="${pt[0]}" cy="${pt[1]}" r="${accUnits}"/>`;
      const rPx = list.length === 1 ? 0 : ringPx(list.length);
      const people = list.slice().sort((a, b) => b.sec - a.sec).map((v, i) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / list.length;
        const ox = Math.cos(ang) * rPx, oy = list.length === 1 ? -34 : Math.sin(ang) * rPx;
        const st = v.chat ? ' is-chat' : v.ad ? ' is-ad' : '';
        return `<button type="button" class="ccv-pin${st}" data-ccv-open="${esc(v.id)}" style="--ox:${ox}px;--oy:${oy}px" ` +
          `title="زائر #${esc(v.id)} · ${esc(v.page)} · ${clock(v.sec)}"><span class="ccv-glyph">${v.glyph}</span></button>`;
      }).join('');
      return `<div class="ccv-city-near${open}" style="left:${l}%;top:${t}%;--lab:${Math.max(18, rPx + 22)}px">${people}` +
        `<button type="button" class="ccv-city-c" data-city="${city}" aria-label="${city}: ${list.length} زائر"><i></i>` +
        `<span><b>${city}</b> ${list.length} زائر<small dir="ltr">${pt[2].toFixed(2)}°N · ${pt[3].toFixed(2)}°E</small></span></button></div>`;
    }).join('');
    accEl.innerHTML = acc;
    const top = Object.entries(groups).sort((a, b) => b[1].length - a[1].length).slice(0, 3);
    mapEl.querySelector('[data-ccv-maptop]').innerHTML = top.length ? 'الأعلى: ' + top.map(([c, l]) => `<b>${c}</b> ${l.length}`).join(' · ') : '';
    if (popCity) drawPop();
  }

  // Zoom and pan: wheel, double-click, buttons, drag.
  mapBox.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = mapBox.getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.25 : 0.8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }, { passive: false });
  mapBox.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, .ccv-city-pop')) return;
    const r = mapBox.getBoundingClientRect();
    zoomAt(1.8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  mapBox.querySelector('.ccv-zoom').addEventListener('click', (e) => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    if (b.dataset.zoom === 'reset') { Object.assign(vb, { x: 0, y: 0, w: geo.w, h: geo.h }); popCity = null; popEl.hidden = true; drawMap(); }
    else zoomAt(b.dataset.zoom === 'in' ? 1.6 : 1 / 1.6);
  });
  let drag = null, dragged = false;
  mapBox.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button, .ccv-city-pop')) return;
    drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y };
    dragged = false;
    mapBox.setPointerCapture(e.pointerId);
  });
  mapBox.addEventListener('pointermove', (e) => {
    const r = mapBox.getBoundingClientRect();
    const [lat, lon] = toLatLon(vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.y + ((e.clientY - r.top) / r.height) * vb.h);
    coordsEl.hidden = false;
    coordsEl.textContent = `${lat.toFixed(3)}°N  ${lon.toFixed(3)}°E`;
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) { dragged = true; mapBox.classList.add('is-dragging'); }
    vb.x = drag.vx - (dx / r.width) * vb.w;
    vb.y = drag.vy - (dy / r.height) * vb.h;
    clampView();
    if (dragged) { popCity = null; popEl.hidden = true; drawMap(); }
  });
  const endDrag = () => { drag = null; mapBox.classList.remove('is-dragging'); };
  mapBox.addEventListener('pointerup', endDrag);
  mapBox.addEventListener('pointercancel', endDrag);
  mapBox.addEventListener('pointerleave', () => { coordsEl.hidden = true; });

  function drawPop() {
    const list = (byCity()[popCity] || []).slice().sort((a, b) => b.sec - a.sec);
    const btn = citiesEl.querySelector(`[data-city="${popCity}"]`);
    if (!list.length || !btn) { popEl.hidden = true; popCity = null; return; }
    const cpt = geo.cities[popCity];
    popEl.innerHTML = `<header><span class="ccv-pop-h"><b>${popCity}</b><small>${list.length} ${list.length > 2 && list.length < 11 ? 'زوار' : 'زائر'}` +
      `${cpt ? ` · ${fmtCoord(cpt[2], cpt[3])} · دقة تقريبية ± ${ACC_KM} كم` : ''}</small></span>` +
      '<button type="button" class="ccv-ib" data-ccv-popx aria-label="إغلاق"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ccv-i"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header><ul>' +
      list.map((v) => `<li><button type="button" data-ccv-open="${esc(v.id)}"><span class="ccv-mini">${v.glyph}</span>` +
        `<span class="ccv-pop-t"><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${esc(v.page)}</small></span>` +
        `${v.chat ? '<em class="chat">في محادثة</em>' : v.ad ? '<em class="ad">حملة</em>' : v.back ? '<em class="back">عائد</em>' : ''}` +
        `<time dir="ltr">${clock(v.sec)}</time></button></li>`).join('') + '</ul>';
    popEl.hidden = false;
    const bx = mapBox.getBoundingClientRect(), r = btn.getBoundingClientRect();
    let left = r.left - bx.left + r.width / 2 + 18, top = r.top - bx.top - 20;
    if (left + 280 > bx.width) left = r.left - bx.left - 280 - 4;
    popEl.style.left = Math.max(0, left) + 'px';
    popEl.style.top = Math.max(0, Math.min(bx.height - popEl.offsetHeight, top)) + 'px';
  }

  citiesEl.addEventListener('click', (e) => {
    if (dragged) { dragged = false; return; }
    const pin = e.target.closest('[data-ccv-open]');
    if (pin) { openDrawer(pin.dataset.ccvOpen); return; }
    const c = e.target.closest('[data-city]');
    if (!c) return;
    popCity = popCity === c.dataset.city ? null : c.dataset.city;
    if (!popCity) popEl.hidden = true;
    drawMap();
  });
  popEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-ccv-popx]')) { popCity = null; popEl.hidden = true; drawMap(); return; }
    const o = e.target.closest('[data-ccv-open]');
    if (o) openDrawer(o.dataset.ccvOpen);
  });

  function pingCity(v) {
    if (view !== 'map' || reduced) return;
    const el = citiesEl.querySelector(`[data-city="${cityOf(v)}"]`);
    if (!el) return;
    el.classList.remove('is-ping'); void el.offsetWidth; el.classList.add('is-ping');
  }

  function setView(v) {
    view = v;
    try { localStorage.setItem('ccv.view', v); } catch (e) { /* ignore */ }
    viewBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
    radarEl.hidden = v !== 'radar';
    legendEl.hidden = v !== 'radar';
    mapEl.hidden = v !== 'map';
    cardEl.hidden = true;
    if (v === 'radar') layout(); else drawMap();
  }
  viewBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  // ------------------------------------------------------------------ live simulation
  let seq = 0;
  function arrive() {
    const base = pool[Math.floor(Math.random() * pool.length)];
    const v = { ...base, id: String(100000 + Math.floor(Math.random() * 899999)), sec: 1, chat: false,
      back: Math.random() < 0.3, pages: 1 };
    visitors.push(v);
    const el = makeNode(v);
    classes(v, el);
    el.classList.add('is-arriving');
    layout();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-arriving')));
    ripple(el);
    pingCity(v);
    const ev = v.ad ? 'visitor_campaign' : v.back ? 'visitor_returned' : 'visitor_arrived';
    feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'دخل عبر حملة إعلانية' : v.back ? 'عاد إلى الموقع' : 'دخل الموقع');
    if (soundOn && Sound) Sound.play(ev);
  }

  function leave() {
    const candidates = visitors.filter((v) => !v.chat);
    const v = candidates[Math.floor(Math.random() * candidates.length)];
    if (!v) return;
    visitors = visitors.filter((x) => x !== v);
    const el = nodeOf.get(v.id);
    if (cardEl.dataset.id === v.id) cardEl.hidden = true;
    if (drawerId === v.id) {
      const now = drawer.querySelector('.ccv-dr-now');
      if (now) now.innerHTML = '<span class="ccv-dr-gone">غادر الزائر الموقع</span>';
      drawer.querySelector('[data-ccv-dr-chat]')?.setAttribute('disabled', '');
    }
    feed('out', v, 'غادر الموقع');
    if (soundOn && Sound) Sound.play('visitor_left');
    if (el) {
      el.classList.add('is-leaving');
      setTimeout(() => { el.remove(); nodeOf.delete(v.id); }, 600);
    }
    layout();
  }

  function startChat() {
    const v = visitors.filter((x) => !x.chat && x.sec > 60)[0 + Math.floor(Math.random() * 5)];
    if (!v) return;
    v.chat = true;
    const el = nodeOf.get(v.id);
    if (el) { el.innerHTML = nodeHTML(v); classes(v, el); ripple(el, 'chat'); }
    feed('chat', v, 'بدأ محادثة جديدة');
    if (soundOn && Sound) Sound.play('webchat_new');
    counts();
  }

  function ripple(el, kind) {
    if (reduced || el.hidden) return;
    const r = document.createElement('span');
    r.className = 'ccv-ripple' + (kind ? ' ' + kind : '');
    r.style.setProperty('--x', el.style.getPropertyValue('--x'));
    r.style.setProperty('--y', el.style.getPropertyValue('--y'));
    nodesEl.appendChild(r);
    setTimeout(() => r.remove(), 1500);
  }

  function tick() {
    let moved = false;
    visitors.forEach((v) => {
      const before = ringOf(v.sec);
      v.sec += 1;
      if (ringOf(v.sec) !== before) moved = true;
      const el = nodeOf.get(v.id);
      const t = el && el.querySelector('.ccv-time');
      if (t) t.textContent = clock(v.sec);
    });
    const open = cardEl.hidden ? null : visitors.find((v) => v.id === cardEl.dataset.id);
    if (open) { const t = cardEl.querySelector('[data-ccv-card-time]'); if (t) t.textContent = words(open.sec); }
    if (drawerId) { const v = visitors.find((x) => x.id === drawerId); const t = drawer.querySelector('[data-ccv-dr-time]'); if (v && t) t.textContent = clock(v.sec); }
    if (moved) layout();
    if (++seq % 5 === 0) {
      const avg = Math.round(visitors.reduce((a, v) => a + v.sec, 0) / Math.max(1, visitors.length));
      sideEl.querySelector('[data-ccv-stat="avg"]').textContent = clock(avg);
    }
  }

  function schedule() {
    setTimeout(() => {
      if (!document.hidden) {
        const r = Math.random();
        if (r < 0.12) startChat();
        else if (r < 0.45 && visitors.length > 38) leave();
        else if (visitors.length < 56) arrive(); else leave();
      }
      schedule();
    }, 6000 + Math.random() * 6000);
  }

  // ------------------------------------------------------------------ start
  visitors.forEach((v) => makeNode(v));
  setPanel(panelOpen);
  if (view === 'map') setView('map');
  // A few past events so the panel is not empty on first look.
  const recent = visitors.slice().sort((a, b) => a.sec - b.sec).slice(0, 6).reverse();
  recent.forEach((v) => feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'دخل عبر حملة إعلانية' : v.back ? 'عاد إلى الموقع' : 'دخل الموقع',
    new Date(Date.now() - v.sec * 1000).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })));
  setInterval(tick, 1000);
  setTimeout(arrive, 3500);
  schedule();
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
})();
