/* Voice assistant settings (ai__voice.html, made by tools/build_voice.py).
   Tabs: where it appears, how it speaks, what it knows (ClickERP), hand-over and privacy, limits, and the calls.
   Beside them a live preview of the four places; the call itself is CCV.call from cc-voice.js. */
(function () {
  'use strict';
  var root = document.querySelector('[data-ccv]'), V = window.CCV;
  if (!root || !V) return;
  var esc = V.esc, ltr = V.ltr, saved = V.load(), S = V.clone(saved);

  /* the website chat's own look, so the voice button matches it */
  var L = { color: { mode: 'solid', solid: '#0B1B3A' }, side: 'right' };
  try { L = Object.assign(L, (JSON.parse(localStorage.getItem('ccwSettings.v1')) || {}).launcher); } catch (e) { /* defaults */ }
  var COL = L.color.mode === 'gradient' ? L.color.from : L.color.solid, PAINT = L.color.mode === 'gradient' ? 'linear-gradient(135deg,' + L.color.from + ',' + L.color.to + ')' : COL;

  var P = {
    back: '<path d="m9 18 6-6-6-6"/>', ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    down: '<path d="m6 9 6 6 6-6"/>', refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>', play: '<path d="M6 3l14 9-14 9z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'
  };
  function I(n) { return P[n] ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ccw-i" aria-hidden="true">' + P[n] + '</svg>' : V.icon(n, 'ccw-i'); }

  function get(k) { return k.split('.').reduce(function (o, x) { return o[x]; }, S); }
  function put(k, v) { var a = k.split('.'), l = a.pop(), o = a.reduce(function (o, x) { return o[x]; }, S); o[l] = typeof o[l] === 'number' ? +v : typeof o[l] === 'boolean' ? String(v) === 'true' : v; }
  var H = {
    card: function (t, d, b) { return '<section class="ccw-card"><header><h3>' + t + '</h3>' + (d ? '<p>' + d + '</p>' : '') + '</header>' + b + '</section>'; },
    row: function (l, c, h) { return '<div class="ccw-row"><div class="ccw-row-l"><span>' + l + '</span>' + (h ? '<small>' + h + '</small>' : '') + '</div><div class="ccw-row-c">' + c + '</div></div>'; },
    toggle: function (k) { return '<label class="ccw-sw"><input type="checkbox" role="switch" data-k="' + k + '"' + (get(k) ? ' checked' : '') + '><i></i></label>'; },
    input: function (k, a) { return '<input class="ccw-in" data-k="' + k + '" value="' + esc(get(k)) + '"' + (a || '') + '>'; }
  };
  var card = H.card, row = H.row, toggle = H.toggle, input = H.input;
  function area(k, n) { return '<textarea class="ccw-in" rows="' + n + '" data-k="' + k + '">' + esc(get(k)) + '</textarea>'; }
  function select(k, o) { return '<select class="ccw-in" data-k="' + k + '">' + o.map(function (x) { return '<option value="' + x[0] + '"' + (String(get(k)) === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; }
  function seg(k, o) { return '<div class="ccw-seg" role="radiogroup">' + o.map(function (x) { return '<button type="button" role="radio" data-k="' + k + '" data-v="' + x[0] + '" aria-checked="' + (String(get(k)) === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function num(k, min, max, unit) { return '<div class="ccw-xy"><label><input class="ccw-in" type="number" min="' + min + '" max="' + max + '" data-k="' + k + '" value="' + get(k) + '"> ' + unit + '</label></div>'; }
  function note(t, warn) { return '<p class="ccw-note' + (warn ? ' warn' : '') + '">' + I(warn ? 'alert' : 'info') + '<span>' + t + '</span></p>'; }
  function item(k, t, d) { return '<div class="ccw-mi"><div><b>' + t + '</b><small>' + d + '</small></div>' + toggle(k) + '</div>'; }

  /* ------------------------------------------------------------------ sample calls (invented) */
  var CALLS = [
    { who: 'نورة القحطاني', from: 'واتساب', at: 'اليوم 10:42 ص', secs: 134, sum: 'تحققت من هويتها، وعرفت أن عقدها في مرحلة إصدار التأشيرة.', res: 'أجاب المساعد', tools: 'مرحلة العقد', ok: true, cost: '0.62', lines: [['bot', 'أهلاً بكم، أنا مساعد كليك، مساعد آلي. كيف يمكنني خدمتكم؟'], ['me', 'وين وصل عقدي؟'], ['bot', 'لعرض بيانات العقد أحتاج إلى التحقق من هويتكم. اكتبوا رقم الجوال المسجل على الشاشة.'], ['bot', 'شكراً لكم، تم التحقق. عقد الاستقدام في مرحلة إصدار التأشيرة.']] },
    { who: 'زائر من الرياض', from: 'زر الموقع', at: 'اليوم 9:15 ص', secs: 88, sum: 'سأل عن عاملة منزلية من الفلبين ورسوم الاستقدام، ثم طلب اتصالاً من موظف.', res: 'طلب اتصال', tools: 'العاملات المتاحات، أسعار الخدمات', ok: false, cost: '0.41', lines: [['me', 'أبغى عاملة منزلية من الفلبين'], ['bot', 'يتوفر لدينا الآن ثلاث عاملات منزليات من الفلبين بخبرة سابقة.'], ['me', 'أبغى أكلم موظف'], ['bot', 'بالتأكيد. أكدوا الاسم ورقم الجوال على الشاشة.']] },
    { who: 'سعد الحربي', from: 'دردشة الموقع', at: 'أمس 8:30 م', secs: 47, sum: 'طلب خصماً، ولا توجد لدى المساعد معلومة مؤكدة. تابع كتابةً مع موظف.', res: 'حُوّل إلى موظف', tools: 'لا يوجد', ok: false, cost: '0.22', lines: [['me', 'تعطوني خصم لو أخذت عاملتين؟'], ['bot', 'ليست لدي معلومة مؤكدة عن ذلك. هل ترغبون في أن يتصل بكم أحد موظفينا؟']] },
    { who: 'زائر من جدة', from: 'زر الموقع', at: 'أمس 4:05 م', secs: 12, sum: 'أغلق الصفحة قبل أن يسأل.', res: 'لم تكتمل', tools: 'لا يوجد', ok: false, cost: '0.05', lines: [['bot', 'أهلاً بكم، أنا مساعد كليك، مساعد آلي. كيف يمكنني خدمتكم؟']] }
  ];
  var BACKS = [
    { who: 'عبدالله الزهراني', phone: '050 000 0142', why: 'يرغب في استقدام سائق خاص', when: 'اليوم، من 4 إلى 6 مساءً', st: 'new' },
    { who: 'هند العتيبي', phone: '050 000 0187', why: 'تستفسر عن نقل خدمات', when: 'في أقرب وقت', st: 'new' },
    { who: 'فهد المطيري', phone: '050 000 0119', why: 'سؤال عن خصم', when: 'أمس، من 10 إلى 12 صباحاً', st: 'done' }
  ];
  var openCall = 0, FROM = { site: 'زر الموقع', chat: 'دردشة الموقع', wa: 'واتساب' };
  function addCall(r) {
    CALLS.unshift({ who: r.callback ? r.callback.name : 'مكالمة تجريبية', from: FROM[r.from] || 'تجربة', at: 'الآن', secs: r.secs, sum: r.summary, res: r.callback ? 'طلب اتصال' : r.topics.length ? 'أجاب المساعد' : 'لم تكتمل', tools: r.tools.join('، ') || 'لا يوجد', ok: r.verified, lines: r.lines });
    if (r.callback) BACKS.unshift({ who: r.callback.name, phone: r.callback.phone, why: r.summary, when: r.callback.when, st: 'new' });
    openCall = 0; tabs(); if (page === 'calls' || page === 'callbacks') body();
  }
  function fresh() { return BACKS.filter(function (b) { return b.st === 'new'; }).length; }

  /* ------------------------------------------------------------------ tabs */
  var TABS = [['places', 'أماكن الظهور'], ['invite', 'دعوة العميل'], ['persona', 'الصوت والأسلوب'], ['erp', 'المعلومات وClickERP'], ['human', 'التحويل والخصوصية'], ['limits', 'الحدود والاستهلاك'], ['calls', 'المكالمات'], ['callbacks', 'طلبات الاتصال']];
  var VIEWS = [['site', 'الموقع'], ['chat', 'الدردشة'], ['wa', 'واتساب'], ['page', 'المكالمة']];
  var B = {};

  B.places = function () {
    var w = S.places.wa, c = S.places.chat;
    return V.sitePlace(S, H, '') +
      card('داخل دردشة الموقع', 'ينتقل العميل من الكتابة إلى الصوت ويعود، في المحادثة نفسها.',
        row('إتاحته في الدردشة', toggle('places.chat.on')) + (c.on ? '<div class="ccv-tools">' + item('places.chat.home', 'في الصفحة الرئيسية للدردشة', 'بطاقة «تحدث مع المساعد» تحت بطاقة بدء المحادثة.') +
          item('places.chat.composer', 'زر بجانب خانة الكتابة', 'يبدأ المكالمة في أي وقت من المحادثة.') + item('places.chat.offer', 'دعوة من الموظف', 'يرسل الموظف دعوة من صندوق الوارد، فتظهر للعميل بطاقة يضغطها ليتحدث.') + '</div>' : '')) +
      card('في واتساب', 'تصل العميل رسالة تفتح صفحة المكالمة في المتصفح، دون تثبيت أي تطبيق. وهي ليست مكالمة واتساب.',
        row('إرسال رابط المكالمة', toggle('places.wa.on')) + (w.on ? '<div class="ccw-mi"><div><b>تفاصيل الدعوة</b><small>نص الرسالة والرابط والتذكير وما يحدث بعد المكالمة.</small></div><button type="button" class="ccw-btn sm" data-go="invite">فتح</button></div>' : ''));
  };

  B.invite = function () {
    var v = S.inv, w = S.places.wa;
    function fixed(t, d) { return '<div class="ccw-mi"><div><b>' + t + '</b><small>' + d + '</small></div><span class="ccv-res">دائماً</span></div>'; }
    function tpl(t, d) { return '<div class="ccw-mi"><div><b>' + t + '</b><small>' + d + '</small></div><span class="ccv-res">يحتاج إلى اعتماد ميتا</span></div>'; }
    return card('أين تصل الدعوة؟', '', '<div class="ccv-tools">' + item('places.wa.on', 'في واتساب', 'رسالة تفتح المكالمة في المتصفح، ثم يعود العميل إلى المحادثة.') + item('places.chat.offer', 'في دردشة الموقع', 'بطاقة يضغطها الزائر فيتحدث من مكانه.') + '</div>' + (S.places.chat.offer && !S.places.chat.on ? note('المساعد الصوتي متوقف في دردشة الموقع، فلن تظهر الدعوة فيها.', true) : '')) +
      card('متى تُرسل؟', '', row('من يرسلها من الفريق', select('inv.who', [['all', 'كل الموظفين'], ['own', 'الموظف المسندة إليه المحادثة'], ['admin', 'المديرون فقط']]), 'من زر + في المحادثة، ثم «دعوة المساعد».') +
        '<div class="ccv-tools">' + item('places.wa.ask', 'عندما يطلب العميل مكالمة', 'إذا كتب «أبغى مكالمة»، أرسلها مساعد الدردشة مباشرة.') + item('places.wa.auto', 'تلقائياً خارج أوقات العمل', 'لمن يراسلكم خارج الدوام.') + '</div>' + (w.ask ? row('رد المساعد على طلب المكالمة', area('inv.ask', 2)) : '')) +
      card('محتوى الدعوة', 'تتغير المعاينة أثناء الكتابة.', row('العنوان', input('inv.title', ' maxlength="40"')) + row('النص', area('places.wa.msg', 3)) + row('نص الزر', input('inv.btn', ' maxlength="20"'), 'حتى 20 حرفاً. في أرقام QR يظهر الرابط مكتوباً بدل الزر.') +
        row('المواضيع', area('inv.topics', 2), 'يختار الموظف أحدها عند الإرسال. افصل بينها بفاصلة.') + row('إظهار التفاصيل للعميل', toggle('inv.details'), 'الموضوع والمدة وصلاحية الرابط.')) +
      card('الرابط والتذكير', '', row('صلاحية الرابط', select('places.wa.hours', [['1', 'ساعة'], ['24', '24 ساعة'], ['72', '3 أيام']]), 'خاص بالمحادثة، ولا يكشف بيانات العميل.') + row('لمكالمة واحدة', toggle('places.wa.once'), 'يتوقف الرابط بعد انتهاء المكالمة.') +
        row('إذا فتح رابطاً منتهياً', select('inv.renew', [['true', 'يطلب رابطاً جديداً بضغطة'], ['false', 'تظهر له رسالة انتهاء فقط']]) + '<a class="ccw-lnk" href="voice-call.html?old=1" target="_blank" rel="noopener">' + I('ext') + 'عرض الصفحة التي يراها</a>') + row('تذكير إذا لم يفتحه', select('inv.remind', [['0', 'بدون تذكير'], ['1', 'بعد ساعة'], ['3', 'بعد 3 ساعات']]), 'مرة واحدة فقط.') + (v.remind !== '0' ? row('نص التذكير', area('inv.remindMsg', 2)) : '')) +
      card('بعد المكالمة', '', '<div class="ccv-tools">' + item('inv.after', 'رسالة شكر للعميل', 'إذا طلب اتصالاً من موظف، ذُكر فيها الموعد الذي اختاره.') + '</div>' + (v.after ? row('نص الرسالة', area('inv.afterMsg', 2)) : '') +
        '<div class="ccv-tools">' + fixed('بطاقة للفريق داخل المحادثة', 'الحالة والمدة والملخص والتحقق وبيانات ClickERP وطلب الاتصال.') + '</div>') +
      card('بعد 24 ساعة من آخر رسالة للعميل', 'الرقم الرسمي لا يرسل حينها إلا قالباً معتمداً. وأرقام QR ترسل في أي وقت دون قالب.', '<div class="ccv-tools">' + tpl('دعوة إلى مكالمة', 'العنوان والنص والزر كما في الأعلى.') + tpl('متابعة المحادثة', 'عند تسليمها إلى المساعد الكتابي.') + '</div><a class="ccw-lnk" href="whatsapp__templates.html">' + I('ext') + 'قوالب واتساب</a>') +
      card('عند تسليم المحادثة إلى المساعد الكتابي', 'الخيار الثاني في «دعوة المساعد».', row('ما يصل العميل', area('inv.hand', 3)) + '<a class="ccw-lnk" href="ai__chat.html">' + I('ext') + 'إعداد مساعد الدردشة</a>');
  };

  var VOICES = [['calm', 'هادئ', 'مناسب لخدمة العملاء'], ['warm', 'ودود', 'مناسب للترحيب والمبيعات'], ['firm', 'رسمي', 'مناسب للجهات الرسمية'], ['clear', 'واضح', 'مناسب لكبار السن']];
  function service() { var c = window.CCA.chain(window.CCA.load(), 'live')[0]; return c ? '<b>' + window.CCA.PROV[c.p].t + '</b> ' + ltr(c.model) + '، بمفتاح شركتكم' : 'لم يُربط مزوّد بعد'; }
  B.persona = function () {
    return card('الهوية', '', row('اسم المساعد', input('persona.name', ' maxlength="24"')) + row('عبارة الترحيب', area('persona.hello', 3), 'يبقى {الاسم} كما هو ليُستبدل باسم المساعد.') + note('يعرّف المساعد بنفسه أنه آلي في بداية كل مكالمة، ولا يمكن إيقاف ذلك.')) +
      card('الصوت', 'العينة هنا بصوت جهازك. الأصوات النهائية تُضاف عند ربط خدمة الصوت.',
        row('خدمة الصوت', '<div>' + service() + '</div><a class="ccw-lnk" href="ai__providers.html">' + I('ext') + 'تغيير المزوّد</a>', 'تعمل بمفتاح شركتكم فقط، وتكلفتها على حسابكم لدى المزوّد.') +
        row('اختيار الصوت', '<div class="ccv-voices" role="radiogroup" aria-label="الصوت">' + VOICES.map(function (v) { return '<div class="ccv-voice"><button type="button" role="radio" data-k="persona.voice" data-v="' + v[0] + '" aria-checked="' + (S.persona.voice === v[0]) + '">' + v[1] + '<small>' + v[2] + '</small></button><button type="button" class="ccw-ib" data-act="hear" aria-label="استماع إلى العينة" title="استماع">' + I('play') + '</button></div>'; }).join('') + '</div>') +
        row('السرعة', seg('persona.pace', [['slow', 'أبطأ'], ['normal', 'عادية'], ['fast', 'أسرع']]))) +
      card('أسلوب الحديث', '', row('اللهجة', seg('persona.speak', [['formal', 'فصحى مبسطة'], ['saudi', 'سعودية مهذبة']]), 'يفهم المساعد كل اللهجات، وهذا أسلوب رده فقط.') + row('الرد بلغة العميل', toggle('persona.langs'), 'إذا تحدث العميل بالإنجليزية أو الأوردية أو غيرها، أكمل المساعد بلغته.'));
  };

  B.erp = function () {
    var e = S.erp;
    return card('قاعدة المعرفة', 'المصدر نفسه الذي يجيب منه المساعد الكتابي، فلا تكتب المعلومات مرتين.',
        row('القاعدة', select('know.base', [['support', 'أسئلة الدعم'], ['recruit', 'خدمات الاستقدام']]) + '<a class="ccw-lnk" href="ai__knowledge-bases.html">' + I('ext') + 'إدارة قواعد المعرفة</a>') + row('استخدام الأسئلة المتكررة', toggle('know.faqs')) + row('تعليمات إضافية', area('know.extra', 3), 'مثال: اذكر أن فرع جدة مغلق يوم السبت.')) +
      card('الربط مع ClickERP', 'يقرأ المساعد البيانات الحية فقط، ولا يضيف ولا يعدل شيئاً في النظام.',
        (e.on ? '<div class="ccw-status ok"><i></i><div><b>متصل بنظام ClickERP</b><span>آخر فحص قبل 5 دقائق</span></div><button type="button" class="ccw-btn sm" data-act="check">' + I('refresh') + 'فحص الاتصال</button></div>' : '') + row('استخدام بيانات ClickERP', toggle('erp.on')) +
        (e.on ? '<p class="ccv-sub">متاحة لكل متصل</p><div class="ccv-tools">' + item('erp.workers', 'العاملات المتاحات', 'العدد وحتى 3 نتائج: الجنسية والمهنة والعمر والخبرة ورقم السيرة. دون الاسم أو الصورة أو الجواز.') + item('erp.prices', 'أسعار الخدمات', 'السعر المعلن، وهل يشمل الضريبة.') + item('erp.company', 'معلومات الشركة', 'الفروع وأوقات العمل والمستندات المطلوبة.') + '</div>' +
          '<p class="ccv-sub">بعد التحقق من رقم الجوال فقط</p><div class="ccv-tools">' + item('erp.contract', 'مرحلة العقد', 'رقم العقد ومرحلته وتاريخ آخر تحديث.') + item('erp.requests', 'الطلبات والشكاوى المفتوحة', 'رقم الطلب وحالته.') + '</div>' + note('إذا تعذر الوصول إلى ClickERP، اعتذر المساعد وعرض اتصالاً من موظف، وتستمر المكالمة.') : note('يجيب المساعد من قاعدة المعرفة فقط، ولا يعرض أسعاراً أو عقوداً.')));
  };

  B.human = function () {
    return card('التحويل إلى موظف', 'يسجل المساعد طلب اتصال بعد أن يؤكد العميل اسمه ورقمه على الشاشة.',
        row('عندما يطلب العميل موظفاً', toggle('human.ask')) + row('عند الغضب أو الشكوى', toggle('human.angry')) + row('عند عدم معرفة الإجابة', select('human.unknown', [['1', 'من أول سؤال'], ['2', 'بعد سؤالين'], ['3', 'بعد 3 أسئلة']])) +
        row('القسم المسؤول', select('human.dept', [['sales', 'المبيعات'], ['support', 'خدمة العملاء'], ['any', 'أول موظف متاح']])) + row('سؤال العميل عن الوقت المناسب', toggle('human.when')) + row('تنبيه القسم فوراً', toggle('human.notify'))) +
      card('التحقق من هوية العميل', '', note('تُكتب أرقام الجوال ورموز التحقق على الشاشة ولا تُنطق. الرمز صالح لمدة 5 دقائق وبحد أقصى 3 محاولات، ولا يكشف الرد هل الرقم مسجل أم لا.')) +
      card('الخصوصية', '', row('نص الموافقة قبل المكالمة', area('privacy.consent', 3), 'يظهر قبل طلب الميكروفون.') + row('حفظ نص المكالمة', toggle('privacy.transcript')) +
        (S.privacy.transcript ? row('مدة الاحتفاظ', select('privacy.keep', [['1', 'شهر'], ['3', '3 أشهر'], ['6', '6 أشهر'], ['12', '12 شهراً']]), 'يُحذف النص تلقائياً بعدها.') : '') + note('لا يُحفظ التسجيل الصوتي، ويُحفظ النص والملخص فقط.'));
  };

  B.limits = function () {
    var used = 212, l = S.limits, pc = Math.min(100, Math.round(used / Math.max(1, l.minutes) * 100)), cost = 58, cp = Math.min(100, Math.round(cost / Math.max(1, l.cap) * 100));
    return card('استهلاك هذا الشهر', 'أرقام تجريبية.', '<div class="ccv-use"><div><span>الدقائق</span><b>' + used + ' من ' + l.minutes + '</b></div><i><u style="width:' + pc + '%"></u></i></div><div class="ccv-use"><div><span>التكلفة</span><b>' + cost + ' من ' + l.cap + ' ر.س</b></div><i><u style="width:' + cp + '%"></u></i></div>' +
        (pc >= 100 || cp >= 100 ? note('بلغ الاستهلاك الحد الشهري، فيختفي زر المكالمة وتستمر الدردشة.', true) : pc >= 80 || cp >= 80 ? note('اقترب الاستهلاك من الحد الشهري.', true) : '')) +
      card('حدود الشهر', '', row('الدقائق', num('limits.minutes', 10, 20000, 'دقيقة')) + row('سقف التكلفة', num('limits.cap', 10, 50000, 'ر.س')) + note('يصلك تنبيه عند 80%. وعند 100% يختفي زر المكالمة من كل الأماكن، وتستمر الدردشة كالمعتاد.')) +
      card('حدود المكالمة', '', row('أقصى مدة', num('limits.max', 1, 30, 'دقائق'), 'يُنبَّه العميل قبل الانتهاء بـ 30 ثانية.') + row('الإنهاء عند الصمت', num('limits.silence', 10, 120, 'ثانية')) + row('المكالمات في الوقت نفسه', num('limits.same', 1, 50, 'مكالمات')));
  };

  B.calls = function () {
    return '<div class="ccv-bar"><p>مكالمات تجريبية. تُضاف هنا أي مكالمة تجريها من المعاينة.</p></div><div class="ccv-calls">' + CALLS.map(function (c, i) {
      var on = openCall === i;
      return '<div class="ccv-c"><button type="button" data-call="' + i + '" aria-expanded="' + on + '"><span><b>' + esc(c.who) + '</b><small>' + c.from + ' · ' + c.at + '</small></span><span class="s">' + esc(c.sum) + '</span><span class="ccv-res r">' + c.res + '</span><time>' + ltr(V.clock(c.secs)) + '</time>' + I('down') + '</button>' +
        (on ? '<div class="ccv-d"><div class="ccv-tr">' + c.lines.map(function (l) { return '<p><b>' + (l[0] === 'me' ? 'العميل' : 'المساعد') + '</b>' + esc(l[1]) + '</p>'; }).join('') + '</div><dl><div><dt>النتيجة</dt><dd>' + c.res + '</dd></div><div><dt>بيانات ClickERP المستخدمة</dt><dd>' + c.tools + '</dd></div><div><dt>التحقق من الهوية</dt><dd>' + (c.ok ? 'تم برمز التحقق' : 'لم يُطلب') + '</dd></div>' + (c.cost ? '<div><dt>التكلفة</dt><dd>' + c.cost + ' ر.س</dd></div>' : '') + '<div><a class="ccw-lnk" href="inbox.html">' + I('ext') + 'فتح المحادثة</a></div></dl></div>' : '') + '</div>';
    }).join('') + '</div>';
  };
  B.callbacks = function () {
    return '<div class="ccv-bar"><p>' + (fresh() ? 'بانتظار الاتصال: ' + fresh() : 'لا توجد طلبات بانتظار الاتصال') + '</p></div><div class="ccv-calls">' + BACKS.map(function (b, i) {
      return '<div class="ccv-cb"><span><b>' + esc(b.who) + '</b><small>' + ltr(b.phone) + '</small></span><p>' + esc(b.why) + '</p><small>' + esc(b.when) + '</small><select class="ccw-in" data-back="' + i + '" aria-label="حالة طلب ' + esc(b.who) + '">' + [['new', 'بانتظار الاتصال'], ['miss', 'لم يرد'], ['done', 'تم الاتصال']].map(function (o) { return '<option value="' + o[0] + '"' + (b.st === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    }).join('') + '</div>';
  };

  /* ------------------------------------------------------------------ preview */
  var page = location.hash.slice(1), view = 'site', open = false, live = null, mode = '', last = null, online = true, qr = false; // qr: the number type shown in the WhatsApp preview
  if (!B[page]) page = 'places';
  function drop() { if (live) { live.destroy(); live = null; } }
  /** The call keeps running while the preview around it is redrawn. */
  function slot(box, from) {
    var s = box.querySelector('[data-slot]'); if (!s) { drop(); return; }
    if (!live) {
      var d = document.createElement('div');
      live = V.call(d, { S: V.clone(S), color: COL, from: from, view: mode, typeLabel: view === 'wa' ? 'العودة إلى واتساب' : 'المتابعة كتابةً',
        onEnd: function (r) { last = r; addCall(r); }, onType: function () { drop(); open = false; if (view === 'site') view = 'chat'; preview(); }, onClose: view === 'page' ? null : function () { drop(); open = false; preview(); } });
    }
    s.appendChild(live.el);
  }
  function siteBg() {
    return '<div class="pv-bar"><i></i><i></i><i></i><span dir="ltr">clickandmore.sa</span></div><div class="pv-page"><div class="pv-nav"><b>كليك آند مور</b><span></span><span></span><span></span></div><div class="pv-hero-s"><span></span><span></span><span class="s"></span></div><div class="pv-grid"><span></span><span></span><span></span></div><div class="pv-sec"><span></span><span></span><span class="w"></span></div></div>';
  }
  function ended() { return last ? '<div class="ccv-done">مكالمة مع المساعد الصوتي · ' + ltr(V.clock(last.secs)) + '<br>' + esc(last.summary) + '</div>' : ''; }
  function chat() {
    var c = S.places.chat, on = V.active(S) && c.on;
    return '<div class="pv-chat ccv-chat"><div class="pv-head" style="background:' + PAINT + '"><span class="pv-av logo">C</span><div class="pv-ht"><b>كليك آند مور</b><small><i class="on"></i>متصل الآن</small></div><button type="button" class="pv-hb" data-act="shut" aria-label="إغلاق">' + I('x') + '</button></div><div class="pv-body">' +
      (on && c.home ? '<button type="button" class="pv-card pv-start" data-vc-open><div><b>تحدث مع المساعد</b><small>مكالمة صوتية، يجيب فوراً</small></div><span class="pv-go" style="background:' + COL + '">' + V.icon('voice') + '</span></button>' : '') +
      '<div class="pv-m me" style="background:' + COL + '">أبغى أعرف وين وصل عقدي</div><div class="pv-m">أهلاً بكم. يمكنكم معرفة مرحلة العقد الآن بالتحدث مع المساعد الصوتي.</div>' +
      (on && c.offer ? '<div class="ccv-inv">' + V.invite(S, { text: S.places.wa.msg, topic: V.topics(S)[0] }) + '</div>' : '') + ended() +
      '</div><div class="pv-comp"><input placeholder="اكتب رسالتك…" aria-label="رسالة" disabled>' + (on && c.composer ? '<button type="button" class="ccv-mic" data-vc-open aria-label="التحدث مع المساعد" title="التحدث مع المساعد">' + V.icon('voice') + '</button>' : '') + '<span class="pv-send" style="background:' + COL + '">' + I('send') + '</span></div></div>';
  }
  function wa() {
    var on = V.active(S) && S.places.wa.on;
    return '<div class="ccv-wa"><header><span>C</span><div><b>كليك آند مور</b><small>حساب أعمال</small></div></header><div><div class="m me">السلام عليكم، أبغى أستفسر عن عقدي<small>10:38 ص</small></div>' +
      (on ? '<div class="m">' + V.invite(S, { text: S.places.wa.msg, topic: V.topics(S)[0], wa: true, qr: qr }) + '<small>10:39 ص</small></div>' : '<div class="m">وعليكم السلام، أهلاً بكم. سيرد عليكم أحد موظفينا قريباً.<small>10:39 ص</small></div>') +
      (last && S.inv.after ? '<div class="m">' + esc(V.after(S, last)) + '<small>الآن</small></div>' : '') + '</div><footer>مراسلة</footer></div>';
  }
  function preview() {
    var box = root.querySelector('[data-stage]'); if (!box) return;
    var phone = view === 'wa' || view === 'page', call = open || view === 'page', h;
    if (!call) drop();
    box.className = 'pv-site ' + (phone ? 'phone' : 'desktop');
    if (phone) h = call ? '<div class="pv-panel"><div class="ccv-slot" data-slot></div></div>' : wa();
    else {
      var panel = call ? '<div class="ccv-slot" data-slot></div>' : view === 'chat' ? chat() : '';
      var btn = '<button type="button" class="pv-launch" style="background:' + PAINT + '" data-pv="home" aria-label="' + (panel ? 'إغلاق' : 'فتح الدردشة') + '">' + (panel ? I('x') : V.icon('type', 'pv-g')) + '</button>';
      var off = panel || (!V.active(S) && view === 'site') ? btn : V.dock(S, btn, PAINT, online);
      h = siteBg() + '<div class="pv-dock ' + L.side + '" style="' + (L.side === 'left' ? 'left' : 'right') + ':14px;bottom:14px">' + (panel ? '<div class="pv-panel">' + panel + '</div>' : '') + off + '</div>';
    }
    box.innerHTML = h;
    var ns = root.querySelector('[data-num]'); ns.hidden = view !== 'wa'; ns.value = qr ? 'qr' : '';
    slot(box, view === 'wa' ? 'wa' : view === 'chat' ? 'chat' : 'site');
    var b = box.querySelector('.pv-body, .ccv-wa > div'); if (b) b.scrollTop = b.scrollHeight;
    root.querySelectorAll('[data-view]').forEach(function (x) { x.setAttribute('aria-selected', String(x.getAttribute('data-view') === view)); });
    root.querySelector('[data-pnote]').textContent = !V.active(S) ? 'المساعد متوقف، فلا يظهر للعملاء في أي مكان.' : view === 'site' && !call && S.places.site.look === 'inside' ? 'لا زر إضافي على الموقع. يظهر المساعد بعد فتح الدردشة.' : 'اضغط الزر لتجربة المكالمة كما يراها العميل. لا يُفتح الميكروفون في المعاينة.';
  }

  /* ------------------------------------------------------------------ page */
  function tabs() {
    root.querySelector('[data-tabs]').innerHTML = TABS.map(function (t) { return '<a href="#' + t[0] + '" data-go="' + t[0] + '"' + (t[0] === page ? ' aria-current="page"' : '') + '>' + t[1] + (t[0] === 'callbacks' && fresh() ? '<em>' + fresh() + '</em>' : '') + '</a>'; }).join('');
    var bar = root.querySelector('[data-tabs]'), on = bar.querySelector('[aria-current]'); // on phones the open tab may be outside the row
    bar.scrollLeft += on.getBoundingClientRect().left + on.offsetWidth / 2 - bar.getBoundingClientRect().left - bar.offsetWidth / 2;
  }
  function body() {
    var wide = page === 'calls' || page === 'callbacks';
    root.querySelector('.ccv-grid').classList.toggle('wide', wide);
    root.querySelector('[data-body]').innerHTML = (wide ? '' : !V.ready() ? '<div class="ccv-warn ccv-need">' + note('اربط مزوّد الصوت ليعمل المساعد. المكالمات تعمل بمفتاح شركتكم فقط، وتُحتسب تكلفتها على حسابكم لدى المزوّد. الدردشة الكتابية مستمرة كالمعتاد.', true) + '<a class="ccw-btn pri" href="ai__providers.html">ربط مزوّد الصوت</a></div>' : S.on ? '' : '<div class="ccv-warn">' + note('المساعد الصوتي متوقف. يمكنك ضبط الإعدادات، ولن يظهر للعملاء حتى تشغّله.', true) + '</div>') + B[page]();
  }
  function bar() { root.querySelector('[data-save]').hidden = JSON.stringify(S) === JSON.stringify(saved); var s = root.querySelector('[data-k="on"]'); s.checked = S.on; root.querySelector('[data-state]').textContent = !S.on ? 'المساعد متوقف' : V.ready() ? 'المساعد يعمل' : 'بانتظار ربط المزوّد'; }
  var tt; function toast(m) { var t = root.querySelector('[data-toast]'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2800); }
  function go(p) {
    if (!B[p]) return; page = p; history.replaceState(null, '', '#' + p);
    var v = { persona: 'page', erp: 'page', human: 'page', places: 'site', invite: 'wa' }[p]; if (v && v !== view) { drop(); view = v; open = false; }
    tabs(); body(); preview();
  }
  root.innerHTML = '<div class="ccw-top"><nav class="ccw-crumb" aria-label="مسار التنقل"><a href="ai.html">الذكاء الاصطناعي</a><span>›</span><b>المساعد الصوتي</b></nav><label class="ccv-state"><span data-state></span><span class="ccw-sw"><input type="checkbox" role="switch" data-k="on" aria-label="تشغيل المساعد الصوتي"><i></i></span></label>' +
    '<a class="ccw-btn" href="voice-call.html" target="_blank" rel="noopener">' + I('ext') + 'تجربة صفحة المكالمة</a></div><nav class="ccv-tabs" data-tabs aria-label="أقسام المساعد الصوتي"></nav><div class="ccv-grid"><section data-body class="ccw-body"></section>' +
    '<aside class="ccw-pv" aria-label="معاينة حية"><div class="ccw-pv-bar"><div class="ccw-pv-views" role="tablist">' + VIEWS.map(function (v) { return '<button type="button" role="tab" data-view="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div></div>' +
    '<div class="ccw-pv-opts"><select class="ccw-in" data-mode aria-label="حالة المكالمة" style="width:auto;height:32px;padding-block:0"><option value="">الحالة العادية</option><option value="denied">الميكروفون مرفوض</option><option value="inapp">نافذة لا تدعم الميكروفون</option><option value="full">انتهى الرصيد</option></select><select class="ccw-in" data-num aria-label="نوع رقم واتساب" style="width:auto;height:32px;padding-block:0" hidden><option value="">رقم رسمي</option><option value="qr">رقم QR</option></select><button type="button" class="ccw-ib" data-act="reset" title="بدء المعاينة من جديد" aria-label="بدء المعاينة من جديد">' + I('refresh') + '</button></div>' +
    '<div data-stage></div><p class="ccw-pv-note" data-pnote></p></aside></div><div class="ccw-save" role="region" aria-label="حفظ التغييرات" data-save hidden><p>لديك تغييرات غير محفوظة</p><button type="button" class="ccw-btn" data-act="discard">تجاهل</button><button type="button" class="ccw-btn pri" data-act="save">حفظ التغييرات</button></div><div class="ccw-toast" role="status" aria-live="polite" data-toast hidden></div>';
  tabs(); body(); if (/persona|erp|human/.test(page)) view = 'page'; if (page === 'invite') view = 'wa'; preview(); bar();

  /** Redraws the controls without losing the one in use. */
  function changed(again) {
    if (again) { var a = document.activeElement, k = a && a.getAttribute && a.getAttribute('data-k'), v = k && a.getAttribute('data-v'); body(); if (k) { var n = root.querySelector('[data-body] [data-k="' + k + '"]' + (v ? '[data-v="' + v + '"]' : '')); if (n) n.focus({ preventScroll: true }); } }
    drop(); preview(); bar();
  }
  root.addEventListener('input', function (e) { var t = e.target, k = t.getAttribute('data-k'); if (!k || t.type === 'checkbox' || t.tagName === 'SELECT') return; if (t.type === 'number') { if (!(t.value >= +t.min && t.value <= +t.max && t.value !== '')) return; } put(k, t.value); changed(false); });
  root.addEventListener('change', function (e) {
    var t = e.target, k = t.getAttribute('data-k');
    if (t.hasAttribute('data-num')) { qr = t.value === 'qr'; drop(); open = false; preview(); return; }
    if (t.hasAttribute('data-mode')) { mode = t.value; drop(); if (view !== 'page') open = true; preview(); return; }
    if (t.hasAttribute('data-back')) { BACKS[+t.getAttribute('data-back')].st = t.value; tabs(); body(); toast('حُدّثت حالة الطلب'); return; }
    if (!k) return;
    if (t.type === 'number') { t.value = get(k); changed(page === 'limits'); return; }
    if (t.type === 'checkbox') put(k, t.checked); else if (t.tagName === 'SELECT') put(k, t.value); else return;
    if (/^places\.(chat|wa|site)/.test(k)) { view = k.split('.')[1]; open = false; }
    changed(true);
  });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t) return;
    if (t.closest('.vc')) return;
    if (t.hasAttribute('data-go')) { e.preventDefault(); go(t.getAttribute('data-go')); }
    else if (t.hasAttribute('data-view')) { view = t.getAttribute('data-view'); open = false; drop(); preview(); }
    else if (t.hasAttribute('data-vc-open')) { open = true; drop(); preview(); }
    else if (t.hasAttribute('data-pv')) { var was = open || view === 'chat'; drop(); open = false; view = was ? 'site' : 'chat'; preview(); }
    else if (t.hasAttribute('data-call')) { var i = +t.getAttribute('data-call'); openCall = openCall === i ? -1 : i; body(); root.querySelector('[data-call="' + i + '"]').focus({ preventScroll: true }); }
    else if (t.hasAttribute('data-k') && t.hasAttribute('data-v')) { put(t.getAttribute('data-k'), t.getAttribute('data-v')); if (/^places\.site/.test(t.getAttribute('data-k'))) { view = 'site'; open = false; } changed(true); }
    else switch (t.getAttribute('data-act')) {
      case 'save': saved = V.clone(S); V.save(S); bar(); toast('حُفظت التغييرات'); break;
      case 'discard': S = V.clone(saved); changed(true); toast('أُلغيت التغييرات'); break;
      case 'reset': drop(); open = false; last = null; mode = ''; root.querySelector('[data-mode]').value = ''; preview(); break;
      case 'shut': view = 'site'; preview(); break;
      case 'check': toast('في التطبيق يُفحص الاتصال بنظام ClickERP. لا يوجد ربط فعلي في هذا التصميم.'); break;
      case 'hear': hear(); break;
    }
  });
  function hear() {
    var v = window.speechSynthesis && speechSynthesis.getVoices().filter(function (x) { return /^ar/i.test(x.lang); })[0];
    if (!v) { toast('لا يوجد صوت عربي على هذا الجهاز'); return; }
    speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(S.persona.hello.replace('{الاسم}', S.persona.name)); u.voice = v; u.lang = v.lang; u.rate = S.persona.pace === 'slow' ? .85 : S.persona.pace === 'fast' ? 1.15 : 1; speechSynthesis.speak(u);
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  window.addEventListener('hashchange', function () { var p = location.hash.slice(1); if (p !== page) go(p); });
  window.addEventListener('beforeunload', function (e) { if (!root.querySelector('[data-save]').hidden) { e.preventDefault(); e.returnValue = ''; } });
})();
