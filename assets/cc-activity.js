/* Activity log (audit-log.html): what each employee did, from sign-in to replies, transfers, permission changes and exports.
   Design only: sample entries, plus the permission changes made on the team page in this browser (ccActs).
   In the app this is the audit_logs table, which today holds sign-ins, team chat, PBX and monitor actions only.
   The log never shows message text, and an entry on a number the reader may not see is left out by the server. */
(function () {
  'use strict';
  var root = document.querySelector('[data-ctm="acts"]'); if (!root) return;
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    chat: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), call: svg('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>'),
    crm: svg('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'), perm: svg('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'), data: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'),
    login: svg('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>'), down: svg('<path d="m6 9 6 6 6-6"/>'), search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>')
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  var KINDS = [['', 'الكل'], ['chat', 'المحادثات'], ['call', 'المكالمات'], ['crm', 'العملاء'], ['perm', 'الصلاحيات'], ['data', 'التصدير والحذف'], ['login', 'الدخول']];
  var NUM = { sales: ['المبيعات', '#3E6FC4'], support: ['الدعم الفني', '#2A93A8'], follow: ['المتابعة', '#7568C4'], billing: ['الحسابات', '#9A6FB5'], web: ['دردشة الموقع', '#64748B'] };
  var TEAM = load('ccTeam2', null) || [{ id: 1, n: 'عبدالمنعم امين' }, { id: 5, n: 'ريم العتيبي' }, { id: 2, n: 'سارة القحطاني' }, { id: 3, n: 'فهد العتيبي' }, { id: 4, n: 'نورة الشهري' }, { id: 6, n: 'خالد الدوسري' }];
  var PC = 'Chrome على Windows', MAC = 'Chrome على Mac', APP = 'تطبيق الجوال على iPhone';
  /* [minutes ago, or [days ago, "HH:MM"], employee, kind, action, detail, number, { n: how many, k: counted as, hot: sensitive, dev, ip, was, now, link }] */
  var RAW = [
    [4, 2, 'chat', 'رد على عميل', 'نورة القحطاني', 'sales', { n: 3, k: 'reply', dev: PC, ip: '192.0.2.14', link: 1 }], [9, 4, 'chat', 'إغلاق محادثة', 'لطيفة السبيعي', 'support', { n: 1, k: 'close', dev: MAC, ip: '192.0.2.22', link: 1 }],
    [16, 3, 'call', 'مكالمة صادرة', 'فهد العنزي · 3:56', '', { n: 1, k: 'call', dev: PC, ip: '192.0.2.31' }], [22, 3, 'chat', 'تحويل محادثة إلى نورة الشهري', 'شركة إتقان للمقاولات', 'sales', { dev: PC, ip: '192.0.2.31', was: 'فهد العتيبي', now: 'نورة الشهري', link: 1 }],
    [31, 6, 'chat', 'ملاحظة داخلية', 'Omar Khalid', 'follow', { dev: MAC, ip: '192.0.2.40', link: 1 }], [38, 2, 'chat', 'رد على عملاء', '12 رداً في 4 محادثات', 'sales', { n: 12, k: 'reply', dev: PC, ip: '192.0.2.14' }],
    [47, 5, 'data', 'تصدير محادثات', '120 محادثة، ملف Excel', 'support', { n: 1, hot: 1, dev: MAC, ip: '192.0.2.9' }], [55, 4, 'crm', 'تعديل بيانات عميل', 'سلطان المطيري', '', { dev: MAC, ip: '192.0.2.22', was: 'عميل جديد', now: 'عقد جارٍ' }],
    [63, 4, 'login', 'تسجيل الدخول', '', '', { dev: MAC, ip: '192.0.2.22' }], [70, 2, 'login', 'تسجيل الدخول', '', '', { dev: PC, ip: '192.0.2.14' }], [74, 3, 'login', 'تسجيل الدخول من جهاز جديد', '', '', { hot: 1, dev: PC, ip: '192.0.2.31' }],
    [[1, '17:02'], 2, 'login', 'تسجيل الخروج', '', '', { dev: PC, ip: '192.0.2.14' }], [[1, '16:48'], 2, 'chat', 'رد على عملاء', '21 رداً في 9 محادثات', 'sales', { n: 21, k: 'reply', dev: PC, ip: '192.0.2.14' }], [[1, '16:20'], 1, 'perm', 'جعل الرقم خاصاً', 'الحسابات', 'billing', { dev: MAC, ip: '192.0.2.5', was: 'عادي', now: 'خاص' }],
    [[1, '15:36'], 4, 'chat', 'إغلاق محادثات', '6 محادثات', 'support', { n: 6, k: 'close', dev: MAC, ip: '192.0.2.22' }], [[1, '14:10'], 5, 'chat', 'إسناد محادثات إلى سارة القحطاني', '5 محادثات', 'sales', { dev: MAC, ip: '192.0.2.9', was: 'غير معيّنة', now: 'سارة القحطاني' }],
    [[1, '13:25'], 3, 'data', 'حذف محادثة', 'زائر · الرياض', 'web', { n: 1, hot: 1, dev: PC, ip: '192.0.2.31' }], [[1, '11:40'], 3, 'call', 'مكالمات صادرة', '7 مكالمات من حملة «تجديد عقود يناير»', '', { n: 7, k: 'call', dev: PC, ip: '192.0.2.31' }], [[1, '10:05'], 6, 'chat', 'متابعة محادثات', 'قراءة 14 محادثة', 'sales', { dev: MAC, ip: '192.0.2.40' }],
    [[2, '18:30'], 4, 'login', 'محاولة دخول بكلمة مرور خاطئة', '3 محاولات', '', { hot: 1, dev: APP, ip: '198.51.100.7' }], [[2, '12:15'], 2, 'chat', 'رد على عملاء', '18 رداً في 7 محادثات', 'sales', { n: 18, k: 'reply', dev: APP, ip: '198.51.100.20' }], [[2, '11:05'], 1, 'perm', 'تعديل صلاحية خالد الدوسري', 'المبيعات', 'sales', { dev: MAC, ip: '192.0.2.5', was: 'لا يرى', now: 'متابعة فقط' }],
    [[4, '13:00'], 4, 'chat', 'رد على عملاء', '16 رداً في 8 محادثات', 'support', { n: 16, k: 'reply', dev: MAC, ip: '192.0.2.22' }], [[6, '10:30'], 5, 'crm', 'استيراد عملاء', '85 عميلاً من ملف', '', { dev: MAC, ip: '192.0.2.9' }], [[12, '15:45'], 5, 'data', 'تنزيل ملفات عميل', 'مؤسسة روافد التجارية · 4 ملفات', 'follow', { n: 1, hot: 1, dev: MAC, ip: '192.0.2.9' }], [[20, '09:50'], 1, 'perm', 'إضافة عضو', 'خالد الدوسري · مراقب جودة', '', { dev: MAC, ip: '192.0.2.5' }]
  ];
  var now = new Date(), day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var ACTS = RAW.map(function (r) { var t = r[0]; if (Array.isArray(t)) { var h = t[1].split(':'); t = day0 - t[0] * 864e5 + (+h[0] * 60 + +h[1]) * 6e4; } else t = now.getTime() - t * 6e4; return Object.assign({ at: t, u: r[1], kind: r[2], a: r[3], d: r[4], num: r[5] }, r[6]); })
    .concat(load('ccActs', []).map(function (x) { return Object.assign({ kind: 'perm', u: 1, dev: 'هذا المتصفح' }, x); })).sort(function (a, b) { return b.at - a.at; });
  var F = { u: '', kind: '', days: 7, q: '', hot: false }, open = null, more = 30;
  var h = /u=(\d+)/.exec(location.hash); if (h && TEAM.some(function (x) { return String(x.id) === h[1]; })) F.u = h[1];
  function person(id) { return TEAM.filter(function (x) { return String(x.id) === String(id); })[0] || { id: id, n: 'عضو سابق' }; }
  function ini(n) { return esc(n.trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('')); }
  function clock(t) { var d = new Date(t), k = d.getHours(); return (k % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (k < 12 ? ' ص' : ' م'); }
  var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function back(t) { return Math.round((day0 - new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime()) / 864e5); }
  function dayName(t) { var d = new Date(t), b = back(t); return b === 0 ? 'اليوم' : b === 1 ? 'أمس' : WD[d.getDay()] + '، ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function ago(t) { var m = Math.max(1, Math.round((now - t) / 6e4)); return m < 60 ? 'منذ ' + m + ' د' : back(t) === 0 ? 'اليوم ' + clock(t) : back(t) === 1 ? 'أمس ' + clock(t) : new Date(t).getDate() + ' ' + MON[new Date(t).getMonth()]; }
  function inPeriod(x) { return back(x.at) < F.days; }
  function hit(x) { var q = F.q.trim(); return inPeriod(x) && (!F.u || String(x.u) === F.u) && (!F.kind || x.kind === F.kind) && (!F.hot || x.hot) && (!q || [x.a, x.d, person(x.u).n, x.num && NUM[x.num][0]].join(' ').indexOf(q) !== -1); }
  function sum(l, k) { return l.reduce(function (c, x) { return c + (x.k === k ? x.n : 0); }, 0); }
  function row(x) {
    var id = ACTS.indexOf(x), on = open === id, p = person(x.u), n = x.num && NUM[x.num];
    return '<li' + (on ? ' class="on"' : '') + '><button type="button" class="ctm-act" data-o="' + id + '" aria-expanded="' + on + '"><time>' + clock(x.at) + '</time><span class="ic" data-k="' + x.kind + '">' + IC[x.kind] + '</span><span class="tx"><b>' + esc(x.a) + (x.hot ? '<em>حساس</em>' : '') + '</b><small>' + (F.u ? '' : esc(p.n)) + (!F.u && x.d ? ' · ' : '') + esc(x.d) + '</small></span><span class="nm">' + (n ? '<i class="ctm-dot" style="--k:' + n[1] + '"></i>' + n[0] : '') + '</span>' + IC.down + '</button>' +
      (on ? '<dl>' + (x.was ? '<div><dt>قبل</dt><dd>' + esc(x.was) + '</dd></div><div><dt>بعد</dt><dd>' + esc(x.now) + '</dd></div>' : '') + '<div><dt>الجهاز</dt><dd>' + esc(x.dev) + '</dd></div>' + (x.ip ? '<div><dt>عنوان IP</dt><dd dir="ltr">' + x.ip + '</dd></div>' : '') + (x.link ? '<div><dt>المحادثة</dt><dd><a href="inbox__conversation.html">فتح المحادثة</a></dd></div>' : '') + '</dl>' : '') + '</li>';
  }
  function paint(focus) {
    var l = ACTS.filter(hit), per = ACTS.filter(function (x) { return inPeriod(x) && (!F.u || String(x.u) === F.u); }), last = '', shown = l.slice(0, more);
    root.querySelector('.ctm-ppl').innerHTML = [{ id: '', n: 'كل الموظفين' }].concat(TEAM).map(function (p) {
      var mine = ACTS.filter(function (x) { return !p.id || x.u === p.id; }), c = mine.filter(inPeriod).length;
      return '<button type="button" data-u="' + p.id + '" aria-pressed="' + (F.u === String(p.id)) + '">' + (p.id ? '<span class="ctm-av">' + ini(p.n) + '</span>' : '<span class="ctm-av">' + svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>') + '</span>') + '<span><b>' + esc(p.n) + '</b><small>' + (mine.length ? 'آخر نشاط ' + ago(mine[0].at) : 'لا نشاط بعد') + '</small></span><i>' + (c || '') + '</i></button>';
    }).join('');
    root.querySelector('.ctm-sum').innerHTML = [['الردود', sum(per, 'reply')], ['محادثات أُغلقت', sum(per, 'close')], ['المكالمات', sum(per, 'call')]].map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '<button type="button" data-hot aria-pressed="' + F.hot + '"><small>إجراءات حساسة</small><b>' + per.filter(function (x) { return x.hot; }).length + '</b></button>';
    root.querySelectorAll('[data-kind]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === F.kind)); });
    root.querySelectorAll('[data-days]').forEach(function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-days') === F.days)); });
    root.querySelector('[data-csv]').disabled = !l.length;
    root.querySelector('.ctm-tl').innerHTML = shown.length ? shown.map(function (x) { var d = dayName(x.at), head = d === last ? '' : (last ? '</ul>' : '') + '<h2>' + d + '</h2><ul>'; last = d; return head + row(x); }).join('') + '</ul>' + (l.length > more ? '<button type="button" class="ctm-btn" data-more>عرض المزيد</button>' : '') : '<div class="ctm-empty"><b>لا توجد حركات مطابقة</b>غيّر الفترة أو النوع، أو اختر موظفاً آخر.<br><button type="button" class="ctm-btn" data-clear>مسح التصفية</button></div>';
    if (focus) { var f = root.querySelector(focus); if (f) f.focus(); }
  }
  root.innerHTML = '<div class="ctm-h"><h1>سجل الأنشطة</h1><span class="sp"></span><div class="ctm-seg" role="radiogroup" aria-label="الفترة">' + [[1, 'اليوم'], [7, 'آخر 7 أيام'], [30, 'آخر 30 يوماً']].map(function (d) { return '<button type="button" role="radio" data-days="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div><button type="button" class="ctm-btn" data-csv>' + IC.data + 'تصدير</button></div>' +
    '<div class="ctm-log"><div class="ctm-ppl" role="group" aria-label="الموظف"></div><div class="ctm-card"><div class="ctm-sum"></div><div class="ctm-flt"><div role="group" aria-label="نوع الحركة">' + KINDS.map(function (k) { return '<button type="button" data-kind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div><label>' + IC.search + '<input type="search" placeholder="بحث في السجل" aria-label="بحث في السجل"></label></div><div class="ctm-tl"></div></div></div>' +
    '<p class="ctm-foot">لا يعرض السجل نص الرسائل، ولا يمكن تعديله أو حذفه. وما يخص رقماً خاصاً لا يظهر إلا لمن له صلاحية عليه.</p>';
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var g = function (a) { return b.getAttribute(a); };
    if (b.hasAttribute('data-u')) { F.u = g('data-u'); open = null; try { history.replaceState(null, '', F.u ? '#u=' + F.u : location.pathname + location.search); } catch (x) {} paint('[data-u="' + F.u + '"]'); }
    else if (b.hasAttribute('data-kind')) { F.kind = g('data-kind'); open = null; paint(); }
    else if (b.hasAttribute('data-days')) { F.days = +g('data-days'); open = null; paint(); }
    else if (b.hasAttribute('data-hot')) { F.hot = !F.hot; paint('[data-hot]'); }
    else if (b.hasAttribute('data-o')) { open = open === +g('data-o') ? null : +g('data-o'); paint('[data-o="' + g('data-o') + '"]'); }
    else if (b.hasAttribute('data-more')) { more += 30; paint(); }
    else if (b.hasAttribute('data-clear')) { F.kind = F.q = ''; F.hot = false; root.querySelector('input').value = ''; paint('input'); }
    else if (b.hasAttribute('data-csv')) {
      /* a cell that starts like a formula is quoted as text, so opening the file runs nothing */
      var cell = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      var csv = [['التاريخ', 'الوقت', 'الموظف', 'الحركة', 'التفاصيل', 'الرقم', 'قبل', 'بعد', 'الجهاز', 'IP']].concat(ACTS.filter(hit).map(function (x) { var d = new Date(x.at); return [d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(), clock(x.at), person(x.u).n, x.a, x.d, x.num ? NUM[x.num][0] : '', x.was, x.now, x.dev, x.ip]; })).map(function (r) { return r.map(cell).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'activity-log.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }
  });
  root.querySelector('input').addEventListener('input', function (e) { F.q = e.target.value; open = null; paint(); });
  paint();
})();
