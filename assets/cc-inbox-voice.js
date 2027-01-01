/* ClickChat inbox: the voice assistant inside a conversation.
   The employee invites the customer to a call (a button in the website chat, a link in WhatsApp), and the finished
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

    function invite() {
      X.closePop();
      var S = V.load(), on = S.on && (wa ? S.places.wa.on : S.places.chat.on && S.places.chat.offer);
      if (!on) {
        K.dialog({ title: 'المساعد الصوتي غير مفعّل', body: '<p class="cci-p">فعّله ' + (wa ? 'في واتساب' : 'في دردشة الموقع') + ' من صفحة إعداداته لتتمكن من دعوة العميل إلى مكالمة.</p>', foot: '<button type="button" class="cci-btn ghost" data-x>إغلاق</button><a class="cci-btn" href="ai__voice.html#places">إعدادات المساعد الصوتي</a>' });
        return;
      }
      var hrs = { 1: 'ساعة', 24: '24 ساعة', 72: '3 أيام' }[S.places.wa.hours];
      K.dialog({
        title: 'دعوة إلى مكالمة مع المساعد الصوتي', sub: wa ? 'تصل العميل رسالة فيها زر يفتح المكالمة في المتصفح' : 'تظهر للزائر بطاقة في الدردشة يضغطها ليتحدث',
        body: '<label class="cci-fld"><span>موضوع المكالمة</span><select data-about>' + ABOUT.map(function (a) { return '<option>' + a + '</option>'; }).join('') + '</select></label>' +
          '<label class="cci-fld"><span>نص الرسالة</span><textarea rows="4" data-msg>' + K.esc(S.places.wa.msg) + '</textarea></label>' +
          '<p class="cci-hint">' + (wa ? 'الرابط صالح لمدة ' + hrs + (S.places.wa.once ? '، ولمكالمة واحدة' : '') + '. ' : '') + 'لا تُعرض بيانات العقد إلا بعد رمز التحقق. ويصلك ملخص المكالمة هنا.</p>',
        foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go>' + K.ic('send') + 'إرسال الدعوة</button>',
        on: function (m) {
          var msg = m.querySelector('[data-msg]'), go = m.querySelector('[data-go]');
          msg.addEventListener('input', function () { go.disabled = !msg.value.trim(); });
          go.addEventListener('click', function () {
            var t = msg.value.trim(), about = m.querySelector('[data-about]').value; K.close();
            X.append('out', '<span class="cci-vinv">' + K.esc(t) + '<a href="voice-call.html?from=' + (wa ? 'wa' : 'chat') + '&c=' + encodeURIComponent(key) + '" target="_blank" rel="noopener">' + K.ic('mic') + 'التحدث مع المساعد</a></span>');
            sys('أُرسلت دعوة إلى مكالمة مع المساعد الصوتي · ' + about);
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
      var sc = el.querySelector('.cci-scroll'); sc.appendChild(d); sc.scrollTop = sc.scrollHeight;
    }

    el.addEventListener('click', function (e) { var b = e.target.closest('[data-voice]'); if (!b) return; e.stopPropagation(); invite(); });
    window.addEventListener('storage', function (e) {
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
