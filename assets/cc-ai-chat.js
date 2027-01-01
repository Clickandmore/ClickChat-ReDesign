/* ai__chat.html: the chat assistant's settings, with a try-out beside them that says which provider answered and from where.
   Shared store and rules: cc-ai.js. The ClickERP permissions are the ones the inbox uses (cc-inbox-ai.js).
   Answers in the try-out are invented samples; no provider is called. */
(function () {
  'use strict';
  var root = document.querySelector('[data-cca]'), A = window.CCA, V = window.CCV;
  if (!root || !A) return;
  var S = A.load(), saved = A.clone(S), esc = A.esc, I = A.icon, card = A.card, note = A.note;
  var id = 'support', page = location.hash.slice(1);

  /* paths starting with «b.» belong to the robot being edited */
  function at(k) { var a = k.split('.'), l = a.pop(), o = S; a.forEach(function (x) { o = x === 'b' ? S.bots[id] : o[x]; }); return [o, l]; }
  function get(k) { var x = at(k); return x[0][x[1]]; }
  function put(k, v) { var x = at(k); x[0][x[1]] = v; }
  function row(l, c, h) { return '<div class="ccw-row"><div class="ccw-row-l"><span>' + l + '</span>' + (h ? '<small>' + h + '</small>' : '') + '</div><div class="ccw-row-c">' + c + '</div></div>'; }
  function toggle(k, l) { return '<label class="ccw-sw"><input type="checkbox" role="switch" data-k="' + k + '"' + (l ? ' aria-label="' + l + '"' : '') + (get(k) ? ' checked' : '') + '><i></i></label>'; }
  function input(k, n) { return '<input class="ccw-in" data-k="' + k + '" maxlength="' + n + '" value="' + esc(get(k)) + '">'; }
  function area(k, n) { return '<textarea class="ccw-in" rows="' + n + '" data-k="' + k + '">' + esc(get(k)) + '</textarea>'; }
  function select(k, o, l) { return '<select class="ccw-in" data-k="' + k + '"' + (l ? ' aria-label="' + l + '"' : '') + '>' + A.opts(o, get(k)) + '</select>'; }
  function seg(k, o) { return '<div class="ccw-seg" role="radiogroup">' + o.map(function (x) { return '<button type="button" role="radio" data-k="' + k + '" data-v="' + x[0] + '" aria-checked="' + (get(k) === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function item(k, t, d) { return '<div class="ccw-mi"><div><b>' + t + '</b><small>' + d + '</small></div>' + toggle(k, t) + '</div>'; }
  function link(h, t) { return '<a class="ccw-lnk" href="' + h + '">' + I('ext') + t + '</a>'; }

  var TABS = [['identity', 'الهوية والأسلوب'], ['engine', 'المزوّد والنموذج'], ['know', 'المعلومات وClickERP'], ['channels', 'القنوات'], ['human', 'التحويل وبيانات العميل'], ['gaps', 'أسئلة بلا إجابة']];
  var GAPS = [['g1', 'هل تقدمون خصماً عند استقدام عاملتين؟', 'سُئل 6 مرات'], ['g2', 'هل يمكن الدفع على أقساط؟', 'سُئل 4 مرات'], ['g3', 'هل لديكم فرع في الدمام؟', 'سُئل 3 مرات'], ['g4', 'كم مدة ضمان العاملة؟', 'سُئل مرتين']];
  var B = {};

  B.identity = function () {
    return card('الهوية', '', row('اسم الروبوت', input('b.name', 30), 'للفريق فقط. الاسم الذي يراه الزائر يُضبط في <a href="settings__website-chat__widget.html#bot">إعدادات دردشة الموقع</a>.') +
        row('تعليمات المساعد', area('b.role', 5), 'اكتبها كأنك تشرح لموظف جديد: من أنتم، وبماذا يجيب، وما الذي يتجنبه.') + row('رسالة الترحيب', area('b.hello', 2))) +
      card('أسلوب الرد', '', row('النبرة', seg('b.tone', [['professional', 'احترافية'], ['friendly', 'ودودة'], ['formal', 'رسمية'], ['casual', 'بسيطة']])) +
        row('اللهجة', select('b.dialect', [['msa', 'العربية الفصحى المبسطة'], ['auto', 'لغة العميل ولهجته'], ['saudi', 'السعودية'], ['gulf', 'الخليجية'], ['egyptian', 'المصرية'], ['levantine', 'الشامية'], ['english', 'الإنجليزية']]), 'يفهم المساعد كل اللهجات، وهذا أسلوب رده فقط.') +
        row('طول الرد', seg('b.len', [['short', 'مختصر'], ['full', 'مفصل']]))) +
      card('الرسائل الصوتية', 'يفهم المساعد رسالة العميل الصوتية في كل الأحوال.', row('الرد', seg('b.voice', [['never', 'كتابةً دائماً'], ['same', 'صوتاً إذا أرسل صوتاً']])) + note('المكالمة المباشرة إعداد مستقل في <a href="ai__voice.html">المساعد الصوتي</a>.'));
  };

  B.engine = function () {
    var pick = S.jobs.chat.split('|'), c = A.chain(S, 'chat'), auto = !pick[0] || !A.usable(S, pick[0]);
    return card('من يكتب الردود؟', 'اختيار مشترك بين كل الروبوتات.',
        '<div class="cca-eng" role="radiogroup" aria-label="المزوّد"><div class="cca-e"><button type="button" role="radio" data-eng="" aria-checked="' + auto + '"><span class="cca-logo">' + I('refresh') + '</span><span><b>تلقائي (موصى به)</b><small>أول مزوّد يعمل حسب ترتيبك، وإذا تعطل تولى التالي.</small></span></button></div>' +
        S.order.map(function (p) {
          var v = A.PROV[p], ok = A.usable(S, p), on = !auto && pick[0] === p;
          return '<div class="cca-e"><button type="button" role="radio" data-eng="' + p + '" aria-checked="' + on + '"' + (ok ? '' : ' disabled') + '>' + A.logo(p) + '<span><b>' + v.t + '</b><small>' + (ok ? 'مربوط بحسابك' : S.prov[p].key ? 'متوقف في صفحة المزوّدين' : 'غير مربوط') + '</small></span></button>' +
            (on ? '<select class="ccw-in" data-model aria-label="نموذج ' + v.t + '">' + A.opts(v.m.map(function (m) { return [m[0], m[0] + (m[1] ? ' (' + m[1] + ')' : '')]; }), pick[1]) + '</select>' : S.prov[p].key ? '' : '<button type="button" class="ccw-btn sm" data-link="' + p + '">' + I('key') + 'ربط</button>') + '</div>';
        }).join('') + '</div>') +
      card('مسار الرد', 'ما يحدث عند وصول رسالة جديدة.', '<ol class="cca-path">' + c.map(function (x, i) { return '<li><span>' + (i ? 'إذا تعطل' : 'أولاً') + '</span>' + A.logo(x.p) + '<div>' + A.who(x) + '</div></li>'; }).join('') + '<li><span>أخيراً</span><span class="cca-logo">' + I('user') + '</span><div><b>موظف</b> <em>تنتقل إليه المحادثة</em></div></li></ol>' + link('ai__providers.html', 'ترتيب المزوّدين وبقية المهام'));
  };

  var MODE = { auto: 'يرد مباشرة', ask: 'بعد موافقة موظف', hand: 'يحوّل إلى موظف', log: 'يسجلها ويُسندها' };
  var CAPS = [['contract', 'حالة العقد ومرحلته', 'من عقود العميل نفسه', ['auto', 'ask', 'hand']], ['money', 'المتبقي والفواتير', 'المبلغ وموعد الاستحقاق', ['auto', 'ask', 'hand']], ['cv', 'إرسال السير الذاتية المتاحة', 'حتى 3 سير في المرة، دون المحجوزة', ['auto', 'ask', 'hand']],
    ['book', 'الحجز وإنشاء العقد', 'لا يُحفظ إلا بموافقة موظف', ['ask', 'hand']], ['order', 'طلبات الاستقدام والتأجير ونقل الخدمات', 'لا تُحفظ إلا بموافقة موظف', ['ask', 'hand']], ['complaint', 'الشكاوى والاسترداد', 'تنتقل المحادثة إلى موظف دائماً', ['log', 'hand']]];
  B.know = function () {
    return card('قاعدة المعرفة', 'المصدر نفسه الذي يجيب منه المساعد الصوتي.', row('القاعدة', select('b.base', A.BASES) + link('ai__knowledge-bases.html', 'إدارة قواعد المعرفة')) + row('استخدام الأسئلة المتكررة', toggle('b.faqs')) +
        row('الإجابة من هذه المعلومات فقط', '<span class="cca-st ok">مفعّل دائماً</span>', 'لا يخترع المساعد أسعاراً أو سياسات، أياً كان المزوّد.') + row('عند عدم معرفة الإجابة', area('b.fallback', 2)) + (get('b.base') ? '' : note('لا توجد قاعدة معرفة لهذا الروبوت، فيجيب من تعليماته وClickERP فقط.', true))) +
      card('ماذا يفعل مع ClickERP؟', 'الصلاحيات نفسها في صندوق الوارد، وتسري على كل الروبوتات.', CAPS.map(function (c) { return '<div class="cca-cap"><div><b>' + c[1] + '</b><small>' + c[2] + '</small></div>' + select('erp.' + c[0], c[3].map(function (m) { return [m, MODE[m]]; }), c[1]) + '</div>'; }).join('') +
        item('erp.notify', 'تنبيه الموظف بما ينتظر موافقته', 'يظهر في أعلى صندوق الوارد.') + note('في واتساب يُعرف العميل برقم المحادثة. وفي الموقع لا تُعرض بيانات العقد إلا بعد رمز تحقق يصل إلى جواله.'));
  };

  B.channels = function () {
    var v = V.load();
    return card('أين يرد؟', 'اختر الروبوت لكل قناة ومتى يرد.', A.CH.map(function (x) {
        var c = S.ch[x[0]]; return '<div class="cca-c"><div><b>' + x[1] + '</b><small>' + x[2] + '</small></div>' + select('ch.' + x[0] + '.bot', [['', 'بدون روبوت']].concat(Object.keys(S.bots).map(function (k) { return [k, S.bots[k].name]; })), 'روبوت ' + x[1]) + select('ch.' + x[0] + '.when', A.WHEN, 'متى يرد على ' + x[1]).replace('<select', '<select' + (c.bot ? '' : ' disabled')) + '</div>';
      }).join('') + note('إذا كانت المحادثة مسندة إلى موظف، لا يرد المساعد فيها.')) +
      card('المكالمة الصوتية من الدردشة', '', '<div class="ccw-mi"><div><b>' + (v.on && v.places.chat.on ? 'متاحة للعميل' : 'متوقفة') + '</b><small>ينتقل العميل من الكتابة إلى الصوت ويعود، في المحادثة نفسها.</small></div><a class="ccw-btn sm" href="ai__voice.html#places">إعداد</a></div>') +
      card('شكل الدردشة في الموقع', '', '<div class="ccw-mi"><div><b>الألوان والزر والنماذج</b><small>الاسم والصورة اللذان يراهما الزائر أيضاً.</small></div><a class="ccw-btn sm" href="settings__website-chat__widget.html">فتح</a></div>');
  };

  B.human = function () {
    var d = get('b.data');
    return card('متى يحوّل إلى موظف؟', '', row('عندما يطلب العميل موظفاً', '<span class="cca-st ok">مفعّل دائماً</span>') + row('عند الغضب أو الشكوى', toggle('b.angry')) + row('بعد أسئلة بلا إجابة', select('b.misses', [['1', 'من أول سؤال'], ['2', 'بعد سؤالين'], ['3', 'بعد 3 أسئلة']])) +
        row('كلمات تحوّل مباشرة', input('b.words', 200), 'افصل بين الكلمات بفاصلة.') + row('القسم', select('b.dept', [['support', 'خدمة العملاء'], ['sales', 'المبيعات'], ['any', 'أول موظف متاح']])) + note('يصل إلى الموظف ملخص المحادثة وسبب التحويل، فلا يعيد العميل كلامه.')) +
      card('إكمال بيانات العميل', 'يسأل سؤالاً واحداً في كل مرة، ويحفظ الإجابة في بطاقة العميل.', row('تفعيل', toggle('b.data.on')) + (d.on ? '<div class="ccv-tools">' + item('b.data.name', 'الاسم', 'إذا لم يكن معروفاً.') + item('b.data.phone', 'رقم الجوال', 'في الموقع فقط، فرقم واتساب معروف.') + item('b.data.city', 'المدينة', 'لتحديد الفرع الأقرب.') + item('b.data.service', 'الخدمة المطلوبة', 'استقدام أو تأجير أو نقل خدمات.') + '</div>' +
        row('متى يسأل؟', select('b.data.when', [['after', 'بعد أول إجابة'], ['hand', 'قبل التحويل إلى موظف فقط']])) : ''));
  };

  var open = '';
  B.gaps = function () {
    return card('أسئلة لم يجد لها إجابة', 'اكتب الإجابة مرة واحدة، فتُضاف إلى قاعدة المعرفة ويجيب بها المساعدان الكتابي والصوتي.', GAPS.map(function (g) {
      var a = S.gaps[g[0]], on = open === g[0];
      return '<div class="cca-g"><div><span><b>' + g[1] + '</b><small>' + g[2] + '</small></span>' + (a ? '<span class="cca-st ok" style="flex:none">أُضيفت الإجابة</span>' : '') + '<button type="button" class="ccw-btn sm" data-gap="' + g[0] + '" aria-expanded="' + on + '">' + (on ? 'إغلاق' : a ? 'تعديل' : 'كتابة الإجابة') + '</button></div>' + (on ? '<textarea class="ccw-in" rows="2" data-k="gaps.' + g[0] + '" aria-label="إجابة: ' + g[1] + '">' + esc(a) + '</textarea>' : a ? '<p>' + esc(a) + '</p>' : '') + '</div>';
    }).join(''));
  };

  /* ------------------------------------------------------------------ try-out */
  /* [what the customer says, formal, Saudi, where the answer comes from] */
  var Q = {
    price: ['كم رسوم استقدام عاملة من كينيا؟', 'رسوم استقدام عاملة منزلية من كينيا 10,900 ريال، شاملة ضريبة القيمة المضافة.', 'استقدام عاملة منزلية من كينيا بـ 10,900 ريال شامل الضريبة.', 'base', ' وتشمل التأشيرة وتذكرة الوصول والفحص الطبي.'],
    contract: ['وين وصل عقدي؟', 'عقدكم في مرحلة إصدار التأشيرة، وهي المرحلة الرابعة من سبع. سنبلغكم عند انتقاله.', 'عقدك الحين في مرحلة إصدار التأشيرة، الرابعة من سبع. بنبلغك أول ما ينتقل.', 'contract', ''],
    money: ['كم باقي علي؟', 'المتبقي على عقدكم 4,200 ريال، ويستحق عند وصول العاملة.', 'باقي عليك 4,200 ريال، تستحق عند وصول العاملة.', 'money', ''],
    book: ['أبغى أحجز السيرة D-118', 'جهزت طلب الحجز، وسيصلكم التأكيد بعد مراجعته من أحد موظفينا.', 'جهزت لك طلب الحجز، وبيوصلك التأكيد بعد ما يراجعه الموظف.', 'book', ''],
    call: ['أبغى مكالمة بدل الكتابة', '', '', 'call', ''],
    gap: [GAPS[0][1], '', '', 'gap', ''],
    human: ['أبغى أكلم موظف', '', '', 'human', '']
  };
  var view = 'web', fail = '', chat = [], miss = 0, done = false, asked = false;
  function reset() { chat = [{ w: 'bot', t: get('b.hello') }]; miss = 0; done = false; asked = false; }
  function dept() { return { support: 'خدمة العملاء', sales: 'المبيعات', any: 'أول موظف متاح' }[get('b.dept')]; }
  function hand(why) { chat.push({ w: 'evt', t: 'انتقلت المحادثة إلى ' + dept() + '. السبب: ' + why }); done = true; }
  function ask(k) {
    var q = Q[k], b = S.bots[id], c = A.chain(S, 'chat'), skipped = fail ? c.shift() : null, e = c[0], src, mode;
    chat.push({ w: 'me', t: q[0] });
    function say(t, s) { chat.push({ w: 'bot', t: t, s: s + ' · ' + A.PROV[e.p].t + ' ' + e.model }); }
    if (k === 'human' || String(b.words).split(/[,،]/).some(function (w) { w = w.trim(); return w && q[0].indexOf(w) >= 0; })) return hand('طلب العميل موظفاً');
    if (skipped) chat.push({ w: 'evt', t: 'تعذر الاتصال بـ ' + A.PROV[skipped.p].t + (e ? '، وتولى ' + A.PROV[e.p].t + ' الرد. لا يشعر العميل بذلك.' : '، ولا يوجد بديل.') });
    if (!e) return hand('تعطل مزوّد الذكاء');
    if (k === 'call') {
      var v = V.load(), on = v.on && (view === 'wa' ? v.places.wa.on && v.places.wa.ask : v.places.chat.on);
      if (!on) return hand('طلب العميل مكالمة، والمساعد الصوتي متوقف');
      say('بكل سرور. اضغطوا الزر للتحدث مع مساعدنا الصوتي الآن، دون تثبيت أي تطبيق.', 'دعوة'); chat[chat.length - 1].link = true; return;
    }
    if (k === 'gap') {
      if (S.gaps.g1 && b.base) return say(S.gaps.g1, 'من قاعدة المعرفة');
      miss++; say(b.fallback, 'لا توجد معلومة'); if (miss >= +b.misses) hand('سؤال بلا إجابة'); return;
    }
    if (k === 'price') { if (!b.base && !b.faqs) { miss++; say(b.fallback, 'لا توجد معلومة'); if (miss >= +b.misses) hand('سؤال بلا إجابة'); return; } src = b.base ? 'من قاعدة المعرفة' : 'من الأسئلة المتكررة'; }
    else {
      mode = S.erp[q[3]]; src = 'من ClickERP';
      if (mode === 'hand') return hand('هذا الطلب يتولاه موظف');
      if (view === 'web' && !asked) { asked = true; say('لعرض بيانات العقد أحتاج إلى التحقق من هويتكم. اكتبوا رقم الجوال المسجل ليصلكم رمز التحقق.', 'تحقق'); chat.push({ w: 'evt', t: 'أدخل العميل الرمز الصحيح (معاينة)' }); }
      if (mode === 'ask' && k !== 'book') { chat.push({ w: 'evt', t: 'الرد جاهز، وبانتظار موافقة الموظف قبل إرساله' }); return; }
    }
    say(q[/^(saudi|gulf|auto)$/.test(b.dialect) ? 2 : 1] + (b.len === 'full' ? q[4] : ''), src);
    if (k === 'book') chat.push({ w: 'evt', t: 'طلب الحجز بانتظار موافقة الموظف في صندوق الوارد' });
    if (b.data.on && b.data.when === 'after' && !chat.named && (b.data.name || b.data.service)) { chat.named = true; say(b.data.name ? 'هل تتكرمون بذكر الاسم لنخدمكم بشكل أفضل؟' : 'ما الخدمة التي ترغبون فيها: استقدام أم تأجير أم نقل خدمات؟', 'إكمال البيانات'); }
  }
  function stage() {
    var box = root.querySelector('[data-stage]'), b = S.bots[id], wa = view === 'wa', off = !b.on, body = off ? '<div class="cca-evt">الروبوت متوقف، فتصل الرسائل إلى الموظفين مباشرة.</div>' : chat.map(function (m) {
      if (m.w === 'evt') return '<div class="cca-evt">' + esc(m.t) + '</div>';
      return '<div class="' + (wa ? 'm' : 'pv-m') + (m.w === 'me' ? ' me' : '') + '"' + (m.w === 'me' && !wa ? ' style="background:#2C4473"' : '') + '>' + esc(m.t) + (m.link ? '<a class="cca-call" href="voice-call.html?from=' + (wa ? 'wa' : 'chat') + '" target="_blank" rel="noopener">' + I('voice') + 'التحدث مع المساعد</a>' : '') + (m.s ? '<span class="cca-src">' + esc(m.s) + '</span>' : '') + '</div>';
    }).join('');
    var tries = '<div class="cca-try">' + (off ? '' : done ? '<div><button type="button" data-act="reset">بدء محادثة جديدة</button></div>' : '<small>اختر ما يكتبه العميل</small><div>' + Object.keys(Q).map(function (k) { return '<button type="button" data-q="' + k + '">' + Q[k][0] + '</button>'; }).join('') + '</div>') + '</div>';
    box.innerHTML = wa ? '<div class="ccv-wa"><header><span>C</span><div><b>كليك آند مور</b><small>حساب أعمال</small></div></header><div>' + body + '</div>' + tries + '</div>'
      : '<div class="pv-chat" style="display:flex;flex-direction:column"><div class="pv-head" style="background:#2C4473"><span class="pv-av logo">C</span><div class="pv-ht"><b>كليك آند مور</b><small>مساعد آلي</small></div></div><div class="pv-body">' + body + '</div>' + tries + '</div>';
    var l = box.querySelector(wa ? '.ccv-wa > div' : '.pv-body'); l.scrollTop = l.scrollHeight;
    root.querySelectorAll('[data-view]').forEach(function (x) { x.setAttribute('aria-selected', String(x.getAttribute('data-view') === view)); });
  }

  /* ------------------------------------------------------------------ page */
  if (!B[page]) page = 'identity';
  root.innerHTML = '<div class="ccw-top"><nav class="ccw-crumb" aria-label="مسار التنقل"><a href="ai.html">الذكاء الاصطناعي</a><span>›</span><b>مساعد الدردشة</b></nav><select class="ccw-in cca-bots" data-bot aria-label="الروبوت"></select><label class="ccv-state"><span data-state></span><span class="ccw-sw"><input type="checkbox" role="switch" data-k="b.on" aria-label="تشغيل الروبوت"><i></i></span></label><a class="ccw-btn" href="ai__chatbots.html">كل الروبوتات</a></div>' +
    '<nav class="ccv-tabs" data-tabs aria-label="أقسام مساعد الدردشة"></nav><div class="ccv-grid"><section data-body class="ccw-body"></section><aside class="ccw-pv" aria-label="تجربة المساعد"><div class="ccw-pv-bar"><div class="ccw-pv-views" role="tablist"><button type="button" role="tab" data-view="web">الموقع</button><button type="button" role="tab" data-view="wa">واتساب</button></div></div>' +
    '<div class="ccw-pv-opts"><select class="ccw-in" data-fail aria-label="حالة المزوّد" style="width:auto;height:32px;padding-block:0"><option value="">المزوّد يعمل</option><option value="1">المزوّد الأول متعطل</option></select><button type="button" class="ccw-ib" data-act="reset" title="بدء محادثة جديدة" aria-label="بدء محادثة جديدة">' + I('refresh') + '</button></div><div class="cca-stage" data-stage></div><p class="ccw-pv-note">إجابات تجريبية بالفصحى أو السعودية. يظهر تحت كل رد مصدره ومن كتبه، ولا يراهما العميل.</p></aside></div>' +
    '<div class="ccw-save" role="region" aria-label="حفظ التغييرات" data-save hidden><p>لديك تغييرات غير محفوظة</p><button type="button" class="ccw-btn" data-act="discard">تجاهل</button><button type="button" class="ccw-btn pri" data-act="save">حفظ التغييرات</button></div>';
  function tabs() {
    var bar = root.querySelector('[data-tabs]'), n = GAPS.filter(function (g) { return !S.gaps[g[0]]; }).length;
    bar.innerHTML = TABS.map(function (t) { return '<a href="#' + t[0] + '" data-go="' + t[0] + '"' + (t[0] === page ? ' aria-current="page"' : '') + '>' + t[1] + (t[0] === 'gaps' && n ? '<em>' + n + '</em>' : '') + '</a>'; }).join('');
    var on = bar.querySelector('[aria-current]'); bar.scrollLeft += on.getBoundingClientRect().left + on.offsetWidth / 2 - bar.getBoundingClientRect().left - bar.offsetWidth / 2;
  }
  function bar() {
    root.querySelector('[data-save]').hidden = JSON.stringify(S) === JSON.stringify(saved);
    root.querySelector('.ccv-state input').checked = get('b.on'); root.querySelector('[data-state]').textContent = get('b.on') ? 'يعمل' : 'متوقف';
    root.querySelector('[data-bot]').innerHTML = A.opts(Object.keys(S.bots).map(function (k) { return [k, S.bots[k].name]; }), id);
  }
  function body() {
    var a = document.activeElement, s = a && root.contains(a) && ['data-k', 'data-eng', 'data-gap'].filter(function (k) { return a.hasAttribute(k); })[0], sel = s && '[' + s + '="' + a.getAttribute(s) + '"]' + (a.hasAttribute('data-v') ? '[data-v="' + a.getAttribute('data-v') + '"]' : '');
    root.querySelector('[data-body]').innerHTML = B[page](); var n = sel && root.querySelector('[data-body] ' + sel); if (n) n.focus({ preventScroll: true });
  }
  function all() { tabs(); body(); bar(); reset(); stage(); }
  function go(p) { if (!B[p]) return; page = p; history.replaceState(null, '', '#' + p); tabs(); body(); }
  all();

  root.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-k'); if (!k || t.type === 'checkbox' || t.tagName === 'SELECT') return;
    put(k, t.value); bar(); if (k.indexOf('gaps') === 0) tabs(); reset(); stage();
  });
  root.addEventListener('change', function (e) {
    var t = e.target, k = t.getAttribute('data-k'); if (t.closest('dialog')) return;
    if (t.hasAttribute('data-bot')) { id = t.value; all(); return; }
    if (t.hasAttribute('data-fail')) { fail = t.value; reset(); stage(); return; }
    if (t.hasAttribute('data-model')) { S.jobs.chat = S.jobs.chat.split('|')[0] + '|' + t.value; body(); bar(); reset(); stage(); return; }
    if (!k) return;
    if (t.type === 'checkbox') put(k, t.checked); else if (t.tagName === 'SELECT') put(k, t.value); else return;
    body(); bar(); reset(); stage();
  });
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t || t.closest('dialog')) return;
    if (t.hasAttribute('data-go')) { e.preventDefault(); go(t.getAttribute('data-go')); }
    else if (t.hasAttribute('data-view')) { view = t.getAttribute('data-view'); reset(); stage(); }
    else if (t.hasAttribute('data-q')) { ask(t.getAttribute('data-q')); stage(); var f = root.querySelector('.cca-try button'); if (f) f.focus({ preventScroll: true }); }
    else if (t.hasAttribute('data-gap')) { var g = t.getAttribute('data-gap'); open = open === g ? '' : g; body(); var a = root.querySelector('[data-k="gaps.' + g + '"]'); if (a) a.focus(); }
    else if (t.hasAttribute('data-eng')) { var p = t.getAttribute('data-eng'); S.jobs.chat = p ? p + '|' + (S.prov[p].model || A.PROV[p].def) : ''; body(); bar(); reset(); stage(); }
    else if (t.hasAttribute('data-link')) { var q = t.getAttribute('data-link'); A.connect(S, q, function (m) { /* a key is saved at once, the rest of the page still waits for «حفظ» */ saved.prov = A.clone(S.prov); A.save(saved); body(); bar(); reset(); stage(); A.toast(m); }); }
    else if (t.hasAttribute('data-k') && t.hasAttribute('data-v')) { put(t.getAttribute('data-k'), t.getAttribute('data-v')); body(); bar(); reset(); stage(); }
    else switch (t.getAttribute('data-act')) {
      case 'save': saved = A.clone(S); A.save(S); bar(); A.toast('حُفظت التغييرات'); break;
      case 'discard': S = A.clone(saved); all(); A.toast('أُلغيت التغييرات'); break;
      case 'reset': reset(); stage(); break;
    }
  });
  window.addEventListener('hashchange', function () { var p = location.hash.slice(1); if (p !== page) go(p); });
  window.addEventListener('beforeunload', function (e) { if (!root.querySelector('[data-save]').hidden) { e.preventDefault(); e.returnValue = ''; } });
})();
