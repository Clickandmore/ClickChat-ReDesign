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
    { key: 'r1', label: 'أكثر من 15 د', long: 'أكثر من 15 دقيقة', min: 900, color: '#0B1B3A', at: 0.36 },
    { key: 'r2', label: '5–15 د', long: '5–15 دقيقة', min: 300, color: '#2B4470', at: 0.56 },
    { key: 'r3', label: '1–5 د', long: '1–5 دقائق', min: 60, color: '#51698F', at: 0.76 },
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
    return h ? `${h} س ${m} د` : sec % 60 ? `${m} د ${sec % 60} ث` : `${m} د`;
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

  legendEl.innerHTML = '<span class="ccv-legend-t">الحلقات حسب مدة البقاء في الموقع</span>' +
    RINGS.map((r, i) => `<button type="button" aria-pressed="false" data-ring="${i}"><i style="--c:${r.color}"></i>${r.long}<b></b></button>`).join('') +
    '<span class="ccv-legend-k"><i class="k-ad"></i>من إعلان</span><span class="ccv-legend-k"><i class="k-back"></i>عائد</span><span class="ccv-legend-k"><i class="k-chat"></i>في محادثة</span>';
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
    el.addEventListener('click', () => { pinned = pinned === v.id ? null : v.id; showCard(v, el); });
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
  }

  // ------------------------------------------------------------------ hover card
  let pinned = null, hideTimer = null;
  function showCard(v, el) {
    clearTimeout(hideTimer);
    const tag = v.chat ? '<span class="ccv-pill chat">في محادثة</span>' : v.ad ? '<span class="ccv-pill ad">من إعلان</span>'
      : v.back ? '<span class="ccv-pill back">عائد</span>' : '<span class="ccv-pill new">زائر جديد</span>';
    cardEl.innerHTML =
      `<header><img alt="" src="https://flagcdn.com/${v.cc}.svg"><span><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${esc(v.country)}</small></span>${tag}</header>` +
      `<dl>` +
      `<div><dt>${ico('page')}الصفحة الآن</dt><dd>${esc(v.page)}</dd></div>` +
      `<div><dt><span class="ccv-mini" style="--sb:${v.bg};--sf:${v.fg}">${v.glyph}</span>المصدر</dt><dd><bdi>${esc(v.src)}</bdi></dd></div>` +
      `<div><dt>${ico('clock')}في الموقع منذ</dt><dd data-ccv-card-time>${words(v.sec)}</dd></div>` +
      `<div><dt>${ico('layers')}الصفحات</dt><dd>${v.pages} صفحات${v.back ? ' · الزيارة الثانية' : ''}</dd></div>` +
      `</dl>` +
      `<footer>${v.chat
        ? `<a class="ccv-btn primary" href="inbox__conversation.html">${ico('chat')}فتح المحادثة</a>`
        : `<button type="button" class="ccv-btn primary" data-ccv-chat="${esc(v.id)}">${ico('chat')}بدء محادثة</button>`}` +
      `<button type="button" class="ccv-btn" data-ccv-close>إغلاق</button></footer>`;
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
    if (e.target.closest('[data-ccv-close]')) { pinned = null; cardEl.hidden = true; return; }
    const b = e.target.closest('[data-ccv-chat]');
    if (b) {
      const v = visitors.find((x) => x.id === b.dataset.ccvChat);
      if (!v) return;
      v.chat = true;
      const el = nodeOf.get(v.id);
      el.innerHTML = nodeHTML(v);
      classes(v, el);
      feed('chat', v, 'بدأت محادثة مع');
      showCard(v, el);
      counts();
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pinned = null; cardEl.hidden = true; } });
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
    `<div><span>${ico('ad')}من إعلانات</span><b data-ccv-stat="ad">0</b></div>` +
    `<div><span>${ico('clock')}متوسط البقاء</span><b data-ccv-stat="avg" dir="ltr">0</b></div>` +
    '</div>' +
    '<section class="ccv-block"><h3>من أين جاؤوا</h3><ul class="ccv-sources" data-ccv-sources></ul></section>' +
    '<section class="ccv-block ccv-feed-b"><h3>آخر الأحداث</h3><ol class="ccv-feed" data-ccv-feed aria-live="polite"></ol></section>';
  const feedEl = sideEl.querySelector('[data-ccv-feed]');
  const sndBtn = sideEl.querySelector('[data-ccv-sound]');
  const toolbarSnd = document.querySelector('button[aria-label="صوت وصول زائر"]');

  function soundUI() {
    const blocked = Sound && !Sound.unlocked();
    const muted = !soundOn || (Sound && Sound.prefs().muted);
    sndBtn.classList.toggle('is-off', muted);
    sndBtn.classList.toggle('is-blocked', !muted && blocked);
    sndBtn.setAttribute('aria-pressed', String(!muted));
    sndBtn.innerHTML = muted ? `${ico('mute')}الأصوات مكتومة`
      : blocked ? `${ico('mute')}اضغط لتفعيل الصوت` : `${ico('vol')}الأصوات مفعّلة`;
    sndBtn.title = muted ? 'تشغيل أصوات الزوار' : 'كتم أصوات الزوار';
    if (toolbarSnd) {
      toolbarSnd.setAttribute('aria-pressed', String(!muted));
      toolbarSnd.title = muted ? 'تشغيل صوت وصول زائر' : 'كتم صوت وصول زائر';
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
    li.innerHTML = `<span class="ccv-ev-i">${ico(k.icon)}</span><span class="ccv-ev-t">${verb} <b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b>` +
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
    const ev = v.ad ? 'visitor_campaign' : v.back ? 'visitor_returned' : 'visitor_arrived';
    feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'وصل من إعلان' : v.back ? 'عاد' : 'وصل');
    if (soundOn && Sound) Sound.play(ev);
  }

  function leave() {
    const candidates = visitors.filter((v) => !v.chat);
    const v = candidates[Math.floor(Math.random() * candidates.length)];
    if (!v) return;
    visitors = visitors.filter((x) => x !== v);
    const el = nodeOf.get(v.id);
    if (pinned === v.id || cardEl.dataset.id === v.id) { pinned = null; cardEl.hidden = true; }
    feed('out', v, 'غادر');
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
    feed('chat', v, 'بدأ محادثة');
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
  // A few past events so the panel is not empty on first look.
  const recent = visitors.slice().sort((a, b) => a.sec - b.sec).slice(0, 6).reverse();
  recent.forEach((v) => feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'وصل من إعلان' : v.back ? 'عاد' : 'وصل',
    new Date(Date.now() - v.sec * 1000).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })));
  setInterval(tick, 1000);
  setTimeout(arrive, 3500);
  schedule();
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
})();
