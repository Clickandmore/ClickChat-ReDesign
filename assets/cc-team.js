/* Team page: which WhatsApp numbers each employee sees (team.html), and the conversation categories (inbox__labels.html).
   Design only: everything is a sample kept in this browser. In the app the numbers come from channel_accounts and
   the choice is enforced on the server for lists, search, notifications, realtime events and the mobile app. */
(function () {
  'use strict';
  var team = document.querySelector('[data-ctm="team"]'), cats = document.querySelector('[data-ctm="cats"]');
  if (!team && !cats) return;
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = { plus: svg('<path d="M5 12h14"/><path d="M12 5v14"/>'), mail: svg('<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>'), edit: svg('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>'), trash: svg('<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'), x: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'), warn: svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>') };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(t) { var old = document.querySelector('.ctm-toast'); if (old) old.remove(); var d = document.createElement('div'); d.className = 'ctm-toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3600); }

  /** A dialog: Esc, the backdrop and [data-x] close it, Tab stays inside, focus goes back to its opener. */
  function dialog(title, body, ok, on) {
    var from = document.activeElement, m = document.createElement('div'); m.className = 'ctm-m';
    m.innerHTML = '<form class="ctm-d" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" novalidate><header><h2>' + esc(title) + '</h2><button type="button" class="ctm-ib" data-x aria-label="إغلاق">' + IC.x + '</button></header><div class="b">' + body + '<p class="ctm-err" role="alert" hidden></p></div><footer><button type="button" class="ctm-btn" data-x>إلغاء</button><button type="submit" class="ctm-btn pri">' + ok + '</button></footer></form>';
    function close() { m.remove(); document.removeEventListener('keydown', key, true); if (from && from.isConnected) from.focus(); }
    function key(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(m.querySelectorAll('button, input, select'), function (x) { return x.offsetParent && !x.disabled; }), a = document.activeElement;
      if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    m.addEventListener('mousedown', function (e) { if (e.target === m) close(); });
    m.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) close(); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(m);
    on(m, close, function (t, el) { var p = m.querySelector('.ctm-err'); p.textContent = t; p.hidden = false; if (el) { el.classList.add('bad'); el.focus(); } });
    var f = m.querySelector('.b input, .b button'); if (f) f.focus();
  }

  /* ================================================================ team */
  if (team) {
    var NUMS = [['sales', 'المبيعات', '+966 55 214 0010', '#3E6FC4'], ['support', 'الدعم الفني', '+966 55 214 0020', '#2A93A8'], ['follow', 'المتابعة', '+966 55 214 0030', '#7568C4'], ['web', 'دردشة الموقع', 'clickandmore.sa', '#64748B']];
    var SCOPE = { mine: 'المسندة إليه وغير المعيّنة', all: 'كل محادثات هذه الأرقام' };
    var SEED = [{ id: 1, n: 'عبدالمنعم امين', e: 'owner@example.test', r: 'admin', owner: true }, { id: 2, n: 'سارة القحطاني', e: 'sara@example.test', r: 'agent', nums: ['sales'], s: 'mine', open: { sales: 4 } },
      { id: 3, n: 'فهد العتيبي', e: 'fahad@example.test', r: 'agent', nums: ['sales', 'web'], s: 'all', open: { sales: 2, web: 1 } }, { id: 4, n: 'نورة الشهري', e: 'noura@example.test', r: 'agent', nums: ['support'], s: 'mine', open: { support: 6 } }];
    var LIST = load('ccTeam', SEED), tab = 'people';
    var ini = function (n) { return esc(n.trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('')); };
    var num = function (id) { return NUMS.filter(function (x) { return x[0] === id; })[0]; };
    var sees = function (u, id) { return u.r === 'admin' || u.nums === '*' || u.nums.indexOf(id) !== -1; };
    var tag = function (id) { var n = num(id); return '<span class="ctm-tag" style="--k:' + n[3] + '" title="' + n[2] + '"><i></i>' + n[1] + '</span>'; };
    var numsOf = function (u) { return u.r === 'admin' ? '<span class="ctm-tag all">كل الأرقام</span>' : u.nums === '*' ? '<span class="ctm-tag all">كل الأرقام، والجديد منها</span>' : u.nums.length ? u.nums.map(tag).join('') : '<span class="ctm-tag none">لا يرى أي رقم</span>'; };
    var paintTeam = function () {
      var alone = NUMS.filter(function (n) { return !LIST.some(function (u) { return u.r === 'agent' && sees(u, n[0]); }); });
      team.innerHTML = '<div class="ctm-h"><h1>الفريق</h1><div class="ctm-seg" role="tablist" aria-label="العرض"><button type="button" role="tab" data-t="people" aria-selected="' + (tab === 'people') + '">الموظفون</button><button type="button" role="tab" data-t="nums" aria-selected="' + (tab === 'nums') + '">حسب الرقم</button></div><span class="sp"></span><button type="button" class="ctm-btn" data-a="invite">' + IC.mail + 'دعوة بالبريد</button><button type="button" class="ctm-btn pri" data-a="add">' + IC.plus + 'إضافة عضو</button></div>' +
        (alone.length ? '<p class="ctm-note">' + IC.warn + '<span>لا يرى أي موظف: ' + alone.map(function (n) { return n[1]; }).join('، ') + '. محادثاتها تظهر للمشرفين فقط.</span></p>' : '') +
        (tab === 'people' ? '<div class="ctm-card"><div class="ctm-row th"><span>الاسم</span><span>الدور</span><span>الأرقام</span><span>المحادثات</span><span></span></div>' + LIST.map(function (u) {
          return '<div class="ctm-row"><span class="ctm-who"><span class="ctm-av">' + ini(u.n) + '</span><span><b>' + esc(u.n) + '</b><small dir="ltr">' + esc(u.e) + '</small></span></span><span>' + (u.r === 'admin' ? 'مشرف' : 'موظف') + (u.wait ? '<br><small class="ctm-mut">بانتظار القبول</small>' : '') + '</span><span class="ctm-tags wide">' + numsOf(u) + '</span><span class="ctm-mut wide">' + (u.r === 'admin' ? 'كل المحادثات' : SCOPE[u.s]) + '</span><span class="ctm-acts"><button type="button" class="ctm-ib" data-a="edit" data-id="' + u.id + '" aria-label="تعديل ' + esc(u.n) + '" title="تعديل">' + IC.edit + '</button>' + (u.owner ? '' : '<button type="button" class="ctm-ib" data-a="del" data-id="' + u.id + '" aria-label="إزالة ' + esc(u.n) + '" title="إزالة">' + IC.trash + '</button>') + '</span></div>';
        }).join('') + '</div>' : '<div class="ctm-card"><div class="ctm-row num th"><span>الرقم</span><span>الموظفون</span><span></span></div>' + NUMS.map(function (n) {
          var l = LIST.filter(function (u) { return u.r === 'agent' && sees(u, n[0]); });
          return '<div class="ctm-row num"><span class="ctm-who"><i class="ctm-dot" style="--k:' + n[3] + '"></i><span><b>' + n[1] + '</b><small dir="ltr">' + n[2] + '</small></span></span><span class="ctm-tags wide">' + (l.map(function (u) { return '<span class="ctm-tag">' + esc(u.n) + '</span>'; }).join('') || '<span class="ctm-tag none">المشرفون فقط</span>') + '</span><span class="ctm-acts"><button type="button" class="ctm-btn" data-a="num" data-id="' + n[0] + '">تعديل</button></span></div>';
        }).join('') + '</div>');
    };
    var keepTeam = function () { save('ccTeam', LIST); paintTeam(); };
    var lost = function (u, next) { var c = 0, o = u.open || {}; Object.keys(o).forEach(function (k) { if (sees(u, k) && !next(k)) c += o[k]; }); return c; };
    var conv = function (n) { return n === 1 ? 'محادثة مفتوحة واحدة' : n === 2 ? 'محادثتان مفتوحتان' : n + (n > 10 ? ' محادثة مفتوحة' : ' محادثات مفتوحة'); };
    var member = function (u, invite) {
      var w = u ? JSON.parse(JSON.stringify(u)) : { r: 'agent', nums: ['sales'], s: 'mine' };
      var sel = Array.isArray(w.nums) ? w.nums : [];
      dialog(u ? 'تعديل ' + u.n : invite ? 'دعوة بالبريد الإلكتروني' : 'إضافة عضو',
        '<div class="ctm-g2">' + (invite ? '' : '<label class="ctm-f">الاسم<input name="n" autocomplete="off" value="' + esc(w.n) + '"></label>') + '<label class="ctm-f">البريد الإلكتروني<input name="e" type="email" dir="ltr" autocomplete="off" value="' + esc(w.e) + '"></label></div>' +
        '<label class="ctm-f">الدور<select name="r"' + (w.owner ? ' disabled' : '') + '><option value="agent">موظف</option><option value="admin"' + (w.r === 'admin' ? ' selected' : '') + '>مشرف</option></select><small data-adm>يرى المشرف كل الأرقام وكل المحادثات.</small></label>' +
        '<div class="ctm-f" data-nums>الأرقام التي يراها<div class="ctm-seg" role="radiogroup" aria-label="الأرقام التي يراها"><button type="button" role="radio" data-all="0" aria-checked="' + (w.nums !== '*') + '">أرقام محددة</button><button type="button" role="radio" data-all="1" aria-checked="' + (w.nums === '*') + '">كل الأرقام</button></div><small data-allt>يشمل أي رقم يُضاف لاحقاً.</small><div class="ctm-list">' + NUMS.map(function (n) { return '<label><input type="checkbox" name="num" value="' + n[0] + '"' + (sel.indexOf(n[0]) !== -1 ? ' checked' : '') + '><i class="ctm-dot" style="--k:' + n[3] + '"></i><span>' + n[1] + '</span><small dir="ltr">' + n[2] + '</small></label>'; }).join('') + '</div></div>' +
        '<label class="ctm-f" data-scope>المحادثات التي يراها<select name="s">' + Object.keys(SCOPE).map(function (k) { return '<option value="' + k + '"' + (w.s === k ? ' selected' : '') + '>' + SCOPE[k] + '</option>'; }).join('') + '</select></label><p class="ctm-note" data-lost hidden>' + IC.warn + '<span></span></p>',
        u ? 'حفظ' : invite ? 'إرسال الدعوة' : 'إضافة', function (m, close, err) {
          var q = function (s) { return m.querySelector(s); }, all = w.nums === '*';
          var picked = function () { return [].map.call(m.querySelectorAll('[name="num"]:checked'), function (c) { return c.value; }); };
          var paint = function () {
            var adm = q('[name="r"]').value === 'admin', p = picked(), c = u && !adm && !all ? lost(u, function (k) { return p.indexOf(k) !== -1; }) : 0;
            q('[data-adm]').hidden = !adm; q('[data-nums]').hidden = q('[data-scope]').hidden = adm; q('.ctm-list').hidden = all; q('[data-allt]').hidden = !all;
            m.querySelectorAll('[data-all]').forEach(function (b) { b.setAttribute('aria-checked', String((b.getAttribute('data-all') === '1') === all)); });
            q('[data-lost]').hidden = !c; q('[data-lost] span').textContent = 'لديه ' + conv(c) + ' على أرقام لن يراها. عند الحفظ تعود إلى «غير معيّنة».';
          };
          m.addEventListener('click', function (e) { var b = e.target.closest('[data-all]'); if (b) { all = b.getAttribute('data-all') === '1'; paint(); } });
          m.addEventListener('input', function (e) { e.target.classList.remove('bad'); paint(); });
          q('form').addEventListener('submit', function (e) {
            e.preventDefault();
            var n = q('[name="n"]'), em = q('[name="e"]'), r = q('[name="r"]').value, p = picked(), c = u && r === 'agent' && !all ? lost(u, function (k) { return p.indexOf(k) !== -1; }) : 0;
            if (n && !n.value.trim()) return err('اكتب اسم العضو.', n);
            if (!/^\S+@\S+\.\S+$/.test(em.value.trim())) return err('اكتب بريداً إلكترونياً صحيحاً.', em);
            if (LIST.some(function (x) { return x.e.toLowerCase() === em.value.trim().toLowerCase() && (!u || x.id !== u.id); })) return err('هذا البريد مسجل لعضو آخر.', em);
            if (r === 'agent' && !all && !p.length) return err('اختر رقماً واحداً على الأقل.');
            var next = Object.assign({}, u || { id: Date.now(), open: {} }, { n: n ? n.value.trim() : em.value.trim().split('@')[0], e: em.value.trim(), r: r, nums: all ? '*' : p, s: q('[name="s"]').value });
            if (invite) next.wait = true;
            if (next.open && !all && r === 'agent') Object.keys(next.open).forEach(function (k) { if (p.indexOf(k) === -1) delete next.open[k]; });
            LIST = u ? LIST.map(function (x) { return x.id === u.id ? next : x; }) : LIST.concat([next]);
            close(); keepTeam(); toast(invite ? 'أُرسلت الدعوة إلى ' + next.e : c ? 'حُفظ التعديل، وعادت ' + conv(c) + ' إلى «غير معيّنة»' : 'حُفظ التعديل');
          });
          paint();
        });
    };
    var byNum = function (id) {
      var n = num(id), l = LIST.filter(function (u) { return u.r === 'agent'; });
      dialog('من يرى «' + n[1] + '»', '<div class="ctm-f">الموظفون<div class="ctm-list">' + l.map(function (u) { var a = u.nums === '*'; return '<label><input type="checkbox" value="' + u.id + '"' + (sees(u, id) ? ' checked' : '') + (a ? ' disabled' : '') + '><span>' + esc(u.n) + '</span>' + (a ? '<small>يرى كل الأرقام</small>' : '') + '</label>'; }).join('') + '</div><small>يرى المشرفون هذا الرقم دائماً.</small></div>', 'حفظ', function (m, close) {
        m.querySelector('form').addEventListener('submit', function (e) {
          e.preventDefault(); var back = 0;
          m.querySelectorAll('input:not(:disabled)').forEach(function (c) { var u = l.filter(function (x) { return String(x.id) === c.value; })[0], has = u.nums.indexOf(id) !== -1; if (c.checked && !has) u.nums.push(id); else if (!c.checked && has) { u.nums.splice(u.nums.indexOf(id), 1); back += (u.open || {})[id] || 0; if (u.open) delete u.open[id]; } });
          close(); keepTeam(); toast(back ? 'حُفظ التعديل، وعادت ' + conv(back) + ' إلى «غير معيّنة»' : 'حُفظ التعديل');
        });
      });
    };
    team.addEventListener('click', function (e) {
      var t = e.target.closest('[data-t]'), b = e.target.closest('[data-a]');
      if (t) { tab = t.getAttribute('data-t'); paintTeam(); team.querySelector('[data-t="' + tab + '"]').focus(); return; }
      if (!b) return;
      var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'), u = LIST.filter(function (x) { return String(x.id) === id; })[0];
      if (a === 'add') member(); else if (a === 'invite') member(null, true); else if (a === 'edit') member(u); else if (a === 'num') byNum(id);
      else if (a === 'del') { var c = lost(u, function () { return false; }); dialog('إزالة ' + u.n, '<p style="margin:0;line-height:1.8">يفقد الوصول فوراً، ويبقى اسمه على ما أرسله من قبل.' + (c ? ' لديه ' + conv(c) + '، وتعود إلى «غير معيّنة».' : '') + '</p>', 'إزالة', function (m, close) { m.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); LIST = LIST.filter(function (x) { return x !== u; }); close(); keepTeam(); toast('أُزيل ' + u.n + ' من الفريق'); }); }); }
    });
    paintTeam();
  }

  /* ================================================================ categories: the same list the inbox reads (cciCats) */
  if (cats) {
    var COLORS = ['#3E6FC4', '#2A93A8', '#2F9E75', '#7568C4', '#C2607F', '#C98A2B', '#64748B'], USED = { new: 2, cv: 1, deal: 3, due: 1, bad: 1 };
    var CATS = load('cciCats', null) || [{ id: 'new', name: 'عملاء جدد', c: COLORS[0], words: '' }, { id: 'cv', name: 'طلبات السير الذاتية', c: COLORS[3], words: 'سير ذاتية' }, { id: 'deal', name: 'متابعة العقود', c: COLORS[1], words: 'عقد' }, { id: 'due', name: 'مستحقات مالية', c: COLORS[5], words: '' }, { id: 'bad', name: 'شكاوى', c: COLORS[4], words: 'شكوى' }];
    var words = function (s) { return String(s || '').split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean); };
    var paintCats = function () {
      cats.innerHTML = '<div class="ctm-h"><h1>التصنيفات</h1><span class="sp"></span><button type="button" class="ctm-btn pri" data-a="new">' + IC.plus + 'تصنيف جديد</button></div>' + (CATS.length ? '<div class="ctm-card"><div class="ctm-row cat th"><span>التصنيف</span><span>يُضاف تلقائياً عند ورود</span><span>المحادثات</span><span></span></div>' + CATS.map(function (c) {
        return '<div class="ctm-row cat"><span class="ctm-who"><i class="ctm-dot" style="--k:' + esc(c.c) + '"></i><b>' + esc(c.name) + '</b></span><span class="ctm-tags wide">' + (words(c.words).map(function (w) { return '<span class="ctm-tag">' + esc(w) + '</span>'; }).join('') || '<span class="ctm-mut">يدوي فقط</span>') + '</span><span class="ctm-mut wide">' + (USED[c.id] || 0) + '</span><span class="ctm-acts"><button type="button" class="ctm-ib" data-a="edit" data-id="' + esc(c.id) + '" aria-label="تعديل ' + esc(c.name) + '" title="تعديل">' + IC.edit + '</button><button type="button" class="ctm-ib" data-a="del" data-id="' + esc(c.id) + '" aria-label="حذف ' + esc(c.name) + '" title="حذف">' + IC.trash + '</button></span></div>';
      }).join('') + '</div>' : '<div class="ctm-card ctm-empty"><b>لا توجد تصنيفات بعد</b>تساعدك التصنيفات على فرز المحادثات، ولا يراها العميل.<br><button type="button" class="ctm-btn" data-a="new">' + IC.plus + 'تصنيف جديد</button></div>');
    };
    var keepCats = function () { save('cciCats', CATS); paintCats(); };
    cats.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a'), c = CATS.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0], col = c ? c.c : COLORS[CATS.length % COLORS.length];
      if (a === 'del') { dialog('حذف «' + c.name + '»', '<p style="margin:0;line-height:1.8">يُزال التصنيف من المحادثات، وتبقى المحادثات نفسها كما هي.</p>', 'حذف', function (m, close) { m.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); CATS = CATS.filter(function (x) { return x !== c; }); close(); keepCats(); toast('حُذف التصنيف'); }); }); return; }
      dialog(c ? 'تعديل التصنيف' : 'تصنيف جديد', '<label class="ctm-f">اسم التصنيف<input name="n" maxlength="40" autocomplete="off" value="' + esc(c && c.name) + '" placeholder="مثال: عقود التأجير"></label><div class="ctm-f">اللون<div class="ctm-cols" role="radiogroup" aria-label="اللون">' + COLORS.map(function (k, i) { return '<button type="button" role="radio" data-c="' + k + '" style="--k:' + k + '" aria-label="لون ' + (i + 1) + '" aria-checked="' + (k === col) + '"></button>'; }).join('') + '</div></div><label class="ctm-f">إضافة تلقائية عند ورود كلمة (اختياري)<input name="w" autocomplete="off" value="' + esc(c && c.words) + '" placeholder="مثال: تأجير، شهري"><small>تُضاف إلى المحادثات التي تصل بعد الحفظ.</small></label>', 'حفظ', function (m, close, err) {
        m.addEventListener('click', function (ev) { var k = ev.target.closest('[data-c]'); if (k) { col = k.getAttribute('data-c'); m.querySelectorAll('[data-c]').forEach(function (x) { x.setAttribute('aria-checked', String(x === k)); }); } });
        m.querySelector('form').addEventListener('submit', function (ev) {
          ev.preventDefault(); var n = m.querySelector('[name="n"]'), v = n.value.trim(), w = m.querySelector('[name="w"]').value.trim();
          if (!v) return err('اكتب اسم التصنيف.', n);
          if (CATS.some(function (x) { return x !== c && x.name === v; })) return err('يوجد تصنيف بهذا الاسم.', n);
          if (c) { c.name = v; c.c = col; c.words = w; } else CATS.push({ id: 'c' + Date.now(), name: v, c: col, words: w });
          close(); keepCats(); toast('حُفظ التصنيف');
        });
      });
    });
    paintCats();
  }
})();
