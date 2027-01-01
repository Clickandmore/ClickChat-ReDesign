/* ClickChat inbox, second part: conversation categories, the WhatsApp habits (mute, archive row, drafts, select,
   message info, starred, text format, drop / paste) and ClickERP inside the conversation.
   Loaded before cc-inbox.js, which calls boot() once, paint() with the list and conv() for every conversation.
   All ClickERP records here are invented samples. In the app they come from the linked ClickERP over its API. */
(function () {
  'use strict';
  var A = null, IC = window.CCI_ICONS || {}, root = document.querySelector('.cci');
  function ic(n) { return IC[n] || ''; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ltr(t) { return '<bdi dir="ltr">' + esc(t) + '</bdi>'; }

  /* ---------------------------------------------------------- one dialog for everything here */
  var dlg = null;
  function closeDialog() { if (!dlg) return; var d = dlg; dlg = null; d.remove(); if (d.cciFrom && d.cciFrom.isConnected) d.cciFrom.focus({ preventScroll: true }); }
  /** o: title, sub, body, foot (HTML), wide, on(el): wire it. Anything with data-x closes it. */
  function dialog(o) {
    var from = document.activeElement;
    closeDialog();
    var m = document.createElement('div'); m.className = 'cci-modal cci-gm'; m.cciFrom = from;
    m.innerHTML = '<div class="cci-dlg' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><header><span><b>' + esc(o.title) + '</b>' + (o.sub ? '<small>' + o.sub + '</small>' : '') +
      '</span><button type="button" class="cci-ib" data-x aria-label="إغلاق">' + ic('x') + '</button></header><div class="cci-dlg-b">' + o.body + '</div>' + (o.foot ? '<footer>' + o.foot + '</footer>' : '') + '</div>';
    m.addEventListener('click', function (e) { e.stopPropagation(); if (e.target === m || e.target.closest('[data-x]')) closeDialog(); });
    root.appendChild(m); dlg = m;
    if (o.on) o.on(m);
    var f = m.querySelector('[autofocus], .cci-dlg-b input:not([type="color"]), .cci-dlg-b button, footer .cci-btn'); if (f) f.focus();
    return m;
  }
  document.addEventListener('keydown', function (e) {
    if (pop && e.key === 'Escape') { e.stopPropagation(); closePop(true); return; }
    if (!dlg) return;
    if (e.key === 'Escape') { e.stopPropagation(); closeDialog(); }
    else if (e.key === 'Tab') {
      var f = [].filter.call(dlg.querySelectorAll('button, input, select, textarea, a[href]'), function (x) { return x.offsetParent && !x.disabled; }), a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }, true);

  /* a small menu beside the button that opened it */
  var pop = null;
  function closePop(back) { if (!pop) return; var p = pop; pop = null; p.remove(); if (back && p.cciFrom && p.cciFrom.isConnected) p.cciFrom.focus(); }
  function menu(at, label, html, pick) {
    closePop();
    var p = document.createElement('div'); p.className = 'cci-rmenu cci-pmenu'; p.setAttribute('role', 'menu'); p.setAttribute('aria-label', label); p.innerHTML = html; p.cciFrom = at;
    document.body.appendChild(p); pop = p;
    var r = at.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    p.style.top = Math.max(8, r.bottom + 4 + h > innerHeight - 8 ? r.top - h - 6 : r.bottom + 4) + 'px';
    p.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest('button'); if (b) pick(b, p); });
    p.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault(); var all = [].slice.call(p.querySelectorAll('button')), i = all.indexOf(document.activeElement);
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
    });
    var f = p.querySelector('button'); if (f) f.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) { if (pop && !pop.contains(e.target)) closePop(); });
  window.addEventListener('resize', function () { closePop(); });

  /* ========================================================== categories
     Like WhatsApp's lists, with a colour and an optional rule that files new conversations by words. */
  var COLORS = ['#3E6FC4', '#2A93A8', '#2F9E75', '#7568C4', '#C2607F', '#C98A2B', '#64748B'];
  var CATS = load('cciCats', null) || [
    { id: 'new', name: 'عملاء جدد', c: COLORS[0], words: '' }, { id: 'cv', name: 'طلبات السير الذاتية', c: COLORS[3], words: 'سير ذاتية' },
    { id: 'deal', name: 'متابعة العقود', c: COLORS[1], words: 'عقد' }, { id: 'due', name: 'مستحقات مالية', c: COLORS[5], words: '' }, { id: 'bad', name: 'شكاوى', c: COLORS[4], words: 'شكوى' }];
  var SEED = { erp: ['cv', 'deal'], 1: ['new'], 3: ['deal'], 5: ['new'], 8: ['due'], 10: ['bad'], 13: ['deal'] }, OF = load('cciCatOf', {});
  function key(r) { return r.cciKey; }
  function catsOf(r) { var ids = OF[key(r)] || SEED[key(r)] || []; return CATS.filter(function (c) { return ids.indexOf(c.id) !== -1; }); }
  function setCat(r, id, on) {
    var ids = catsOf(r).map(function (c) { return c.id; }).filter(function (x) { return x !== id; });
    if (on) ids.push(id);
    OF[key(r)] = ids; save('cciCatOf', OF);
  }
  function chips(all) { return all.length ? '<em class="cci-chip" style="--k:' + all[0].c + '" title="' + esc(all.map(function (c) { return c.name; }).join('، ')) + '">' + esc(all[0].name) + '</em>' + (all.length > 1 ? '<em class="cci-chip more" title="' + esc(all.slice(1).map(function (c) { return c.name; }).join('، ')) + '">+' + (all.length - 1) + '</em>' : '') : ''; }
  function tagIc(c) { return '<i class="cci-cat" style="--k:' + c.c + '">' + ic('tag') + '</i>'; }
  function inCat(r, id) { return catsOf(r).some(function (c) { return c.id === id; }); }
  function repaint() { A.applyList(); A.rows.forEach(function (r) { if (r.cciConv && r.cciConv.cciCats) r.cciConv.cciCats(); }); }
  /** Tick the categories of one conversation, or of several selected ones. */
  function catMenu(rows, at, done) {
    var html = '<p class="cci-pop-h">' + (rows.length > 1 ? 'تصنيف ' + rows.length + ' محادثات' : 'تصنيف المحادثة') + '</p>' + CATS.map(function (c) {
      var on = rows.every(function (r) { return inCat(r, c.id); });
      return '<button type="button" role="menuitemcheckbox" aria-checked="' + on + '" data-c="' + c.id + '">' + tagIc(c) + '<span>' + esc(c.name) + '</span>' + ic('check') + '</button>';
    }).join('') + '<hr><button type="button" role="menuitem" data-new>' + ic('plus') + '<span>تصنيف جديد</span></button>';
    menu(at, 'التصنيفات', html, function (b) {
      if (b.hasAttribute('data-new')) { closePop(); catEdit(null, rows); if (done) done(); return; }
      var on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on));
      rows.forEach(function (r) { setCat(r, b.getAttribute('data-c'), on); }); repaint();
      var nm = b.querySelector('span').textContent; A.ltoast(on ? 'أُضيفت إلى تصنيف «' + nm + '»' : 'أُزيلت من تصنيف «' + nm + '»');
    });
  }
  function catEdit(c, rows) {
    var col = c ? c.c : COLORS[CATS.length % COLORS.length];
    dialog({
      title: c ? 'تعديل التصنيف' : 'تصنيف جديد', sub: 'يراه فريقك فقط، ولا يظهر للعميل',
      body: '<label class="cci-fld"><span>اسم التصنيف</span><input type="text" maxlength="24" data-n value="' + (c ? esc(c.name) : '') + '" placeholder="مثال: عقود التأجير"></label>' +
        '<div class="cci-fld"><span>اللون</span><div class="cci-cols" role="radiogroup" aria-label="اللون">' + COLORS.map(function (x, i) { return '<button type="button" role="radio" aria-label="لون ' + (i + 1) + '" aria-checked="' + (x === col) + '" data-col="' + x + '" style="--k:' + x + '"></button>'; }).join('') + '</div></div>' +
        '<label class="cci-fld"><span>إضافة تلقائية عند ورود كلمة (اختياري)</span><input type="text" data-w value="' + (c ? esc(c.words || '') : '') + '" placeholder="مثال: تأجير، شهري"></label>' +
        '<p class="cci-hint">كل محادثة تحتوي رسالتها على إحدى هذه الكلمات تُضاف إلى التصنيف.</p>',
      foot: (c ? '<button type="button" class="cci-btn danger" data-del>حذف التصنيف</button>' : '') + '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-ok>حفظ</button>',
      on: function (m) {
        m.querySelector('.cci-cols').addEventListener('click', function (e) { var b = e.target.closest('[data-col]'); if (!b) return; col = b.getAttribute('data-col'); m.querySelectorAll('[data-col]').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); }); });
        function ok() {
          var inp = m.querySelector('[data-n]'), name = inp.value.trim(), words = m.querySelector('[data-w]').value.trim();
          if (!name || CATS.some(function (o) { return o !== c && o.name === name; })) { inp.classList.add('bad'); inp.focus(); A.ltoast(name ? 'يوجد تصنيف بهذا الاسم' : 'اكتب اسم التصنيف'); return; }
          var it = c || { id: 'c' + Date.now() }, changed = words !== (it.words || ''); it.name = name; it.c = col; it.words = words;
          if (!c) CATS.push(it);
          (rows || []).forEach(function (r) { setCat(r, it.id, true); });
          var list = words.split(/[،,]/).map(function (w) { return w.trim(); }).filter(Boolean), hit = 0;
          if (changed && list.length) A.rows.forEach(function (r) { if (!inCat(r, it.id) && list.some(function (w) { return (r.cciText || '').indexOf(w) !== -1; })) { setCat(r, it.id, true); hit++; } });
          save('cciCats', CATS); closeDialog(); repaint();
          A.ltoast('حُفظ التصنيف «' + name + '»' + (hit ? ' وأُضيفت إليه ' + hit + ' محادثة' : ''));
        }
        m.querySelector('[data-ok]').addEventListener('click', ok);
        m.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) { e.preventDefault(); ok(); } });
        var del = m.querySelector('[data-del]');
        if (del) del.addEventListener('click', function () {
          var at = CATS.indexOf(c); CATS.splice(at, 1); if (A.F.cat === c.id) A.F.cat = '';
          save('cciCats', CATS); closeDialog(); repaint();
          A.ltoast('حُذف التصنيف، وبقيت محادثاته كما هي', function () { CATS.splice(at, 0, c); save('cciCats', CATS); repaint(); });
        });
      }
    });
  }
  function pickCat(id) { A.F.cat = A.F.cat === id ? '' : id; A.F.chip = 'الكل'; A.applyList(); }

  /* ========================================================== look of the chat (WhatsApp's "chat theme") */
  var LOOKS = [['blue', 'ClickChat', 'الافتراضي'], ['green', 'قريب من واتساب', 'خلفية دافئة بنقوش'], ['plain', 'هادئ', 'خلفية بيضاء دون نقوش']];
  var look = load('cciLook', 'blue');
  function setLook(v) { look = v; save('cciLook', v); root.setAttribute('data-look', v); }
  if (root) root.setAttribute('data-look', look);
  function lookDialog() {
    dialog({
      title: 'مظهر الدردشة', sub: 'يخصك وحدك، ولا يتغير عند زملائك أو العملاء',
      body: '<div class="cci-looks" role="radiogroup" aria-label="مظهر الدردشة">' + LOOKS.map(function (l) {
        return '<button type="button" role="radio" aria-checked="' + (l[0] === look) + '" data-l="' + l[0] + '"><span class="cci-lookp" data-look="' + l[0] + '"><i class="in"></i><i class="out"></i><i class="in s"></i></span><b>' + l[1] + '</b><small>' + l[2] + '</small></button>';
      }).join('') + '</div>',
      on: function (m) { m.querySelector('.cci-looks').addEventListener('click', function (e) { var b = e.target.closest('[data-l]'); if (!b) return; setLook(b.getAttribute('data-l')); m.querySelectorAll('[data-l]').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); }); }); }
    });
  }

  /* ========================================================== ClickERP: sample records */
  var ERP = { on: load('cciErp', true), st: 'ok', show: load('cciErpShow', { cv: true, contracts: true, money: true, requests: true }) };
  var STAGES = ['عقد جديد', 'توثيق عقد مساند', 'تحت الإجراء لدى الدولة المصدرة', 'قيد إصدار التأشيرة', 'بانتظار تأكيد الرحلة', 'الرحلة مؤكدة', 'مكتمل'];
  var CVS = [
    { id: 'W-318', n: 'Grace Villanueva', i: 'GV', nat: 'الفلبين', job: 'عاملة منزلية', age: 31, exp: 5, rel: 'مسيحية', lang: 'العربية والإنجليزية', sal: 1500, price: 14500, was: 'الرياض وجدة' },
    { id: 'W-325', n: 'Siti Rahmawati', i: 'SR', nat: 'إندونيسيا', job: 'عاملة منزلية', age: 34, exp: 7, rel: 'مسلمة', lang: 'العربية', sal: 1500, price: 16200, was: 'الدمام' },
    { id: 'W-331', n: 'Mercy Wanjiru', i: 'MW', nat: 'كينيا', job: 'مربية أطفال', age: 28, exp: 3, rel: 'مسيحية', lang: 'الإنجليزية', sal: 1200, price: 9800, was: 'الرياض' },
    { id: 'W-340', n: 'Nirmala Perera', i: 'NP', nat: 'سريلانكا', job: 'طباخة', age: 38, exp: 9, rel: 'بوذية', lang: 'العربية', sal: 1600, price: 13900, was: 'جدة والكويت' },
    { id: 'W-344', n: 'Fatuma Hassan', i: 'FH', nat: 'كينيا', job: 'عاملة منزلية', age: 26, exp: 2, rel: 'مسلمة', lang: 'الإنجليزية والسواحلية', sal: 1100, price: 9500, was: 'لم يسبق لها العمل بالمملكة', held: true },
    { id: 'D-112', n: 'Ramesh Kumar', i: 'RK', nat: 'الهند', job: 'سائق خاص', age: 36, exp: 8, rel: 'هندوسي', lang: 'العربية والهندية', sal: 1800, price: 7900, was: 'الرياض', m: true },
    { id: 'D-118', n: 'Imran Hossain', i: 'IH', nat: 'بنغلاديش', job: 'سائق خاص', age: 33, exp: 6, rel: 'مسلم', lang: 'العربية', sal: 1500, price: 7200, was: 'الدمام', m: true },
    { id: 'D-121', n: 'Joel Mendoza', i: 'JM', nat: 'الفلبين', job: 'سائق خاص', age: 41, exp: 12, rel: 'مسيحي', lang: 'الإنجليزية', sal: 2000, price: 8900, was: 'جدة والرياض', m: true }];
  function cvById(id) { return CVS.filter(function (c) { return c.id === id; })[0]; }
  function sar(n) { return '<bdi dir="ltr">' + n.toLocaleString('en') + '</bdi> ر.س'; }
  function sarT(n) { return n.toLocaleString('en') + ' ر.س'; }
  function num(r) { return parseInt(key(r), 10) || 0; }
  /** The ClickERP client with this conversation's number: undefined until asked, null when there is none. */
  function client(r) {
    if (r.cciClient !== undefined) return r.cciClient;
    var name = A.rowName(r), i = num(r), c = null;
    if (key(r) === 'erp') c = { code: 'C-1482', name: name, al: [], cmp: [], branch: 'فرع الرياض', sent: [{ id: 'W-318', st: 'picked' }], reqs: [],
      deals: [{ id: 'RC-2041', kind: 'عقد استقدام', who: 'Ana Dela Cruz · عاملة منزلية', stage: 3, total: 14500, paid: 9500, due: '15 يناير', inv: 'INV-3310' }] };
    else if (!/^\+?\d+$/.test(name) && !/^[a-z]+\d+$/i.test(name)) c = make(name, i);
    return (r.cciClient = c);
  }
  function make(name, i) {
    var rent = i % 2 === 1;
    return window.CCI_DESK.seed({ code: 'C-' + (1100 + i), name: name, branch: i % 3 ? 'فرع الرياض' : 'فرع جدة', sent: [], reqs: [],
      deals: rent ? [{ id: 'RN-' + (870 + i), kind: 'عقد تأجير', who: 'عاملة منزلية · شهري', rent: 'ساري حتى 20 يناير', total: 2400, paid: 2400, due: '20 يناير', inv: 'INV-' + (3200 + i) }] : [] }, i);
  }
  function left(d) { return d.total - d.paid; }
  function moneyOk() { return ERP.show.money && !A.agent(); }
  function dealState(d) { return d.rent || STAGES[d.stage]; }
  function dealText(d) {
    return d.say ? d.say : d.rent ? 'عقد التأجير رقم ' + d.id + ' ' + d.rent + '. هل ترغبون في تجديده؟'
      : 'عقد الاستقدام رقم ' + d.id + ' في مرحلة «' + STAGES[d.stage] + '»، وهي المرحلة ' + (d.stage + 1) + ' من ' + STAGES.length + '.' + (STAGES[d.stage + 1] ? ' المرحلة التالية: ' + STAGES[d.stage + 1] + '.' : '') + ' سنبلغكم عند أي تحديث.';
  }
  function billText(d) { return left(d) ? 'المتبقي على الفاتورة رقم ' + d.inv + ' هو ' + sarT(left(d)) + ' من إجمالي ' + sarT(d.total) + '، وموعد استحقاقه ' + d.due + '.' : 'الفاتورة رقم ' + d.inv + ' مسددة بالكامل بمبلغ ' + sarT(d.total) + '. شكراً لكم.'; }

  /** The two ways a number is connected, and what each allows when sending. */
  function numKinds(all) {
    function kind(t, d, l) { return l.length ? '<div class="cci-kind"><b>' + t + '</b><small>' + l.map(function (x) { return esc(x.name); }).join('، ') + '</small><p>' + d + '</p></div>' : ''; }
    return '<div class="cci-kinds">' + kind('رقم رسمي من ميتا', 'رسائل حرة خلال 24 ساعة من آخر رسالة للعميل، وبعدها بقالب معتمد.', all.filter(function (x) { return !x.qr; })) +
      kind('رقم مربوط برمز QR', 'رسائل حرة في أي وقت، ولا تتوفر القوالب. يجب أن يبقى الجهاز مرتبطاً، والإرسال الكثيف قد يعرّض الرقم للحظر.', all.filter(function (x) { return x.qr; })) + '</div>';
  }
  /* how the two systems are connected, step by step */
  function linkDialog() {
    var all = A.nums(), n = all.length, opt = [['cv', 'السير الذاتية', 'البحث عن المتاح ومشاركته مع العميل'], ['contracts', 'العقود ومراحلها', 'الاستقدام والتأجير'], ['money', 'الفواتير والمتبقي', 'تظهر المبالغ لمن يملك صلاحية المالية فقط'], ['requests', 'تسجيل الطلبات والشكاوى', 'تُنشأ في ClickERP من الرسالة مباشرة']];
    function step(k, done, t, d, x) { return '<li class="' + (done ? 'done' : 'now') + '"><i>' + (done ? ic('check') : k) + '</i><div><b>' + t + '</b><p>' + d + '</p>' + (x || '') + '</div></li>'; }
    dialog({
      title: 'ربط واتساب بنظام ClickERP', sub: ERP.on ? 'الربط يعمل الآن' : 'خمس خطوات، وتُنفذ مرة واحدة لكل شركة', wide: true,
      body: '<ol class="cci-steps">' +
        step(1, true, 'أرقام واتساب متصلة بـ ClickChat', (n > 1 ? 'عدد الأرقام: ' + n + '، ويحدد المدير من يرى كل رقم.' : 'رقم واحد.') + ' الربط مع ClickERP واحد للنوعين، ويختلف الإرسال فقط.', numKinds(all)) +
        step(2, ERP.on, 'ربط الشركة بنظام ClickERP', ERP.on ? 'متصل بالنظام ' + ltr('erp.example.com') + '.' : 'أنشئ مفتاح الربط هنا، ثم ألصقه في ClickERP من إعدادات التواصل.',
          ERP.on ? '' : '<div class="cci-key"><code dir="ltr">ck_live_••••••••4f2a</code><button type="button" class="cci-btn ghost" data-copy>' + ic('copy') + 'نسخ المفتاح</button></div>') +
        step(3, ERP.on, 'التعرف على العميل من رقم جواله', 'عند وصول رسالة يُبحث عن الرقم في ClickERP، فيظهر ملف العميل وعقوده بجانب المحادثة. وإن لم يوجد، يمكنك ربطه بعميل أو إضافته.') +
        step(4, ERP.on, 'ما يظهر للموظف داخل المحادثة', 'تطبق صلاحيات الموظف نفسها في ClickERP.', '<div class="cci-tgs">' + opt.map(function (o) {
          return '<label class="cci-tg"><span><b>' + o[1] + '</b><small>' + o[2] + '</small></span><input type="checkbox" role="switch" data-s="' + o[0] + '"' + (ERP.show[o[0]] ? ' checked' : '') + (ERP.on ? '' : ' disabled') + '></label>';
        }).join('') + '</div>') +
        step(5, ERP.on, 'ما يستطيعه المساعد الذكي', 'يقرأ رسالة العميل ويرد من ClickERP في المحادثات التي يتولاها.', window.CCI_AI.settings(ERP.on)) + '</ol>',
      foot: '<a class="cci-link cci-hint" href="guides__integration.html">دليل الربط للمبرمج</a>' + (ERP.on ? '<button type="button" class="cci-btn ghost" data-off>إيقاف الربط</button><button type="button" class="cci-btn" data-x>تم</button>' : '<button type="button" class="cci-btn" data-on autofocus>' + ic('plug-zap') + 'تحقق من الربط</button>'),
      on: function (m) {
        m.addEventListener('change', function (e) { if (window.CCI_AI.change(e.target)) return; var k = e.target.getAttribute('data-s'); if (k) { ERP.show[k] = e.target.checked; save('cciErpShow', ERP.show); erpPaint(); } });
        m.addEventListener('click', function (e) {
          var b = e.target.closest('[data-copy], [data-on], [data-off]'); if (!b) return;
          if (b.hasAttribute('data-copy')) { A.ltoast('نُسخ المفتاح (للعرض فقط)'); return; }
          ERP.on = b.hasAttribute('data-on'); save('cciErp', ERP.on); erpPaint(); linkDialog(); dlg.cciFrom = null;
          A.ltoast(ERP.on ? 'اكتمل الربط مع ClickERP' : 'أُوقف الربط. المحادثات لم تتأثر');
        });
      }
    });
  }
  var SAME = [['محمد العتيبي', 'C-1190', 'فرع الرياض', 'عقد استقدام سارٍ'], ['مؤسسة العتيبي للمقاولات', 'C-1264', 'فرع جدة', 'عقد تأجير منتهٍ']];
  /** Design only: the answer ClickERP gives, picked from the preview strip. */
  function erpState(k) { ERP.st = k; document.querySelectorAll('[data-erp-st]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-erp-st') === k)); }); erpPaint(); }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-erp-st]'); if (b) erpState(b.getAttribute('data-erp-st')); });
  function erpPaint() { var s = document.querySelector('.cci-side-erp'); if (s) { var bad = ERP.on && ERP.st === 'down'; s.classList.toggle('off', !ERP.on); s.classList.toggle('down', bad); s.querySelector('em').textContent = !ERP.on ? 'غير مربوط' : bad ? 'لا يستجيب' : 'متصل'; } A.rows.forEach(function (r) { if (r.cciConv && r.cciConv.cciErp) r.cciConv.cciErp(); }); }

  /* ---------- a worker's CV as the customer receives it */
  function cvCard(c, price, parts) {
    parts = parts || { photo: true, video: true, file: true };
    return '<div class="cci-cv" data-brief="سيرة ذاتية · ' + esc(c.n) + '">' + window.CCI_DESK.media(c, parts, { esc: esc, ic: ic }) + '<div class="cci-cv-h"><span class="cci-cv-f">' + esc(c.i) + '</span><span><b dir="ltr">' + esc(c.n) + '</b><small>' + c.job + ' · ' + c.nat + '</small></span></div>' +
      '<dl><div><dt>العمر</dt><dd>' + c.age + ' سنة</dd></div><div><dt>الخبرة</dt><dd>' + c.exp + ' سنوات</dd></div><div><dt>الراتب</dt><dd>' + sar(c.sal) + '</dd></div>' + (price ? '<div><dt>رسوم الاستقدام</dt><dd>' + sar(c.price) + '</dd></div>' : '') + '</dl>' +
      (parts.file ? '<span class="cci-cv-pdf">' + ic('file-text') + '<span>السيرة الذاتية ' + ltr(c.id + '.pdf') + '</span></span>' : '') + '<span class="cci-cv-b">' + ic('reply') + 'أرغب في هذا الاختيار</span></div>';
  }

  /** What ClickERP says needs attention for this row's customer (WhatsApp rows only). */
  function alerts(r) { var c = ERP.on && r.cciWa ? client(r) : null; return c ? c.al : []; }
  function bell(r) { var l = alerts(r); return l.length ? '<em class="cci-bell' + (l[0].hot ? ' hot' : '') + '" role="img" title="' + esc(l[0].t) + '" aria-label="' + esc(l[0].t) + '">' + ic(l[0].ic) + '</em>' : ''; }

  /* ========================================================== one conversation */
  function convInit(conv, row, X) {
    var $ = function (s) { return conv.querySelector(s); }, wa = conv.getAttribute('data-kind') !== 'web', scroll = $('.cci-scroll'), ta = $('.cci-field textarea');

    /* categories in the details */
    conv.cciCats = function () {
      var box = $('[data-cats]'), top = $('.cci-hcats'), mine = catsOf(row); if (!box) return;
      if (top) top.innerHTML = '<button type="button" data-act="cats" title="تصنيف المحادثة" aria-label="تصنيف المحادثة">' + (chips(mine) || ic('tag') + '<span>إضافة تصنيف</span>') + '</button>';
      box.innerHTML = catsOf(row).map(function (c) { return '<span class="cci-tag cat" style="--k:' + c.c + '">' + esc(c.name) + '<button type="button" data-cat-rm="' + c.id + '" aria-label="إزالة ' + esc(c.name) + '">' + ic('x') + '</button></span>'; }).join('') +
        '<button type="button" class="cci-tag add" data-act="cats">' + ic('plus') + 'تصنيف</button>';
    };
    conv.cciCats();

    /* the conversation's own menu does what the row's menu does */
    var more = $('[data-pop="more"]');
    if (more) more.addEventListener('click', function () {
      conv.querySelectorAll('[data-row-do][data-on]').forEach(function (b) {
        var s = b.querySelector('span'), on = row.classList.contains(b.getAttribute('data-cls')); b.cciOff = b.cciOff || s.textContent;
        s.textContent = on ? b.getAttribute('data-on') : b.cciOff;
      });
    });

    /* an approved template, and the customer's answer that opens free writing (acted out in this design) */
    conv.cciTpl = function (name, text) { X.append('out', (name ? '<span class="cci-tplb">قالب · ' + esc(name) + '</span>' : '') + esc(text)); conv.cciAnswer(); };
    conv.cciAnswer = function () {
      if (conv.cciAsked || X.state() !== 'expired') return; conv.cciAsked = true;
      setTimeout(function () {
        var t = document.createElement('div'); t.className = 'cci-msg in cci-wr'; t.innerHTML = '<div class="cci-typing"><i></i><i></i><i></i></div>'; scroll.appendChild(t); scroll.scrollTop = scroll.scrollHeight;
        setTimeout(function () { t.remove(); X.append('in', 'أهلاً بكم، نعم تفضلوا'); if (X.state() === 'expired') X.state('open'); X.toast('رد العميل، فأصبحت الكتابة الحرة متاحة (محاكاة للعرض)'); }, 1800);
      }, 2400);
    };

    /* ---------- draft kept on the row */
    if (ta) ta.addEventListener('input', function () {
      var v = $('.cci-cbox').classList.contains('is-note') ? '' : ta.value.trim(), d = row.querySelector('.cci-dr'), p = A.preview(row);
      if (!v) { if (d) d.remove(); row.classList.remove('has-draft'); return; }
      if (!d && p) { d = document.createElement('span'); d.className = 'cci-dr'; d.innerHTML = '<b>مسودة:</b> <span></span>'; p.after(d); }
      if (d) { d.lastChild.textContent = v; row.classList.add('has-draft'); }
    });
    /* Ctrl+B / Ctrl+I, as in WhatsApp */
    if (ta) ta.addEventListener('keydown', function (e) {
      var m = (e.ctrlKey || e.metaKey) && { KeyB: '*', KeyI: '_' }[e.code]; if (!m) return;
      e.preventDefault(); var a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
      ta.value = v.slice(0, a) + m + v.slice(a, b) + m + v.slice(b); ta.setSelectionRange(a + 1, b + 1); ta.dispatchEvent(new Event('input'));
    });

    /* ---------- double click answers a message; files by drop or paste get a preview first */
    scroll.addEventListener('dblclick', function (e) {
      var m = e.target.closest('.cci-msg'); if (!m || e.target.closest('button, a, audio') || picking || conv.classList.contains('is-watch')) return;
      var s = getSelection(); if (s) s.removeAllRanges(); X.reply(m);
    });
    function canWrite() { var c = $('.cci-composer'); return !!c && !c.hidden && !c.classList.contains('is-gone'); }
    conv.cciFiles = function (files) {
      var f = files[0]; if (!f) return;
      if (conv.classList.contains('is-watch')) { X.toast('صلاحيتك على هذا الرقم متابعة فقط'); return; }
      if (!canWrite()) { X.toast('لا يمكن إرسال ملفات الآن. أرسل قالباً معتمداً أولاً'); return; }
      var img = /^image\//.test(f.type), url = img ? URL.createObjectURL(f) : '', kb = Math.max(1, Math.round(f.size / 1024));
      var file = '<span class="cci-file" data-brief="ملف · ' + esc(f.name) + '"><span>' + esc((f.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase()) + '</span><span><b>' + esc(f.name) + '</b><small>' + ltr(kb + ' KB') + '</small></span></span>';
      dialog({
        title: img ? 'إرسال صورة' : 'إرسال ملف', sub: 'إلى ' + esc(A.rowName(row)),
        body: '<div class="cci-fprev">' + (img ? '<img src="' + url + '" alt="معاينة الصورة">' : file) + '</div><label class="cci-fld"><span>تعليق (اختياري)</span><input type="text" data-cap></label>',
        foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go>' + ic('send') + 'إرسال</button>',
        on: function (m) {
          function go() { var cap = m.querySelector('[data-cap]').value.trim(); closeDialog(); X.append('out', (img ? '<span data-brief="صورة' + (cap ? ' · ' + esc(cap) : '') + '"><img class="cci-sentimg" src="' + url + '" alt="' + esc(cap || 'صورة') + '"></span>' : file) + (cap ? '<p class="cci-cap">' + esc(cap) + '</p>' : ''), { media: img }); }
          m.querySelector('[data-go]').addEventListener('click', go);
          m.querySelector('[data-cap]').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } });
        }
      });
    };
    var thread = $('.cci-thread'), deep = 0;
    function hasFile(e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') !== -1; }
    thread.addEventListener('dragenter', function (e) { if (hasFile(e)) { deep++; thread.classList.add('is-drop'); } });
    thread.addEventListener('dragleave', function (e) { if (hasFile(e) && --deep <= 0) { deep = 0; thread.classList.remove('is-drop'); } });
    thread.addEventListener('dragover', function (e) { if (hasFile(e)) e.preventDefault(); });
    thread.addEventListener('drop', function (e) { if (!hasFile(e)) return; e.preventDefault(); deep = 0; thread.classList.remove('is-drop'); conv.cciFiles(e.dataTransfer.files); });
    if (ta) ta.addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); conv.cciFiles(f); } });

    /* ---------- several messages at once */
    var picking = false, bar = null;
    function picked() { return [].slice.call(scroll.querySelectorAll('.cci-msg.is-pick')); }
    function setPick(on, first) {
      picking = on; scroll.classList.toggle('picking', on); conv.classList.toggle('is-picking', on);
      scroll.querySelectorAll('.is-pick').forEach(function (m) { m.classList.remove('is-pick'); });
      if (bar) { bar.remove(); bar = null; }
      if (!on) return;
      bar = document.createElement('div'); bar.className = 'cci-pickbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'الرسائل المحددة');
      bar.innerHTML = '<button type="button" class="cci-ib" data-k="x" title="إلغاء التحديد" aria-label="إلغاء التحديد">' + ic('x') + '</button><b aria-live="polite"></b>' +
        [['star', 'star', 'تمييز بنجمة'], ['copy', 'copy', 'نسخ'], ['forward', 'forward', 'إعادة توجيه']].map(function (b) { return '<button type="button" class="cci-ib" data-k="' + b[0] + '" title="' + b[2] + '" aria-label="' + b[2] + '">' + ic(b[1]) + '</button>'; }).join('');
      thread.appendChild(bar);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k'), all = picked();
        if (k !== 'x' && !all.length) return;
        if (k === 'star') { all.forEach(function (m) { m.classList.add('starred'); }); starCount(); X.toast('مُيّزت ' + all.length + ' رسالة بنجمة'); }
        if (k === 'copy') { try { navigator.clipboard.writeText(all.map(function (m) { return X.who(m) + ': ' + X.text(m); }).join('\n')); } catch (x) {} X.toast('نُسخت ' + all.length + ' رسالة'); }
        setPick(false);
        if (k === 'forward') X.openModal('forward');
      });
      if (first) first.classList.add('is-pick');
      count();
    }
    function count() { bar.querySelector('b').textContent = picked().length + ' محددة'; }
    scroll.addEventListener('click', function (e) {
      if (!picking) return; e.preventDefault(); e.stopPropagation();
      var m = e.target.closest('.cci-msg'); if (m) { m.classList.toggle('is-pick'); count(); }
    }, true);
    document.addEventListener('keydown', function (e) { if (picking && conv.isConnected && e.key === 'Escape') setPick(false); });
    function starCount() { var n = $('.cci-star-n'); if (n) n.textContent = scroll.querySelectorAll('.cci-msg.starred').length; }

    /* message menu: what cc-inbox.js does not handle itself */
    conv.cciMsg = function (k, m, text) {
      if (k === 'select') setPick(true, m);
      else if (k === 'erp') { if (!gate()) return; if (/شكوى|مشكلة|أشتكي/.test(text)) desk.complaint(text); else desk.order(/تأجير|إيجار|أستأجر/.test(text) ? 'rent' : /نقل/.test(text) ? 'move' : 'recruit', { note: text }); }
      else if (k === 'info') {
        var t = (m.querySelector('.cci-meta').textContent.match(/\d+:\d+\s*[صم]/) || [''])[0], bad = m.classList.contains('failed');
        dialog({ title: 'معلومات الرسالة', body: '<p class="cci-dq2">' + esc(text) + '</p>' + (bad ? '<div class="cci-mi-r"><i class="bad">' + ic('circle-alert') + '</i><span>لم تُرسل</span><b>' + t + '</b></div>' :
          [['check', 'أُرسلت'], ['check-check', 'وصلت إلى العميل'], ['check-check', 'قُرئت', 'read']].map(function (s) { return '<div class="cci-mi-r"><i class="' + (s[2] || '') + '">' + ic(s[0]) + '</i><span>' + s[1] + '</span><b>' + t + '</b></div>'; }).join('')) +
          '<div class="cci-mi-r"><i>' + ic('user-round') + '</i><span>أرسلها</span><b>' + (m.querySelector('.cci-from.bot') ? 'روبوت الدردشة' : A.me) + '</b></div>' });
      }
    };
    function starredList() {
      var all = [].slice.call(scroll.querySelectorAll('.cci-msg.starred'));
      dialog({ title: 'الرسائل المميزة بنجمة', sub: esc(A.rowName(row)), body: all.length ? all.map(function (m, i) { return '<button type="button" class="cci-opt" data-i="' + i + '"><span><b>' + esc(X.who(m)) + '</b><small>' + esc(X.text(m)) + '</small></span></button>'; }).join('') : '<p class="cci-p cci-none">لا توجد رسائل مميزة بعد. من خيارات أي رسالة اختر «تمييز بنجمة».</p>',
        on: function (d) { d.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; closeDialog(); X.jump(all[+b.getAttribute('data-i')]); }); } });
    }

    /* ---------------------------------------------------------- ClickERP in this conversation */
    function compose(text) {
      if (!canWrite()) { X.toast('انتهت نافذة الـ 24 ساعة. اختر قالباً معتمداً'); X.openModal('template'); return; }
      var re = $('[data-mode="reply"]'); if (re && re.getAttribute('aria-selected') !== 'true') re.click();
      ta.value = ta.value.trim() ? ta.value.trim() + '\n' + text : text; ta.dispatchEvent(new Event('input')); ta.focus();
      X.toast('أُدرج الرد في خانة الكتابة. راجعه ثم أرسله');
    }
    function cvDialog(job) {
      var nats = CVS.map(function (c) { return c.nat; }).filter(function (n, i, a) { return a.indexOf(n) === i; }), jobs = CVS.map(function (c) { return c.job; }).filter(function (n, i, a) { return a.indexOf(n) === i; }), sel = [], open = canWrite();
      function opts(all, name, on) { return '<option value="">' + name + '</option>' + all.map(function (o) { return '<option' + (o === on ? ' selected' : '') + '>' + o + '</option>'; }).join(''); }
      dialog({
        title: 'مشاركة سير ذاتية من ClickERP', sub: 'إلى ' + esc(A.rowName(row)) + ' · المتاح للحجز الآن', wide: true,
        body: '<div class="cci-cvf"><label class="cci-psearch">' + ic('search') + '<input type="search" placeholder="بحث بالاسم أو الرقم" aria-label="بحث بالاسم أو الرقم"></label><select data-fj aria-label="المهنة">' + opts(jobs, 'كل المهن', job) + '</select><select data-fn aria-label="الجنسية">' + opts(nats, 'كل الجنسيات') + '</select></div>' +
          '<div class="cci-chks" role="group" aria-label="ما يُرسل مع كل سيرة"><b>يُرسل مع كل سيرة:</b>' + [['photo', 'الصورة'], ['video', 'الفيديو'], ['file', 'ملف السيرة']].map(function (p) { return '<label><input type="checkbox" data-part="' + p[0] + '" checked>' + p[1] + '</label>'; }).join('') + '</div><div class="cci-cvs"></div>' + (open ? '' : '<p class="cci-hint warn">انتهت نافذة الـ 24 ساعة، لذلك تُرسل كل سيرة بالقالب المعتمد «مشاركة سيرة ذاتية».</p>'),
        foot: '<label class="cci-tg in cci-hint"><input type="checkbox" role="switch" data-price' + (moneyOk() ? ' checked' : '') + '><span>إظهار رسوم الاستقدام</span></label><button type="button" class="cci-btn" data-go disabled>إرسال</button>',
        on: function (m) {
          var box = m.querySelector('.cci-cvs'), go = m.querySelector('[data-go]');
          function paint() {
            var q = m.querySelector('input[type="search"]').value.trim().toLowerCase(), j = m.querySelector('[data-fj]').value, n = m.querySelector('[data-fn]').value, cl = client(row), had = (cl ? cl.sent : []).map(function (s) { return s.id; });
            box.innerHTML = CVS.filter(function (c) { return (!j || c.job === j) && (!n || c.nat === n) && (!q || (c.n + c.id).toLowerCase().indexOf(q) !== -1); }).map(function (c) {
              return '<div class="cci-cvr"><button type="button" class="cci-cvo" role="checkbox" aria-checked="' + (sel.indexOf(c.id) !== -1) + '" data-id="' + c.id + '"' + (c.held ? ' disabled' : '') + '><span class="cci-cv-f">' + c.i + '</span><span class="t"><b dir="ltr">' + esc(c.n) + '</b><small>' + c.job + ' · ' + c.nat + ' · ' + c.age + ' سنة</small><small>خبرة ' + c.exp + ' سنوات · ' + c.lang + '</small></span>' +
                '<span class="e">' + (c.held ? '<em>محجوزة</em>' : had.indexOf(c.id) !== -1 ? '<em>أُرسلت سابقاً</em>' : '') + (moneyOk() ? '<b>' + sar(c.price) + '</b>' : '') + '</span><i>' + ic('check') + '</i></button><button type="button" class="cci-cvp" data-view="' + c.id + '" title="الصورة والفيديو والملف" aria-label="معاينة ' + esc(c.n) + '">' + ic('eye') + '</button></div>';
            }).join('') || '<p class="cci-p cci-none">لا توجد سير ذاتية مطابقة</p>';
            go.disabled = !sel.length; go.textContent = sel.length ? 'إرسال ' + (sel.length === 1 ? 'سيرة ذاتية' : sel.length === 2 ? 'سيرتين ذاتيتين' : sel.length + ' سير ذاتية') : 'اختر سيرة ذاتية';
          }
          m.addEventListener('input', paint); m.addEventListener('change', paint);
          box.addEventListener('click', function (e) {
            var see = e.target.closest('[data-view]');
            if (see) { // over the list, so the selection stays
              var o = document.createElement('div'); o.className = 'cci-over'; o.innerHTML = '<button type="button" class="cci-btn ghost" data-back>' + ic('chevron-right') + 'العودة إلى القائمة</button>' + window.CCI_DESK.viewer(cvById(see.getAttribute('data-view')), 'photo', kit);
              m.querySelector('.cci-dlg').appendChild(o); window.CCI_DESK.wireViewer(o, kit); var bk = o.querySelector('[data-back]'); bk.focus(); bk.addEventListener('click', function () { o.remove(); see.focus(); }); return;
            }
            var b = e.target.closest('[data-id]'); if (!b) return; var id = b.getAttribute('data-id'), at = sel.indexOf(id);
            if (at !== -1) sel.splice(at, 1); else if (sel.length === 5) { X.toast('يمكن إرسال 5 سير ذاتية كحد أقصى في المرة'); return; } else sel.push(id);
            paint(); box.querySelector('[data-id="' + id + '"]').focus();
          });
          go.addEventListener('click', function () {
            var price = m.querySelector('[data-price]').checked, cl = client(row), parts = {}; m.querySelectorAll('[data-part]').forEach(function (p) { parts[p.getAttribute('data-part')] = p.checked; }); closeDialog();
            sel.forEach(function (id) { X.append('out', (open ? '' : '<span class="cci-tplb">قالب · مشاركة سيرة ذاتية</span>') + cvCard(cvById(id), price, parts), { media: true }); if (cl) { cl.sent = cl.sent.filter(function (s) { return s.id !== id; }); cl.sent.unshift({ id: id, st: 'sent' }); } });
            X.append('sys', '<span>' + (cl ? 'سُجلت المشاركة في ملف العميل ' + cl.code + ' في ClickERP' : 'أُرسلت السير الذاتية. اربط الرقم بعميل لتُحفظ في ملفه') + '</span>');
            conv.cciErp();
          });
          paint();
        }
      });
    }
    function bookDialog(id) {
      var c = cvById(id), cl = client(row);
      dialog({
        title: 'حجز وإنشاء عقد استقدام', sub: 'يُنشأ العقد في ClickERP ويبدأ من مرحلة «' + STAGES[0] + '»',
        body: '<div class="cci-sec-b flat">' + [['العميل', esc(cl.name) + ' · ' + cl.code], ['العمالة المختارة', '<bdi dir="ltr">' + esc(c.n) + '</bdi> · ' + c.job], ['الفرع', cl.branch]].concat(moneyOk() ? [['رسوم الاستقدام', sar(c.price)]] : []).map(function (x) { return '<div class="cci-kv"><span>' + x[0] + '</span><span>' + x[1] + '</span></div>'; }).join('') + '</div>' +
          '<label class="cci-tg in"><input type="checkbox" role="switch" data-tell checked><span>إدراج رسالة تأكيد للعميل في خانة الكتابة</span></label>',
        foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go autofocus>حجز وإنشاء العقد</button>',
        on: function (m) {
          m.querySelector('[data-go]').addEventListener('click', function () {
            var tell = m.querySelector('[data-tell]').checked, no = nextDeal(cl);
            closeDialog(); book(cl, c);
            if (tell) compose('تم حجز اختياركم بنجاح، ورقم عقد الاستقدام ' + no + '. سنرسل لكم رابط توثيق العقد في مساند.');
          });
        }
      });
    }
    function nextDeal(cl) { return 'RC-' + (2058 + cl.deals.length - 1); }
    /** Reserve the worker and open the contract; used by the dialog and by the assistant's approved card. */
    function book(cl, c) {
      var no = nextDeal(cl);
      cl.deals.unshift({ id: no, kind: 'عقد استقدام', who: c.n + ' · ' + c.job, stage: 0, total: c.price, paid: 0, due: '8 يناير', inv: 'INV-' + (3340 + cl.deals.length) });
      cl.sent.forEach(function (s) { if (s.id === c.id) s.st = 'booked'; }); c.held = true;
      X.append('sys', '<span>حُجزت السيرة ' + c.id + ' وأُنشئ العقد ' + no + ' في ClickERP بواسطة ' + A.me + '</span>'); conv.cciErp();
      return no;
    }
    function matchDialog() {
      var people = [['محمد العتيبي', 'C-1190', 'فرع الرياض'], ['سلمى الحربي', 'C-1233', 'فرع جدة'], ['فهد الدوسري', 'C-1307', 'فرع الرياض']], nm = A.rowName(row);
      dialog({
        title: 'ربط الرقم بعميل في ClickERP', sub: 'يُحفظ الربط، فيظهر ملفه في كل محادثة قادمة',
        body: '<label class="cci-psearch">' + ic('search') + '<input type="search" placeholder="اسم العميل أو رقم ملفه" aria-label="بحث عن عميل"></label><div>' + people.map(function (p, i) { return '<button type="button" class="cci-opt" data-p="' + i + '"><span><b>' + p[0] + '</b><small>' + p[1] + ' · ' + p[2] + '</small></span></button>'; }).join('') + '</div>',
        foot: '<button type="button" class="cci-btn ghost" data-new>' + ic('user-plus') + 'إضافة كعميل جديد</button>',
        on: function (m) {
          m.querySelector('input').addEventListener('input', function () { var q = this.value.trim(); m.querySelectorAll('[data-p]').forEach(function (b) { b.hidden = !!q && b.textContent.indexOf(q) === -1; }); });
          function done(c) { row.cciClient = c; closeDialog(); conv.cciErp(); X.append('sys', '<span>رُبط الرقم بالعميل ' + esc(c.name) + ' (' + c.code + ') في ClickERP</span>'); }
          m.querySelectorAll('[data-p]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-p'), c = make(people[i][0], i + 1); c.code = people[i][1]; c.branch = people[i][2]; done(c); }); });
          m.querySelector('[data-new]').addEventListener('click', function () { var c = make(nm, 0); c.code = 'C-' + (1490 + num(row)); c.branch = 'فرع الرياض'; done(c); });
        }
      });
    }
    function gate() {
      if (!ERP.on) { linkDialog(); return false; }
      if (ERP.st === 'ok') return true;
      X.toast({ wait: 'جارٍ تحميل بيانات العميل من ClickERP', down: 'ClickERP لا يستجيب الآن. تابع المحادثة وأعد المحاولة بعد قليل', deny: 'حسابك لا يملك هذه الصلاحية في ClickERP', many: 'اختر العميل أولاً من تبويب ClickERP' }[ERP.st]);
      if (ERP.st === 'many') X.tab('erp');
      return false;
    }
    /** What the tab shows while ClickERP is not answering normally. The conversation itself never waits for it. */
    function trouble() {
      function box(i, t, d, b) { return '<div class="cci-erp0" role="status">' + ic(i) + '<b>' + t + '</b><p>' + d + '</p>' + (b || '') + '</div>'; }
      if (ERP.st === 'wait') return '<div class="cci-skel" role="status" aria-label="جارٍ تحميل بيانات العميل من ClickERP"><i></i><i></i><i class="b"></i><i class="b"></i></div>';
      if (ERP.st === 'down') return box('plug-zap', 'ClickERP لا يستجيب', 'المحادثة والإرسال يعملان كالمعتاد. آخر اتصال ناجح 10:32 ص.', '<button type="button" class="cci-btn" data-erp="retry">إعادة المحاولة</button>');
      if (ERP.st === 'deny') return box('user-round', 'لا تملك صلاحية عرض ملف العميل', 'تُمنح الصلاحية من صفحة الصلاحيات في ClickERP، أو يكون العميل تابعاً لفرع آخر.', '<button type="button" class="cci-btn ghost" data-erp="ask">طلب الصلاحية من المدير</button>');
      return '<div class="cci-pick"><b>الرقم مسجل لأكثر من عميل</b><p>اختر صاحب هذه المحادثة. يُحفظ الاختيار لها، ولا تُعرض أي بيانات قبله.</p>' + SAME.map(function (p, i) { return '<button type="button" class="cci-opt" data-erp="pick" data-id="' + i + '"><span><b>' + p[0] + '</b><small>' + ltr(p[1]) + ' · ' + p[2] + ' · ' + p[3] + '</small></span></button>'; }).join('') + '<button type="button" class="cci-link" data-erp="pick" data-id="none">ليس أياً منهم</button></div>';
    }
    function erpAct(k, id) {
      if (k === 'link') { linkDialog(); return; }
      if (k === 'retry') { erpState('wait'); setTimeout(function () { erpState('ok'); X.toast('عاد الاتصال بنظام ClickERP'); }, 1200); return; }
      if (k === 'ask') { X.toast('أُرسل الطلب إلى مدير الحساب (للعرض فقط)'); return; }
      if (k === 'pick') { ERP.st = 'ok'; if (id === 'none') row.cciClient = null; else { var p = SAME[+id], c = make(p[0], +id + 1); c.code = p[1]; c.branch = p[2]; row.cciClient = c; X.append('sys', '<span>اختير العميل ' + esc(c.name) + ' (' + c.code + ') لهذه المحادثة</span>'); } erpState('ok'); return; }
      if (!gate()) return;
      var cl = client(row), d = cl && cl.deals.filter(function (x) { return !id || x.id === id; })[0];
      if (k === 'cv') cvDialog(id);
      else if (k === 'book') bookDialog(id);
      else if (k === 'request') desk.order();
      else if (k === 'complaint') desk.complaint('');
      else if (k === 'notify') desk.notify('');
      else if (k === 'match') matchDialog();
      else if (k === 'open') X.toast('يُفتح ملف العميل في ClickERP بتسجيل دخولك نفسه (للعرض فقط)');
      else if (!cl) matchDialog();
      else if (!d) X.toast('لا توجد عقود لهذا العميل في ClickERP');
      else compose(k === 'bill' ? billText(d) : dealText(d));
    }
    conv.cciErpAct = erpAct;
    var kit = { qr: function () { return !!(A.rowNum(row) || {}).qr; }, dialog: dialog, close: closeDialog, rowName: A.rowName, newClient: function (name) { var c = make(name, 0); c.code = 'C-' + (1490 + num(row)); c.branch = 'فرع الرياض'; return c; }, uniq: function (k) { return CVS.map(function (c) { return c[k]; }).filter(function (n, i, a) { return a.indexOf(n) === i; }); }, erp: ERP, stages: STAGES, cvs: CVS, me: A.me, agent: A.agent, esc: esc, ltr: ltr, ic: ic, sar: sar, client: function (r) { return ERP.st === 'ok' ? client(r) : undefined; }, cvById: cvById, cvCard: cvCard, dealText: dealText, billText: billText, left: left, moneyOk: moneyOk, compose: compose, book: book, repaint: repaint };
    var desk = wa ? window.CCI_DESK.conv(conv, row, X, kit) : null; kit.desk = desk;
    if (wa) window.CCI_AI.conv(conv, row, X, kit);
    window.CCI_VOICE.conv(conv, row, X, kit, wa);
    function pane() {
      var s = ERP.show, cl = client(row);
      if (ERP.on && ERP.st !== 'ok') return trouble();
      if (!ERP.on) return '<div class="cci-erp0">' + ic('plug-zap') + '<b>لم يُربط ClickERP بعد</b><p>بعد الربط تظهر هنا بيانات العميل وعقوده وفواتيره، وتُشارك السير الذاتية من المحادثة مباشرة.</p><button type="button" class="cci-btn" data-erp="link">خطوات الربط</button></div>';
      var acts = '<div class="cci-erpa">' + (s.cv ? '<button type="button" data-erp="cv">' + ic('contact') + 'مشاركة سيرة ذاتية</button>' : '') + (s.requests ? '<button type="button" data-erp="request">' + ic('clipboard-list') + 'تسجيل طلب</button><button type="button" data-erp="complaint">' + ic('circle-alert') + 'تسجيل شكوى</button>' : '') + '<button type="button" data-erp="notify">' + ic('bell') + 'تنبيه موظف</button></div>';
      if (!cl) return '<div class="cci-erp0">' + ic('user-plus') + '<b>الرقم غير مسجل في ClickERP</b><p>سجّل طلبه ليُفتح له ملف، أو اربطه بعميل موجود.</p><button type="button" class="cci-btn" data-erp="match">ربط بعميل</button></div>' + acts;
      function card(t, body) { return '<section class="cci-erpc"><h4>' + t + '</h4>' + body + '</section>'; }
      var out = '<div class="cci-erph"><span><b>' + esc(cl.name) + '</b><small>' + ltr(cl.code) + ' · ' + cl.branch + '</small></span><button type="button" class="cci-link" data-erp="open">فتح الملف' + ic('external-link') + '</button></div>' + (cl.al.length ? '<div class="cci-als">' + desk.alerts(cl) + '</div>' : '') + acts;
      if (s.cv && cl.sent.length) out += card('السير الذاتية المرسلة', cl.sent.map(function (x) {
        var c = cvById(x.id), st = { sent: 'أُرسلت', picked: 'اختارها العميل', booked: 'محجوزة له' }[x.st];
        return '<div class="cci-erpv"><span class="cci-cv-f">' + c.i + '</span><span><b dir="ltr">' + esc(c.n) + '</b><small>' + c.job + ' · ' + c.nat + '</small></span><em data-k="' + x.st + '">' + st + '</em>' + (x.st === 'picked' ? '<button type="button" class="cci-btn full" data-erp="book" data-id="' + x.id + '">حجز وإنشاء عقد</button>' : '') + '</div>';
      }).join(''));
      if (s.contracts) out += card('العقود', cl.deals.map(function (d) {
        return '<div class="cci-deal"><div class="h"><b>' + d.kind + ' ' + ltr(d.id) + '</b></div><small>' + esc(d.who) + '</small>' +
          (d.rent ? '<p>' + d.rent + '</p>' : '<div class="cci-stg" role="img" aria-label="المرحلة ' + (d.stage + 1) + ' من ' + STAGES.length + '">' + STAGES.map(function (x, i) { return '<i class="' + (i < d.stage ? 'on' : i === d.stage ? 'now' : '') + '" title="' + x + '"></i>'; }).join('') + '</div><p>' + STAGES[d.stage] + '<small>' + (d.stage + 1) + ' من ' + STAGES.length + '</small></p>') +
          '<button type="button" class="cci-link" data-erp="deal" data-id="' + d.id + '">' + ic('send') + 'إرسال الحالة للعميل</button></div>';
      }).join('') || '<p class="cci-p cci-none">لا توجد عقود</p>');
      if (s.money && cl.deals.length) out += card('الفواتير', A.agent() ? '<p class="cci-p cci-none">تظهر المبالغ لمن يملك صلاحية المالية في ClickERP</p>' : cl.deals.map(function (d) {
        return '<div class="cci-bill"><span><b>' + ltr(d.inv) + '</b><small>' + (left(d) ? 'تستحق ' + d.due : 'مسددة بالكامل') + '</small></span><span class="n"><b>' + sar(left(d)) + '</b><small>' + (left(d) ? 'المتبقي من ' + sar(d.total) : 'المتبقي') + '</small></span><button type="button" class="cci-link" data-erp="bill" data-id="' + d.id + '">' + ic('send') + (left(d) ? 'إرسال تذكير بالسداد' : 'إرسال تأكيد السداد') + '</button></div>';
      }).join(''));
      if (s.requests && cl.cmp.length) out += card('الشكاوى', desk.complaints(cl));
      if (s.requests && cl.reqs.length) out += card('الطلبات', cl.reqs.map(function (q) { return '<div class="cci-bill"><span><b>' + q.t + ' ' + ltr(q.id) + '</b><small>' + esc(q.d) + '</small></span><span class="n"><small>' + q.o + '</small></span></div>'; }).join(''));
      return out;
    }
    /** What the last customer message asks about, answered from ClickERP above the composer. */
    function hint() {
      var bar = $('.cci-erpbar'); if (!bar) return;
      var ins = scroll.querySelectorAll('.cci-msg.in'), last = ins[ins.length - 1], t = last ? X.text(last) : '', cl = ERP.on && ERP.st === 'ok' && client(row), d = cl && cl.deals[0], s = ERP.show, c = [];
      var driver = /سائق/.test(t);
      if (ERP.on && ERP.st === 'ok' && s.cv && /سير|سيرة|عاملة|سائق|طباخة/.test(t)) { var n = CVS.filter(function (x) { return !x.held && (!driver || x.job === 'سائق خاص'); }).length; c.push('<button type="button" data-erp="cv"' + (driver ? ' data-id="سائق خاص"' : '') + '>' + ic('contact') + (driver ? 'سير السائقين المتاحة' : 'السير الذاتية المتاحة') + '<b>' + n + '</b></button>'); }
      if (d && moneyOk() && /باقي|متبقي|مبلغ|فاتور|سداد|دفع/.test(t)) { var o = cl.deals.filter(left)[0] || d; c.push('<button type="button" data-erp="bill" data-id="' + o.id + '">' + ic('credit-card') + 'المتبقي<b>' + sar(left(o)) + '</b></button>'); }
      if (d && s.contracts && /عقد|تأشيرة|مساند/.test(t)) c.push('<button type="button" data-erp="deal" data-id="' + d.id + '">' + ic('file-text') + d.id + '<b>' + dealState(d) + '</b></button>');
      var after = last && [].some.call(scroll.querySelectorAll('.cci-msg.out'), function (m) { return last.compareDocumentPosition(m) & 4; });
      bar.hidden = !c.length || !!after || !canWrite();
      bar.querySelector('div').innerHTML = c.join('');
    }
    conv.cciErp = function () { var p = $('[data-ip="erp"]'); if (p) p.innerHTML = pane(); hint(); if (desk) desk.paint(); };
    conv.cciHint = hint;
    if (wa) conv.cciErp();

    conv.addEventListener('click', function (e) {
      var b = e.target.closest('[data-erp], [data-act="cats"], [data-cat-rm], [data-act="starred"], [data-row-do], [data-erp-menu]'); if (!b) return;
      e.stopPropagation();
      if (b.hasAttribute('data-erp')) { X.closePop(); erpAct(b.getAttribute('data-erp'), b.getAttribute('data-id')); }
      else if (b.hasAttribute('data-cat-rm')) { setCat(row, b.getAttribute('data-cat-rm'), false); repaint(); }
      else if (b.hasAttribute('data-row-do')) { X.closePop(); A.rowAct(b.getAttribute('data-row-do'), row); }
      else if (b.hasAttribute('data-erp-menu')) {
        var s = ERP.show, it = function (k, i, t) { return '<button type="button" role="menuitem" data-k="' + k + '">' + ic(i) + '<span>' + t + '</span></button>'; };
        menu(b, 'ClickERP', ERP.on ? '<p class="cci-pop-h">من ClickERP</p>' + (s.cv ? it('cv', 'contact', 'مشاركة سيرة ذاتية') : '') + (s.contracts ? it('deal', 'file-text', 'حالة العقد') : '') + (moneyOk() ? it('bill', 'credit-card', 'الفاتورة والمتبقي') : '') + (s.requests ? it('request', 'clipboard-list', 'تسجيل طلب') + it('complaint', 'circle-alert', 'تسجيل شكوى') : '') + it('notify', 'bell', 'تنبيه موظف') + '<hr>' + it('pane', 'user-round', 'ملف العميل') : it('link', 'plug-zap', 'ربط ClickERP'), function (x) {
          var k = x.getAttribute('data-k'); closePop(true); if (k === 'pane') X.tab('erp'); else erpAct(k);
        });
      }
      else if (b.getAttribute('data-act') === 'cats') { var at = b.closest('.cci-pop') ? more : b; X.closePop(); catMenu([row], at); }
      else starredList();
    });
  }

  /* ========================================================== a new conversation: who, from which number, which template */
  var TPL = [['ترحيب', 'أهلاً {1}، معك فريق {2}. يسعدنا خدمتك، كيف يمكننا مساعدتك؟'], ['متابعة عرض السعر', 'أهلاً {1}، نود متابعة عرض السعر المرسل إليك. هل لديك أي استفسار؟'],
    ['تذكير بموعد', 'أهلاً {1}، نذكرك بموعدك معنا غداً الساعة 11:00 صباحاً. للتأكيد يرجى الرد على هذه الرسالة.'], ['إشعار فاتورة', 'أهلاً {1}، صدرت فاتورتك الجديدة. يمكنك الرد هنا لأي استفسار بخصوصها.']];
  function newChat() {
    var nums = (A.agent() ? A.nums().slice(0, 1) : A.nums()).filter(function (n) { return A.mayReply(n.id); }), pick = null, t = 0;
    var people = A.rows.filter(function (r) { return r.cciWa && A.mayOpen(r) && !A.watching(r) && r.cciFolder !== 'deleted'; });
    dialog({
      title: 'رسالة جديدة', sub: 'ابدأ محادثة واتساب مع عميل أو رقم جديد', wide: true,
      body: '<div class="cci-new"><div class="a"><label class="cci-fld"><span>إلى</span><input type="text" data-to autofocus autocomplete="off" placeholder="اسم العميل أو رقم الجوال" aria-label="اسم العميل أو رقم الجوال"></label><div class="cci-newl" role="listbox" aria-label="العملاء"></div></div>' +
        '<div class="b">' + (nums.length > 1 ? '<label class="cci-fld"><span>الإرسال من رقم</span><select data-from>' + nums.map(function (n) { return '<option value="' + n.id + '"' + (n.off ? ' disabled' : '') + '>' + n.name + (n.off ? ' (غير متصل)' : '') + '</option>'; }).join('') + '</select></label>' : '') +
        '<div class="cci-fld"><span data-tl>القالب المعتمد</span><div class="cci-newt" role="radiogroup" aria-label="القالب المعتمد">' + TPL.map(function (x, i) { return '<button type="button" role="radio" data-t="' + i + '" aria-checked="' + !i + '">' + x[0] + '</button>'; }).join('') + '</div></div><div class="cci-newp"><p></p></div><textarea class="cci-newf" rows="4" aria-label="نص الرسالة" placeholder="اكتب رسالتك" hidden></textarea><p class="cci-hint" data-nh></p></div></div>',
      foot: '<button type="button" class="cci-btn ghost" data-open hidden>فتح المحادثة</button><button type="button" class="cci-btn" data-go disabled>' + ic('send') + '<span>إرسال القالب</span></button>',
      on: function (m) {
        var to = m.querySelector('[data-to]'), box = m.querySelector('.cci-newl'), go = m.querySelector('[data-go]'), op = m.querySelector('[data-open]');
        function qr() { var s = m.querySelector('[data-from]'); return !!(nums.filter(function (n) { return n.id === (s ? s.value : nums[0].id); })[0] || {}).qr; }
        m.querySelector('.cci-newf').addEventListener('input', function () { paint(); });
        if (m.querySelector('[data-from]')) m.querySelector('[data-from]').addEventListener('change', function () { paint(); });
        function phone() { var d = to.value.replace(/[^\d+]/g, ''); if (/^05\d{8}$/.test(d)) d = '+966' + d.slice(1); else if (/^00/.test(d)) d = '+' + d.slice(2); else if (/^[1-9]\d{9,}$/.test(d)) d = '+' + d; return /^\+\d{10,15}$/.test(d) ? d : ''; }
        function paint() {
          var q = to.value.trim().toLowerCase(), ph = pick ? '' : phone(), hit = people.filter(function (r) { return !q || pick || A.rowName(r).toLowerCase().indexOf(q) !== -1; }).slice(0, 30);
          box.innerHTML = (ph ? '<button type="button" role="option" aria-selected="true" class="new">' + ic('user-plus') + '<span><b dir="ltr">' + ph + '</b><small>رقم جديد</small></span></button>' : '') +
            hit.map(function (r) { var i = A.rows.indexOf(r); return '<button type="button" role="option" aria-selected="' + (pick === r) + '" data-r="' + i + '"><span class="f">' + r.querySelector(':scope > span > span:first-child').innerHTML + '</span><span><b>' + esc(A.rowName(r)) + '</b><small>' + esc((A.preview(r) || {}).textContent || '') + '</small></span>' + ic('check') + '</button>'; }).join('') || (ph ? '' : '<p class="cci-p cci-none">لا يوجد عميل بهذا الاسم. اكتب رقم الجوال كاملاً لبدء محادثة جديدة.</p>');
          var nm = pick ? A.rowName(pick).split(' ')[0] : 'بك'; if (/^\+/.test(nm)) nm = 'بك';
          m.querySelector('.cci-newp p').textContent = TPL[t][1].replace('{1}', nm).replace('{2}', 'كليك آند مور');
          var free = qr(), ft = m.querySelector('.cci-newf');
          m.querySelector('.cci-newt').hidden = m.querySelector('.cci-newp').hidden = free; ft.hidden = !free;
          m.querySelector('[data-tl]').textContent = free ? 'نص الرسالة' : 'القالب المعتمد'; go.querySelector('span').textContent = free ? 'إرسال' : 'إرسال القالب';
          m.querySelector('[data-nh]').textContent = free ? 'هذا الرقم مربوط برمز QR، فتكتب رسالتك مباشرة دون قالب.' : 'يشترط واتساب أن تبدأ المحادثة بقالب معتمد، ثم تكتب بحرية بعد رد العميل.';
          go.disabled = (!pick && !ph) || (free && !ft.value.trim()); op.hidden = !pick;
        }
        to.addEventListener('input', function () { pick = null; paint(); });
        to.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing && !go.disabled) { e.preventDefault(); go.click(); } });
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-r]'); if (!b) return; pick = A.rows[+b.getAttribute('data-r')]; to.value = A.rowName(pick); var nf = m.querySelector('[data-from]'), own = A.rowNum(pick); if (nf && own) nf.value = own.id; var y = box.scrollTop; paint(); box.scrollTop = y; });
        m.querySelector('.cci-newt').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (!b) return; t = +b.getAttribute('data-t'); m.querySelectorAll('[data-t]').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); }); paint(); });
        op.addEventListener('click', function () { var r = pick; closeDialog(); A.openRow(r); });
        go.addEventListener('click', function () {
          var sel = m.querySelector('[data-from]'), from = sel ? sel.value : nums[0].id, free = qr(), text = free ? m.querySelector('.cci-newf').value.trim() : m.querySelector('.cci-newp p').textContent, ph = phone(), name = free ? '' : TPL[t][0];
          var r = pick || A.rows.filter(function (x) { return A.rowName(x) === ph; })[0] || A.addRow(ph, from); closeDialog();
          A.F.chip = 'الكل'; A.F.cat = ''; A.F.folder = 'open'; A.openRow(r); r.cciConv.cciTpl(name, text); r.scrollIntoView({ block: 'nearest' });
        });
        paint();
      }
    });
  }
  document.addEventListener('click', function (e) { // both «رسالة جديدة» buttons: in the list's header and on the empty page
    var b = e.target.closest('.cci-lhead [aria-label^="رسالة جديدة"], .cci-empty button'); if (b && /رسالة جديدة/.test(b.textContent + b.getAttribute('aria-label'))) { e.preventDefault(); e.stopPropagation(); newChat(); }
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.code !== 'KeyN' || e.ctrlKey || e.metaKey || e.altKey || dlg || !root || e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault(); newChat();
  });

  /* the sample customer who writes about a contract and CVs */
  function sample(conv, m) {
    var sc = conv.querySelector('.cci-scroll'), lock = conv.querySelector('.cci-scroll > .cci-sys').outerHTML, erp = '<span class="cci-from bot">من ClickERP</span>';
    sc.innerHTML = lock + '<div class="cci-day">اليوم</div>' + m('in', true, 'السلام عليكم، وين وصل عقد الاستقدام حقي؟', '10:41 ص') +
      m('out', true, 'وعليكم السلام أستاذة نورة. ' + dealText({ id: 'RC-2041', stage: 3 }), '10:43 ص') +
      m('in', true, 'تمام. أبغى عاملة ثانية من الفلبين عندها خبرة', '10:47 ص') +
      m('out', true, cvCard(CVS[0], true), '10:50 ص').replace('cci-msg out', 'cci-msg media out') +
      m('in', true, '<span class="cci-quote"><b>أنت</b><span>سيرة ذاتية · Grace Villanueva</span></span>أرغب في هذا الاختيار', '10:53 ص') +
      m('in', false, 'وأبغى كمان سير ذاتية لسائق خاص، وكم باقي علي من المبلغ؟', '10:56 ص');
    conv.querySelectorAll('.cci-info .cci-kv').forEach(function (k) { var t = k.firstElementChild.textContent; if (t === 'الرسائل') k.lastElementChild.textContent = '6'; if (t === 'تاريخ البدء' || t === 'عميل منذ') k.lastElementChild.textContent = '12 نوفمبر 2026'; if (t === 'رقم المحادثة') k.lastElementChild.textContent = '#1096'; });
    conv.querySelector('[data-sec="summary"] .cci-sec-b').innerHTML = '<p class="cci-p">لديها عقد استقدام قائم، واختارت سيرة ذاتية جديدة، وتطلب سيراً لسائق خاص وتسأل عن المبلغ المتبقي.</p><p class="cci-p"><b>الخطوة التالية:</b> حجز السيرة المختارة، ثم إرسال سير السائقين.</p>';
    conv.querySelector('.cci-rec-c b').textContent = 'وين وصل عقد الاستقدام حقي؟'; conv.querySelector('.cci-rec-c small').firstChild.textContent = 'اليوم';
  }

  /* ========================================================== with the list */
  window.CCI_PLUS = {
    boot: function (api) {
      A = api;
      var side = document.querySelector('.cci-side'), list = document.querySelector('.cci-list'), box = A.rows[0].parentNode;
      /* archived, on top of the list as in WhatsApp */
      var ar = document.createElement('button'); ar.type = 'button'; ar.className = 'cci-arow'; ar.hidden = true; box.insertBefore(ar, box.firstChild);
      ar.addEventListener('click', function () { A.F.folder = A.F.folder === 'archived' ? 'open' : 'archived'; A.F.chip = 'الكل'; A.F.cat = ''; A.applyList(); });
      this.ar = ar;
      side.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cat], [data-cat-new], [data-cat-edit], .cci-side-erp, [data-fold]'); if (!b) return;
        if (b.hasAttribute('data-cat')) pickCat(b.getAttribute('data-cat'));
        else if (b.hasAttribute('data-cat-new')) catEdit(null);
        else if (b.hasAttribute('data-cat-edit')) catEdit(CATS.filter(function (c) { return c.id === b.getAttribute('data-cat-edit'); })[0]);
        else if (b.hasAttribute('data-fold')) { var open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); save('cciChans', open); }
        else linkDialog();
      });
      var f = side.querySelector('[data-fold]'); if (f) f.setAttribute('aria-expanded', String(!!load('cciChans', false)));
      list.querySelector('.cci-chips').addEventListener('click', function (e) { var b = e.target.closest('[data-cat-chip]'); if (b) pickCat(b.getAttribute('data-cat-chip')); });
      setTimeout(erpPaint, 0);
    },
    inCat: inCat, catMenu: catMenu, compose: newChat, icon: ic, sample: sample, conv: convInit, looks: lookDialog, erp: linkDialog,
    marks: function (r) { return r.cciAsk ? '<em class="cci-chip ask" title="جهّز المساعد إجراءً ينتظر موافقتك">بانتظار موافقتك</em>' : bell(r) + chips(catsOf(r)); },
    alerts: alerts,
    format: function (t) { return t.replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,،!?؟])/g, '$1<b>$2</b>').replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,،!?؟])/g, '$1<i>$2</i>').replace(/(^|\s)~([^~\n]+)~(?=\s|$|[.,،!?؟])/g, '$1<s>$2</s>'); },
    paint: function () {
      var F = A.F, side = document.querySelector('.cci-side .cci-side-cats'), act = document.activeElement, keep = act && act.getAttribute && act.getAttribute('data-cat');
      function n(c) { return A.rows.filter(function (r) { return A.visible(r) && inCat(r, c.id); }).length; }
      if (side) {
        side.innerHTML = CATS.map(function (c) {
          var k = n(c);
          return '<div class="cci-catw"><button type="button" class="cci-si" data-cat="' + c.id + '" aria-pressed="' + (F.cat === c.id) + '" title="' + esc(c.name) + '">' + tagIc(c) + '<span>' + esc(c.name) + '</span>' + (k ? '<b>' + k + '</b>' : '') + '</button><button type="button" class="cci-cate" data-cat-edit="' + c.id + '" aria-label="تعديل ' + esc(c.name) + '" title="تعديل">' + ic('square-pen') + '</button></div>';
        }).join('');
        if (keep) { var b = side.querySelector('[data-cat="' + keep + '"]'); if (b) b.focus({ preventScroll: true }); }
      }
      var chips = document.querySelector('.cci-list .cci-chips');
      chips.querySelectorAll('[data-cat-chip]').forEach(function (x) { x.remove(); });
      chips.insertAdjacentHTML('beforeend', CATS.map(function (c) { return '<button type="button" class="cci-catchip" data-cat-chip="' + c.id + '" aria-pressed="' + (F.cat === c.id) + '">' + tagIc(c) + esc(c.name) + '</button>'; }).join(''));
      var fm = document.querySelector('[data-cat-list]');
      if (fm) fm.innerHTML = [{ id: '', name: 'كل التصنيفات' }].concat(CATS).map(function (c) { return '<button type="button" role="menuitemradio" aria-checked="' + (F.cat === c.id) + '" data-f-cat="' + c.id + '">' + (c.id ? tagIc(c) : ic('tag')) + '<span>' + esc(c.name) + '</span>' + ic('check').replace('cci-ico', 'cci-tick') + '</button>'; }).join('');
      var arch = A.rows.filter(function (r) { return r.cciFolder === 'archived' && A.mayOpen(r); }).length, inside = F.folder === 'archived';
      this.ar.hidden = !arch && !inside;
      this.ar.innerHTML = ic(inside ? 'chevron-right' : 'archive') + '<span>' + (inside ? 'العودة إلى المحادثات' : 'المؤرشفة') + '</span>' + (inside ? '' : '<b>' + arch + '</b>');
    }
  };
})();
