/* Contact center (Yeastar PBX): the call-center pages. Built in by tools/build_calls.py.

   One mount per page, <div class="ccc" data-ccc="VIEW">. This file draws the shared parts
   (one header row, the health bar, the call drawer, the ticket drawer, the dial pad, the in-call bar,
   the incoming-call card, modals, toasts) and the views calls · live · queues · team · tickets.
   cc-calls-report.js adds «report», cc-calls-setup.js adds «setup». Data and settings: cc-calls-data.js. */
(function () {
  'use strict';

  const root = document.querySelector('[data-ccc]');
  if (!root || !window.CCC) return;
  const C = window.CCC;
  const { S, E, EMPLOYEES, QUEUES, MODELS, customers, calls, tickets, TAGS, CAMPAIGNS, MIN, HOUR, DAY } = C;
  const [VIEW, SUB] = root.getAttribute('data-ccc').split(':');

  /* ------------------------------------------------------------------ helpers */

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function I(name, cls) {
    const nodes = (window.CCC_ICONS || {})[name];
    if (!nodes) return '';
    const inner = nodes.map(([tag, a]) => '<' + tag + ' ' + Object.keys(a).map(k => k + '="' + a[k] + '"').join(' ') + '/>').join('');
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ccc-i' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + inner + '</svg>';
  }
  const LOC = 'ar-u-nu-latn';
  const tFmt = new Intl.DateTimeFormat(LOC, { hour: 'numeric', minute: '2-digit' });
  const dFmt = new Intl.DateTimeFormat(LOC, { weekday: 'long', day: 'numeric', month: 'long' });
  const fullFmt = new Intl.DateTimeFormat(LOC, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const now = () => Date.now();
  const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

  function dur(sec) {
    if (!sec) return '';
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }
  function durWords(sec) {
    if (sec < 60) return sec + ' ث';
    const m = Math.round(sec / 60);
    return m < 60 ? m + ' د' : Math.floor(m / 60) + ' س ' + (m % 60 ? m % 60 + ' د' : '');
  }
  function rel(t) {
    const d = now() - t;
    if (d < 0) { const m = Math.round(-d / MIN); return m < 60 ? 'بعد ' + m + ' د' : 'بعد ' + Math.round(m / 60) + ' س'; }
    if (d < MIN) return 'الآن';
    if (d < HOUR) return 'منذ ' + Math.floor(d / MIN) + ' د';
    const sod = startOfDay(now());
    if (t >= sod) return 'اليوم ' + tFmt.format(t);
    if (t >= sod - DAY) return 'أمس ' + tFmt.format(t);
    return dFmt.format(t) + ' · ' + tFmt.format(t);
  }
  function dayLabel(t) {
    const sod = startOfDay(now());
    if (t >= sod) return 'اليوم';
    if (t >= sod - DAY) return 'أمس';
    return dFmt.format(t);
  }
  /* 9665XXXXXXXX → 05X XXX XXXX (the number people dial in Saudi Arabia). */
  function local(n) {
    if (!n) return '';
    const d = String(n).replace(/\D/g, '');
    if (d.startsWith('9665') && d.length === 12) { const l = '0' + d.slice(3); return l.slice(0, 3) + ' ' + l.slice(3, 6) + ' ' + l.slice(6); }
    return d;
  }
  function normalize(q) {
    let d = String(q).replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('05')) d = '966' + d.slice(1);
    else if (d.startsWith('5') && d.length === 9) d = '966' + d;
    return d;
  }
  const num = (n) => '<span class="ccc-num" dir="ltr" title="+' + esc(n) + '">' + esc(local(n)) + '</span>';
  const cust = (id) => customers.find(c => c.id === id);
  const emp = (ext) => EMPLOYEES.find(e => e.ext === ext);
  const queue = (n) => QUEUES.find(q => q.num === n);
  const custName = (c) => (c && c.name) || '';
  const initials = (name) => (name || '؟').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('');
  const model = () => MODELS[S.model];
  const can = (k) => { const f = C.FEATURES.find(x => x.k === k); return f && f[S.model][0] !== 'no'; };
  const isAdmin = () => S.role === 'admin';
  const meExt = () => (isAdmin() ? '1001' : '1003');
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);

  /* A missed call is handled when the customer was reached afterwards: an answered call either way,
     or a WhatsApp reply. Same definition as the report. */
  function handled(c) {
    if (c.status !== 'missed') return true;
    if (c.wa === 'replied') return true;
    return calls.some(x => x.cust && x.cust === c.cust && x.at > c.at && x.status === 'answered' && x.dir !== 'internal');
  }
  function customerCalls(id) { return calls.filter(c => c.cust === id); }
  function openTicketFor(custId) { return tickets.find(t => t.cust === custId && t.status === 'open'); }

  function saveCall(c, patch) {
    Object.assign(c, patch);
    E.calls[c.id] = Object.assign(E.calls[c.id] || {}, patch);
    C.saveEdits();
  }
  function saveTicket(t, patch) {
    Object.assign(t, patch);
    if (E.newTickets.some(x => x.id === t.id)) E.newTickets = E.newTickets.map(x => (x.id === t.id ? t : x));
    else E.tickets[t.id] = Object.assign(E.tickets[t.id] || {}, patch, { history: t.history });
    C.saveEdits();
  }
  function audit(text) { E.log.unshift({ at: now(), t: text }); E.log = E.log.slice(0, 60); C.saveEdits(); }

  /* ------------------------------------------------------------------ overlays: toast, modal, menus */

  const layer = document.createElement('div');
  layer.className = 'ccc-layer';
  document.body.appendChild(layer);
  layer.innerHTML = '<div class="ccc-toasts" aria-live="polite"></div><div data-slot="drawer"></div><div data-slot="modal"></div>'
    + '<div data-slot="dial"></div><div data-slot="bar"></div><div data-slot="next"></div><div data-slot="pop"></div>';
  const slot = (n) => layer.querySelector('[data-slot="' + n + '"]');

  function toast(text, kind, undo) {
    const el = document.createElement('div');
    el.className = 'ccc-toast ' + (kind || '');
    el.innerHTML = I(kind === 'err' ? 'circle-alert' : kind === 'warn' ? 'triangle-alert' : 'circle-check') + '<span>' + text + '</span>'
      + (undo ? '<button type="button">تراجع</button>' : '');
    layer.querySelector('.ccc-toasts').appendChild(el);
    if (undo) el.querySelector('button').onclick = () => { undo(); el.remove(); };
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4600);
  }

  function modal(title, body, actions, opts) {
    const o = opts || {};
    slot('modal').innerHTML = '<div class="ccc-scrim" data-act="modal-close"></div><div class="ccc-modal' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">'
      + '<div class="ccc-modal-h"><h3>' + title + '</h3><button type="button" class="ccc-ib" data-act="modal-close" aria-label="إغلاق">' + I('x') + '</button></div>'
      + '<div class="ccc-modal-b">' + body + '</div>'
      + (actions ? '<div class="ccc-modal-f">' + actions + '</div>' : '') + '</div>';
    const f = slot('modal').querySelector('input,textarea,select');
    if (f) setTimeout(() => f.focus(), 30);
  }
  const closeModal = () => { slot('modal').innerHTML = ''; };

  function confirmBox(title, text, okLabel, onOk, danger) {
    modal(title, '<p class="ccc-p">' + text + '</p>',
      '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><button type="button" class="ccc-btn ' + (danger ? 'danger' : 'pri') + '" data-act="modal-ok">' + okLabel + '</button>');
    ACT['modal-ok'] = () => { closeModal(); onOk(); };
  }

  /* Options menus: <div class="ccc-menu-w"><button data-act="menu">…</button><div class="ccc-menu" hidden>…</div></div> */
  function closeMenus(except) { root.ownerDocument.querySelectorAll('.ccc-menu').forEach(m => { if (m !== except) m.hidden = true; }); }

  /* ------------------------------------------------------------------ header + health bar */

  const GROUPS = {
    calls: [['calls', 'السجل', 'telephony.html', 'phone'], ['live', 'مباشر', 'telephony__live.html', 'activity'],
      ['queues', 'الطوابير', 'telephony__queues.html', 'route'], ['team', 'الموظفون', 'telephony__team.html', 'users']]
  };
  const TITLES = {
    calls: ['المكالمات', 'phone'], live: ['المكالمات', 'phone'], queues: ['المكالمات', 'phone'], team: ['المكالمات', 'phone'],
    tickets: ['متابعة المكالمات', 'ticket'], report: ['تقرير المكالمات', 'chart-column'], setup: ['الإعداد والربط', 'plug-zap']
  };

  function liveNow() { return LIVE.active.filter(a => a.state !== 'ended').length; }

  function header() {
    const [title, ic] = TITLES[VIEW];
    let seg = '';
    if (GROUPS.calls.some(g => g[0] === VIEW)) {
      const items = isAdmin() ? GROUPS.calls : GROUPS.calls.slice(0, 1);
      if (items.length > 1) {
        seg = '<nav class="ccc-seg" aria-label="أقسام المكالمات">' + items.map(g => '<a href="' + g[2] + '"' + (g[0] === VIEW ? ' class="on" aria-current="page"' : '') + '>'
          + I(g[3]) + g[1] + (g[0] === 'live' && S.sync.live && can('live') ? '<b class="ccc-dot-n">' + liveNow() + '</b>' : '') + '</a>').join('') + '</nav>';
      }
    }
    const pres = PRESENCE[S.presence];
    const myEmp = emp(meExt());
    return '<div class="ccc-head"><div class="ccc-head-s"><h1>' + I(ic) + title + '</h1>' + seg + '</div>'
      + '<div class="ccc-head-e">'
      + (S.connected ? '<span class="ccc-pbx" title="' + esc(S.pbx.host) + '"><i class="' + (S.sync.listener || !can('live') ? 'ok' : 'warn') + '"></i>' + esc(model().short) + ' · ' + esc(S.pbx.name) + '</span>' : '')
      + '<div class="ccc-menu-w"><button type="button" class="ccc-pres" data-act="menu" aria-haspopup="true" title="حالتي في الطوابير"><i class="' + pres.cls + '"></i>' + pres.label + '<small>' + (myEmp ? myEmp.ext : '') + '</small>' + I('chevron-down') + '</button>'
      + '<div class="ccc-menu" hidden><div class="ccc-menu-t">حالتي في الطوابير</div>' + Object.keys(PRESENCE).map(k => '<button type="button" data-act="presence" data-v="' + k + '"' + (k === S.presence ? ' class="on"' : '') + '><i class="ccc-pdot ' + PRESENCE[k].cls + '"></i>' + PRESENCE[k].label + '<small>' + PRESENCE[k].hint + '</small></button>').join('') + '</div></div>'
      + (() => { const n = callbackList().length; return '<button type="button" class="ccc-btn pri" data-act="dial-open"' + (n ? ' title="' + n + ' بانتظار معاودة الاتصال"' : '') + '>' + I('grid-3x3') + 'اتصال' + (n ? '<em class="ccc-dial-n">' + n + '</em>' : '') + '</button>'; })()
      + '<div class="ccc-menu-w"><button type="button" class="ccc-ib" data-act="menu" aria-haspopup="true" title="خيارات" aria-label="خيارات">' + I('ellipsis') + '</button>'
      + '<div class="ccc-menu end" hidden><div class="ccc-menu-t">عرض الصفحات كـ</div>'
      + '<button type="button" data-act="role" data-v="admin"' + (isAdmin() ? ' class="on"' : '') + '>' + I('shield-check') + 'مشرف<small>كل المكالمات والتقارير والإعداد</small></button>'
      + '<button type="button" data-act="role" data-v="agent"' + (!isAdmin() ? ' class="on"' : '') + '>' + I('headset') + 'موظف (نوره · 1003)<small>مكالماتي ومتابعاتي فقط</small></button>'
      + '<hr><button type="button" data-act="demo-pop">' + I('phone-incoming') + 'تجربة مكالمة واردة</button>'
      + '<a href="telephony__center.html#cycle">' + I('workflow') + 'دورة المكالمة</a>'
      + (VIEW === 'calls' && isAdmin() ? '<button type="button" data-act="export">' + I('download') + 'تصدير المكالمات (Excel)</button>' : '')
      + '<hr><button type="button" data-act="reset-demo">' + I('undo-2') + 'إعادة بيانات العرض</button></div></div>'
      + '</div></div>';
  }

  const PRESENCE = {
    available: { label: 'متاح', cls: 'ok', hint: 'تصلك مكالمات الطوابير' },
    pause: { label: 'استراحة', cls: 'warn', hint: 'لا تصلك مكالمات الطوابير' },
    meeting: { label: 'في اجتماع', cls: 'warn', hint: 'لا تصلك مكالمات الطوابير' },
    off: { label: 'غير متاح', cls: 'off', hint: 'خارج الطوابير' }
  };

  /* Problems in plain words, each with its fix. Stays until the problem is solved (as in the plan). */
  function issues() {
    const out = [];
    if (!S.connected) {
      out.push({ k: 'err', t: 'السنترال غير مربوط بكليك شات: لا تصل المكالمات.', a: '<a class="ccc-btn sm" href="telephony__center.html">ابدأ الربط</a>' });
      return out;
    }
    const unlinked = EMPLOYEES.filter(e => !e.user);
    const sod = startOfDay(now());
    const n = calls.filter(c => c.at >= sod - 6 * DAY && unlinked.some(e => e.ext === c.ext)).length;
    if (unlinked.length && n && isAdmin()) {
      out.push({ k: 'warn', t: n + ' مكالمة خلال الأسبوع على تحويلات غير مربوطة بموظف (' + unlinked.map(e => e.ext).join('، ') + ')، فلا تظهر في تقرير الموظفين.',
        a: '<a class="ccc-btn sm" href="telephony__extensions.html">ربط التحويلات</a>' });
    }
    if (can('live') && S.sync.live && !S.sync.listener) {
      out.push({ k: 'err', t: 'مستمع الأحداث الحية متوقف على السيرفر: المكالمات تظهر متأخرة حتى 10 دقائق.', a: '<a class="ccc-btn sm" href="telephony__center.html#sync">التفاصيل</a>' });
    }
    if (S.model === 'p520' && !S.archive.on && isAdmin()) {
      out.push({ k: 'info', t: 'P520 لا يتيح الـ API: لتشغيل التسجيلات هنا فعّل «التسجيلات عن طريق الأرشيف».', a: '<a class="ccc-btn sm" href="telephony__center.html#sync">تفعيل الأرشيف</a>' });
    }
    if (can('dial') && !S.api.ok && S.model !== 'p520') {
      out.push({ k: 'err', t: 'بيانات الـ API لم تعد تعمل (errcode 70087): ' + C.ERRCODES[70087], a: '<a class="ccc-btn sm" href="telephony__center.html#connect">تحديث البيانات</a>' });
    }
    return out;
  }
  let healthOpen = false;
  function healthBar() {
    const list = issues();
    if (!list.length) return '';
    const shown = healthOpen ? list : list.slice(0, 1);
    return '<div class="ccc-health">' + shown.map(x => '<div class="ccc-hl ' + x.k + '">' + I(x.k === 'info' ? 'info' : x.k === 'err' ? 'circle-alert' : 'triangle-alert') + '<span>' + x.t + '</span>' + x.a + '</div>').join('')
      + (list.length > 1 ? '<button type="button" class="ccc-hl-more" data-act="health-more">' + (healthOpen ? 'عرض أقل' : '+' + (list.length - 1) + ' تنبيه آخر') + '</button>' : '') + '</div>';
  }

  /* ------------------------------------------------------------------ calls view */

  const FKEY = 'cccFilter.v1';
  const F = Object.assign({ chip: 'all', q: '', emp: '', queue: '', outcome: '', tag: '', period: 'week', from: '', to: '', sort: 'new', view: 'list', len: '', rec: '', tk: '' }, (() => { try { return JSON.parse(localStorage.getItem(FKEY) || '{}'); } catch (e) { return {}; } })());
  let shown = 60;
  if (location.hash.length > 1) {
    const h = new URLSearchParams(location.hash.slice(1));
    ['chip', 'emp', 'queue', 'outcome', 'period'].forEach(k => { if (h.has(k)) F[k] = h.get(k); });
  }
  const saveF = () => { try { localStorage.setItem(FKEY, JSON.stringify(F)); } catch (e) { /* ignore */ } };

  /* Tabs over the log; the two admin-only views (no employee, internal) live in the filter menu. */
  const CHIPS = [['all', 'الكل'], ['in', 'واردة'], ['out', 'صادرة'], ['missed', 'فائتة'], ['unreached', 'لم يُتواصل معها', 'warn'], ['new', 'أرقام جديدة']];
  const SPECIAL = [['noemp', 'بدون موظف'], ['internal', 'المكالمات الداخلية']];
  const PERIODS = [['today', 'اليوم'], ['yesterday', 'أمس'], ['week', 'آخر 7 أيام'], ['month', 'آخر 14 يوماً'], ['custom', 'فترة محددة']];
  const SORTS = [['new', 'الأحدث أولاً'], ['old', 'الأقدم أولاً'], ['long', 'الأطول مدة'], ['ring', 'الأطول انتظاراً'], ['many', 'الأكثر اتصالاً'], ['name', 'اسم العميل']];
  const LENS = [['', 'أي مدة'], ['short', 'أقل من دقيقة'], ['mid', 'من 1 إلى 5 دقائق'], ['long', 'أكثر من 5 دقائق']];
  const ymd = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const parseYmd = (v) => { const [y, m, d] = String(v).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

  function periodRange(p) {
    const sod = startOfDay(now());
    if (p === 'today') return [sod, Infinity];
    if (p === 'yesterday') return [sod - DAY, sod];
    if (p === 'week') return [sod - 6 * DAY, Infinity];
    if (p === 'custom' && F.from) { const a = parseYmd(F.from); const b = F.to ? parseYmd(F.to) + DAY : Infinity; return [Math.min(a, b), Math.max(a, b)]; }
    if (p === 'month') return [sod - 13 * DAY, Infinity];
    return [0, Infinity];
  }

  /* The range of the same length just before, for the «compared with» figures in the stats. */
  function prevRange() {
    const [a, b0] = periodRange(F.period);
    // Today compares with all of yesterday, the last 7 days with the 7 days before.
    const span = b0 === Infinity ? Math.round((startOfDay(now()) + DAY - a) / DAY) * DAY : b0 - a;
    return [a - span, a];
  }
  function filtered(chip, range) {
    const [a, b] = range || periodRange(F.period);
    const q = F.q.trim();
    const nq = normalize(q);
    return calls.filter(c => {
      if (c.at < a || c.at >= b) return false;
      if (!isAdmin() && c.ext !== meExt()) return false;
      const k = chip || F.chip;
      if (k === 'internal') { if (c.dir !== 'internal') return false; }
      else if (c.dir === 'internal') return false;
      if (k === 'in' && c.dir !== 'in') return false;
      if (k === 'out' && c.dir !== 'out') return false;
      if (k === 'missed' && c.status !== 'missed') return false;
      if (k === 'unreached' && (c.status !== 'missed' || handled(c))) return false;
      if (k === 'new') { const cu = cust(c.cust); if (!cu || !cu.fromCall) return false; }
      if (k === 'noemp') { const e = emp(c.ext); if (e && e.user) return false; }
      if (F.emp && c.ext !== F.emp) return false;
      if (F.queue && c.queue !== F.queue) return false;
      if (F.outcome === '_none' && (c.outcome || c.status !== 'answered')) return false;
      if (F.outcome && F.outcome !== '_none' && c.outcome !== F.outcome) return false;
      if (F.tag) { const cu = cust(c.cust); if (!cu || !(cu.tags || []).includes(F.tag)) return false; }
      if (F.len === 'short' && !(c.status === 'answered' && c.talk < 60)) return false;
      if (F.len === 'mid' && !(c.talk >= 60 && c.talk <= 300)) return false;
      if (F.len === 'long' && !(c.talk > 300)) return false;
      if (F.rec === 'yes' && c.rec !== 'ready') return false;
      if (F.rec === 'note' && !c.note) return false;
      if (F.rec === 'none' && (c.outcome || c.status !== 'answered')) return false;
      if (F.tk === 'open') { const t = c.ticket && tickets.find(x => x.id === c.ticket); if (!t || t.status !== 'open') return false; }
      if (q) {
        const cu = cust(c.cust);
        const hay = (custName(cu) + ' ' + c.id).toLowerCase();
        const phones = cu ? cu.phones : [];
        if (!hay.includes(q.toLowerCase()) && !(nq.length >= 3 && phones.some(p => p.includes(nq)))) return false;
      }
      return true;
    });
  }

  /* Consecutive calls from the same number with the same result fold into one row («×3»). */
  function grouped(list) {
    const out = [];
    list.forEach(c => {
      const last = out[out.length - 1];
      if (last && c.cust && last.c.cust === c.cust && last.c.status === c.status && last.c.dir === c.dir && last.items[last.items.length - 1].at - c.at < 2 * HOUR
        && dayLabel(last.c.at) === dayLabel(c.at)) last.items.push(c);
      else out.push({ c, items: [c] });
    });
    return out;
  }

  /* Stats for what is on screen: they follow the period and every filter (not the tab), and compare
     with the period of the same length just before. */
  function periodName() {
    if (F.period === 'custom' && F.from) return F.to && F.to !== F.from ? dFmt.format(parseYmd(F.from)) + ' – ' + dFmt.format(parseYmd(F.to)) : dFmt.format(parseYmd(F.from));
    return (PERIODS.find(p => p[0] === F.period) || PERIODS[2])[1];
  }
  function median(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
  function callbackDelay(c) {
    const x = calls.filter(y => y.cust === c.cust && y.at > c.at && y.status === 'answered' && y.dir !== 'internal').pop();
    return x ? x.at - c.at : null;
  }
  function kpis() {
    const cur = filtered('all');
    const prev = F.period === 'month' ? null : filtered('all', prevRange());
    const inc = (l) => l.filter(c => c.dir === 'in');
    const rate = (l) => pct(inc(l).filter(c => c.status === 'answered').length, inc(l).length);
    const unr = cur.filter(c => c.dir === 'in' && c.status === 'missed' && !handled(c));
    const delays = cur.filter(c => c.dir === 'in' && c.status === 'missed').map(callbackDelay).filter(x => x != null);
    const med = median(delays);
    const inHour = pct(delays.filter(d => d <= HOUR).length, delays.length);
    const people = [...new Set(cur.filter(c => c.cust).map(c => c.cust))];
    const [a] = periodRange(F.period);
    const firsts = people.filter(id => !calls.some(c => c.cust === id && c.at < a)).length;
    const answered = cur.filter(c => c.status === 'answered');
    const avg = answered.length ? Math.round(answered.reduce((t, c) => t + c.talk, 0) / answered.length) : 0;
    // Spark: per hour for one day, per day otherwise.
    const [ra, rb0] = periodRange(F.period); const rb = Math.min(rb0, now());
    const oneDay = rb - ra <= DAY + 1;
    const buckets = oneDay ? Array.from({ length: 24 }, (_, i) => [i, 0]) : [];
    if (!oneDay) for (let t = startOfDay(Math.max(ra, now() - 13 * DAY)); t < rb; t += DAY) buckets.push([t, 0]);
    cur.forEach(c => {
      if (oneDay) { const h = new Date(c.at).getHours(); const b = buckets.find(x => x[0] === h); if (b) b[1]++; }
      else { const b = buckets.find(x => x[0] === startOfDay(c.at)); if (b) b[1]++; }
    });
    const hours = {}; cur.forEach(c => { const h = new Date(c.at).getHours(); hours[h] = (hours[h] || 0) + 1; });
    const peak = Object.keys(hours).sort((x, y) => hours[y] - hours[x])[0];
    const peakTxt = peak != null ? tFmt.format(new Date(2026, 0, 1, Number(peak))) : '';
    const mx = Math.max(1, ...buckets.map(b => b[1]));
    const spark = '<span class="ccc-spark" aria-hidden="true">' + buckets.map(b => '<i style="height:' + Math.max(6, Math.round(b[1] / mx * 100)) + '%" title="' + b[1] + '"></i>').join('') + '</span>';
    const delta = (now_, was, good, unit) => {
      if (!prev || was == null) return '';
      const d = unit === 'pt' ? now_ - was : (was ? Math.round((now_ - was) / was * 100) : (now_ ? 100 : 0));
      if (!d) return '<i class="ccc-kd same">كما كان</i>';
      const up = d > 0; const ok = good === 'up' ? up : !up;
      return '<i class="ccc-kd ' + (ok ? 'ok' : 'bad') + '" title="مقارنة بالفترة السابقة">' + I(up ? 'trending-up' : 'trending-down') + Math.abs(d) + (unit === 'pt' ? ' نقطة' : '%') + '</i>';
    };
    const tile = (act, label, value, sub, extra, cls) => '<button type="button" class="ccc-m ' + (cls || '') + '"' + (act ? ' data-act="kpi" data-chip="' + act + '"' : ' disabled') + '>'
      + '<span class="ccc-m-l">' + label + '</span><span class="ccc-m-v">' + value + '</span><small>' + sub + '</small>' + (extra || '') + '</button>';
    const quick = '<div class="ccc-kpiq" role="group" aria-label="فترة الإحصاءات">' + PERIODS.filter(p => p[0] !== 'custom' && p[0] !== 'yesterday').map(([k, l]) => '<button type="button" data-act="period" data-v="' + k + '"' + (F.period === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
    return '<section class="ccc-sum"><header class="ccc-sum-h"><div><h2>ملخص ' + esc(periodName()) + '</h2><small>' + (F.emp || F.queue || F.tag || F.outcome || F.q || F.len || F.rec || F.tk ? 'حسب التصفية الحالية' : (isAdmin() ? 'كل الموظفين' : 'مكالماتي')) + (prev ? ' · مقارنة بالفترة السابقة' : '') + '</small></div>' + quick + '</header>'
      + '<div class="ccc-sum-g">'
      + tile('all', 'حجم المكالمات', '<b>' + cur.length + '</b>' + delta(cur.length, prev && prev.length, 'up'), inc(cur).length + ' واردة · ' + (cur.length - inc(cur).length) + ' صادرة' + (peakTxt ? ' · الذروة ' + peakTxt : ''), spark, 'wide')
      + tile('in', 'نسبة الرد', '<b>' + rate(cur) + '%</b>' + delta(rate(cur), prev && rate(prev), 'up', 'pt'), inc(cur).filter(c => c.status === 'answered').length + ' من ' + inc(cur).length + ' مكالمة واردة', '<span class="ccc-kbar"><i style="width:' + rate(cur) + '%"></i></span>')
      + tile('unreached', 'بانتظار المعاودة', '<b>' + unr.length + '</b>', unr.length ? 'أقدمها ' + rel(Math.min(...unr.map(c => c.at))) : 'لا أحد ينتظر', unr.length ? '<span class="ccc-kgo">عرضهم' + I('chevron-left') + '</span>' : '', unr.length ? 'warn' : 'good')
      + tile('', 'سرعة المعاودة', '<b>' + (delays.length ? durWords(Math.round(med / 1000)) : '—') + '</b>', delays.length ? inHour + '% خلال ساعة من الفائتة' : 'لا توجد فائتة في الفترة', '', delays.length && med > 2 * HOUR ? 'warn' : '')
      + tile('', 'المتصلون', '<b>' + people.length + '</b>', firsts + ' لأول مرة · ' + (people.length - firsts) + ' متكررون', '')
      + tile('', 'متوسط المحادثة', '<b dir="ltr">' + (dur(avg) || '0:00') + '</b>', answered.length + ' مكالمة مُجابة', '')
      + '</div></section>';
  }

  function dirIcon(c) {
    const cls = c.status === 'answered' ? 'ok' : c.status === 'missed' ? 'miss' : 'none';
    const ic = c.dir === 'internal' ? 'arrow-right-left' : c.status === 'missed' ? 'phone-missed' : c.dir === 'out' ? 'phone-outgoing' : 'phone-incoming';
    const label = (c.dir === 'in' ? 'واردة' : c.dir === 'out' ? 'صادرة' : 'داخلية') + ' · ' + STATUS[c.status];
    return '<span class="ccc-dir ' + cls + '" title="' + label + '">' + I(ic) + '</span>';
  }
  const STATUS = { answered: 'تم الرد', missed: 'فائتة', noanswer: 'لم يُرد', busy: 'مشغول', failed: 'فشلت' };

  function empCell(c) {
    if (c.dir === 'internal') return '<span class="ccc-emp"><b>' + esc(nameOfExt(c.from)) + ' ← ' + esc(nameOfExt(c.to)) + '</b><small dir="ltr">' + c.from + ' → ' + c.to + '</small></span>';
    const e = emp(c.ext);
    const q = queue(c.queue);
    const qChip = q ? '<em class="ccc-q" title="' + esc(q.name) + '">' + esc(q.name.replace('طابور ', '').replace('مجموعة ', '')) + '</em>' : '';
    if (c.status === 'missed') return '<span class="ccc-emp"><b class="mut">لم يرد أحد</b>' + (qChip ? '<small>' + qChip + '</small>' : '') + ivrSm(c) + '</span>';
    if (!e || !e.user) return '<span class="ccc-emp"><b class="mut">التحويلة ' + c.ext + '</b><small><a class="ccc-unl" href="telephony__extensions.html" title="هذه التحويلة غير مربوطة بموظف. اضغط لربطها.">' + I('link') + 'غير مربوطة</a>' + qChip + '</small></span>';
    return '<span class="ccc-emp"><b>' + esc(e.name) + '</b><small><span dir="ltr">' + e.ext + '</span>' + qChip + '</small>' + ivrSm(c) + '</span>';
  }
  function ivrSm(c) {
    const ivr = (c.stages || []).find(x => x.k === 'ivr');
    const t = c.transfer && emp(c.transfer);
    if (!ivr && !t) return '';
    return '<small class="ccc-via">' + (ivr ? '<i title="' + esc(ivr.t) + '">' + I('hash') + 'IVR ' + esc(ivr.key || '') + '</i>' : '') + (t ? '<i class="tr">' + I('phone-forwarded') + 'حُوّلت إلى ' + esc(t.name.split(' ')[0]) + '</i>' : '') + '</small>';
  }
  function nameOfExt(x) { const e = emp(x); return e && e.user ? e.name.split(' ')[0] : x; }

  /* The number in the Saudi grouping (05X XXX XXXX); one click copies it. */
  function phoneBtn(n, cls) {
    if (!n) return '';
    const parts = local(n).split(' ');
    return '<button type="button" class="ccc-phone' + (cls ? ' ' + cls : '') + '" dir="ltr" data-act="copy-num" data-v="' + esc(parts.join('')) + '" title="نسخ الرقم · +' + esc(n) + '">'
      + '<span>' + parts.map(esc).join('<i></i>') + '</span>' + I('copy') + '</button>';
  }
  /* The way the call went: IVR choice › queue › who answered › transfer. */
  function pathOf(c) {
    const out = [];
    if (c.dir === 'internal') return out;
    if (c.dir === 'out') { out.push(['phone-outgoing', 'من التحويلة ' + c.ext]); if (c.trunk) out.push(['hash', c.trunk === '920012346' ? 'خط المبيعات' : 'الخط الرئيسي']); return out; }
    const ivr = (c.stages || []).find(x => x.k === 'ivr');
    if (ivr) out.push(['hash', 'IVR ' + (ivr.key || '')]);
    const q = queue(c.queue); if (q) out.push(['route', q.name.replace('طابور ', '').replace('مجموعة ', '')]);
    if (c.status === 'answered') { const e = emp(c.ext); out.push(['headset', e && e.user ? e.name.split(' ')[0] : 'التحويلة ' + c.ext]); }
    else out.push(['phone-missed', 'لم يرد أحد']);
    if (c.transfer) { const t = emp(c.transfer); out.push(['phone-forwarded', 'حُوّلت إلى ' + (t ? t.name.split(' ')[0] : c.transfer), 'tr']); }
    return out;
  }
  const pathLine = (c, cls) => { const p = pathOf(c); return p.length ? '<span class="ccc-path' + (cls ? ' ' + cls : '') + '">' + p.map(x => '<i' + (x[2] ? ' class="' + x[2] + '"' : '') + '>' + I(x[0]) + esc(x[1]) + '</i>').join('<b>' + I('chevron-left') + '</b>') + '</span>' : ''; };

  /* How often this customer called before this call: first call, or a repeat caller. */
  function callerBadge(c, cu) {
    if (c.dir !== 'in' || !cu) return '';
    const prior = calls.filter(x => x.cust === cu.id && x.dir === 'in' && x.at < c.at).length;
    if (!prior) return '<em class="ccc-cb first" title="أول مرة يتصل فيها هذا الرقم">' + I('sparkles') + 'أول اتصال</em>';
    return '<em class="ccc-cb rep" title="عدد مكالماته الواردة قبل هذه المكالمة">' + I('repeat') + (prior === 1 ? 'اتصل مرة سابقة' : prior === 2 ? 'اتصل مرتين سابقاً' : 'اتصل ' + prior + ' مرات سابقاً') + '</em>';
  }
  function custCell(c, count) {
    if (c.dir === 'internal') return '<span class="ccc-cu"><b>مكالمة داخلية</b><small>بين تحويلتين</small></span>';
    const cu = cust(c.cust);
    const nm = custName(cu);
    const tags = (cu && cu.tags) || [];
    const lt = tags.filter(k => k !== 'vip');
    const addTag = cu ? '<button type="button" class="ccc-addtag" data-act="tag-edit" data-cust="' + cu.id + '" title="إضافة تصنيف" aria-label="إضافة تصنيف">' + I('tag') + (lt.length ? '' : 'تصنيف') + '</button>' : '';
    return '<span class="ccc-cu"><span class="ccc-cu-n">' + (nm ? '<b>' + esc(nm) + '</b>' : '<b class="mut">بدون اسم</b>')
      + (tags.includes('vip') ? '<span class="ccc-dx-star" title="عميل مهم">' + I('star') + '</span>' : '')
      + (count > 1 ? '<em class="ccc-x" title="' + count + ' مكالمات متتالية">×' + count + '</em>' : '')
      + (cu && cu.fromCall && !nm ? '<button type="button" class="ccc-addname" data-act="add-name" data-cust="' + cu.id + '" title="إضافة اسم">' + I('user-plus') + '</button>' : '')
      + (lt.length ? '' : addTag) + '</span><span class="ccc-cu-p">' + (cu ? phoneBtn(cu.phones[0]) : '')
      + (cu && cu.kind !== 'عميل' ? '<em class="ccc-kind">' + esc(cu.kind) + '</em>' : '') + callerBadge(c, cu) + '</span>'
      + (cu && lt.length ? '<span class="ccc-cu-t">' + lt.slice(0, 2).map(k => tagPill(k)).join('') + (lt.length > 2 ? '<i class="ccc-tag muted">+' + (lt.length - 2) + '</i>' : '') + addTag + '</span>' : '')
      + '</span>';
  }

  function badges(c) {
    const b = [];
    if (c.status === 'missed') b.push(handled(c) ? '<em class="ccc-b ok">' + I('check') + 'تم التواصل</em>' : '<em class="ccc-b warn">' + I('hourglass') + 'لم يُتواصل</em>');
    if (c.ticket) { const t = tickets.find(x => x.id === c.ticket); if (t && t.status === 'open') b.push('<em class="ccc-b">' + I('ticket') + 'تذكرة #' + t.id + '</em>'); }
    if (c.wa) b.push('<em class="ccc-b' + (c.wa === 'failed' ? ' err' : '') + '" title="' + WA[c.wa] + '">' + I('message-circle') + WA_SHORT[c.wa] + '</em>');
    if (c.outcome) b.push('<em class="ccc-b out">' + esc(c.outcome) + '</em>');
    if (c.note) b.push('<em class="ccc-b ic" title="' + esc(c.note) + '">' + I('sticky-note') + '</em>');
    return b.join('');
  }
  const WA = { sent: 'أُرسل قالب واتساب', read: 'أُرسل قالب واتساب وقُرئ', replied: 'ردّ العميل على واتساب', failed: 'تعذّر إرسال واتساب' };
  const WA_SHORT = { sent: 'أُرسل', read: 'قُرئ', replied: 'ردّ', failed: 'فشل' };

  function rowActions(c) {
    if (c.dir === 'internal') return '';
    const cu = cust(c.cust);
    return '<span class="ccc-acts">'
      + '<button type="button" class="ccc-ib sm" data-act="call" data-num="' + (cu ? cu.phones[0] : '') + '" data-cust="' + (cu ? cu.id : '') + '" title="اتصال">' + I('phone') + '</button>'
      + '<button type="button" class="ccc-ib sm" data-act="wa" data-cust="' + (cu ? cu.id : '') + '" title="واتساب">' + I('message-circle') + '</button>'
      + (c.rec === 'ready' ? '<button type="button" class="ccc-ib sm" data-act="open-call" data-id="' + c.id + '" data-focus="rec" title="تشغيل التسجيل">' + I('play') + '</button>' : '')
      + '<button type="button" class="ccc-ib sm" data-act="open-call" data-id="' + c.id + '" data-focus="note" title="ملاحظة ونتيجة">' + I('square-pen') + '</button>'
      + '<button type="button" class="ccc-ib sm" data-act="share" data-id="' + c.id + '" title="مشاركة" aria-label="مشاركة">' + I('share-2') + '</button></span>';
  }

  const narrow = () => window.matchMedia('(max-width: 760px)').matches;
  let wasNarrow = narrow();
  window.addEventListener('resize', () => { if (narrow() !== wasNarrow) { wasNarrow = narrow(); if (VIEW === 'calls') render(); } });
  function sortRows(list) {
    if (F.sort === 'new' || F.sort === 'old') {
      const rows = grouped(list);
      return F.sort === 'old' ? rows.reverse().map(r => ({ c: r.items[r.items.length - 1], items: r.items })) : rows;
    }
    const cnt = {}; list.forEach(c => { if (c.cust) cnt[c.cust] = (cnt[c.cust] || 0) + 1; });
    const by = {
      long: (a, b) => b.talk - a.talk, ring: (a, b) => b.wait - a.wait,
      many: (a, b) => (cnt[b.cust] || 0) - (cnt[a.cust] || 0) || b.at - a.at,
      name: (a, b) => (custName(cust(a.cust)) || 'ي').localeCompare(custName(cust(b.cust)) || 'ي', 'ar') || b.at - a.at
    }[F.sort];
    return list.slice().sort(by).map(c => ({ c, items: [c] }));
  }

  /* Active filters as chips you can remove one by one. */
  function activeChips() {
    const out = [];
    const add = (k, label) => out.push('<button type="button" data-act="unfilter" data-k="' + k + '">' + label + I('x') + '</button>');
    if (F.q) add('q', 'بحث: «' + esc(F.q) + '»');
    if (F.emp) add('emp', 'الموظف: ' + esc(emp(F.emp) ? emp(F.emp).name : F.emp));
    if (F.queue) add('queue', esc(queue(F.queue) ? queue(F.queue).name : F.queue));
    if (F.outcome) add('outcome', 'النتيجة: ' + (F.outcome === '_none' ? 'بدون نتيجة' : esc(F.outcome)));
    if (F.tag && TAGS[F.tag]) add('tag', 'التصنيف: ' + esc(TAGS[F.tag].name));
    if (F.len) add('len', 'المدة: ' + LENS.find(x => x[0] === F.len)[1]);
    if (F.rec) add('rec', { yes: 'لها تسجيل', note: 'لها ملاحظة', none: 'بدون نتيجة' }[F.rec]);
    if (F.tk) add('tk', 'لها تذكرة مفتوحة');
    const sp = SPECIAL.find(x => x[0] === F.chip); if (sp) add('chip', sp[1]);
    return out.length ? '<div class="ccc-active">' + out.join('') + (out.length > 1 ? '<button type="button" class="clr" data-act="clear-filters">مسح الكل</button>' : '') + '</div>' : '';
  }

  function callCard(c, items) {
    const cu = cust(c.cust);
    const nm = custName(cu);
    const lt = cu ? (cu.tags || []).filter(k => k !== 'vip') : [];
    const e = emp(c.ext);
    const who = c.dir === 'internal' ? esc(nameOfExt(c.from)) + ' ← ' + esc(nameOfExt(c.to)) : c.status === 'missed' ? '<span class="mut">لم يرد أحد</span>' : esc(e && e.user ? e.name : 'التحويلة ' + c.ext);
    return '<div class="ccc-card' + (c.status === 'missed' && !handled(c) ? ' unr' : '') + '" tabindex="0" data-act="open-call" data-id="' + c.id + '">'
      + '<div class="ccc-card-h">' + dirIcon(c) + '<span class="ccc-card-n"><b>' + (c.dir === 'internal' ? 'مكالمة داخلية' : nm ? esc(nm) : '<span class="mut">بدون اسم</span>')
      + (cu && (cu.tags || []).includes('vip') ? '<span class="ccc-dx-star">' + I('star') + '</span>' : '') + (items.length > 1 ? '<em class="ccc-x">×' + items.length + '</em>' : '') + '</b>'
      + (cu ? phoneBtn(cu.phones[0]) : '') + '</span>'
      + '<span class="ccc-card-t" title="' + esc(fullFmt.format(c.at)) + '"><b>' + tFmt.format(c.at) + '</b><small>' + (now() - c.at < HOUR ? rel(c.at) : c.dir === 'in' ? 'واردة' : c.dir === 'out' ? 'صادرة' : 'داخلية') + '</small></span></div>'
      + (cu ? '<div class="ccc-card-l">' + callerBadge(c, cu) + lt.slice(0, 3).map(k => tagPill(k)).join('') + '<button type="button" class="ccc-addtag" data-act="tag-edit" data-cust="' + cu.id + '" title="إضافة تصنيف">' + I('tag') + (lt.length ? '' : 'تصنيف') + '</button></div>' : '')
      + '<div class="ccc-card-m"><div class="ccc-card-d">' + (c.status === 'answered'
        ? '<span class="ok">' + I('clock') + '<b dir="ltr">' + dur(c.talk) + '</b><small>مدة المكالمة</small></span>' + (c.dir === 'in' ? '<span>' + I('hourglass') + '<b>' + c.wait + ' ث</b><small>انتظار</small></span>' : '')
        : '<span class="bad">' + I('bell') + '<b>' + c.ring + ' ث</b><small>' + (c.dir === 'in' ? 'رنّت دون رد' : 'لم يرد العميل') + '</small></span>')
        + (c.rec === 'ready' ? '<span>' + I('audio-lines') + '<small>مسجّلة</small></span>' : '') + '</div>'
      + (c.dir === 'internal' ? '<span class="ccc-path"><i>' + I('headset') + who + '</i></span>' : pathLine(c)) + '</div>'
      + '<div class="ccc-card-f"><span class="ccc-bs">' + badges(c) + '</span>' + rowActions(c) + '</div></div>';
  }

  function viewCalls() {
    const list = filtered();
    const rows = sortRows(list);
    const byDate = F.sort === 'new' || F.sort === 'old';
    const empOpts = EMPLOYEES.map(e => '<option value="' + e.ext + '"' + (F.emp === e.ext ? ' selected' : '') + '>' + esc(e.user ? e.name : 'التحويلة ' + e.ext) + ' · ' + e.ext + '</option>').join('');
    const sp = SPECIAL.find(x => x[0] === F.chip);
    const nF = ['emp', 'queue', 'outcome', 'tag', 'len', 'rec', 'tk'].filter(k => F[k]).length + (sp ? 1 : 0);
    const sel = (k, label, opts) => '<label>' + label + '<select class="ccc-sel" data-in="' + k + '">' + opts.map(o => '<option value="' + o[0] + '"' + (F[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
    let html = kpis() + '<section class="ccc-logp">'
      + '<div class="ccc-filters ccc-lbar"><nav class="ccc-ltabs" role="tablist" aria-label="نوع المكالمات">' + CHIPS.map(([k, l, tone]) => {
        const n = filtered(k).length;
        return '<button type="button" role="tab" data-act="chip" data-v="' + k + '" aria-selected="' + (F.chip === k) + '"' + (F.chip === k ? ' class="on"' : '') + '>' + l + '<em class="' + (tone && n ? tone : '') + '">' + n + '</em></button>';
      }).join('') + '</nav>'
      + '<div class="ccc-fl-e"><label class="ccc-search">' + I('search') + '<input type="search" data-in="q" value="' + esc(F.q) + '" placeholder="الاسم أو الرقم (05… أو 966…)"></label>'
      // date
      + '<div class="ccc-menu-w"><button type="button" class="ccc-btn' + (F.period === 'custom' ? ' act' : '') + '" data-act="menu" title="الفترة">' + I('calendar') + esc(periodName()) + I('chevron-down') + '</button>'
      + '<div class="ccc-menu end form ccc-datem" hidden><div class="ccc-menu-t">الفترة</div><div class="ccc-presets">' + PERIODS.filter(p => p[0] !== 'custom').map(([k, l]) => '<button type="button" data-act="period" data-v="' + k + '"' + (F.period === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>'
      + '<div class="ccc-menu-t">فترة محددة</div><div class="ccc-range"><label>من<input type="date" class="ccc-in sm" data-f="from" value="' + esc(F.from || ymd(now() - 6 * DAY)) + '" min="' + ymd(now() - 13 * DAY) + '" max="' + ymd(now()) + '"></label>'
      + '<label>إلى<input type="date" class="ccc-in sm" data-f="to" value="' + esc(F.to || ymd(now())) + '" min="' + ymd(now() - 13 * DAY) + '" max="' + ymd(now()) + '"></label></div>'
      + '<button type="button" class="ccc-btn sm pri" data-act="period-apply">تطبيق</button></div></div>'
      // sort
      + '<label class="ccc-sortw" title="الترتيب">' + I('arrow-up-down') + '<select class="ccc-sel" data-in="sort" aria-label="الترتيب">' + SORTS.map(([k, l]) => '<option value="' + k + '"' + (F.sort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      // filters
      + '<div class="ccc-menu-w"><button type="button" class="ccc-btn' + (nF ? ' act' : '') + '" data-act="menu">' + I('funnel') + 'تصفية' + (nF ? '<b class="ccc-cnt">' + nF + '</b>' : '') + '</button>'
      + '<div class="ccc-menu end form wide" hidden><div class="ccc-fgrid">'
      + (isAdmin() ? '<label>الموظف<select class="ccc-sel" data-in="emp"><option value="">كل الموظفين</option>' + empOpts + '</select></label>' : '')
      + '<label>الطابور أو المجموعة<select class="ccc-sel" data-in="queue"><option value="">كل الطوابير</option>' + QUEUES.map(q => '<option value="' + q.num + '"' + (F.queue === q.num ? ' selected' : '') + '>' + esc(q.name) + ' · ' + q.num + '</option>').join('') + '</select></label>'
      + '<label>نتيجة المكالمة<select class="ccc-sel" data-in="outcome"><option value="">كل النتائج</option><option value="_none"' + (F.outcome === '_none' ? ' selected' : '') + '>بدون نتيجة بعد</option>' + S.outcomes.map(o => '<option' + (F.outcome === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>'
      + sel('tag', 'تصنيف العميل', [['', 'كل التصنيفات']].concat(Object.keys(TAGS).map(k => [k, TAGS[k].name])))
      + sel('len', 'مدة المحادثة', LENS)
      + sel('rec', 'التسجيل والملاحظات', [['', 'الكل'], ['yes', 'لها تسجيل'], ['note', 'لها ملاحظة']])
      + sel('tk', 'التذاكر', [['', 'الكل'], ['open', 'لها تذكرة مفتوحة']])
      + (isAdmin() ? '<label>عرض خاص<select class="ccc-sel" data-in="special"><option value="">—</option>' + SPECIAL.map(x => '<option value="' + x[0] + '"' + (F.chip === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label>' : '')
      + '</div><button type="button" class="ccc-btn sm" data-act="clear-filters">مسح التصفية</button></div></div>'
      // view
      + '<div class="ccc-seg sm ccc-viewt" role="group" aria-label="شكل العرض"><button type="button" data-act="view" data-v="list" title="جدول" aria-label="جدول"' + (F.view !== 'cards' ? ' class="on"' : '') + '>' + I('list') + '</button>'
      + '<button type="button" data-act="view" data-v="cards" title="بطاقات" aria-label="بطاقات"' + (F.view === 'cards' ? ' class="on"' : '') + '>' + I('layout-grid') + '</button></div>'
      + '</div></div>' + activeChips();

    if (F.chip === 'internal') html += '<p class="ccc-hint">' + I('info') + 'مكالمات بين التحويلات. لا تُحسب أبداً في مؤشرات العملاء.</p>';
    if (F.chip === 'unreached') html += '<p class="ccc-hint">' + I('info') + 'مكالمات فائتة من عملاء لم يتحدث معهم أحد منذ ذلك الوقت، لا هاتفياً ولا على واتساب.</p>';

    if (!rows.length) {
      html += '<div class="ccc-empty">' + I('phone') + '<b>' + (calls.length ? 'لا توجد مكالمات بهذه التصفية.' : 'لا توجد مكالمات بعد.') + '</b><span>' + (calls.length ? 'جرّب فترة أطول أو امسح التصفية.' : 'تظهر هنا فور أن يرسلها السنترال.') + '</span></div>';
      return html + '</section>';
    }
    const cards = F.view === 'cards' || narrow();
    html += cards ? '<div class="ccc-cards">' : '<div class="ccc-table" role="table" aria-label="المكالمات"><div class="ccc-tr ccc-th" role="row"><span></span><span>العميل</span><span>الموظف</span><span>المدة</span><span>الوقت</span><span>الحالة</span></div>';
    let lastDay = '';
    rows.slice(0, shown).forEach(({ c, items }) => {
      const dl = dayLabel(c.at);
      if (byDate && dl !== lastDay) { lastDay = dl; html += '<div class="ccc-day">' + dl + '<small>' + list.filter(x => dayLabel(x.at) === dl).length + ' مكالمة</small></div>'; }
      if (cards) { html += callCard(c, items); return; }
      html += '<div class="ccc-tr' + (c.status === 'missed' && !handled(c) ? ' unr' : '') + '" role="row" tabindex="0" data-act="open-call" data-id="' + c.id + '">'
        + '<span>' + dirIcon(c) + '</span>' + custCell(c, items.length) + empCell(c)
        + '<span class="ccc-dur">' + (c.status === 'answered' ? '<b dir="ltr">' + dur(c.talk) + '</b>' + (c.dir === 'in' ? '<small title="انتظار العميل قبل الرد">انتظر ' + c.wait + ' ث</small>' : '') : '<small title="مدة الرنين">' + I('bell') + c.ring + ' ث</small>') + '</span>'
        + '<span class="ccc-time" title="' + esc(fullFmt.format(c.at)) + '">' + rel(c.at) + '</span>'
        + '<span class="ccc-bs">' + badges(c) + '</span>' + rowActions(c) + '</div>';
    });
    html += '</div>';
    if (rows.length > shown) html += '<div class="ccc-more"><button type="button" class="ccc-btn" data-act="more">عرض ' + Math.min(60, rows.length - shown) + ' مكالمة أخرى</button><small>' + shown + ' من ' + rows.length + '</small></div>';
    return html + '</section>';
  }

  /* ------------------------------------------------------------------ call drawer */

  let drawerCall = null;
  let drawerFocus = null;
  const player = { id: null, playing: false, pos: 0, speed: 1, timer: null, transcribing: false };

  function openCall(id, focus) {
    drawerCall = calls.find(c => c.id === id);
    drawerFocus = focus || null;
    if (!drawerCall) return;
    renderDrawer();
  }

  /* Customer categories and summary: shown on the phone, the incoming-call card, the call bar and the drawer. */
  const tagPill = (k, dark) => (TAGS[k] ? '<i class="ccc-tag ' + TAGS[k].tone + (dark ? ' dk' : '') + '">' + (k === 'vip' ? I('star') : '') + esc(TAGS[k].name) + '</i>' : '');
  const tagLine = (cu, dark, max) => { const t = (cu && cu.tags) || []; return t.length ? '<span class="ccc-tags">' + t.slice(0, max || 4).map(k => tagPill(k, dark)).join('') + '</span>' : ''; };
  const campOf = (cu) => cu && cu.campaign ? CAMPAIGNS.find(k => k.id === cu.campaign) : null;
  function briefOf(cu) {
    if (!cu) return '';
    if (cu.brief) return cu.brief;
    const n = customerCalls(cu.id).find(c => c.note);
    return n ? n.note : '';
  }
  function tagForm(cu) {
    modal('تصنيف ' + esc(cu.name || local(cu.phones[0])), '<p class="ccc-p">اختر التصنيفات التي تنطبق على العميل. تظهر للموظف عند الاتصال وفي قائمة العملاء.</p>'
      + '<div class="ccc-tagpick" data-f="tags">' + Object.keys(TAGS).map(k => '<button type="button" data-act="tag-toggle" data-v="' + k + '"' + ((cu.tags || []).includes(k) ? ' class="on"' : '') + '>' + tagPill(k) + '</button>').join('') + '</div>'
      + '<div class="ccc-tagnew"><input class="ccc-in" data-f="tag-new" maxlength="24" placeholder="تصنيف جديد، مثل: عميل شركات"><button type="button" class="ccc-btn" data-act="tag-new">' + I('plus') + 'إضافة</button></div>',
      '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><button type="button" class="ccc-btn pri" data-act="tag-save" data-cust="' + cu.id + '">حفظ</button>');
  }

  function callerCard(cu) {
    if (!cu) return '';
    const cc = customerCalls(cu.id).filter(c => c.dir !== 'internal');
    const last = cc[0];
    const nm = custName(cu);
    return '<div class="ccc-caller"><span class="ccc-av lg">' + (nm ? esc(initials(nm)) : I('user')) + '</span>'
      + '<div class="ccc-caller-b"><div class="ccc-caller-n">' + (nm ? '<b>' + esc(nm) + '</b><button type="button" class="ccc-ib xs" data-act="edit-name" data-cust="' + cu.id + '" title="تعديل الاسم">' + I('pencil') + '</button>'
        : '<b class="mut">بدون اسم</b><button type="button" class="ccc-btn sm" data-act="add-name" data-cust="' + cu.id + '">' + I('user-plus') + 'إضافة اسم</button>')
      + '</div><div class="ccc-caller-m">' + cu.phones.map(n => phoneBtn(n, 'lg')).join('<i>·</i>') + '<em class="ccc-kind">' + esc(cu.kind) + '</em></div>'
      + '<div class="ccc-caller-s"><span>' + cc.length + ' مكالمة</span><span>' + cc.filter(c => c.status === 'missed').length + ' فائتة</span>' + (last ? '<span>آخر نشاط ' + rel(last.at) + '</span>' : '') + '</div>'
      + '<div class="ccc-caller-t">' + tagLine(cu) + (campOf(cu) ? '<i class="ccc-tag camp">' + I('megaphone') + esc(campOf(cu).name) + '</i>' : '') + '<button type="button" class="ccc-ib xs" data-act="tag-edit" data-cust="' + cu.id + '" title="تعديل التصنيف" aria-label="تعديل التصنيف">' + I('tag') + '</button></div>'
      + (briefOf(cu) ? '<p class="ccc-caller-brief">' + esc(briefOf(cu)) + '</p>' : '') + '</div></div>'
      + '<div class="ccc-caller-a"><button type="button" class="ccc-btn pri" data-act="call" data-num="' + cu.phones[0] + '" data-cust="' + cu.id + '">' + I('phone') + 'اتصال</button>'
      + '<button type="button" class="ccc-btn" data-act="wa" data-cust="' + cu.id + '">' + I('message-circle') + 'واتساب</button>'
      + '<a class="ccc-btn" href="contacts.html" title="ملف العميل: الرحلة والمحادثات والمكالمات والتذاكر">' + I('user') + 'ملف العميل</a>'
      + '<button type="button" class="ccc-btn" data-act="link-cust" data-cust="' + cu.id + '" title="هذا الرقم لعميل آخر موجود">' + I('link') + 'ربط بعميل آخر</button></div>';
  }

  function recBlock(c) {
    if (c.status !== 'answered') return '';
    let body;
    if (c.rec === 'none') body = '<p class="ccc-muted">' + I('mic') + 'لم يسجّل السنترال هذه المكالمة. فعّل التسجيل للتحويلات والطوابير من Call Features ← Call Recording.</p>';
    else if (c.rec === 'failed') body = '<p class="ccc-muted err">' + I('circle-alert') + 'تعذّر تنزيل التسجيل من السنترال.</p><button type="button" class="ccc-btn sm" data-act="rec-retry">' + I('refresh-cw') + 'إعادة المحاولة</button>';
    else if (S.model === 'p520' && !S.archive.on) body = '<p class="ccc-muted">' + I('hourglass') + 'يصل التسجيل مع أرشيف السنترال (SFTP). فعّل الأرشيف من الإعداد ← المزامنة والتسجيلات.</p>';
    else {
      const on = player.id === c.id;
      const pos = on ? player.pos : 0;
      const bars = Array.from({ length: 64 }, (_, i) => { const h = 22 + Math.round(Math.abs(Math.sin(i * 1.7 + Number(c.id) % 7) * 60 + Math.sin(i * 0.43) * 18)); return '<i style="height:' + Math.min(100, h) + '%"' + (i / 64 < pos / c.talk ? ' class="p"' : '') + '></i>'; }).join('');
      body = '<div class="ccc-player"><button type="button" class="ccc-play" data-act="play" aria-label="' + (on && player.playing ? 'إيقاف' : 'تشغيل') + '">' + I(on && player.playing ? 'pause' : 'play') + '</button>'
        + '<div class="ccc-wave" data-act="seek">' + bars + '</div><span class="ccc-pt" dir="ltr">' + (dur(Math.round(pos)) || '0:00') + ' / ' + dur(c.talk) + '</span>'
        + '<button type="button" class="ccc-spd" data-act="speed">' + player.speed + '×</button>'
        + '<a class="ccc-ib sm" href="#" data-act="rec-dl" title="تنزيل التسجيل">' + I('download') + '</a></div>'
        + '<p class="ccc-fine">' + I('lock') + 'يستمع إليه المديرون والموظف صاحب المكالمة فقط.</p>';
      if (c.summary || c.transcript === 'done') body += aiBlock(c);
      else if (player.transcribing) body += '<div class="ccc-ai busy"><span class="ccc-spin"></span>جارٍ تفريغ المكالمة وتلخيصها… قد يستغرق ذلك دقيقة.</div>';
      else if (S.cycle.ai.on) body += '<button type="button" class="ccc-btn sm" data-act="transcribe">' + I('sparkles') + 'تفريغ وتلخيص</button>';
    }
    return '<section class="ccc-sec" id="ccc-rec"><h4>' + I('audio-lines') + 'التسجيل</h4>' + body + '</section>';
  }

  const SAMPLE = [
    ['الموظفة', 'مرحباً، كليك آند مور، معك نوره. كيف أقدر أخدمك؟'],
    ['العميل', 'هلا، أبي أسأل عن عاملة من الفلبين، يكون عندها خبرة مع كبار السن.'],
    ['الموظفة', 'متوفر بإذن الله. المدة من التعاقد حتى الوصول تقريباً 45 إلى 60 يوماً.'],
    ['العميل', 'طيب كم التكلفة؟ وهل فيه تقسيط؟'],
    ['الموظفة', 'أرسل لك عرض السعر الآن على واتساب، ويشمل خيار التقسيط عبر تمارا.'],
    ['العميل', 'تمام، أنتظر العرض. مشكورة.']
  ];
  function aiBlock(c) {
    const full = c._full;
    return '<div class="ccc-ai"><div class="ccc-ai-h">' + I('sparkles') + '<b>ملخص المكالمة</b><button type="button" class="ccc-lnk" data-act="transcribe">إعادة التفريغ</button></div>'
      + '<ul><li>العميل يطلب عاملة من الفلبين بخبرة في رعاية كبار السن.</li><li>أُبلغ بأن المدة المتوقعة 45 إلى 60 يوماً من التعاقد.</li><li>الخطوة التالية: إرسال عرض السعر على واتساب مع خيار التقسيط.</li></ul>'
      + '<div class="ccc-ai-tags"><em>النتيجة المقترحة: طلب عرض سعر</em><em>المشاعر: إيجابية</em></div>'
      + '<button type="button" class="ccc-lnk" data-act="toggle-tr">' + (full ? 'إخفاء التفريغ' : 'عرض التفريغ الكامل') + '</button>'
      + (full ? '<div class="ccc-tr-txt">' + SAMPLE.map(([w, t], i) => '<p><b>' + w + '</b><small dir="ltr">' + dur(i * 37 + 2) + '</small>' + t + '</p>').join('') + '</div>' : '') + '</div>';
  }

  function timeline(c) {
    const ev = c.stages.map(s => ({ at: c.at + s.s * 1000, k: s.k, t: s.t }));
    if (c.wa) {
      ev.push({ at: c.at + c.ring * 1000 + MIN, k: 'wa', t: c.wa === 'failed' ? 'تعذّر إرسال قالب واتساب للمكالمة الفائتة' : 'أُرسل قالب واتساب «' + S.cycle.wa.template + '»' });
      if (c.wa === 'read' || c.wa === 'replied') ev.push({ at: c.at + 9 * MIN, k: 'wa', t: 'قرأ العميل الرسالة' });
      if (c.wa === 'replied') ev.push({ at: c.at + 14 * MIN, k: 'wa', t: 'ردّ العميل على واتساب' });
    }
    const t = c.ticket && tickets.find(x => x.id === c.ticket);
    if (t) {
      ev.push({ at: Math.max(c.at, t.at) + MIN, k: 'ticket', t: 'تذكرة المتابعة #' + t.id + (t.calls[0] === c.id ? ' فُتحت' : ': أُضيفت إليها المكالمة') });
      if (t.status === 'closed' && t.closedAt) ev.push({ at: t.closedAt, k: 'done', t: 'أُغلقت التذكرة #' + t.id + ': تم التواصل مع العميل' });
    }
    ev.sort((a, b) => a.at - b.at);
    const icon = { in: 'phone-incoming', ivr: 'hash', queue: 'route', ring: 'bell', answer: 'phone-call', transfer: 'phone-forwarded', end: 'phone-off', miss: 'phone-missed', dial: 'phone-outgoing', wa: 'message-circle', ticket: 'ticket', done: 'circle-check' };
    return '<section class="ccc-sec"><h4>' + I('list-checks') + 'ما حدث</h4><ol class="ccc-tl">' + ev.map(e => '<li class="' + e.k + '">' + I(icon[e.k] || 'clock') + '<span>' + esc(e.t) + '</span><time dir="ltr">' + new Intl.DateTimeFormat(LOC, { hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(e.at) + '</time></li>').join('') + '</ol></section>';
  }

  function outcomeBlock(c) {
    if (c.dir === 'internal') return '';
    return '<section class="ccc-sec" id="ccc-note"><h4>' + I('flag') + 'نتيجة المكالمة' + (S.cycle.answered.required && c.status === 'answered' && !c.outcome ? '<em class="ccc-req">مطلوبة</em>' : '') + '</h4>'
      + '<div class="ccc-outs">' + S.outcomes.map(o => '<button type="button" data-act="outcome" data-v="' + esc(o) + '"' + (c.outcome === o ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(o) + '</button>').join('') + '</div>'
      + '<textarea class="ccc-in" rows="2" data-in="note" placeholder="ملاحظتك عن هذه المكالمة: ماذا قال العميل؟ وما الخطوة التالية؟">' + esc(c.note) + '</textarea>'
      + '<div class="ccc-row-e"><span class="ccc-saved" data-saved hidden>' + I('check') + 'تم الحفظ</span><button type="button" class="ccc-btn sm pri" data-act="save-note">حفظ</button></div></section>';
  }

  function ticketBlock(c) {
    if (!c.cust) return '';
    const open = tickets.filter(t => t.cust === c.cust && t.status === 'open');
    let h = '<section class="ccc-sec"><h4>' + I('ticket') + 'تذاكر المتابعة</h4>';
    if (!open.length) h += '<p class="ccc-muted">لا توجد تذكرة مفتوحة لهذا العميل.</p>';
    open.forEach(t => {
      const linked = t.calls.includes(c.id);
      h += '<div class="ccc-tk-mini"><button type="button" class="ccc-tk-l" data-act="open-ticket" data-id="' + t.id + '"><b>#' + t.id + ' ' + esc(t.subject) + '</b><small>' + dueLabel(t) + ' · ' + esc(nameOfExt(t.assignee)) + '</small></button>'
        + (linked ? '<button type="button" class="ccc-btn sm" data-act="unlink-ticket" data-id="' + t.id + '">' + I('unlink') + 'فك الربط</button>' : '<button type="button" class="ccc-btn sm" data-act="link-ticket" data-id="' + t.id + '">' + I('link') + 'ربط بهذه التذكرة</button>') + '</div>';
    });
    h += '<button type="button" class="ccc-btn sm" data-act="new-ticket">' + I('plus') + 'تذكرة جديدة من هذه المكالمة</button></section>';
    return h;
  }

  function recentBlock(c) {
    if (!c.cust) return '';
    const list = customerCalls(c.cust).filter(x => x.id !== c.id).slice(0, 5);
    if (!list.length) return '';
    return '<section class="ccc-sec"><h4>' + I('clock') + 'آخر المكالمات مع هذا العميل</h4><div class="ccc-mini-list">' + list.map(x => '<button type="button" data-act="open-call" data-id="' + x.id + '">' + dirIcon(x) + '<span>' + (x.dir === 'out' ? 'صادرة' : 'واردة') + ' · ' + STATUS[x.status] + (x.outcome ? ' · ' + esc(x.outcome) : '') + '</span><small>' + (x.talk ? dur(x.talk) + ' · ' : '') + rel(x.at) + '</small></button>').join('') + '</div></section>';
  }

  function renderDrawer() {
    const c = drawerCall;
    if (!c) { slot('drawer').innerHTML = ''; return; }
    const cu = cust(c.cust);
    const e = emp(c.ext);
    const q = queue(c.queue);
    const prev = slot('drawer').querySelector('.ccc-drawer');
    const keep = prev ? prev.querySelector('.ccc-dr-b').scrollTop : 0;
    const facts = [
      ['الموظف', c.dir === 'internal' ? nameOfExt(c.from) + ' ← ' + nameOfExt(c.to) : c.status === 'missed' ? 'لم يرد أحد' : (e && e.user ? e.name : 'التحويلة ' + c.ext + ' (غير مربوطة)') + (c.transfer ? ' ← ' + emp(c.transfer).name : '')],
      ['التحويلة', '<span dir="ltr">' + (c.dir === 'internal' ? c.from + ' → ' + c.to : c.ext) + '</span>'],
      ['الطابور', q ? esc(q.name) + ' · ' + q.num : 'مباشرة'],
      ['المدة', c.status === 'answered' ? dur(c.talk) : '—'],
      [c.status === 'answered' ? 'الانتظار' : 'الرنين', c.wait + ' ث'],
      ['الخط', '<span dir="ltr">' + c.trunk + '</span>']
    ];
    slot('drawer').innerHTML = '<div class="ccc-scrim' + (prev ? '' : ' anim') + '" data-act="drawer-close"></div><aside class="ccc-drawer' + (prev ? '' : ' anim') + '" role="dialog" aria-label="تفاصيل المكالمة">'
      + '<div class="ccc-dr-h">' + dirIcon(c) + '<div><b>' + (c.dir === 'in' ? 'مكالمة واردة' : c.dir === 'out' ? 'مكالمة صادرة' : 'مكالمة داخلية') + ' · ' + STATUS[c.status] + '</b><small>' + esc(fullFmt.format(c.at)) + ' · #' + c.id + '</small></div>'
      + '<button type="button" class="ccc-btn sm" data-act="share" data-id="' + c.id + '">' + I('share-2') + 'مشاركة</button>'
      + '<button type="button" class="ccc-ib" data-act="drawer-close" aria-label="إغلاق">' + I('x') + '</button></div>'
      + '<div class="ccc-dr-b">' + callerCard(cu) + (c.dir !== 'internal' ? '<div class="ccc-dr-path">' + pathLine(c) + '</div>' : '')
      + '<dl class="ccc-facts">' + facts.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') + '</dl>'
      + outcomeBlock(c) + recBlock(c) + timeline(c) + ticketBlock(c) + recentBlock(c)
      + (c.dir !== 'internal' ? '<p class="ccc-fine">' + I('info') + 'أي تغيير في الربط أو الاسم يُسجَّل في سجل المراجعة.</p>' : '') + '</div></aside>';
    if (prev) slot('drawer').querySelector('.ccc-dr-b').scrollTop = keep;
    if (drawerFocus) {
      const el = slot('drawer').querySelector('#ccc-' + drawerFocus);
      if (el) { el.scrollIntoView({ block: 'start' }); const f = el.querySelector('textarea'); if (f) f.focus(); }
      drawerFocus = null;
    }
  }

  function dueLabel(t) {
    if (t.status !== 'open') return 'مغلقة ' + rel(t.closedAt || t.at);
    const d = t.due - now();
    if (d < 0) return '<span class="ccc-late">متأخرة ' + durWords(Math.round(-d / 1000)) + '</span>';
    return 'متبقٍّ ' + durWords(Math.round(d / 1000));
  }

  /* ------------------------------------------------------------------ names & linking */

  function nameForm(cu, title) {
    const parts = (cu.name || '').split(' ');
    modal(title, '<div class="ccc-grid2"><label class="ccc-f">الاسم الأول<input class="ccc-in" data-f="first" value="' + esc(parts[0] || '') + '"></label>'
      + '<label class="ccc-f">اسم العائلة<input class="ccc-in" data-f="last" value="' + esc(parts.slice(1).join(' ')) + '"></label></div>'
      + '<label class="ccc-f">النوع<div class="ccc-seg sm" data-f="kind">' + ['عميل', 'عاملة', 'مورد', 'أخرى'].map(k => '<button type="button" data-act="pick" data-v="' + k + '"' + (cu.kind === k ? ' class="on"' : '') + '>' + k + '</button>').join('') + '</div></label>'
      + '<label class="ccc-f">ملاحظة (اختيارية)<input class="ccc-in" data-f="note" placeholder="مثال: صاحب عقد رقم 2231"></label>'
      + '<p class="ccc-fine">' + I('info') + 'يظهر الاسم في كل مكان، وعلى شاشة الهاتف في ياستر من أول مكالمة بعدها (Always Query CRM).</p>',
    '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><button type="button" class="ccc-btn pri" data-act="name-save" data-cust="' + cu.id + '">حفظ</button>');
  }

  function linkForm(cu) {
    modal('ربط الرقم بعميل موجود', '<p class="ccc-p">الرقم ' + num(cu.phones[0]) + ' يُضاف إلى ملف العميل الذي تختاره، وتنتقل إليه مكالماته.</p>'
      + '<label class="ccc-search wide">' + I('search') + '<input type="search" data-in="link-q" placeholder="ابحث عن العميل بالاسم أو الرقم"></label><div class="ccc-pick" data-pick-list>' + pickList('', cu.id) + '</div>'
      + '<button type="button" class="ccc-btn sm" data-act="name-new" data-cust="' + cu.id + '">' + I('user-plus') + 'إنشاء عميل جديد بهذا الرقم</button>', null);
  }
  function pickList(q, except) {
    const nq = normalize(q);
    const list = customers.filter(c => c.id !== except && c.name && (!q || c.name.includes(q) || (nq.length > 2 && c.phones.some(p => p.includes(nq))))).slice(0, 6);
    return list.map(c => '<button type="button" data-act="link-to" data-id="' + c.id + '"><span class="ccc-av">' + esc(initials(c.name)) + '</span><b>' + esc(c.name) + '</b>' + num(c.phones[0]) + '</button>').join('') || '<p class="ccc-muted">لا يوجد عميل بهذا الاسم.</p>';
  }

  /* ------------------------------------------------------------------ calling: dial pad, in-call bar */

  /* The calling console. Two parts side by side: the phone (line, display, the customer it matches,
     keypad, call) and the call list (customers waiting for a call back, recent calls, all customers).
     Typing a name or digits on the phone turns the list into search results; picking a row loads it
     onto the phone. */
  const LINES = [
    { k: 'main', num: '920012345', name: 'الخط الرئيسي' },
    { k: 'sales', num: '920012346', name: 'خط المبيعات' },
  ];
  const DP = { tab: 'cb', value: '', typed: false, sel: null, from: 'main', filter: 'all', tag: '', camp: null, campRun: null };
  const line = () => LINES.find(l => l.k === DP.from) || LINES[0];
  const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
  const nameOrNum = (cu, n) => (cu && cu.name ? esc(cu.name) : '<span dir="ltr">' + esc(local(n || (cu && cu.phones[0]))) + '</span>');
  const when = (t) => (t >= startOfDay(now()) - DAY ? rel(t) : dayLabel(t));
  const plural = (n, one, two, many) => (n === 1 ? one : n === 2 ? two : n + ' ' + many);
  const avatar = (cu, cls) => '<span class="ccc-av' + (cls ? ' ' + cls : '') + '">' + (cu && cu.name ? esc(initials(cu.name)) : I('user')) + '</span>';

  function callbackList() {
    const map = new Map();
    const from = now() - 7 * DAY;
    calls.forEach(c => {
      if (c.dir !== 'in' || c.status !== 'missed' || !c.cust || c.at < from || handled(c)) return;
      const it = map.get(c.cust) || { cust: c.cust, missed: 0, first: c.at, last: c.at };
      it.missed++; it.first = Math.min(it.first, c.at); it.last = Math.max(it.last, c.at);
      map.set(c.cust, it);
    });
    tickets.forEach(t => {
      if (t.status !== 'open' || !t.cust) return;
      if (!isAdmin() && t.assignee && t.assignee !== meExt()) return;
      const it = map.get(t.cust) || { cust: t.cust, missed: 0, first: t.at, last: t.at };
      it.ticket = t;
      map.set(t.cust, it);
    });
    return [...map.values()].filter(it => cust(it.cust)).map(it => {
      it.due = it.ticket ? it.ticket.due : it.first + HOUR;
      it.late = it.due < now();
      it.high = !!(it.ticket && it.ticket.priority === 'high');
      return it;
    }).sort((a, b) => (a.due - (a.high ? 2 * HOUR : 0)) - (b.due - (b.high ? 2 * HOUR : 0)));
  }

  function recentList() {
    const seen = new Map();
    calls.forEach(c => {
      if (!c.cust || c.dir === 'internal') return;
      if (DP.filter === 'missed' && c.status !== 'missed') return;
      if (DP.filter === 'out' && c.dir !== 'out') return;
      const it = seen.get(c.cust);
      if (it) it.n++; else seen.set(c.cust, { c, n: 1 });
    });
    return [...seen.values()].slice(0, 30);
  }

  /* What the typed text points at: one customer, a few, or a new number. */
  const isText = (q) => /[^\d\s+\-()*#]/.test(q);
  function searchCustomers(q) {
    q = q.trim();
    if (!q) return [];
    if (isText(q)) return customers.filter(c => c.name && c.name.includes(q));
    const raw = q.replace(/\D/g, '');
    if (raw.length < 2) return [];
    const nd = normalize(q);
    return customers.filter(c => c.phones.some(p => p.includes(nd) || local(p).replace(/\s/g, '').includes(raw)));
  }
  function dialFind() {
    const q = DP.value.trim();
    if (!q) return { kind: 'empty' };
    if (isText(q)) {
      const list = searchCustomers(q);
      return list.length === 1 ? { kind: 'one', cu: list[0] } : list.length ? { kind: 'many', list } : { kind: 'none', text: true };
    }
    const nd = normalize(q);
    const exact = customers.find(c => c.phones.includes(nd));
    if (exact) return { kind: 'one', cu: exact, exact: true };
    const list = searchCustomers(q);
    if (list.length) return { kind: 'many', list, nd };
    return { kind: 'none', nd, valid: validNum(nd) };
  }
  const validNum = (nd) => /^9665\d{8}$/.test(nd) || (!nd.startsWith('9665') && nd.length >= 9 && nd.length <= 15);

  /* ---- the phone */
  function dialNotice() {
    if (!S.connected) return '<div class="ccc-dx-note err">' + I('plug-zap') + '<span>السنترال غير مربوط، فلا يمكن الاتصال من هنا. <a href="telephony__center.html">ربط السنترال</a></span></div>';
    if (!can('dial')) return '<div class="ccc-dx-note">' + I('info') + '<span>الاتصال من الشاشة غير متاح على ' + esc(model().short) + '. يظهر لك الرقم لتطلبه من الهاتف.</span></div>';
    const me = emp(meExt());
    if (!me || !me.user) return '<div class="ccc-dx-note">' + I('unlink') + '<span>تحويلتك غير مربوطة بحسابك. <a href="telephony__extensions.html">ربط التحويلات</a></span></div>';
    return '';
  }

  function dialMatch() {
    const f = dialFind();
    if (f.kind === 'empty') return '<p class="ccc-dx-hint">اكتب الرقم أو اسم العميل،<br>أو اختر من القائمة.</p>';
    if (f.kind === 'one') {
      const cu = f.cu;
      const cc = customerCalls(cu.id).filter(c => c.dir !== 'internal');
      const t = openTicketFor(cu.id);
      const miss = cc.filter(c => c.dir === 'in' && c.status === 'missed' && !handled(c)).length;
      return '<div class="ccc-dx-who">' + avatar(cu) + '<div><b>' + (cu.name ? esc(cu.name) : 'رقم بلا اسم') + '</b>'
        + '<small>' + esc(cu.kind) + ' · ' + plural(cc.length, 'مكالمة واحدة', 'مكالمتان', 'مكالمات') + (cc[0] ? ' · آخرها ' + when(cc[0].at) : '') + '</small>'
        + ((cu.tags || []).length || miss || t || (cc[0] && cc[0].outcome) ? '<span class="ccc-dx-tags">'
          + (cu.tags || []).slice(0, 2).map(k => tagPill(k, true)).join('')
          + (miss ? '<i class="warn">' + I('phone-missed') + plural(miss, 'فائتة', 'فائتتان', 'فائتة') + ' دون معاودة</i>' : '')
          + (t ? '<i class="warn">' + I('ticket') + 'تذكرة #' + t.id + '</i>' : '')
          + (cc[0] && cc[0].outcome ? '<i>' + I('flag') + esc(cc[0].outcome) + '</i>' : '') + '</span>' : '')
        + (briefOf(cu) ? '<p class="ccc-dx-brief" title="' + esc(briefOf(cu)) + '">' + esc(briefOf(cu)) + '</p>' : '')
        + '</div></div>';
    }
    if (f.kind === 'many') return '<p class="ccc-dx-hint">' + plural(f.list.length, 'نتيجة واحدة', 'نتيجتان', 'نتائج') + ' في القائمة؛ اختر منها.</p>';
    if (f.text) return '<p class="ccc-dx-hint">لا يوجد عميل بهذا الاسم.</p>';
    if (f.valid) return '<p class="ccc-dx-hint new">' + I('user-plus') + 'رقم جديد، يُنشأ له ملف بعد المكالمة.</p>';
    return '<p class="ccc-dx-hint">رقم الجوال 10 أرقام ويبدأ بـ 05.</p>';
  }
  function goLabel() {
    const f = dialFind();
    return f.kind === 'one' && f.cu.name ? 'اتصال بـ' + esc(f.cu.name.split(' ')[0]) : 'اتصال';
  }

  function phonePart() {
    const pres = PRESENCE[S.presence];
    return '<section class="ccc-dx-ph" aria-label="الهاتف">'
      + '<header><label class="ccc-dx-line" title="الرقم الذي يظهر للعميل">' + I('phone-outgoing') + '<select data-in="dial-line" aria-label="الاتصال من خط">'
      + LINES.map(l => '<option value="' + l.k + '"' + (l.k === DP.from ? ' selected' : '') + ' title="' + l.num + '">' + esc(l.name) + '</option>').join('') + '</select>' + I('chevron-down') + '</label>'
      + '<span class="ccc-dx-me" title="تحويلتك ترن أولاً"><i class="' + pres.cls + '"></i>' + meExt() + '</span></header>'
      + dialNotice()
      + '<div class="ccc-dx-disp"><input dir="auto" data-in="dial" value="' + esc(DP.value) + '" placeholder="الرقم أو الاسم" autocomplete="off" aria-label="الرقم أو اسم العميل">'
      + '<button type="button" data-act="key-del" title="حذف" aria-label="حذف آخر حرف"' + (DP.value ? '' : ' hidden') + '>' + I('delete') + '</button></div>'
      + '<div class="ccc-dx-match" data-dial-who aria-live="polite">' + dialMatch() + '</div>'
      + '<div class="ccc-dx-keys">' + KEYS.map(k => '<button type="button" data-act="key" data-v="' + k[0] + '"><b>' + k[0] + '</b><small>' + (k[1] || '') + '</small></button>').join('') + '</div>'
      + '<div class="ccc-dx-act">'
      + '<button type="button" class="ccc-dx-side" data-act="dial-wa" title="مراسلة على واتساب" aria-label="مراسلة على واتساب">' + I('message-circle') + '</button>'
      + '<button type="button" class="ccc-dx-call" data-act="dial-go" data-dial-go aria-label="اتصال">' + I('phone') + '</button>'
      + '<button type="button" class="ccc-dx-side" data-act="dial-clear" title="مسح" aria-label="مسح">' + I('x') + '</button></div>'
      + '<p class="ccc-dx-go" data-dial-label>' + goLabel() + '</p>'
      + '<p class="ccc-dx-fine">تحويلتك ترن أولاً، وعندما ترفع السماعة يُطلب الرقم ويظهر للعميل رقم ' + esc(line().name) + '.</p>'
      + '</section>';
  }

  /* ---- the list */
  function row(cu, o) {
    const ph = cu.phones[0];
    return '<div class="ccc-dx-row' + (o.late ? ' late' : '') + (DP.sel === cu.id ? ' sel' : '') + '">'
      + '<button type="button" class="ccc-dx-pick" data-act="dial-pick" data-v="' + ph + '" data-cust="' + cu.id + '">' + (o.lead || avatar(cu))
      + '<span class="ccc-dx-w"><b>' + nameOrNum(cu) + ((cu.tags || []).includes('vip') ? '<span class="ccc-dx-star" title="عميل مهم">' + I('star') + '</span>' : '') + (o.tag || '') + '</b><small>' + o.sub + '</small></span>'
      + (o.side ? '<span class="ccc-dx-when' + (o.late ? ' late' : '') + '">' + o.side + '</span>' : '') + '</button>'
      + '<span class="ccc-dx-ra"><button type="button" class="ccc-ib sm" data-act="wa" data-cust="' + cu.id + '" title="واتساب" aria-label="واتساب">' + I('message-circle') + '</button>'
      + '<button type="button" class="ccc-dx-dial" data-act="call" data-num="' + ph + '" data-cust="' + cu.id + '"' + (o.camp ? ' data-camp="' + o.camp + '"' : '') + ' title="اتصال" aria-label="اتصال">' + I('phone') + '</button></span></div>';
  }
  const group = (title, n, body, cls) => '<div class="ccc-dx-g' + (cls ? ' ' + cls : '') + '"><h4>' + title + '<em>' + n + '</em></h4>' + body + '</div>';
  const empty = (ic, t, s) => '<div class="ccc-dx-empty"><span>' + I(ic) + '</span><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';

  function cbBody() {
    const list = callbackList();
    if (!list.length) return empty('circle-check', 'لا يوجد من ينتظر معاودة الاتصال', 'تظهر هنا المكالمات الفائتة التي لم يُتواصل معها، والتذاكر المفتوحة.');
    const eod = startOfDay(now()) + DAY;
    const parts = [['late', 'تجاوزت المهلة', list.filter(x => x.late)], ['today', 'مستحقة اليوم', list.filter(x => !x.late && x.due < eod)], ['later', 'لاحقاً', list.filter(x => !x.late && x.due >= eod)]];
    return parts.filter(p => p[2].length).map(p => group(p[1], p[2].length, p[2].map(it => {
      const cu = cust(it.cust);
      const why = [it.missed ? plural(it.missed, 'مكالمة فائتة', 'مكالمتان فائتتان', 'مكالمات فائتة') : '', it.ticket ? 'تذكرة #' + it.ticket.id + (it.ticket.subject !== 'مكالمة فائتة' ? ': ' + esc(it.ticket.subject) : '') : ''].filter(Boolean).join(' · ');
      return row(cu, { late: it.late, sub: why, side: it.late ? when(it.first) : rel(it.due), tag: it.high ? '<i class="ccc-dx-hi">عاجلة</i>' : '' });
    }).join(''), p[0])).join('');
  }
  function recentBody() {
    const list = recentList();
    const chips = '<div class="ccc-chips ccc-dx-f">' + [['all', 'الكل'], ['missed', 'الفائتة'], ['out', 'الصادرة']].map(f => '<button type="button" data-act="dial-filter" data-v="' + f[0] + '"' + (DP.filter === f[0] ? ' class="on"' : '') + '>' + f[1] + '</button>').join('') + '</div>';
    if (!list.length) return chips + empty('clock', 'لا توجد مكالمات');
    const days = [];
    list.forEach(x => { const d = dayLabel(x.c.at); const g = days.find(y => y.d === d); if (g) g.items.push(x); else days.push({ d, items: [x] }); });
    return chips + days.map(g => group(g.d, g.items.length, g.items.map(({ c, n }) => row(cust(c.cust), {
      lead: dirIcon(c), sub: (c.dir === 'in' ? 'واردة' : 'صادرة') + ' · ' + STATUS[c.status] + (c.talk ? ' · <span dir="ltr">' + dur(c.talk) + '</span>' : ''),
      side: tFmt.format(c.at), tag: n > 1 ? '<i class="ccc-dx-n" dir="ltr">×' + n + '</i>' : '' })).join(''))).join('');
  }
  function custBody(list, chips) {
    let head = '';
    if (chips) {
      const used = Object.keys(TAGS).filter(k => list.some(c => (c.tags || []).includes(k)));
      head = '<div class="ccc-chips ccc-dx-f">' + [['', 'الكل', list.length]].concat(used.map(k => [k, TAGS[k].name, list.filter(c => c.tags.includes(k)).length]))
        .map(t => '<button type="button" data-act="dial-tag" data-v="' + t[0] + '"' + (DP.tag === t[0] ? ' class="on"' : '') + '>' + t[1] + ' <em>' + t[2] + '</em></button>').join('') + '</div>';
      if (DP.tag) list = list.filter(c => (c.tags || []).includes(DP.tag));
    }
    if (!list.length) return head + empty('search', 'لا توجد نتائج', isText(DP.value) ? 'جرّب جزءاً آخر من الاسم.' : 'يمكنك الاتصال بالرقم مباشرة من الهاتف.');
    return head + '<div class="ccc-dx-g">' + list.map(cu => {
      const cc = customerCalls(cu.id).filter(c => c.dir !== 'internal');
      const tg = (cu.tags || []).filter(k => k !== 'vip').map(k => TAGS[k].name);
      return row(cu, { sub: (cu.name ? '<span dir="ltr">' + local(cu.phones[0]) + '</span> · ' : '') + esc(tg.length ? tg.join('، ') : cu.kind), side: cc[0] ? when(cc[0].at) : '' });
    }).join('') + '</div>';
  }

  /* ---- campaigns: a list of customers to call one after another */
  const CAMP_R = { done: ['تم التواصل', 'ok'], noanswer: ['لم يرد', 'warn'], later: ['طلب الاتصال لاحقاً', 'mut'] };
  const campDone = (k) => k.members.filter(id => k.res[id] && k.res[id].r === 'done').length;
  function campQueue(k) {
    const rank = (id) => (!k.res[id] ? 0 : k.res[id].r === 'noanswer' ? 1 : k.res[id].r === 'later' ? 2 : 9);
    return k.members.filter(id => rank(id) < 9 && cust(id)).sort((a, b) => rank(a) - rank(b));
  }
  function campBar(k) {
    const d = campDone(k); const p = pct(d, k.members.length);
    return '<span class="ccc-dx-prog" title="' + d + ' من ' + k.members.length + '"><i style="width:' + p + '%"></i></span>';
  }
  function campBody() {
    const k = CAMPAIGNS.find(x => x.id === DP.camp);
    if (!k) {
      return '<div class="ccc-dx-intro-r"><p class="ccc-dx-intro">قوائم اتصال لكل حملة تسويقية: تتصل بالعملاء واحداً بعد الآخر، وتُسجَّل نتيجة كل مكالمة.</p><button type="button" class="ccc-btn sm" data-act="camp-new">' + I('plus') + 'حملة جديدة</button></div>'
        + CAMPAIGNS.map(x => {
          const left = campQueue(x).length; const d = campDone(x);
          const soon = x.ends - now() < 2 * DAY;
          return '<div class="ccc-dx-camp"><button type="button" class="ccc-dx-camp-b" data-act="camp-open" data-v="' + x.id + '"><span class="ccc-dx-camp-i">' + I('megaphone') + '</span>'
            + '<span class="ccc-dx-w"><b>' + esc(x.name) + '</b><small>' + esc(x.src) + ' · <span' + (soon ? ' class="warn"' : '') + '>تنتهي ' + dayLabel(x.ends) + '</span></small>'
            + '<span class="ccc-dx-camp-p">' + campBar(x) + '<em>' + d + ' / ' + x.members.length + '</em></span></span></button>'
            + (left ? '<button type="button" class="ccc-btn sm pri" data-act="camp-run" data-v="' + x.id + '">' + I('phone') + 'ابدأ<em>' + left + '</em></button>' : '<span class="ccc-dx-camp-ok">' + I('circle-check') + 'اكتملت</span>') + '</div>';
        }).join('');
    }
    const q = campQueue(k); const next = q[0] ? cust(q[0]) : null;
    const head = '<div class="ccc-dx-camph"><button type="button" class="ccc-btn sm" data-act="camp-open" data-v="">' + I('chevron-right') + 'كل الحملات</button>'
      + '<b>' + esc(k.name) + '</b><small>' + I('flag') + 'الهدف: ' + esc(k.goal) + ' · ' + esc(k.src) + '</small>'
      + '<span class="ccc-dx-camp-p">' + campBar(k) + '<em>تم التواصل مع ' + campDone(k) + ' من ' + k.members.length + '</em></span>'
      + (next ? '<button type="button" class="ccc-btn pri ccc-dx-next" data-act="camp-run" data-v="' + k.id + '">' + I('phone') + 'اتصال بالتالي: ' + esc(next.name || local(next.phones[0])) + '</button>' : '') + '</div>';
    const groups = [['wait', 'لم يُتصل بهم', k.members.filter(id => !k.res[id])], ['noanswer', 'لم يردوا', k.members.filter(id => k.res[id] && k.res[id].r === 'noanswer')],
      ['later', 'طلبوا الاتصال لاحقاً', k.members.filter(id => k.res[id] && k.res[id].r === 'later')], ['done', 'تم التواصل', k.members.filter(id => k.res[id] && k.res[id].r === 'done')]];
    return head + groups.filter(g => g[2].length).map(g => group(g[1], g[2].length, g[2].map(id => {
      const cu = cust(id); if (!cu) return '';
      const r = k.res[id];
      return row(cu, { camp: k.id, sub: (cu.tags || []).filter(t => t !== 'vip').map(t => TAGS[t].name).join('، ') || esc(cu.kind), side: r ? '<span class="ccc-dx-r ' + CAMP_R[r.r][1] + '">' + CAMP_R[r.r][0] + '</span>' : '' });
    }).join(''), 'c-' + g[0])).join('');
  }

  function listPart() {
    const cbN = callbackList().length;
    const searching = DP.typed && DP.value.trim();
    const tabs = [['cb', 'للمعاودة', cbN], ['camp', 'الحملات', 0], ['recent', 'الأخيرة', 0], ['all', 'العملاء', 0]];
    let body;
    if (searching) body = custBody(searchCustomers(DP.value).slice(0, 12));
    else if (DP.tab === 'recent') body = recentBody();
    else if (DP.tab === 'all') body = custBody(customers.filter(c => c.name).sort((a, b) => a.name.localeCompare(b.name, 'ar')), true);
    else if (DP.tab === 'camp') body = campBody();
    else body = cbBody();
    return '<header class="ccc-dx-lh">' + (searching
      ? '<h3>' + I('search') + 'نتائج «<span dir="auto">' + esc(DP.value.trim()) + '</span>»</h3><button type="button" class="ccc-btn sm" data-act="dial-clear">إلغاء البحث</button>'
      : '<div class="ccc-dx-tabs" role="tablist">' + tabs.map(t => '<button type="button" role="tab" aria-selected="' + (DP.tab === t[0]) + '" data-act="dial-tab" data-v="' + t[0] + '"' + (DP.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + (t[2] ? '<em>' + t[2] + '</em>' : '') + '</button>').join('') + '</div>')
      + '</header><div class="ccc-dx-body">' + body + '</div>';
  }

  function dialPad() {
    const first = !slot('dial').querySelector('.ccc-dx');
    slot('dial').innerHTML = '<div class="ccc-scrim' + (first ? ' anim' : '') + '" data-act="dial-close"></div>'
      + '<div class="ccc-dx' + (first ? ' anim' : '') + '" role="dialog" aria-label="اتصال">'
      + '<button type="button" class="ccc-ib ccc-dx-x" data-act="dial-close" aria-label="إغلاق">' + I('x') + '</button>'
      + phonePart() + '<section class="ccc-dx-ls" data-dx-list aria-label="قائمة الاتصال">' + listPart() + '</section></div>';
    setTimeout(() => { const i = dialInput(); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30);
  }

  let active = null; // the call placed from this screen
  function startCall(number, custId, campId) {
    slot('dial').innerHTML = '';
    if (!S.connected) { toast('السنترال غير مربوط بعد.', 'err'); return; }
    if (!can('dial')) {
      modal('الاتصال من الشاشة غير متاح على ' + model().short, '<p class="ccc-p">' + MODELS.p520.note + '</p><p class="ccc-p">اطلب الرقم من تطبيق Linkus أو من الهاتف، وتُسجَّل المكالمة هنا تلقائياً مع نتيجتها.</p><div class="ccc-copyline">' + num(number) + '<button type="button" class="ccc-btn sm" data-act="copy" data-v="' + local(number) + '">' + I('copy') + 'نسخ الرقم</button></div>',
        '<a class="ccc-btn" href="telephony__center.html#connect">مقارنة الموديلات</a><button type="button" class="ccc-btn pri" data-act="modal-close">حسناً</button>');
      return;
    }
    const me = emp(meExt());
    if (!me || !me.user) {
      modal('اربط تحويلتك أولاً', '<p class="ccc-p">لا يعرف كليك شات تحويلتك، فلا يستطيع أن يطلب السنترال الرقم منها.</p>',
        '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><a class="ccc-btn pri" href="telephony__extensions.html">ربط التحويلات</a>');
      return;
    }
    if (active) { toast('أنهِ المكالمة الحالية أولاً.', 'warn'); return; }
    const cu = custId ? cust(custId) : customers.find(c => c.phones.includes(normalize(number)));
    active = { dir: 'out', number: normalize(number), cust: cu ? cu.id : null, trunk: line().num, state: 'ringing-me', t0: now(), outcome: null, note: '', camp: campId || null };
    slot('next').innerHTML = '';
    renderBar();
    setTimeout(() => { if (active && active.state === 'ringing-me') { active.state = 'dialing'; renderBar(); } }, 1800);
    setTimeout(() => { if (active && active.state === 'dialing') { active.state = 'talking'; active.t1 = now(); renderBar(); } }, 4200);
  }

  function renderBar() {
    if (!active) { slot('bar').innerHTML = ''; return; }
    const cu = cust(active.cust);
    const k = active.camp ? CAMPAIGNS.find(x => x.id === active.camp) : null;
    const label = { 'ringing-me': 'تحويلتك ' + meExt() + ' ترن الآن… ارفع السماعة', dialing: 'جارٍ طلب العميل…', talking: active.hold ? 'المكالمة في الانتظار' : (active.dir === 'in' ? 'مكالمة واردة' : 'في مكالمة') }[active.state];
    const first = !slot('bar').querySelector('.ccc-bar');
    const talking = active.state === 'talking';
    const ctl = (act, ic, t, on) => '<button type="button" class="ccc-bar-c' + (on ? ' on' : '') + '" data-act="' + act + '"' + (talking ? '' : ' disabled') + ' title="' + t + '" aria-label="' + t + '" aria-pressed="' + !!on + '">' + I(ic) + '<small>' + t + '</small></button>';
    slot('bar').innerHTML = '<div class="ccc-bar' + (first ? ' anim' : '') + '" role="status"><span class="ccc-bar-pulse ' + active.state + (active.hold ? ' hold' : '') + '">' + I(active.dir === 'in' ? 'phone-incoming' : 'phone-call') + '</span>'
      + '<div class="ccc-bar-w"><b>' + (cu && cu.name ? esc(cu.name) : '<span dir="ltr">' + local(active.number) + '</span>') + (cu && (cu.tags || []).includes('vip') ? '<span class="ccc-dx-star">' + I('star') + '</span>' : '') + '</b><small>' + label + (talking ? ' · <span data-bar-t dir="ltr">0:00</span>' : '') + '</small>'
      + (k ? '<small class="ccc-bar-k">' + I('megaphone') + esc(k.name) + '</small>' : (cu && briefOf(cu) ? '<small class="ccc-bar-k" title="' + esc(briefOf(cu)) + '">' + esc(briefOf(cu)) + '</small>' : '')) + '</div>'
      + '<div class="ccc-bar-ctl">' + ctl('bar-mute', 'mic-off', 'كتم', active.mute) + ctl('bar-hold', 'pause', 'انتظار', active.hold) + ctl('bar-transfer', 'phone-forwarded', 'تحويل')
      + (cu ? '<button type="button" class="ccc-bar-c" data-act="bar-file" title="ملف العميل" aria-label="ملف العميل">' + I('user') + '<small>الملف</small></button>' : '') + '</div>'
      + '<div class="ccc-bar-o">' + S.outcomes.map(o => '<button type="button" data-act="bar-out" data-v="' + esc(o) + '"' + (active.outcome === o ? ' class="on"' : '') + '>' + esc(o) + '</button>').join('') + '</div>'
      + '<input class="ccc-in sm" data-in="bar-note" value="' + esc(active.note) + '" placeholder="ملاحظة سريعة…">'
      + '<button type="button" class="ccc-bar-end" data-act="hangup" title="إنهاء المكالمة" aria-label="إنهاء المكالمة">' + I('phone-off') + '</button></div>';
  }
  setInterval(() => {
    const t = slot('bar').querySelector('[data-bar-t]');
    if (t && active && active.t1) t.textContent = dur(Math.max(0, Math.round((now() - active.t1) / 1000))) || '0:00';
    const r = slot('pop').querySelector('[data-pop-t]');
    if (r && ringing) r.textContent = dur(Math.round((now() - ringing.at) / 1000)) || '0:00';
  }, 1000);

  /* After a campaign call: who is next, with one click to call them. */
  function campNext(kid) {
    const k = CAMPAIGNS.find(x => x.id === kid);
    const q = k ? campQueue(k) : [];
    if (!k || !q.length) { slot('next').innerHTML = ''; if (k) toast('اكتملت قائمة حملة «' + esc(k.name) + '».'); return; }
    const cu = cust(q[0]);
    slot('next').innerHTML = '<div class="ccc-next" role="status"><span class="ccc-next-i">' + I('megaphone') + '</span><div class="ccc-next-w"><small>' + esc(k.name) + ' · بقي ' + plural(q.length, 'عميل واحد', 'عميلان', 'عملاء') + '</small>'
      + '<b>التالي: ' + esc(cu.name || local(cu.phones[0])) + (cu.tags && cu.tags[0] ? tagPill(cu.tags[0]) : '') + '</b>' + (briefOf(cu) ? '<small>' + esc(briefOf(cu)) + '</small>' : '') + '</div>'
      + '<button type="button" class="ccc-btn" data-act="camp-later" data-v="' + k.id + '" data-cust="' + cu.id + '" title="تأجيل هذا العميل">' + I('skip-forward') + 'تخطٍّ</button>'
      + '<button type="button" class="ccc-next-go" data-act="call" data-num="' + cu.phones[0] + '" data-cust="' + cu.id + '" data-camp="' + k.id + '">' + I('phone') + 'اتصال</button>'
      + '<button type="button" class="ccc-ib sm" data-act="camp-stop" title="إيقاف الحملة" aria-label="إيقاف الحملة">' + I('x') + '</button></div>';
  }

  function hangup() {
    if (!active) return;
    const a = active;
    active = null;
    renderBar();
    const talk = a.t1 ? Math.max(1, Math.round((now() - a.t1) / 1000)) : 0;
    const inc = a.dir === 'in';
    const c = { id: String(Number(calls[0].id) + 1 + Math.floor(Math.random() * 9)), dir: inc ? 'in' : 'out', status: talk ? 'answered' : 'noanswer', at: a.t0, ext: meExt(), queue: a.queue || null, talk, ring: 6, wait: 6,
      cust: a.cust, trunk: a.trunk || '920012345', rec: talk ? 'ready' : null, outcome: a.outcome, note: a.note, wa: null, ticket: null, from: '', to: '', transfer: null,
      stages: (inc ? [{ s: 0, k: 'dial', t: 'اتصل العميل' + (a.queue && queue(a.queue) ? ' على ' + queue(a.queue).name : '') }, { s: 6, k: 'answer', t: 'ردّ ' + emp(meExt()).name }, { s: 6 + talk, k: 'end', t: 'انتهت المكالمة' }]
        : [{ s: 0, k: 'dial', t: 'طلب السنترال الرقم من تحويلة ' + emp(meExt()).name + ' (call/dial)' }].concat(talk ? [{ s: 6, k: 'answer', t: 'ردّ العميل' }, { s: 6 + talk, k: 'end', t: 'انتهت المكالمة' }] : [{ s: 6, k: 'miss', t: 'لم يرد العميل' }])) };
    if (!a.cust) {
      const nc = { id: 'n' + Date.now(), name: '', kind: 'عميل', phones: [a.number], since: 0, fromCall: true };
      customers.push(nc); c.cust = nc.id; E.newCusts = (E.newCusts || []).concat([nc]);
    }
    calls.unshift(c);
    E.extraCalls = (E.extraCalls || []).concat([c]); C.saveEdits();
    if (talk && S.cycle.close.out) {
      const t = openTicketFor(c.cust);
      if (t) { t.history.push({ at: now(), t: 'أُغلقت تلقائياً: تم التواصل مع العميل هاتفياً', by: 'النظام' }); saveTicket(t, { status: 'closed', closedAt: now(), closedBy: meExt() }); toast('أُغلقت تذكرة المتابعة #' + t.id + ' تلقائياً.'); }
    }
    if (a.camp) {
      const k = CAMPAIGNS.find(x => x.id === a.camp);
      const r = { r: talk ? 'done' : 'noanswer', at: now(), by: meExt() };
      k.res[c.cust] = r; E.camp[k.id] = Object.assign(E.camp[k.id] || {}, { [c.cust]: r }); C.saveEdits();
    }
    toast(talk ? 'انتهت المكالمة (' + dur(talk) + ') وحُفظت في السجل.' : 'لم يرد العميل. حُفظت المكالمة في السجل.');
    render();
    if (a.camp) campNext(a.camp);
  }

  /* ------------------------------------------------------------------ incoming-call card (screen pop) */

  let ringing = null; // the incoming call on the card
  function screenPop(c) {
    const cu = cust(c.cust);
    const t = openTicketFor(cu.id);
    const cc = customerCalls(cu.id).filter(x => x.dir !== 'internal');
    const q = queue(c.queue);
    const k = campOf(cu);
    const miss = cc.filter(x => x.dir === 'in' && x.status === 'missed' && !handled(x)).length;
    const note = briefOf(cu);
    ringing = { call: c.id, cust: cu.id, queue: c.queue, at: now() };
    clearTimeout(screenPop.timer);
    screenPop.timer = setTimeout(() => { if (ringing && ringing.call === c.id) { ringing = null; slot('pop').innerHTML = ''; toast('لم تُجب المكالمة من ' + esc(cu.name || local(cu.phones[0])) + '، فتحولت إلى زميل في الطابور.', 'warn'); } }, 30000);
    slot('pop').innerHTML = '<div class="ccc-pop" role="alertdialog" aria-label="مكالمة واردة من ' + esc(cu.name || local(cu.phones[0])) + '">'
      + '<div class="ccc-pop-h"><span class="ccc-pop-src">' + I('phone-incoming') + 'مكالمة واردة' + (q ? ' · ' + esc(q.name) : '') + '</span><span class="ccc-pop-t" data-pop-t dir="ltr">0:00</span></div>'
      + '<div class="ccc-pop-c"><span class="ccc-pop-av">' + (cu.name ? esc(initials(cu.name)) : I('user')) + '</span>'
      + '<b>' + esc(cu.name || 'رقم جديد') + ((cu.tags || []).includes('vip') ? '<span class="ccc-dx-star">' + I('star') + '</span>' : '') + '</b>' + num(cu.phones[0])
      + '<small>' + esc(cu.kind) + ' · ' + (cc.length ? plural(cc.length, 'مكالمة سابقة', 'مكالمتان سابقتان', 'مكالمات سابقة') : 'أول مكالمة') + '</small>'
      + tagLine(cu, false, 3) + '</div>'
      + '<ul class="ccc-pop-f">'
      + (note ? '<li class="brief">' + I('sticky-note') + '<span>' + esc(note) + '</span></li>' : '')
      + (k ? '<li>' + I('megaphone') + '<span>من حملة «' + esc(k.name) + '» · ' + esc(k.src) + '</span></li>' : '')
      + (t ? '<li class="warn">' + I('ticket') + '<span>تذكرة مفتوحة #' + t.id + ': ' + esc(t.subject) + '</span></li>' : '')
      + (miss ? '<li class="warn">' + I('phone-missed') + '<span>' + plural(miss, 'مكالمة فائتة', 'مكالمتان فائتتان', 'مكالمات فائتة') + ' دون معاودة</span></li>' : '')
      + (cc[0] ? '<li>' + I('clock') + '<span>آخر مكالمة ' + rel(cc[0].at) + (cc[0].outcome ? ' · ' + esc(cc[0].outcome) : '') + '</span></li>' : '')
      + '</ul>'
      + '<div class="ccc-pop-a"><button type="button" class="ccc-pop-btn no" data-act="pop-decline"><span>' + I('phone-off') + '</span>رفض</button>'
      + '<button type="button" class="ccc-pop-btn yes" data-act="pop-answer"><span>' + I('phone') + '</span>رد</button></div>'
      + '<div class="ccc-pop-s"><button type="button" data-act="pop-wa">' + I('message-circle') + 'رفض برسالة واتساب</button><button type="button" data-act="pop-open" data-id="' + c.id + '">' + I('user') + 'ملف العميل</button></div></div>';
    setTimeout(() => { const b = slot('pop').querySelector('[data-act="pop-answer"]'); if (b) b.focus(); }, 40);
  }

  /* ------------------------------------------------------------------ live (supervisor) */

  const LIVE = { active: [], ext: {}, timer: null };
  (function seedLive() {
    const t = now();
    LIVE.active = [
      { id: 'l1', cust: 'c3', ext: '1003', queue: '6400', state: 'talking', since: t - 254000, dir: 'in' },
      { id: 'l2', cust: 'u4', ext: null, queue: '6400', state: 'waiting', since: t - 41000, dir: 'in' },
      { id: 'l3', cust: 'c12', ext: '1007', queue: null, state: 'talking', since: t - 73000, dir: 'out' },
      { id: 'l4', cust: 'c9', ext: '1004', queue: '6300', state: 'ringing', since: t - 7000, dir: 'in' }
    ];
    EMPLOYEES.forEach(e => { LIVE.ext[e.ext] = { state: 'idle', since: t - (5 + Number(e.ext.slice(-1)) * 7) * MIN }; });
    LIVE.ext['1002'].state = 'offline';
    LIVE.ext['1005'].state = 'pause';
    LIVE.ext['1006'].state = 'idle';
    LIVE.active.forEach(a => { if (a.ext) LIVE.ext[a.ext] = { state: a.state === 'talking' ? 'busy' : 'ringing', since: a.since }; });
  })();

  function liveTick() {
    const t = now();
    // Every few seconds something changes: a ringing call is answered, a waiting caller is picked up, a call ends, a new one arrives.
    if (Math.random() < 0.18) {
      const r = LIVE.active.find(a => a.state === 'ringing');
      const w = LIVE.active.find(a => a.state === 'waiting');
      const talking = LIVE.active.filter(a => a.state === 'talking');
      if (r) { r.state = 'talking'; r.since = t; LIVE.ext[r.ext] = { state: 'busy', since: t }; }
      else if (w) {
        const free = QUEUES.find(q => q.num === w.queue).members.find(x => LIVE.ext[x].state === 'idle');
        if (free) { w.state = 'ringing'; w.ext = free; w.since = t; LIVE.ext[free] = { state: 'ringing', since: t }; }
      } else if (talking.length > 2) {
        const e = talking[0]; e.state = 'ended'; LIVE.ext[e.ext] = { state: 'idle', since: t };
        LIVE.active = LIVE.active.filter(a => a.state !== 'ended');
      } else {
        const pool = customers.filter(c => c.name);
        LIVE.active.push({ id: 'l' + t, cust: pool[Math.floor(Math.random() * pool.length)].id, ext: null, queue: Math.random() < 0.5 ? '6400' : '6300', state: 'waiting', since: t, dir: 'in' });
      }
    }
    if (VIEW === 'live') { const b = root.querySelector('.ccc-body'); if (b) b.innerHTML = viewLive(); }
    root.querySelectorAll('.ccc-dot-n').forEach(n => { n.textContent = liveNow(); });
    const bt = layer.querySelector('[data-bar-t]');
    if (bt && active && active.t1) bt.textContent = dur(Math.round((now() - active.t1) / 1000)) || '0:00';
  }

  const EXT_STATE = { idle: ['متاح', 'ok'], busy: ['في مكالمة', 'busy'], ringing: ['يرن', 'rng'], pause: ['استراحة', 'warn'], offline: ['غير متصل', 'off'] };

  function viewLive() {
    if (!can('live') || !S.sync.live) {
      return '<div class="ccc-empty big">' + I('activity') + '<b>' + (can('live') ? 'الأحداث الحية متوقفة' : 'المتابعة المباشرة تحتاج الـ API') + '</b><span>'
        + (can('live') ? 'شغّل «الأحداث الحية» من صفحة الإعداد لترى المكالمات الجارية ومن المتاح لاستقبال مكالمة.' : 'سنترال ' + model().short + ' لا يتيح الـ API، فلا يعرف كليك شات بالمكالمة إلا بعد انتهائها. تعمل هذه الصفحة مع P550 وما فوقه أو النسخة السحابية.')
        + '</span><a class="ccc-btn pri" href="telephony__center.html#sync">صفحة الإعداد</a></div>';
    }
    const t = now();
    const act = LIVE.active;
    const waiting = act.filter(a => a.state === 'waiting');
    const exts = EMPLOYEES.map(e => Object.assign({ e }, LIVE.ext[e.ext]));
    const free = exts.filter(x => x.state === 'idle').length;
    const longest = waiting.length ? Math.max(...waiting.map(a => (t - a.since) / 1000)) : 0;
    let h = '<div class="ccc-kpis">'
      + '<div class="ccc-kpi plain"><span>مكالمات الآن</span><b>' + act.filter(a => a.state !== 'waiting').length + '</b><small>' + act.filter(a => a.state === 'talking').length + ' في حديث · ' + act.filter(a => a.state === 'ringing').length + ' ترن</small></div>'
      + '<div class="ccc-kpi plain ' + (waiting.length ? 'warn' : '') + '"><span>في الانتظار</span><b>' + waiting.length + '</b><small>أطول انتظار ' + (longest ? dur(Math.round(longest)) : '—') + '</small></div>'
      + '<div class="ccc-kpi plain"><span>متاحون لاستقبال مكالمة</span><b>' + free + '</b><small>من ' + exts.filter(x => x.state !== 'offline').length + ' متصلين</small></div>'
      + '<div class="ccc-kpi plain"><span>اليوم حتى الآن</span><b>' + calls.filter(c => c.at >= startOfDay(t) && c.dir === 'in').length + '</b><small>مكالمة واردة</small></div></div>';
    h += '<div class="ccc-live"><section class="ccc-card"><div class="ccc-card-h"><h3>' + I('phone-call') + 'المكالمات الجارية</h3><span class="ccc-livepill"><i></i>مباشر</span></div>';
    if (!act.length) h += '<p class="ccc-muted pad">لا توجد مكالمة جارية.</p>';
    act.slice().sort((a, b) => ({ waiting: 0, ringing: 1, talking: 2 }[a.state] - { waiting: 0, ringing: 1, talking: 2 }[b.state])).forEach(a => {
      const cu = cust(a.cust); const e = a.ext && emp(a.ext); const q = queue(a.queue);
      h += '<div class="ccc-lc ' + a.state + '"><span class="ccc-lc-s">' + I(a.state === 'waiting' ? 'hourglass' : a.state === 'ringing' ? 'bell' : a.dir === 'out' ? 'phone-outgoing' : 'phone-call') + '</span>'
        + '<div class="ccc-lc-b"><b>' + (cu.name ? esc(cu.name) : '<span dir="ltr">' + local(cu.phones[0]) + '</span>') + '</b><small>' + (a.state === 'waiting' ? 'ينتظر في ' + esc(q.name) : (a.state === 'ringing' ? 'يرن عند ' : a.dir === 'out' ? 'اتصال من ' : 'مع ') + esc(e ? (e.user ? e.name : 'التحويلة ' + e.ext) : '')) + (q && a.state !== 'waiting' ? ' · ' + esc(q.name) : '') + '</small></div>'
        + '<span class="ccc-lc-t" dir="ltr">' + (dur(Math.round((t - a.since) / 1000)) || '0:00') + '</span>'
        + '<span class="ccc-lc-st">' + { waiting: 'في الانتظار', ringing: 'يرن', talking: 'في حديث' }[a.state] + '</span>'
        + '<button type="button" class="ccc-ib sm" disabled title="التنصّت والهمس: المرحلة القادمة">' + I('volume-2') + '</button></div>';
    });
    h += '</section><section class="ccc-card"><div class="ccc-card-h"><h3>' + I('headset') + 'التحويلات</h3><small>' + free + ' متاح</small></div><div class="ccc-exts">';
    exts.forEach(x => {
      const [lbl, cls] = EXT_STATE[x.state];
      const today = calls.filter(c => c.ext === x.e.ext && c.at >= startOfDay(t)).length;
      h += '<div class="ccc-ext ' + cls + '"><span class="ccc-av">' + (x.e.user ? esc(initials(x.e.name)) : x.e.ext.slice(-2)) + '<i></i></span><div><b>' + esc(x.e.user ? x.e.name : 'التحويلة ' + x.e.ext) + '</b><small><span dir="ltr">' + x.e.ext + '</span> · ' + today + ' مكالمة اليوم</small></div>'
        + '<span class="ccc-ext-s"><em>' + lbl + '</em><small dir="ltr">' + (x.state === 'offline' ? '' : dur(Math.round((t - x.since) / 1000))) + '</small></span></div>';
    });
    h += '</div></section></div>';
    h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('route') + 'الطوابير الآن</h3></div><div class="ccc-qnow">' + QUEUES.map(q => {
      const w = waiting.filter(a => a.queue === q.num).length;
      const m = q.members.map(x => LIVE.ext[x].state);
      return '<div><b>' + esc(q.name) + '</b><small>' + q.num + ' · ' + esc(q.strategy) + '</small><span><em class="' + (w ? 'warn' : '') + '">' + w + ' ينتظر</em><em>' + m.filter(s => s === 'idle').length + ' متاح</em><em>' + m.filter(s => s === 'busy').length + ' في مكالمة</em></span></div>';
    }).join('') + '</div></section>';
    return h;
  }

  /* ------------------------------------------------------------------ queues & team */

  function stats(list) {
    const ext = list.filter(c => c.dir !== 'internal');
    const inc = ext.filter(c => c.dir === 'in');
    const ans = inc.filter(c => c.status === 'answered');
    const all = ext.filter(c => c.status === 'answered');
    return {
      calls: ext.length, inc: inc.length, out: ext.length - inc.length, ans: ans.length, missed: inc.length - ans.length,
      rate: pct(ans.length, inc.length), avg: all.length ? Math.round(all.reduce((s, c) => s + c.talk, 0) / all.length) : 0,
      talk: all.reduce((s, c) => s + c.talk, 0), wait: ans.length ? Math.round(ans.reduce((s, c) => s + c.wait, 0) / ans.length) : 0,
      maxWait: inc.length ? Math.max(...inc.map(c => c.wait)) : 0, outcome: all.filter(c => c.outcome).length, allAns: all.length
    };
  }
  let range = 'week';
  const rangeSeg = () => '<div class="ccc-seg sm">' + [['today', 'اليوم'], ['week', '7 أيام'], ['month', '14 يوماً']].map(([k, l]) => '<button type="button" data-act="range" data-v="' + k + '"' + (range === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
  const inRange = (c) => { const [a] = periodRange(range); return c.at >= a; };
  const bar = (v, cls) => '<span class="ccc-meter ' + (cls || '') + '"><i style="width:' + v + '%"></i></span>';

  function viewQueues() {
    let h = '<div class="ccc-toolbar"><p class="ccc-lead">كيف يرد كل طابور ومجموعة رنين على المتصلين.</p>' + rangeSeg() + '</div><div class="ccc-qgrid">';
    QUEUES.forEach(q => {
      const st = stats(calls.filter(c => c.queue === q.num && inRange(c)));
      h += '<section class="ccc-card ccc-qc"><div class="ccc-card-h"><h3>' + I(q.kind === 'queue' ? 'route' : 'users') + esc(q.name) + '</h3><small dir="ltr">' + q.num + '</small></div>'
        + '<div class="ccc-qc-r"><b>' + st.rate + '%</b><span>نسبة الرد</span>' + bar(st.rate, st.rate < 75 ? 'warn' : '') + '</div>'
        + '<dl class="ccc-qc-s"><div><dt>المكالمات</dt><dd>' + st.inc + '</dd></div><div><dt>تم الرد</dt><dd>' + st.ans + '</dd></div><div><dt>فائتة</dt><dd class="' + (st.missed ? 'miss' : '') + '">' + st.missed + '</dd></div>'
        + '<div><dt>متوسط الانتظار</dt><dd>' + st.wait + ' ث</dd></div><div><dt>أطول انتظار</dt><dd>' + st.maxWait + ' ث</dd></div><div><dt>متوسط المكالمة</dt><dd>' + dur(st.avg) + '</dd></div></dl>'
        + '<div class="ccc-qc-m"><small>' + (q.kind === 'queue' ? 'طابور' : 'مجموعة رنين') + ' · ' + esc(q.strategy) + '</small><span>' + q.members.map(x => { const e = emp(x); return '<span class="ccc-av sm" title="' + esc(e.user ? e.name : 'التحويلة ' + x + ' (غير مربوطة)') + '">' + (e.user ? esc(initials(e.name)) : x.slice(-2)) + '</span>'; }).join('') + '</span></div>'
        + '<a class="ccc-lnk" href="telephony.html#chip=all&period=' + (range === 'today' ? 'today' : range === 'week' ? 'week' : 'month') + '&queue=' + q.num + '">عرض مكالمات الطابور ' + I('chevron-left') + '</a></section>';
    });
    h += '</div><p class="ccc-fine">' + I('info') + 'الطوابير ومجموعات الرنين تُقرأ من السنترال مع جرد الإعدادات كل ليلة. الموظف في كل مكالمة هو التحويلة التي ردّت فعلاً، والطابور محفوظ في حقل مستقل.</p>';
    return h;
  }

  function viewTeam() {
    let h = '<div class="ccc-toolbar"><p class="ccc-lead">مكالمات كل موظف والفائتة والمتابعات المفتوحة.</p>' + rangeSeg() + '</div>'
      + '<div class="ccc-table team" role="table"><div class="ccc-tr ccc-th" role="row"><span>الموظف</span><span>الحالة</span><span>المكالمات</span><span>واردة / صادرة</span><span>نسبة الرد</span><span>متوسط المكالمة</span><span>مدة الكلام</span><span>بنتيجة</span><span>متابعات مفتوحة</span></div>';
    EMPLOYEES.forEach(e => {
      const st = stats(calls.filter(c => c.ext === e.ext && inRange(c)));
      const [lbl, cls] = EXT_STATE[LIVE.ext[e.ext].state];
      const openT = tickets.filter(t => t.assignee === e.ext && t.status === 'open');
      const late = openT.filter(t => t.due < now()).length;
      h += '<div class="ccc-tr" role="row"><span class="ccc-emp-c"><span class="ccc-av">' + (e.user ? esc(initials(e.name)) : e.ext.slice(-2)) + '</span><span><b>' + esc(e.user ? e.name : 'التحويلة ' + e.ext) + '</b><small><span dir="ltr">' + e.ext + '</span>' + (e.user ? '' : ' · <a class="ccc-unl" href="telephony__extensions.html">' + I('link') + 'غير مربوطة</a>') + '</small></span></span>'
        + '<span><em class="ccc-st ' + cls + '">' + (can('live') && S.sync.live ? lbl : '—') + '</em></span>'
        + '<span class="n">' + st.calls + '</span><span class="n">' + st.inc + ' / ' + st.out + '</span>'
        + '<span class="n">' + (st.inc ? st.rate + '%' + bar(st.rate, st.rate < 75 ? 'warn' : '') : '—') + '</span>'
        + '<span class="n">' + (dur(st.avg) || '—') + '</span><span class="n">' + durWords(st.talk) + '</span>'
        + '<span class="n">' + (st.allAns ? pct(st.outcome, st.allAns) + '%' : '—') + '</span>'
        + '<span class="n">' + (openT.length ? '<a href="telephony__tickets.html" class="ccc-b' + (late ? ' warn' : '') + '">' + openT.length + (late ? ' · ' + late + ' متأخرة' : '') + '</a>' : '0') + '</span></div>';
    });
    return h + '</div>';
  }

  /* ------------------------------------------------------------------ tickets */

  const TF = { tab: 'open', who: '', q: '' };
  if (!isAdmin()) TF.who = meExt();

  function viewTickets() {
    const t = now();
    const mine = (x) => !TF.who || x.assignee === TF.who;
    const base = tickets.filter(mine);
    const counts = { open: base.filter(x => x.status === 'open').length, late: base.filter(x => x.status === 'open' && x.due < t).length, closed: base.filter(x => x.status === 'closed').length, all: base.length };
    const q = TF.q.trim(); const nq = normalize(q);
    const list = base.filter(x => (TF.tab === 'all' || (TF.tab === 'late' ? x.status === 'open' && x.due < t : x.status === TF.tab)))
      .filter(x => { if (!q) return true; const cu = cust(x.cust); return (custName(cu) + ' #' + x.id + ' ' + x.subject).includes(q) || (nq.length > 2 && cu.phones.some(p => p.includes(nq))); })
      .sort((a, b) => (TF.tab === 'closed' ? b.at - a.at : a.due - b.due));
    let h = '<div class="ccc-filters"><div class="ccc-chips">' + [['open', 'مفتوحة'], ['late', 'متأخرة'], ['closed', 'مغلقة'], ['all', 'الكل']].map(([k, l]) => '<button type="button" data-act="tk-tab" data-v="' + k + '"' + (TF.tab === k ? ' class="on"' : '') + '>' + l + '<b class="ccc-cnt' + (k === 'late' && counts.late ? ' warn' : '') + '">' + counts[k] + '</b></button>').join('') + '</div>'
      + '<div class="ccc-fl-e"><label class="ccc-search">' + I('search') + '<input type="search" data-in="tk-q" value="' + esc(TF.q) + '" placeholder="الاسم أو الرقم أو #التذكرة"></label>'
      + (isAdmin() ? '<select class="ccc-sel" data-in="tk-who"><option value="">كل الموظفين</option><option value="1001"' + (TF.who === '1001' ? ' selected' : '') + '>متابعاتي</option>' + EMPLOYEES.filter(e => e.ext !== '1001').map(e => '<option value="' + e.ext + '"' + (TF.who === e.ext ? ' selected' : '') + '>' + esc(e.user ? e.name : 'التحويلة ' + e.ext) + '</option>').join('') + '</select>' : '')
      + '</div></div><p class="ccc-hint">' + I('info') + 'تفتح المكالمة الفائتة تذكرة تلقائياً، وتُغلق تلقائياً عند التواصل مع العميل هاتفياً. افتح تذكرة بنفسك من أي مكالمة لأي متابعة أخرى. القواعد في <a href="telephony__center.html#cycle">دورة المكالمة</a>.</p>';
    if (!list.length) return h + '<div class="ccc-empty">' + I('ticket') + '<b>لا توجد تذاكر هنا.</b><span>' + (TF.tab === 'late' ? 'لا توجد متابعة متأخرة.' : 'جرّب تبويباً آخر.') + '</span></div>';
    h += '<div class="ccc-table tickets" role="table"><div class="ccc-tr ccc-th" role="row"><span></span><span>التذكرة</span><span>العميل</span><span>المصدر</span><span>المسؤول</span><span>الموعد</span></div>';
    list.forEach(x => {
      const cu = cust(x.cust);
      const lastCall = calls.find(c => c.id === x.calls[x.calls.length - 1]);
      h += '<div class="ccc-tr' + (x.status === 'open' && x.due < t ? ' late' : '') + '" role="row" tabindex="0" data-act="open-ticket" data-id="' + x.id + '">'
        + '<span><i class="ccc-prio ' + x.priority + '" title="' + (x.priority === 'high' ? 'أولوية عالية' : 'أولوية عادية') + '"></i></span>'
        + '<span class="ccc-cu"><b>#' + x.id + ' ' + esc(x.subject) + '</b><small>' + x.calls.length + ' مكالمة' + (lastCall && lastCall.wa ? ' · واتساب ' + WA_SHORT[lastCall.wa] : '') + '</small></span>'
        + '<span class="ccc-cu"><b' + (cu.name ? '' : ' class="mut"') + '>' + esc(cu.name || 'متصل غير معروف') + '</b><small>' + num(cu.phones[0]) + '</small></span>'
        + '<span><em class="ccc-q">' + esc(x.source) + '</em></span>'
        + '<span class="ccc-emp"><b>' + esc(emp(x.assignee) && emp(x.assignee).user ? nameOfExt(x.assignee) : 'التحويلة ' + x.assignee) + '</b></span>'
        + '<span class="ccc-time">' + dueLabel(x) + '</span>'
        + '<span class="ccc-acts">' + (x.status === 'open' ? '<button type="button" class="ccc-ib sm" data-act="call" data-num="' + cu.phones[0] + '" data-cust="' + cu.id + '" title="اتصال">' + I('phone') + '</button><button type="button" class="ccc-ib sm" data-act="wa" data-cust="' + cu.id + '" title="واتساب">' + I('message-circle') + '</button>' : '') + '</span></div>';
    });
    return h + '</div>';
  }

  let drawerTicket = null;
  function renderTicketDrawer() {
    const x = drawerTicket;
    if (!x) { slot('drawer').innerHTML = ''; return; }
    const cu = cust(x.cust);
    const tc = x.calls.map(id => calls.find(c => c.id === id)).filter(Boolean);
    const prev = slot('drawer').querySelector('.ccc-drawer');
    const keep = prev ? prev.querySelector('.ccc-dr-b').scrollTop : 0;
    slot('drawer').innerHTML = '<div class="ccc-scrim' + (prev ? '' : ' anim') + '" data-act="drawer-close"></div><aside class="ccc-drawer' + (prev ? '' : ' anim') + '" role="dialog" aria-label="تذكرة المتابعة">'
      + '<div class="ccc-dr-h"><span class="ccc-dir ' + (x.status === 'open' ? 'miss' : 'ok') + '">' + I('ticket') + '</span><div><b>#' + x.id + ' ' + esc(x.subject) + '</b><small>' + (x.status === 'open' ? 'مفتوحة · ' : 'مغلقة · ') + dueLabel(x) + '</small></div>'
      + '<button type="button" class="ccc-ib" data-act="drawer-close" aria-label="إغلاق">' + I('x') + '</button></div><div class="ccc-dr-b">' + callerCard(cu)
      + '<div class="ccc-grid3"><label class="ccc-f">المسؤول<select class="ccc-sel" data-in="tk-assignee">' + EMPLOYEES.map(e => '<option value="' + e.ext + '"' + (x.assignee === e.ext ? ' selected' : '') + '>' + esc(e.user ? e.name : 'التحويلة ' + e.ext) + '</option>').join('') + '</select></label>'
      + '<label class="ccc-f">الأولوية<select class="ccc-sel" data-in="tk-prio"><option value="normal"' + (x.priority === 'normal' ? ' selected' : '') + '>عادية</option><option value="high"' + (x.priority === 'high' ? ' selected' : '') + '>عالية</option></select></label>'
      + '<label class="ccc-f">المتابعة قبل<input class="ccc-in" type="datetime-local" data-in="tk-due" value="' + new Date(x.due - new Date().getTimezoneOffset() * MIN).toISOString().slice(0, 16) + '"></label></div>'
      + '<section class="ccc-sec"><h4>' + I('phone') + 'المكالمات مع هذا العميل في التذكرة</h4><div class="ccc-mini-list">' + tc.map(c => '<button type="button" data-act="open-call" data-id="' + c.id + '">' + dirIcon(c) + '<span>' + (c.dir === 'out' ? 'صادرة' : 'واردة') + ' · ' + STATUS[c.status] + '</span><small>' + rel(c.at) + '</small></button>').join('') + '</div></section>'
      + '<section class="ccc-sec"><h4>' + I('clock') + 'السجل</h4><ol class="ccc-tl">' + x.history.slice().reverse().map(e => '<li>' + I('sticky-note') + '<span>' + esc(e.t) + '<small>' + esc(e.by) + '</small></span><time>' + rel(e.at) + '</time></li>').join('') + '</ol>'
      + '<textarea class="ccc-in" rows="2" data-in="tk-note" placeholder="ماذا قال العميل؟ وما الخطوة التالية؟"></textarea><div class="ccc-row-e"><button type="button" class="ccc-btn sm" data-act="tk-add-note">' + I('plus') + 'إضافة ملاحظة</button></div></section>'
      + '<div class="ccc-dr-f">' + (x.status === 'open' ? '<button type="button" class="ccc-btn pri" data-act="tk-close">' + I('circle-check') + 'إغلاق التذكرة</button>' : '<button type="button" class="ccc-btn" data-act="tk-reopen">' + I('undo-2') + 'إعادة فتح</button>') + '</div></div></aside>';
    if (prev) slot('drawer').querySelector('.ccc-dr-b').scrollTop = keep;
  }

  function newTicket(c) {
    modal('تذكرة متابعة جديدة', '<label class="ccc-f">الموضوع<input class="ccc-in" data-f="subject" placeholder="مثال: يريد عرض سعر مكتوب"></label>'
      + '<div class="ccc-grid3"><label class="ccc-f">المسؤول<select class="ccc-sel" data-f="assignee">' + EMPLOYEES.filter(e => e.user).map(e => '<option value="' + e.ext + '"' + (e.ext === (c.ext || meExt()) ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') + '</select></label>'
      + '<label class="ccc-f">الأولوية<select class="ccc-sel" data-f="priority"><option value="normal">عادية</option><option value="high">عالية</option></select></label>'
      + '<label class="ccc-f">المتابعة خلال<select class="ccc-sel" data-f="within"><option value="1">ساعة</option><option value="4">4 ساعات</option><option value="24" selected>يوم</option><option value="72">3 أيام</option></select></label></div>'
      + '<label class="ccc-f">ملاحظة<textarea class="ccc-in" rows="2" data-f="note"></textarea></label>',
    '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><button type="button" class="ccc-btn pri" data-act="tk-create" data-call="' + c.id + '">فتح التذكرة</button>');
  }

  /* ------------------------------------------------------------------ render + events */

  const ACT = {};
  C.ACT = ACT;
  C.ui = { esc, I, dur, durWords, rel, local, normalize, num, cust, emp, queue, stats, pct, toast, modal, closeModal, confirmBox, render: () => render(), handled, can, model, isAdmin, startOfDay, fullFmt, tFmt, dFmt, LOC, audit, STATUS };

  function render() {
    if (VIEW === 'setup' && !isAdmin()) {
      root.innerHTML = header() + '<div class="ccc-body"><div class="ccc-empty big">' + I('lock') + '<b>الإعداد للمديرين فقط</b><span>اطلب من مدير مساحة العمل ربط تحويلتك أو تغيير الإعدادات.</span><a class="ccc-btn pri" href="telephony.html">مكالماتي</a></div></div>';
      return;
    }
    if (!isAdmin() && ['live', 'queues', 'team', 'report'].includes(VIEW)) {
      root.innerHTML = header() + '<div class="ccc-body"><div class="ccc-empty big">' + I('lock') + '<b>هذه الصفحة للمشرفين</b><span>يرى الموظف مكالماته ومتابعاته فقط.</span><a class="ccc-btn pri" href="telephony.html">مكالماتي</a></div></div>';
      return;
    }
    const views = Object.assign({ calls: viewCalls, live: viewLive, queues: viewQueues, team: viewTeam, tickets: viewTickets }, C.views);
    const body = views[VIEW] ? views[VIEW](SUB) : '';
    const scroll = (root.querySelector('.ccc-body') || {}).scrollTop || 0;
    root.innerHTML = header() + healthBar() + '<div class="ccc-body' + (VIEW === 'setup' ? ' setup' : VIEW === 'calls' ? ' calls' : '') + '">' + body + '</div>';
    root.querySelector('.ccc-body').scrollTop = scroll;
    root.dataset.role = S.role;
  }
  C.render = render;

  const onClick = (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!ev.target.closest('.ccc-menu-w')) closeMenus();
    if (!el) return;
    const a = el.getAttribute('data-act');
    if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
    if (a !== 'open-call' && a !== 'open-ticket') ev.stopPropagation();
    if (ACT[a]) ACT[a](el, ev);
  };
  root.addEventListener('click', onClick);
  layer.addEventListener('click', onClick);
  document.addEventListener('click', (ev) => { if (!ev.target.closest('.ccc-menu-w')) closeMenus(); });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { if (slot('modal').innerHTML) closeModal(); else if (slot('dial').innerHTML) slot('dial').innerHTML = ''; else ACT['drawer-close'](); }
    // Typing a digit anywhere on the page opens the phone with it: the quickest way to a call.
    const tg = ev.target;
    if (/^[0-9+]$/.test(ev.key) && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !(tg.closest && tg.closest('input, textarea, select, [contenteditable]'))
      && !slot('dial').innerHTML && !slot('modal').innerHTML && !ringing) {
      ev.preventDefault(); DP.value = ev.key; DP.typed = true; DP.sel = null; dialPad();
    }
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('.ccc-tr[data-act]')) ev.target.click();
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('[data-in="dial"]')) { ev.preventDefault(); ACT['dial-go'](); }
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('[data-f="tag-new"]')) { ev.preventDefault(); ACT['tag-new'](); }
  });

  const onInput = (ev) => {
    const el = ev.target.closest('[data-in]');
    if (!el) return;
    const k = el.getAttribute('data-in');
    if (IN[k]) IN[k](el, ev);
  };
  const IN = {};
  C.IN = IN;
  root.addEventListener('input', onInput); layer.addEventListener('input', onInput);
  root.addEventListener('change', onInput); layer.addEventListener('change', onInput);

  /* -- header & shared */
  ACT.menu = (el) => { const m = el.parentElement.querySelector('.ccc-menu'); const was = m.hidden; closeMenus(); m.hidden = !was; };
  ACT.presence = (el) => { S.presence = el.dataset.v; C.saveSettings(); toast('حالتك الآن: ' + PRESENCE[S.presence].label + (S.presence === 'available' ? '. تصلك مكالمات الطوابير.' : '. لن تصلك مكالمات الطوابير.')); render(); };
  ACT.role = (el) => { S.role = el.dataset.v; C.saveSettings(); TF.who = isAdmin() ? '' : meExt(); render(); };
  ACT['reset-demo'] = () => confirmBox('إعادة بيانات العرض', 'تُحذف الأسماء والنتائج والملاحظات والتذاكر والإعدادات التي غيّرتها في هذه الصفحات، وتعود كما كانت.', 'إعادة', C.resetAll, true);
  ACT['health-more'] = () => { healthOpen = !healthOpen; render(); };
  ACT['modal-close'] = closeModal;
  const copyText = (t, msg) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(msg), () => toast(msg));
  ACT['copy-num'] = (el) => { copyText(el.dataset.v, 'نُسخ الرقم <span dir="ltr">' + esc(local(normalize(el.dataset.v))) + '</span>'); el.classList.add('done'); setTimeout(() => el.classList.remove('done'), 1200); };
  const callLink = (c) => location.href.split('#')[0] + '#call=' + c.id;
  function callSummary(c) {
    const cu = cust(c.cust); const e = emp(c.ext);
    return [(c.dir === 'in' ? 'مكالمة واردة' : c.dir === 'out' ? 'مكالمة صادرة' : 'مكالمة داخلية') + ' · ' + STATUS[c.status] + ' · #' + c.id,
      cu ? 'العميل: ' + (cu.name || 'بدون اسم') + ' (' + local(cu.phones[0]) + ')' : '',
      'الوقت: ' + fullFmt.format(c.at),
      c.status === 'answered' ? 'المدة: ' + dur(c.talk) + (e && e.user ? ' · الموظف: ' + e.name : '') : 'رنّت مدة ' + c.ring + ' ث دون رد',
      pathOf(c).length ? 'المسار: ' + pathOf(c).map(x => x[1]).join(' ← ') : '',
      c.outcome ? 'النتيجة: ' + c.outcome : '', c.note ? 'ملاحظة: ' + c.note : '', 'الرابط: ' + callLink(c)].filter(Boolean).join('\n');
  }
  ACT.share = (el) => {
    const c = calls.find(x => x.id === el.dataset.id); if (!c) return;
    const cu = cust(c.cust);
    const opt = (act, ic, t, sub) => '<button type="button" class="ccc-share-o" data-act="' + act + '" data-id="' + c.id + '">' + I(ic) + '<span><b>' + t + '</b><small>' + sub + '</small></span></button>';
    const ltr = (x) => '<span dir="ltr">' + x + '</span>';
    modal('مشاركة المكالمة', '<div class="ccc-share">'
      + (cu ? '<div class="ccc-share-n">' + avatar(cu) + '<span><b>' + esc(cu.name || 'بدون اسم') + '</b>' + phoneBtn(cu.phones[0], 'lg') + '</span></div>' : '')
      + (cu ? opt('share-num', 'copy', 'نسخ الرقم', ltr(local(cu.phones[0])) + ' · ' + ltr('+' + cu.phones[0])) : '')
      + opt('share-link', 'link', 'نسخ رابط المكالمة', 'يفتح تفاصيل المكالمة والتسجيل لمن لديه صلاحية')
      + opt('share-sum', 'file-text', 'نسخ ملخص المكالمة', 'العميل والوقت والمدة والمسار والنتيجة')
      + opt('share-wa', 'message-circle', 'إرسال الملخص على واتساب', 'تختار المحادثة بعد ذلك')
      + '<div class="ccc-share-t"><label>إرسال إلى زميل<select class="ccc-sel" data-f="share-to">' + EMPLOYEES.filter(e => e.user && e.ext !== meExt()).map(e => '<option value="' + e.ext + '">' + esc(e.name) + ' · ' + e.ext + '</option>').join('') + '</select></label>'
      + '<input class="ccc-in" data-f="share-msg" placeholder="رسالة قصيرة (اختياري)، مثل: تابع معه العرض"><button type="button" class="ccc-btn pri" data-act="share-team" data-id="' + c.id + '">' + I('users') + 'إرسال</button></div></div>');
  };
  ACT['share-num'] = (el) => { const cu = cust(calls.find(x => x.id === el.dataset.id).cust); closeModal(); copyText(local(cu.phones[0]).replace(/\s/g, ''), 'نُسخ الرقم <span dir="ltr">' + local(cu.phones[0]) + '</span>'); };
  ACT['share-link'] = (el) => { closeModal(); copyText(callLink(calls.find(x => x.id === el.dataset.id)), 'نُسخ رابط المكالمة.'); };
  ACT['share-sum'] = (el) => { closeModal(); copyText(callSummary(calls.find(x => x.id === el.dataset.id)), 'نُسخ ملخص المكالمة.'); };
  ACT['share-wa'] = (el) => {
    const t = callSummary(calls.find(x => x.id === el.dataset.id)); closeModal();
    if (navigator.share) navigator.share({ text: t }).catch(() => {}); else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
  };
  ACT['share-team'] = (el) => {
    const m = slot('modal'); const e = emp(m.querySelector('[data-f="share-to"]').value);
    const msg = m.querySelector('[data-f="share-msg"]').value.trim();
    closeModal(); audit('مشاركة المكالمة #' + el.dataset.id + ' مع ' + e.name);
    toast('أُرسلت المكالمة إلى ' + esc(e.name) + ' في دردشة الفريق' + (msg ? ' مع رسالتك' : '') + '.');
  };
  ACT.copy = (el) => { (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.v) : Promise.resolve()).then(() => toast('تم النسخ.')); };
  ACT.export = () => toast('جارٍ تجهيز ملف Excel بالمكالمات حسب التصفية الحالية (' + filtered().length + ' مكالمة)…');
  ACT.wa = (el) => { const cu = cust(el.dataset.cust); toast('تُفتح محادثة واتساب مع ' + esc((cu && cu.name) || local(cu.phones[0])) + ' في صندوق الوارد.'); };
  ACT['demo-pop'] = () => {
    const c = calls.find(x => x.cust === 'c1' && x.status === 'answered') || calls.find(x => x.cust);
    screenPop(c);
  };
  const popEnd = () => { clearTimeout(screenPop.timer); slot('pop').innerHTML = ''; const r = ringing; ringing = null; return r; };
  ACT['pop-close'] = () => { popEnd(); };
  ACT['pop-open'] = (el) => { openCall(el.dataset.id); };
  ACT['pop-answer'] = () => {
    if (active) { toast('أنهِ المكالمة الحالية أولاً.', 'warn'); return; }
    const r = popEnd(); if (!r) return;
    const cu = cust(r.cust);
    slot('dial').innerHTML = ''; slot('next').innerHTML = '';
    active = { dir: 'in', number: cu.phones[0], cust: cu.id, queue: r.queue, trunk: LINES[0].num, state: 'talking', t0: r.at, t1: now(), outcome: null, note: '' };
    renderBar();
  };
  ACT['pop-decline'] = () => { const r = popEnd(); if (r) toast('رُفضت المكالمة، وتتحول إلى زميل متاح في الطابور.'); };
  ACT['pop-wa'] = () => {
    const r = popEnd(); if (!r) return;
    toast('رُفضت المكالمة، وأُرسلت إلى ' + esc(cust(r.cust).name || 'العميل') + ' رسالة واتساب: «نعتذر عن عدم الرد، وسنعاود الاتصال بك قريباً.»');
  };
  ACT['tag-edit'] = (el) => tagForm(cust(el.dataset.cust));
  ACT['tag-toggle'] = (el) => el.classList.toggle('on');
  ACT['tag-new'] = () => {
    const m = slot('modal'); const inp = m.querySelector('[data-f="tag-new"]'); const name = inp.value.trim();
    if (!name) { inp.focus(); return; }
    let k = Object.keys(TAGS).find(x => TAGS[x].name === name);
    if (!k) { k = 'u' + Date.now().toString(36); TAGS[k] = { name, tone: 'slate' }; E.customTags = Object.assign(E.customTags || {}, { [k]: TAGS[k] }); C.saveEdits(); }
    const box = m.querySelector('[data-f="tags"]');
    let b = box.querySelector('[data-v="' + k + '"]');
    if (!b) { box.insertAdjacentHTML('beforeend', '<button type="button" data-act="tag-toggle" data-v="' + k + '">' + tagPill(k) + '</button>'); b = box.lastElementChild; }
    b.classList.add('on'); inp.value = ''; inp.focus();
  };
  ACT['tag-save'] = (el) => {
    const cu = cust(el.dataset.cust);
    cu.tags = [...slot('modal').querySelectorAll('[data-f="tags"] .on')].map(b => b.dataset.v);
    E.tags[cu.id] = cu.tags; C.saveEdits(); audit('تعديل تصنيف ' + (cu.name || local(cu.phones[0])));
    closeModal(); toast('حُفظ التصنيف.'); render(); if (drawerCall) renderDrawer();
  };

  /* -- calls view */
  ACT.chip = (el) => { F.chip = el.dataset.v; shown = 60; saveF(); render(); };
  ACT.kpi = (el) => { F.chip = el.dataset.chip; shown = 60; saveF(); render(); };
  ACT.period = (el) => { F.period = el.dataset.v; shown = 60; saveF(); render(); };
  ACT['period-apply'] = (el) => {
    const m = el.closest('.ccc-menu'); const a = m.querySelector('[data-f="from"]').value; const b = m.querySelector('[data-f="to"]').value;
    if (!a) return;
    F.period = 'custom'; F.from = a; F.to = b || a; shown = 60; saveF(); render();
  };
  ACT.view = (el) => { F.view = el.dataset.v; saveF(); render(); };
  ACT.unfilter = (el) => { const k = el.dataset.k; F[k] = k === 'chip' ? 'all' : ''; shown = 60; saveF(); render(); };
  ACT.more = () => { shown += 60; render(); };
  ACT['clear-filters'] = () => { F.emp = ''; F.queue = ''; F.outcome = ''; F.tag = ''; F.len = ''; F.rec = ''; F.tk = ''; F.q = ''; if (SPECIAL.some(x => x[0] === F.chip)) F.chip = 'all'; saveF(); render(); };
  IN.special = (el, ev) => { if (ev.type !== 'change') return; F.chip = el.value || 'all'; shown = 60; saveF(); render(); };
  let qTimer;
  IN.q = (el) => { F.q = el.value; clearTimeout(qTimer); qTimer = setTimeout(() => { saveF(); render(); const i = root.querySelector('[data-in="q"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 220); };
  ['period', 'emp', 'queue', 'outcome', 'tag', 'sort', 'len', 'rec', 'tk'].forEach(k => { IN[k] = (el, ev) => { if (ev.type !== 'change') return; F[k] = el.value; shown = 60; saveF(); render(); }; });

  /* -- call drawer */
  ACT['open-call'] = (el, ev) => { if (ev && ev.target.closest('.ccc-acts, .ccc-addname, .ccc-unl') && el.classList.contains('ccc-tr')) return; drawerTicket = null; openCall(el.dataset.id, el.dataset.focus); };
  ACT['drawer-close'] = () => { drawerCall = null; drawerTicket = null; stopPlayer(); slot('drawer').innerHTML = ''; };
  ACT.outcome = (el) => {
    const c = drawerCall; const v = el.dataset.v;
    saveCall(c, { outcome: c.outcome === v ? null : v });
    renderDrawer(); render();
  };
  ACT['save-note'] = () => {
    const c = drawerCall; const ta = slot('drawer').querySelector('[data-in="note"]');
    saveCall(c, { note: ta.value.trim() });
    const s = slot('drawer').querySelector('[data-saved]'); if (s) s.hidden = false;
    render();
  };
  ACT.play = () => {
    const c = drawerCall;
    if (player.id !== c.id) { stopPlayer(); player.id = c.id; player.pos = 0; }
    player.playing = !player.playing;
    clearInterval(player.timer);
    if (player.playing) player.timer = setInterval(() => {
      player.pos += 0.25 * player.speed;
      if (player.pos >= c.talk) { player.pos = 0; player.playing = false; clearInterval(player.timer); renderDrawer(); return; }
      paintPlayer(c);
    }, 250);
    renderDrawer();
  };
  function paintPlayer(c) {
    const w = slot('drawer').querySelector('.ccc-wave');
    if (!w) return;
    const bars = w.children;
    for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('p', i / bars.length < player.pos / c.talk);
    const t = slot('drawer').querySelector('.ccc-pt');
    if (t) t.textContent = (dur(Math.round(player.pos)) || '0:00') + ' / ' + dur(c.talk);
  }
  function stopPlayer() { clearInterval(player.timer); player.playing = false; player.id = null; player.pos = 0; player.transcribing = false; }
  ACT.seek = (el, ev) => {
    const r = el.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (r.right - ev.clientX) / r.width)); // RTL: progress grows from the right
    if (player.id !== drawerCall.id) { player.id = drawerCall.id; }
    player.pos = f * drawerCall.talk; renderDrawer();
  };
  ACT.speed = () => { player.speed = player.speed === 1 ? 1.5 : player.speed === 1.5 ? 2 : 1; renderDrawer(); };
  ACT['rec-dl'] = () => toast('يُنزَّل التسجيل بصيغة MP3.');
  ACT['rec-retry'] = () => { saveCall(drawerCall, { rec: 'ready' }); toast('تم تنزيل التسجيل من السنترال.'); renderDrawer(); };
  ACT.transcribe = () => {
    const c = drawerCall; player.transcribing = true; saveCall(c, { transcript: null, summary: null }); renderDrawer();
    setTimeout(() => { player.transcribing = false; if (drawerCall === c) { saveCall(c, { transcript: 'done' }); renderDrawer(); } }, 2400);
  };
  ACT['toggle-tr'] = () => { drawerCall._full = !drawerCall._full; renderDrawer(); };
  ACT['new-ticket'] = () => newTicket(drawerCall);
  ACT['link-ticket'] = (el) => {
    const t = tickets.find(x => x.id === el.dataset.id); const c = drawerCall;
    t.calls.push(c.id); t.history.push({ at: now(), t: 'رُبطت المكالمة #' + c.id + ' بالتذكرة', by: emp(meExt()).name });
    saveTicket(t, { calls: t.calls }); saveCall(c, { ticket: t.id }); audit('ربط المكالمة #' + c.id + ' بالتذكرة #' + t.id);
    toast('رُبطت المكالمة بالتذكرة #' + t.id + '.'); renderDrawer(); render();
  };
  ACT['unlink-ticket'] = (el) => {
    const t = tickets.find(x => x.id === el.dataset.id); const c = drawerCall;
    t.calls = t.calls.filter(id => id !== c.id); t.history.push({ at: now(), t: 'فُك ربط المكالمة #' + c.id, by: emp(meExt()).name });
    saveTicket(t, { calls: t.calls }); saveCall(c, { ticket: null }); audit('فك ربط المكالمة #' + c.id + ' من التذكرة #' + t.id);
    toast('فُك ربط المكالمة من التذكرة #' + t.id + '.', '', () => { ACT['link-ticket'](el); }); renderDrawer(); render();
  };

  /* -- names */
  ACT['add-name'] = (el) => nameForm(cust(el.dataset.cust), 'إضافة اسم');
  ACT['edit-name'] = (el) => nameForm(cust(el.dataset.cust), 'تعديل الاسم');
  ACT['name-new'] = (el) => nameForm(cust(el.dataset.cust), 'عميل جديد بهذا الرقم');
  ACT.pick = (el) => { el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
  ACT['name-save'] = (el) => {
    const cu = cust(el.dataset.cust); const m = slot('modal');
    const name = (m.querySelector('[data-f="first"]').value.trim() + ' ' + m.querySelector('[data-f="last"]').value.trim()).trim();
    const kindBtn = m.querySelector('[data-f="kind"] .on');
    if (!name) { m.querySelector('[data-f="first"]').focus(); return; }
    const old = cu.name;
    cu.name = name; E.names[cu.id] = name;
    if (kindBtn) { cu.kind = kindBtn.dataset.v; E.kinds[cu.id] = cu.kind; }
    C.saveEdits(); audit('تغيير اسم ' + local(cu.phones[0]) + ' من «' + (old || 'بدون اسم') + '» إلى «' + name + '»');
    closeModal(); toast('حُفظ الاسم: ' + esc(name) + '.'); render(); if (drawerCall) renderDrawer(); if (drawerTicket) renderTicketDrawer();
  };
  ACT['link-cust'] = (el) => linkForm(cust(el.dataset.cust));
  IN['link-q'] = (el) => { const l = slot('modal').querySelector('[data-pick-list]'); l.innerHTML = pickList(el.value.trim(), drawerCall && drawerCall.cust); };
  ACT['link-to'] = (el) => {
    const target = cust(el.dataset.id); const from = cust(drawerCall.cust);
    const ph = from.phones[0];
    if (!target.phones.includes(ph)) target.phones.push(ph);
    E.phones[target.id] = target.phones;
    const moved = calls.filter(c => c.cust === from.id);
    moved.forEach(c => saveCall(c, { cust: target.id }));
    C.saveEdits(); audit('إضافة الرقم ' + local(ph) + ' إلى ملف ' + target.name + ' ونقل ' + moved.length + ' مكالمة');
    closeModal(); toast('أُضيف الرقم إلى ملف ' + esc(target.name) + '، ونُقلت ' + moved.length + ' مكالمة.'); renderDrawer(); render();
  };

  /* -- calling */
  ACT.call = (el) => startCall(el.dataset.num, el.dataset.cust, el.dataset.camp);
  ACT['dial-tag'] = (el) => { DP.tag = el.dataset.v; dialList(); };
  /* ---- a new campaign: who is called, by whom, and when */
  let NC = null;
  const ncNum = (v) => { const d = v.replace(/[٠-٩]/g, x => x.charCodeAt(0) - 1632).replace(/\D/g, ''); const m = /^(?:00966|966|0)?(5\d{8})$/.exec(d); return m ? '966' + m[1] : ''; };
  const ncDay = (n) => new Date(now() + n * DAY - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  /** Who ends up on the list, and who was left out and why. */
  function ncList() {
    const out = { ok: [], dup: 0, bad: 0, off: 0 };
    let src = [];
    if (NC.src === 'tags') src = customers.filter(c => c.phones[0] && (c.tags || []).some(t => NC.tags.includes(t))).map(c => c.phones[0]);
    else if (NC.src === 'missed') { const l = calls.filter(c => c.status === 'missed' && now() - c.at < NC.days * DAY && cust(c.cust)); src = l.map(c => cust(c.cust).phones[0]); }
    else src = NC.paste.split(/[\n,،;]+/).map(x => x.trim()).filter(Boolean);
    const seen = new Set();
    src.forEach(x => {
      const n = NC.src === 'paste' ? ncNum(x) : x;
      if (!n) { out.bad++; return; }
      if (seen.has(n)) { out.dup++; return; }
      seen.add(n);
      if (NC.skip && CAMPAIGNS.some(k => k.ends > now() && campQueue(k).some(id => cust(id).phones.includes(n)))) { out.off++; return; }
      out.ok.push(n);
    });
    return out;
  }
  function ncCount() {
    const l = ncList(); const left = [l.dup ? 'مكرر: ' + l.dup : '', l.bad ? 'رقم غير صحيح: ' + l.bad : '', l.off ? 'في حملة جارية: ' + l.off : ''].filter(Boolean);
    return '<b>' + l.ok.length + '</b><span>' + (l.ok.length ? 'في القائمة' + (NC.agents.length ? '، نحو ' + Math.ceil(l.ok.length / NC.agents.length) + ' لكل موظف' : '') : 'لا يوجد عملاء في القائمة بعد') + (left.length ? '<small>استُبعد: ' + left.join(' · ') + '</small>' : '') + '</span>';
  }
  function ncBody() {
    const on = (x) => (x ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"');
    const tags = Object.keys(TAGS).filter(k => customers.some(c => (c.tags || []).includes(k)));
    const who = NC.src === 'tags' ? '<div class="ccc-nc-pick">' + tags.map(k => '<button type="button" data-act="nc-tag" data-v="' + k + '"' + on(NC.tags.includes(k)) + '>' + esc(TAGS[k].name) + '<em>' + customers.filter(c => (c.tags || []).includes(k)).length + '</em></button>').join('') + '</div>'
      : NC.src === 'missed' ? '<div class="ccc-nc-pick">' + [[1, 'آخر 24 ساعة'], [3, 'آخر 3 أيام'], [7, 'آخر 7 أيام'], [14, 'آخر 14 يوماً']].map(d => '<button type="button" data-act="nc-days" data-v="' + d[0] + '"' + on(NC.days === d[0]) + '>' + d[1] + '</button>').join('') + '</div>'
        : '<textarea class="ccc-in" rows="4" dir="ltr" data-in="nc-paste" aria-label="أرقام الجوال" placeholder="0551234567&#10;0509876543">' + esc(NC.paste) + '</textarea><div class="ccc-row"><label class="ccc-btn sm">' + I('upload') + 'رفع ملف CSV<input type="file" accept=".csv,text/csv,text/plain" data-in="nc-file" hidden></label><span class="mut">رقم في كل سطر، ويُقرأ العمود الأول من الملف</span></div>';
    const staff = EMPLOYEES.filter(e => e.user);
    return '<label class="ccc-f">اسم الحملة<input class="ccc-in" data-in="nc-name" maxlength="80" value="' + esc(NC.name) + '" placeholder="مثال: تجديد عقود يناير"></label>'
      + '<label class="ccc-f">الهدف من المكالمة<input class="ccc-in" data-in="nc-goal" maxlength="120" value="' + esc(NC.goal) + '" placeholder="يظهر للموظف أثناء الاتصال"></label>'
      + '<div class="ccc-f">العملاء<div class="ccc-seg">' + [['tags', 'حسب الوسم'], ['missed', 'مكالمات فائتة'], ['paste', 'أرقام أو ملف']].map(t => '<button type="button" data-act="nc-src" data-v="' + t[0] + '"' + on(NC.src === t[0]) + '>' + t[1] + '</button>').join('') + '</div>' + who + '</div>'
      + '<label class="ccc-nc-ck"><input type="checkbox" data-in="nc-skip"' + (NC.skip ? ' checked' : '') + '>استبعاد من هم في حملة جارية</label>'
      + '<div class="ccc-nc-n" role="status" data-nc-n>' + ncCount() + '</div>'
      + '<div class="ccc-f">الموظفون<div class="ccc-nc-pick">' + staff.map(e => '<button type="button" data-act="nc-agent" data-v="' + e.ext + '"' + on(NC.agents.includes(e.ext)) + '>' + esc(e.name) + '<em>' + e.ext + '</em></button>').join('') + '</div><small>يأخذ كل موظف العميل التالي من القائمة، فلا يتصل اثنان بالعميل نفسه.</small></div>'
      + '<div class="ccc-grid2"><label class="ccc-f">تبدأ<input type="date" class="ccc-in" data-in="nc-from" value="' + NC.from + '"></label><label class="ccc-f">تنتهي<input type="date" class="ccc-in" data-in="nc-to" min="' + NC.from + '" value="' + NC.to + '"></label>'
      + '<label class="ccc-f">الاتصال من الساعة<input type="time" class="ccc-in" data-in="nc-h1" value="' + NC.h1 + '"></label><label class="ccc-f">حتى الساعة<input type="time" class="ccc-in" data-in="nc-h2" value="' + NC.h2 + '"></label></div>'
      + '<label class="ccc-f">إذا لم يرد العميل<select class="ccc-sel" data-in="nc-tries">' + [['1', 'لا يُعاد الاتصال'], ['2', 'محاولة ثانية بعد ساعتين'], ['3', 'حتى 3 محاولات، بينها ساعتان']].map(o => '<option value="' + o[0] + '"' + (NC.tries === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>'
      + '<p class="ccc-nc-err" role="alert" data-nc-err hidden></p>';
  }
  function ncPaint() { const b = slot('modal').querySelector('.ccc-modal-b'); const y = b.scrollTop; b.innerHTML = ncBody(); b.scrollTop = y; }
  ACT['camp-new'] = () => {
    NC = { name: '', goal: '', src: 'tags', tags: [], days: 7, paste: '', skip: true, agents: [meExt()], from: ncDay(0), to: ncDay(7), h1: '09:00', h2: '17:00', tries: '2' };
    modal('حملة اتصال جديدة', ncBody(), '<button type="button" class="ccc-btn" data-act="modal-close">إلغاء</button><button type="button" class="ccc-btn pri" data-act="nc-save">إنشاء الحملة</button>', { wide: true });
  };
  const ncFlip = (l, v) => (l.includes(v) ? l.filter(x => x !== v) : l.concat(v));
  const ncKeep = (act, v) => { ncPaint(); const b = slot('modal').querySelector('[data-act="' + act + '"][data-v="' + v + '"]'); if (b) b.focus(); };
  ACT['nc-src'] = (el) => { NC.src = el.dataset.v; ncKeep('nc-src', NC.src); };
  ACT['nc-tag'] = (el) => { NC.tags = ncFlip(NC.tags, el.dataset.v); ncKeep('nc-tag', el.dataset.v); };
  ACT['nc-days'] = (el) => { NC.days = Number(el.dataset.v); ncKeep('nc-days', el.dataset.v); };
  ACT['nc-agent'] = (el) => { NC.agents = ncFlip(NC.agents, el.dataset.v); ncKeep('nc-agent', el.dataset.v); };
  slot('modal').addEventListener('input', (ev) => {
    const k = (ev.target.dataset.in || '').replace(/^nc-/, ''); if (!NC || !ev.target.matches('[data-in^="nc-"]')) return;
    ev.stopPropagation();
    if (k === 'file') { const f = ev.target.files[0]; if (f) f.text().then(t => { NC.paste = t.split(/\r?\n/).map(l => l.split(/[,;\t]/)[0].replace(/"/g, '').trim()).filter((l, i) => l && (i || /\d{6}/.test(l))).join('\n'); ncPaint(); }); return; }
    NC[k] = k === 'skip' ? ev.target.checked : ev.target.value;
    slot('modal').querySelector('[data-nc-n]').innerHTML = ncCount();
  });
  ACT['nc-save'] = () => {
    const l = ncList(); const bad = !NC.name.trim() ? ['اكتب اسم الحملة.', 'nc-name'] : !l.ok.length ? ['أضف عميلاً واحداً على الأقل.'] : !NC.agents.length ? ['اختر موظفاً واحداً على الأقل.'] : NC.to < NC.from ? ['تاريخ الانتهاء قبل تاريخ البداية.', 'nc-to'] : NC.h2 <= NC.h1 ? ['وقت نهاية الاتصال قبل بدايته.', 'nc-h2'] : null;
    if (bad) { const e = slot('modal').querySelector('[data-nc-err]'); e.textContent = bad[0]; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); const f = bad[1] && slot('modal').querySelector('[data-in="' + bad[1] + '"]'); if (f) f.focus(); return; }
    const ids = l.ok.map((n, i) => { let c = customers.find(x => x.phones.includes(n)); if (!c) { c = { id: 'n' + Date.now() + '-' + i, name: '', kind: 'عميل', phones: [n], since: 0, tags: [], brief: '' }; customers.push(c); E.newCusts = (E.newCusts || []).concat([c]); } return c.id; });
    const k = { id: 'k' + Date.now(), name: NC.name.trim(), src: { tags: 'حسب الوسم', missed: 'مكالمات فائتة', paste: 'قائمة أرقام' }[NC.src], goal: NC.goal.trim() || 'التواصل مع العميل', ends: new Date(NC.to + 'T' + NC.h2).getTime(), members: ids, agents: NC.agents, res: {} };
    CAMPAIGNS.unshift(k); E.newCamps = [Object.assign({}, k, { res: undefined })].concat(E.newCamps || []); C.saveEdits();
    closeModal(); DP.camp = k.id; DP.tab = 'camp'; dialList(); toast('أُنشئت حملة «' + esc(k.name) + '»، وفيها ' + ids.length + ' من العملاء.');
  };
  ACT['camp-open'] = (el) => { DP.camp = el.dataset.v || null; dialList(); };
  ACT['camp-run'] = (el) => {
    const k = CAMPAIGNS.find(x => x.id === el.dataset.v); const q = campQueue(k);
    if (!q.length) return;
    const cu = cust(q[0]); startCall(cu.phones[0], cu.id, k.id);
  };
  ACT['camp-later'] = (el) => {
    const k = CAMPAIGNS.find(x => x.id === el.dataset.v);
    const r = { r: 'later', at: now(), by: meExt() };
    k.res[el.dataset.cust] = r; E.camp[k.id] = Object.assign(E.camp[k.id] || {}, { [el.dataset.cust]: r }); C.saveEdits();
    campNext(k.id);
  };
  ACT['camp-stop'] = () => { slot('next').innerHTML = ''; toast('أُوقفت الحملة. تكملها من «اتصال» ← «الحملات».'); };
  ACT['bar-mute'] = () => { active.mute = !active.mute; renderBar(); };
  ACT['bar-hold'] = () => { active.hold = !active.hold; renderBar(); toast(active.hold ? 'المكالمة في الانتظار، ويسمع العميل موسيقى الانتظار.' : 'عادت المكالمة.'); };
  ACT['bar-file'] = () => { const last = customerCalls(active.cust)[0]; if (last) openCall(last.id); };
  ACT['bar-transfer'] = () => {
    modal('تحويل المكالمة', '<p class="ccc-p">اختر الزميل أو الطابور. يرن هاتفه، وتنتقل المكالمة إليه عندما يرد.</p><div class="ccc-pick">'
      + EMPLOYEES.filter(e => e.ext !== meExt()).map(e => '<button type="button" data-act="transfer-to" data-v="' + e.ext + '">' + I('user') + '<span><b>' + esc(e.name) + '</b><small>' + e.ext + '</small></span></button>').join('')
      + QUEUES.map(q => '<button type="button" data-act="transfer-to" data-v="' + q.num + '">' + I('route') + '<span><b>' + esc(q.name) + '</b><small>' + q.num + '</small></span></button>').join('') + '</div>');
  };
  ACT['transfer-to'] = (el) => {
    const v = el.dataset.v; const who = emp(v) ? emp(v).name : queue(v).name;
    closeModal(); if (!active) return;
    active.note = (active.note ? active.note + ' · ' : '') + 'حُوّلت إلى ' + who;
    toast('حُوّلت المكالمة إلى ' + esc(who) + '.'); hangup();
  };
  ACT['dial-open'] = () => dialPad();
  ACT['dial-close'] = () => { slot('dial').innerHTML = ''; };
  ACT['dial-tab'] = (el) => { DP.tab = el.dataset.v; dialList(); };
  ACT['dial-filter'] = (el) => { DP.filter = el.dataset.v; dialList(); };
  IN['dial-line'] = (el) => { DP.from = el.value; const f = slot('dial').querySelector('.ccc-dx-fine'); if (f) f.textContent = 'تحويلتك ترن أولاً، وعندما ترفع السماعة يُطلب الرقم ويظهر للعميل رقم ' + line().name + '.'; toast('يظهر للعميل رقم ' + line().name + ' (' + line().num + ').'); };
  const dialInput = () => slot('dial').querySelector('[data-in="dial"]');
  function dialList() { const l = slot('dial').querySelector('[data-dx-list]'); if (l) l.innerHTML = listPart(); }
  function dialWho() {
    const p = slot('dial');
    const who = p.querySelector('[data-dial-who]');
    if (who) who.innerHTML = dialMatch();
    const go = p.querySelector('[data-dial-label]');
    if (go) go.innerHTML = goLabel();
    const del = p.querySelector('.ccc-dx-disp [data-act="key-del"]');
    if (del) del.hidden = !DP.value;
    dialList();
  }
  const setDial = (v, typed) => { DP.value = v; DP.typed = typed; if (typed) DP.sel = null; const i = dialInput(); if (i) { i.value = v; i.focus(); } dialWho(); };
  ACT.key = (el) => setDial(DP.value + el.dataset.v, true);
  ACT['key-del'] = () => setDial(DP.value.slice(0, -1), true);
  ACT['dial-clear'] = () => { DP.sel = null; setDial('', false); };
  ACT['dial-pick'] = (el) => { DP.sel = el.dataset.cust || null; setDial(local(el.dataset.v), false); };
  IN.dial = (el) => { DP.value = el.value; DP.typed = true; DP.sel = null; dialWho(); };
  ACT['dial-go'] = () => {
    const inp = dialInput(); if (inp) DP.value = inp.value;
    const f = dialFind();
    const reset = () => { DP.value = ''; DP.typed = false; DP.sel = null; };
    if (f.kind === 'one') { reset(); startCall(f.cu.phones[0], f.cu.id); return; }
    if (f.kind === 'none' && f.valid) { const v = DP.value; reset(); startCall(v); return; }
    if (inp) inp.focus();
    toast(f.kind === 'many' ? 'اختر العميل من القائمة.' : f.kind === 'empty' ? 'اكتب الرقم أو اختر عميلاً من القائمة.' : 'اكتب رقماً صحيحاً.', 'warn');
  };
  ACT['dial-wa'] = () => {
    const inp = dialInput(); if (inp) DP.value = inp.value;
    const f = dialFind();
    if (f.kind === 'one') { ACT.wa({ dataset: { cust: f.cu.id } }); return; }
    if (f.kind === 'none' && f.valid) { toast('تُفتح محادثة واتساب جديدة مع الرقم ' + local(f.nd) + ' في صندوق الوارد.'); return; }
    toast('اكتب الرقم أو اختر العميل أولاً.', 'warn');
  };
  ACT['bar-out'] = (el) => { active.outcome = active.outcome === el.dataset.v ? null : el.dataset.v; renderBar(); };
  IN['bar-note'] = (el) => { active.note = el.value; };
  ACT.hangup = hangup;

  /* -- live, queues, team */
  ACT.range = (el) => { range = el.dataset.v; render(); };

  /* -- tickets */
  ACT['tk-tab'] = (el) => { TF.tab = el.dataset.v; render(); };
  IN['tk-q'] = (el) => { TF.q = el.value; clearTimeout(qTimer); qTimer = setTimeout(() => { render(); const i = root.querySelector('[data-in="tk-q"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 220); };
  IN['tk-who'] = (el, ev) => { if (ev.type === 'change') { TF.who = el.value; render(); } };
  ACT['open-ticket'] = (el, ev) => { if (ev && ev.target.closest('.ccc-acts')) return; drawerCall = null; drawerTicket = tickets.find(x => x.id === el.dataset.id); renderTicketDrawer(); };
  IN['tk-assignee'] = (el, ev) => { if (ev.type !== 'change') return; const x = drawerTicket; x.history.push({ at: now(), t: 'أُسندت إلى ' + emp(el.value).name, by: emp(meExt()).name }); saveTicket(x, { assignee: el.value }); renderTicketDrawer(); render(); };
  IN['tk-prio'] = (el, ev) => { if (ev.type !== 'change') return; saveTicket(drawerTicket, { priority: el.value }); render(); };
  IN['tk-due'] = (el, ev) => { if (ev.type !== 'change' || !el.value) return; saveTicket(drawerTicket, { due: new Date(el.value).getTime() }); renderTicketDrawer(); render(); };
  ACT['tk-add-note'] = () => {
    const ta = slot('drawer').querySelector('[data-in="tk-note"]'); if (!ta.value.trim()) { ta.focus(); return; }
    drawerTicket.history.push({ at: now(), t: ta.value.trim(), by: emp(meExt()).name }); saveTicket(drawerTicket, {}); renderTicketDrawer();
  };
  ACT['tk-close'] = () => {
    const x = drawerTicket; x.history.push({ at: now(), t: 'أغلقها الموظف يدوياً', by: emp(meExt()).name });
    saveTicket(x, { status: 'closed', closedAt: now(), closedBy: meExt() }); toast('أُغلقت التذكرة #' + x.id + '.', '', () => { ACT['tk-reopen'](); });
    renderTicketDrawer(); render();
  };
  ACT['tk-reopen'] = () => {
    const x = drawerTicket; x.history.push({ at: now(), t: 'أُعيد فتح التذكرة', by: emp(meExt()).name });
    saveTicket(x, { status: 'open', due: Math.max(x.due, now() + HOUR) }); renderTicketDrawer(); render();
  };
  ACT['tk-create'] = (el) => {
    const m = slot('modal'); const c = calls.find(x => x.id === el.dataset.call);
    const subject = m.querySelector('[data-f="subject"]').value.trim();
    if (!subject) { m.querySelector('[data-f="subject"]').focus(); return; }
    const id = String(Math.max(...tickets.map(t => Number(t.id))) + 1);
    const note = m.querySelector('[data-f="note"]').value.trim();
    const t = { id, cust: c.cust, calls: [c.id], status: 'open', assignee: m.querySelector('[data-f="assignee"]').value, priority: m.querySelector('[data-f="priority"]').value,
      due: now() + Number(m.querySelector('[data-f="within"]').value) * HOUR, at: now(), subject, source: 'من مكالمة',
      history: [{ at: now(), t: 'فُتحت من المكالمة #' + c.id, by: emp(meExt()).name }].concat(note ? [{ at: now(), t: note, by: emp(meExt()).name }] : []) };
    tickets.unshift(t); E.newTickets.push(t); saveCall(c, { ticket: id }); C.saveEdits();
    closeModal(); toast('فُتحت التذكرة #' + id + '.'); renderDrawer(); render();
  };

  /* ------------------------------------------------------------------ start */

  (E.extraCalls || []).forEach(c => { if (!calls.some(x => x.id === c.id)) calls.unshift(c); });
  calls.sort((a, b) => b.at - a.at);

  document.addEventListener('DOMContentLoaded', () => {
    render();
    LIVE.timer = setInterval(liveTick, 1000);
    const m = /call=(\w+)/.exec(location.hash);
    if (m && calls.some(c => c.id === m[1])) openCall(m[1]);
    // Screen pop once per session on the calls page: what the agent sees when the phone rings.
    if (VIEW === 'calls' && S.connected) {
      try {
        if (!sessionStorage.getItem('cccPop')) {
          sessionStorage.setItem('cccPop', '1');
          setTimeout(() => ACT['demo-pop'](), 9000);
        }
      } catch (e) { /* ignore */ }
    }
  });
})();
