/* ClickChat inbox: the AI assistant working with ClickERP.
   What it may do (settings, a step of the link dialog), how it answers in a conversation, and the card that waits
   for an employee before anything is saved. Loaded before cc-inbox-plus.js, which passes its helpers in `K`.
   In this design the customer and the answers are acted out; in the app the server reads ClickERP with the client
   of the conversation's own number, never a number or name the customer writes. */
(function () {
  'use strict';
  var MODES = { auto: 'يرد مباشرة', ask: 'بعد موافقة موظف', hand: 'يحوّل إلى موظف', log: 'يسجلها ويُسندها' };
  var CAPS = [
    { id: 'contract', show: 'contracts', t: 'حالة العقد ومرحلته', d: 'من عقود العميل نفسه', m: ['auto', 'ask', 'hand'] },
    { id: 'money', show: 'money', t: 'المتبقي والفواتير', d: 'المبلغ وموعد الاستحقاق', m: ['auto', 'ask', 'hand'] },
    { id: 'cv', show: 'cv', t: 'إرسال السير الذاتية المتاحة', d: 'حتى 3 سير في المرة، دون المحجوزة', m: ['auto', 'ask', 'hand'] },
    { id: 'book', show: 'contracts', t: 'الحجز وإنشاء العقد', d: 'يجهزه المساعد، ولا يُحفظ إلا بموافقة موظف', m: ['ask', 'hand'] },
    { id: 'order', show: 'requests', t: 'طلبات الاستقدام والتأجير ونقل الخدمات', d: 'ويفتح ملفاً للعميل الجديد بعد الموافقة', m: ['ask', 'hand'] },
    { id: 'complaint', t: 'الشكاوى والاسترداد', d: 'لا يحلها المساعد، وتنتقل المحادثة إلى موظف دائماً', m: ['log', 'hand'] }];
  var SAY = [
    ['وين وصل عقدي؟', 'سؤال عن العقد'], ['كم باقي علي من المبلغ؟', 'سؤال عن المتبقي'], ['أبغى سير سائقين', 'طلب سير ذاتية'],
    ['أبغى أحجز السيرة اللي أرسلتوها', 'طلب حجز'], ['أبغى D-118', 'اختيار سيرة برقمها'], ['عندي شكوى على الخدمة', 'شكوى'], ['هل تقدمون خدمة نقل الأثاث؟', 'سؤال خارج المعرفة'],
    ['أبغى مكالمة بدل الكتابة', 'طلب مكالمة'], ['أبغى أستقدم عاملة منزلية', 'طلب استقدام'], ['أبغى أستأجر عاملة لمدة شهر', 'طلب تأجير'], ['أبغى نقل خدمات عاملة', 'طلب نقل خدمات']];
  var set = { contract: 'auto', money: 'auto', cv: 'auto', book: 'ask', order: 'ask', complaint: 'log', notify: true };
  try { var old = JSON.parse(localStorage.getItem('cciAi')) || {}; Object.keys(set).forEach(function (k) { if (k in old) set[k] = old[k]; }); } catch (e) {}
  function keep() { try { localStorage.setItem('cciAi', JSON.stringify(set)); } catch (e) {} }

  /* ---------------------------------------------------------- settings: one step of the link dialog */
  function settings(on) {
    var off = on ? '' : ' disabled';
    return '<div class="cci-tgs">' + CAPS.map(function (c) {
      return '<label class="cci-tg"><span><b>' + c.t + '</b><small>' + c.d + '</small></span>' + (c.m.length === 1 ? '<em class="cci-aim">' + MODES[c.m[0]] + '</em>' :
        '<select data-ai="' + c.id + '" aria-label="' + c.t + '"' + off + '>' + c.m.map(function (m) { return '<option value="' + m + '"' + (set[c.id] === m ? ' selected' : '') + '>' + MODES[m] + '</option>'; }).join('') + '</select>') + '</label>';
    }).join('') + '<label class="cci-tg"><span><b>إبلاغ العميل عند انتقال مرحلة العقد</b><small>رسالة حرة إن كانت النافذة مفتوحة أو الرقم مربوطاً برمز QR، وإلا فبقالب معتمد</small></span><input type="checkbox" role="switch" data-ai="notify"' + (set.notify ? ' checked' : '') + off + '></label></div>' +
      '<p class="cci-hint">يعرض المساعد بيانات صاحب الرقم فقط. وإن لم يكن الرقم مسجلاً في ClickERP، أو لم يجد المساعد إجابة، حوّل المحادثة إلى موظف.</p>';
  }
  function change(el) {
    var k = el.getAttribute('data-ai'); if (!k) return false;
    set[k] = el.type === 'checkbox' ? el.checked : el.value; keep(); return true;
  }

  /* ---------------------------------------------------------- one conversation */
  function conv(el, row, X, K) {
    var $ = function (s) { return el.querySelector(s); }, scroll = $('.cci-scroll'), esc = K.esc, timer = 0;
    function radio(label) { return [].filter.call(el.querySelectorAll('.cci-pop [role="menuitemradio"]'), function (b) { return b.getAttribute('data-label') === label; })[0]; }
    function isBot() { var b = radio('المساعد الذكي'); return !!b && b.getAttribute('aria-checked') === 'true'; }
    function waiting(on) { row.cciAsk = on; K.repaint(); }
    function from(erp) { return '<span class="cci-from bot">المساعد الذكي' + (erp ? ' · من ClickERP' : '') + '</span>'; }
    function say(text, erp) { X.append('out', from(erp) + esc(K.agent() ? text.replace(/[\d,]+ ر\.س/g, '•••• ر.س') : text)); }
    function sys(t) { X.append('sys', '<span>' + t + '</span>'); }
    function hand(why, text) {
      say(text || 'حوّلنا محادثتكم إلى أحد موظفينا، وسيتابع معكم في أقرب وقت.');
      var b = radio('يرد موظف'); if (b) b.click();
      sys('سبب التحويل: ' + why);
    }
    /** Waits for an employee. o: title, rows [[label, html]], text, ok (button), run(), edit() */
    function card(o) {
      var c = document.createElement('div'); c.className = 'cci-ask'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', o.title);
      c.innerHTML = '<header>' + K.ic('bot') + '<b>' + o.title + '</b><small>يراها فريقك فقط</small></header>' +
        (o.rows ? '<dl>' + o.rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' : '') + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
        '<footer><button type="button" class="cci-btn" data-k="ok">' + o.ok + '</button>' + (o.edit ? '<button type="button" class="cci-btn ghost" data-k="edit">تعديل</button>' : '') + '<button type="button" class="cci-btn ghost" data-k="no">رفض والمتابعة بنفسي</button></footer>';
      c.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k');
        c.remove(); waiting(!!$('.cci-ask'));
        if (k === 'ok') { sys('وافق ' + K.me + ' على: ' + o.title); o.run(); }
        else { var h = radio('يرد موظف'); if (h && isBot()) h.click(); if (k === 'edit') o.edit(); else sys('رفض ' + K.me + ': ' + o.title + '. لم يُحفظ شيء'); }
      });
      var ty = scroll.querySelector('.cci-aity'); if (ty) ty.remove();
      scroll.appendChild(c); scroll.scrollTop = scroll.scrollHeight; waiting(true);
    }
    function info(cap, text) {
      if (set[cap] === 'auto') say(text, true);
      else card({ title: 'رد مقترح من المساعد', text: K.agent() ? text.replace(/[\d,]+ ر\.س/g, '•••• ر.س') : text, ok: 'موافقة وإرسال', run: function () { say(text, true); }, edit: function () { K.compose(text); } });
    }
    function can(cap) { var c = CAPS.filter(function (x) { return x.id === cap; })[0]; return K.erp.on && (!c.show || K.erp.show[c.show]) && set[cap] !== 'hand'; }

    var DO = {
      contract: function (cl) { if (!cl.deals.length) return hand('لا يوجد عقد في ملف العميل'); info('contract', K.dealText(cl.deals[0])); },
      money: function (cl) { var d = cl.deals.filter(K.left)[0] || cl.deals[0]; if (!d) return hand('لا توجد فواتير في ملف العميل'); info('money', K.billText(d)); },
      cv: function (cl, t) {
        var driver = /سائق/.test(t), list = K.cvs.filter(function (c) { return !c.held && (c.job === 'سائق خاص') === driver; }).slice(0, 3);
        if (!list.length) return hand('لا توجد سير متاحة');
        function run() {
          say('هذه السير الذاتية المتاحة للحجز الآن. يمكنكم اختيار المناسب منها وسنكمل الإجراء معكم.', true);
          list.forEach(function (c) { X.append('out', from(true) + K.cvCard(c, K.erp.show.money && !K.agent()), { media: true }); if (cl) { cl.sent = cl.sent.filter(function (s) { return s.id !== c.id; }); cl.sent.unshift({ id: c.id, st: 'sent' }); } });
          el.cciErp();
        }
        if (set.cv === 'auto') run();
        else card({ title: 'إرسال سير ذاتية', rows: list.map(function (c) { return [K.ltr(c.id), '<bdi dir="ltr">' + esc(c.n) + '</bdi> · ' + c.job]; }), ok: 'موافقة وإرسال', run: run, edit: function () { el.cciErpAct('cv', driver ? 'سائق خاص' : undefined); } });
      },
      book: function (cl) {
        // the one the customer picked, or the only one sent; with several the assistant asks, it never guesses
        var of = function (st) { return cl.sent.filter(function (x) { return x.st === st && !K.cvById(x.id).held; }); }, sent = of('sent'), s = of('picked')[0] || (sent.length === 1 ? sent[0] : null), c = s && K.cvById(s.id);
        if (!c) return say(sent.length ? 'يسعدنا ذلك. أي سيرة ذاتية ترغبون في حجزها: ' + sent.map(function (x) { return x.id; }).join(' أو ') + '؟' : 'يسعدنا ذلك. ما المهنة والجنسية المطلوبة؟ وسنرسل لكم السير المتاحة للحجز.');
        say('استلمنا رغبتكم في حجز السيرة ' + c.id + '. نراجع التفاصيل ونؤكد لكم الحجز قريباً.');
        card({
          title: 'حجز وإنشاء عقد استقدام', ok: 'موافقة وتنفيذ',
          rows: [['العميل', esc(cl.name) + ' · ' + K.ltr(cl.code)], ['السيرة الذاتية', '<bdi dir="ltr">' + esc(c.n) + '</bdi> · ' + K.ltr(c.id)], ['المهنة والجنسية', c.job + ' · ' + c.nat]].concat(K.moneyOk() ? [['الرسوم', K.sar(c.price)]] : []),
          run: function () {
            if (c.held) { sys('لم يُنفذ الحجز: السيرة ' + c.id + ' حُجزت لعميل آخر'); return; }
            var no = K.book(cl, c); say('تم حجز اختياركم بنجاح، ورقم عقد الاستقدام ' + no + '. سنرسل لكم رابط توثيق العقد في مساند.', true);
          },
          edit: function () { el.cciErpAct('book', c.id); }
        });
      }
    };
    /** A request, from a customer or a new number: prepared as reception would, saved when an employee approves. */
    function order(kind, t) {
      var cl = K.client(row), nm = K.rowName(row), job = /سائق/.test(t) ? 'سائق خاص' : /طباخ/.test(t) ? 'طباخة' : 'عاملة منزلية', more = kind === 'rent' && /شهر/.test(t) ? 'لمدة شهر' : '';
      say('يسعدنا خدمتكم. نجهز طلب ' + window.CCI_DESK.kinds[kind] + ' ونؤكد لكم رقمه قريباً.' + (cl ? '' : ' نرجو تزويدنا بالاسم الكامل والمدينة.'));
      card({
        title: 'تسجيل طلب ' + window.CCI_DESK.kinds[kind], ok: 'موافقة وتسجيل',
        rows: [['العميل', cl ? esc(cl.name) + ' · ' + K.ltr(cl.code) : 'عميل جديد · ' + K.ltr(nm)], ['المهنة', job]].concat(more ? [['المدة', 'شهر']] : [], [['المسؤول', 'قسم ' + (kind === 'rent' ? 'التأجير' : 'المبيعات')]]),
        run: function () { say('سجّلنا طلب ' + window.CCI_DESK.kinds[kind] + ' برقم ' + K.desk.saveOrder({ kind: kind, job: job, more: more, owner: 'قسم ' + (kind === 'rent' ? 'التأجير' : 'المبيعات') }) + '. سيتواصل معكم المسؤول لاستكمال الإجراءات.', true); },
        edit: function () { K.desk.order(kind, { job: job, note: t }); }
      });
    }
    function answer(t) {
      if (/مكالمة/.test(t) && el.cciVoiceLink && el.cciVoiceLink()) return;
      if (/أكلم موظف/.test(t)) return hand('طلب العميل موظفاً');
      if (/شكوى|مشكلة|استرداد|استرجاع/.test(t)) {
        var sorry = 'نعتذر عن أي إزعاج. ', soon = 'وسيتواصل معكم المسؤول في أقرب وقت.';
        if (set.complaint !== 'log' || !K.erp.on || !K.erp.show.requests) return hand('شكوى', sorry + 'حوّلنا محادثتكم إلى أحد موظفينا، ' + soon);
        return hand('شكوى', sorry + 'سجّلنا شكواكم برقم ' + K.desk.saveComplaint({ type: /استر/.test(t) ? 'مبالغ أو استرداد' : 'أخرى', pr: 'متوسطة', d: t, o: 'قسم الشكاوى', via: ['جرس النظام'] }) + '، ' + soon);
      }
      var kind = /أستقدم|طلب استقدام/.test(t) ? 'recruit' : /أستأجر|طلب تأجير/.test(t) ? 'rent' : /نقل خدمات|نقل كفالة/.test(t) && /أبغى|أريد|أحتاج/.test(t) ? 'move' : '';
      if (kind) return can('order') ? order(kind, t) : hand('غير متاح للمساعد: تسجيل الطلبات');
      var need = [];
      var ids = t.toUpperCase().match(/[WD]-\d+/), cl0 = K.client(row);
      if (ids && cl0) cl0.sent.forEach(function (s) { if (s.st === 'picked') s.st = 'sent'; if (s.id === ids[0] && s.st === 'sent') s.st = 'picked'; });
      if (ids || /حجز|أحجز|أرغب في هذا/.test(t)) need.push('book');
      else {
        if (/عقد|تأشيرة|مساند/.test(t)) need.push('contract');
        if (/باقي|متبقي|مبلغ|فاتور|سداد/.test(t)) need.push('money');
        if (/سير|سيرة|عاملة|سائق|طباخة/.test(t)) need.push('cv');
      }
      if (!need.length) return hand('لم يجد المساعد إجابة');
      var shut = need.filter(function (k) { return !can(k); })[0], cl = K.client(row);
      if (shut) return hand('غير متاح للمساعد: ' + CAPS.filter(function (c) { return c.id === shut; })[0].t);
      if (!cl && need.some(function (k) { return k !== 'cv'; })) return hand('الرقم غير مسجل في ClickERP', 'لم نجد ملفاً مرتبطاً بهذا الرقم. حوّلنا محادثتكم إلى أحد موظفينا للتحقق من بياناتكم.');
      need.forEach(function (k) { if (isBot()) DO[k](cl, t); });
    }
    /** A customer message arrived: the assistant answers only when the conversation is its own. */
    function onIn(t) {
      if (!isBot()) return;
      clearTimeout(timer);
      var ty = document.createElement('div'); ty.className = 'cci-msg out cci-wr cci-aity'; ty.innerHTML = '<div class="cci-typing"><i></i><i></i><i></i></div>';
      scroll.querySelectorAll('.cci-aity').forEach(function (x) { x.remove(); });
      scroll.appendChild(ty); scroll.scrollTop = scroll.scrollHeight;
      timer = setTimeout(function () { ty.remove(); if (isBot()) answer(t); }, 1100);
    }
    /** ClickERP moved the contract on: the customer is told, by template when Meta's window is over. */
    function stage() {
      var cl = K.erp.on && K.client(row), d = cl && cl.deals.filter(function (x) { return !x.rent && K.stages[x.stage + 1]; })[0];
      if (!d) { X.toast('لا يوجد في ملف العميل عقد استقدام قيد الإجراء'); return; }
      d.stage++; el.cciErp(); sys('انتقل العقد ' + d.id + ' في ClickERP إلى مرحلة «' + K.stages[d.stage] + '»');
      if (!set.notify) { X.toast('الإبلاغ التلقائي متوقف، فلم تُرسل رسالة للعميل'); return; }
      var tpl = X.state() === 'expired';
      X.append('out', (tpl ? '<span class="cci-tplb">قالب · تحديث مرحلة العقد</span>' : from(true)) + esc(K.dealText(d)));
    }

    /* preview strip (design only): the customer's next message */
    if (el.cciPick) {
      var s = document.createElement('select'); s.className = 'cci-say'; s.setAttribute('aria-label', 'محاكاة رسالة من العميل');
      s.innerHTML = '<option value="">محاكاة رسالة العميل</option>' + SAY.map(function (x, i) { return '<option value="' + i + '">' + x[1] + '</option>'; }).join('') + '<option value="stage">انتقال مرحلة العقد في ClickERP</option>';
      el.cciPick.appendChild(s);
      s.addEventListener('change', function (e) {
        e.stopPropagation(); var v = s.value; s.value = ''; if (!v) return;
        if (v === 'stage') { stage(); return; }
        if (X.state() === 'expired' || X.state() === 'unassigned') X.state('open');
        X.append('in', SAY[+v][0]); onIn(SAY[+v][0]);
        if (!isBot()) X.toast('يرد موظف الآن. لتجربة المساعد، اختر «المساعد الذكي» من قائمة «يرد موظف»');
      });
    }
  }
  window.CCI_AI = { settings: settings, change: change, conv: conv };
})();
