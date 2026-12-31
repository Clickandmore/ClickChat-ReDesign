/* Website visitors, live view (website-visitors.html). Markup hooks come from tools/build_visitors.py.

   Kept in step with the live app (Click-Chat: Pages/WebsiteVisitors/Index.jsx and
   Components/WebsiteVisitors/*, last pulled 30 Dec 2026, UPD-1118 + UPD-1311/1312).
   The rings are the four levels of the chosen ranking; by default, time on site:
     inner  > 10 min   (most engaged, deep navy)
            3–10 min
            1–3 min
     outer  < 1 min    (just arrived, light slate)
   Round each visitor: mint = active now, grey = idle, blue = in a chat; a campaign and a
   returning visitor carry a badge.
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

  const RING_COLORS = ['#0B1B3A', '#2B4470', '#51698F', '#8095B3'];
  const AT = [0.36, 0.56, 0.76, 0.96];
  const timeLevel = (v) => (v.sec >= 600 ? 0 : v.sec >= 180 ? 1 : v.sec >= 60 ? 2 : 3);
  const TIME_LEVELS = [['أكثر من 10 دقائق', '+10 د'], ['3–10 دقائق', '3–10 د'], ['1–3 دقائق', '1–3 د'], ['أقل من دقيقة', 'أقل من دقيقة']];
  /* Rankings (priorityBuckets.js): [name, explanation, four levels, level of a visitor, order]. */
  const longest = (a, b) => b.sec - a.sec;
  const RANKS = {
    time: ['الوقت المنقضي', 'الأطول بقاءً في الموقع أولاً.', TIME_LEVELS, timeLevel, longest],
    visits: ['عدد الزيارات', 'الأكثر عودة للموقع أولاً.', [['5+'], ['3–4'], ['2'], ['زيارة أولى']], (v) => (v.visits >= 5 ? 0 : v.visits >= 3 ? 1 : v.visits === 2 ? 2 : 3), (a, b) => b.visits - a.visits || longest(a, b)],
    newest: ['الأحدث', 'من وصل للتو أولاً.', TIME_LEVELS, timeLevel, (a, b) => a.sec - b.sec],
    score: ['تقييم العميل المتوقع', 'الأعلى تقييماً أولاً: الصفحات، والوقت، والعودة، والمحادثات.', [['ساخن 70+'], ['دافئ 40–69'], ['بارد 10–39'], ['جديد <10']], (v) => (v.score >= 70 ? 0 : v.score >= 40 ? 1 : v.score >= 10 ? 2 : 3), (a, b) => b.score - a.score || longest(a, b)],
    last_activity: ['وقت آخر نشاط', 'صاحب آخر تمرير أو نقرة أو تنقل بين الصفحات أولاً.', [['نشط الآن'], ['خامل 1–5 دقائق'], ['خامل 5–15 دقيقة'], ['خامل أكثر من 15 دقيقة']], (v) => (v.idle < 60 ? 0 : v.idle < 300 ? 1 : v.idle < 900 ? 2 : 3), (a, b) => a.idle - b.idle],
    past_chats: ['الدردشات الماضية', 'من تحدث معكم من قبل أولاً، الأكثر محادثات أولاً.', [['3 محادثات فأكثر'], ['محادثتان'], ['محادثة واحدة'], ['بدون محادثات سابقة']], (v) => Math.max(0, 3 - v.past), (a, b) => b.past - a.past || longest(a, b)],
  };
  let rank = 'time';
  try { const k = localStorage.getItem('ccv.sort'); if (RANKS[k]) rank = k; } catch (e) { /* ignore */ }
  const RINGS = AT.map((at, i) => ({ at, color: RING_COLORS[i], label: '', long: '' }));
  function nameRings() { RANKS[rank][2].forEach((l, i) => { RINGS[i].long = l[0]; RINGS[i].label = l[1] || l[0]; }); }
  nameRings();
  const ringOf = (v) => RANKS[rank][3](v);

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
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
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
  // Kept in the address, so a reload or a shared link opens the same segment.
  const SEG_URL = { new: 'new', back: 'returning', ad: 'campaign', chat: 'in_chat' };
  const query = new URLSearchParams(location.search);
  let filter = Object.keys(SEG_URL).find((k) => SEG_URL[k] === query.get('segment')) || 'all';
  const setQuery = (k, v) => { try { const u = new URL(location.href); if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); history.replaceState(null, '', u); } catch (e) { /* ignore */ } };
  let focusRing = ['p1', 'p2', 'p3', 'p4'].indexOf(query.get('ring'));
  let soundOn = true;

  const FILTERS = {
    all: () => true,
    new: (v) => !v.back,
    back: (v) => v.back,
    ad: (v) => v.ad,
    chat: (v) => v.chat,
  };

  /* Everything not in the snapshot (state, visits, score, city, device, history) is made up from the
     visitor id, so the same visitor always shows the same details. */
  const hash = (v, k) => { let h = 2166136261; for (const c of v.id + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.abs(h); };
  const pick = (v, k, list) => list[hash(v, k) % list.length];
  const COMPANIES = ['مؤسسة النخبة', 'شركة أفق الرياض', 'متجر دار العود'];
  function complete(v) {
    v.visits = v.back ? 2 + (hash(v, 'vis') % 4) : 1;
    v.past = v.back ? hash(v, 'past') % 4 : 0;
    v.idle = v.chat || v.sec < 95 || hash(v, 'idle') % 3 ? hash(v, 'act') % 50 : Math.min(v.sec, 95 + (hash(v, 'idl') % 900));
    v.msgs = v.chat ? 2 + (hash(v, 'msg') % 5) : 0;
    v.unread = v.chat && hash(v, 'unr') % 3 === 0 ? 1 + (hash(v, 'unr2') % 2) : 0;
    v.score = Math.min(85, v.pages * 4 + (v.visits - 1) * 5 + Math.min(20, Math.floor(v.sec / 120)) + (hash(v, 'sco') % 25));
    v.mobile = hash(v, 'dev') % 10 < 7;
    v.company = v.back && hash(v, 'co') % 4 === 0 ? { name: pick(v, 'con', COMPANIES), ok: hash(v, 'cok') % 2 === 0 } : null;
    v.tags = v.company ? ['مهتم بالأسعار'] : [];
    return v;
  }
  visitors.forEach(complete);
  if (visitors.some((v) => v.chat) && !visitors.some((v) => v.unread)) visitors.find((v) => v.chat).unread = 1;
  // active | idle: a minute and a half without a movement, or the page is behind another one.
  const stateOf = (v) => (v.left ? 'left' : v.chat || v.idle < 90 ? 'active' : 'idle');
  const STATE = { active: 'نشط الآن', idle: 'خامل', left: 'غادر' };
  const co = (v) => (v.company.ok ? v.company.name : `${v.company.name} (غير مؤكدة)`);
  const pagesText = (n) => (n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : `${n} ${n < 11 ? 'صفحات' : 'صفحة'}`);
  const statusPill = (v) => (v.chat ? '<span class="ccv-pill chat">في محادثة</span>' : v.ad ? '<span class="ccv-pill ad">حملة إعلانية</span>'
    : v.back ? '<span class="ccv-pill back">عائد</span>' : '<span class="ccv-pill new">زائر جديد</span>');

  // ------------------------------------------------------------------ radar skeleton
  radarEl.setAttribute('dir', 'ltr');
  radarEl.innerHTML =
    '<svg class="ccv-bands" viewBox="0 0 200 200" aria-hidden="true">' +
    '<defs><radialGradient id="ccv-glow"><stop offset="0" stop-color="#2B4470" stop-opacity=".07"/><stop offset="1" stop-color="#2B4470" stop-opacity="0"/></radialGradient></defs>' +
    '<circle cx="100" cy="100" r="102.5" class="ccv-ticks"/>' +
    RINGS.slice().reverse().map((r, i) => `<circle cx="100" cy="100" r="${r.at * 100}" class="ccv-band b${3 - i}"/>`).join('') +
    '<circle cx="100" cy="100" r="100" fill="url(#ccv-glow)"/>' +
    RINGS.map((r, i) => `<circle cx="100" cy="100" r="${r.at * 100}" class="ccv-ring" data-ring="${i}" style="stroke:${r.color}"/>`).join('') +
    '</svg>' +
    (reduced ? '' : '<div class="ccv-sweep" aria-hidden="true"></div>') +
    RINGS.map((r, i) => `<button type="button" class="ccv-rlabel" data-ring="${i}" style="--c:${r.color}" title="${r.long}">${r.label}<b></b></button>`).join('') +
    `<div class="ccv-core" dir="rtl"><span class="ccv-core-n" data-ccv-online>0</span><span class="ccv-core-t">متصل الآن</span></div>` +
    '<div class="ccv-nodes"></div>' +
    '<div class="ccv-card" role="dialog" aria-label="بيانات الزائر" dir="rtl" hidden></div>';
  const nodesEl = radarEl.querySelector('.ccv-nodes');
  const cardEl = radarEl.querySelector('.ccv-card');
  const labelEls = [...radarEl.querySelectorAll('.ccv-rlabel')];

  legendEl.innerHTML = '<span class="ccv-legend-t ccv-rank">الحلقات — <button type="button" data-ccv-rank></button>:</span>' +
    RINGS.map((r, i) => `<button type="button" aria-pressed="false" data-ring="${i}"><i style="--c:${r.color}"></i><span></span><b></b></button>`).join('') +
    '<span class="ccv-legend-k"><i class="k-active"></i>نشط الآن<b data-ccv-active>0</b></span><span class="ccv-legend-k"><i class="k-idle"></i>خامل<b data-ccv-idle>0</b></span>' +
    '<span class="ccv-legend-k">' + ico('ad') + 'من حملة إعلانية</span><span class="ccv-legend-k">' + ico('back') + 'عائد</span><span class="ccv-legend-k"><i class="k-chat"></i>في محادثة</span>';
  const legendBtns = [...legendEl.querySelectorAll('[data-ring]')];

  /** The ring names follow the chosen ranking. */
  function paintRank() {
    nameRings();
    labelEls.forEach((el, i) => { el.firstChild.textContent = RINGS[i].label; el.title = RINGS[i].long; });
    legendBtns.forEach((b, i) => { b.querySelector('span').textContent = RINGS[i].long; });
    legendEl.querySelector('[data-ccv-rank]').textContent = RANKS[rank][0];
  }
  paintRank();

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
      (v.chat ? `<span class="ccv-badge chat" title="في محادثة">${ico('chat')}</span>` : v.ad ? `<span class="ccv-badge ad" title="من حملة إعلانية">${ico('ad')}</span>` : v.back ? `<span class="ccv-badge back" title="عائد">${ico('back')}</span>` : '') +
      `</span><span class="ccv-time" dir="ltr">${clock(v.sec)}</span>`;
  }

  function makeNode(v) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ccv-node';
    el.dataset.id = v.id;
    el.setAttribute('aria-label', `زائر ${v.id} · ${STATE[stateOf(v)]} · ${srcName(v)} · ${words(v.sec)}`);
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
    el.classList.toggle('is-active', stateOf(v) === 'active');
    el.classList.toggle('is-idle', stateOf(v) === 'idle');
  }

  function layout() {
    const R = size();
    const shown = visitors.filter(FILTERS[filter]);
    const byRing = RINGS.map(() => []);
    shown.forEach((v) => byRing[ringOf(v)].push(v));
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
      labelEls[ri].querySelector('b').textContent = list.length ? (more > 0 ? `${list.length} · +${more} غير معروضين` : list.length) : '0';
      legendBtns[ri].querySelector('b').textContent = list.length;
    });
    hidden.forEach((id) => { const el = nodeOf.get(id); if (el && !el.classList.contains('is-leaving')) el.hidden = true; });
    counts();
    if (view === 'map') drawMap(); else if (view === 'list' || view === 'kanban') drawAlt();
  }

  // ------------------------------------------------------------------ hover card
  let pinned = null, hideTimer = null;
  function showCard(v, el) {
    clearTimeout(hideTimer);
    cardEl.innerHTML =
      `<header><img alt="" src="https://flagcdn.com/${v.cc}.svg"><span><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small><i class="ccv-st is-${stateOf(v)}"></i>${STATE[stateOf(v)]}</small></span>${statusPill(v)}</header>` +
      `<dl>` +
      (v.company ? `<div><dt>${ico('building')}الشركة</dt><dd>${esc(co(v))}</dd></div>` : '') +
      `<div><dt>${ico('pin')}المدينة</dt><dd>${esc(cityOf(v) || NO_CITY)}</dd></div>` +
      `<div><dt>${ico('page')}الصفحة الحالية</dt><dd>${esc(v.page)}</dd></div>` +
      `<div><dt><span class="ccv-mini" style="--sb:${v.bg};--sf:${v.fg}">${v.glyph}</span>المصدر</dt><dd><bdi>${esc(v.src)}</bdi></dd></div>` +
      `<div><dt>${ico('clock')}مدة الزيارة</dt><dd data-ccv-card-time>${words(v.sec)}</dd></div>` +
      `<div><dt>${ico('layers')}الصفحات المشاهدة</dt><dd>${v.pages}${v.back ? ' · زيارة متكررة' : ''}</dd></div>` +
      `</dl>` +
      `<footer>${v.chat
        ? `<a class="ccv-btn primary" href="inbox__webchat.html">${ico('chat')}فتح المحادثة</a>`
        : `<button type="button" class="ccv-btn primary" data-ccv-chat="${esc(v.id)}">${ico('chat')}بدء محادثة</button>`}` +
      `<button type="button" class="ccv-btn" data-ccv-open="${esc(v.id)}">عرض التفاصيل</button></footer>`;
    cardEl.hidden = false;
    cardEl.dataset.id = v.id;
    const x = parseFloat(el.style.getPropertyValue('--x')), y = parseFloat(el.style.getPropertyValue('--y'));
    // Inside the free part of the page: never cut by its edge, never over the open details drawer.
    const base = radarEl.getBoundingClientRect(), st = root.querySelector('.ccv-stage').getBoundingClientRect();
    const dr = drawer.hidden ? null : drawer.getBoundingClientRect();
    const w = cardEl.offsetWidth, h = cardEl.offsetHeight;
    const min = (dr ? Math.max(st.left, dr.right) : st.left) + 8, max = st.right - 8;
    if (max - min < w) { cardEl.hidden = true; return; }
    const ax = base.left + x, ay = base.top + y;
    const left = ax + 30 + w <= max ? ax + 30 : ax - 30 - w >= min ? ax - 30 - w : Math.min(max - w, Math.max(min, ax - w / 2));
    cardEl.style.left = left - base.left + 'px';
    cardEl.style.top = Math.max(st.top + 8, Math.min(st.bottom - h - 8, ay - h / 2)) - base.top + 'px';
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
    v.idle = 0;
    const el = nodeOf.get(v.id);
    el.innerHTML = nodeHTML(v);
    classes(v, el);
    feed('chat', v, '— بُدئت محادثة معه');
    counts();
    if (drawerId === id) drawDrawer();
  }

  // ------------------------------------------------------------------ details drawer (click a visitor)
  const CITIES = { sa: ['الرياض', 'الرياض', 'الرياض', 'جدة', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'الخبر'], ae: ['دبي', 'دبي', 'أبوظبي', 'الشارقة'],
    eg: ['القاهرة', 'الإسكندرية'], kw: ['مدينة الكويت'], qa: ['الدوحة'], bh: ['المنامة'], jo: ['عمّان'] };
  const PAGES = ['الصفحة الرئيسية', 'من نحن', 'المنتجات المتاحة', 'العروض الحالية', 'الأسعار والباقات', 'طلب خدمة - نموذج الطلب', 'تواصل معنا'];
  const PATHS = { 'الصفحة الرئيسية': '/', 'من نحن': '/about', 'المنتجات المتاحة': '/products', 'العروض الحالية': '/offers',
    'الأسعار والباقات': '/pricing', 'طلب خدمة - نموذج الطلب': '/request', 'تواصل معنا': '/contact' };
  const INVITES = ['مرحباً بك، هل تحتاج إلى مساعدة في اختيار الباقة المناسبة؟', 'لدينا عرض خاص اليوم، هل ترغب في الاطلاع على تفاصيله؟', 'هل تحتاج إلى مساعدة في إكمال طلب الخدمة؟'];

  const NO_CITY = 'مدينة غير محددة'; // the country is known, the city is not
  const cityOf = (v) => (hash(v, 'nocity') % 9 === 0 ? null : pick(v, 'city', CITIES[v.cc] || [v.country]));

  function details(v) {
    const mobile = v.mobile;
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
      visits: v.visits,
      journey,
    };
  }

  const drawer = document.createElement('aside');
  drawer.className = 'ccv-drawer';
  drawer.setAttribute('aria-label', 'تفاصيل الزائر');
  drawer.hidden = true;
  root.appendChild(drawer);
  let drawerId = null, gone = null; // gone: the visitor of the open drawer, after they left

  function openDrawer(id) {
    nodeOf.forEach((el) => el.classList.remove('is-sel'));
    if (drawerId !== id) drTab = 'timeline';
    drawerId = id;
    gone = null;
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

  let drTab = 'timeline';
  const TL_ICON = { page: 'link', left: 'out', chat: 'chat', form: 'page', trigger: 'zap' };

  /** The whole journey: pages, chats, forms and triggers of this visit and the earlier ones, newest first. */
  function timeline(v, d) {
    const at = (secAgo) => new Date(Date.now() - secAgo * 1000).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
    let ago = v.sec;
    const today = d.journey.map((j, i) => {
      const it = { k: 'page', t: `${esc(j.page)}${i < d.journey.length - 1 ? ` <small dir="ltr">(${clock(j.spent)})</small>` : ''}`, at: at(ago), ago };
      ago = Math.max(0, ago - j.spent);
      return it;
    });
    if (v.chat) { const h = Math.floor(v.sec / 2); today.push({ k: 'chat', t: 'بدأ محادثة', at: at(h), ago: h }); }
    today.sort((a, b) => a.ago - b.ago);
    if (hash(v, 'trg') % 6 === 0) today.push({ k: 'trigger', t: 'تفعّل مشغّل · <b>مساعدة في الأسعار</b>', at: at(v.sec) });
    const groups = [['اليوم', today]];
    for (let i = 0; i < d.visits - 1; i++) {
      const days = 1 + (hash(v, 'd' + i) % 5) + i * 7;
      const day = new Date(Date.now() - days * 864e5).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
      groups.push([days === 1 ? 'أمس' : day, [
        { k: 'left', t: 'زائر مغادر', at: '4:18 م' },
        ...(hash(v, 'frm' + i) % 3 === 0 ? [{ k: 'form', t: 'أرسل نموذجاً <small>· طلب خدمة</small>', at: '4:16 م' }] : []),
        { k: 'page', t: 'الأسعار والباقات <small dir="ltr">(4:00)</small>', at: '4:12 م' },
        { k: 'page', t: 'الصفحة الرئيسية <small dir="ltr">(2:00)</small>', at: '4:10 م' }]]);
    }
    return groups.map(([day, items]) => `<h4 class="ccv-tl-d">${day}</h4><ol class="ccv-tl">` +
      items.map((it) => `<li class="${it.k}"><i>${ico(TL_ICON[it.k])}</i><span>${it.t}</span><time>${it.at}</time></li>`).join('') + '</ol>').join('');
  }

  function chatTab(v) {
    const msgs = v.log || (v.log = v.chat ? [['in', 'مرحباً، أحتاج إلى تفاصيل الباقات'], ['out', 'أهلاً بك، يسعدنا خدمتك.']] : []);
    return '<div class="ccv-dr-chat"><div>' + (msgs.length ? msgs.map(([side, t]) => `<span class="${side}">${esc(t)}</span>`).join('')
      : '<p>لا توجد رسائل بعد. يمكنك أن تبدأ بتحية الزائر، وستظهر له في فقاعة المحادثة على موقعك.</p>') + '</div>' +
      (v.left ? '<p>غادر الزائر الموقع</p>' : '<form data-ccv-dr-form><input class="ccv-select" maxlength="2000" placeholder="اكتب رسالة لهذا الزائر…" aria-label="اكتب رسالة لهذا الزائر"><button type="submit" class="ccv-btn primary" style="flex:none">إرسال</button></form>') + '</div>';
  }

  function drawDrawer() {
    const v = visitors.find((x) => x.id === drawerId) || (gone && gone.id === drawerId ? gone : null);
    if (!v) { closeDrawer(); return; }
    const d = details(v);
    const row = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`;
    const off = v.left ? ' disabled' : '';
    const place = `${esc(d.city || NO_CITY)}، ${esc(v.country)}`;
    drawer.innerHTML =
      '<header class="ccv-dr-h">' +
      `<span class="ccv-dr-av"><span class="ccv-glyph">${v.glyph}</span><img alt="" src="https://flagcdn.com/${v.cc}.svg"></span>` +
      `<span class="ccv-dr-t"><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${place} · ${d.device}</small>` +
      (v.company ? `<small><a class="ccv-dr-co" href="crm.html">${ico('building')}${esc(co(v))}</a></small>` : '') + '</span>' +
      `<button type="button" class="ccv-ib ccv-dr-x" aria-label="إغلاق" title="إغلاق (Esc)">${ico('x')}</button>` +
      '</header>' +
      '<div class="ccv-dr-b">' +
      '<div class="ccv-dr-now">' + (v.left ? '<span class="ccv-dr-gone">غادر الزائر الموقع</span>'
        : `<span class="ccv-st is-${stateOf(v)}" title="${STATE[stateOf(v)]}"></span><span>الصفحة الحالية: <b>${esc(v.page)}</b></span>`) + statusPill(v) + '</div>' +
      '<div class="ccv-dr-kpis">' +
      `<div><b data-ccv-dr-time dir="ltr">${v.left ? 'الآن' : clock(v.sec)}</b><span>${v.left ? 'آخر ظهور' : 'مدة الزيارة'}</span></div>` +
      `<div><b>${v.pages}</b><span>الصفحات</span></div>` +
      `<div><b dir="ltr">${v.visits} / ${v.msgs}</b><span>الزيارات / الرسائل</span></div>` +
      `<div><b>${v.score}</b><span>تقييم العميل المتوقع</span></div>` +
      '</div>' +
      (v.back ? `<p class="ccv-dr-empty">الزيارة الأخيرة: قبل ${1 + (hash(v, 'd0') % 5)} أيام</p>` : '') +
      '<div class="ccv-dr-acts">' +
      (v.chat ? `<a class="ccv-btn primary" href="inbox__webchat.html">${ico('chat')}فتح في صندوق الوارد</a>`
        : `<button type="button" class="ccv-btn primary" data-ccv-dr-chat${off}>${ico('chat')}بدء دردشة استباقية</button>`) +
      `<button type="button" class="ccv-btn" data-ccv-dr-invite aria-expanded="false"${off}>${ico('ad')}دعوة إلى المحادثة</button>` +
      '</div>' +
      `<div class="ccv-dr-invite" hidden><p>رسالة تظهر للزائر في نافذة الدردشة:</p>` +
      INVITES.map((t) => `<button type="button" data-ccv-dr-send>${t}</button>`).join('') + '</div>' +
      `<div class="ccv-dr-acts"><button type="button" class="ccv-btn" data-ccv-dr-ask${off}>${ico('page')}إرسال نموذج بيانات</button>` +
      (v.chat || v.blocked ? `<button type="button" class="ccv-btn${v.blocked ? '' : ' danger'}" data-ccv-dr-block aria-pressed="${!!v.blocked}">${ico('ban')}${v.blocked ? 'إلغاء حظر الزائر' : 'حظر الزائر'}</button>` : '') + '</div>' +
      `<div class="ccv-dr-tags"><button type="button" class="ccv-dr-tag" data-ccv-dr-addtag>${ico('plus')}علامات العملاء المحتملين</button>` +
      v.tags.map((t, i) => `<span class="ccv-dr-tag">${esc(t)}<button type="button" data-ccv-dr-rmtag="${i}" aria-label="حذف ${esc(t)}">${ico('x')}</button></span>`).join('') + '</div>' +

      '<section><div class="ccv-dr-tabs" role="tablist">' +
      `<button type="button" role="tab" data-ccv-dr-tab="timeline" aria-selected="${drTab === 'timeline'}">${ico('route')}سجل الزيارات</button>` +
      `<button type="button" role="tab" data-ccv-dr-tab="chat" aria-selected="${drTab === 'chat'}">${ico('chat')}المحادثة${v.msgs ? `<span class="ccv-pill chat">${v.msgs}</span>` : ''}</button></div>` +
      (drTab === 'chat' ? chatTab(v) : timeline(v, d)) + '</section>' +

      `<section><h3>${ico('ad')}المصدر</h3><dl>` +
      row('القناة', `<span class="ccv-mini">${v.glyph}</span>${esc(v.src === 'دخول مباشر' ? v.src : `${d.channel} · ${srcName(v)}`)}${v.ad ? '<span class="ccv-mt ad">إعلان</span>' : ''}`) +
      (d.campaign ? row('الحملة', `<bdi dir="ltr">${esc(d.campaign)}</bdi>`) : '') +
      (d.referrer && d.referrer !== '—' ? row('الموقع المُحيل', `<bdi dir="ltr">${esc(d.referrer)}</bdi>`) : '') +
      row('صفحة الدخول', `<bdi dir="ltr">${PATHS[d.landing] || '/'}</bdi>`) +
      '</dl></section>' +

      `<section><h3>${ico('pin')}الموقع والجهاز</h3>${miniMap(d.city)}<dl>` +
      row('المدينة', `<img class="ccv-dr-flag" alt="" src="https://flagcdn.com/${v.cc}.svg">${place}`) +
      (geo.cities[d.city] ? row('الإحداثيات', `<bdi dir="ltr">${geo.cities[d.city][2].toFixed(2)}°N · ${geo.cities[d.city][3].toFixed(2)}°E</bdi><small class="ccv-dr-acc">± 25 كم</small>`) : '') +
      row('الجهاز', `${d.device} · <bdi dir="ltr">${d.os} · ${d.browser}</bdi>`) +
      row('عنوان IP', `<bdi dir="ltr">${d.ip}</bdi>`) +
      row('لغة المتصفح', '<bdi dir="ltr">ar-SA</bdi>') +
      row('رابط الصفحة', `<bdi dir="ltr">${PATHS[v.page] || '/'}</bdi>`) +
      '</dl></section></div>';
  }

  const toastEl = document.createElement('div');
  toastEl.className = 'ccv-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.hidden = true;
  document.body.appendChild(toastEl);
  let toastT;
  function toast(t) { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 3200); }

  drawer.addEventListener('click', (e) => {
    const v = visitors.find((x) => x.id === drawerId) || gone;
    const hit = (sel) => e.target.closest(sel);
    if (hit('.ccv-dr-x')) { closeDrawer(); return; }
    if (hit('[data-ccv-dr-chat]')) { drTab = 'chat'; drawDrawer(); drawer.querySelector('.ccv-dr-chat input')?.focus(); return; }
    const inv = hit('[data-ccv-dr-invite]');
    if (inv) { const box = drawer.querySelector('.ccv-dr-invite'); box.hidden = !box.hidden; inv.setAttribute('aria-expanded', String(!box.hidden)); return; }
    const tab = hit('[data-ccv-dr-tab]');
    if (tab) { drTab = tab.dataset.ccvDrTab; drawDrawer(); return; }
    if (hit('[data-ccv-dr-ask]')) { toast('تم طلب بيانات التواصل من الزائر.'); return; }
    if (hit('[data-ccv-dr-block]')) { v.blocked = !v.blocked; drawDrawer(); toast(v.blocked ? 'تم حظر الزائر: لا رسائل ولا مكالمات من الموقع.' : 'يستطيع الزائر الكتابة والاتصال من جديد.'); return; }
    const rm = hit('[data-ccv-dr-rmtag]');
    if (rm) { v.tags.splice(+rm.dataset.ccvDrRmtag, 1); drawDrawer(); return; }
    const add = hit('[data-ccv-dr-addtag]');
    if (add) {
      add.outerHTML = '<form class="ccv-dr-tagf" data-ccv-dr-tagform><input class="ccv-select" maxlength="64" placeholder="مثال: عميل مهتم" aria-label="علامة جديدة"><button type="submit" class="ccv-btn primary" style="flex:none">إضافة</button></form>';
      drawer.querySelector('.ccv-dr-tagf input').focus();
      return;
    }
    if (hit('[data-ccv-dr-send]')) {
      drawer.querySelector('.ccv-dr-invite').innerHTML = `<p class="ccv-dr-sent">${ico('chat')}أُرسلت الدعوة، وستظهر للزائر فوراً.</p>`;
      feed('chat', v, '— أُرسلت إليه دعوة للمحادثة');
    }
  });
  drawer.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = visitors.find((x) => x.id === drawerId);
    const text = e.target.querySelector('input').value.trim();
    if (!v) return;
    if (e.target.matches('[data-ccv-dr-tagform]')) { if (text) v.tags.push(text); drawDrawer(); return; }
    if (!text) return;
    v.log.push(['out', text]);
    v.msgs += 1;
    if (v.chat) drawDrawer(); else startChatWith(v.id);
    drawer.querySelector('.ccv-dr-chat input')?.focus();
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
    `<div><span>${ico('users')}متصل الآن</span><b data-ccv-stat="online">0</b></div>` +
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
    const zoomed = focusRing >= 0 && view === 'radar';
    const shown = visitors.filter(FILTERS[filter]);
    const active = visitors.filter((v) => stateOf(v) === 'active').length;
    set('[data-ccv-online]', zoomed ? shown.filter((v) => ringOf(v) === focusRing).length : n);
    set('[data-ccv-active]', shown.filter((v) => stateOf(v) === 'active').length);
    set('[data-ccv-idle]', shown.filter((v) => stateOf(v) === 'idle').length);
    set('[data-ccv-states]', zoomed ? `(من أصل ${n})` : `(${active} نشط · ${n - active} خامل)`);
    set('[data-ccv-stat="online"]', n);
    set('[data-ccv-stat="chat"]', visitors.filter((v) => v.chat).length);
    set('[data-ccv-stat="ad"]', visitors.filter((v) => v.ad).length);
    const avg = Math.round(visitors.reduce((a, v) => a + v.sec, 0) / Math.max(1, n));
    set('[data-ccv-stat="avg"]', clock(avg));

    // A glance at the visits, in the empty corner beside the radar. Follows the chosen segment.
    const glance = root.querySelector('[data-ccv-glance]');
    if (glance) {
      const most = (f) => { const m = {}; shown.forEach((v) => { const k = f(v); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]; };
      const line = (label, t) => (t ? `<div><dt>${label}</dt><dd><bdi>${esc(t[0])}</bdi>${t[1] === '' ? '' : `<b>${t[1]}</b>`}</dd></div>` : '');
      const wait = shown.filter((v) => v.unread).sort((a, b) => b.sec - a.sec);
      const html = '<h2>لمحة سريعة</h2><dl>' +
        line('متوسط مدة الزيارة', shown.length ? [clock(Math.round(shown.reduce((a, v) => a + v.sec, 0) / shown.length)), ''] : null) +
        line('الصفحة الأكثر مشاهدة', most((v) => v.page)) + line('أعلى مصدر', most(srcName)) + line('أعلى مدينة', most(cityOf)) + '</dl>' +
        (wait.length ? `<button type="button" data-ccv-wait="${esc(wait[0].id)}"><i></i>${wait.length === 1 ? 'زائر ينتظر ردك' : `بانتظار ردك: ${wait.length}`}</button>` : '');
      if (glance.ccvHtml !== html) { glance.ccvHtml = html; glance.innerHTML = html; }
    }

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
    visitors.forEach((v) => { const k = cityOf(v); if (k) cities[k] = (cities[k] || 0) + 1; });
    const topC = Object.entries(cities).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxC = topC.length ? topC[0][1] : 1;
    sideEl.querySelector('[data-ccv-cities-top]').innerHTML = topC.map(([name, c]) =>
      `<li><span class="ccv-mini">${ico('globe')}</span><span class="ccv-src-n">${esc(name)}</span>` +
      `<span class="ccv-meter"><i style="width:${Math.round((c / maxC) * 100)}%"></i></span><b>${c}</b></li>`).join('');
  }

  // ------------------------------------------------------------------ chips + legend
  const chips = [...document.querySelectorAll('.ccv-filters [data-filter]')];
  chips.forEach((x) => x.setAttribute('aria-selected', String(x.dataset.filter === filter)));
  chips.forEach((c) => c.addEventListener('click', () => {
    filter = c.dataset.filter;
    setQuery('segment', SEG_URL[filter]);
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

  function paintFocus() {
    legendBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === focusRing)));
    labelEls.forEach((b, k) => { b.classList.toggle('is-on', k === focusRing); b.setAttribute('aria-pressed', String(k === focusRing)); });
    radarEl.querySelectorAll('.ccv-ring').forEach((c, k) => c.classList.toggle('is-on', k === focusRing));
  }
  function setFocus(i) {
    focusRing = focusRing === i ? -1 : i;
    setQuery('ring', focusRing >= 0 ? `p${focusRing + 1}` : null);
    paintFocus();
    layout();
  }
  paintFocus();
  legendBtns.forEach((b) => b.addEventListener('click', () => setFocus(+b.dataset.ring)));
  labelEls.forEach((b) => b.addEventListener('click', () => setFocus(+b.dataset.ring)));


  // ------------------------------------------------------------------ map view (visitors by city)
  /* Country outlines: Natural Earth 1:110m (public domain), projected by tools/build_visitors.py.
     A visitor's city is approximate (from the IP address), so the map says so and shows cities only. */
  const geo = JSON.parse(document.getElementById('ccv-geo').textContent);
  const ISO = { sa: 'SAU', ae: 'ARE', eg: 'EGY', kw: 'KWT', qa: 'QAT', jo: 'JOR' };
  /** Where a visitor is drawn: their city, else the middle of the country (city not known), else off this map. */
  const spotKey = (v) => cityOf(v) || `?${v.cc}`;
  const spotAt = (key) => { if (key[0] !== '?') return geo.cities[key]; const c = geo.countries.find((x) => x.id === ISO[key.slice(1)] && x.lx); return c ? [c.lx, c.ly] : null; };
  const spotName = (key) => { if (key[0] !== '?') return key; const v = visitors.find((x) => x.cc === key.slice(1)); return `${v ? v.country : ''} · ${NO_CITY}`; };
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
  const altEl = root.querySelector('[data-ccv-alt]');
  const VIEWS = ['radar', 'map', 'list', 'kanban'];
  let view = 'radar';
  try { const k = localStorage.getItem('ccv.view'); if (VIEWS.includes(k)) view = k; } catch (e) { /* ignore */ }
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
    visitors.filter(FILTERS[filter]).forEach((v) => { const c = spotKey(v); (groups[c] = groups[c] || []).push(v); });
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
      const pt = spotAt(city);
      if (!pt) return null;
      const [dx, dy, side] = PLACE[city] || [0, 0, 'e'];
      const x = pt[0] + dx * k, y = pt[1] + dy * k;
      return { city, list, pt, side, x, y, sx: (x - vb.x) * pxPerUnit, sy: (y - vb.y) * pxPerUnit };
    }).filter(Boolean);
    // Close up, a city opens into one pin per visitor, unless another city is too close for both rings.
    placed.forEach((c) => {
      c.near = z >= 3 && c.city[0] !== '?' && placed.every((o) => o === c || Math.hypot(o.sx - c.sx, o.sy - c.sy) > ringPx(c.list.length) + ringPx(o.list.length) + 24);
    });
    let acc = '';
    citiesEl.innerHTML = placed.sort((a, b) => a.list.length - b.list.length).map(({ city, list, pt, side, x, y, near }) => {
      if (!visible(x, y, 120 / pxPerUnit)) return '';
      const [l, t] = pct(x, y);
      const chat = list.some((v) => v.chat);
      const open = popCity === city ? ' is-open' : '';
      if (!near) {
        const size = Math.round(12 + Math.sqrt(list.length / max) * 30);
        const quiet = (w < 820 && z < 1.5 && list.length < 2 && !CROWD_SAFE[city]) || (city[0] === '?' && z < 3 && list.length < 2);
        return `<button type="button" class="ccv-city side-${side}${chat ? ' has-chat' : ''}${quiet ? ' no-label' : ''}${city[0] === '?' ? ' is-unknown' : ''}${list.every((v) => stateOf(v) === 'idle') ? ' all-idle' : ''}${open}" data-city="${city}" ` +
          `style="left:${l}%;top:${t}%;--s:${size}px" aria-label="${spotName(city)}: ${list.length} زائر">` +
          `<i class="ccv-city-dot"></i><span class="ccv-city-l">${spotName(city)}<b>${list.length}</b></span></button>`;
      }
      // The accuracy ring is the real area the visitors are in; the pins are only spread out to be clickable.
      acc += `<circle cx="${pt[0]}" cy="${pt[1]}" r="${accUnits}"/>`;
      const rPx = list.length === 1 ? 0 : ringPx(list.length);
      const people = list.slice().sort((a, b) => b.sec - a.sec).map((v, i) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / list.length;
        const ox = Math.cos(ang) * rPx, oy = list.length === 1 ? -34 : Math.sin(ang) * rPx;
        const st = ` is-${stateOf(v)}${v.chat ? ' is-chat' : v.ad ? ' is-ad' : ''}${drawerId === v.id ? ' is-sel' : ''}`;
        return `<button type="button" class="ccv-pin${st}" data-ccv-open="${esc(v.id)}" style="--ox:${ox}px;--oy:${oy}px" ` +
          `title="زائر #${esc(v.id)} · ${esc(v.page)} · ${clock(v.sec)}"><span class="ccv-glyph">${v.glyph}</span></button>`;
      }).join('');
      return `<div class="ccv-city-near${open}" style="left:${l}%;top:${t}%;--lab:${Math.max(18, rPx + 22)}px">${people}` +
        `<button type="button" class="ccv-city-c" data-city="${city}" aria-label="${city}: ${list.length} زائر"><i></i>` +
        `<span><b>${city}</b> ${list.length} زائر<small dir="ltr">${pt[2].toFixed(2)}°N · ${pt[3].toFixed(2)}°E</small></span></button></div>`;
    }).join('');
    accEl.innerHTML = acc;
    const top = Object.entries(groups).sort((a, b) => b[1].length - a[1].length)
      .filter(([c]) => c[0] !== '?').slice(0, 3);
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
    const cpt = geo.cities[popCity]; // none when only the country is known
    popEl.innerHTML = `<header><span class="ccv-pop-h"><b>${spotName(popCity)}</b><small>${list.length} ${list.length > 2 && list.length < 11 ? 'زوار' : 'زائر'}` +
      `${cpt ? ` · ${fmtCoord(cpt[2], cpt[3])} · دقة تقريبية ± ${ACC_KM} كم` : ''}</small></span>` +
      '<button type="button" class="ccv-ib" data-ccv-popx aria-label="إغلاق"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ccv-i"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header><ul>' +
      list.map((v) => `<li><button type="button" data-ccv-open="${esc(v.id)}"><span class="ccv-mini">${v.glyph}</span>` +
        `<span class="ccv-pop-t"><b>زائر <bdi dir="ltr">#${esc(v.id)}</bdi></b><small>${esc(v.page)}</small></span>` +
        `<i class="ccv-st is-${stateOf(v)}" title="${STATE[stateOf(v)]}"></i>${v.chat ? '<em class="chat">في محادثة</em>' : v.ad ? '<em class="ad">حملة</em>' : v.back ? '<em class="back">عائد</em>' : ''}` +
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
    const el = citiesEl.querySelector(`[data-city="${spotKey(v)}"]`);
    if (!el) return;
    el.classList.remove('is-ping'); void el.offsetWidth; el.classList.add('is-ping');
  }

  // ------------------------------------------------------------------ list (in sections) and columns
  const SECTIONS = [['waiting', 'بانتظار الرد'], ['chat', 'في محادثة'], ['browsing', 'يتصفحون الآن'], ['idle', 'خاملون']];
  const sectionOf = (v) => (v.chat ? (v.unread ? 'waiting' : 'chat') : stateOf(v) === 'active' ? 'browsing' : 'idle');
  const scoreTag = (n) => `<span class="ccv-score${n >= 60 ? ' hot' : n >= 30 ? ' warm' : ''}">${ico('flame')}${n}</span>`;
  const flagImg = (v) => `<img alt="" src="https://flagcdn.com/${v.cc}.svg" loading="lazy">`;
  const backTag = (v) => (v.back ? `<span class="ccv-mt back">عائد ×${v.visits}</span>` : '');
  const unreadTag = (v) => (v.unread ? `<span class="ccv-mt unread">${v.unread}</span>` : '');
  const campaignOf = (v) => (v.ad ? v.src.split(' · ')[1] : '');

  function listRow(v) {
    return `<button type="button" class="ccv-row" data-ccv-open="${esc(v.id)}">` +
      `<span class="ccv-row-who"><span class="ccv-row-av">${ico(v.mobile ? 'phone' : 'monitor')}<i class="ccv-st is-${stateOf(v)}" title="${STATE[stateOf(v)]}"></i></span>` +
      `<span style="min-width:0"><span class="ccv-row-l"><b>زائر ${esc(v.id)}</b>${backTag(v)}${unreadTag(v)}</span>${v.company ? `<small>${esc(co(v))}</small>` : ''}</span></span>` +
      `<span class="ccv-row-page"><span>${esc(v.page)}</span><small><bdi dir="ltr">example.com</bdi></small></span>` +
      `<span class="ccv-row-place"><span class="ccv-row-l">${flagImg(v)}<span>${esc(cityOf(v) || NO_CITY)}</span></span></span>` +
      `<span class="ccv-row-src"><span class="ccv-row-l">${v.ad ? '<span class="ccv-mt ad">إعلان</span>' : ''}<span class="ccv-mini">${v.glyph}</span><span>${esc(srcName(v))}</span></span>${campaignOf(v) ? `<small><bdi dir="ltr">${esc(campaignOf(v))}</bdi></small>` : ''}</span>` +
      `<span class="ccv-row-time"><span data-ccv-t="${esc(v.id)}" dir="ltr">${clock(v.sec)}</span><small>${pagesText(v.pages)}</small></span>` +
      `<span class="ccv-row-score" title="تقييم العميل المتوقع"><small>التقييم</small>${scoreTag(v.score)}</span></button>`;
  }

  function drawAlt() {
    const list = visitors.filter(FILTERS[filter]).sort(RANKS[rank][4]);
    const keep = altEl.contains(document.activeElement) ? document.activeElement.dataset.ccvOpen : null;
    if (view === 'list') {
      altEl.className = list.length ? 'ccv-alt ccv-list' : 'ccv-alt ccv-empty';
      altEl.innerHTML = !list.length ? 'لا يوجد زوار في هذه الشريحة الآن.' :
        '<div class="ccv-row is-head" aria-hidden="true"><span>زائر</span><span>الصفحة الحالية</span><span>المدينة</span><span>المصدر والحملة</span><span>مدة الزيارة</span><span>التقييم</span></div>' +
        SECTIONS.map(([k, label]) => {
          const part = list.filter((v) => sectionOf(v) === k);
          return part.length ? `<section aria-label="${label}"><h3 class="ccv-sec is-${k}">${label}<b>${part.length}</b></h3>${part.map(listRow).join('')}</section>` : '';
        }).join('');
    } else {
      const one = rank === 'newest'; // "newest" is one column, as in the live app
      altEl.className = 'ccv-alt ccv-kb';
      altEl.innerHTML = (one ? [{ long: 'الأحدث أولاً', color: RING_COLORS[3] }] : RINGS).map((r, i) => {
        const part = one ? list : list.filter((v) => ringOf(v) === i);
        return `<section style="--c:${r.color}" aria-label="${r.long}"><h3>${r.long}<b>${part.length}</b></h3><div>` +
          (part.map((v) => `<button type="button" class="ccv-kb-card" data-ccv-open="${esc(v.id)}"><span class="ccv-row-l">${flagImg(v)}<b>${esc(v.id)}</b><i class="ccv-st is-${stateOf(v)}" title="${STATE[stateOf(v)]}"></i><span data-ccv-t="${esc(v.id)}" dir="ltr">${clock(v.sec)}</span></span>` +
            `<small>${esc(v.page)}</small><span class="ccv-row-l"><span class="ccv-mini">${v.glyph}</span>${v.ad ? '<span class="ccv-mt ad">إعلان</span>' : ''}${backTag(v)}${unreadTag(v)}<span style="margin-inline-start:auto">${scoreTag(v.score)}</span></span></button>`).join('')
            || '<p class="ccv-dr-empty" style="padding:28px 8px;text-align:center">لا يوجد زوار في هذا المستوى الآن.</p>') + '</div></section>';
      }).join('');
    }
    if (keep) altEl.querySelector(`[data-ccv-open="${keep}"]`)?.focus({ preventScroll: true });
  }
  altEl.addEventListener('click', (e) => { const b = e.target.closest('[data-ccv-open]'); if (b) openDrawer(b.dataset.ccvOpen); });

  function setView(v) {
    view = v;
    try { localStorage.setItem('ccv.view', v); } catch (e) { /* ignore */ }
    if (v !== 'radar' && focusRing >= 0) { focusRing = -1; setQuery('ring', null); paintFocus(); }
    viewBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
    document.querySelectorAll('.ccv-menu [data-ccv-view]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ccvView === v)));
    const alt = v === 'list' || v === 'kanban';
    root.querySelector('.ccv-stage').classList.toggle('is-scroll', alt);
    root.querySelector('.ccv-stage').classList.toggle('is-radar', v === 'radar');
    radarEl.hidden = v !== 'radar';
    legendEl.hidden = v !== 'radar';
    mapEl.hidden = v !== 'map';
    altEl.hidden = !alt;
    cardEl.hidden = true;
    layout();
  }
  root.querySelector('[data-ccv-glance]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-ccv-wait]'); if (b) openDrawer(b.dataset.ccvWait); });
  viewBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  document.querySelectorAll('.ccv-menu [data-ccv-view]').forEach((b) => b.addEventListener('click', () => { setMenu(false); setView(b.dataset.ccvView); }));

  // ------------------------------------------------------------------ «حدد طريقة عرض»: the ranking behind the rings, the columns and the list
  const vs = document.createElement('div');
  vs.className = 'ccv-vs-bg';
  vs.hidden = true;
  vs.innerHTML = '<div class="ccv-vs" role="dialog" aria-modal="true" aria-label="حدد طريقة عرض"><header><b>حدد طريقة عرض</b>' +
    `<button type="button" class="ccv-ib" data-x aria-label="إغلاق">${ico('x')}</button></header><p>ترتيب الزوار حسب الأولوية من خلال:</p>` +
    Object.entries(RANKS).map(([k, r]) => `<label><input type="radio" name="ccv-rank" value="${k}"${k === rank ? ' checked' : ''}><span>${r[0]}<small>${r[1]}</small></span></label>`).join('') + '</div>';
  document.body.appendChild(vs);
  let vsBack = null;
  const openVs = (from) => { vsBack = from; vs.hidden = false; vs.querySelector('input:checked').focus(); };
  const closeVs = () => { vs.hidden = true; if (vsBack) vsBack.focus(); };
  vs.addEventListener('click', (e) => { if (e.target === vs || e.target.closest('[data-x]')) closeVs(); });
  vs.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeVs(); } });
  vs.addEventListener('change', (e) => {
    rank = e.target.value;
    try { localStorage.setItem('ccv.sort', rank); } catch (err) { /* ignore */ }
    focusRing = -1; setQuery('ring', null); paintFocus(); paintRank(); layout();
  });
  legendEl.querySelector('[data-ccv-rank]').addEventListener('click', (e) => openVs(e.currentTarget));
  document.querySelector('.ccv-menu [data-ccv-sort]')?.addEventListener('click', () => { setMenu(false); openVs(moreBtn); });

  // ------------------------------------------------------------------ live simulation
  let seq = 0;
  function arrive() {
    const base = pool[Math.floor(Math.random() * pool.length)];
    const v = { ...base, id: String(100000 + Math.floor(Math.random() * 899999)), sec: 1, chat: false,
      back: Math.random() < 0.3, pages: 1, log: null };
    complete(v);
    visitors.push(v);
    const el = makeNode(v);
    classes(v, el);
    el.classList.add('is-arriving');
    layout();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-arriving')));
    ripple(el);
    pingCity(v);
    const ev = v.ad ? 'visitor_campaign' : v.back ? 'visitor_returned' : 'visitor_arrived';
    feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'وصل من حملة إعلانية' : v.back ? 'عاد إلى الموقع' : 'وصل إلى الموقع');
    if (soundOn && Sound) Sound.play(ev);
  }

  function leave() {
    const candidates = visitors.filter((v) => !v.chat);
    const v = candidates[Math.floor(Math.random() * candidates.length)];
    if (!v) return;
    visitors = visitors.filter((x) => x !== v);
    const el = nodeOf.get(v.id);
    if (cardEl.dataset.id === v.id) cardEl.hidden = true;
    v.left = true;
    if (drawerId === v.id) { gone = v; drawDrawer(); } // the details stay open, marked as left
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
    v.idle = 0; v.unread = 1; v.msgs = 1;
    const el = nodeOf.get(v.id);
    if (el) { el.innerHTML = nodeHTML(v); classes(v, el); ripple(el, 'chat'); }
    feed('chat', v, 'بدأ محادثة');
    if (soundOn && Sound) Sound.play('webchat_new');
    layout();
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
      const before = ringOf(v), was = stateOf(v);
      v.sec += 1;
      if (v.idle >= 90) { if (Math.random() < 0.002) v.idle = 0; else v.idle += 1; } else if (!v.chat && v.idle > 50) v.idle += 1; else if (!v.chat && Math.random() < 0.0008) v.idle = 60; // now and then someone goes idle or comes back
      if (ringOf(v) !== before || stateOf(v) !== was) moved = true;
      const el = nodeOf.get(v.id);
      const t = el && el.querySelector('.ccv-time');
      if (t) t.textContent = clock(v.sec);
    });
    altEl.hidden || altEl.querySelectorAll('[data-ccv-t]').forEach((t) => { const v = visitors.find((x) => x.id === t.dataset.ccvT); if (v) t.textContent = clock(v.sec); });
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
  setView(view);
  // A few past events so the panel is not empty on first look.
  const recent = visitors.slice().sort((a, b) => a.sec - b.sec).slice(0, 6).reverse();
  recent.forEach((v) => feed(v.ad ? 'ad' : v.back ? 'back' : 'in', v, v.ad ? 'وصل من حملة إعلانية' : v.back ? 'عاد إلى الموقع' : 'وصل إلى الموقع',
    new Date(Date.now() - v.sec * 1000).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' })));
  setInterval(tick, 1000);
  setTimeout(arrive, 3500);
  schedule();
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 120); });
})();
