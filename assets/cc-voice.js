/* The voice assistant, shared by every place it appears in:
     ai__voice.html                       its settings and the live preview (cc-voice-page.js)
     settings__website-chat__widget.html  the option to show it on the client's website (cc-widget.js)
     voice-call.html                      the page a WhatsApp link opens (cc-voice-link.js)
     the inbox                            the invitation and the card of a finished call (cc-inbox-voice.js)
   One settings store (localStorage) and one call screen: CCV.call(el, options).

   This is a design: nothing is recorded, no microphone is opened, and the ClickERP answers are invented samples.
   The customer's side is acted out by picking a sentence. In the app the call runs over WebRTC, the tools run on the
   server only, and the contract is read with the number verified on the call, never with one the customer says. */
(function () {
  'use strict';
  var KEY = 'ccVoice.v1', LAST = 'ccVoiceLast';

  var D = {
    on: true,
    places: {
      site: { on: true, look: 'stack', label: 'تحدث معنا', offline: true },
      chat: { on: true, home: true, composer: true, offer: true },
      wa: { on: true, hours: '24', once: true, ask: true, auto: false, msg: 'يسعدنا خدمتكم. يمكنكم التحدث الآن مع المساعد الصوتي، والسؤال عن الخدمات والأسعار وحالة العقد.' }
    },
    inv: {
      who: 'all', title: 'مكالمة مع المساعد الصوتي', btn: 'ابدأ المكالمة', topics: 'استفسار عام، حالة العقد، اختيار سيرة ذاتية، الأسعار والمستندات المطلوبة', details: true,
      ask: 'بكل سرور. يمكنكم التحدث مع مساعدنا الصوتي الآن، دون تثبيت أي تطبيق.', remind: '3', remindMsg: 'نذكركم بأن مساعدنا الصوتي جاهز للتحدث معكم متى شئتم.', renew: true,
      after: true, afterMsg: 'شكراً لتحدثكم معنا. يسعدنا الرد على أي استفسار آخر هنا.', hand: 'سيتابع معكم مساعدنا الآلي الآن، ويمكنكم طلب موظف في أي وقت. كيف يمكننا خدمتكم؟'
    },
    persona: { name: 'مساعد كليك', voice: 'calm', speak: 'formal', langs: true, pace: 'normal', hello: 'أهلاً بكم، أنا {الاسم}، مساعد آلي. كيف يمكنني خدمتكم؟' },
    know: { base: 'support', faqs: true, extra: '' },
    erp: { on: true, workers: true, prices: true, company: true, contract: true, requests: true },
    human: { ask: true, angry: true, unknown: '1', dept: 'sales', when: true, notify: true },
    privacy: { consent: 'ستتحدث مع مساعد آلي، وقد يُحفظ نص المكالمة لتحسين الخدمة.', transcript: true, keep: '6' },
    limits: { max: 5, silence: 30, minutes: 500, cap: 300, same: 3 }
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(a, b) {
    Object.keys(b || {}).forEach(function (k) {
      if (!(k in a)) return;
      if (a[k] && typeof a[k] === 'object') { if (b[k] && typeof b[k] === 'object') merge(a[k], b[k]); } else if (typeof b[k] === typeof a[k]) a[k] = b[k];
    });
    return a;
  }
  function load() { try { return merge(clone(D), JSON.parse(localStorage.getItem(KEY))); } catch (e) { return clone(D); } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ltr(s) { return '<bdi dir="ltr">' + esc(s) + '</bdi>'; }
  function clock(s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  var P = {
    voice: '<path d="M3 10v4"/><path d="M7.5 6v12"/><path d="M12 3v18"/><path d="M16.5 7v10"/><path d="M21 10v4"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    micOff: '<path d="m2 2 20 20"/><path d="M18.9 13.2A7.1 7.1 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.3V5a3 3 0 0 0-5.7-1.3"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1"/><path d="M12 19v3"/>',
    end: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    type: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h.01"/><path d="M12 12h.01"/><path d="M16 12h.01"/>',
    sound: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    soundOff: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
    out: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    redo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'
  };
  function I(n, cls) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || 'vc-i') + '" aria-hidden="true">' + P[n] + '</svg>'; }

  /* ------------------------------------------------------------------ what is said
     [formal, Saudi]: the setting «أسلوب الحديث» picks one. Only what the assistant says changes, never the interface. */
  var T = {
    wait: ['لحظة من فضلكم، أتحقق من ذلك.', 'لحظة بس، أتأكد لك.'],
    workers: ['يتوفر لدينا الآن ثلاث عاملات منزليات من الفلبين بخبرة سابقة. تظهر التفاصيل على الشاشة. هل يناسبكم أحد هذه الخيارات؟', 'عندنا الحين ثلاث عاملات منزليات من الفلبين وعندهم خبرة. التفاصيل قدامك على الشاشة، يناسبك أحد منهم؟'],
    price: ['رسوم استقدام عاملة منزلية من كينيا 10,900 ريال، شاملة ضريبة القيمة المضافة. هل ترغبون في معرفة المستندات المطلوبة؟', 'رسوم استقدام عاملة منزلية من كينيا 10,900 ريال شاملة الضريبة. تبغى تعرف المستندات المطلوبة؟'],
    verify: ['لعرض بيانات العقد أحتاج إلى التحقق من هويتكم. اكتبوا رقم الجوال المسجل على الشاشة، دون نطقه.', 'عشان أعرض بيانات العقد لازم أتحقق من هويتك. اكتب رقم جوالك المسجل على الشاشة، لا تقوله بصوتك.'],
    contract: ['شكراً لكم، تم التحقق. عقد الاستقدام في مرحلة إصدار التأشيرة، وهي المرحلة الرابعة من سبع. لا أستطيع تأكيد موعد الوصول، وسنبلغكم عند انتقال العقد.', 'شكراً لك، تم التحقق. عقدك الحين في مرحلة إصدار التأشيرة، الرابعة من سبع. ما أقدر أأكد لك موعد الوصول، وبنبلغك أول ما ينتقل العقد.'],
    unknown: ['ليست لدي معلومة مؤكدة عن ذلك. هل ترغبون في أن يتصل بكم أحد موظفينا؟', 'ما عندي معلومة مؤكدة عن هذا. تبغى موظف يتصل عليك؟'],
    human: ['بالتأكيد. أكدوا الاسم ورقم الجوال على الشاشة، وسيتصل بكم أحد موظفينا.', 'أكيد. أكد الاسم ورقم الجوال على الشاشة، وبيتصل عليك موظف.'],
    booked: ['سجلت طلبكم، وسيتصل بكم أحد موظفينا في الوقت الذي اخترتموه. هل أساعدكم في شيء آخر؟', 'سجلت طلبك، وبيتصل عليك موظف في الوقت اللي اخترته. تبغى شي ثاني؟'],
    off: ['هذه المعلومة غير متاحة لدي الآن. هل ترغبون في أن يتصل بكم أحد موظفينا؟', 'هالمعلومة مو متاحة عندي الحين. تبغى موظف يتصل عليك؟'],
    bye: ['شكراً لتواصلكم معنا. مع السلامة.', 'شكراً لتواصلك معنا. مع السلامة.']
  };
  /* what the customer may say in the design */
  var ASK = [
    { k: 'workers', s: 'أبغى عاملة منزلية من الفلبين', t: 'البحث عن عاملة', tool: 'workers' },
    { k: 'price', s: 'كم رسوم الاستقدام من كينيا؟', t: 'السؤال عن السعر', tool: 'prices' },
    { k: 'contract', s: 'وين وصل عقدي؟', t: 'السؤال عن العقد', tool: 'contract' },
    { k: 'unknown', s: 'تعطوني خصم لو أخذت عاملتين؟', t: 'طلب خصم' },
    { k: 'human', s: 'أبغى أكلم موظف', t: 'طلب موظف' }
  ];
  var TOOL = { workers: 'العاملات المتاحات', prices: 'أسعار الخدمات', contract: 'مرحلة العقد' };
  var SUM = {
    workers: 'سأل عن عاملة منزلية من الفلبين، وعُرضت عليه ثلاث سير متاحة.', price: 'سأل عن رسوم الاستقدام من كينيا.', contract: 'تحقق من هويته، وعرف مرحلة عقده.',
    unknown: 'سأل عن خصم، ولا توجد لدى المساعد معلومة مؤكدة.', human: 'طلب التحدث إلى موظف.'
  };

  function offers() {
    return '<div class="vc-card"><header>متاحات الآن</header>' + [['W-318', '29 سنة', 'خبرة 4 سنوات'], ['W-322', '34 سنة', 'خبرة 7 سنوات'], ['W-327', '26 سنة', 'خبرة سنتين']].map(function (o) {
      return '<div class="vc-of"><b>' + ltr(o[0]) + '</b><span>الفلبين · ' + o[1] + '</span><small>' + o[2] + '</small></div>';
    }).join('') + '</div>';
  }
  function priceCard() { return '<div class="vc-card vc-pr"><span>استقدام عاملة منزلية · كينيا</span><b>10,900 ر.س</b><small>شامل ضريبة القيمة المضافة</small></div>'; }
  function stageCard() {
    var h = ''; for (var i = 0; i < 7; i++) h += '<i class="' + (i < 3 ? 'done' : i === 3 ? 'now' : '') + '"></i>';
    return '<div class="vc-card"><header>عقد الاستقدام ' + ltr('RC-2041') + '</header><div class="vc-stg" role="img" aria-label="المرحلة 4 من 7">' + h + '</div><p><b>قيد إصدار التأشيرة</b><small>المرحلة 4 من 7</small></p></div>';
  }

  /* ------------------------------------------------------------------ the call screen
     o: S (settings), color (the chat's colour), from: site | chat | wa, sound (read aloud), brand,
        onType(call) «المتابعة كتابةً», onClose(), onEnd(call), typeLabel, note (false hides the design note) */
  function call(el, o) {
    var S = o.S, say = S.persona.speak === 'saudi' ? 1 : 0, sound = !!o.sound, muted = false, state = '', secs = 0, tick = 0, wait = 0, alive = true;
    var rec = { from: o.from, secs: 0, lines: [], tools: [], topics: [], verified: false, callback: null };
    el.className = 'vc' + (o.cls ? ' ' + o.cls : '');
    el.style.setProperty('--vc', o.color || '#2C4473');
    function $(s) { return el.querySelector(s); }
    function text(t) { return t.replace('{الاسم}', S.persona.name); }

    function head(sub, timer) {
      return '<header class="vc-h"><span class="vc-av">' + I('voice') + '</span><div><b>' + esc(S.persona.name) + '</b><small>' + sub + '</small></div>' + (timer ? '<time data-t>0:00</time>' : '') +
        (o.onClose ? '<button type="button" class="vc-x" data-v="close" aria-label="إغلاق">' + I('end') + '</button>' : '') + '</header>';
    }
    function bars() { var h = ''; for (var i = 0; i < 27; i++) h += '<i style="--n:' + i + ';--h:' + (0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .55))).toFixed(2) + '"></i>'; return h; }

    function consent() {
      el.innerHTML = head('مساعد آلي', false) + '<div class="vc-c"><div class="vc-wave" data-s="idle" aria-hidden="true">' + bars() + '</div><h2>تحدث مع ' + esc(S.persona.name) + '</h2>' +
        '<p>' + esc(S.privacy.consent) + '</p><ul><li>' + I('mic') + 'سيطلب المتصفح إذن استخدام الميكروفون</li><li>' + I('shield') + 'لا تذكر رقم الهوية أو رمز التحقق بصوتك</li></ul></div>' +
        '<footer class="vc-f col"><button type="button" class="vc-b pri" data-v="go">' + I('mic') + 'موافق، ابدأ المكالمة</button><button type="button" class="vc-b" data-v="type">' + esc(o.typeLabel || 'المتابعة كتابةً') + '</button></footer>';
    }
    function notice(title, body, again, extra) {
      el.innerHTML = head('مساعد آلي', false) + '<div class="vc-c"><span class="vc-big">' + I('alert') + '</span><h2>' + title + '</h2><p>' + body + '</p></div><footer class="vc-f col">' +
        (extra || '') + (again ? '<button type="button" class="vc-b pri" data-v="go">' + again + '</button>' : '') + '<button type="button" class="vc-b' + (again || extra ? '' : ' pri') + '" data-v="type">' + esc(o.typeLabel || 'المتابعة كتابةً') + '</button></footer>';
    }
    function start() {
      el.innerHTML = head('مساعد آلي', true) + '<div class="vc-top"><div class="vc-wave" aria-hidden="true">' + bars() + '</div><p class="vc-st" role="status"></p></div>' +
        '<div class="vc-log" aria-live="polite"></div><div class="vc-try" hidden><small>معاينة: اختر ما يقوله العميل</small><div>' + ASK.map(function (a) { return '<button type="button" data-ask="' + a.k + '">' + a.s + '</button>'; }).join('') + '</div></div>' +
        '<footer class="vc-f"><button type="button" class="vc-r" data-v="mute" aria-pressed="false">' + I('mic') + '<span>كتم</span></button><button type="button" class="vc-r end" data-v="end">' + I('end') + '<span>إنهاء</span></button><button type="button" class="vc-r" data-v="type">' + I('type') + '<span>كتابة</span></button>' +
        '<button type="button" class="vc-r" data-v="sound" aria-pressed="' + sound + '">' + I(sound ? 'sound' : 'soundOff') + '<span>الصوت</span></button></footer>';
      set('connect');
      later(function () {
        $('.vc-try').hidden = false;
        tick = setInterval(function () {
          if (!el.isConnected && !o.keep) { stop(); return; }
          secs++; var t = $('[data-t]'), max = S.limits.max * 60; if (t) { t.textContent = clock(secs); t.classList.toggle('late', max - secs <= 30); }
          if (max - secs === 30) line('sys', 'تنتهي المكالمة بعد 30 ثانية');
          if (secs >= max) finish('انتهت المدة المتاحة للمكالمة');
        }, 1000);
        speak(text(S.persona.hello));
      }, 1300);
    }
    var LABEL = { connect: 'جارٍ الاتصال', listen: 'يستمع إليكم', think: 'يبحث عن الإجابة', say: 'يتحدث', form: 'بانتظار إدخال البيانات', muted: 'الميكروفون مكتوم' };
    function set(s) { state = s; var w = $('.vc-wave'), p = $('.vc-st'), v = s === 'listen' && muted ? 'muted' : s; if (w) w.setAttribute('data-s', v); if (p) p.textContent = LABEL[v]; }
    function later(fn, ms) { clearTimeout(wait); wait = setTimeout(function () { if (alive) fn(); }, ms); }
    function add(node) { var l = $('.vc-log'); if (!l) return; l.appendChild(node); l.scrollTop = l.scrollHeight; }
    function line(who, t) {
      var d = document.createElement('p'); d.className = 'vc-l ' + who; d.textContent = t; add(d);
      if (who !== 'sys') rec.lines.push([who, t]);
    }
    function card(html) { var d = document.createElement('div'); d.innerHTML = html; add(d.firstChild); return $('.vc-log').lastChild; }
    function hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
    /** Says it: aloud when the sound is on and the browser has an Arabic voice, otherwise for as long as it takes to read. */
    function speak(t, then) {
      line('bot', t); set('say'); hush();
      var done = function () { done = function () {}; if (!alive) return; set('listen'); if (then) then(); };
      var v = sound && window.speechSynthesis && speechSynthesis.getVoices().filter(function (x) { return /^ar/i.test(x.lang); })[0];
      if (v) {
        var u = new SpeechSynthesisUtterance(t), fin = done, mine = function () { if (speaking === u) fin(); }; speaking = u;
        u.voice = v; u.lang = v.lang; u.rate = S.persona.pace === 'slow' ? .85 : S.persona.pace === 'fast' ? 1.15 : 1; u.onend = mine; u.onerror = mine; speechSynthesis.speak(u);
        later(mine, 4000 + t.length * 130);
      } else { speaking = null; later(function () { done(); }, Math.min(5200, 900 + t.length * 28)); }
    }
    var speaking = null;
    function tool(k) { if (rec.tools.indexOf(TOOL[k]) < 0) rec.tools.push(TOOL[k]); }

    function heard(a) {
      clearTimeout(wait); speaking = null; hush();
      el.querySelectorAll('.vc-form').forEach(function (f) { f.remove(); });
      line('me', a.s); if (rec.topics.indexOf(a.k) < 0) rec.topics.push(a.k);
      set('think');
      later(function () {
        if (a.k === 'human') return S.human.ask ? speak(T.human[say], callback) : speak(T.off[say], callback);
        if (a.k === 'unknown') return speak(T.unknown[say], callback);
        if (!S.erp.on || !S.erp[a.tool]) return speak(T.off[say], callback);
        if (a.k === 'contract' && !rec.verified) return speak(T.verify[say], verify);
        line('bot', T.wait[say]); set('think');
        later(function () { answer(a.k); }, 1400);
      }, 700);
    }
    function answer(k) {
      if (k === 'workers') { tool('workers'); speak(T.workers[say]); card(offers()); }
      else if (k === 'price') { tool('prices'); speak(T.price[say]); card(priceCard()); }
      else { tool('contract'); speak(T.contract[say]); card(stageCard()); }
    }
    /** The number and the code are typed, never spoken. An unknown number gets the same answer as a known one. */
    function verify() {
      set('form');
      var f = card('<form class="vc-card vc-form" novalidate><header>' + I('shield') + 'التحقق من الهوية</header><label>رقم الجوال المسجل<input inputmode="tel" dir="ltr" maxlength="10" autocomplete="tel" placeholder="05XXXXXXXX" name="p"></label><p class="vc-er" role="alert"></p><button class="vc-b pri">إرسال رمز التحقق</button></form>'), step = 1, tries = 3, er = f.querySelector('.vc-er');
      f.querySelector('input').focus({ preventScroll: true });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var i = f.querySelector('input'), v = digits(i.value);
        if (step === 1) {
          if (!/^05\d{8}$/.test(v)) { er.textContent = 'اكتب الرقم كاملاً بهذا الشكل: 05XXXXXXXX'; i.focus(); return; }
          step = 2; er.textContent = '';
          f.querySelector('label').innerHTML = 'رمز التحقق<input inputmode="numeric" dir="ltr" maxlength="4" autocomplete="one-time-code" name="c">';
          f.querySelector('label').insertAdjacentHTML('afterend', '<p class="vc-hn">إن كان الرقم مسجلاً لدينا فسيصل إليه رمز صالح لمدة 5 دقائق. رمز المعاينة: ' + ltr('4826') + '</p>');
          f.querySelector('button').textContent = 'تأكيد'; f.querySelector('input').focus({ preventScroll: true }); var l = $('.vc-log'); l.scrollTop = l.scrollHeight; return;
        }
        if (v !== '4826') {
          if (--tries) { er.textContent = 'الرمز غير صحيح. المحاولات المتبقية: ' + tries; i.select(); return; }
          f.remove(); line('sys', 'تعذر التحقق بعد 3 محاولات'); speak(T.off[say], callback); return;
        }
        rec.verified = true; f.remove(); line('sys', 'تم التحقق من رقم الجوال'); set('think'); later(function () { answer('contract'); }, 900);
      });
    }
    function callback() {
      set('form');
      var f = card('<form class="vc-card vc-form" novalidate><header>طلب اتصال من موظف</header><label>الاسم<input name="n" autocomplete="name" maxlength="40"></label><label>رقم الجوال<input name="p" inputmode="tel" dir="ltr" maxlength="10" autocomplete="tel" placeholder="05XXXXXXXX"></label>' +
        (S.human.when ? '<label>الوقت المناسب<select name="w"><option>في أقرب وقت</option><option>اليوم، من 4 إلى 6 مساءً</option><option>غداً، من 10 إلى 12 صباحاً</option></select></label>' : '') + '<p class="vc-er" role="alert"></p><button class="vc-b pri">تأكيد الطلب</button></form>');
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var n = f.elements.n.value.trim(), p = digits(f.elements.p.value), er = f.querySelector('.vc-er');
        if (!n) { er.textContent = 'اكتب الاسم'; f.elements.n.focus(); return; }
        if (!/^05\d{8}$/.test(p)) { er.textContent = 'اكتب الرقم كاملاً بهذا الشكل: 05XXXXXXXX'; f.elements.p.focus(); return; }
        rec.callback = { name: n, phone: p, when: f.elements.w ? f.elements.w.value : 'في أقرب وقت' };
        f.remove(); line('sys', 'سُجل طلب الاتصال · ' + rec.callback.when); speak(T.booked[say]);
      });
    }
    function digits(v) { return v.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/\D/g, ''); }

    function stop() { clearInterval(tick); clearTimeout(wait); speaking = null; hush(); }
    function seal() { if (rec.done || !secs) return; rec.done = true; rec.secs = secs; rec.summary = summary(rec); if (o.onEnd) o.onEnd(rec); }
    function finish(why) {
      stop(); rec.why = why || 'أنهى العميل المكالمة'; seal();
      el.innerHTML = head('مساعد آلي', false) + '<div class="vc-c"><span class="vc-big ok">' + I('check') + '</span><h2>انتهت المكالمة</h2><p>' + (why ? why + ' · ' : '') + 'المدة ' + ltr(clock(secs)) + '</p>' +
        (rec.callback ? '<div class="vc-card"><header>سيتصل بك أحد موظفينا</header><p>' + esc(rec.callback.when) + '<small>' + ltr(rec.callback.phone) + '</small></p></div>' : '') +
        '<div class="vc-rate"><span>هل أفادتك المكالمة؟</span><button type="button" data-rate aria-pressed="false">نعم</button><button type="button" data-rate aria-pressed="false">لا</button></div></div>' +
        '<footer class="vc-f col"><button type="button" class="vc-b pri" data-v="type">' + esc(o.typeLabel || 'المتابعة كتابةً') + '</button><button type="button" class="vc-b" data-v="again">' + I('redo') + 'مكالمة جديدة</button></footer>';
    }
    el.addEventListener('click', onClick);
    function onClick(e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var q = b.getAttribute('data-ask'), v = b.getAttribute('data-v');
      if (q) { if (muted) { line('sys', 'الميكروفون مكتوم، ولن يسمعك المساعد'); return; } heard(ASK.filter(function (a) { return a.k === q; })[0]); }
      else if (b.hasAttribute('data-rate')) { b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); rec.useful = b.textContent; }
      else if (v === 'go') start();
      else if (v === 'copy') { if (navigator.clipboard) navigator.clipboard.writeText(new URL('voice-call.html', location.href).href).catch(function () {}); b.innerHTML = I('check') + 'نُسخ الرابط'; }
      else if (v === 'again') { secs = 0; rec = { from: o.from, secs: 0, lines: [], tools: [], topics: [], verified: false, callback: null }; muted = false; start(); }
      else if (v === 'end') finish();
      else if (v === 'mute') { muted = !muted; b.setAttribute('aria-pressed', String(muted)); b.innerHTML = I(muted ? 'micOff' : 'mic') + '<span>' + (muted ? 'إلغاء الكتم' : 'كتم') + '</span>'; if (state === 'listen') set('listen'); }
      else if (v === 'sound') { sound = !sound; if (!sound) hush(); b.setAttribute('aria-pressed', String(sound)); b.innerHTML = I(sound ? 'sound' : 'soundOff') + '<span>الصوت</span>'; }
      else if (v === 'type' || v === 'close') { stop(); rec.why = rec.why || (v === 'type' ? 'تابع العميل كتابةً' : 'أغلق العميل النافذة'); seal(); (v === 'type' ? o.onType || o.onClose : o.onClose || o.onType || function () {})(rec); }
    }
    if (o.view === 'denied') notice('لا يمكن استخدام الميكروفون', 'اسمح باستخدام الميكروفون من إعدادات المتصفح ثم أعد المحاولة، أو تابع كتابةً.', 'إعادة المحاولة');
    else if (o.view === 'inapp') notice('افتح الصفحة في المتصفح', 'لا يعمل الميكروفون داخل هذه النافذة. انسخ الرابط والصقه في Safari أو Chrome، ثم ابدأ المكالمة.', '', '<button type="button" class="vc-b pri" data-v="copy">' + I('copy') + 'نسخ الرابط</button>');
    else if (o.view === 'full') notice('المساعد الصوتي غير متاح الآن', 'يمكنك متابعة المحادثة كتابةً، وسنرد عليك.', '');
    else consent();
    return { el: el, destroy: function () { alive = false; stop(); el.removeEventListener('click', onClick); } };
  }
  function summary(r) { var t = r.topics.map(function (k) { return SUM[k]; }); if (r.callback) t.push('طلب اتصالاً من موظف: ' + r.callback.when + '.'); return t.join(' ') || 'انتهت المكالمة دون سؤال.'; }

  /* ------------------------------------------------------------------ the button on the client's website */
  var LOOKS = [
    ['stack', 'زر مستقل فوق زر الدردشة', 'يرى الزائر الخيارين من أول نظرة.'],
    ['combo', 'زر واحد للكتابة والصوت', 'كبسولة واحدة فيها الخياران، وتشغل مساحة أقل.'],
    ['only', 'المساعد الصوتي فقط', 'يحل محل زر الدردشة، وتبقى الكتابة متاحة من داخل المكالمة.'],
    ['inside', 'داخل نافذة الدردشة فقط', 'لا يُضاف زر إلى الموقع، ويظهر المساعد بعد فتح الدردشة.']
  ];
  /** The live call runs on the client's own key only (never the platform's), so their call costs stay theirs. Reads the
      AI store of cc-ai.js, which starts with a sample ChatGPT key linked. */
  function ready() { try { var o = JSON.parse(localStorage.getItem('ccAi.v1')), p = o && o.prov && o.prov.openai; return !p || !!(p.key && p.on); } catch (e) { return true; } }
  function active(S) { return S.on && ready(); }
  function shows(S, online) { var p = S.places.site; return active(S) && p.on && p.look !== 'inside' && (online !== false || p.offline); }
  /** chat: the chat button's own HTML; paint: its background. Returns what stands in the corner of the site. */
  function dock(S, chat, paint, online, glyph) {
    var p = S.places.site, bg = ' style="background:' + paint + '"', lb = esc(p.label || 'تحدث معنا');
    if (!shows(S, online)) return chat;
    if (p.look === 'combo') return '<div class="vc-duo"' + bg + '><button type="button" data-vc-open>' + I('voice') + '<span>' + lb + '</span></button><i></i><button type="button" data-pv="home" aria-label="فتح الدردشة">' + (glyph || I('type')) + '<span>دردشة</span></button></div>';
    if (p.look === 'only') return '<button type="button" class="vc-pill"' + bg + ' data-vc-open>' + I('voice') + '<span>' + lb + '</span></button>';
    return '<button type="button" class="vc-pill light" data-vc-open><span>' + lb + '</span><i' + bg + '>' + I('voice') + '</i></button>' + chat;
  }
  function mock(look) { return '<span class="vc-mk ' + look + '" aria-hidden="true">' + (look === 'inside' ? '<u><i>' + I('voice') + '</i></u>' : '') + (look === 'stack' ? '<i class="l">' + I('voice') + '</i>' : '') + (look === 'combo' ? '<i class="c">' + I('voice') + I('type') + '</i>' : look === 'only' ? '<i>' + I('voice') + '</i>' : '<i>' + I('type') + '</i>') + '</span>'; }
  /** The same controls in the two settings pages. H: {card,row,toggle,input}, pre: '' or 'voice.' */
  function sitePlace(S, H, pre) {
    var p = S.places.site, k = pre + 'places.site.';
    return H.card('على الموقع', 'زر ثابت بجانب زر الدردشة، بلونها ومكانها نفسه.',
      H.row('إظهاره على الموقع', H.toggle(k + 'on', true)) + (p.on ?
        '<div class="ccw-opts vc-looks" role="radiogroup" aria-label="مكان الزر">' + LOOKS.map(function (l) {
          return '<button type="button" role="radio" class="ccw-opt" data-k="' + k + 'look" data-v="' + l[0] + '" aria-checked="' + (p.look === l[0]) + '">' + mock(l[0]) + '<span class="ccw-opt-t"><b>' + l[1] + '</b><small>' + l[2] + '</small></span></button>';
        }).join('') + '</div>' + (p.look === 'inside' ? '' : H.row('النص على الزر', H.input(k + 'label', ' maxlength="18"')) + H.row('إبقاؤه خارج أوقات العمل', H.toggle(k + 'offline'), 'يجيب المساعد على مدار الساعة، ويسجل طلبات الاتصال لليوم التالي.')) : ''));
  }

  /* ------------------------------------------------------------------ the invitation, the same in every place
     o: { text, topic, wa, href } — with no href the button carries data-vc-open (the settings preview) */
  var HOURS = { 1: 'ساعة واحدة', 24: '24 ساعة', 72: '3 أيام' };
  function topics(S) { var t = S.inv.topics.split(/[,،\n]/).map(function (x) { return x.trim(); }).filter(Boolean); return t.length ? t : ['استفسار عام']; }
  function valid(S) { return HOURS[S.places.wa.hours] + (S.places.wa.once ? '، ولمكالمة واحدة' : ''); }
  function mins(S) { return 'حتى ' + S.limits.max + (S.limits.max > 2 && S.limits.max < 11 ? ' دقائق' : ' دقيقة'); }
  /** In WhatsApp its own look applies: bold title, plain lines, grey footer, and a button under the message.
      A number linked by QR has no dependable buttons (o.qr), so the link itself is written in the text. */
  function waInvite(S, o) {
    var t = o.href ? ['<a class="vci-b', '" href="' + esc(o.href) + '" target="_blank" rel="noopener">', '</a>'] : ['<button type="button" class="vci-b', '" data-vc-open>', '</button>'];
    return '<span class="vci wa"><b class="vci-h">' + esc(S.inv.title) + '</b> <span class="vci-m">' + esc(o.text) + (S.inv.details ? '\n' + (o.topic ? '\nالموضوع: ' + esc(o.topic) : '') + '\nالمدة: ' + mins(S) : '') + '</span>' +
      (o.qr ? '<span class="vci-u">' + esc(S.inv.btn) + ':</span>' + t[0] + ' link' + t[1] + '<bdi dir="ltr">https://clickandmore.sa/v/8K2F4</bdi>' + t[2] : '') +
      (S.inv.details ? '<span class="vci-n">الرابط صالح ' + valid(S) + '</span>' : '') + (o.qr ? '' : t[0] + t[1] + I('out') + esc(S.inv.btn) + t[2]) + '</span>';
  }
  function invite(S, o) {
    function r(a, b) { return '<span><i>' + a + '</i>' + esc(b) + '</span>'; }
    if (o.wa) return waInvite(S, o);
    var b = I('voice') + esc(S.inv.btn);
    return '<span class="vci"><span class="vci-t"><span>' + I('voice') + '</span>' + esc(S.inv.title) + '</span> <span class="vci-m">' + esc(o.text) + '</span>' +
      (S.inv.details ? '<span class="vci-d">' + (o.topic ? r('الموضوع', o.topic) : '') + r('المدة', mins(S)) + '</span>' : '') +
      (o.href ? '<a class="vci-b" href="' + esc(o.href) + '" target="_blank" rel="noopener">' + b + '</a>' : '<button type="button" class="vci-b" data-vc-open>' + b + '</button>') + '</span>';
  }
  function after(S, r) { return r.callback ? 'شكراً لتحدثكم معنا. سجّلنا طلبكم، وسيتصل بكم أحد موظفينا. الموعد: ' + r.callback.when + '.' : S.inv.afterMsg; }

  window.CCV = { ready: ready, active: active, invite: invite, topics: topics, valid: valid, after: after, D: D, load: load, save: save, clone: clone, call: call, dock: dock, shows: shows, sitePlace: sitePlace, icon: I, esc: esc, ltr: ltr, clock: clock, ask: ASK, summary: summary,
    keepLast: function (r) { try { localStorage.setItem(LAST, JSON.stringify(r)); } catch (e) { /* private mode */ } }, LAST: LAST };
})();
