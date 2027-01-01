/* ClickChat inbox: the reception desk inside a conversation, on ClickERP data.
   - who is writing: a registered customer with what needs attention (rental over, worker on trial, transfer of services,
     worker returned to shelter, open complaint), or a new number whose request is taken here
   - orders (recruitment, rental, transfer of services), complaints (assigned, staff notified), notifying colleagues
   - photos, video and file of a CV
   Loaded before cc-inbox-plus.js, which passes its helpers in `K`. All records are invented samples. */
(function () {
  'use strict';
  var STAFF = ['سارة أحمد', 'خالد المطيري', 'منى السالم'], TEAMS = ['قسم الشكاوى', 'قسم التأجير', 'قسم الإيواء', 'قسم المبيعات'];
  var KINDS = { recruit: 'استقدام', rent: 'تأجير', move: 'نقل خدمات' };
  var TINT = ['#DCE6F5', '#E3EFE8', '#F3E9DC', '#E9E4F4', '#DDEEF1'], no = 604, cno = 318;

  /* ---------------------------------------------------------- samples: what ClickERP knows about some customers */
  function seed(cl, i) {
    cl.al = []; cl.cmp = [];
    function deal(id, kind, who, state, say) { cl.deals = [{ id: id, kind: kind, who: who, rent: state, say: say, total: 2400, paid: 2400, due: '20 يناير', inv: 'INV-' + (3200 + i) }]; return cl.deals[0]; }
    if (i === 3) {
      deal('RN-873', 'عقد تأجير', 'Lilis Suryani · شهري', 'انتهى في 30 ديسمبر', 'انتهى عقد التأجير رقم RN-873 في 30 ديسمبر. هل ترغبون في تجديده أو في إرجاع العاملة؟');
      cl.al.push({ k: 'rentover', ic: 'calendar', hot: true, t: 'انتهى عقد التأجير RN-873 منذ يومين', d: 'العاملة Lilis Suryani ما زالت لدى العميل', a: [['renew', 'تجديد العقد'], ['giveback', 'طلب إرجاع'], ['say', 'مراسلة العميل']], say: 'نود إبلاغكم بانتهاء عقد التأجير رقم RN-873 في 30 ديسمبر. هل ترغبون في التجديد أو في إرجاع العاملة؟' });
    } else if (i === 4) {
      deal('ST-215', 'نقل خدمات', 'Mary Atieno · عاملة منزلية', 'في فترة التجربة حتى 5 يناير', 'العاملة في فترة التجربة ضمن طلب نقل الخدمات رقم ST-215، وتنتهي التجربة في 5 يناير.');
      cl.al.push({ k: 'trial', ic: 'hourglass', t: 'عاملة في فترة التجربة: اليوم 3 من 7', d: 'Mary Atieno · نقل خدمات ST-215 · تنتهي التجربة في 5 يناير', a: [['trialok', 'إتمام النقل'], ['trialend', 'إنهاء التجربة'], ['say', 'سؤال العميل']], say: 'نود الاطمئنان على تجربة العاملة حتى الآن. هل ترغبون في إتمام نقل الخدمات؟' });
    } else if (i === 6) {
      deal('ST-209', 'نقل خدمات', 'Rosalyn Perez · مربية أطفال', 'بانتظار توقيع العميل للعقد', 'طلب نقل الخدمات رقم ST-209 بانتظار توقيعكم للعقد. يمكننا إعادة إرسال رابط التوقيع إليكم.');
      cl.al.push({ k: 'move', ic: 'arrow-left-right', t: 'نقل خدمات بانتظار توقيع العميل منذ 4 أيام', d: 'Rosalyn Perez · الطلب ST-209', a: [['say', 'تذكير بالتوقيع']], say: 'نذكركم بأن عقد نقل الخدمات رقم ST-209 بانتظار توقيعكم. هل تحتاجون إلى إعادة إرسال رابط التوقيع؟' });
    } else if (i === 7) {
      deal('RN-877', 'عقد تأجير', 'Aster Bekele · شهري', 'ينتهي في 4 يناير', 'ينتهي عقد التأجير رقم RN-877 في 4 يناير. هل ترغبون في تجديده؟');
      cl.al.push({ k: 'rentsoon', ic: 'calendar', t: 'ينتهي عقد التأجير RN-877 بعد 3 أيام', d: 'العاملة Aster Bekele · شهري', a: [['renew', 'تجديد العقد'], ['say', 'مراسلة العميل']], say: 'ينتهي عقد التأجير رقم RN-877 في 4 يناير. هل ترغبون في تجديده؟' });
    } else if (i === 8) {
      cl.al.push({ k: 'shelter', ic: 'house', hot: true, t: 'أُعيدت عاملة العميل إلى الإيواء منذ 4 أيام', d: 'Joy Wambui · السبب المسجل: طلب استبدال', a: [['replace', 'تسجيل طلب بديلة'], ['notify', 'تنبيه موظف'], ['say', 'مراسلة العميل']], say: 'استلمنا العاملة في الإيواء. هل ترغبون في اختيار عاملة بديلة؟ يمكننا إرسال السير الذاتية المتاحة الآن.' });
    } else if (i === 10) addCmp(cl, { type: 'تأخر في الإجراء', pr: 'عالية', d: 'لم يصله رد بشأن موعد الوصول', o: 'سارة أحمد', age: 'منذ 3 أيام' });
    return cl;
  }
  function addCmp(cl, c) {
    c.id = 'CM-' + cno++; cl.cmp.unshift(c);
    cl.al.unshift({ k: 'cmp', ref: c.id, ic: 'circle-alert', hot: true, t: 'شكوى مفتوحة ' + c.id + (c.age ? ' ' + c.age : ''), d: c.type + ' · المسؤول: ' + c.o, a: [['cmpdone', 'إغلاق الشكوى'], ['notify', 'تنبيه موظف']] });
    return c;
  }

  /* ---------------------------------------------------------- photos, video and file of a CV
     In the app: the worker's image, video and cv_file from ClickERP. Here a drawn figure stands in for the photo. */
  function face(c) {
    return '<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="120" height="120" fill="' + TINT[c.id.charCodeAt(4) % 5] + '"/><g fill="#33507F"><circle cx="60" cy="48" r="20" opacity=".55"/><path d="M22 120c0-24 17-40 38-40s38 16 38 40z" opacity=".55"/></g></svg>';
  }
  function media(c, p, K) {
    if (!p.photo && !p.video) return '';
    return '<span class="cci-cvm">' + (p.photo ? '<button type="button" data-see="' + c.id + '" data-tab="photo" aria-label="عرض صورة ' + K.esc(c.n) + '">' + face(c) + '</button>' : '') +
      (p.video ? '<button type="button" data-see="' + c.id + '" data-tab="video" aria-label="تشغيل فيديو ' + K.esc(c.n) + '">' + face(c) + '<i>' + K.ic('play') + '</i><em dir="ltr">0:32</em></button>' : '') + '</span>';
  }
  function viewer(c, tab, K) {
    return '<div class="cci-seev" data-id="' + c.id + '"><div class="cci-seg3 three" role="tablist">' + [['photo', 'الصورة'], ['video', 'الفيديو'], ['file', 'الملف']].map(function (t) { return '<button type="button" role="tab" data-vt="' + t[0] + '" aria-checked="' + (t[0] === tab) + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (tab === 'file' ? '<div class="cci-seep"><header><span class="cci-cv-f">' + c.i + '</span><span><b dir="ltr">' + K.esc(c.n) + '</b><small>' + c.job + ' · ' + c.nat + '</small></span></header><dl>' +
        [['رقم السيرة', K.ltr(c.id)], ['العمر', c.age + ' سنة'], ['الديانة', c.rel], ['الخبرة', c.exp + ' سنوات'], ['أماكن العمل السابقة', c.was], ['اللغات', c.lang], ['الراتب', K.sar(c.sal)]].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl></div>'
        : '<div class="cci-seem">' + face(c) + (tab === 'video' ? '<button type="button" data-play aria-label="تشغيل">' + K.ic('play') + '</button><span class="bar"><i></i></span><em dir="ltr">0:32</em>' : '') + '</div>') +
      '<p class="cci-hint">رسم توضيحي للعرض. في النظام تظهر صورة العاملة وفيديوها المحفوظان في ClickERP.</p></div>';
  }
  function wireViewer(box, K) {
    box.addEventListener('click', function (e) {
      var t = e.target.closest('[data-vt]'), p = e.target.closest('[data-play]');
      if (t) { var v = box.querySelector('.cci-seev'); v.outerHTML = viewer(K.cvById(v.getAttribute('data-id')), t.getAttribute('data-vt'), K); box.querySelector('[data-vt="' + t.getAttribute('data-vt') + '"]').focus(); }
      if (p) p.parentNode.classList.toggle('on');
    });
  }

  /* ---------------------------------------------------------- one conversation */
  function conv(el, row, X, K) {
    var esc = K.esc, ic = K.ic, strip = document.createElement('div'), shut = {}, D = {};
    strip.className = 'cci-desk'; strip.hidden = true;
    el.querySelector('.cci-scrollwrap').before(strip);
    function cl() { return K.erp.on ? K.client(row) : undefined; }
    function sys(t) { X.append('sys', '<span>' + t + '</span>'); }
    function done(a) { var c = cl(); c.al = c.al.filter(function (x) { return x !== a; }); refresh(); }
    function refresh() { el.cciErp(); K.repaint(); }
    function opts(l, on) { return l.map(function (o) { return '<option' + (o === on ? ' selected' : '') + '>' + o + '</option>'; }).join(''); }
    function fld(t, x, cls) { return '<label class="cci-fld' + (cls ? ' ' + cls : '') + '"><span>' + t + '</span>' + x + '</label>'; }
    function seg(list, on, label) { return '<div class="cci-seg3 n' + list.length + '" role="radiogroup" aria-label="' + label + '">' + list.map(function (t) { return '<button type="button" role="radio" data-v="' + t[0] + '" aria-checked="' + (t[0] === on) + '">' + t[1] + '</button>'; }).join('') + '</div>'; }
    function segOn(m, cb) { m.querySelectorAll('.cci-seg3').forEach(function (s) { s.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; s.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); }); if (cb) cb(b.getAttribute('data-v')); }); }); }
    function val(m, s) { var x = m.querySelector(s); return x ? x.value.trim() : ''; }
    function channels() { return '<div class="cci-fld"><span>طريقة التنبيه</span><div class="cci-chks">' + [['sys', 'جرس النظام', 1], ['wa', 'واتساب', 0], ['sms', 'رسالة نصية', 0]].map(function (c) { return '<label><input type="checkbox" data-ch="' + c[1] + '"' + (c[2] ? ' checked' : '') + '>' + c[1] + '</label>'; }).join('') + '</div></div>'; }
    function chosen(m) { return [].map.call(m.querySelectorAll('[data-ch]:checked'), function (c) { return c.getAttribute('data-ch'); }); }
    function confirm(title, text, ok, run) {
      K.dialog({ title: title, sub: '', body: '<p class="cci-p">' + text + '</p>', foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go>' + ok + '</button>', on: function (m) { m.querySelector('[data-go]').addEventListener('click', function () { K.close(); run(); }); } });
    }

    /* ---------- an order, as reception takes it */
    function saveOrder(o) {
      var c = cl(), fresh = !c;
      if (fresh) { c = row.cciClient = K.newClient(o.name || K.rowName(row)); sys('فُتح ملف جديد للعميل ' + esc(c.name) + ' (' + c.code + ') في ClickERP'); }
      var id = 'T-' + no++, cv = o.cv && K.cvById(o.cv);
      c.reqs.unshift({ id: id, t: 'طلب ' + KINDS[o.kind], d: [o.job, o.nat, o.more, cv && cv.n, o.note].filter(Boolean).join(' · '), o: o.owner });
      if (cv) { cv.held = true; c.sent = c.sent.filter(function (s) { return s.id !== cv.id; }); c.sent.unshift({ id: cv.id, st: 'booked' }); }
      sys('سُجل طلب ' + KINDS[o.kind] + ' برقم ' + id + ' في ClickERP، والمسؤول ' + esc(o.owner) + (cv ? '. وحُجزت السيرة ' + cv.id : ''));
      refresh(); return id;
    }
    function order(kind, pre) {
      pre = pre || {}; kind = kind || 'recruit';
      var c = cl(), jobs = K.uniq('job'), nats = K.uniq('nat'), nm = K.rowName(row), isNum = /^\+?[\d\s]+$/.test(nm);
      K.dialog({
        title: 'تسجيل طلب جديد', sub: c ? 'في ملف ' + esc(c.name) + ' · ' + c.code : 'عميل جديد، وسيُفتح له ملف في ClickERP', wide: true,
        body: '<div class="cci-form2">' + seg([['recruit', 'استقدام'], ['rent', 'تأجير'], ['move', 'نقل خدمات']], kind, 'نوع الطلب') +
          (c ? '' : fld('اسم العميل', '<input type="text" data-name autocomplete="off" value="' + (isNum ? '' : esc(nm)) + '" placeholder="الاسم كما في الهوية">') + fld('رقم الجوال', '<input type="text" value="' + (isNum ? esc(nm) : 'رقم هذه المحادثة') + '"' + (isNum ? ' dir="ltr"' : '') + ' readonly>')) +
          fld('المهنة', '<select data-job>' + opts(jobs, pre.job) + '</select>') + fld('الجنسية', '<select data-nat><option value="">أي جنسية</option>' + opts(nats, pre.nat) + '</select>') +
          fld('مدة التأجير', '<select data-dur>' + opts(['شهر', '3 أشهر', '6 أشهر', 'سنة']) + '</select>', 'k-rent') + fld('تاريخ البداية', '<input type="date" data-from value="2027-01-03">', 'k-rent') +
          fld('مدة التجربة', '<select data-try>' + opts(['7 أيام', '3 أيام', '14 يوماً', 'دون تجربة']) + '</select>', 'k-move') +
          fld('السيرة الذاتية', '<select data-cv></select>') + fld('المسؤول', '<select data-o>' + opts([K.me].concat(STAFF, TEAMS)) + '</select>') +
          fld('ملاحظات', '<textarea rows="2" data-note>' + esc(pre.note || '') + '</textarea>', 'full') + '</div>',
        foot: '<label class="cci-tg in cci-hint"><input type="checkbox" role="switch" data-tell checked><span>تجهيز رسالة للعميل برقم الطلب</span></label><button type="button" class="cci-btn" data-go>تسجيل الطلب</button>',
        on: function (m) {
          function paint() {
            m.querySelectorAll('.k-rent').forEach(function (f) { f.hidden = kind !== 'rent'; }); m.querySelectorAll('.k-move').forEach(function (f) { f.hidden = kind !== 'move'; });
            var j = val(m, '[data-job]'), n = val(m, '[data-nat]'), s = m.querySelector('[data-cv]'), old = s.value || pre.cv;
            s.innerHTML = '<option value="">تُحدد لاحقاً</option>' + K.cvs.filter(function (v) { return !v.held && v.job === j && (!n || v.nat === n); }).map(function (v) { return '<option value="' + v.id + '"' + (v.id === old ? ' selected' : '') + '>' + v.id + ' · ' + esc(v.n) + '</option>'; }).join('');
          }
          segOn(m, function (v) { kind = v; paint(); });
          m.addEventListener('change', function (e) { if (e.target.matches('[data-job], [data-nat]')) paint(); });
          m.querySelector('[data-go]').addEventListener('click', function () {
            var ni = m.querySelector('[data-name]'); if (ni && !ni.value.trim()) { ni.classList.add('bad'); ni.focus(); return; }
            var tell = m.querySelector('[data-tell]').checked, o = { kind: kind, name: ni && ni.value.trim(), job: val(m, '[data-job]'), nat: val(m, '[data-nat]'), cv: val(m, '[data-cv]'), owner: val(m, '[data-o]'), note: val(m, '[data-note]'),
              more: kind === 'rent' ? 'لمدة ' + val(m, '[data-dur]') : kind === 'move' && val(m, '[data-try]') !== 'دون تجربة' ? 'تجربة ' + val(m, '[data-try]') : '' };
            K.close(); var id = saveOrder(o); if (pre.done) pre.done();
            if (tell) K.compose('سجّلنا طلب ' + KINDS[kind] + ' برقم ' + id + '. سيتواصل معكم المسؤول لاستكمال الإجراءات.'); else X.toast('سُجل الطلب في ClickERP');
          });
          paint();
        }
      });
    }

    /* ---------- a complaint: recorded, given to someone, and they are told */
    function saveComplaint(o) {
      var c = cl(), x = c ? addCmp(c, o) : (o.id = 'CM-' + cno++, o);
      sys('سُجلت الشكوى ' + x.id + ' في ClickERP، وأُسندت إلى ' + esc(o.o) + (o.via && o.via.length ? '، ونُبّه عبر: ' + o.via.join('، ') : ''));
      refresh(); return x.id;
    }
    function complaint(text) {
      var c = cl();
      K.dialog({
        title: 'تسجيل شكوى', sub: c ? 'في ملف ' + esc(c.name) + ' · ' + c.code : 'الرقم غير مسجل، وستُحفظ الشكوى برقم الجوال', wide: true,
        body: '<div class="cci-form2">' + fld('نوع الشكوى', '<select data-t>' + opts(['تأخر في الإجراء', 'أداء العاملة', 'رفض العمل', 'مبالغ أو استرداد', 'تعامل الموظفين', 'أخرى']) + '</select>') + fld('مرتبطة بـ', '<select data-d><option value="">دون ربط</option>' + (c ? c.deals : []).map(function (d, i) { return '<option' + (i ? '' : ' selected') + '>' + d.kind + ' ' + d.id + '</option>'; }).join('') + '</select>') +
          '<div class="cci-fld full"><span>الأولوية</span>' + seg([['منخفضة', 'منخفضة'], ['متوسطة', 'متوسطة'], ['عالية', 'عالية'], ['عاجلة', 'عاجلة']], 'متوسطة', 'الأولوية') + '</div>' +
          fld('تفاصيل الشكوى', '<textarea rows="3" data-x-t>' + esc(text || '') + '</textarea>', 'full') + fld('إسناد إلى', '<select data-o>' + opts(TEAMS.concat(STAFF, [K.me])) + '</select>') + channels() + '</div>',
        foot: '<label class="cci-tg in cci-hint"><input type="checkbox" role="switch" data-tell checked><span>تجهيز رسالة للعميل برقم الشكوى</span></label><button type="button" class="cci-btn" data-go>تسجيل وإسناد</button>',
        on: function (m) {
          segOn(m);
          m.querySelector('[data-go]').addEventListener('click', function () {
            var d = m.querySelector('[data-x-t]'), tell = m.querySelector('[data-tell]').checked; if (!d.value.trim()) { d.classList.add('bad'); d.focus(); return; }
            var o = { type: val(m, '[data-t]'), link: val(m, '[data-d]'), pr: m.querySelector('.cci-seg3 [aria-checked="true"]').getAttribute('data-v'), d: d.value.trim(), o: val(m, '[data-o]'), via: chosen(m) };
            K.close(); var id = saveComplaint(o);
            if (tell) K.compose('نعتذر عن أي إزعاج. سجّلنا شكواكم برقم ' + id + '، وسيتواصل معكم المسؤول في أقرب وقت.');
          });
        }
      });
    }

    /* ---------- call colleagues to this conversation */
    function notify(text) {
      K.dialog({
        title: 'تنبيه موظف', sub: 'يصله التنبيه مع رابط هذه المحادثة، ولا يراه العميل',
        body: '<div class="cci-fld"><span>إلى</span><div class="cci-chks">' + STAFF.concat(TEAMS).map(function (s) { return '<label><input type="checkbox" data-to="' + s + '">' + s + '</label>'; }).join('') + '</div></div>' + fld('نص التنبيه', '<textarea rows="3" data-t>' + esc(text || '') + '</textarea>') + channels(),
        foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go disabled>إرسال التنبيه</button>',
        on: function (m) {
          var go = m.querySelector('[data-go]'); function to() { return [].map.call(m.querySelectorAll('[data-to]:checked'), function (c) { return c.getAttribute('data-to'); }); }
          function ok() { go.disabled = !to().length || !val(m, '[data-t]') || !chosen(m).length; } m.addEventListener('input', ok); m.addEventListener('change', ok);
          go.addEventListener('click', function () { var t = to().join('، '), x = val(m, '[data-t]'), via = chosen(m).join('، '); K.close(); X.append('note', 'تنبيه إلى <b>' + t + '</b>: ' + esc(x) + '<br><small>عبر: ' + via + '</small>'); X.toast('أُرسل التنبيه إلى ' + t); });
        }
      });
    }

    function renew(a) {
      var c = cl(), d = c.deals[0];
      K.dialog({
        title: 'تجديد عقد التأجير', sub: esc(c.name) + ' · ' + d.id, body: '<div class="cci-fld"><span>مدة التجديد</span>' + seg([['4 فبراير', 'شهر'], ['4 أبريل', '3 أشهر'], ['4 يوليو', '6 أشهر'], ['4 يناير 2028', 'سنة']], '4 فبراير', 'مدة التجديد') + '</div><p class="cci-p">تُصدر فاتورة التجديد في ClickERP حسب باقة العقد.</p>',
        foot: '<button type="button" class="cci-btn ghost" data-x>إلغاء</button><button type="button" class="cci-btn" data-go>تجديد العقد</button>',
        on: function (m) { segOn(m); m.querySelector('[data-go]').addEventListener('click', function () { var t = m.querySelector('.cci-seg3 [aria-checked="true"]').getAttribute('data-v'); K.close(); d.rent = 'ساري حتى ' + t; d.say = 'جُدد عقد التأجير رقم ' + d.id + '، وهو ساري حتى ' + t + '.'; sys('جُدد العقد ' + d.id + ' حتى ' + t + ' في ClickERP بواسطة ' + K.me); done(a); K.compose(d.say); }); }
      });
    }
    function act(k, a) {
      var c = cl(), d = c && c.deals[0];
      if (k === 'say') K.compose(a.say);
      else if (k === 'renew') renew(a);
      else if (k === 'notify') notify(a ? a.t + '. ' + a.d : '');
      else if (k === 'replace') order('recruit', { note: 'بديلة عن Joy Wambui', done: function () { done(a); } });
      else if (k === 'giveback') confirm('طلب إرجاع العاملة', 'يُسجل طلب الإرجاع على العقد ' + d.id + ' ويُنبَّه قسم الإيواء للاستلام.', 'تسجيل طلب الإرجاع', function () { d.rent = 'منتهٍ · طلب إرجاع مسجل'; d.say = 'سجّلنا طلب إرجاع العاملة على العقد رقم ' + d.id + '، وسننسق معكم موعد الاستلام.'; sys('سُجل طلب إرجاع على العقد ' + d.id + ' في ClickERP، ونُبّه قسم الإيواء'); done(a); K.compose(d.say); });
      else if (k === 'trialok') confirm('إتمام نقل الخدمات', 'تُعتمد التجربة وينتقل الطلب ' + d.id + ' إلى إجراءات النقل.', 'إتمام النقل', function () { d.rent = 'قيد إجراءات النقل'; d.say = 'اعتُمدت التجربة، وبدأت إجراءات نقل الخدمات للطلب رقم ' + d.id + '.'; sys('اعتُمدت التجربة للطلب ' + d.id + ' في ClickERP بواسطة ' + K.me); done(a); K.compose(d.say); });
      else if (k === 'trialend') confirm('إنهاء التجربة', 'تُعاد العاملة إلى الإيواء ويتوقف الطلب ' + d.id + '. تُراجع أي مبالغ مستردة في ClickERP.', 'إنهاء التجربة', function () { d.rent = 'انتهت التجربة دون نقل'; d.say = 'انتهت تجربة الطلب رقم ' + d.id + ' دون نقل. يمكننا إرسال سير ذاتية أخرى لكم.'; sys('انتهت التجربة للطلب ' + d.id + '، ونُبّه قسم الإيواء لاستلام العاملة'); done(a); });
      else if (k === 'cmpdone') confirm('إغلاق الشكوى', 'تُغلق الشكوى ' + a.ref + ' وتبقى محفوظة في ملف العميل.', 'إغلاق الشكوى', function () { c.cmp.forEach(function (x) { if (x.id === a.ref) x.done = true; }); sys('أُغلقت الشكوى ' + a.ref + ' في ClickERP بواسطة ' + K.me); done(a); });
    }

    /* ---------- above the messages: what to know before answering */
    function card(a, i, c, full) {
      return '<div class="cci-al' + (a.hot ? ' hot' : '') + '" data-i="' + i + '">' + ic(a.ic) + '<span><b>' + a.t + '</b><small>' + esc(a.d) + '</small></span><span class="a">' + a.a.slice(0, full ? 3 : 2).map(function (x, j) { return '<button type="button" class="cci-btn' + (j || full ? ' ghost' : '') + '" data-da="' + x[0] + '">' + x[1] + '</button>'; }).join('') + (full ? '' : '<button type="button" class="cci-ib" data-da="hide" aria-label="إخفاء التنبيه" title="إخفاء، ويبقى في تبويب ClickERP">' + ic('x') + '</button>') + '</span></div>';
    }
    function paint() {
      var c = cl(), h = '';
      if (c === null && !shut.fresh) h = '<div class="cci-al new">' + ic('user-plus') + '<span><b>عميل جديد</b><small>الرقم غير مسجل في ClickERP</small></span><span class="a"><button type="button" class="cci-btn" data-da="order">تسجيل طلب</button><button type="button" class="cci-btn ghost" data-da="match">ربط بعميل</button><button type="button" class="cci-ib" data-da="hidenew" aria-label="إخفاء" title="إخفاء">' + ic('x') + '</button></span></div>';
      else if (c) { var l = c.al.filter(function (a) { return !a.off; }); if (l.length) h = card(l[0], c.al.indexOf(l[0]), c) + (l.length > 1 ? '<button type="button" class="cci-link cci-almore" data-da="all">' + (l.length === 2 ? 'تنبيه آخر' : 'تنبيهات أخرى: ' + (l.length - 1)) + '</button>' : ''); }
      strip.innerHTML = h; strip.hidden = !h;
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-da], [data-see]'); if (!b) return; e.stopPropagation();
      if (b.hasAttribute('data-see')) { var v = K.cvById(b.getAttribute('data-see')); K.dialog({ title: v.n, sub: v.job + ' · ' + v.nat, body: viewer(v, b.getAttribute('data-tab'), K), on: function (m) { wireViewer(m, K); } }); return; }
      var k = b.getAttribute('data-da'), box = b.closest('[data-i]'), c = cl(), a = box && c && c.al[+box.getAttribute('data-i')];
      if (k === 'hide') { a.off = true; paint(); } else if (k === 'hidenew') { shut.fresh = true; paint(); } else if (k === 'all') X.tab('erp');
      else if (k === 'order') order(); else if (k === 'match') el.cciErpAct('match'); else act(k, a);
    });
    D.paint = paint; D.order = order; D.complaint = complaint; D.notify = notify; D.saveOrder = saveOrder; D.saveComplaint = saveComplaint;
    /** The parts of the ClickERP tab that belong to the desk. */
    D.alerts = function (c) { return c.al.map(function (a, i) { return card(a, i, c, true); }).join(''); };
    D.complaints = function (c) { return c.cmp.map(function (q) { return '<div class="cci-bill"><span><b>' + K.ltr(q.id) + ' · ' + q.type + '</b><small>' + esc(q.d) + '</small></span><span class="n"><b>' + (q.done ? 'مغلقة' : q.pr) + '</b><small>' + q.o + '</small></span></div>'; }).join(''); };
    return D;
  }
  window.CCI_DESK = { seed: seed, media: media, viewer: viewer, wireViewer: wireViewer, conv: conv, kinds: KINDS };
})();
