/* Sign-in page (login.html). Each screen has its own address (#app, #email, #setup…), so Back works and a screen can be linked.
   Design only: nothing is checked or sent, and no password is kept or put in the address. Code 000000 shows the wrong-code state.
   In the app every step is decided on the server: the limits, which methods are allowed, and whether the device is known. */
(function () {
  'use strict';
  var box = document.querySelector('.ccl-card'); if (!box) return;
  var root = document.documentElement, ask = new URLSearchParams(location.search);
  function pref(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  function $(s) { return box.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var IC = { key: svg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>'), phone: svg('<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>'), mail: svg('<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>'), file: svg('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6"/><path d="M8 13h8M8 17h5"/>'),
    back: svg('<path d="m9 18 6-6-6-6"/>'), eye: svg('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'), ok: svg('<path d="M20 6 9 17l-5-5"/>') };
  /* Sample only: the picture holds the sample key below. The app must draw this on its own server, never through an outside service. */
  var QR = '<svg viewBox="0 0 41 41" shape-rendering="crispEdges" role="img" aria-label="رمز QR"><path fill="#0B1B3A" d="M0 0h7v1h-7zM8 0h1v1h-1zM10 0h1v1h-1zM12 0h1v1h-1zM15 0h3v1h-3zM21 0h1v1h-1zM23 0h3v1h-3zM28 0h1v1h-1zM30 0h3v1h-3zM34 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM12 1h5v1h-5zM18 1h3v1h-3zM25 1h2v1h-2zM28 1h2v1h-2zM31 1h2v1h-2zM34 1h1v1h-1zM40 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h1v1h-1zM11 2h2v1h-2zM15 2h1v1h-1zM17 2h1v1h-1zM19 2h1v1h-1zM24 2h2v1h-2zM28 2h3v1h-3zM32 2h1v1h-1zM34 2h1v1h-1zM36 2h3v1h-3zM40 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM11 3h2v1h-2zM14 3h3v1h-3zM19 3h3v1h-3zM27 3h5v1h-5zM34 3h1v1h-1zM36 3h3v1h-3zM40 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h1v1h-1zM14 4h1v1h-1zM17 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM26 4h3v1h-3zM30 4h2v1h-2zM34 4h1v1h-1zM36 4h3v1h-3zM40 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM14 5h2v1h-2zM18 5h5v1h-5zM24 5h2v1h-2zM28 5h5v1h-5zM34 5h1v1h-1zM40 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h1v1h-1zM34 6h7v1h-7zM8 7h5v1h-5zM15 7h3v1h-3zM22 7h1v1h-1zM24 7h1v1h-1zM26 7h5v1h-5zM32 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h1v1h-1zM17 8h1v1h-1zM19 8h3v1h-3zM23 8h1v1h-1zM27 8h1v1h-1zM29 8h1v1h-1zM31 8h1v1h-1zM34 8h1v1h-1zM37 8h1v1h-1zM39 8h2v1h-2zM1 9h1v1h-1zM4 9h2v1h-2zM7 9h1v1h-1zM10 9h1v1h-1zM12 9h4v1h-4zM19 9h3v1h-3zM23 9h1v1h-1zM28 9h4v1h-4zM33 9h3v1h-3zM37 9h2v1h-2zM40 9h1v1h-1zM2 10h5v1h-5zM8 10h1v1h-1zM15 10h1v1h-1zM17 10h2v1h-2zM21 10h1v1h-1zM23 10h2v1h-2zM29 10h2v1h-2zM32 10h4v1h-4zM37 10h1v1h-1zM40 10h1v1h-1zM2 11h3v1h-3zM7 11h2v1h-2zM12 11h2v1h-2zM16 11h1v1h-1zM19 11h1v1h-1zM25 11h1v1h-1zM30 11h1v1h-1zM35 11h1v1h-1zM39 11h2v1h-2zM0 12h1v1h-1zM2 12h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM8 12h1v1h-1zM12 12h4v1h-4zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h8v1h-8zM31 12h5v1h-5zM37 12h4v1h-4zM0 13h1v1h-1zM2 13h2v1h-2zM7 13h3v1h-3zM11 13h1v1h-1zM16 13h3v1h-3zM20 13h2v1h-2zM23 13h2v1h-2zM26 13h2v1h-2zM30 13h3v1h-3zM34 13h2v1h-2zM38 13h3v1h-3zM2 14h2v1h-2zM5 14h4v1h-4zM11 14h2v1h-2zM15 14h1v1h-1zM17 14h1v1h-1zM19 14h3v1h-3zM23 14h1v1h-1zM27 14h4v1h-4zM33 14h2v1h-2zM37 14h2v1h-2zM40 14h1v1h-1zM1 15h4v1h-4zM7 15h2v1h-2zM10 15h1v1h-1zM13 15h4v1h-4zM23 15h1v1h-1zM25 15h3v1h-3zM29 15h1v1h-1zM32 15h1v1h-1zM35 15h3v1h-3zM39 15h2v1h-2zM0 16h3v1h-3zM4 16h1v1h-1zM6 16h2v1h-2zM9 16h1v1h-1zM14 16h2v1h-2zM20 16h2v1h-2zM24 16h1v1h-1zM26 16h1v1h-1zM28 16h3v1h-3zM32 16h2v1h-2zM36 16h1v1h-1zM0 17h1v1h-1zM2 17h2v1h-2zM5 17h1v1h-1zM9 17h2v1h-2zM13 17h3v1h-3zM18 17h2v1h-2zM21 17h3v1h-3zM25 17h2v1h-2zM28 17h1v1h-1zM30 17h1v1h-1zM32 17h2v1h-2zM35 17h1v1h-1zM37 17h1v1h-1zM39 17h1v1h-1zM1 18h2v1h-2zM4 18h1v1h-1zM6 18h1v1h-1zM8 18h2v1h-2zM11 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM22 18h2v1h-2zM27 18h1v1h-1zM31 18h3v1h-3zM35 18h3v1h-3zM2 19h1v1h-1zM4 19h1v1h-1zM8 19h1v1h-1zM12 19h1v1h-1zM17 19h5v1h-5zM24 19h1v1h-1zM26 19h1v1h-1zM28 19h1v1h-1zM30 19h2v1h-2zM35 19h1v1h-1zM37 19h3v1h-3zM0 20h1v1h-1zM3 20h2v1h-2zM6 20h3v1h-3zM13 20h4v1h-4zM23 20h3v1h-3zM27 20h3v1h-3zM31 20h1v1h-1zM33 20h3v1h-3zM37 20h1v1h-1zM40 20h1v1h-1zM0 21h2v1h-2zM3 21h1v1h-1zM5 21h1v1h-1zM8 21h1v1h-1zM10 21h1v1h-1zM15 21h1v1h-1zM17 21h1v1h-1zM19 21h2v1h-2zM23 21h3v1h-3zM29 21h6v1h-6zM36 21h1v1h-1zM38 21h3v1h-3zM1 22h6v1h-6zM8 22h4v1h-4zM13 22h2v1h-2zM16 22h1v1h-1zM20 22h2v1h-2zM23 22h1v1h-1zM25 22h1v1h-1zM28 22h1v1h-1zM30 22h1v1h-1zM32 22h3v1h-3zM39 22h1v1h-1zM7 23h1v1h-1zM10 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM24 23h3v1h-3zM30 23h2v1h-2zM33 23h1v1h-1zM36 23h3v1h-3zM40 23h1v1h-1zM2 24h1v1h-1zM4 24h3v1h-3zM8 24h5v1h-5zM15 24h1v1h-1zM17 24h1v1h-1zM21 24h2v1h-2zM24 24h1v1h-1zM26 24h4v1h-4zM31 24h2v1h-2zM34 24h2v1h-2zM37 24h2v1h-2zM1 25h1v1h-1zM7 25h1v1h-1zM12 25h2v1h-2zM16 25h1v1h-1zM18 25h2v1h-2zM24 25h1v1h-1zM26 25h7v1h-7zM35 25h6v1h-6zM0 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h2v1h-2zM18 26h2v1h-2zM25 26h2v1h-2zM31 26h1v1h-1zM34 26h1v1h-1zM37 26h1v1h-1zM2 27h2v1h-2zM5 27h1v1h-1zM7 27h1v1h-1zM9 27h2v1h-2zM15 27h2v1h-2zM21 27h2v1h-2zM26 27h1v1h-1zM28 27h1v1h-1zM30 27h1v1h-1zM37 27h1v1h-1zM1 28h4v1h-4zM6 28h8v1h-8zM16 28h1v1h-1zM19 28h4v1h-4zM24 28h2v1h-2zM27 28h2v1h-2zM30 28h2v1h-2zM34 28h1v1h-1zM36 28h2v1h-2zM40 28h1v1h-1zM2 29h1v1h-1zM4 29h2v1h-2zM7 29h1v1h-1zM9 29h4v1h-4zM14 29h3v1h-3zM19 29h4v1h-4zM26 29h4v1h-4zM33 29h1v1h-1zM37 29h1v1h-1zM40 29h1v1h-1zM0 30h1v1h-1zM2 30h2v1h-2zM5 30h3v1h-3zM9 30h1v1h-1zM19 30h1v1h-1zM21 30h2v1h-2zM26 30h2v1h-2zM35 30h3v1h-3zM39 30h1v1h-1zM2 31h1v1h-1zM4 31h1v1h-1zM12 31h1v1h-1zM14 31h1v1h-1zM19 31h1v1h-1zM21 31h1v1h-1zM23 31h1v1h-1zM25 31h2v1h-2zM28 31h1v1h-1zM31 31h1v1h-1zM38 31h2v1h-2zM1 32h4v1h-4zM6 32h1v1h-1zM9 32h6v1h-6zM17 32h1v1h-1zM20 32h1v1h-1zM24 32h1v1h-1zM31 32h8v1h-8zM40 32h1v1h-1zM8 33h5v1h-5zM14 33h4v1h-4zM19 33h4v1h-4zM24 33h2v1h-2zM28 33h1v1h-1zM32 33h1v1h-1zM36 33h2v1h-2zM39 33h2v1h-2zM0 34h7v1h-7zM8 34h1v1h-1zM13 34h2v1h-2zM18 34h1v1h-1zM20 34h1v1h-1zM25 34h1v1h-1zM27 34h3v1h-3zM31 34h2v1h-2zM34 34h1v1h-1zM36 34h1v1h-1zM39 34h1v1h-1zM0 35h1v1h-1zM6 35h1v1h-1zM8 35h1v1h-1zM14 35h2v1h-2zM17 35h1v1h-1zM19 35h1v1h-1zM23 35h1v1h-1zM29 35h2v1h-2zM32 35h1v1h-1zM36 35h2v1h-2zM39 35h1v1h-1zM0 36h1v1h-1zM2 36h3v1h-3zM6 36h1v1h-1zM9 36h1v1h-1zM11 36h3v1h-3zM15 36h2v1h-2zM19 36h3v1h-3zM26 36h2v1h-2zM29 36h2v1h-2zM32 36h5v1h-5zM39 36h1v1h-1zM0 37h1v1h-1zM2 37h3v1h-3zM6 37h1v1h-1zM8 37h3v1h-3zM12 37h1v1h-1zM14 37h4v1h-4zM19 37h1v1h-1zM22 37h1v1h-1zM24 37h1v1h-1zM26 37h6v1h-6zM33 37h1v1h-1zM35 37h2v1h-2zM38 37h3v1h-3zM0 38h1v1h-1zM2 38h3v1h-3zM6 38h1v1h-1zM8 38h1v1h-1zM10 38h1v1h-1zM12 38h6v1h-6zM19 38h4v1h-4zM24 38h1v1h-1zM28 38h1v1h-1zM30 38h1v1h-1zM32 38h1v1h-1zM35 38h1v1h-1zM37 38h2v1h-2zM40 38h1v1h-1zM0 39h1v1h-1zM6 39h1v1h-1zM11 39h3v1h-3zM16 39h2v1h-2zM19 39h1v1h-1zM21 39h4v1h-4zM26 39h3v1h-3zM30 39h3v1h-3zM36 39h1v1h-1zM38 39h2v1h-2zM0 40h7v1h-7zM8 40h2v1h-2zM11 40h1v1h-1zM13 40h1v1h-1zM15 40h1v1h-1zM17 40h2v1h-2zM20 40h4v1h-4zM25 40h1v1h-1zM27 40h1v1h-1zM30 40h4v1h-4zM35 40h1v1h-1zM37 40h1v1h-1zM39 40h1v1h-1z"/></svg>', KEY = 'CLCK CHAT SAMP LEKE Y234 567A BCDE FGHI';
  var CODES = ['K7QM-4XRA', 'P2WD-9HTC', 'M8ZE-3VNB', 'R5YK-7GJL', 'T9CX-2QPF', 'H4NV-8BMD', 'W6GA-5KZR', 'D3LT-6YQE', 'X8FP-4MWH', 'B7RJ-9CKV'];

  var kept = pref('ccMail') || '', who = kept || 'sara@example.test', left = 5, timer = 0, busy = 0;
  var NAMES = ['كلمة المرور', 'إثبات الهوية', 'جهاز موثوق'];
  var P = { email: 'approve', days: 0, device: 'approve' }; try { Object.assign(P, JSON.parse(pref('ccSec') || '{}')); } catch (e) {}
  function masked() { var p = who.split('@'); return '<bdi dir="ltr">' + esc(p[0].slice(0, 2) + '•••@' + (p[1] || '')) + '</bdi>'; }
  function go(s) { if (location.hash.slice(1) === s) paint(); else location.hash = s; }
  /* The button shows that work is under way, and a second press does nothing until the answer comes. */
  function wait(fn) { if (busy) return; var b = $('.ccl-btn.pri'); if (b) { b.classList.add('busy'); b.setAttribute('aria-busy', 'true'); } busy = setTimeout(function () { busy = 0; if (b) { b.classList.remove('busy'); b.removeAttribute('aria-busy'); } fn(); }, 450); }
  function finish() {
    var b = $('.ccl-btn.pri'); if (b) { b.classList.add('done'); b.innerHTML = IC.ok + 'تم التحقق'; }
    steps(4); busy = setTimeout(function () { location.href = 'dashboard.html'; }, 450);
  }
  function steps(n) {
    document.querySelectorAll('.ccl-steps li, .ccl-prog i').forEach(function (e) { var i = Array.prototype.indexOf.call(e.parentNode.children, e) + 1; e.className = i < n ? 'done' : i === n ? 'on' : ''; if (e.tagName === 'LI') { if (i === n) e.setAttribute('aria-current', 'step'); else e.removeAttribute('aria-current'); } });
    if (NAMES[n - 1]) { document.querySelector('.ccl-prog b').textContent = NAMES[n - 1]; document.querySelector('.ccl-prog small').textContent = 'الخطوة ' + n + ' من 3'; }
  }

  function head(t, sub, back) { return (back ? '<button type="button" class="ccl-back" data-go="' + back + '">' + IC.back + 'رجوع</button>' : '') + '<h1 tabindex="-1">' + t + '</h1><p class="ccl-sub">' + sub + '</p>'; }
  function field(id, label, attrs, extra, cls) { return '<div class="ccl-f"><div class="ccl-l"><label for="' + id + '">' + label + '</label>' + (extra || '') + '</div><span class="ccl-in ' + (cls || '') + '"><input id="' + id + '" ' + attrs + ' aria-describedby="' + id + '-e">' + (cls === 'pw' ? '<button type="button" class="ccl-ib" data-eye aria-label="إظهار كلمة المرور" aria-pressed="false">' + IC.eye + '</button>' : '') + '</span><p class="ccl-err" id="' + id + '-e" role="alert" hidden></p></div>'; }
  /* One real field under six drawn cells, so pasting, autofill and screen readers keep working. */
  function code(label) { return field('code', label, 'class="code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6"', '', 'otp').replace('</span><p', '<span class="cells" dir="ltr" aria-hidden="true">' + new Array(7).join('<i></i>') + '</span></span><p'); }
  function cells() { var c = box.querySelectorAll('.cells i'), v = c.length ? $('#code').value : ''; c.forEach(function (e, i) { e.textContent = v[i] || ''; e.className = i === Math.min(v.length, 5) ? 'at' : ''; }); }
  function me() { return '<div class="ccl-me"><i aria-hidden="true">' + esc(who[0].toUpperCase()) + '</i><bdi dir="ltr">' + esc(who) + '</bdi><button type="button" class="ccl-a" data-go="signin">تغيير الحساب</button></div>'; }
  function go1(t) { return '<button class="ccl-btn pri">' + t + '</button>'; }
  function trust() { return P.days ? '<label class="ccl-ck"><input type="checkbox" id="trust"><span>عدم طلب الرمز على هذا الجهاز لمدة ' + P.days + ' ' + (P.days > 10 ? 'يوماً' : 'أيام') + '</span></label>' : ''; }
  var other = '<div class="ccl-row"><button type="button" class="ccl-a" data-go="methods">طريقة تحقق أخرى</button></div>';

  var S = {
    signin: [1, function () { return head('تسجيل الدخول', 'أدخل بريدك وكلمة المرور، ثم أكّد هويتك.') + '<form novalidate>' + field('email', 'البريد الإلكتروني', 'type="email" dir="ltr" autocomplete="username" placeholder="name@company.com" value="' + esc(kept) + '"') + field('pw', 'كلمة المرور', 'type="password" autocomplete="current-password"', '', 'pw') + '<p class="ccl-hint" data-hint role="status"></p><div class="ccl-opt"><label class="ccl-ck"><input type="checkbox" id="keep"' + (kept ? ' checked' : '') + '><span>تذكّر بريدي</span></label><button type="button" class="ccl-a" data-go="forgot">نسيت كلمة المرور؟</button></div>' + go1('متابعة') + '</form><div class="ccl-or">أو</div><button type="button" class="ccl-btn" data-go="passkey">' + IC.key + 'الدخول بمفتاح المرور</button><p class="ccl-end">ليس لديك حساب؟ <a class="ccl-a" href="#signin">ابدأ تجربتك المجانية لمدة 7 أيام</a></p>'; }],
    app: [2, function () { return head('رمز التحقق', 'افتح Google Authenticator أو تطبيق المصادقة لديك، واكتب الرمز الظاهر لحساب ClickChat.') + me() + '<form novalidate>' + code('الرمز المكوّن من 6 أرقام') + trust() + go1('تأكيد الدخول') + '</form>' + other; }],
    email: [2, function () { return head('رمز من بريدك', 'أرسلنا رمزاً إلى ' + masked() + '، وهو صالح لمدة 10 دقائق.' + (P.email === 'approve' ? ' يلزم بعده موافقة المشرف.' : ''), 'methods') + '<form novalidate>' + code('الرمز المكوّن من 6 أرقام') + go1('تأكيد الدخول') + '</form><div class="ccl-row"><button type="button" class="ccl-a" data-again disabled></button><button type="button" class="ccl-a" data-go="methods">طريقة تحقق أخرى</button></div>'; }],
    methods: [2, function () { return head('طريقة التحقق', 'اختر ما يتوفر لديك الآن.', 'app') + '<div class="ccl-pick">' + [['passkey', IC.key, 'مفتاح المرور', 'بصمة الجهاز أو الوجه أو رمز القفل'], ['app', IC.phone, 'تطبيق المصادقة', 'Google Authenticator أو ما يماثله'], ['email', IC.mail, 'رمز من البريد الإلكتروني', P.email === 'approve' ? 'تلزم بعده موافقة المشرف' : masked()], ['recovery', IC.file, 'رمز استرداد', 'أحد الرموز التي حفظتها عند التفعيل']].filter(function (m) { return m[0] !== 'email' || P.email !== 'off'; }).map(function (m) { return '<button type="button" data-go="' + m[0] + '">' + m[1] + '<span><b>' + m[2] + '</b><small>' + m[3] + '</small></span></button>'; }).join('') + '</div><p class="ccl-end">لا يتوفر لديك أي منها؟ اطلب من مشرف الحساب إعادة ضبط التحقق.</p>'; }],
    recovery: [2, function () { return head('رمز الاسترداد', 'اكتب أحد الرموز التي حفظتها عند التفعيل. يعمل كل رمز مرة واحدة.', 'methods') + '<form novalidate>' + field('code', 'رمز الاسترداد', 'class="code rec" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="XXXX-XXXX"') + go1('تأكيد الدخول') + '</form>' + other; }],
    passkey: [2, function () { return head('مفتاح المرور', 'أكّد ببصمتك أو وجهك أو رمز قفل الجهاز في النافذة التي يعرضها المتصفح.', 'signin') + '<button type="button" class="ccl-btn pri" data-done>' + IC.key + 'المتابعة بمفتاح المرور</button>' + other; }],
    device: [3, function () { return head('بانتظار موافقة المشرف', 'أُرسل طلب الدخول إلى مشرف الحساب. أبلغه بهذا الرقم ليوافق، وأبقِ الصفحة مفتوحة.') + '<div class="ccl-num"><b>47</b><small>Chrome على Windows · الرياض</small></div><p class="ccl-sub" role="status">ينتهي الطلب خلال <b data-left dir="ltr">10:00</b></p><button type="button" class="ccl-btn" data-go="signin">إلغاء الطلب</button>'; }],
    setup: [2, function () { return head('تفعيل التحقق بخطوتين', 'تشترطه شركتك قبل أول دخول، ولا يستغرق أكثر من دقيقة.') + '<form novalidate><div class="ccl-qr"><div class="q">' + QR + '</div><div><p>امسح الرمز بتطبيق Google Authenticator أو ما يماثله، أو أدخل المفتاح يدوياً:</p><p class="m">ثبّت Google Authenticator أو ما يماثله على هذا الهاتف، ثم أضف حسابك إليه بالزر أو بالمفتاح:</p><a class="ccl-btn m" href="otpauth://totp/ClickChat:' + encodeURIComponent(who) + '?secret=' + KEY.replace(/ /g, '') + '&amp;issuer=ClickChat">' + IC.phone + 'فتح تطبيق المصادقة</a><code dir="ltr">' + KEY + '</code><button type="button" class="ccl-a" data-copy="key">نسخ المفتاح</button></div></div>' + code('الرمز الظاهر في التطبيق') + go1('تأكيد التفعيل') + '</form>'; }],
    codes: [2, function () { return head('رموز الاسترداد', 'تدخل بها إذا فقدت هاتفك. احفظها خارج الهاتف، فلن تظهر مرة أخرى.') + '<form novalidate><ul class="ccl-codes" dir="ltr">' + CODES.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul><div class="ccl-two"><button type="button" class="ccl-btn" data-copy>نسخ</button><button type="button" class="ccl-btn" data-save>تنزيل ملف</button></div><label class="ccl-ck"><input type="checkbox" id="kept"><span>حفظت الرموز في مكان آمن</span></label><button class="ccl-btn pri" disabled>الدخول إلى ClickChat</button></form>'; }],
    forgot: [1, function () { return head('استعادة كلمة المرور', 'اكتب بريدك لنرسل إليه رابط التعيين.', 'signin') + '<form novalidate>' + field('email', 'البريد الإلكتروني', 'type="email" dir="ltr" autocomplete="username" placeholder="name@company.com"') + go1('إرسال الرابط') + '</form>'; }],
    sent: [1, function () { return head('راجع بريدك', 'إذا كان ' + masked() + ' مسجلاً لدينا فسيصلك رابط صالح لمدة 30 دقيقة، ويعمل مرة واحدة.', 'signin') + '<button type="button" class="ccl-btn" data-go="forgot">استخدام بريد آخر</button>'; }],
    reset: [1, function () { return head('كلمة مرور جديدة', 'بعد الحفظ تنتهي جلساتك على كل الأجهزة، ويبقى التحقق بخطوتين مطلوباً.') + '<form novalidate>' + field('new', 'كلمة المرور الجديدة', 'type="password" autocomplete="new-password"', '', 'pw') + '<ul class="ccl-rules"><li data-r="len">' + IC.ok + '12 خانة على الأقل</li><li data-r="mail">' + IC.ok + 'لا تحتوي على اسمك أو بريدك</li></ul>' + go1('حفظ كلمة المرور') + '</form>'; }],
    locked: [1, function () { return head('تم إيقاف المحاولات مؤقتاً', 'تكرر إدخال رمز غير صحيح. أبلغنا صاحب الحساب والمشرف، ويمكنك المحاولة مجدداً خلال <b data-left dir="ltr">15:00</b>') + '<button type="button" class="ccl-btn" data-go="signin">العودة إلى تسجيل الدخول</button><p class="ccl-end">لم تكن أنت؟ <button type="button" class="ccl-a" data-go="forgot">غيّر كلمة المرور</button></p>'; }]
  };

  function count(el, s, each, end) { clearInterval(timer); var until = Date.now() + s * 1000; function t() { var n = Math.max(0, Math.round((until - Date.now()) / 1000)); each(el, n); if (!n) { clearInterval(timer); if (end) end(); } } t(); timer = setInterval(t, 1000); }
  function mmss(el, n) { el.textContent = Math.floor(n / 60) + ':' + ('0' + n % 60).slice(-2); }
  function again() { var b = $('[data-again]'); if (b) count(b, 60, function (e, n) { e.disabled = n > 0; e.textContent = n ? 'إعادة الإرسال بعد ' + n + ' ث' : 'إعادة إرسال الرمز'; }); }
  function fail(id, t) { var i = $('#' + id), e = $('#' + id + '-e'); e.textContent = t; e.hidden = !t; i.classList.toggle('bad', !!t); i.setAttribute('aria-invalid', String(!!t)); if (t) i.focus(); return !t; }
  function strong(v) { var n = who.split('@')[0].toLowerCase(); return { len: v.length >= 12, mail: !!v && v.toLowerCase().indexOf(n) === -1 }; }
  function at() { var s = location.hash.slice(1); return S[s] && !(s === 'email' && P.email === 'off') ? s : 'signin'; }

  function paint(first) {
    var s = at(); clearInterval(timer); clearTimeout(busy); busy = 0;
    if (s === 'signin') left = 5;
    box.innerHTML = S[s][1](); box.setAttribute('data-s', s);
    steps(S[s][0]); cells(); document.querySelector('.ccl-prog').hidden = /forgot|sent|reset|locked/.test(s);
    var pre = document.querySelector('#ccl-pre'); if (pre) pre.value = s;
    var l = $('[data-left]'); if (l) count(l, s === 'device' ? 600 : 900, mmss, function () { go('signin'); });
    again();
    if (first !== true) { var f = (s === 'signin' && kept && $('#pw')) || $('form input:not([type="checkbox"])') || $('h1'); f.focus(); }
  }

  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) go(b.dataset.go);
    else if ('eye' in b.dataset) { var i = b.parentNode.querySelector('input'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'); }
    else if ('done' in b.dataset) wait(finish);
    else if ('again' in b.dataset) again();
    else if ('copy' in b.dataset) { var ok = function () { b.textContent = 'تم النسخ'; }, no = function () { b.textContent = 'تعذّر النسخ'; }; if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy === 'key' ? KEY.replace(/ /g, '') : CODES.join('\n')).then(ok, no); else no(); }
    else if ('save' in b.dataset) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([CODES.join('\n')], { type: 'text/plain' })); a.download = 'clickchat-recovery-codes.txt'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }
  });
  box.addEventListener('input', function (e) {
    var i = e.target, s = at();
    if (i.id === 'kept') { $('.ccl-btn.pri').disabled = !i.checked; return; }
    if (i.type === 'checkbox') return;
    if (i.id === 'code') {
      var v = i.value.replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; });
      i.value = s === 'recovery' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8).replace(/^(.{4})(.+)/, '$1-$2') : v.replace(/\D/g, '').slice(0, 6);
    }
    if (i.id === 'code') cells();
    if (i.id === 'new') { var r = strong(i.value); box.querySelectorAll('[data-r]').forEach(function (li) { li.classList.toggle('ok', r[li.dataset.r]); }); }
    if (i.classList.contains('bad')) fail(i.id, '');
    if (i.id === 'code' && s !== 'recovery' && i.value.length === 6) check();
  });
  /* The two usual reasons a correct password is refused. */
  function hint(e) {
    var h = $('[data-hint]'), i = e.target; if (!h || i.id !== 'pw') return;
    var caps = e.getModifierState && e.getModifierState('CapsLock'), t = /[\u0600-\u06FF]/.test(i.value) ? 'لوحة المفاتيح على اللغة العربية.' : caps ? 'مفتاح Caps Lock مفعّل.' : '';
    if (h.textContent !== t) h.textContent = t;
  }
  box.addEventListener('keyup', hint); box.addEventListener('input', function (e) { if (/[\u0600-\u06FF]/.test(e.target.value)) hint(e); });
  /* The caret always stays after the last digit, where the marked cell is. */
  ['focusin', 'click', 'keyup'].forEach(function (n) { box.addEventListener(n, function (e) { var i = e.target; if (i.id === 'code' && i.closest('.otp') && i.selectionStart === i.selectionEnd) i.setSelectionRange(i.value.length, i.value.length); }); });
  function check() {
    var s = at(), v = $('#code').value, rec = s === 'recovery';
    if (v.length < (rec ? 9 : 6)) return fail('code', rec ? 'الرمز غير مكتمل، وهو مكوّن من 8 خانات.' : 'اكتب الأرقام الستة كاملة.');
    wait(function () { answer(s, v); });
  }
  function answer(s, v) {
    if (v === '000000' || v === '0000-0000') {
      if (--left <= 0) return go('locked');
      $('#code').value = ''; cells();
      return fail('code', 'الرمز غير صحيح. المحاولات المتبقية: ' + left);
    }
    if (s === 'setup') return go('codes');
    if (s === 'email' && P.email === 'approve') return go('device');
    finish();
  }
  box.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return; var s = at();
    if (s === 'signin' || s === 'forgot') {
      var m = $('#email').value.trim(), p = $('#pw');
      if (!/^\S+@\S+\.\S+$/.test(m)) return fail('email', 'اكتب بريداً إلكترونياً صحيحاً.');
      if (p && !p.value) return fail('pw', 'اكتب كلمة المرور.');
      who = m; if (p) { kept = $('#keep').checked ? m : ''; pref('ccMail', kept); }
      wait(function () { go(p ? 'app' : 'sent'); });
    } else if (s === 'codes') { if ($('#kept').checked) wait(finish); }
    else if (s === 'reset') { var r = strong($('#new').value); if (!r.len) return fail('new', 'كلمة المرور أقصر من 12 خانة.'); if (!r.mail) return fail('new', 'لا تستخدم اسمك أو بريدك في كلمة المرور.'); wait(function () { go('signin'); }); }
    else check();
  });
  /* The supervisor's answer, from the security page open in another tab. */
  window.addEventListener('storage', function (e) { if (e.key !== 'ccDevAnswer' || at() !== 'device' || !e.newValue) return; if (e.newValue.indexOf('ok') === 0) finish(); else go('signin'); });
  window.addEventListener('hashchange', paint);

  var night = window.matchMedia('(prefers-color-scheme: dark)'), theme = ask.get('theme') || pref('ccTheme') || 'light', lang = ask.get('lang') || pref('ccLang') || 'ar';
  function dark() { root.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && night.matches)); document.querySelector('meta[name="theme-color"]').content = root.classList.contains('dark') ? '#101F3C' : '#E8EEF6'; }
  dark(); night.addEventListener('change', dark);
  document.querySelector('[data-theme-b]').addEventListener('click', function () { theme = root.classList.contains('dark') ? 'light' : 'dark'; pref('ccTheme', theme); dark(); });
  var ls = document.querySelector('#ccl-lang'); ls.innerHTML = lang === 'en' ? '<bdi>العربية</bdi>' : 'English'; ls.lang = lang === 'en' ? 'ar' : 'en';
  ls.addEventListener('click', function () { pref('ccLang', lang === 'en' ? 'ar' : 'en'); ask.delete('lang'); var q = ask.toString(); if (location.search === (q ? '?' + q : '')) location.reload(); else location.search = q; });
  document.querySelector('#ccl-pre').addEventListener('change', function () { go(this.value); });
  paint(true);
  if (lang === 'en') { var en = document.createElement('script'); en.src = 'assets/cc-en.js'; document.head.appendChild(en); }
})();
