/* ClickChat inbox: the voice assistant inside a conversation.
   The employee invites an assistant: the chat one takes over writing, or the voice one gets a call (a button in the website
   chat, a link in WhatsApp). A customer who asks for a call gets the link from the chat assistant itself. The finished
   call comes back to the same conversation as a card for the team: length, summary, what was read from ClickERP, and
   the request to be called. Loaded before cc-inbox-plus.js, which passes its helpers in `K`.
   The link opens voice-call.html in this browser, so a call made there appears here (localStorage event). */
(function () {
  'use strict';
  var V = window.CCV, WHO = { me: 'العميل', bot: 'المساعد' };
  var ABOUT = ['استفسار عام', 'حالة العقد', 'اختيار سيرة ذاتية', 'الأسعار والمستندات المطلوبة'];
  var SAMPLE = { secs: 134, verified: true, tools: ['مرحلة العقد'], callback: null, summary: 'تحقق من هويته، وعرف أن عقده في مرحلة إصدار التأشيرة.',
    lines: [['bot', 'أهلاً بكم، أنا مساعد كليك، مساعد آلي. كيف يمكنني خدمتكم؟'], ['me', 'وين وصل عقدي؟'], ['bot', 'لعرض بيانات العقد أحتاج إلى التحقق من هويتكم. اكتبوا رقم الجوال المسجل على الشاشة.'], ['bot', 'شكراً لكم، تم التحقق. عقد الاستقدام في مرحلة إصدار التأشيرة، وهي المرحلة الرابعة من سبع.']] };

  function conv(el, row, X, K, wa) {
    var key = String(row.cciKey || 'web'), seen = 0;
    function sys(t) { X.append('sys', '<span>' + t + '</span>'); }

    /** Who may be invited: the chat assistant takes over writing, the voice assistant gets a call link. */
    function radio(l) { return [].filter.call(el.querySelectorAll('.cci-pop [role="menuitemradio"]'), function (b) { return b.getAttribute('data-label') === l; })[0]; }
    function callOn(S) { return S.on && (wa ? S.places.wa.on : S.places.chat.on && S.places.chat.offer); }
    /** The invitation in the conversation, with what the customer did with it. by: the assistant, when it sends the link itself. */
    function send(text, o) {
      o = o || {};
      X.append('out', (o.tpl ? '<span class="cci-tplb">قالب · دعوة إلى مكالمة</span>' : o.bot ? '<span class="cci-from bot">المساعد الذكي</span>' : '') + '<span class="cci-vinv">' + K.esc(text) + '<a href="voice-call.html?from=' + (wa ? 'wa' : 'chat') + '&c=' + encodeURIComponent(key) + '" target="_blank" rel="noopener">' + K.ic('mic') + 'التحدث مع المساعد</a><small data-vst>لم يفتحها العميل بعد</small></span>');
    }
    function status(t) { var all = el.querySelectorAll('[data-vst]'), x = all[all.length - 1]; if (x) { x.textContent = t; x.classList.add('ok'); } }
    el.cciVoiceLink = function () { var S = V.load(); if (!callOn(S) || !S.places.wa.ask) return false; send('بكل سرور. اضغطوا الزر للتحدث مع مساعدنا الصوتي الآن، دون تثبيت أي تطبيق.', { bot: true }); return true; };

    function invite() {
      X.closePop();
      var S = V.load(), on = callOn(S), bot = radio('المساعد الذكي'), his = bot && bot.getAttribute('aria-checked') === 'true', old = wa && X.state() === 'expired', way = bot && !his ? 'text' : 'call';
      var hrs = { 1: 'ساعة', 24: '24 ساعة', 72: '3 أيام' }[S.places.wa.hours], TXT = 'سيتابع معكم مساعدنا الآلي الآن، ويمكنكم طلب موظف في أي وقت. كيف يمكننا خدمتكم؟';
      function opt(v, ic, t, d, off) { return '<label class="cci-vway' + (off ? ' off' : '') + '"><input type="radio" name="vway" value="' + v + '"' + (off ? ' disabled' : '') + (way === v ? ' checked' : '') + '>' + K.ic(ic) + '<span><b>' + t + '</b><small>' + d + '</small></span></label>'; }
      if (!on && way === 'call') way = '';
      K.dialog({
        title: 'دعوة المساعد إلى المحادثة', sub: wa ? 'العميل على واتساب، ولا يحتاج إلى تثبيت أي تطبيق' : 'الزائر على الموقع',
        body: '<div class="cci-vways">' + (bot ? opt('text', 'bot', 'يرد كتابةً هنا', his ? 'المساعد يرد في هذه المحادثة الآن' : 'يتولى الرد بدلاً منك في المحادثة نفسها', his) : '') +
          opt('call', 'mic', 'مكالمة صوتية', on ? (wa ? 'تصل العميل رسالة فيها زر يفتح المكالمة في المتصفح' : 'تظهر للزائر بطاقة يضغطها ليتحدث') : 'متوقفة، وتُفعّل من إعدادات المساعد الصوتي', !on) + '</div><div data-form></div>',
        foot: (on ? '' : '<a class="cci-btn ghost" href="ai__voice.html#places">إعدادات المساعد الصوتي</a>') + '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go></button>',
        on: function (m) {
          var form = m.querySelector('[data-form]'), go = m.querySelector('[data-go]');
          function draw() {
            var call = way === 'call';
            go.disabled = !way; go.innerHTML = K.ic(call ? 'send' : 'bot') + (call ? 'إرسال الدعوة' : 'تسليم المحادثة');
            form.innerHTML = !way ? '' : (call ? '<label class="cci-fld"><span>موضوع المكالمة</span><select data-about>' + ABOUT.map(function (a) { return '<option>' + a + '</option>'; }).join('') + '</select></label>' : '') +
              '<label class="cci-fld"><span>الرسالة التي تصل العميل</span><textarea rows="3" data-msg' + (old ? ' readonly' : '') + '>' + K.esc(call ? S.places.wa.msg : TXT) + '</textarea></label>' +
              (old ? '<p class="cci-hint cci-vold">مضى أكثر من 24 ساعة على آخر رسالة للعميل، فتُرسل بقالب معتمد لا يُعدّل نصه.' + (call ? '' : ' ويبدأ المساعد الرد عندما يجيب العميل.') + '</p>' : '') +
              '<p class="cci-hint">' + (call ? (wa ? 'الرابط صالح لمدة ' + hrs + (S.places.wa.once ? '، ولمكالمة واحدة' : '') + '. ' : '') + 'لا تُعرض بيانات العقد إلا بعد رمز التحقق. ويصلك ملخص المكالمة هنا.' : 'يمكنك استعادة المحادثة في أي وقت من قائمة خيارات المحادثة: «من يرد على المحادثة».') + '</p>';
          }
          draw();
          m.addEventListener('change', function (e) { if (e.target.name === 'vway') { way = e.target.value; draw(); } });
          m.addEventListener('input', function (e) { if (e.target.hasAttribute('data-msg')) go.disabled = !e.target.value.trim(); });
          go.addEventListener('click', function () {
            var t = form.querySelector('[data-msg]').value.trim(), about = way === 'call' && form.querySelector('[data-about]').value; K.close();
            if (about) { send(t, { tpl: old }); sys('دعا ' + K.me + ' العميل إلى مكالمة مع المساعد الصوتي · ' + about); return; }
            X.append('out', (old ? '<span class="cci-tplb">قالب · متابعة المحادثة</span>' : '') + K.esc(t)); bot.click();
          });
        }
      });
    }

    /** The finished call, seen by the team only. */
    function done(r) {
      var cb = r.callback, d = document.createElement('div'); d.className = 'cci-ask cci-vdone'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'مكالمة مع المساعد الصوتي');
      d.innerHTML = '<header>' + K.ic('mic') + '<b>مكالمة مع المساعد الصوتي</b><small>' + K.ltr(V.clock(r.secs)) + ' · يراها فريقك فقط</small></header><p>' + K.esc(r.summary) + '</p><dl><div><dt>التحقق من الهوية</dt><dd>' + (r.verified ? 'تم برمز التحقق' : 'لم يتم') + '</dd></div>' +
        (r.tools.length ? '<div><dt>من ClickERP</dt><dd>' + K.esc(r.tools.join('، ')) + '</dd></div>' : '') + (cb ? '<div><dt>طلب اتصال</dt><dd>' + K.esc(cb.name) + ' · ' + K.ltr(cb.phone) + '<br>' + K.esc(cb.when) + '</dd></div>' : '') + '</dl>' +
        '<footer>' + (cb ? '<button type="button" class="cci-btn" data-v="called">تم الاتصال</button>' : '') + '<button type="button" class="cci-btn ghost" data-v="text">نص المكالمة</button></footer>';
      d.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v]'); if (!b) return; e.stopPropagation();
        if (b.getAttribute('data-v') === 'called') { b.remove(); sys('سجّل ' + K.me + ' أنه اتصل بالعميل'); return; }
        K.dialog({ title: 'نص المكالمة', sub: 'المدة ' + K.ltr(V.clock(r.secs)), body: r.lines.map(function (l) { return '<p class="cci-p"><b>' + WHO[l[0]] + ':</b> ' + K.esc(l[1]) + '</p>'; }).join('') || '<p class="cci-p">لا يوجد نص.</p>' });
      });
      var sc = el.querySelector('.cci-scroll'), ty = sc.querySelector('.cci-typing'); while (ty && ty.parentNode !== sc) ty = ty.parentNode; sc.insertBefore(d, ty); // later messages also go above «typing…»
      sc.scrollTop = sc.scrollHeight;
    }

    el.addEventListener('click', function (e) { var b = e.target.closest('[data-voice]'); if (!b) return; e.stopPropagation(); invite(); });
    window.addEventListener('storage', function (e) {
      if (e.key === 'ccVoiceOpened' && e.newValue && e.newValue.split('|')[0] === key) { status('فتح العميل صفحة المكالمة'); return; }
      if (e.key !== V.LAST || !e.newValue) return; var r; try { r = JSON.parse(e.newValue); } catch (x) { return; }
      if (r.key !== key || r.id === seen || !Array.isArray(r.lines)) return; seen = r.id; status('انتهت المكالمة · ' + V.clock(r.secs)); done(r);
    });
    if (el.cciPick) { // preview strip (design only)
      var t = document.createElement('button'); t.type = 'button'; t.className = 'cci-say cci-vsim'; t.textContent = 'محاكاة مكالمة صوتية منتهية';
      t.addEventListener('click', function (e) { e.stopPropagation(); done(SAMPLE); }); el.cciPick.appendChild(t);
    }
  }
  window.CCI_VOICE = { conv: conv };
})();
