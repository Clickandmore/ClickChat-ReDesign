/* ai.html (how the AI parts are linked) and ai__providers.html (providers and who does each job).
   Both save at once, like the app's own pages. Shared store and rules: cc-ai.js. */
(function () {
  'use strict';
  var root = document.querySelector('[data-cca]'), A = window.CCA, V = window.CCV;
  if (!root || !A) return;
  var S = A.load(), I = A.icon, card = A.card, page = root.getAttribute('data-cca');
  function keep(m) { A.save(S); draw(); if (m) A.toast(m); }

  /* ------------------------------------------------------------------ providers */
  function provider(p, i) {
    var v = A.PROV[p], n = S.prov[p], st = !n.key ? '' : n.on ? '<span class="cca-st ok">يعمل</span>' : '<span class="cca-st">متوقف</span>';
    return '<li class="cca-p">' + A.logo(p) + '<div class="cca-p-t"><b>' + v.t + ' <small>' + v.by + '</small>' + st + '</b><p>' + (n.key ? 'النموذج: ' + A.ltr(n.model || v.def) : v.d) + '</p></div><div class="cca-p-a">' +
      (n.key ? '<label class="ccw-sw"><input type="checkbox" role="switch" data-on="' + p + '" aria-label="تشغيل ' + v.t + '"' + (n.on ? ' checked' : '') + '><i></i></label><button type="button" class="ccw-ib" data-mv="-1" data-p="' + p + '" aria-label="تقديم ' + v.t + '" title="تقديم"' + (i ? '' : ' disabled') + '>' + I('up') + '</button><button type="button" class="ccw-ib" data-mv="1" data-p="' + p + '" aria-label="تأخير ' + v.t + '" title="تأخير"' + (S.order[i + 1] && S.prov[S.order[i + 1]].key ? '' : ' disabled') + '>' + I('down') + '</button><button type="button" class="ccw-btn" data-link="' + p + '">إعداد</button>'
        : '<button type="button" class="ccw-btn" data-link="' + p + '">' + I('key') + 'ربط</button>') + '</div></li>';
  }
  function jobRow(j) {
    var c = A.chain(S, j.id), list = '<option value="">تلقائي</option>' + j.can.map(function (p) {
      var on = A.usable(S, p);
      return '<optgroup label="' + A.PROV[p].t + (on ? '' : S.prov[p].key ? ' (متوقف)' : ' (غير مربوط)') + '">' + A.opts(A.models(j, p).map(function (m) { return [p + '|' + m[0], m[0] + (m[1] ? ' (' + m[1] + ')' : ''), !on]; }), S.jobs[j.id]) + '</optgroup>';
    }).join('');
    return '<div class="cca-j"><div><b>' + j.t + '</b><small>' + j.d + '</small></div><select class="ccw-in" data-job="' + j.id + '" aria-label="من يتولى ' + j.t + '">' + list + '</select><p>' + (!c[0] ? 'متوقفة حتى تربط ChatGPT<small>تعمل بمفتاح شركتكم فقط</small>' : A.who(c[0])) + (c[1] ? '<small>البديل: ' + A.PROV[c[1].p].t + '</small>' : '') + '</p></div>';
  }
  function providers() {
    var own = A.own(S), c = A.chain(S, 'chat'), any = S.order.some(function (p) { return S.prov[p].key; });
    var order = S.order.filter(function (p) { return S.prov[p].key; }).concat(S.order.filter(function (p) { return !S.prov[p].key; }));
    S.order = order;
    function jobs(g) { return A.JOBS.filter(function (j) { return j.g === g; }).map(jobRow).join(''); }
    return '<div class="ccw-top"><nav class="ccw-crumb" aria-label="مسار التنقل"><a href="ai.html">الذكاء الاصطناعي</a><span>›</span><b>مزوّدو الذكاء</b></nav><a class="ccw-btn" href="reports__ai.html">الاستهلاك والتكلفة</a></div>' +
      '<section class="cca-now">' + A.logo(c[0].p) + '<div><small>يرد على العملاء الآن</small><p>' + A.who(c[0]) + '</p></div><div><small>إذا تعطل</small><p>' + (c[1] ? A.who(c[1]) : 'تنتقل المحادثة إلى موظف') + '</p></div></section>' +
      card('المزوّدون', own.length ? 'يرد الأول، ويتولى التالي تلقائياً إذا تعطل. غيّر الترتيب بالأسهم.' : 'الردود تعمل الآن بمفتاح المنصة ومن رصيد باقتك. اربط حسابك إذا أردت مزوّداً بعينه أو فاتورة مستقلة.',
        '<ol class="cca-ps">' + order.map(provider).join('') + '</ol>' + (any ? '<div class="ccw-mi"><div><b>مفتاح المنصة بديلاً أخيراً</b><small>يرد من رصيد باقتك إذا تعطلت كل مفاتيحك. لا يشمل المكالمة الصوتية المباشرة.</small></div><label class="ccw-sw"><input type="checkbox" role="switch" data-backup aria-label="مفتاح المنصة بديلاً أخيراً"' + (S.backup ? ' checked' : '') + '><i></i></label></div>' : '')) +
      card('من يتولى كل مهمة؟', '«تلقائي» يتبع ترتيب المزوّدين أعلاه. اختر نموذجاً محدداً لمهمة بعينها عند الحاجة.',
        '<p class="ccv-sub">النصوص</p>' + jobs('text') + '<p class="ccv-sub">المعرفة</p>' + jobs('know') + '<p class="ccv-sub">الصوت</p>' + jobs('voice') +
        (own.length === 1 && own[0] === 'anthropic' ? A.note('Claude يتولى النصوص. وتبقى فهرسة المعرفة والرسائل الصوتية على مفتاح المنصة، أو على Gemini وChatGPT عند ربطهما. أما المكالمة المباشرة فتحتاج إلى ربط ChatGPT.') : ''));
  }

  /* ------------------------------------------------------------------ overview */
  function overview() {
    var c = A.chain(S, 'chat'), own = A.own(S), v = V.load(), lv = A.chain(S, 'live')[0], b = S.bots, live = A.CH.filter(function (x) { return S.ch[x[0]].bot && b[S.ch[x[0]].bot].on; });
    var bases = A.BASES.filter(function (x) { return x[0] && Object.keys(b).some(function (k) { return b[k].base === x[0]; }); }).map(function (x) { return x[1]; }), vp = V.active(v) ? [v.places.site.on && 'الموقع', v.places.chat.on && 'الدردشة', v.places.wa.on && 'واتساب'].filter(Boolean) : [];
    function box(href, ic, t, d, ok) { return '<a class="cca-n" href="' + href + '">' + ic + '<span><b>' + t + '</b><small>' + d + '</small></span>' + (ok === undefined ? '' : '<i class="' + (ok ? 'ok' : '') + '" title="' + (ok ? 'يعمل' : 'متوقف') + '"></i>') + '</a>'; }
    function ic(n) { return '<span class="cca-logo">' + I(n) + '</span>'; }
    function col(n, t, d, x) { return '<div class="cca-col"><header><em>' + n + '</em><div><h3>' + t + '</h3><p>' + d + '</p></div></header>' + x + '</div>'; }
    var M = { text: 'الردود والتلخيص', voice: 'المكالمات الصوتية' };
    return '<header class="cca-head"><h1>الذكاء الاصطناعي</h1><p>كيف يترابط كل شيء، ومن يرد على عملائك. اضغط أي جزء لإعداده.</p></header>' +
      '<section class="cca-map">' +
        col(1, 'المزوّد', 'العقل الذي يفهم ويكتب', box('ai__providers.html', A.logo(c[0].p), A.PROV[c[0].p].t, M.text + (own.length ? '' : '، بمفتاح المنصة'), true) + (c[1] ? box('ai__providers.html', A.logo(c[1].p), A.PROV[c[1].p].t, 'البديل عند التعطل', true) : '') + (!lv ? box('ai__providers.html', A.logo('openai'), 'ChatGPT', 'المكالمات الصوتية: يلزم ربط مفتاحكم', false) : lv.p !== c[0].p ? box('ai__providers.html', A.logo(lv.p), A.PROV[lv.p].t, M.voice, v.on) : '') + '<a class="ccw-lnk" href="ai__providers.html">ربط Gemini أو ChatGPT أو Claude</a>') +
        col(2, 'المعلومات', 'ما يجيب منه، ولا يخترع غيره', box('ai__knowledge-bases.html', ic('book'), 'قاعدة المعرفة', bases.join('، ') || 'لم تُربط بعد', !!bases.length) + box('ai__chat.html#know', ic('erp'), 'ClickERP', 'العقود والمبالغ والسير الذاتية', true)) +
        col(3, 'المساعد', 'الشخصية والصلاحيات', box('ai__chat.html', ic('bot'), 'مساعد الدردشة', 'يرد كتابةً', live.length > 0) + box('ai__voice.html', ic('voice'), 'المساعد الصوتي', V.ready() ? 'يتحدث مع العميل' : 'بانتظار ربط مزوّد الصوت', V.active(v)) + box('inbox.html', ic('user'), 'مساعدة الموظف', 'يقترح الرد ولا يرسله', true)) +
        col(4, 'أين يعمل', 'القنوات التي يراه فيها العميل', box('ai__chat.html#channels', ic('wa'), 'كتابةً', live.length ? live.map(function (x) { return x[1]; }).join('، ') : 'لا توجد قنوات', live.length > 0) + box('ai__voice.html', ic('globe'), 'صوتاً', vp.join('، ') || 'لا توجد قنوات', !!vp.length)) +
      '</section>' +
      card('من يرد على كل قناة؟', 'القناة التي لا روبوت لها لا يصلها أي رد من المساعد.', table(S, b)) +
      card('ترتيب الرد على رسالة العميل', 'أول خطوة ترد تُنهي المعالجة، فلا يصل العميل ردان. والمحادثة المسندة إلى موظف لا يرد فيها أحد غيره.',
        '<ol class="cca-steps"><li><b>الأتمتة</b><span>إذا بدأ سيناريو بكلمة مفتاحية أو كان ينتظر رد العميل.</span><a href="automations.html">فتح</a></li><li><b>الردود التلقائية الثابتة</b><span>الترحيب والغياب وخارج أوقات العمل.</span><a href="whatsapp__auto-replies.html">فتح</a></li><li><b>طلب موظف</b><span>إذا طلب العميل موظفاً توقف الرد الآلي وانتقلت المحادثة.</span></li><li><b>مساعد الدردشة</b><span>يجيب عن بقية الرسائل من المعلومات المتاحة له.</span><a href="ai__chat.html">فتح</a></li></ol>');
  }
  function table(s, b) {
    return A.CH.map(function (x) {
      var c = s.ch[x[0]];
      return '<div class="cca-c"><div><b>' + x[1] + '</b><small>' + x[2] + '</small></div><select class="ccw-in" data-ch="' + x[0] + '" data-f="bot" aria-label="روبوت ' + x[1] + '"><option value="">بدون روبوت</option>' + A.opts(Object.keys(b).map(function (k) { return [k, b[k].name]; }), c.bot) + '</select>' +
        '<select class="ccw-in" data-ch="' + x[0] + '" data-f="when" aria-label="متى يرد على ' + x[1] + '"' + (c.bot ? '' : ' disabled') + '>' + A.opts(A.WHEN, c.when) + '</select></div>';
    }).join('');
  }

  function draw() {
    var a = document.activeElement, sel = a && root.contains(a) && ['data-job', 'data-on', 'data-link', 'data-ch'].map(function (k) { return a.hasAttribute(k) && '[' + k + '="' + a.getAttribute(k) + '"]' + (k === 'data-ch' ? '[data-f="' + a.getAttribute('data-f') + '"]' : ''); }).filter(Boolean)[0];
    if (a && a.hasAttribute && a.hasAttribute('data-mv')) sel = '[data-link="' + a.getAttribute('data-p') + '"]';
    var t = root.querySelector('.cca-toast'); root.innerHTML = page === 'providers' ? providers() : overview(); if (t) root.appendChild(t);
    var n = sel && root.querySelector(sel); if (n) n.focus({ preventScroll: true });
  }
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.closest('dialog')) return;
    if (t.hasAttribute('data-on')) { var p = t.getAttribute('data-on'); S.prov[p].on = t.checked; keep(t.checked ? 'شُغّل ' + A.PROV[p].t : 'أُوقف ' + A.PROV[p].t); }
    else if (t.hasAttribute('data-backup')) { S.backup = t.checked; keep('حُفظ التغيير'); }
    else if (t.hasAttribute('data-job')) { S.jobs[t.getAttribute('data-job')] = t.value; keep('حُفظ التغيير'); }
    else if (t.hasAttribute('data-ch')) { S.ch[t.getAttribute('data-ch')][t.getAttribute('data-f')] = t.value; keep('حُفظ التغيير'); }
  });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t || t.closest('dialog')) return;
    if (t.hasAttribute('data-link')) { var p = t.getAttribute('data-link'); A.connect(S, p, function (m) { if (!S.prov[p].key) { S.order.push(S.order.splice(S.order.indexOf(p), 1)[0]); } keep(m); var n = root.querySelector('[data-link="' + p + '"]'); if (n) n.focus(); }); }
    else if (t.hasAttribute('data-mv')) { var o = S.order, i = o.indexOf(t.getAttribute('data-p')), j = i + +t.getAttribute('data-mv'); if (o[j]) { var x = o[i]; o[i] = o[j]; o[j] = x; keep('تغيّر الترتيب'); } }
  });
  draw();
})();
