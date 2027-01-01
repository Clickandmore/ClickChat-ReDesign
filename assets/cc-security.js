/* Security: my own sign-in methods, my devices, and the team's policy (owner only).
   Design only: everything is a sample kept in this browser; any 6 digits pass as a code except 000000.
   The policy is read by cc-login.js, so a change here shows on the sign-in page. In the app the server enforces it on
   every way in: password, e-mail code, Google, the link from ClickERP and the mobile app. */
(function () {
  'use strict';
  var root = document.querySelector('[data-ccx]'); if (!root) return;
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = { x: svg('<path d="M18 6 6 18M6 6l12 12"/>'), key: svg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>'), phone: svg('<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>'), mail: svg('<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>'), file: svg('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6"/><path d="M8 13h8M8 17h5"/>'),
    lock: svg('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'), pc: svg('<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>') };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} }
  function toast(t) { var old = document.querySelector('.ctm-toast'); if (old) old.remove(); var d = document.createElement('div'); d.className = 'ctm-toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3600); }
  function log(a, d, was, now) { var l = load('ccActs', []); l.unshift({ at: Date.now(), u: 1, a: a, d: d || '', was: was, now: now }); save('ccActs', l.slice(0, 200)); }

  /** A dialog: Esc, the backdrop and [data-x] close it, Tab stays inside, focus goes back to its opener. */
  function dialog(title, body, ok, done) {
    var from = document.activeElement, fromA = from && from.dataset && from.dataset.a, m = document.createElement('div'); m.className = 'ctm-m';
    m.innerHTML = '<form class="ctm-d" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" novalidate><header><h2>' + esc(title) + '</h2><button type="button" class="ctm-ib" data-x aria-label="إغلاق">' + IC.x + '</button></header><div class="b">' + body + '<p class="ctm-err" role="alert" hidden></p></div><footer><button type="button" class="ctm-btn" data-x>إلغاء</button><button type="submit" class="ctm-btn pri">' + ok + '</button></footer></form>';
    function close() { m.remove(); document.removeEventListener('keydown', key, true); var f = from && from.isConnected ? from : fromA && root.querySelector('[data-a="' + fromA + '"]'); if (f) f.focus(); }
    function key(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(m.querySelectorAll('button, input, select'), function (x) { return x.offsetParent && !x.disabled; }), a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    m.addEventListener('mousedown', function (e) { if (e.target === m) close(); });
    m.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) close(); });
    m.addEventListener('input', function (e) { if (e.target.classList.contains('cd')) e.target.value = e.target.value.replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/\D/g, '').slice(0, e.target.maxLength); });
    m.addEventListener('submit', function (e) { e.preventDefault(); m.querySelectorAll('.bad').forEach(function (x) { x.classList.remove('bad'); }); var r = done(m); if (r) { var p = m.querySelector('.ctm-err'), el = m.querySelector(r[1]); p.textContent = r[0]; p.hidden = false; if (el) { el.classList.add('bad'); el.focus(); } } else close(); });
    document.addEventListener('keydown', key, true); document.body.appendChild(m);
    (m.querySelector('.b input') || m.querySelector('[type="submit"]')).focus();
  }
  function codeIn(label) { return '<label class="ctm-f">' + label + '<input class="cd" name="c" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"></label>'; }
  function wrong(m) { var v = m.querySelector('[name="c"]').value; return v.length < 6 ? ['اكتب الأرقام الستة كاملة.', '[name="c"]'] : v === '000000' ? ['الرمز غير صحيح.', '[name="c"]'] : null; }
  /** Every sensitive change asks for a fresh code, so an unlocked computer is not enough. */
  function confirm2(title, text, ok, act) { dialog(title, '<p class="ccx-txt">' + text + '</p>' + codeIn('رمزك من تطبيق المصادقة'), ok, function (m) { var w = wrong(m); if (!w) act(); return w; }); }

  /* ------------------------------------------------------------ data */
  var MAC = 'Chrome على Mac', PC = 'Chrome على Windows', APP = 'تطبيق الجوال على iPhone';
  var ME = load('ccSecMe', { key: false, codes: 7, pw: 'قبل 3 أشهر' });
  var DEV = load('ccSecDev', [{ id: 1, n: MAC, p: 'الرياض', ip: '192.0.2.9', t: 'الآن', me: 1 }, { id: 2, n: APP, p: 'الرياض', ip: '198.51.100.20', t: 'منذ ساعتين' }, { id: 3, n: PC, p: 'جدة', ip: '203.0.113.44', t: 'منذ 12 يوماً' }]);
  var LEVELS = { basic: ['أساسي', 'التحقق بخطوتين للمشرفين، وتذكّر الجهاز 30 يوماً.', { who: 'admins', email: 'on', days: 30, device: 'notify', idle: 120 }], high: ['مرتفع', 'التحقق بخطوتين للجميع، وتذكّر الجهاز 7 أيام.', { who: 'all', email: 'on', days: 7, device: 'notify', idle: 60 }], max: ['الأعلى', 'رمز عند كل دخول، وموافقة المشرف على أي جهاز جديد.', { who: 'all', email: 'approve', days: 0, device: 'approve', idle: 30 }] };
  var RULES = [['who', 'التحقق بخطوتين إلزامي على', 'من لم يفعّله يُطلب منه ذلك قبل أن يرى أي محادثة.', [['admins', 'المالك والمشرفين'], ['all', 'كل الفريق']]],
    ['email', 'رمز البريد الإلكتروني', 'أضعف من التطبيق: من يخترق البريد يصله الرمز.', [['on', 'مسموح'], ['approve', 'بموافقة المشرف'], ['off', 'غير مسموح']]],
    ['days', 'تذكّر الجهاز', 'المدة التي لا يُطلب فيها الرمز على الجهاز نفسه.', [[0, 'بلا تذكّر، رمز كل مرة'], [7, '7 أيام'], [30, '30 يوماً']]],
    ['device', 'الدخول من جهاز جديد', 'يشمل المتصفح الجديد وتطبيق الجوال. يعتمد المالك جهازه برمز استرداد.', [['notify', 'إشعار المشرف'], ['approve', 'بموافقة المشرف']]],
    ['idle', 'تسجيل الخروج عند عدم النشاط', 'لا يُحتسب الموظف خاملاً أثناء مكالمة.', [[30, 'بعد 30 دقيقة'], [60, 'بعد 60 دقيقة'], [120, 'بعد 120 دقيقة']]]];
  var P = Object.assign({}, LEVELS.max[2], load('ccSec', {}));
  var TEAM = load('ccTeam2', [{ id: 1, n: 'عبدالمنعم امين', r: 'owner', e: 'owner@example.test' }, { id: 5, n: 'ريم العتيبي', r: 'admin', e: 'reem@example.test' }, { id: 2, n: 'سارة القحطاني', r: 'agent', e: 'sara@example.test' }, { id: 3, n: 'فهد العتيبي', r: 'agent', e: 'fahad@example.test' }, { id: 4, n: 'نورة الشهري', r: 'agent', e: 'noura@example.test' }, { id: 6, n: 'خالد الدوسري', r: 'quality', e: 'khaled@example.test' }]);
  var HOW = load('ccSecHow', { 1: ['app', 'الآن'], 5: ['passkey', 'اليوم 8:40 ص'], 2: ['app', 'اليوم 9:05 ص'], 3: ['email', 'اليوم 9:12 ص'], 4: ['app', 'أمس 5:20 م'], 6: ['', 'أمس 2:10 م'] });
  var WAIT = load('ccSecWait', { u: 2, n: PC, p: 'الرياض', ip: '203.0.113.18', code: '47' });
  var MN = { passkey: 'مفتاح المرور', app: 'تطبيق المصادقة', email: 'رمز البريد فقط', '': 'لم يُفعّل' };
  var TABS = [['me', 'حسابي'], ['dev', 'أجهزتي'], ['team', 'سياسة الفريق']], tab = location.hash.slice(1);
  if (!TABS.some(function (t) { return t[0] === tab; })) tab = root.getAttribute('data-ccx');
  var person = function (id) { return TEAM.filter(function (u) { return u.id === id; })[0]; };
  var ini = function (n) { return esc(n.trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('')); };
  var level = function () { return Object.keys(LEVELS).filter(function (k) { var s = LEVELS[k][2]; return Object.keys(s).every(function (f) { return s[f] === P[f]; }); })[0]; };
  var label = function (r, v) { return r[3].filter(function (o) { return o[0] === v; })[0][1]; };
  var row = function (ic, t, sub, st, btn) { return '<div class="ccx-r">' + ic + '<span class="t"><b>' + t + '</b><small>' + sub + '</small></span>' + st + btn + '</div>'; };
  var btn = function (a, t, more) { return '<button type="button" class="ctm-btn" data-a="' + a + '"' + (more || '') + '>' + t + '</button>'; };
  var st = function (c, t) { return '<span class="ccx-st ' + c + '">' + t + '</span>'; };

  var VIEWS = {
    me: function () {
      return '<h2>طرق التحقق</h2><div class="ctm-card">' +
        row(IC.key, 'مفتاح المرور', 'بصمة الجهاز أو الوجه. الطريقة الأقوى، ولا تعمل على المواقع المزيفة.', ME.key ? st('ok', 'مفعّل') : st('', 'غير مفعّل'), ME.key ? btn('keyoff', 'إزالة') : btn('key', 'إضافة')) +
        row(IC.phone, 'تطبيق المصادقة', 'Google Authenticator أو ما يماثله.', st('ok', 'مفعّل'), btn('app', 'نقل إلى هاتف آخر')) +
        row(IC.mail, 'رمز من البريد الإلكتروني', 'بديل عند تعذّر التطبيق. تحدده سياسة الفريق.', st(P.email === 'off' ? '' : 'ok', label(RULES[1], P.email)), '') +
        row(IC.file, 'رموز الاسترداد', 'للدخول عند فقد الهاتف.', st(ME.codes < 4 ? 'w' : '', 'المتبقي ' + ME.codes + ' من 10'), btn('codes', 'رموز جديدة')) + '</div>' +
        '<h2>كلمة المرور</h2><div class="ctm-card">' + row(IC.lock, 'كلمة المرور', 'آخر تغيير: ' + ME.pw, '', btn('pw', 'تغيير')) + '</div>';
    },
    dev: function () {
      return '<div class="hd"><h2>الأجهزة المسجّل دخولها</h2>' + (DEV.length > 1 ? btn('outall', 'الخروج من الأجهزة الأخرى') : '') + '</div><div class="ctm-card">' + DEV.map(function (d) {
        return row(d.n === APP ? IC.phone : IC.pc, d.n, d.p + ' · <bdi dir="ltr">' + d.ip + '</bdi>', d.me ? st('ok', 'هذا الجهاز') : st('', d.t), d.me ? '' : btn('out', 'تسجيل الخروج', ' data-id="' + d.id + '" aria-label="تسجيل الخروج من ' + d.n + '"'));
      }).join('') + '</div><p class="ctm-foot">جهاز لا تعرفه؟ سجّل الخروج منه ثم غيّر كلمة المرور. <a href="audit-log.html#u=1">سجل دخولي</a></p>';
    },
    team: function () {
      var l = level(), bare = TEAM.filter(function (u) { return !(HOW[u.id] || [''])[0]; }).length, w = WAIT && person(WAIT.u);
      return (w ? '<div class="ccx-ask">' + IC.pc + '<span class="t"><b>طلب دخول من جهاز جديد · ' + esc(w.n) + '</b><small>' + WAIT.n + ' · ' + WAIT.p + ' · <bdi dir="ltr">' + WAIT.ip + '</bdi></small></span>' + btn('deny', 'رفض') + '<button type="button" class="ctm-btn pri" data-a="allow">مراجعة الطلب</button></div>' : '') +
        '<div class="hd"><h2>مستوى الأمان</h2>' + (l ? '' : st('', 'إعداد مخصص')) + '</div><div class="ccx-lv" role="radiogroup" aria-label="مستوى الأمان">' + Object.keys(LEVELS).map(function (k) { return '<button type="button" role="radio" aria-checked="' + (k === l) + '" data-lv="' + k + '"><b>' + LEVELS[k][0] + '</b><small>' + LEVELS[k][1] + '</small></button>'; }).join('') + '</div>' +
        '<div class="ctm-card">' + RULES.map(function (r) { return '<label class="ccx-r"><span class="t"><b>' + r[1] + '</b><small>' + r[2] + '</small></span><select data-k="' + r[0] + '">' + r[3].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === P[r[0]] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div>' +
        '<div class="hd"><h2>حالة الموظفين</h2>' + (bare ? st('w', 'لم يفعّل التحقق: ' + bare) : st('ok', 'الجميع محمي بخطوتين')) + '</div><div class="ctm-card"><div class="ctm-row ccx-p th"><span>الاسم</span><span>طريقة التحقق</span><span>آخر دخول</span><span></span></div>' + TEAM.map(function (u) {
          var h = HOW[u.id] || ['', 'لم يدخل بعد'];
          return '<div class="ctm-row ccx-p"><span class="ctm-who"><span class="ctm-av">' + ini(u.n) + '</span><span><b>' + esc(u.n) + '</b><small dir="ltr">' + esc(u.e) + '</small></span></span>' + st(h[0] === '' ? 'bad' : h[0] === 'email' ? 'w' : '', MN[h[0]]) + '<span class="ctm-mut">' + h[1] + '</span>' + (u.id === 1 ? '<span></span>' : btn('man', 'إدارة', ' data-id="' + u.id + '" aria-label="إدارة دخول ' + esc(u.n) + '"')) + '</div>';
        }).join('') + '</div>';
    }
  };
  function paint() {
    root.innerHTML = '<div class="ctm-h"><h1>الأمان</h1><div class="ctm-seg" role="tablist" aria-label="الأمان">' + TABS.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>'; }).join('') + '</div><span class="sp"></span></div><div class="ccx">' + VIEWS[tab]() + '</div>';
  }
  function keep() { save('ccSecMe', ME); save('ccSecDev', DEV); save('ccSec', P); save('ccSecHow', HOW); save('ccSecWait', WAIT || false); paint(); }

  var CH = 'ABCDEFGHJKLMNPQRTUVWXYZ2346789';
  function newCodes() { var a = crypto.getRandomValues(new Uint8Array(80)), o = []; for (var i = 0; i < 10; i++) { var s = ''; for (var j = 0; j < 8; j++) s += (j === 4 ? '-' : '') + CH[a[i * 8 + j] % CH.length]; o.push(s); } return o; }
  /** One question first, then the fresh code: a level or a rule that weakens security never changes by a stray click. */
  function policy(next, what, was, now) { confirm2('تغيير سياسة الأمان', esc(what) + ': من «' + was + '» إلى «' + now + '». يسري التغيير على الفريق عند الدخول التالي.', 'تطبيق', function () { P = next; log('تغيير سياسة الأمان', what, was, now); keep(); toast('تم تطبيق السياسة'); }); }

  var ACT = {
    key: function () { dialog('إضافة مفتاح المرور', '<p class="ccx-txt">يعرض المتصفح نافذة لتأكيد بصمتك أو وجهك. يبقى المفتاح على جهازك ولا يصل إلينا.</p>' + codeIn('رمزك من تطبيق المصادقة'), 'متابعة', function (m) { var w = wrong(m); if (!w) { ME.key = true; log('إضافة مفتاح المرور'); keep(); toast('أُضيف مفتاح المرور'); } return w; }); },
    keyoff: function () { confirm2('إزالة مفتاح المرور', 'يبقى تطبيق المصادقة طريقتك للدخول.', 'إزالة', function () { ME.key = false; log('إزالة مفتاح المرور'); keep(); toast('أُزيل مفتاح المرور'); }); },
    app: function () { confirm2('نقل تطبيق المصادقة', 'أكّد أولاً من هاتفك الحالي، ثم نعرض الرمز للهاتف الجديد.', 'متابعة', function () { setTimeout(function () {
      dialog('امسح الرمز بالهاتف الجديد', '<div class="ccx-qr"><div class="q">' + QR + '</div><div><p>أو أدخل المفتاح يدوياً في التطبيق:</p><code dir="ltr">CLCK CHAT SAMP LEKE Y234 567A BCDE FGHI</code></div></div>' + codeIn('الرمز الظاهر في الهاتف الجديد'), 'تأكيد النقل', function (m) { var w = wrong(m); if (!w) { log('نقل تطبيق المصادقة إلى هاتف آخر'); toast('تم النقل، ولم يعد الهاتف السابق صالحاً'); } return w; });
    }, 0); }); },
    codes: function () { confirm2('رموز استرداد جديدة', 'تتوقف الرموز السابقة عن العمل فوراً.', 'إصدار الرموز', function () { var c = newCodes(); ME.codes = 10; log('إصدار رموز استرداد جديدة'); keep(); setTimeout(function () {
      dialog('احفظ الرموز الآن', '<p class="ccx-txt">لن تظهر مرة أخرى. احفظها خارج الهاتف.</p><ul class="ccx-codes" dir="ltr">' + c.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>', 'حفظتها', function () {});
    }, 0); }); },
    pw: function () { dialog('تغيير كلمة المرور', '<label class="ctm-f">كلمة المرور الحالية<input type="password" name="o" autocomplete="current-password"></label><label class="ctm-f">كلمة المرور الجديدة<input type="password" name="n" autocomplete="new-password"><small>12 خانة على الأقل. تنتهي جلساتك على الأجهزة الأخرى.</small></label>' + codeIn('رمزك من تطبيق المصادقة'), 'حفظ', function (m) {
      if (!m.querySelector('[name="o"]').value) return ['اكتب كلمة المرور الحالية.', '[name="o"]']; if (m.querySelector('[name="n"]').value.length < 12) return ['كلمة المرور أقصر من 12 خانة.', '[name="n"]'];
      var w = wrong(m); if (w) return w; ME.pw = 'اليوم'; DEV = DEV.filter(function (d) { return d.me; }); log('تغيير كلمة المرور'); keep(); toast('تم تغيير كلمة المرور'); }); },
    out: function (b) { var d = DEV.filter(function (x) { return x.id === +b.dataset.id; })[0]; DEV.splice(DEV.indexOf(d), 1); log('تسجيل الخروج من جهاز', d.n); keep(); toast('تم تسجيل الخروج من الجهاز'); },
    outall: function () { dialog('الخروج من الأجهزة الأخرى', '<p class="ccx-txt">تنتهي الجلسات على كل الأجهزة عدا هذا الجهاز.</p>', 'تسجيل الخروج', function () { DEV = DEV.filter(function (d) { return d.me; }); log('تسجيل الخروج من الأجهزة الأخرى'); keep(); toast('تم تسجيل الخروج من الأجهزة الأخرى'); }); },
    deny: function () { var n = person(WAIT.u).n; log('رفض جهاز جديد', n); WAIT = null; save('ccDevAnswer', 'no' + Date.now()); keep(); toast('رُفض الطلب'); },
    allow: function () { var u = person(WAIT.u), c = WAIT.code; dialog('الموافقة على جهاز جديد', '<p class="ccx-txt">' + esc(u.n) + ' · ' + WAIT.n + ' · ' + WAIT.p + '<br>اتصل بالموظف واطلب منه الرقم الظاهر على شاشته. إن لم يكن هو من يحاول الدخول فارفض الطلب.</p><label class="ctm-f">الرقم الظاهر على شاشة الموظف<input class="cd" name="n" dir="ltr" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="••"></label>', 'موافقة', function (m) { if (m.querySelector('[name="n"]').value !== c) return ['الرقم لا يطابق شاشة الموظف.', '[name="n"]']; log('الموافقة على جهاز جديد', u.n); WAIT = null; save('ccDevAnswer', 'ok' + Date.now()); keep(); toast('تمت الموافقة على الجهاز'); }); },
    man: function (b) { var u = person(+b.dataset.id); dialog('إدارة دخول ' + u.n, '<div class="ctm-list"><label><input type="radio" name="w" value="out" checked><span>إنهاء جلساته على كل الأجهزة</span></label><label><input type="radio" name="w" value="reset"><span>إعادة ضبط التحقق بخطوتين، عند فقد الهاتف</span></label><label><input type="radio" name="w" value="stop"><span>إيقاف كلمة المرور وإرسال رابط تعيين جديد</span></label></div>' + codeIn('رمزك من تطبيق المصادقة'), 'تنفيذ', function (m) {
      var w = wrong(m); if (w) return w; var v = m.querySelector('[name="w"]:checked').value, h = HOW[u.id] || ['', 'لم يدخل بعد'];
      if (v === 'reset') HOW[u.id] = ['', h[1]];
      var t = { out: 'إنهاء جلسات الموظف', reset: 'إعادة ضبط التحقق بخطوتين', stop: 'إيقاف كلمة المرور' }[v]; log(t, u.n); keep(); toast('تم: ' + t); }); }
  };
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) { tab = b.dataset.t; history.replaceState(null, '', '#' + tab); paint(); root.querySelector('[data-t="' + tab + '"]').focus(); }
    else if (b.dataset.lv) { if (b.dataset.lv !== level()) policy(Object.assign({}, LEVELS[b.dataset.lv][2]), 'مستوى الأمان', level() ? LEVELS[level()][0] : 'إعداد مخصص', LEVELS[b.dataset.lv][0]); }
    else if (b.dataset.a) ACT[b.dataset.a](b);
  });
  root.addEventListener('change', function (e) {
    var k = e.target.dataset.k; if (!k) return;
    var r = RULES.filter(function (x) { return x[0] === k; })[0], v = typeof P[k] === 'number' ? +e.target.value : e.target.value, n = Object.assign({}, P); n[k] = v;
    e.target.value = P[k]; policy(n, r[1], label(r, P[k]), label(r, v));
  });
  window.addEventListener('hashchange', function () { var h = location.hash.slice(1); if (VIEWS[h] && h !== tab) { tab = h; paint(); } });
  var QR = '<svg viewBox="0 0 41 41" shape-rendering="crispEdges" role="img" aria-label="رمز QR"><path fill="#0B1B3A" d="M0 0h7v1h-7zM8 0h1v1h-1zM10 0h1v1h-1zM12 0h1v1h-1zM15 0h3v1h-3zM21 0h1v1h-1zM23 0h3v1h-3zM28 0h1v1h-1zM30 0h3v1h-3zM34 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM12 1h5v1h-5zM18 1h3v1h-3zM25 1h2v1h-2zM28 1h2v1h-2zM31 1h2v1h-2zM34 1h1v1h-1zM40 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h1v1h-1zM11 2h2v1h-2zM15 2h1v1h-1zM17 2h1v1h-1zM19 2h1v1h-1zM24 2h2v1h-2zM28 2h3v1h-3zM32 2h1v1h-1zM34 2h1v1h-1zM36 2h3v1h-3zM40 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM11 3h2v1h-2zM14 3h3v1h-3zM19 3h3v1h-3zM27 3h5v1h-5zM34 3h1v1h-1zM36 3h3v1h-3zM40 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM14 4h1v1h-1zM17 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM26 4h3v1h-3zM30 4h2v1h-2zM34 4h1v1h-1zM36 4h3v1h-3zM40 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM14 5h2v1h-2zM18 5h5v1h-5zM24 5h2v1h-2zM28 5h5v1h-5zM34 5h1v1h-1zM40 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h1v1h-1zM34 6h7v1h-7zM8 7h5v1h-5zM15 7h3v1h-3zM22 7h1v1h-1zM24 7h1v1h-1zM26 7h5v1h-5zM32 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h1v1h-1zM17 8h1v1h-1zM19 8h3v1h-3zM23 8h1v1h-1zM27 8h1v1h-1zM29 8h1v1h-1zM31 8h1v1h-1zM34 8h1v1h-1zM37 8h1v1h-1zM39 8h2v1h-2zM1 9h1v1h-1zM4 9h2v1h-2zM7 9h1v1h-1zM10 9h1v1h-1zM12 9h4v1h-4zM19 9h3v1h-3zM23 9h1v1h-1zM28 9h4v1h-4zM33 9h3v1h-3zM37 9h2v1h-2zM40 9h1v1h-1zM2 10h5v1h-5zM8 10h1v1h-1zM15 10h1v1h-1zM17 10h2v1h-2zM21 10h1v1h-1zM23 10h2v1h-2zM29 10h2v1h-2zM32 10h4v1h-4zM37 10h1v1h-1zM40 10h1v1h-1zM2 11h3v1h-3zM7 11h2v1h-2zM12 11h2v1h-2zM16 11h1v1h-1zM19 11h1v1h-1zM25 11h1v1h-1zM30 11h1v1h-1zM35 11h1v1h-1zM39 11h2v1h-2zM0 12h1v1h-1zM2 12h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM8 12h1v1h-1zM12 12h4v1h-4zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h8v1h-8zM31 12h5v1h-5zM37 12h4v1h-4zM0 13h1v1h-1zM2 13h2v1h-2zM7 13h3v1h-3zM11 13h1v1h-1zM16 13h3v1h-3zM20 13h2v1h-2zM23 13h2v1h-2zM26 13h2v1h-2zM30 13h3v1h-3zM34 13h2v1h-2zM38 13h3v1h-3zM2 14h2v1h-2zM5 14h4v1h-4zM11 14h2v1h-2zM15 14h1v1h-1zM17 14h1v1h-1zM19 14h3v1h-3zM23 14h1v1h-1zM27 14h4v1h-4zM33 14h2v1h-2zM37 14h2v1h-2zM40 14h1v1h-1zM1 15h4v1h-4zM7 15h2v1h-2zM10 15h1v1h-1zM13 15h4v1h-4zM23 15h1v1h-1zM25 15h3v1h-3zM29 15h1v1h-1zM32 15h1v1h-1zM35 15h3v1h-3zM39 15h2v1h-2zM0 16h3v1h-3zM4 16h1v1h-1zM6 16h2v1h-2zM9 16h1v1h-1zM14 16h2v1h-2zM20 16h2v1h-2zM24 16h1v1h-1zM26 16h1v1h-1zM28 16h3v1h-3zM32 16h2v1h-2zM36 16h1v1h-1zM0 17h1v1h-1zM2 17h2v1h-2zM5 17h1v1h-1zM9 17h2v1h-2zM13 17h3v1h-3zM18 17h2v1h-2zM21 17h3v1h-3zM25 17h2v1h-2zM28 17h1v1h-1zM30 17h1v1h-1zM32 17h2v1h-2zM35 17h1v1h-1zM37 17h1v1h-1zM39 17h1v1h-1zM1 18h2v1h-2zM4 18h1v1h-1zM6 18h1v1h-1zM8 18h2v1h-2zM11 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM22 18h2v1h-2zM27 18h1v1h-1zM31 18h3v1h-3zM35 18h3v1h-3zM2 19h1v1h-1zM4 19h1v1h-1zM8 19h1v1h-1zM12 19h1v1h-1zM17 19h5v1h-5zM24 19h1v1h-1zM26 19h1v1h-1zM28 19h1v1h-1zM30 19h2v1h-2zM35 19h1v1h-1zM37 19h3v1h-3zM0 20h1v1h-1zM3 20h2v1h-2zM6 20h3v1h-3zM13 20h4v1h-4zM23 20h3v1h-3zM27 20h3v1h-3zM31 20h1v1h-1zM33 20h3v1h-3zM37 20h1v1h-1zM40 20h1v1h-1zM0 21h2v1h-2zM3 21h1v1h-1zM5 21h1v1h-1zM8 21h1v1h-1zM10 21h1v1h-1zM15 21h1v1h-1zM17 21h1v1h-1zM19 21h2v1h-2zM23 21h3v1h-3zM29 21h6v1h-6zM36 21h1v1h-1zM38 21h3v1h-3zM1 22h6v1h-6zM8 22h4v1h-4zM13 22h2v1h-2zM16 22h1v1h-1zM20 22h2v1h-2zM23 22h1v1h-1zM25 22h1v1h-1zM28 22h1v1h-1zM30 22h1v1h-1zM32 22h3v1h-3zM39 22h1v1h-1zM7 23h1v1h-1zM10 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM24 23h3v1h-3zM30 23h2v1h-2zM33 23h1v1h-1zM36 23h3v1h-3zM40 23h1v1h-1zM2 24h1v1h-1zM4 24h3v1h-3zM8 24h5v1h-5zM15 24h1v1h-1zM17 24h1v1h-1zM21 24h2v1h-2zM24 24h1v1h-1zM26 24h4v1h-4zM31 24h2v1h-2zM34 24h2v1h-2zM37 24h2v1h-2zM1 25h1v1h-1zM7 25h1v1h-1zM12 25h2v1h-2zM16 25h1v1h-1zM18 25h2v1h-2zM24 25h1v1h-1zM26 25h7v1h-7zM35 25h6v1h-6zM0 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h2v1h-2zM18 26h2v1h-2zM25 26h2v1h-2zM31 26h1v1h-1zM34 26h1v1h-1zM37 26h1v1h-1zM2 27h2v1h-2zM5 27h1v1h-1zM7 27h1v1h-1zM9 27h2v1h-2zM15 27h2v1h-2zM21 27h2v1h-2zM26 27h1v1h-1zM28 27h1v1h-1zM30 27h1v1h-1zM37 27h1v1h-1zM1 28h4v1h-4zM6 28h8v1h-8zM16 28h1v1h-1zM19 28h4v1h-4zM24 28h2v1h-2zM27 28h2v1h-2zM30 28h2v1h-2zM34 28h1v1h-1zM36 28h2v1h-2zM40 28h1v1h-1zM2 29h1v1h-1zM4 29h2v1h-2zM7 29h1v1h-1zM9 29h4v1h-4zM14 29h3v1h-3zM19 29h4v1h-4zM26 29h4v1h-4zM33 29h1v1h-1zM37 29h1v1h-1zM40 29h1v1h-1zM0 30h1v1h-1zM2 30h2v1h-2zM5 30h3v1h-3zM9 30h1v1h-1zM19 30h1v1h-1zM21 30h2v1h-2zM26 30h2v1h-2zM35 30h3v1h-3zM39 30h1v1h-1zM2 31h1v1h-1zM4 31h1v1h-1zM12 31h1v1h-1zM14 31h1v1h-1zM19 31h1v1h-1zM21 31h1v1h-1zM23 31h1v1h-1zM25 31h2v1h-2zM28 31h1v1h-1zM31 31h1v1h-1zM38 31h2v1h-2zM1 32h4v1h-4zM6 32h1v1h-1zM9 32h6v1h-6zM17 32h1v1h-1zM20 32h1v1h-1zM24 32h1v1h-1zM31 32h8v1h-8zM40 32h1v1h-1zM8 33h5v1h-5zM14 33h4v1h-4zM19 33h4v1h-4zM24 33h2v1h-2zM28 33h1v1h-1zM32 33h1v1h-1zM36 33h2v1h-2zM39 33h2v1h-2zM0 34h7v1h-7zM8 34h1v1h-1zM13 34h2v1h-2zM18 34h1v1h-1zM20 34h1v1h-1zM25 34h1v1h-1zM27 34h3v1h-3zM31 34h2v1h-2zM34 34h1v1h-1zM36 34h1v1h-1zM39 34h1v1h-1zM0 35h1v1h-1zM6 35h1v1h-1zM8 35h1v1h-1zM14 35h2v1h-2zM17 35h1v1h-1zM19 35h1v1h-1zM23 35h1v1h-1zM29 35h2v1h-2zM32 35h1v1h-1zM36 35h2v1h-2zM39 35h1v1h-1zM0 36h1v1h-1zM2 36h3v1h-3zM6 36h1v1h-1zM9 36h1v1h-1zM11 36h3v1h-3zM15 36h2v1h-2zM19 36h3v1h-3zM26 36h2v1h-2zM29 36h2v1h-2zM32 36h5v1h-5zM39 36h1v1h-1zM0 37h1v1h-1zM2 37h3v1h-3zM6 37h1v1h-1zM8 37h3v1h-3zM12 37h1v1h-1zM14 37h4v1h-4zM19 37h1v1h-1zM22 37h1v1h-1zM24 37h1v1h-1zM26 37h6v1h-6zM33 37h1v1h-1zM35 37h2v1h-2zM38 37h3v1h-3zM0 38h1v1h-1zM2 38h3v1h-3zM6 38h1v1h-1zM8 38h1v1h-1zM10 38h1v1h-1zM12 38h6v1h-6zM19 38h4v1h-4zM24 38h1v1h-1zM28 38h1v1h-1zM30 38h1v1h-1zM32 38h1v1h-1zM35 38h1v1h-1zM37 38h2v1h-2zM40 38h1v1h-1zM0 39h1v1h-1zM6 39h1v1h-1zM11 39h3v1h-3zM16 39h2v1h-2zM19 39h1v1h-1zM21 39h4v1h-4zM26 39h3v1h-3zM30 39h3v1h-3zM36 39h1v1h-1zM38 39h2v1h-2zM0 40h7v1h-7zM8 40h2v1h-2zM11 40h1v1h-1zM13 40h1v1h-1zM15 40h1v1h-1zM17 40h2v1h-2zM20 40h4v1h-4zM25 40h1v1h-1zM27 40h1v1h-1zM30 40h4v1h-4zM35 40h1v1h-1zM37 40h1v1h-1zM39 40h1v1h-1z"/></svg>';
  paint();
})();
