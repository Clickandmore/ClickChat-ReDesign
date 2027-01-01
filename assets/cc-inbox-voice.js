/* ClickChat inbox: the voice assistant inside a conversation.
   The employee invites an assistant: the chat one takes over writing, or the voice one gets a call (a button in the website
   chat, a link in WhatsApp). A customer who asks for a call gets the link from the chat assistant itself. The finished
   call comes back to the same conversation as a card for the team: length, summary, what was read from ClickERP, and
   the request to be called. Loaded before cc-inbox-plus.js, which passes its helpers in `K`.
   The link opens voice-call.html in this browser, so a call made there appears here (localStorage event). */
(function () {
  'use strict';
  var V = window.CCV, WHO = { me: 'العميل', bot: 'المساعد' };
  var SAMPLE = { secs: 134, verified: true, tools: ['مرحلة العقد'], callback: null, summary: 'تحقق من هويته، وعرف أن عقده في مرحلة إصدار التأشيرة.',
    lines: [['bot', 'أهلاً بكم، أنا مساعد كليك، مساعد آلي. كيف يمكنني خدمتكم؟'], ['me', 'وين وصل عقدي؟'], ['bot', 'لعرض بيانات العقد أحتاج إلى التحقق من هويتكم. اكتبوا رقم الجوال المسجل على الشاشة.'], ['bot', 'شكراً لكم، تم التحقق. عقد الاستقدام في مرحلة إصدار التأشيرة، وهي المرحلة الرابعة من سبع.']] };

  function conv(el, row, X, K, wa) {
    var key = String(row.cciKey || 'web'), seen = 0, last = null; // last: the newest invitation, { bub, by, topic, st, at, r }
    function sys(t) { X.append('sys', '<span>' + t + '</span>'); }

    /** Who may be invited: the chat assistant takes over writing, the voice assistant gets a call link. */
    function radio(l) { return [].filter.call(el.querySelectorAll('.cci-pop [role="menuitemradio"]'), function (b) { return b.getAttribute('data-label') === l; })[0]; }
    function callOn(S) { return V.active(S) && (wa ? S.places.wa.on : S.places.chat.on && S.places.chat.offer); }
    function qr() { return wa && K.qr(); } // linked by QR: the link is written in the text
    function now() { return new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); }
    function place(n) { var sc = el.querySelector('.cci-scroll'), ty = sc.querySelector('.cci-typing'); while (ty && ty.parentNode !== sc) ty = ty.parentNode; sc.insertBefore(n, ty); sc.scrollTop = sc.scrollHeight; } // above «typing…»
    function close(v, t) { var b = v.bub && v.bub.querySelector('a.vci-b'); if (b) { b.removeAttribute('href'); b.setAttribute('aria-disabled', 'true'); b.textContent = t; } }
    /** What the customer gets, and under it the team's own card that follows the call to its end. */
    function bubble(text, o) {
      var S = V.load();
      X.append('out', (o.tpl ? '<span class="cci-tplb">قالب · دعوة إلى مكالمة</span>' : o.bot ? '<span class="cci-from bot">المساعد الذكي</span>' : '') + V.invite(S, { text: text, topic: o.topic, wa: wa, qr: qr(), href: 'voice-call.html?from=' + (wa ? 'wa' : 'chat') + '&c=' + encodeURIComponent(key) }));
      var all = el.querySelectorAll('.vci'); return all[all.length - 1];
    }
    function send(text, o) {
      var S = V.load(); if (last && last.st !== 'end') { close(last, 'حلّت محلها دعوة أحدث'); last.st = 'off'; panel(last); }
      last = { bub: bubble(text, o), by: o.bot ? 'المساعد الذكي' : K.me, topic: o.topic || '', st: 'sent', at: { sent: now() }, valid: wa ? V.valid(S) : '', remind: wa ? S.inv.remind : '0' };
      panel(last); place(last.el);
    }
    function readOnly() { var c = el.querySelector('.cci-conv') || el; return c.classList.contains('is-watch'); } // «متابعة فقط»: nothing reaches the customer
    el.cciVoiceLink = function () { var S = V.load(); if (readOnly() || !callOn(S) || !S.places.wa.ask) return false; send(S.inv.ask, { bot: true }); return true; };

    var ST = { sent: 'بانتظار العميل', open: 'فتحها العميل', end: 'انتهت', off: 'ملغاة' };
    function panel(v) {
      var r = v.r, cb = r && r.callback, d = v.el, rows = [];
      if (!d) { d = v.el = document.createElement('div'); d.className = 'cci-ask cci-vdone'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'مكالمة مع المساعد الصوتي'); d.addEventListener('click', function (e) { act(v, e); }); }
      function add(a, b) { if (b) rows.push('<div><dt>' + a + '</dt><dd>' + b + '</dd></div>'); }
      function step(k, t, s) { return '<li' + (s ? ' class="ok"' : '') + '><b>' + t + '</b><small>' + (s || 'لم يحدث بعد') + '</small></li>'; }
      if (r) { add('النتيجة', cb ? 'طلب اتصالاً من موظف' : r.lines.some(function (l) { return l[0] === 'me'; }) ? 'أجاب المساعد' : 'انتهت دون سؤال'); add('المدة', K.ltr(V.clock(r.secs))); }
      add('الموضوع', K.esc(v.topic)); add('أرسل الدعوة', K.esc(v.by));
      if (r) { add('التحقق من الهوية', r.verified ? 'تم برمز التحقق' : 'لم يتم'); add('من ClickERP', r.tools.length ? K.esc(r.tools.join('، ')) : 'لم تُستخدم بيانات'); }
      else if (v.st !== 'off') { add('صلاحية الرابط', v.valid); add('التذكير', v.at.remind ? 'أُرسل ' + v.at.remind : v.remind !== '0' ? (v.remind === '1' ? 'بعد ساعة' : 'بعد 3 ساعات') + ' إن لم يفتحها' : ''); }
      d.innerHTML = '<header>' + K.ic('mic') + '<span><b>مكالمة مع المساعد الصوتي</b><small>يراها فريقك فقط</small></span><em class="' + v.st + '">' + ST[v.st] + '</em></header>' +
        (v.at ? '<ol class="cci-vsteps">' + step('sent', 'أُرسلت', v.at.sent) + step('open', 'فتحها العميل', v.at.open) + step('end', 'انتهت المكالمة', v.at.end) + '</ol>' : '') +
        (r ? '<p>' + K.esc(r.summary) + '</p>' : '') + (cb ? '<div class="cci-vcb">' + K.ic('phone') + '<span><b>' + K.esc(cb.name) + ' · ' + K.ltr(cb.phone) + '</b><small>الموعد المطلوب: ' + K.esc(cb.when) + '</small></span>' + (v.called ? '<small>تم الاتصال</small>' : '<button type="button" class="cci-btn" data-v="called">تم الاتصال</button>') + '</div>' : '') +
        '<dl>' + rows.join('') + '</dl>' + (v.st === 'off' ? '' : '<footer>' + (r ? '<button type="button" class="cci-btn ghost" data-v="text">نص المكالمة</button><button type="button" class="cci-btn ghost" data-v="new">دعوة جديدة</button>' :
          (v.st === 'sent' && !v.at.remind ? '<button type="button" class="cci-btn ghost" data-v="remind">تذكير الآن</button>' : '') + '<button type="button" class="cci-btn ghost" data-v="cancel">إلغاء الدعوة</button>') + '</footer>');
    }
    function act(v, e) {
      var b = e.target.closest('[data-v]'), k = b && b.getAttribute('data-v'), r = v.r; if (!b) return; e.stopPropagation();
      if (k !== 'text' && readOnly()) { X.toast('صلاحيتك على هذا الرقم متابعة فقط'); return; }
      if (k === 'called') { v.called = true; panel(v); sys('سجّل ' + K.me + ' أنه اتصل بالعميل'); }
      else if (k === 'new') invite();
      else if (k === 'cancel') { v.st = 'off'; close(v, 'أُلغيت الدعوة'); panel(v); sys('ألغى ' + K.me + ' دعوة المكالمة'); }
      else if (k === 'remind') { close(v, 'أُرسل تذكير أحدث'); v.bub = bubble(V.load().inv.remindMsg, { topic: v.topic, tpl: wa && X.state() === 'expired' }); v.at.remind = now(); panel(v); place(v.el); }
      else if (k === 'text') K.dialog({ title: 'نص المكالمة', sub: 'المدة ' + K.ltr(V.clock(r.secs)), body: r.lines.map(function (l) { return '<p class="cci-p"><b>' + WHO[l[0]] + ':</b> ' + K.esc(l[1]) + '</p>'; }).join('') || '<p class="cci-p">لا يوجد نص.</p>' });
    }

    function invite() {
      if (readOnly()) { X.toast('صلاحيتك على هذا الرقم متابعة فقط'); return; }
      X.closePop();
      var S = V.load(), on = callOn(S), bot = radio('المساعد الذكي'), his = bot && bot.getAttribute('aria-checked') === 'true', old = wa && X.state() === 'expired', way = bot && !his ? 'text' : 'call';
      var TXT = S.inv.hand;
      function opt(v, ic, t, d, off) { return '<label class="cci-vway' + (off ? ' off' : '') + '"><input type="radio" name="vway" value="' + v + '"' + (off ? ' disabled' : '') + (way === v ? ' checked' : '') + '>' + K.ic(ic) + '<span><b>' + t + '</b><small>' + d + '</small></span></label>'; }
      if (!on && way === 'call') way = '';
      K.dialog({
        title: 'دعوة المساعد إلى المحادثة', sub: wa ? 'العميل على واتساب، ولا يحتاج إلى تثبيت أي تطبيق' : 'الزائر على الموقع',
        body: '<div class="cci-vways">' + (bot ? opt('text', 'bot', 'يرد كتابةً هنا', his ? 'المساعد يرد في هذه المحادثة الآن' : 'يتولى الرد بدلاً منك في المحادثة نفسها', his) : '') +
          opt('call', 'mic', 'مكالمة صوتية', on ? (wa ? 'تصل العميل رسالة فيها ' + (qr() ? 'رابط' : 'زر') + ' يفتح المكالمة في المتصفح، ثم يعود إلى المحادثة' : 'تظهر للزائر بطاقة يضغطها ليتحدث') : V.ready() ? 'متوقفة، وتُفعّل من إعدادات المساعد الصوتي' : 'تحتاج إلى ربط مزوّد الصوت بمفتاح شركتكم', !on) + '</div><div data-form></div>',
        foot: (on ? '' : V.ready() ? '<a class="cci-btn ghost" href="ai__voice.html#places">إعدادات المساعد الصوتي</a>' : '<a class="cci-btn ghost" href="ai__providers.html">ربط مزوّد الصوت</a>') + '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go></button>',
        on: function (m) {
          var form = m.querySelector('[data-form]'), go = m.querySelector('[data-go]');
          function draw() {
            var call = way === 'call';
            go.disabled = !way; go.innerHTML = K.ic(call ? 'send' : 'bot') + (call ? 'إرسال الدعوة' : 'تسليم المحادثة');
            form.innerHTML = !way ? '' : (call ? '<label class="cci-fld"><span>موضوع المكالمة</span><select data-about>' + V.topics(S).map(function (a) { return '<option>' + K.esc(a) + '</option>'; }).join('') + '</select></label>' : '') +
              '<label class="cci-fld"><span>الرسالة التي تصل العميل</span><textarea rows="3" data-msg' + (old ? ' readonly' : '') + '>' + K.esc(call ? S.places.wa.msg : TXT) + '</textarea></label>' +
              (old ? '<p class="cci-hint cci-vold">مضى أكثر من 24 ساعة على آخر رسالة للعميل، فتُرسل بقالب معتمد لا يُعدّل نصه.' + (call ? '' : ' ويبدأ المساعد الرد عندما يجيب العميل.') + '</p>' : '') +
              '<p class="cci-hint">' + (call ? (wa ? 'الرابط صالح ' + V.valid(S) + '. ' : '') + 'لا تُعرض بيانات العقد إلا بعد رمز التحقق. ويصلك ملخص المكالمة هنا.' : 'يمكنك استعادة المحادثة في أي وقت من قائمة خيارات المحادثة: «من يرد على المحادثة».') + '</p>';
          }
          draw();
          m.addEventListener('change', function (e) { if (e.target.name === 'vway') { way = e.target.value; draw(); } });
          m.addEventListener('input', function (e) { if (e.target.hasAttribute('data-msg')) go.disabled = !e.target.value.trim(); });
          go.addEventListener('click', function () {
            var t = form.querySelector('[data-msg]').value.trim(), about = way === 'call' && form.querySelector('[data-about]').value; K.close();
            if (about) { send(t, { tpl: old, topic: about }); return; }
            X.append('out', (old ? '<span class="cci-tplb">قالب · متابعة المحادثة</span>' : '') + K.esc(t)); bot.click();
          });
        }
      });
    }

    /** The call ended: the customer is thanked, and the team's card comes down with the result. */
    function done(r) {
      var S = V.load(), v = last && last.st !== 'end' && last.st !== 'off' ? last : { by: '', topic: '' };
      v.r = r; v.st = 'end'; if (v.at) v.at.end = now(); if (v.at && !v.at.open) v.at.open = now();
      if (!wa || S.places.wa.once) close(v, 'انتهت المكالمة');
      if (S.inv.after && !(wa && X.state() === 'expired')) X.append('out', '<span class="cci-from bot">المساعد الصوتي</span>' + K.esc(V.after(S, r)));
      panel(v); place(v.el);
    }

    el.addEventListener('click', function (e) { var b = e.target.closest('[data-voice]'); if (!b) return; e.stopPropagation(); invite(); });
    window.addEventListener('storage', function (e) {
      if (e.key === 'ccVoiceOpened' && e.newValue && e.newValue.split('|')[0] === key) { if (last && last.st === 'sent') { last.st = 'open'; last.at.open = now(); panel(last); } return; }
      if (e.key !== V.LAST || !e.newValue) return; var r; try { r = JSON.parse(e.newValue); } catch (x) { return; }
      if (r.key !== key || r.id === seen || !Array.isArray(r.lines)) return; seen = r.id; done(r);
    });
    if (el.cciPick) { // preview strip (design only)
      var t = document.createElement('button'); t.type = 'button'; t.className = 'cci-say cci-vsim'; t.textContent = 'محاكاة مكالمة صوتية منتهية';
      t.addEventListener('click', function (e) { e.stopPropagation(); done(SAMPLE); }); el.cciPick.appendChild(t);
    }
  }
  window.CCI_VOICE = { conv: conv };
})();
