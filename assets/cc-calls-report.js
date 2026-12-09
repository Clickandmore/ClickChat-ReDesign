/* Contact center: the calls report (reports__calls.html). One definition per number, written on the
   page; every number opens the calls behind it; comparison with the previous period.
   Chart colours: answered #2F6DB5 (blue), missed #D9822B (orange); checked with the dataviz validator
   (CVD ΔE 24.9). Orange is under 3:1 on white, so every chart has a legend, a tooltip and a table. */
(function () {
  'use strict';
  const C = window.CCC;
  if (!C || !C.ui) return;
  const { calls, customers, EMPLOYEES, MIN, HOUR, DAY } = C;
  const u = C.ui;
  const { I, esc, dur, durWords, pct, num } = u;

  let period = 'week';
  let table = { day: false, hour: false };
  const PERIODS = [['today', 'اليوم'], ['yesterday', 'أمس'], ['week', 'آخر 7 أيام'], ['twoweeks', 'آخر 14 يوماً']];

  function bounds(p) {
    const sod = u.startOfDay(Date.now());
    if (p === 'today') return { a: sod, b: Date.now() + 1, pa: sod - DAY, pb: sod, days: 1 };
    if (p === 'yesterday') return { a: sod - DAY, b: sod, pa: sod - 2 * DAY, pb: sod - DAY, days: 1 };
    if (p === 'week') return { a: sod - 6 * DAY, b: Date.now() + 1, pa: sod - 13 * DAY, pb: sod - 6 * DAY, days: 7 };
    return { a: sod - 13 * DAY, b: Date.now() + 1, pa: null, pb: null, days: 14 };
  }

  function median(a) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  /* The definitions shown on the page (from the calls development plan). */
  function measure(a, b) {
    const list = calls.filter(c => c.at >= a && c.at < b && c.dir !== 'internal');
    const inc = list.filter(c => c.dir === 'in');
    const missed = inc.filter(c => c.status === 'missed');
    const reached = missed.filter(u.handled);
    const times = reached.map(c => {
      const next = calls.filter(x => x.cust === c.cust && x.at > c.at && x.status === 'answered' && x.dir !== 'internal').sort((x, y) => x.at - y.at)[0];
      return next ? (next.at - c.at) / MIN : 14;
    });
    const ans = list.filter(c => c.status === 'answered');
    const newCust = customers.filter(cu => cu.fromCall && list.some(c => c.cust === cu.id) && Date.now() - cu.since * DAY >= a - DAY).length;
    return {
      list, calls: list.length, inc: inc.length, out: list.length - inc.length, missed: missed.length, reached: reached.length,
      rate: pct(inc.length - missed.length, inc.length), reachRate: pct(reached.length, missed.length), reachMin: Math.round(median(times)),
      talk: ans.reduce((s, c) => s + c.talk, 0), avg: ans.length ? Math.round(ans.reduce((s, c) => s + c.talk, 0) / ans.length) : 0, newCust
    };
  }

  function delta(cur, prev, goodUp, unit) {
    if (prev == null) return '';
    const d = cur - prev;
    if (!d) return '<em class="ccc-dl same">كما كان</em>';
    const good = goodUp ? d > 0 : d < 0;
    return '<em class="ccc-dl ' + (good ? 'good' : 'bad') + '">' + I(d > 0 ? 'arrow-up' : 'arrow-down') + Math.abs(d) + (unit || '') + '</em>';
  }

  function tile(label, value, sub, d, href) {
    return '<a class="ccc-kpi" href="' + href + '"><span>' + label + '</span><b>' + value + '</b><small>' + sub + '</small>' + d + '</a>';
  }

  /* Stacked bars, answered under missed, with a 2px gap and rounded tops; tooltip on hover. */
  function stacked(rows, opts) {
    const W = 720, H = 210, padB = 26, padT = 10;
    const max = Math.max(4, ...rows.map(r => r.ans + r.miss));
    const step = Math.ceil(max / 4);
    const top = step * 4;
    const bw = Math.min(34, (W - 40) / rows.length * 0.62);
    const x = (i) => 36 + (i + 0.5) * (W - 40) / rows.length;
    const y = (v) => padT + (H - padT - padB) * (1 - v / top);
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = step * k; g += '<line x1="36" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gl"/><text x="28" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + v + '</text>'; }
    rows.forEach((r, i) => {
      const cx = x(i);
      const hA = y(0) - y(r.ans), hM = y(0) - y(r.miss);
      const tip = esc(r.label) + ': ' + (r.ans + r.miss) + ' مكالمة · ' + r.ans + ' تم الرد · ' + r.miss + ' فائتة';
      g += '<g class="bar" data-tip="' + tip + '"><rect class="hit" x="' + (cx - (W - 40) / rows.length / 2) + '" y="' + padT + '" width="' + ((W - 40) / rows.length) + '" height="' + (H - padT - padB) + '"/>';
      if (r.ans) g += '<path class="a" d="' + roundTop(cx - bw / 2, y(r.ans), bw, hA, r.miss ? 0 : 4) + '"/>';
      if (r.miss) g += '<path class="m" d="' + roundTop(cx - bw / 2, y(r.ans + r.miss), bw, Math.max(0, hM - 2), 4) + '"/>';
      g += '</g>';
      if (opts.every === 1 || i % opts.every === 0) g += '<text x="' + cx + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + esc(r.short) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ccc-chart" role="img" aria-label="' + esc(opts.label) + '" preserveAspectRatio="none" style="direction:ltr">' + g + '</svg>';
  }
  function roundTop(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, h, w / 2);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  const legend = '<div class="ccc-legend"><span><i class="a"></i>تم الرد</span><span><i class="m"></i>فائتة</span></div>';
  function dataTable(rows, first) {
    return '<table class="ccc-dt"><thead><tr><th>' + first + '</th><th>تم الرد</th><th>فائتة</th><th>المجموع</th></tr></thead><tbody>'
      + rows.map(r => '<tr><td>' + esc(r.label) + '</td><td>' + r.ans + '</td><td>' + r.miss + '</td><td>' + (r.ans + r.miss) + '</td></tr>').join('') + '</tbody></table>';
  }

  function viewReport() {
    const B = bounds(period);
    const m = measure(B.a, B.b);
    const p = B.pa != null ? measure(B.pa, B.pb) : null;
    const q = '#period=' + (period === 'twoweeks' ? 'month' : period);
    let h = '<div class="ccc-toolbar"><div class="ccc-seg">' + PERIODS.map(([k, l]) => '<button type="button" data-act="rp-period" data-v="' + k + '"' + (period === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>'
      + '<small class="ccc-muted">' + (p ? 'مقارنة بـ' + (B.days === 1 ? 'اليوم السابق' : 'الأيام السبعة السابقة') : 'لا تتوفر فترة سابقة للمقارنة') + '</small>'
      + '<span class="ccc-sp"></span><button type="button" class="ccc-btn" data-act="rp-excel">' + I('download') + 'تصدير (Excel)</button><button type="button" class="ccc-btn" data-act="rp-print">' + I('printer') + 'طباعة / PDF</button></div>';

    h += '<div class="ccc-kpis rp">'
      + tile('المكالمات', m.calls, m.inc + ' واردة · ' + m.out + ' صادرة', p ? delta(m.calls, p.calls, true) : '', 'telephony.html' + q + '&chip=all')
      + tile('نسبة الرد (الواردة)', m.rate + '%', (m.inc - m.missed) + ' من ' + m.inc, p ? delta(m.rate, p.rate, true, '%') : '', 'telephony.html' + q + '&chip=in')
      + tile('فائتة', m.missed, 'مرة واحدة لكل مكالمة', p ? delta(m.missed, p.missed, false) : '', 'telephony.html' + q + '&chip=missed')
      + tile('فائتة تم التواصل معها', m.reachRate + '%', m.reached + ' من ' + m.missed + ' · الوسيط ' + (m.reachMin ? durWords(m.reachMin * 60) : '—'), p ? delta(m.reachRate, p.reachRate, true, '%') : '', 'telephony.html' + q + '&chip=missed')
      + tile('مدة الكلام', durWords(m.talk), 'متوسط المكالمة ' + (dur(m.avg) || '0:00'), p ? delta(Math.round(m.avg), Math.round(p.avg), true, ' ث') : '', 'telephony.html' + q + '&chip=all')
      + tile('عملاء جدد من المكالمات', m.newCust, 'جهات بمصدر «مكالمة»', '', 'telephony.html' + q + '&chip=new')
      + '</div>';

    // Calls per day (or per hour for one day).
    const days = [];
    if (B.days > 1) {
      for (let i = B.days - 1; i >= 0; i--) {
        const a = u.startOfDay(Date.now()) - i * DAY;
        const l = m.list.filter(c => c.at >= a && c.at < a + DAY && c.dir === 'in');
        const d = new Date(a);
        days.push({ label: u.dFmt.format(a), short: d.getDate() + '/' + (d.getMonth() + 1), ans: l.filter(c => c.status === 'answered').length, miss: l.filter(c => c.status === 'missed').length });
      }
    }
    const hours = [];
    for (let hr = 7; hr <= 22; hr++) {
      const l = m.list.filter(c => new Date(c.at).getHours() === hr && c.dir === 'in');
      hours.push({ label: 'الساعة ' + hr + ':00', short: String(hr), ans: l.filter(c => c.status === 'answered').length, miss: l.filter(c => c.status === 'missed').length });
    }
    const peak = hours.slice().sort((a, b) => b.miss - a.miss)[0];
    h += '<div class="ccc-rp-grid">';
    if (days.length) {
      h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('chart-column') + 'المكالمات الواردة يومياً</h3>' + legend + '<button type="button" class="ccc-lnk" data-act="rp-table" data-v="day">' + (table.day ? 'عرض الرسم' : 'عرض كجدول') + '</button></div>'
        + (table.day ? dataTable(days, 'اليوم') : stacked(days, { every: B.days > 7 ? 2 : 1, label: 'المكالمات الواردة يومياً' })) + '</section>';
    }
    h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('clock') + 'الواردة حسب الساعة</h3>' + legend + '<button type="button" class="ccc-lnk" data-act="rp-table" data-v="hour">' + (table.hour ? 'عرض الرسم' : 'عرض كجدول') + '</button></div>'
      + (table.hour ? dataTable(hours, 'الساعة') : stacked(hours, { every: 1, label: 'المكالمات الواردة حسب الساعة' }))
      + (peak && peak.miss ? '<p class="ccc-fine">' + I('info') + 'أكثر الفائتة عند ' + esc(peak.label) + ' (' + peak.miss + '). الساعات التي تكثر فيها الفائتة تحتاج موظفين أكثر على الهاتف.</p>' : '') + '</section>';

    // Outcomes.
    const ans = m.list.filter(c => c.status === 'answered');
    const outs = C.S.outcomes.map(o => ({ o, n: ans.filter(c => c.outcome === o).length })).sort((a, b) => b.n - a.n);
    const none = ans.filter(c => !c.outcome).length;
    const omax = Math.max(1, ...outs.map(x => x.n), none);
    h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('flag') + 'نتائج المكالمات</h3><small>كما اختارها الموظفون</small></div><div class="ccc-hbars">'
      + outs.map(x => '<a href="telephony.html' + q + '&chip=all&outcome=' + encodeURIComponent(x.o) + '" title="' + esc(x.o) + ': ' + x.n + ' مكالمة (' + pct(x.n, ans.length) + '%)"><span>' + esc(x.o) + '</span><i><b style="width:' + (x.n / omax * 100) + '%"></b></i><em>' + x.n + '<small>' + pct(x.n, ans.length) + '%</small></em></a>').join('')
      + '<a class="none" href="telephony.html' + q + '&chip=all&outcome=_none"><span>بدون نتيجة</span><i><b style="width:' + (none / omax * 100) + '%"></b></i><em>' + none + '<small>' + pct(none, ans.length) + '%</small></em></a></div></section>';

    // Customers.
    const byCust = {};
    m.list.forEach(c => { if (c.cust) (byCust[c.cust] = byCust[c.cust] || []).push(c); });
    const top = Object.keys(byCust).map(id => ({ cu: u.cust(id), n: byCust[id].length })).sort((a, b) => b.n - a.n).slice(0, 5);
    const multi = Object.keys(byCust).map(id => {
      const l = byCust[id].filter(c => c.dir === 'in'); const per = {};
      l.forEach(c => { const d = u.startOfDay(c.at); per[d] = (per[d] || 0) + 1; });
      const mx = Math.max(0, ...Object.values(per)); return { cu: u.cust(id), n: mx };
    }).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5);
    const quiet = customers.filter(cu => cu.name && !calls.some(c => c.cust === cu.id && c.at > Date.now() - 10 * DAY)).slice(0, 5);
    const li = (x, right) => '<li><span class="ccc-av sm">' + esc(x.cu.name ? x.cu.name.split(' ').map(w => w[0]).slice(0, 2).join('') : '؟') + '</span><span><b>' + esc(x.cu.name || 'بدون اسم') + '</b>' + num(x.cu.phones[0]) + '</span><em>' + right + '</em></li>';
    h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('users') + 'العملاء</h3></div><div class="ccc-cust3">'
      + '<div><h5>الأكثر اتصالاً</h5><ul>' + top.map(x => li(x, x.n + ' مكالمة')).join('') + '</ul></div>'
      + '<div><h5>اتصلوا أكثر من مرة في يوم</h5><small>غالباً علامة على مشكلة.</small><ul>' + (multi.length ? multi.map(x => li(x, x.n + ' مرات')).join('') : '<li class="ccc-muted">لا أحد.</li>') + '</ul></div>'
      + '<div><h5>لم نتواصل معهم منذ 10 أيام</h5><ul>' + quiet.map(cu => li({ cu }, '<button type="button" class="ccc-ib sm" data-act="call" data-num="' + cu.phones[0] + '" data-cust="' + cu.id + '" title="اتصال">' + I('phone') + '</button>')).join('') + '</ul></div></div></section>';
    h += '</div>';

    // Employees.
    h += '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I('headset') + 'الموظفون</h3><a class="ccc-lnk" href="telephony__team.html">التفاصيل ' + I('chevron-left') + '</a></div><div class="ccc-table team rp" role="table"><div class="ccc-tr ccc-th" role="row"><span>الموظف</span><span>المكالمات</span><span>نسبة الرد</span><span>متوسط المكالمة</span><span>فائتة عالجها</span><span>تذاكر أغلقها</span><span>بنتيجة</span></div>';
    EMPLOYEES.forEach(e => {
      const l = m.list.filter(c => c.ext === e.ext);
      const st = u.stats(l);
      const fixed = m.list.filter(c => c.dir === 'out' && c.ext === e.ext && c.status === 'answered' && calls.some(x => x.cust === c.cust && x.status === 'missed' && x.at < c.at && c.at - x.at < DAY)).length;
      const closed = C.tickets.filter(t => t.closedBy === e.ext && t.closedAt >= B.a).length;
      h += '<div class="ccc-tr" role="row"><span class="ccc-emp-c"><span class="ccc-av">' + (e.user ? esc(e.name.split(' ').map(w => w[0]).slice(0, 2).join('')) : e.ext.slice(-2)) + '</span><span><b>' + esc(e.user ? e.name : 'التحويلة ' + e.ext) + '</b><small>' + (e.user ? '<span dir="ltr">' + e.ext + '</span>' : '<a class="ccc-unl" href="telephony__extensions.html">' + I('link') + 'بريد التحويلة لا يطابق موظفاً</a>') + '</small></span></span>'
        + '<span class="n">' + st.calls + '</span><span class="n">' + (st.inc ? st.rate + '%' : '—') + '</span><span class="n">' + (dur(st.avg) || '—') + '</span><span class="n">' + fixed + '</span><span class="n">' + closed + '</span><span class="n">' + (st.allAns ? pct(st.outcome, st.allAns) + '%' : '—') + '</span></div>';
    });
    h += '</div></section>';

    h += '<details class="ccc-card ccc-defs"><summary>' + I('info') + 'كيف تُحسب هذه الأرقام</summary><dl>'
      + [['نسبة الرد', 'الواردة التي رُدّ عليها ÷ كل الواردة، دون المكالمات الداخلية بين التحويلات.'],
        ['فائتة', 'واردة لم يرد عليها أحد، تُحسب مرة واحدة لكل مكالمة مهما رنّت على عدد من التحويلات.'],
        ['فائتة تم التواصل معها', 'بعدها مكالمة صادرة رُدّ عليها، أو اتصل العميل مرة أخرى ورُدّ عليه، أو ردّ على واتساب.'],
        ['وقت التواصل مع الفائتة', 'من نهاية الفائتة إلى أول تواصل ناجح، ونعرض الوسيط لا المتوسط.'],
        ['مدة الكلام', 'من الرد حتى الإنهاء، بالثواني، للمكالمات التي رُدّ عليها فقط.'],
        ['عملاء جدد من المكالمات', 'جهات اتصال أُنشئت بمصدر «مكالمة» خلال الفترة.']].map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('')
      + '</dl><p class="ccc-fine">' + I('clock') + 'غير متاح على قالب الإصدار 37: وقت الانتظار ومدة الرنين، إلا عند تفعيل مزامنة سجل المكالمات بالـ API.</p></details>'
      + '<div class="ccc-weekly">' + I('mail') + '<span><b>التقرير الأسبوعي</b>' + (C.S.alerts.weekly ? 'يصل كل أحد 8 صباحاً إلى ' + esc(C.S.alerts.to || 'كل مديري مساحة العمل') : 'متوقف') + '</span><a class="ccc-btn sm" href="telephony__center.html#alerts">تغيير</a></div>';
    return h;
  }

  C.views.report = viewReport;
  C.ACT['rp-period'] = (el) => { period = el.dataset.v; C.render(); };
  C.ACT['rp-table'] = (el) => { table[el.dataset.v] = !table[el.dataset.v]; C.render(); };
  C.ACT['rp-excel'] = () => u.toast('جارٍ تجهيز ملف Excel بمكالمات الفترة.');
  C.ACT['rp-print'] = () => window.print();

  /* Chart tooltip, shared by all bars. */
  const tip = document.createElement('div');
  tip.className = 'ccc-tip'; tip.hidden = true;
  document.body.appendChild(tip);
  document.addEventListener('mousemove', (ev) => {
    const g = ev.target.closest && ev.target.closest('.ccc-chart .bar');
    if (!g) { tip.hidden = true; return; }
    tip.textContent = g.getAttribute('data-tip');
    tip.hidden = false;
    tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 8, ev.clientX + 12) + 'px';
    tip.style.top = (ev.clientY - 40) + 'px';
  });
})();
