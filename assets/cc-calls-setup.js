/* Contact center: the setup page (telephony__center.html, and its extensions / dev tabs).

   «الربط»: a six-step wizard to connect a PBX (model → key & template → API or Archive → extensions →
   call cycle → test call), or, once connected, the connection overview with what works on this model.
   «دورة المكالمة»: what happens after every call, drawn as lanes (answered · missed · after hours ·
   outgoing); each step opens its settings beside the lanes, and «معاينة الدورة» plays a scenario
   with the current settings. Then extensions, sync & recordings, alerts & reports, the connection log
   and the developer tools. Everything saves to localStorage at once. */
(function () {
  'use strict';
  const C = window.CCC;
  if (!C || !C.ui) return;
  const { S, EMPLOYEES, USERS, QUEUES, MODELS, FEATURES, ERRCODES, calls, MIN, DAY } = C;
  const u = C.ui;
  const { I, esc, toast, modal, closeModal, confirmBox } = u;
  const ACT = C.ACT, IN = C.IN;

  const TABS = [
    ['connect', 'الربط', 'plug-zap', 'السنترال والمفتاح والـ API'],
    ['cycle', 'دورة المكالمة', 'workflow', 'ما يحدث بعد كل مكالمة'],
    ['extensions', 'التحويلات', 'headset', 'ربط كل تحويلة بموظف'],
    ['sync', 'المزامنة والتسجيلات', 'refresh-cw', 'سجل المكالمات والتسجيلات والأحداث الحية'],
    ['alerts', 'التنبيهات والتقارير', 'bell', 'التقرير الأسبوعي والتنبيهات'],
    ['log', 'سجل الربط', 'list-checks', 'آخر 50 طلباً'],
    ['dev', 'أدوات المطور', 'terminal', 'فحص الربط واختباره']
  ];
  const root = document.querySelector('[data-ccc]');
  const SUB = root.getAttribute('data-ccc').split(':')[1];
  let tab = (location.hash.slice(1) && TABS.some(t => t[0] === location.hash.slice(1))) ? location.hash.slice(1) : SUB || 'connect';
  let node = null;       // the open step of the call cycle
  let savedAt = 0;

  const save = () => { C.saveSettings(); savedAt = Date.now(); };
  const get = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  function set(path, v) { const ks = path.split('.'); const last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; save(); }

  /* ------------------------------------------------------------------ small controls */

  const tog = (path, label, hint, dis) => '<label class="ccc-tog' + (dis ? ' dis' : '') + '"><input type="checkbox" data-in="set" data-k="' + path + '"' + (get(path) ? ' checked' : '') + (dis ? ' disabled' : '') + '><i></i><span><b>' + label + '</b>' + (hint ? '<small>' + hint + '</small>' : '') + '</span></label>';
  const field = (label, ctl, hint) => '<label class="ccc-f">' + label + ctl + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  const inp = (path, attrs) => '<input class="ccc-in" data-in="set" data-k="' + path + '" value="' + esc(get(path)) + '"' + (attrs || '') + '>';
  const numIn = (path, unit, min, max) => '<span class="ccc-unit"><input class="ccc-in" type="number" min="' + (min || 0) + '" max="' + (max || 9999) + '" data-in="set" data-num="1" data-k="' + path + '" value="' + esc(get(path)) + '"><em>' + unit + '</em></span>';
  const sel = (path, opts) => '<select class="ccc-sel" data-in="set" data-k="' + path + '">' + opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(get(path)) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
  const card = (title, icon, body, extra) => '<section class="ccc-card"><div class="ccc-card-h"><h3>' + I(icon) + title + '</h3>' + (extra || '') + '</div><div class="ccc-card-b">' + body + '</div></section>';
  const note = (text, kind) => '<p class="ccc-note ' + (kind || '') + '">' + I(kind === 'warn' ? 'triangle-alert' : kind === 'err' ? 'circle-alert' : 'info') + '<span>' + text + '</span></p>';
  const copyRow = (label, value, mono) => '<div class="ccc-copy"><span>' + label + '</span><code' + (mono === false ? '' : ' dir="ltr"') + '>' + esc(value) + '</code><button type="button" class="ccc-ib sm" data-act="copy" data-v="' + esc(value) + '" title="نسخ">' + I('copy') + '</button></div>';
  const TEMPLATES = [['missed_call_ar', 'missed_call_ar · نأسف لعدم الرد'], ['after_hours_ar', 'after_hours_ar · خارج أوقات العمل'], ['call_feedback_ar', 'call_feedback_ar · تقييم المكالمة'], ['callback_ar', 'callback_ar · سنعاود الاتصال بك']];
  const ACCOUNTS = [['+966 55 012 3344', '+966 55 012 3344 · كليك آند مور'], ['+966 53 880 1020', '+966 53 880 1020 · الاستقدام']];

  /* ------------------------------------------------------------------ shell */

  function view() {
    const nav = '<nav class="ccc-snav" aria-label="أقسام الإعداد">' + TABS.map(([k, l, ic, d]) => '<button type="button" data-act="st-tab" data-v="' + k + '"' + (tab === k ? ' class="on" aria-current="page"' : '') + '>' + I(ic) + '<span><b>' + l + '</b><small>' + d + '</small></span>'
      + (k === 'extensions' && EMPLOYEES.some(e => !e.user) ? '<em class="ccc-cnt warn">' + EMPLOYEES.filter(e => !e.user).length + '</em>' : '') + '</button>').join('')
      + '<div class="ccc-snav-f"><span class="ccc-saved' + (Date.now() - savedAt < 2500 ? '' : ' idle') + '">' + I('check') + 'تُحفظ التغييرات تلقائياً</span></div></nav>';
    const body = { connect: tConnect, cycle: tCycle, extensions: tExtensions, sync: tSync, alerts: tAlerts, log: tLog, dev: tDev }[tab]();
    return '<div class="ccc-setup">' + nav + '<div class="ccc-spane">' + body + '</div></div>';
  }

  /* ------------------------------------------------------------------ «الربط»: wizard or overview */

  const STEPS = [['model', 'السنترال'], ['key', 'المفتاح والقالب'], ['api', 'الـ API'], ['ext', 'التحويلات'], ['cycle', 'دورة المكالمة'], ['test', 'التجربة']];
  const W = { key: null, ping: 'idle', apiTest: null, test: null, reading: false };

  function tConnect() { return S.connected && S.wizard.done ? overview() : wizard(); }

  function capTable(highlight) {
    const mk = ['cloud', 'p520', 'p550'];
    return '<div class="ccc-cap"><div class="ccc-cap-r h"><span>الميزة</span>' + mk.map(m => '<span class="' + (m === highlight ? 'on' : '') + '">' + MODELS[m].short + '</span>').join('') + '</div>'
      + FEATURES.map(f => '<div class="ccc-cap-r"><span>' + f.name + '</span>' + mk.map(m => { const [st, how] = f[m]; return '<span class="' + st + (m === highlight ? ' on' : '') + '">' + I(st === 'yes' ? 'circle-check' : st === 'alt' ? 'repeat' : 'circle-x') + '<small>' + how + '</small></span>'; }).join('') + '</div>').join('') + '</div>';
  }

  function wizard() {
    const step = S.wizard.step;
    const st = '<ol class="ccc-steps">' + STEPS.map(([k, l], i) => '<li class="' + (i + 1 < step ? 'done' : i + 1 === step ? 'on' : '') + '"><button type="button" data-act="wz-go" data-v="' + (i + 1) + '"' + (i + 1 > (S.wizard.max || 1) ? ' disabled' : '') + '><i>' + (i + 1 < step ? I('check') : i + 1) + '</i><span>' + (k === 'api' && S.model === 'p520' ? 'الأرشيف' : l) + '</span></button></li>').join('') + '</ol>';
    let b = '';
    const m = MODELS[S.model];
    if (step === 1) {
      b = '<h2>أي سنترال تربطه بكليك شات؟</h2><p class="ccc-lead">اختر الموديل، وسيظهر لك ما يعمل عليه قبل أن تبدأ. يمكنك تغييره لاحقاً.</p>'
        + field('اسم السنترال في كليك شات', inp('pbx.name', ' placeholder="مثال: سنترال المكتب الرئيسي"'))
        + '<div class="ccc-models">' + Object.keys(MODELS).map(k => '<button type="button" class="ccc-model' + (S.model === k ? ' on' : '') + '" data-act="wz-model" data-v="' + k + '"><span class="ccc-model-i">' + I(k === 'cloud' ? 'server' : 'building-2') + '</span><b>' + MODELS[k].name + '</b><small>الإصدار ' + MODELS[k].fw + '</small><em class="' + (MODELS[k].api ? 'ok' : 'warn') + '">' + (MODELS[k].api ? 'مع الـ API' : 'بدون API') + '</em></button>').join('')
        + '<div class="ccc-model soon"><span class="ccc-model-i">' + I('plus') + '</span><b>أنظمة أخرى</b><small>مثل <span dir="ltr">3CX</span> و<span dir="ltr">Grandstream</span></small><em>قريباً</em></div></div>'
        + note(m.note, m.api ? '' : 'warn') + '<h4 class="ccc-h4">ما يعمل على كل موديل</h4>' + capTable(S.model);
    } else if (step === 2) {
      const key = W.key;
      b = '<h2>المفتاح وقالب CRM</h2><p class="ccc-lead">بهما يتصل ياستر بكليك شات عند كل رنين وبعد كل مكالمة: يعرّف المتصل، وينشئ عميلاً للرقم الجديد، ويسجّل المكالمة.</p>'
        + '<div class="ccc-wz2"><div class="ccc-wz-card"><span class="ccc-num-i">1</span><div><b>أنشئ مفتاح الربط</b>'
        + (key ? '<div class="ccc-key"><code dir="ltr">' + key + '</code><button type="button" class="ccc-btn sm" data-act="copy" data-v="' + key + '">' + I('copy') + 'نسخ</button></div>' + note('انسخ المفتاح الآن: لن يظهر مرة أخرى.', 'warn')
          : S.key.tail ? '<p class="ccc-muted">مفتاح ينتهي بـ <code dir="ltr">…' + esc(S.key.tail) + '</code></p><button type="button" class="ccc-btn sm" data-act="wz-key">' + I('key-round') + 'مفتاح جديد</button>'
            : '<button type="button" class="ccc-btn pri" data-act="wz-key">' + I('key-round') + 'إنشاء مفتاح</button>') + '</div></div>'
        + '<div class="ccc-wz-card"><span class="ccc-num-i">2</span><div><b>حمّل قالب ياستر (XML)</b><p class="ccc-muted">نسخة ' + (m.edition === 'cloud' ? 'Cloud (الإصدار 84.23 أو أحدث)' : 'Appliance (الإصدار 37.x)') + '، مختارة حسب الموديل.</p><button type="button" class="ccc-btn" data-act="wz-xml">' + I('download') + 'تحميل القالب</button></div></div></div>'
        + '<div class="ccc-wz-card col"><span class="ccc-num-i">3</span><div><b>في ياستر (' + esc(S.pbx.host) + ')</b><ul class="ccc-checks">'
        + checks(m.edition === 'cloud'
          ? [['c1', 'Integrations ← CRM ← Add Template، وارفع ملف الـ XML.'], ['c2', 'أضف التكامل من القالب، والصق المفتاح في حقل «API key».'], ['c3', 'فعّل Contact Sync وCreate New Contact وCall Journal.'], ['c4', 'اجعل بريد كل تحويلة في ياستر هو بريد الموظف في كليك شات.']]
          : [['c1', 'Integrations ← CRM ← Add Template، وارفع ملف الـ XML.'], ['c2', 'أضف التكامل من القالب، والصق المفتاح في حقل «API key».'], ['c3', 'فعّل Contact Sync مع Always Query CRM، وCreate New Contact وCall Journal.'], ['c4', 'من User Association اربط كل تحويلة بموظفها (القائمة تأتي من كليك شات).'], ['c5', 'فعّل تسجيل المكالمات من Call Features ← Call Recording.']])
        + '</ul></div></div>'
        + '<div class="ccc-wait ' + W.ping + '">' + (W.ping === 'ok' ? I('circle-check') + '<span><b>وصل أول طلب من ياستر.</b>الربط من ياستر إلى كليك شات يعمل.</span>'
          : W.ping === 'busy' ? '<span class="ccc-spin"></span><span><b>جارٍ التحقق…</b></span>'
            : '<span class="ccc-pulse"></span><span><b>بانتظار أول طلب من ياستر</b>بعد حفظ التكامل في ياستر اضغط «تحقق الآن». يجب أن يصل ياستر إلى كليك شات عبر HTTPS.</span><button type="button" class="ccc-btn sm" data-act="wz-ping">' + I('refresh-cw') + 'تحقق الآن</button>') + '</div>';
    } else if (step === 3) {
      b = m.api ? apiForm(true) : archiveForm(true);
    } else if (step === 4) {
      b = '<h2>اربط كل تحويلة بموظفها</h2><p class="ccc-lead">بهذا تُنسب كل مكالمة للموظف الصحيح، وتُسند له تذكرة الفائتة. ' + (m.edition === 'cloud' ? 'يربط كليك شات التحويلة تلقائياً عندما يطابق بريدها بريد موظف.' : 'في Appliance يتم الربط أيضاً من User Association في ياستر.') + '</p>'
        + extTable(true);
    } else if (step === 5) {
      b = '<h2>ماذا يحدث بعد كل مكالمة؟</h2><p class="ccc-lead">اختيارات موصى بها لتبدأ. تستطيع تفصيل كل خطوة لاحقاً من «دورة المكالمة».</p><div class="ccc-quick">'
        + tog('cycle.identify.create', 'إنشاء عميل للأرقام الجديدة', 'بمصدر «مكالمة» لتتابع هؤلاء العملاء المحتملين.')
        + tog('cycle.ticket.on', 'فتح تذكرة متابعة للمكالمة الفائتة', 'تُسند للموظف الذي رنّ هاتفه، وتُغلق تلقائياً عند التواصل معه هاتفياً.')
        + tog('cycle.wa.on', 'رد واتساب على المكالمة الفائتة', 'بعد دقيقة يصل المتصل قالب معتمد، إلا إذا ردّ عليه موظف آخر أو اتُّصل به.')
        + (S.cycle.wa.on ? '<div class="ccc-grid2 ind">' + field('من الرقم', sel('cycle.wa.account', ACCOUNTS)) + field('القالب المعتمد', sel('cycle.wa.template', TEMPLATES)) + '</div>' : '')
        + tog('cycle.answered.ask', 'سؤال الموظف عن نتيجة المكالمة', 'استفسار، طلب عرض سعر، شكوى…')
        + tog('cycle.hours.on', 'معاملة خاصة خارج الدوام', 'قالب مختلف، والمتابعة صباح يوم العمل التالي.')
        + '</div><a class="ccc-lnk" href="#cycle" data-act="st-tab" data-v="cycle">تفصيل الدورة كاملة ' + I('chevron-left') + '</a>';
    } else {
      b = '<h2>جرّب الربط</h2><p class="ccc-lead">اتصل بالخط الرئيسي من جوالك، أو جرّب المسار كاملاً هنا دون السنترال: تمر المكالمة التجريبية بنفس الكود الذي يستقبل تقارير ياستر، ولا يُرسل واتساب.</p>'
        + testCall() ;
    }
    const nav = '<div class="ccc-wz-nav">' + (step > 1 ? '<button type="button" class="ccc-btn" data-act="wz-step" data-v="-1">' + I('chevron-right') + 'السابق</button>' : '<span></span>')
      + (S.connected ? '<button type="button" class="ccc-btn" data-act="wz-cancel">إلغاء</button>' : '')
      + (step < 6 ? '<button type="button" class="ccc-btn pri" data-act="wz-step" data-v="1">' + (step === 3 && !m.api && !S.archive.on ? 'تخطَّ الآن' : 'التالي') + I('chevron-left') + '</button>' : '<button type="button" class="ccc-btn pri" data-act="wz-done">' + I('circle-check') + 'إنهاء الإعداد</button>') + '</div>';
    return '<div class="ccc-wz">' + st + '<div class="ccc-wz-b">' + b + '</div>' + nav + '</div>';
  }

  function checks(list) {
    return list.map(([k, t]) => '<li><label><input type="checkbox" data-in="wz-check" data-k="' + k + '"' + (S.wizard.checks[k] ? ' checked' : '') + '><i>' + I('check') + '</i><span>' + t + '</span></label></li>').join('');
  }

  function apiForm(inWizard) {
    const t = W.apiTest;
    return (inWizard ? '<h2>الـ API: من كليك شات إلى ياستر</h2><p class="ccc-lead">لتشغيل التسجيلات وتفريغها، وسحب سجل المكالمات، والأحداث الحية، والاتصال من الشاشة.</p>' : '')
      + '<ol class="ccc-howto"><li>في ياستر: Integrations ← API ← فعّل الـ API.</li><li>في IP Restriction أضف عنوان سيرفر كليك شات: <code dir="ltr">158.101.247.242</code> <button type="button" class="ccc-ib xs" data-act="copy" data-v="158.101.247.242">' + I('copy') + '</button></li><li>انسخ Client ID وClient Secret والصقهما هنا.</li></ol>'
      + '<div class="ccc-grid3">' + field('عنوان السنترال', '<input class="ccc-in" dir="ltr" data-in="api-f" data-k="host" value="' + esc(S.api.host) + '" placeholder="https://…ras.yeastar.com">')
      + field('Client ID', '<input class="ccc-in" dir="ltr" data-in="api-f" data-k="clientId" value="' + esc(S.api.clientId) + '">')
      + field('Client Secret', '<input class="ccc-in" dir="ltr" type="password" data-in="api-f" data-k="secret" placeholder="' + (S.api.secret ? 'محفوظ: اتركه فارغاً للإبقاء عليه' : '') + '">', 'يُحفظ مشفّراً ولا يظهر مرة أخرى.') + '</div>'
      + '<div class="ccc-row"><button type="button" class="ccc-btn pri" data-act="api-test">' + I('plug-zap') + 'حفظ واختبار</button>' + (S.api.clientId && !inWizard ? '<button type="button" class="ccc-btn" data-act="api-clear">' + I('trash-2') + 'إزالة</button>' : '') + '</div>'
      + (t === 'busy' ? '<div class="ccc-wait busy"><span class="ccc-spin"></span><span><b>جارٍ الاختبار…</b>يطلب كليك شات توكناً ويقرأ معلومات السنترال.</span></div>'
        : t && t.ok ? '<div class="ccc-wait ok">' + I('circle-check') + '<span><b>متصل بالـ API.</b>' + esc(S.pbx.name) + ' · الإصدار ' + esc(S.pbx.fw) + ' · التوقيت ' + esc(S.pbx.tz) + '</span></div>'
          : t ? '<div class="ccc-wait err">' + I('circle-alert') + '<span><b>تعذّر الاتصال (errcode ' + t.code + ')</b>' + ERRCODES[t.code] + '</span></div>' : '')
      + '<details class="ccc-codes"><summary>أرقام الأخطاء الشائعة ومعناها</summary><dl>' + Object.keys(ERRCODES).map(k => '<div><dt dir="ltr">' + k + '</dt><dd>' + ERRCODES[k] + '</dd></div>').join('') + '</dl></details>';
  }

  function archiveForm(inWizard) {
    const a = S.archive;
    return (inWizard ? '<h2>التسجيلات عن طريق الأرشيف</h2><p class="ccc-lead">P520 لا يتيح الـ API، فيرسل السنترال تسجيلاته بنفسه إلى سيرفر كليك شات، ويضع كليك شات كل ملف على مكالمته لتشغيله وتفريغه.</p>' : '')
      + tog('archive.on', 'استقبال التسجيلات من أرشيف السنترال', 'يُفحص كل 5 دقائق. الملف الذي لا يطابق مكالمة ينتظر يومين ثم يُحفظ جانباً.')
      + (a.on ? '<div class="ccc-copies">' + copyRow('السيرفر', a.host) + copyRow('البورت', String(a.port)) + copyRow('اسم المستخدم', a.user) + copyRow('الفولدر', a.folder) + '</div>'
        + '<ol class="ccc-howto"><li>في ياستر: System ← Archive ← Add، والنوع SFTP.</li><li>أدخل البيانات أعلاه، وكلمة المرور التي يعطيك إياها مدير السيرفر عند إنشاء الحساب.</li><li>اختر أرشفة تسجيلات المكالمات بأقصر مدة متاحة (يومياً أو أكثر).</li></ol>'
        + '<div class="ccc-mini3"><div><b>12</b><small>مطابق آخر فحص</small></div><div><b>2</b><small>بانتظار المطابقة</small></div><div><b>' + u.rel(Date.now() - 3 * MIN) + '</b><small>آخر فحص</small></div></div>' : '')
      + (inWizard ? note('تستطيع تخطي هذه الخطوة الآن: تعريف المتصل وتسجيل المكالمات والتذاكر والتقارير تعمل بقالب CRM وحده.') : '');
  }

  function extTable(compact) {
    const unl = EMPLOYEES.filter(e => !e.user);
    const n = calls.filter(c => unl.some(e => e.ext === c.ext)).length;
    return (unl.length ? note(unl.length + ' تحويلة غير مربوطة، وعليها ' + n + ' مكالمة بلا موظف. ربطها يَنسب مكالماتها السابقة أيضاً إلى الموظف.', 'warn') : note('كل التحويلات مربوطة بموظفين.'))
      + '<div class="ccc-row"><button type="button" class="ccc-btn" data-act="ext-read">' + (W.reading ? '<span class="ccc-spin"></span>جارٍ القراءة…' : I('refresh-cw') + 'قراءة من السنترال') + '</button><small class="ccc-muted">آخر قراءة ' + u.rel(Date.now() - 2 * 3600000) + ' · ' + EMPLOYEES.length + ' تحويلات</small></div>'
      + '<div class="ccc-table ext" role="table"><div class="ccc-tr ccc-th" role="row"><span>التحويلة</span><span>الاسم على السنترال</span>' + (compact ? '' : '<span>بريد التحويلة</span>') + '<span>موظف كليك شات</span><span>الحالة</span>' + (compact ? '' : '<span>مكالمات بلا موظف</span>') + '</div>'
      + EMPLOYEES.map(e => {
        const byMail = e.email && USERS.find(x => x.email === e.email);
        const cnt = !e.user ? calls.filter(c => c.ext === e.ext).length : 0;
        return '<div class="ccc-tr" role="row"><span class="n" dir="ltr">' + e.ext + '</span><span dir="ltr" class="ccc-ltr">' + esc(e.pbx) + '</span>' + (compact ? '' : '<span dir="ltr" class="ccc-ltr mut">' + esc(e.email || '—') + '</span>')
          + '<span><select class="ccc-sel" data-in="ext-link" data-ext="' + e.ext + '"><option value="">اختر الموظف…</option>' + USERS.map(x => '<option value="' + x.id + '"' + (e.user === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></span>'
          + '<span>' + (e.user ? '<em class="ccc-st ok">' + (byMail && byMail.id === e.user ? 'مربوطة بالبريد' : 'مربوطة') + '</em>' : '<em class="ccc-st warn">غير مربوطة</em>') + '</span>'
          + (compact ? '' : '<span class="n">' + (cnt || '—') + '</span>') + '</div>';
      }).join('') + '</div>';
  }

  function testCall() {
    const t = W.test || { num: '0551234567', dir: 'in', res: 'missed', ext: '1003', name: '', run: null };
    W.test = t;
    const flow = [
      ['bell', 'الهاتف يرن: ياستر يبحث عن الرقم في كليك شات'],
      ['user-plus', t.name ? 'رقم جديد: يُنشأ عميل باسم «' + esc(t.name) + '»' : 'ليس عميلاً بعد: يظهر الرقم فقط، ويُنشأ عميل بمصدر «مكالمة»'],
      [t.res === 'answered' ? 'phone-call' : 'phone-missed', t.res === 'answered' ? 'ردّ ' + esc(u.emp(t.ext).name) + ' وسُجّلت المكالمة' : 'فائتة: سُجّلت المكالمة'],
      ...(t.res === 'missed' && S.cycle.ticket.on ? [['ticket', 'فُتحت تذكرة متابعة للمسؤول، والموعد خلال ' + S.cycle.ticket.within + ' دقيقة']] : []),
      ...(t.res === 'missed' && S.cycle.wa.on ? [['message-circle', 'رد واتساب: يُتخطى في المكالمة التجريبية']] : []),
      ['circle-check', 'انتهت المكالمة: ظهرت في السجل وفي ملف العميل']
    ];
    return '<div class="ccc-test"><div class="ccc-grid2">' + field('رقم العميل', '<input class="ccc-in" dir="ltr" data-in="tc" data-k="num" value="' + esc(t.num) + '">') + field('اسم المتصل (لرقم جديد)', '<input class="ccc-in" data-in="tc" data-k="name" value="' + esc(t.name) + '">') + '</div>'
      + '<div class="ccc-grid3">' + field('الاتجاه', '<select class="ccc-sel" data-in="tc" data-k="dir"><option value="in"' + (t.dir === 'in' ? ' selected' : '') + '>واردة</option><option value="out"' + (t.dir === 'out' ? ' selected' : '') + '>صادرة</option></select>')
      + field('النتيجة', '<select class="ccc-sel" data-in="tc" data-k="res"><option value="answered"' + (t.res === 'answered' ? ' selected' : '') + '>تم الرد</option><option value="missed"' + (t.res === 'missed' ? ' selected' : '') + '>لم يُرد</option></select>')
      + field('الموظف', '<select class="ccc-sel" data-in="tc" data-k="ext">' + EMPLOYEES.map(e => '<option value="' + e.ext + '"' + (t.ext === e.ext ? ' selected' : '') + '>' + esc(e.user ? e.name : 'التحويلة ' + e.ext + ' (غير مربوطة)') + '</option>').join('') + '</select>') + '</div>'
      + '<button type="button" class="ccc-btn pri" data-act="tc-run"' + (t.run != null && t.run < flow.length ? ' disabled' : '') + '>' + I('phone-call') + 'إجراء مكالمة تجريبية</button>'
      + (t.run != null ? '<ol class="ccc-flow">' + flow.map(([ic, txt], i) => '<li class="' + (i < t.run ? 'done' : i === t.run ? 'now' : '') + '">' + I(ic) + '<span>' + txt + '</span></li>').join('') + '</ol>'
        + (t.run >= flow.length ? '<a class="ccc-btn" href="telephony.html">' + I('external-link') + 'فتح المكالمة في السجل</a>' : '') : '') + '</div>';
  }

  function overview() {
    const m = MODELS[S.model];
    const week = calls.filter(c => c.at > Date.now() - 7 * DAY && c.dir !== 'internal').length;
    const made = C.customers.filter(c => c.fromCall).length;
    return '<div class="ccc-hero"><span class="ccc-hero-i">' + I('building-2') + '</span><div><h2>' + esc(S.pbx.name) + '<em class="ccc-st ok">متصل</em></h2>'
      + '<p dir="ltr" class="ccc-ltr">' + esc(S.pbx.host) + '</p><small>' + m.name + ' · الإصدار ' + esc(S.pbx.fw) + ' · ' + esc(S.pbx.tz) + '</small></div>'
      + '<div class="ccc-hero-a"><button type="button" class="ccc-btn" data-act="wz-restart">' + I('settings') + 'تغيير الموديل أو إعادة الإعداد</button><button type="button" class="ccc-btn danger-o" data-act="disconnect">' + I('unlink') + 'إيقاف الربط</button></div></div>'
      + '<div class="ccc-kpis">' + [['مكالمات آخر 7 أيام', week, 'من الربط'], ['عملاء أنشأتهم المكالمات', made, 'بمصدر «مكالمة»'], ['آخر تقرير من السنترال', u.rel(Date.now() - 2 * MIN), 'قالب CRM'], ['آخر مزامنة', m.api ? u.rel(S.sync.lastRun) : '—', m.api ? 'كل ' + S.sync.every + ' دقائق' : 'غير متاحة على P520']].map(([a, b, c]) => '<div class="ccc-kpi plain"><span>' + a + '</span><b>' + b + '</b><small>' + c + '</small></div>').join('') + '</div>'
      + '<div class="ccc-lanes2"><div class="ccc-way"><div class="ccc-way-h"><span>ياستر</span>' + I('arrow-left') + '<span>كليك شات</span><em class="ccc-st ok">يعمل</em></div><b>قالب CRM</b><p>يتصل السنترال بكليك شات عند كل رنين وبعد كل مكالمة: تعريف المتصل، وإنشاء العملاء، وتسجيل المكالمات.</p>'
      + '<div class="ccc-copies">' + copyRow('المفتاح', '…' + S.key.tail) + '</div><div class="ccc-row"><button type="button" class="ccc-btn sm" data-act="key-rotate">' + I('key-round') + 'مفتاح جديد</button><button type="button" class="ccc-btn sm" data-act="wz-xml">' + I('download') + 'قالب ' + (m.edition === 'cloud' ? 'Cloud' : 'Appliance') + ' (XML)</button></div>'
      + '<details class="ccc-codes"><summary>الروابط (لقالب يدوي)</summary><dl>' + [['اختبار', 'GET /api/pbx/yeastar/ping'], ['بحث برقم', 'GET /api/pbx/yeastar/contacts?phone={{.Phone}}'], ['إنشاء جهة', 'POST /api/pbx/yeastar/contacts'], ['المستخدمون (Appliance)', 'GET /api/pbx/yeastar/users?start=0&limit=50'], ['تسجيل مكالمة', 'POST /api/pbx/yeastar/calls']].map(([a, b]) => '<div><dt>' + a + '</dt><dd dir="ltr"><code>' + esc(b) + '</code></dd></div>').join('') + '</dl><p class="ccc-fine">المصادقة: الهيدر <code dir="ltr">X-Api-Key</code> بالمفتاح.</p></details></div>'
      + '<div class="ccc-way"><div class="ccc-way-h"><span>كليك شات</span>' + I('arrow-left') + '<span>ياستر</span>' + (m.api ? '<em class="ccc-st ' + (S.api.ok ? 'ok">يعمل' : 'err">متوقف') + '</em>' : '<em class="ccc-st warn">غير متاح</em>') + '</div><b>' + (m.api ? 'الـ API' : 'الأرشيف (SFTP)') + '</b>'
      + (m.api ? '<p>لتشغيل التسجيلات وتفريغها، وسحب سجل المكالمات، والأحداث الحية، والاتصال من الشاشة.</p>' + apiForm(false) : '<p>' + m.note + '</p>' + archiveForm(false)) + '</div></div>'
      + card('ما يعمل على ' + m.short, 'list-checks', capTable(S.model), '<a class="ccc-lnk" href="#" data-act="wz-restart">تغيير الموديل</a>');
  }

  /* ------------------------------------------------------------------ «دورة المكالمة» */

  const NODES = {
    start: { icon: 'phone-incoming', title: 'مكالمة واردة', sum: () => 'من الخط الرئيسي أو الطوابير', fixed: true },
    identify: { icon: 'user', title: 'التعرف على المتصل', on: 'cycle.identify.on', sum: () => (S.cycle.identify.pop ? 'يفتح ملفه عند الرنين' : 'دون فتح الملف') + (S.cycle.identify.create ? ' · ينشئ عميلاً للرقم الجديد' : '') },
    hours: { icon: 'clock', title: 'في الدوام؟', on: 'cycle.hours.on', sum: () => (S.cycle.hours.source === 'pbx' ? 'حسب دوام السنترال' : S.cycle.hours.from + ' – ' + S.cycle.hours.to), decision: true },
    answered: { icon: 'phone-call', title: 'تم الرد', fixed: true, lane: true },
    outcome: { icon: 'flag', title: 'نتيجة المكالمة', on: 'cycle.answered.ask', sum: () => (S.cycle.answered.required ? 'مطلوبة' : 'اختيارية') + ' · ' + S.outcomes.length + ' نتائج' },
    closeA: { icon: 'circle-check', title: 'إغلاق المتابعة المفتوحة', on: 'cycle.answered.closeTickets', sum: () => 'تُغلق تذكرة العميل تلقائياً' },
    ai: { icon: 'sparkles', title: 'التفريغ والملخص', on: 'cycle.ai.on', sum: () => (S.cycle.ai.auto ? 'تلقائياً لكل مكالمة مسجّلة' : 'عند الطلب من لوحة المكالمة') },
    survey: { icon: 'message-circle', title: 'تقييم المكالمة', on: 'cycle.survey.on', sum: () => 'واتساب بعد ' + S.cycle.survey.delay + ' دقائق' },
    missed: { icon: 'phone-missed', title: 'فائتة', fixed: true, lane: true },
    wa: { icon: 'message-circle', title: 'رد واتساب', on: 'cycle.wa.on', sum: () => 'بعد ' + S.cycle.wa.delay + ' د · ' + S.cycle.wa.template },
    ticket: { icon: 'ticket', title: 'تذكرة متابعة', on: 'cycle.ticket.on', sum: () => ASSIGN[S.cycle.ticket.assign] + ' · خلال ' + S.cycle.ticket.within + ' د' },
    escalate: { icon: 'triangle-alert', title: 'التصعيد', on: 'cycle.escalate.on', sum: () => 'إن لم يُتصل بعد ' + S.cycle.escalate.after + ' د من الموعد' },
    close: { icon: 'circle-check', title: 'الإغلاق التلقائي', sum: () => [S.cycle.close.phone && 'بمكالمة', S.cycle.close.wa && 'برد واتساب'].filter(Boolean).join(' أو ') || 'يدوياً فقط' },
    after: { icon: 'moon', title: 'خارج الدوام', fixed: true, lane: true },
    waAfter: { icon: 'message-circle', title: 'رد خارج الدوام', on: 'cycle.hours.on', sum: () => S.cycle.hours.template },
    ticketAfter: { icon: 'calendar', title: 'متابعة يوم العمل التالي', on: 'cycle.hours.on', sum: () => 'الموعد ' + S.cycle.hours.due + ' صباحاً' },
    outgoing: { icon: 'phone-outgoing', title: 'مكالمة صادرة', fixed: true, lane: true },
    outcomeOut: { icon: 'flag', title: 'نتيجة المكالمة', on: 'cycle.outgoing.ask', sum: () => 'يسأل الموظف بعد الإنهاء' },
    closeOut: { icon: 'circle-check', title: 'إغلاق المتابعة', on: 'cycle.close.out', sum: () => 'عند الرد على المكالمة' }
  };
  const ASSIGN = { rang: 'لمن رنّ هاتفه', queue: 'بالتناوب على الطابور', fixed: 'لموظف محدد' };
  const LANES = [
    ['answered', ['outcome', 'closeA', 'ai', 'survey'], 'ok'],
    ['missed', ['wa', 'ticket', 'escalate', 'close'], 'miss'],
    ['after', ['waAfter', 'ticketAfter', 'escalate', 'close'], 'night'],
    ['outgoing', ['outcomeOut', 'closeOut'], 'out']
  ];

  function nodeCard(k, extra) {
    const n = NODES[k];
    const on = n.on ? !!get(n.on) : true;
    return '<button type="button" class="ccc-node' + (n.lane ? ' lane' : '') + (n.decision ? ' dec' : '') + (on ? '' : ' off') + (node === k ? ' sel' : '') + (extra ? ' ' + extra : '') + '" data-act="cy-node" data-v="' + k + '"' + (n.fixed ? ' disabled' : '') + '>'
      + '<span class="ccc-node-i">' + I(n.icon) + '</span><span class="ccc-node-b"><b>' + n.title + '</b><small>' + (on ? (n.sum ? n.sum() : '') : 'متوقفة') + '</small></span>'
      + (n.on ? '<i class="ccc-node-st ' + (on ? 'on' : '') + '" title="' + (on ? 'مفعّلة' : 'متوقفة') + '"></i>' : '') + '</button>';
  }

  function tCycle() {
    let flow = '<div class="ccc-cy-start">' + nodeCard('start') + '<span class="ccc-arr">' + I('arrow-left') + '</span>' + nodeCard('identify') + '<span class="ccc-arr">' + I('arrow-left') + '</span>' + nodeCard('hours') + '</div>';
    flow += '<div class="ccc-cy-lanes">' + LANES.map(([lane, steps, cls]) => {
      if (lane === 'after' && !S.cycle.hours.on) return '<div class="ccc-lane night off"><span class="ccc-lane-k">' + nodeCard(lane) + '</span><p class="ccc-muted">معاملة خارج الدوام متوقفة: تمر المكالمة بمسار الفائتة العادي.</p></div>';
      return '<div class="ccc-lane ' + cls + '"><span class="ccc-lane-k">' + nodeCard(lane) + '</span>' + steps.map(s => '<span class="ccc-arr">' + I('arrow-left') + '</span>' + nodeCard(s)).join('') + '</div>';
    }).join('') + '</div>';
    const ed = node ? editor(node) : '<div class="ccc-ed-empty">' + I('workflow') + '<b>اختر خطوة لتعديلها</b><span>كل خطوة تعمل كما هو مكتوب عليها. أوقف أي خطوة أو غيّر توقيتها ولمن تُسند.</span></div>';
    return '<div class="ccc-pane-h"><div><h2>دورة المكالمة</h2><p class="ccc-lead">ما يفعله كليك شات بعد كل مكالمة، بالترتيب. اضغط أي خطوة لتعديلها.</p></div><button type="button" class="ccc-btn" data-act="cy-sim">' + I('play') + 'معاينة الدورة</button></div>'
      + '<div class="ccc-cy"><div class="ccc-cy-flow">' + flow + '</div><aside class="ccc-cy-ed">' + ed + '</aside></div>'
      + '<div class="ccc-grid2 top">' + card('نتائج المكالمة', 'flag', outcomesEditor()) + card('الدوام', 'clock', hoursSummary()) + '</div>';
  }

  function hoursSummary() {
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return '<div class="ccc-days">' + days.map((d, i) => '<button type="button" data-act="cy-day" data-v="' + i + '"' + (S.cycle.hours.days.includes(i) ? ' class="on"' : '') + (S.cycle.hours.source === 'pbx' ? ' disabled' : '') + '>' + d + '</button>').join('') + '</div>'
      + field('مصدر الدوام', sel('cycle.hours.source', [['pbx', 'دوام السنترال (Business Hours)'], ['custom', 'دوام مخصص في كليك شات']]))
      + (S.cycle.hours.source === 'custom' ? '<div class="ccc-grid2">' + field('من', inp('cycle.hours.from', ' type="time"')) + field('إلى', inp('cycle.hours.to', ' type="time"')) + '</div>' : note('يُقرأ الدوام والعطلات من السنترال مع جرد الإعدادات كل ليلة: الأحد – الخميس، 9:00 – 18:00.'));
  }

  function outcomesEditor() {
    return '<ul class="ccc-outs-ed">' + S.outcomes.map((o, i) => '<li><span>' + esc(o) + '</span><button type="button" class="ccc-ib xs" data-act="oc-up" data-v="' + i + '" title="لأعلى"' + (i ? '' : ' disabled') + '>' + I('arrow-up') + '</button><button type="button" class="ccc-ib xs" data-act="oc-del" data-v="' + i + '" title="حذف">' + I('x') + '</button></li>').join('') + '</ul>'
      + '<div class="ccc-row"><input class="ccc-in" data-in="oc-new" placeholder="نتيجة جديدة، مثل: حجز موعد"><button type="button" class="ccc-btn" data-act="oc-add">' + I('plus') + 'إضافة</button></div>';
  }

  function editor(k) {
    const n = NODES[k];
    const head = '<div class="ccc-ed-h"><span class="ccc-node-i">' + I(n.icon) + '</span><b>' + n.title + '</b><button type="button" class="ccc-ib sm" data-act="cy-close" aria-label="إغلاق">' + I('x') + '</button></div>';
    let b = '';
    const empOpts = EMPLOYEES.filter(e => e.user).map(e => [e.ext, e.name]);
    switch (k) {
      case 'identify':
        b = tog('cycle.identify.on', 'التعرف على المتصل عند الرنين', 'يسأل ياستر كليك شات عن الرقم، فيظهر الاسم على الهاتف.')
          + tog('cycle.identify.pop', 'فتح بطاقة العميل للموظف عند الرنين', 'آخر مكالمة، وآخر رسالة واتساب، والتذكرة المفتوحة.')
          + tog('cycle.identify.create', 'إنشاء عميل للأرقام الجديدة', 'بمصدر «مكالمة».')
          + field('نوع العميل الجديد', sel('cycle.identify.kind', [['عميل', 'عميل'], ['أخرى', 'أخرى']]));
        break;
      case 'hours':
        b = tog('cycle.hours.on', 'معاملة مختلفة خارج الدوام', 'قالب واتساب مختلف، وموعد المتابعة صباح يوم العمل التالي.') + hoursSummary();
        break;
      case 'outcome':
        b = tog('cycle.answered.ask', 'سؤال الموظف عن النتيجة', 'يظهر شريط النتيجة أثناء المكالمة وبعدها.')
          + tog('cycle.answered.required', 'النتيجة مطلوبة', 'تبقى المكالمة في «بدون نتيجة» حتى يختارها الموظف.') + note('النتائج المتاحة تُعدّل من بطاقة «نتائج المكالمة» أسفل الدورة.');
        break;
      case 'closeA':
        b = tog('cycle.answered.closeTickets', 'إغلاق تذكرة العميل المفتوحة عند الرد على مكالمته') + tog('cycle.close.phone', 'وكذلك عند معاودة الاتصال به والرد');
        break;
      case 'ai':
        b = tog('cycle.ai.on', 'التفريغ والملخص بالذكاء الاصطناعي', 'يحتاج مفتاح Gemini في مزودي الذكاء الاصطناعي. حد التسجيل 14 ميجابايت.')
          + tog('cycle.ai.auto', 'تفريغ كل مكالمة مسجّلة تلقائياً', 'متوقف: يفرّغ المدير أو صاحب المكالمة عند الحاجة.')
          + note('الملخص يُحفظ ملاحظةً على العميل، ويستفيد منه البوت في المحادثات.');
        break;
      case 'survey':
        b = tog('cycle.survey.on', 'إرسال تقييم المكالمة على واتساب') + '<div class="ccc-grid2">' + field('بعد', numIn('cycle.survey.delay', 'دقائق', 1, 120)) + field('القالب', sel('cycle.survey.template', TEMPLATES)) + '</div>'
          + note('يُحسب متوسط التقييم لكل موظف في التقرير.');
        break;
      case 'wa':
        b = tog('cycle.wa.on', 'رد واتساب على المكالمة الفائتة')
          + '<div class="ccc-grid2">' + field('بعد', numIn('cycle.wa.delay', 'دقيقة', 0, 60)) + field('مرة واحدة على الأكثر كل', numIn('cycle.wa.once', 'دقيقة', 0, 1440)) + '</div>'
          + field('من الرقم', sel('cycle.wa.account', ACCOUNTS)) + field('القالب المعتمد', sel('cycle.wa.template', TEMPLATES))
          + tog('cycle.wa.skip', 'لا يُرسل إذا ردّ موظف آخر أو اتُّصل بالعميل قبل موعده')
          + '<div class="ccc-wa-pv"><small>معاينة الرسالة</small><p>مرحباً، نعتذر عن عدم الرد على اتصالك. سيتواصل معك أحد موظفينا في أقرب وقت، ويمكنك كتابة طلبك هنا.</p></div>';
        break;
      case 'ticket':
        b = tog('cycle.ticket.on', 'فتح تذكرة متابعة للمكالمة الفائتة', 'إذا كانت للعميل تذكرة مفتوحة تُضاف المكالمة إليها بدل تذكرة جديدة.')
          + field('تُسند إلى', sel('cycle.ticket.assign', [['rang', 'الموظف الذي رنّ هاتفه'], ['queue', 'أعضاء الطابور بالتناوب'], ['fixed', 'موظف محدد']]))
          + (S.cycle.ticket.assign === 'fixed' ? field('الموظف', sel('cycle.ticket.fixed', empOpts)) : '')
          + '<div class="ccc-grid2">' + field('معاودة الاتصال خلال', numIn('cycle.ticket.within', 'دقيقة', 5, 2880)) + field('الأولوية', sel('cycle.ticket.priority', [['normal', 'عادية'], ['high', 'عالية']])) + '</div>';
        break;
      case 'escalate':
        b = tog('cycle.escalate.on', 'تصعيد المتابعة المتأخرة')
          + field('إذا لم يُتصل بالعميل بعد الموعد بـ', numIn('cycle.escalate.after', 'دقيقة', 5, 1440))
          + field('يُنبَّه', sel('cycle.escalate.to', [['supervisor', 'مشرف الطابور'], ['admins', 'كل المديرين'], ['assignee', 'المسؤول فقط']]))
          + tog('cycle.escalate.reassign', 'وتُنقل التذكرة إلى موظف متاح في الطابور');
        break;
      case 'close':
        b = tog('cycle.close.phone', 'تُغلق عند التواصل معه هاتفياً', 'مكالمة صادرة رُدّ عليها، أو اتصل العميل مرة أخرى ورُدّ عليه.')
          + tog('cycle.close.wa', 'تُغلق إذا ردّ العميل على واتساب', 'متوقف: يبقى الرد على واتساب سبباً للمتابعة لا لإغلاقها.')
          + tog('cycle.close.out', 'تُغلق عند الرد على مكالمة صادرة من الشاشة');
        break;
      case 'waAfter':
      case 'ticketAfter':
        b = tog('cycle.hours.on', 'معاملة خاصة خارج الدوام') + field('قالب واتساب خارج الدوام', sel('cycle.hours.template', TEMPLATES)) + field('موعد المتابعة صباح يوم العمل التالي', inp('cycle.hours.due', ' type="time"'))
          + note('التصعيد والإغلاق التلقائي كما في مسار الفائتة.');
        break;
      case 'outcomeOut':
      case 'closeOut':
        b = tog('cycle.outgoing.ask', 'سؤال الموظف عن نتيجة المكالمة الصادرة') + tog('cycle.close.out', 'إغلاق تذكرة العميل عند الرد');
        break;
      default:
        b = '';
    }
    return head + '<div class="ccc-ed-b">' + b + '</div>';
  }

  /* «معاينة الدورة»: one scenario, played with the settings as they are now. */
  const SCEN = [['missed-new', 'فائتة من رقم جديد في الدوام'], ['missed-known', 'فائتة من عميل له تذكرة مفتوحة'], ['after', 'فائتة خارج الدوام'], ['answered', 'مكالمة رُدّ عليها']];
  function simulate(k) {
    const c = S.cycle; const out = [];
    const add = (m, ic, t, off) => out.push({ m, ic, t, off });
    add(0, 'phone-incoming', k === 'answered' ? 'مكالمة واردة من فهد العنزي' : k === 'missed-new' ? 'مكالمة واردة من رقم غير معروف' : 'مكالمة واردة من منيرة السبيعي');
    if (c.identify.on) add(0, 'user', k === 'missed-new' ? (c.identify.create ? 'لا يوجد عميل بهذا الرقم: يُنشأ عميل بمصدر «مكالمة»' : 'رقم غير معروف: يظهر الرقم فقط') : 'ياستر يعرض الاسم، ويُفتح ملف العميل للموظف');
    if (k === 'answered') {
      add(0, 'phone-call', 'ردّت نوره القحطاني (1003)');
      if (c.answered.ask) add(4, 'flag', 'تختار نوره النتيجة' + (c.answered.required ? ' (مطلوبة)' : ''));
      if (c.answered.closeTickets) add(4, 'circle-check', 'لا توجد تذكرة مفتوحة لإغلاقها');
      if (c.ai.on) add(6, 'sparkles', c.ai.auto ? 'يُفرَّغ التسجيل ويُلخَّص تلقائياً' : 'التفريغ متاح عند الطلب', !c.ai.auto);
      if (c.survey.on) add(4 + c.survey.delay, 'message-circle', 'يصل العميل تقييم المكالمة على واتساب');
      return out;
    }
    const night = k === 'after' && c.hours.on;
    add(0, 'phone-missed', 'لم يرد أحد' + (k === 'after' ? ' (الساعة 9:40 مساءً)' : ''));
    if (night) add(c.wa.delay, 'message-circle', 'يُرسل قالب «' + c.hours.template + '»');
    else if (c.wa.on) add(c.wa.delay, 'message-circle', 'يُرسل قالب «' + c.wa.template + '» من ' + c.wa.account);
    else add(c.wa.delay, 'message-circle', 'رد واتساب متوقف', true);
    if (c.ticket.on || night) {
      if (k === 'missed-known') add(c.wa.delay, 'ticket', 'تُضاف المكالمة إلى تذكرتها المفتوحة #1184 بدل تذكرة جديدة');
      else add(c.wa.delay, 'ticket', 'تُفتح تذكرة ' + (night ? 'موعدها ' + c.hours.due + ' صباح يوم العمل التالي' : ASSIGN[c.ticket.assign] + '، وموعدها خلال ' + c.ticket.within + ' دقيقة'));
      if (c.escalate.on) add((night ? 0 : c.ticket.within) + c.escalate.after, 'triangle-alert', 'إن لم يُتصل به: يُنبَّه ' + { supervisor: 'مشرف الطابور', admins: 'كل المديرين', assignee: 'المسؤول' }[c.escalate.to] + (c.escalate.reassign ? ' وتُنقل التذكرة لموظف متاح' : ''));
      add(null, 'circle-check', c.close.phone ? 'تُغلق التذكرة تلقائياً عندما يُتواصل معه هاتفياً' + (c.close.wa ? ' أو يرد على واتساب' : '') : 'تُغلق يدوياً');
    } else add(c.wa.delay, 'ticket', 'تذاكر الفائتة متوقفة', true);
    return out;
  }
  function simModal(k) {
    const steps = simulate(k);
    modal('معاينة الدورة', '<div class="ccc-seg sm wrap">' + SCEN.map(([v, l]) => '<button type="button" data-act="cy-sim" data-v="' + v + '"' + (v === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>'
      + '<ol class="ccc-sim">' + steps.map(s => '<li class="' + (s.off ? 'off' : '') + '"><time>' + (s.m == null ? 'لاحقاً' : s.m === 0 ? 'فوراً' : 'بعد ' + u.durWords(s.m * 60)) + '</time>' + I(s.ic) + '<span>' + esc(s.t) + '</span></li>').join('') + '</ol>'
      + '<p class="ccc-fine">' + I('info') + 'المعاينة بالإعدادات الحالية، ولا تُرسل شيئاً.</p>', '<button type="button" class="ccc-btn pri" data-act="modal-close">تم</button>', { wide: true });
  }

  /* ------------------------------------------------------------------ extensions, sync, alerts, log, dev */

  function tExtensions() {
    return '<div class="ccc-pane-h"><div><h2>ربط التحويلات</h2><p class="ccc-lead">كل تحويلة وموظف كليك شات المقابل لها. ربط تحويلة يَنسب مكالماتها السابقة أيضاً إلى الموظف.</p></div></div>'
      + extTable(false) + (MODELS[S.model].edition === 'appliance' ? note('في Appliance: اربط كل تحويلة بموظفها أيضاً من User Association في ياستر، حتى يرسل السنترال رقم المستخدم مع كل مكالمة.') : '');
  }

  const SECTIONS = [['النظام والإصدار', 'ok'], ['التحويلات', 'ok'], ['مجموعات التحويلات', 'ok'], ['الأقسام', 'unsupported'], ['الخطوط', 'ok'], ['مسارات الداخل', 'ok'], ['مسارات الخارج', 'ok'], ['الدوام والعطلات', 'ok'], ['IVR', 'ok'], ['مجموعات الرنين', 'ok'], ['الطوابير', 'ok'], ['أسباب الإيقاف', 'unsupported'], ['الرسائل الصوتية', 'ok'], ['موسيقى الانتظار', 'ok'], ['البريد الصوتي', 'unsupported'], ['التسجيل التلقائي', 'ok'], ['المحظور والمسموح', 'failed'], ['تصنيفات النتيجة', 'unsupported'], ['جهات الاتصال', 'ok'], ['دليل الأرقام', 'unsupported'], ['الاتصال السريع', 'unsupported'], ['المؤتمرات', 'unsupported'], ['النداء', 'unsupported'], ['أكواد المزايا', 'unsupported'], ['أسباب الحالة', 'unsupported'], ['الفاكس', 'unsupported']];

  function tSync() {
    const m = MODELS[S.model];
    const sy = S.sync;
    let h = '<div class="ccc-pane-h"><div><h2>المزامنة والتسجيلات</h2><p class="ccc-lead">يقرأ كليك شات من السنترال فقط، ولا يغيّر أي إعداد عليه.</p></div>' + (m.api ? '<button type="button" class="ccc-btn pri" data-act="sync-now">' + I('refresh-cw') + 'مزامنة الآن</button>' : '') + '</div>';
    if (m.api) {
      h += card('مزامنة السنترال (الـ API)', 'refresh-cw',
        tog('sync.cdr', 'قراءة سجل المكالمات كل 10 دقائق', 'المكالمات التي لم يبلّغ عنها القالب تظهر بعميلها وموظفها. المكالمات القديمة لا يُرسل لها واتساب ولا تُفتح لها تذاكر.')
        + tog('sync.recordings', 'قراءة التسجيلات كل 10 دقائق', 'يُربط كل تسجيل بمكالمته ويُنسخ هنا.')
        + tog('sync.live', 'الأحداث الحية', 'تظهر المكالمة بعد ثوانٍ من انتهائها، ويرى المشرف المكالمات والتحويلات لحظة بلحظة.')
        + (sy.live ? '<div class="ccc-listener ' + (sy.listener ? 'ok' : 'err') + '">' + I(sy.listener ? 'signal' : 'wifi-off') + '<span><b>' + (sy.listener ? 'المستمع يعمل' : 'المستمع متوقف على السيرفر') + '</b>' + (sy.listener ? 'آخر حدث ' + u.rel(Date.now() - 20000) + ' · مشترك في 9 مواضيع (30008، 30011، 30012…)' : 'شغّل telephony:pbx-listen تحت Supervisor.') + '</span><button type="button" class="ccc-btn sm" data-act="listener">' + (sy.listener ? 'محاكاة توقف' : 'إعادة التشغيل') + '</button></div>' : '')
        + tog('sync.oldContacts', 'إنشاء عملاء من المكالمات القديمة أيضاً', 'متوقف: الرقم غير المعروف في المكالمات القديمة يبقى رقماً.')
        + '<div class="ccc-grid3">' + field('توقيت السنترال', sel('pbx.tz', [['Asia/Riyadh', 'Asia/Riyadh (+3)'], ['America/Los_Angeles', 'US Pacific (‎-8)'], ['UTC', 'UTC']])) + field('الإصدار', '<input class="ccc-in" dir="ltr" disabled value="' + esc(S.pbx.fw) + '">') + field('آخر مزامنة', '<input class="ccc-in" disabled value="' + u.rel(sy.lastRun) + '">') + '</div>'
        + (S.pbx.tz !== 'Asia/Riyadh' ? note('توقيت السنترال ليس الرياض: تُحوَّل الأوقات اعتماداً على timestamp، لكن غيّره من System ← Date and Time إلى Asia/Riyadh مع NTP.', 'warn') : '')
        + '<div class="ccc-row"><button type="button" class="ccc-btn danger-o" data-act="sync-reset">' + I('trash-2') + 'مسح وإعادة السحب</button><small class="ccc-muted">يحذف ما كتبته المزامنة فقط ويقرؤه من جديد. المكالمات التي لها نتيجة أو ملاحظة تبقى.</small></div>');
      h += card('إعدادات السنترال المقروءة', 'list-checks', '<p class="ccc-muted">' + SECTIONS.filter(s => s[1] === 'ok').length + ' من ' + SECTIONS.length + ' قسماً · آخر جرد الليلة الماضية 3:30</p><div class="ccc-secs">' + SECTIONS.map(([n, st]) => '<span class="' + st + '" title="' + (st === 'ok' ? 'قُرئ' : st === 'failed' ? 'فشل: IP غير مسموح لهذا القسم' : 'غير موجود في هذا الإصدار') + '">' + I(st === 'ok' ? 'check' : st === 'failed' ? 'circle-alert' : 'minus') + n + '</span>').join('') + '</div>');
    } else {
      h += note(m.note, 'warn');
      h += card('التسجيلات عن طريق الأرشيف (SFTP)', 'server', archiveForm(false));
    }
    h += card('التسجيلات', 'audio-lines',
      tog('rec.copy', 'نسخ كل تسجيل إلى كليك شات بعد دقائق من المكالمة', 'متوقف: يُنسخ عندما يشغّله أحد.', !m.api && !S.archive.on)
      + '<div class="ccc-grid2">' + field('الاحتفاظ بالتسجيلات', sel('rec.keep', [['90', '90 يوماً'], ['180', '180 يوماً'], ['365', 'سنة'], ['0', 'دائماً']])) + field('من يستمع', sel('rec.listen', [['owner', 'المديرون وصاحب المكالمة'], ['managers', 'المديرون فقط'], ['all', 'كل الفريق']])) + '</div>'
      + tog('rec.notice', 'تنبيه المتصل بأن المكالمة مسجّلة', 'رسالة صوتية في السنترال، وسطر في سياسة الخصوصية (نظام حماية البيانات الشخصية).'));
    return h;
  }

  function tAlerts() {
    return '<div class="ccc-pane-h"><div><h2>التنبيهات والتقارير</h2><p class="ccc-lead">تظهر المشكلة في شريط أعلى صفحات مركز الاتصال بكلام بسيط ومعها الحل، ولا تختفي حتى تُحل.</p></div></div>'
      + card('التقرير الأسبوعي', 'mail', tog('alerts.weekly', 'تقرير المكالمات بالبريد كل أحد 8 صباحاً', 'ملخص الأسبوع الماضي: المكالمات، والفائتة، ومن تم التواصل معه، والموظفون.')
        + field('يُرسل إلى', inp('alerts.to', ' dir="ltr" placeholder="a@company.sa, b@company.sa"'), 'فارغ: كل مديري مساحة العمل. على واتساب يحتاج قالباً معتمداً.'))
      + card('التنبيهات', 'bell', field('لم يرسل السنترال مكالمات في وقت الدوام منذ', numIn('alerts.silent', 'دقيقة', 15, 600))
        + tog('alerts.unlinked', 'مكالمات على تحويلات غير مربوطة') + tog('alerts.listener', 'توقف مستمع الأحداث الحية') + tog('alerts.recFail', 'فشل تنزيل التسجيلات')
        + '<h4 class="ccc-h4">ما يظهر للمستخدم</h4><dl class="ccc-msgs">' + [['السنترال لا يرسل', '«لم يرسل السنترال مكالمات منذ الساعة 10:15.»'], ['فشل المزامنة', 'رقم الخطأ ومعناه، مثل 70087: عنوان السيرفر غير مسموح.'], ['بيانات الربط انتهت', '«بيانات الربط لم تعد تعمل، حدّثها من صفحة الربط.»'], ['تسجيل ناقص', '«لم يسجّل السنترال هذه المكالمة» أو «تعذّر تنزيل التسجيل».'], ['فشل الاتصال من الشاشة', 'السبب في نفس المكان: التحويلة غير متصلة أو مشغولة أو السنترال لم يرد.']].map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>').join('') + '</dl>');
  }

  let logDir = '';
  const LOG = (() => {
    const out = []; let t = Date.now() - 40000;
    const rows = [['in', 'GET', '/api/pbx/yeastar/contacts?phone=9665••••••12', 200], ['in', 'POST', '/api/pbx/yeastar/calls', 200, '#48311'], ['out', 'POST', 'api: openapi/v1.0/cdr/search', 200], ['out', 'GET', 'api: recording/download', 200, '#48309'],
      ['in', 'WS', 'event/30011 Call State Changed', 200], ['out', 'POST', 'api: call/dial', 200], ['in', 'GET', '/api/pbx/yeastar/ping', 200], ['out', 'GET', 'api: system/information', 200], ['in', 'POST', '/api/pbx/yeastar/contacts', 201],
      ['out', 'GET', 'api: blacklist/list', 403, null, 70087], ['in', 'GET', '/api/pbx/yeastar/users?start=0&limit=50', 200], ['out', 'POST', 'api: get_token', 200]];
    for (let i = 0; i < 50; i++) { const r = rows[(i * 7) % rows.length]; out.push({ at: t, dir: r[0], m: r[1], p: r[2], st: r[3], call: r[4], code: r[5], ms: 40 + (i * 37) % 300 }); t -= (20 + (i * 53) % 400) * 1000; }
    return out;
  })();
  function tLog() {
    const list = LOG.filter(r => !logDir || r.dir === logDir);
    return '<div class="ccc-pane-h"><div><h2>سجل الربط</h2><p class="ccc-lead">آخر 50 طلباً بين كليك شات والسنترال، بدون أي مفاتيح أو محتوى. تفاصيل كل طلب في أدوات المطور.</p></div>'
      + '<div class="ccc-seg sm">' + [['', 'الكل'], ['in', 'من السنترال'], ['out', 'إلى السنترال']].map(([v, l]) => '<button type="button" data-act="log-dir" data-v="' + v + '"' + (logDir === v ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div></div>'
      + '<div class="ccc-table log" role="table"><div class="ccc-tr ccc-th" role="row"><span>الوقت</span><span>الاتجاه</span><span>الطلب</span><span>النتيجة</span><span>المكالمة</span><span>المدة</span></div>'
      + list.map(r => '<div class="ccc-tr" role="row"><span class="ccc-time">' + u.rel(r.at) + '</span><span><em class="ccc-q">' + (r.dir === 'in' ? 'من السنترال' : 'إلى السنترال') + '</em></span><span dir="ltr" class="ccc-ltr mono"><b>' + r.m + '</b> ' + esc(r.p) + '</span>'
        + '<span>' + (r.st < 300 ? '<em class="ccc-st ok">' + r.st + '</em>' : '<em class="ccc-st err" title="' + esc(ERRCODES[r.code] || '') + '">' + r.st + (r.code ? ' · ' + r.code : '') + '</em>') + '</span><span class="n">' + (r.call || '—') + '</span><span class="n" dir="ltr">' + r.ms + 'ms</span></div>').join('') + '</div>';
  }

  const DEV = { action: 'lookup', phone: '0551234567', resp: null };
  function tDev() {
    const unl = EMPLOYEES.filter(e => !e.user).length;
    const list = [
      ['ok', 'مفتاح الربط', 'ينتهي بـ <span dir="ltr">…' + esc(S.key.tail) + '</span>'], ['ok', 'العنوان العام بـ HTTPS', 'https://app.clickchat.sa'], ['ok', 'وصول طلبات ياستر', 'آخر طلب ' + u.rel(Date.now() - 2 * MIN)],
      [unl ? 'warn' : 'ok', 'المكالمات منسوبة للموظفين', unl ? unl + ' تحويلات غير مربوطة' : 'كل التحويلات مربوطة'], [MODELS[S.model].api ? (S.api.ok ? 'ok' : 'err') : 'off', 'بيانات الـ API', MODELS[S.model].api ? (S.api.ok ? 'توكن صالح' : 'errcode 70087') : 'غير متاح على P520'],
      ['ok', 'التسجيلات', '88% من المكالمات المردود عليها مسجّلة'], ['ok', 'الـ queue worker', 'آخر مهمة قبل 12 ثانية'], ['warn', 'مفتاح Gemini', 'غير مضاف: التفريغ متوقف']
    ];
    const req = { lookup: 'GET /api/pbx/yeastar/contacts?phone=' + u.normalize(DEV.phone), ping: 'GET /api/pbx/yeastar/ping', create: 'POST /api/pbx/yeastar/contacts', call: 'POST /api/pbx/yeastar/calls' }[DEV.action];
    return '<div class="ccc-pane-h"><div><h2>أدوات المطور</h2><p class="ccc-lead">اختبر الربط الحي حلقة حلقة. يفتحها مدير المنصة لهذا الحساب.</p></div><button type="button" class="ccc-btn danger-o" data-act="dev-clear">' + I('trash-2') + 'حذف بيانات الاختبار</button></div>'
      + card('قائمة فحص الربط', 'list-checks', '<ul class="ccc-chk">' + list.map(([st, a, b]) => '<li class="' + st + '">' + I(st === 'ok' ? 'circle-check' : st === 'err' ? 'circle-x' : st === 'off' ? 'minus' : 'triangle-alert') + '<b>' + a + '</b><small>' + b + '</small></li>').join('') + '</ul>')
      + card('اختبر كأنك ياستر', 'terminal', '<div class="ccc-grid2">' + field('الطلب', '<select class="ccc-sel" data-in="dev" data-k="action">' + [['lookup', 'البحث عن رقم'], ['ping', 'Ping'], ['create', 'إنشاء جهة اتصال'], ['call', 'تقرير مكالمة']].map(([v, l]) => '<option value="' + v + '"' + (DEV.action === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>')
        + field('رقم العميل', '<input class="ccc-in" dir="ltr" data-in="dev" data-k="phone" value="' + esc(DEV.phone) + '">') + '</div>'
        + '<pre class="ccc-code" dir="ltr">curl -s "https://app.clickchat.sa' + esc(req.split(' ')[1]) + '" \\\n  -H "X-Api-Key: $CCP_KEY" -H "Accept: application/json"' + (req.startsWith('POST') ? ' -X POST -d \'{…}\'' : '') + '</pre>'
        + '<div class="ccc-row"><button type="button" class="ccc-btn pri" data-act="dev-send">' + I('zap') + 'إرسال</button><small class="ccc-muted">المفتاح في تبويب المتصفح هذا فقط.</small></div>'
        + (DEV.resp ? '<pre class="ccc-code resp" dir="ltr">' + esc(DEV.resp) + '</pre>' : ''))
      + card('مكالمة تجريبية', 'phone-call', testCall());
  }

  /* ------------------------------------------------------------------ actions */

  C.views.setup = view;
  ACT['st-tab'] = (el, ev) => { if (ev) ev.preventDefault(); tab = el.dataset.v; node = null; history.replaceState(null, '', '#' + tab); C.render(); window.scrollTo(0, 0); const b = root.querySelector('.ccc-body'); if (b) b.scrollTop = 0; };
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (TABS.some(t => t[0] === h) && h !== tab) { tab = h; C.render(); } });

  IN.set = (el, ev) => {
    const k = el.dataset.k;
    if (el.type === 'checkbox') { if (ev.type !== 'change') return; set(k, el.checked); C.render(); return; }
    if (el.tagName === 'SELECT') { if (ev.type !== 'change') return; set(k, el.value); C.render(); return; }
    if (ev.type === 'change') { set(k, el.dataset.num ? Number(el.value) : el.value); C.render(); } else set(k, el.dataset.num ? Number(el.value) : el.value);
  };

  // wizard
  ACT['wz-model'] = (el) => { S.model = el.dataset.v; save(); C.render(); };
  ACT['wz-step'] = (el) => {
    S.wizard.step = Math.max(1, Math.min(6, S.wizard.step + Number(el.dataset.v)));
    S.wizard.max = Math.max(S.wizard.max || 1, S.wizard.step); save(); C.render();
  };
  ACT['wz-go'] = (el) => { S.wizard.step = Number(el.dataset.v); save(); C.render(); };
  ACT['wz-key'] = () => {
    const doIt = () => { const k = 'ccp_' + Array.from({ length: 32 }, () => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 57)]).join(''); W.key = k; S.key = { tail: k.slice(-4), at: Date.now() }; save(); W.ping = 'idle'; C.render(); };
    if (S.key.tail && S.connected) confirmBox('مفتاح جديد', 'يتوقف المفتاح الحالي فوراً، فحدّثه في ياستر.', 'إنشاء مفتاح جديد', doIt, true); else doIt();
  };
  ACT['key-rotate'] = () => confirmBox('مفتاح جديد', 'يتوقف المفتاح الحالي فوراً، فحدّثه في ياستر.', 'إنشاء مفتاح جديد', () => {
    const k = 'ccp_' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
    S.key = { tail: k.slice(-4), at: Date.now() }; save();
    modal('المفتاح الجديد', '<div class="ccc-key"><code dir="ltr">' + k + '</code><button type="button" class="ccc-btn sm" data-act="copy" data-v="' + k + '">' + I('copy') + 'نسخ</button></div>' + note('انسخ المفتاح الآن: لن يظهر مرة أخرى. الصقه في ياستر: Integrations ← CRM ← التكامل ← API key.', 'warn'), '<button type="button" class="ccc-btn pri" data-act="modal-close">تم</button>');
    C.render();
  }, true);
  ACT['wz-xml'] = () => {
    const ed = MODELS[S.model].edition;
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- ClickChat CRM template for Yeastar ' + (ed === 'cloud' ? 'P-Series Cloud' : 'P-Series Appliance (firmware 37.x)') + '.\n     Design preview: the live app writes the real template with your server address. -->\n'
      + '<Template Name="ClickChat" Version="1.0">\n  <Information AuthType="none" CallJournal="1" CreateNewContact="1" UserAssociation="' + (ed === 'cloud' ? '0' : '1') + '"/>\n  <Scenario Id="ContactLookup" Type="REST"/>\n  <Scenario Id="CreateContact" Type="REST"/>\n  <Scenario Id="CallJournal" Type="REST"/>\n' + (ed === 'cloud' ? '' : '  <Scenario Id="UserAssociation" Type="REST"/>\n') + '</Template>\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
    a.download = 'clickchat-yeastar-' + ed + '.xml'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('حُمّل قالب ' + (ed === 'cloud' ? 'Cloud' : 'Appliance') + '.');
  };
  IN['wz-check'] = (el, ev) => { if (ev.type !== 'change') return; S.wizard.checks[el.dataset.k] = el.checked; save(); };
  ACT['wz-ping'] = () => { W.ping = 'busy'; C.render(); setTimeout(() => { W.ping = 'ok'; C.render(); toast('وصل أول طلب من ياستر.'); }, 1400); };
  ACT['wz-restart'] = (el, ev) => { if (ev) ev.preventDefault(); S.wizard.done = false; S.wizard.step = 1; S.wizard.max = 6; save(); tab = 'connect'; C.render(); };
  ACT['wz-cancel'] = () => { S.wizard.done = true; save(); C.render(); };
  ACT['wz-done'] = () => { S.connected = true; S.wizard.done = true; save(); toast('اكتمل الإعداد. السنترال مربوط بكليك شات.'); C.render(); };
  ACT.disconnect = () => confirmBox('إيقاف الربط', 'لن يستطيع ياستر الوصول إلى كليك شات. يبقى سجل المكالمات كما هو.', 'إيقاف الربط', () => { S.connected = false; S.wizard.done = false; S.wizard.step = 1; S.key = { tail: '', at: 0 }; save(); C.render(); }, true);

  // API
  const apiDraft = {};
  IN['api-f'] = (el) => { apiDraft[el.dataset.k] = el.value; };
  ACT['api-test'] = () => {
    Object.keys(apiDraft).forEach(k => { if (k === 'secret') { if (apiDraft.secret) S.api.secret = true; } else S.api[k] = apiDraft[k]; });
    W.apiTest = 'busy'; C.render();
    setTimeout(() => {
      if (S.model === 'p520') W.apiTest = { code: 70123 };
      else if (!/^https:\/\//.test(S.api.host)) W.apiTest = { code: 70087 };
      else if (!S.api.clientId || !S.api.secret || /bad/.test(S.api.clientId)) W.apiTest = { code: 40002 };
      else W.apiTest = { ok: true };
      S.api.ok = !!W.apiTest.ok; save(); C.render();
    }, 1300);
  };
  ACT['api-clear'] = () => confirmBox('إزالة بيانات الـ API', 'تبقى التسجيلات التي نُسخت. يتوقف الاتصال من الشاشة والمزامنة والأحداث الحية.', 'إزالة', () => { S.api.clientId = ''; S.api.secret = false; S.api.ok = false; W.apiTest = null; save(); C.render(); }, true);

  // extensions
  IN['ext-link'] = (el, ev) => {
    if (ev.type !== 'change') return;
    const e = EMPLOYEES.find(x => x.ext === el.dataset.ext);
    const uid = el.value ? Number(el.value) : null;
    const usr = USERS.find(x => x.id === uid);
    e.user = uid; if (usr) e.name = usr.name;
    S.links[e.ext] = uid; save();
    const n = calls.filter(c => c.ext === e.ext).length;
    u.audit('ربط التحويلة ' + e.ext + (usr ? ' بـ ' + usr.name : ': إلغاء الربط'));
    toast(usr ? 'رُبطت التحويلة ' + e.ext + ' بـ ' + esc(usr.name) + '، ونُسبت إليه ' + n + ' مكالمة سابقة.' : 'أُلغي ربط التحويلة ' + e.ext + '.');
    C.render();
  };
  ACT['ext-read'] = () => { W.reading = true; C.render(); setTimeout(() => { W.reading = false; C.render(); toast('قُرئت ' + EMPLOYEES.length + ' تحويلات من السنترال. لا توجد تحويلات جديدة.'); }, 1200); };

  // cycle
  ACT['cy-node'] = (el) => { node = node === el.dataset.v ? null : el.dataset.v; C.render(); };
  ACT['cy-close'] = () => { node = null; C.render(); };
  ACT['cy-sim'] = (el) => simModal(el.dataset.v || 'missed-new');
  ACT['cy-day'] = (el) => { const d = Number(el.dataset.v); const a = S.cycle.hours.days; S.cycle.hours.days = a.includes(d) ? a.filter(x => x !== d) : a.concat(d).sort(); save(); C.render(); };
  ACT['oc-add'] = () => { const i = root.querySelector('[data-in="oc-new"]'); const v = i.value.trim(); if (!v) { i.focus(); return; } if (!S.outcomes.includes(v)) S.outcomes.push(v); save(); C.render(); };
  ACT['oc-del'] = (el) => { const i = Number(el.dataset.v); const old = S.outcomes.slice(); S.outcomes.splice(i, 1); save(); toast('حُذفت النتيجة. المكالمات التي اختيرت لها تحتفظ بها.', '', () => { S.outcomes = old; save(); C.render(); }); C.render(); };
  ACT['oc-up'] = (el) => { const i = Number(el.dataset.v); const a = S.outcomes; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); C.render(); };
  IN['oc-new'] = () => {};

  // sync
  ACT['sync-now'] = () => { toast('بدأت المزامنة: تظهر النتائج هنا خلال دقيقة أو دقيقتين.'); setTimeout(() => { S.sync.lastRun = Date.now(); save(); C.render(); toast('اكتملت المزامنة: قُرئ 84 سجلاً، لا مكالمات جديدة.'); }, 2500); };
  ACT['sync-reset'] = () => confirmBox('مسح وإعادة السحب', 'تُحذف المكالمات التي كتبتها المزامنة، وتُقرأ من جديد بالتاريخ والموظف الصحيحين، بعد التأكد أن السنترال يرد. المكالمات التي لها نتيجة أو ملاحظة تبقى.', 'مسح وإعادة السحب', () => toast('جارٍ إعادة السحب…'), true);
  ACT.listener = () => { S.sync.listener = !S.sync.listener; save(); C.render(); };

  // log, dev
  ACT['log-dir'] = (el) => { logDir = el.dataset.v; C.render(); };
  IN.dev = (el, ev) => { DEV[el.dataset.k] = el.value; if (ev.type === 'change') C.render(); };
  ACT['dev-send'] = () => {
    const n = u.normalize(DEV.phone);
    const c = C.customers.find(x => x.phones.includes(n));
    DEV.resp = DEV.action === 'ping' ? 'HTTP 200\n{ "ok": true, "workspace": "كليك آند مور" }'
      : DEV.action === 'lookup' ? (c ? 'HTTP 200\n{ "data": [ { "id": "' + c.id + '", "first_name": "' + (c.name.split(' ')[0] || '') + '", "last_name": "' + (c.name.split(' ').slice(1).join(' ')) + '", "phone": "+' + n + '", "url": "https://app.clickchat.sa/app/contacts/' + c.id + '" } ] }' : 'HTTP 200\n{ "data": [] }')
        : DEV.action === 'create' ? 'HTTP 201\n{ "id": "test-' + Date.now().toString(36) + '", "phone": "+' + n + '", "source": "call", "test": true }'
          : 'HTTP 200\n{ "call_id": 48330, "status": "answered", "talk_sec": 85, "employee": "نوره القحطاني", "test": true }';
    C.render();
  };
  ACT['dev-clear'] = () => confirmBox('حذف بيانات الاختبار', 'تُحذف المكالمات التجريبية وتذاكرها، والعملاء الذين أنشأتهم إن لم يحدث معهم شيء آخر، وأسطر الاختبار في السجل. المكالمات الحقيقية لا تُمس.', 'حذف', () => toast('حُذفت بيانات الاختبار.'), true);

  // test call
  IN.tc = (el) => { W.test[el.dataset.k] = el.value; if (el.tagName === 'SELECT') { W.test.run = null; C.render(); } };
  ACT['tc-run'] = () => {
    W.test.run = 0; C.render();
    const tick = () => { W.test.run++; C.render(); if (W.test.run < 6) setTimeout(tick, 700); };
    setTimeout(tick, 700);
  };
})();
