/* Team and permissions (team.html): who sees, watches, answers or manages each number, the roles and the log of changes; and the conversation categories (inbox__labels.html).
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

  /* ================================================================ team and permissions
     Two questions, kept apart: the role says which parts of the system a person opens, the level says what they do on each number.
     level: none (the number does not exist for them) < watch (reads, internal notes) < reply (own and unassigned) < manage (everything on it).
     A private number is hidden from supervisors too, unless they are added. The account owner always sees everything. */
  if (team) {
    var NUMS = [['sales', 'المبيعات', '+966 55 214 0010', '#3E6FC4'], ['support', 'الدعم الفني', '+966 55 214 0020', '#2A93A8'], ['follow', 'المتابعة', '+966 55 214 0030', '#7568C4'], ['billing', 'الحسابات', '+966 55 214 0080', '#9A6FB5'], ['web', 'دردشة الموقع', 'clickandmore.sa', '#64748B']];
    var LV = { none: ['لا يرى', 'الرقم ومحادثاته لا تظهر له في القائمة أو البحث أو الإشعارات أو التقارير أو تطبيق الجوال.'], watch: ['متابعة فقط', 'يقرأ كل محادثات الرقم ويكتب ملاحظات داخلية، ولا يرسل إلى العميل.'], reply: ['يرد', 'يرد على المحادثات المسندة إليه وغير المعيّنة.'], manage: ['يدير', 'يرد على كل محادثات الرقم، ويسندها ويغلقها، ويرى تقاريره.'] };
    var ORDER = ['none', 'watch', 'reply', 'manage'];
    var RIGHTS = [['المحادثات', [['start', 'بدء محادثة جديدة وإرسال القوالب'], ['phone', 'رؤية رقم جوال العميل كاملاً'], ['files', 'تنزيل الملفات وتصدير المحادثات'], ['del', 'حذف المحادثات']]],
      ['الأقسام', [['calls', 'المكالمات'], ['crm', 'العملاء والمبيعات'], ['ads', 'التسويق والحملات'], ['ai', 'الذكاء والأتمتة'], ['reports', 'التقارير'], ['settings', 'إعدادات القنوات']]],
      ['الإدارة', [['monitor', 'مراقبة المحادثات'], ['team', 'إدارة الفريق والصلاحيات']]]];
    var ALL = RIGHTS.reduce(function (a, g) { return a.concat(g[1].map(function (x) { return x[0]; })); }, []);
    var LIST = load('ccTeam2', [{ id: 1, n: 'عبدالمنعم امين', e: 'owner@example.test', r: 'owner', lv: {} }, { id: 5, n: 'ريم العتيبي', e: 'reem@example.test', r: 'admin', lv: {} },
      { id: 2, n: 'سارة القحطاني', e: 'sara@example.test', r: 'agent', lv: { sales: 'reply', follow: 'watch' }, open: { sales: 4 } }, { id: 3, n: 'فهد العتيبي', e: 'fahad@example.test', r: 'agent', lv: { sales: 'manage', web: 'reply' }, open: { sales: 2, web: 1 } },
      { id: 4, n: 'نورة الشهري', e: 'noura@example.test', r: 'agent', lv: { support: 'reply' }, open: { support: 6 } }, { id: 6, n: 'خالد الدوسري', e: 'khaled@example.test', r: 'quality', lv: { sales: 'watch', support: 'watch', follow: 'watch', web: 'watch' } }]);
    var ROLES = load('ccRoles', [{ id: 'admin', n: 'مشرف', sys: true, can: ALL.filter(function (x) { return x !== 'team'; }) }, { id: 'agent', n: 'موظف', sys: true, can: ['start', 'phone', 'calls', 'crm'] }, { id: 'quality', n: 'مراقب جودة', can: ['reports', 'monitor'] }]);
    var SET = load('ccNumSet', { billing: { priv: true } });
    var LOG = load('ccTeamLog', [{ at: '31 ديسمبر 2026، 4:20 م', by: 'عبدالمنعم امين', t: 'جعل رقم «الحسابات» خاصاً' }, { at: '30 ديسمبر 2026، 11:05 ص', by: 'عبدالمنعم امين', t: 'خالد الدوسري على «المبيعات»: من «لا يرى» إلى «متابعة فقط»' }]);
    var tab = { nums: 'nums', roles: 'roles', log: 'log' }[location.hash.slice(1)] || 'people', draft = {};
    var EYE = svg('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'), LOCK = svg('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'), GEAR = svg('<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>');
    var ini = function (n) { return esc(n.trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('')); };
    var num = function (id) { return NUMS.filter(function (x) { return x[0] === id; })[0]; };
    var opt = function (id) { return SET[id] || {}; };
    var role = function (id) { return id === 'owner' ? { id: 'owner', n: 'مالك الحساب', can: ALL } : ROLES.filter(function (r) { return r.id === id; })[0] || ROLES[1]; };
    /** Fixed by the role, so there is nothing to choose: the owner, and a supervisor on an ordinary number. */
    var fixed = function (u, id) { return u.r === 'owner' || (u.r === 'admin' && !opt(id).priv); };
    var level = function (u, id) { return fixed(u, id) ? 'manage' : (u.lv || {})[id] || 'none'; };
    var now = function (u, id) { var d = draft[u.id]; return !fixed(u, id) && d && d[id] ? d[id] : level(u, id); };
    var conv = function (n) { return n === 1 ? 'محادثة مفتوحة واحدة' : n === 2 ? 'محادثتان مفتوحتان' : n + (n > 10 ? ' محادثة مفتوحة' : ' محادثات مفتوحة'); };
    var can = function (l) { return l === 'reply' || l === 'manage'; };
    /** Open conversations the person could answer and no longer may: they go back to the queue. */
    var lost = function (u, next) { var o = u.open || {}; return Object.keys(o).reduce(function (c, k) { return c + (can(level(u, k)) && !can(next(k)) ? o[k] : 0); }, 0); };
    var drop = function (u) { Object.keys(u.open || {}).forEach(function (k) { if (!can(level(u, k))) delete u.open[k]; }); };
    var note = function (t) { var d = new Date(), h = d.getHours(); LOG.unshift({ at: d.getDate() + ' ' + ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][d.getMonth()] + ' ' + d.getFullYear() + '، ' + (h % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (h < 12 ? ' ص' : ' م'), by: 'عبدالمنعم امين', t: t }); };
    var diff = function (u, a, b) { NUMS.forEach(function (n) { var x = a[n[0]] || 'none', y = b[n[0]] || 'none'; if (x !== y) note(u.n + ' على «' + n[1] + '»: من «' + LV[x][0] + '» إلى «' + LV[y][0] + '»'); }); };
    var pick = function (l, attrs, label) { return '<select class="ctm-lv" data-l="' + l + '" ' + attrs + ' aria-label="' + esc(label) + '">' + ORDER.map(function (k) { return '<option value="' + k + '"' + (k === l ? ' selected' : '') + '>' + LV[k][0] + '</option>'; }).join('') + '</select>'; };
    var changes = function () { return Object.keys(draft).reduce(function (c, k) { return c + Object.keys(draft[k]).length; }, 0); };
    var who = function (u, sub) { return '<span class="ctm-who"><span class="ctm-av">' + ini(u.n) + '</span><span><b>' + esc(u.n) + '</b><small' + (sub ? '' : ' dir="ltr"') + '>' + esc(sub || u.e) + '</small></span></span>'; };
    var numName = function (n) { return '<i class="ctm-dot" style="--k:' + n[3] + '"></i><b>' + n[1] + '</b>' + (opt(n[0]).priv ? '<em class="ctm-priv" title="رقم خاص">' + LOCK + 'خاص</em>' : ''); };

    var VIEWS = {
      people: function () {
        return '<div class="ctm-card"><div class="ctm-row th"><span>الاسم</span><span>الدور</span><span>الأرقام</span><span></span></div>' + LIST.map(function (u) {
          var seen = NUMS.filter(function (n) { return level(u, n[0]) !== 'none'; });
          var t = u.r === 'owner' ? '<span class="ctm-tag all">كل الأرقام</span>' : (u.r === 'admin' ? '<span class="ctm-tag all">كل الأرقام عدا الخاصة</span>' : '') + seen.filter(function (n) { return !fixed(u, n[0]); }).map(function (n) { return '<span class="ctm-tag" style="--k:' + n[3] + '"><i></i>' + n[1] + '<small>' + LV[level(u, n[0])][0] + '</small></span>'; }).join('');
          return '<div class="ctm-row">' + who(u) + '<span>' + esc(role(u.r).n) + (u.wait ? '<br><small class="ctm-mut">بانتظار القبول</small>' : '') + '</span><span class="ctm-tags wide">' + (t || '<span class="ctm-tag none">لا يرى أي رقم</span>') + '</span><span class="ctm-acts">' + (u.r === 'owner' ? '' : '<button type="button" class="ctm-ib" data-a="edit" data-id="' + u.id + '" aria-label="تعديل ' + esc(u.n) + '" title="تعديل">' + IC.edit + '</button><button type="button" class="ctm-ib" data-a="del" data-id="' + u.id + '" aria-label="إزالة ' + esc(u.n) + '" title="إزالة">' + IC.trash + '</button>') + '</span></div>';
        }).join('') + '</div>';
      },
      nums: function () {
        return '<div class="ctm-key">' + ORDER.map(function (k) { return '<p><span class="ctm-pill" data-l="' + k + '">' + LV[k][0] + '</span>' + LV[k][1] + '</p>'; }).join('') + '</div>' +
          '<div class="ctm-card ctm-mx" tabindex="0" role="region" aria-label="صلاحيات الأرقام"><table><thead><tr><th scope="col">الموظف</th>' + NUMS.map(function (n) { return '<th scope="col"><button type="button" data-a="num" data-id="' + n[0] + '" title="إعدادات الرقم"><span>' + numName(n) + '</span><small dir="ltr">' + n[2] + '</small>' + GEAR + '</button></th>'; }).join('') + '</tr></thead><tbody>' + LIST.map(function (u) {
            return '<tr><th scope="row">' + who(u, role(u.r).n) + '</th>' + NUMS.map(function (n) {
              var l = now(u, n[0]), ch = l !== level(u, n[0]);
              return '<td data-n="' + n[1] + (opt(n[0]).priv ? ' (خاص)' : '') + '"' + (ch ? ' class="ch"' : '') + '>' + (fixed(u, n[0]) ? '<span class="ctm-pill" data-l="manage">' + LV.manage[0] + '</span>' : pick(l, 'data-u="' + u.id + '" data-num="' + n[0] + '"', u.n + '، ' + n[1])) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div><p class="ctm-foot">الرقم الجديد لا يراه أي موظف حتى تمنحه الصلاحية. <a href="inbox.html?as=watch">' + EYE + 'الإنبوكس كما يراه الموظف</a></p><div class="ctm-nums">' + NUMS.map(function (n) { return '<button type="button" class="ctm-btn" data-a="num" data-id="' + n[0] + '">' + GEAR + n[1] + (opt(n[0]).priv ? LOCK : '') + '</button>'; }).join('') + '</div>';
      },
      roles: function () {
        var cols = [role('owner')].concat(ROLES);
        return '<div class="ctm-card ctm-mx" tabindex="0" role="region" aria-label="الأدوار"><table class="rl"><thead><tr><th scope="col">ما يستطيع فعله</th>' + cols.map(function (r) { return '<th scope="col"><span>' + esc(r.n) + '</span><small>' + LIST.filter(function (u) { return u.r === r.id; }).length + ' في الفريق</small>' + (r.sys || r.id === 'owner' ? '' : '<button type="button" class="ctm-ib" data-a="rdel" data-id="' + r.id + '" aria-label="حذف دور ' + esc(r.n) + '" title="حذف الدور">' + IC.trash + '</button>') + '</th>'; }).join('') + '</tr></thead>' + RIGHTS.map(function (g) {
          return '<tbody><tr class="g"><th scope="rowgroup" colspan="' + (cols.length + 1) + '">' + g[0] + '</th></tr>' + g[1].map(function (x) { return '<tr><th scope="row">' + x[1] + '</th>' + cols.map(function (r) { return '<td data-n="' + esc(r.n) + '"><input type="checkbox" data-r="' + r.id + '" data-k="' + x[0] + '" aria-label="' + esc(r.n + '، ' + x[1]) + '"' + (r.can.indexOf(x[0]) !== -1 ? ' checked' : '') + (r.id === 'owner' ? ' disabled' : '') + '></td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
        }).join('') + '</table></div><p class="ctm-foot">يُحفظ التغيير مباشرة، ويسري على كل من له هذا الدور. لا يُظهر الدور رقماً لا يراه الموظف.</p>';
      },
      log: function () { return '<div class="ctm-card"><div class="ctm-row log th"><span>التغيير</span><span>بواسطة</span><span>الوقت</span></div>' + LOG.slice(0, 50).map(function (x) { return '<div class="ctm-row log"><span>' + esc(x.t) + '</span><span class="ctm-mut">' + esc(x.by) + '</span><span class="ctm-mut">' + esc(x.at) + '</span></div>'; }).join('') + '</div>'; }
    };
    var TABS = [['people', 'الموظفون'], ['nums', 'صلاحيات الأرقام'], ['roles', 'الأدوار'], ['log', 'سجل التغييرات']];
    var paintTeam = function () {
      var x = team.querySelector('.ctm-mx'), left = x ? x.scrollLeft : 0, c = changes(), back = LIST.reduce(function (s, u) { return s + lost(u, function (k) { return now(u, k); }); }, 0);
      var alone = NUMS.filter(function (n) { return !opt(n[0]).priv && !LIST.some(function (u) { return !fixed(u, n[0]) && can(now(u, n[0])); }); });
      team.innerHTML = '<div class="ctm-h"><h1>الفريق والصلاحيات</h1><span class="sp"></span>' + (tab === 'roles' ? '<button type="button" class="ctm-btn pri" data-a="role">' + IC.plus + 'دور جديد</button>' : tab === 'people' ? '<button type="button" class="ctm-btn" data-a="invite">' + IC.mail + 'دعوة بالبريد</button><button type="button" class="ctm-btn pri" data-a="add">' + IC.plus + 'إضافة عضو</button>' : '') + '</div>' +
        '<div class="ctm-tabs" role="tablist" aria-label="الفريق والصلاحيات">' + TABS.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        (alone.length && (tab === 'nums' || tab === 'people') ? '<p class="ctm-note">' + IC.warn + '<span>لا يرد أي موظف على: ' + alone.map(function (n) { return n[1]; }).join('، ') + '. الرد عليها متاح للمشرفين فقط.</span></p>' : '') + VIEWS[tab]() +
        (c ? '<div class="ctm-bar" role="status"><span><b>' + 'تغييرات لم تُحفظ: ' + c + '</b>' + (back ? '<small>' + conv(back) + ' تعود إلى «غير معيّنة»</small>' : '') + '</span><button type="button" class="ctm-btn" data-a="undo">تراجع</button><button type="button" class="ctm-btn pri" data-a="save">حفظ</button></div>' : '');
      x = team.querySelector('.ctm-mx'); if (x) x.scrollLeft = left;
    };
    var keepTeam = function () { save('ccTeam2', LIST); save('ccRoles', ROLES); save('ccNumSet', SET); save('ccTeamLog', LOG.slice(0, 50)); paintTeam(); };

    var member = function (u, invite) {
      var cur = {}; if (u) NUMS.forEach(function (n) { cur[n[0]] = (u.lv || {})[n[0]] || 'none'; });
      var others = LIST.filter(function (x) { return x !== u && x.r !== 'owner' && x.r !== 'admin'; });
      dialog(u ? 'تعديل ' + u.n : invite ? 'دعوة بالبريد الإلكتروني' : 'إضافة عضو',
        '<div class="ctm-g2">' + (invite ? '' : '<label class="ctm-f">الاسم<input name="n" autocomplete="off" value="' + esc(u && u.n) + '"></label>') + '<label class="ctm-f">البريد الإلكتروني<input name="e" type="email" dir="ltr" autocomplete="off" value="' + esc(u && u.e) + '"></label>' +
        '<label class="ctm-f">الدور<select name="r">' + ROLES.map(function (r) { return '<option value="' + r.id + '"' + (r.id === (u ? u.r : 'agent') ? ' selected' : '') + '>' + esc(r.n) + '</option>'; }).join('') + '</select></label>' +
        (others.length ? '<label class="ctm-f" data-copy>نسخ صلاحيات الأرقام من<select name="c"><option value="">بدون</option>' + others.map(function (x) { return '<option value="' + x.id + '">' + esc(x.n) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
        '<div class="ctm-f">صلاحيته على كل رقم<small data-adm>يدير المشرف كل الأرقام، ولا يرى الرقم الخاص إلا إذا منحته الصلاحية هنا.</small><div class="ctm-list">' + NUMS.map(function (n) { return '<div class="ln" data-ln="' + n[0] + '"><span>' + numName(n) + '</span>' + pick(cur[n[0]] || 'none', 'name="' + n[0] + '"', n[1]) + '</div>'; }).join('') + '</div></div><p class="ctm-note" data-lost hidden>' + IC.warn + '<span></span></p>',
        u ? 'حفظ' : invite ? 'إرسال الدعوة' : 'إضافة', function (m, close, err) {
          var q = function (s) { return m.querySelector(s); };
          var next = function (k) { var r = q('[name="r"]').value; return r === 'admin' && !opt(k).priv ? 'manage' : q('[name="' + k + '"]').value; };
          var paint = function () {
            var adm = q('[name="r"]').value === 'admin', c = u ? lost(u, next) : 0;
            q('[data-adm]').hidden = !adm; if (q('[data-copy]')) q('[data-copy]').hidden = adm;
            m.querySelectorAll('[data-ln]').forEach(function (l) { var s = l.querySelector('select'); l.hidden = adm && !opt(l.getAttribute('data-ln')).priv; s.setAttribute('data-l', s.value); });
            q('[data-lost]').hidden = !c; q('[data-lost] span').textContent = 'لن يستطيع الرد على ' + conv(c) + ' لديه. عند الحفظ تعود إلى «غير معيّنة».';
          };
          m.addEventListener('input', function (e) {
            e.target.classList.remove('bad');
            if (e.target.name === 'c' && e.target.value) { var f = LIST.filter(function (x) { return String(x.id) === e.target.value; })[0]; NUMS.forEach(function (n) { q('[name="' + n[0] + '"]').value = level(f, n[0]); }); }
            paint();
          });
          q('form').addEventListener('submit', function (e) {
            e.preventDefault();
            var n = q('[name="n"]'), em = q('[name="e"]'), r = q('[name="r"]').value, lv = {}, mail = em.value.trim(), c = u ? lost(u, next) : 0;
            if (n && !n.value.trim()) return err('اكتب اسم العضو.', n);
            if (!/^\S+@\S+\.\S+$/.test(mail)) return err('اكتب بريداً إلكترونياً صحيحاً.', em);
            if (LIST.some(function (x) { return x !== u && x.e.toLowerCase() === mail.toLowerCase(); })) return err('هذا البريد مسجل لعضو آخر.', em);
            NUMS.forEach(function (k) { var v = q('[name="' + k[0] + '"]').value; if (v !== 'none') lv[k[0]] = v; });
            if (!u) { u = { id: Date.now(), n: n ? n.value.trim() : mail.split('@')[0], lv: {} }; if (invite) u.wait = true; LIST.push(u); note((invite ? 'دعا ' + mail : 'أضاف ' + u.n) + ' بدور «' + role(r).n + '»'); }
            else if (u.r !== r) note(u.n + ': من دور «' + role(u.r).n + '» إلى «' + role(r).n + '»');
            if (n) u.n = n.value.trim(); u.e = mail; diff(u, u.lv || {}, lv); u.r = r; u.lv = lv; drop(u); delete draft[u.id];
            close(); keepTeam(); toast(invite ? 'أُرسلت الدعوة إلى ' + mail : c ? 'حُفظ التعديل، وعادت ' + conv(c) + ' إلى «غير معيّنة»' : 'حُفظ التعديل');
          });
          paint();
        });
    };
    var numSet = function (id) {
      var n = num(id), o = opt(id), sup = LIST.filter(function (u) { return u.r === 'admin' && ((u.lv || {})[id] || 'none') === 'none'; });
      dialog('إعدادات رقم «' + n[1] + '»', '<div class="ctm-list"><label><input type="checkbox" name="priv"' + (o.priv ? ' checked' : '') + '><span>رقم خاص<small>لا يراه المشرفون إلا إذا منحتهم الصلاحية. مالك الحساب يراه دائماً.</small></span></label><label><input type="checkbox" name="shared"' + (o.shared ? ' checked' : '') + '><span>من يرد يرى محادثات زملائه<small>يقرأ المحادثات المسندة إلى غيره على هذا الرقم، ولا يرد عليها إلا بعد تحويلها إليه.</small></span></label></div><p class="ctm-note" data-sup hidden>' + IC.warn + '<span>يفقد رؤيته: ' + sup.map(function (u) { return esc(u.n); }).join('، ') + '.</span></p>', 'حفظ', function (m, close) {
        var p = m.querySelector('[name="priv"]'), paint = function () { m.querySelector('[data-sup]').hidden = !(p.checked && !o.priv && sup.length); }; p.addEventListener('change', paint);
        m.querySelector('form').addEventListener('submit', function (e) {
          e.preventDefault(); var s = m.querySelector('[name="shared"]').checked;
          if (p.checked !== !!o.priv) note((p.checked ? 'جعل رقم «' + n[1] + '» خاصاً' : 'ألغى خصوصية رقم «' + n[1] + '»'));
          if (s !== !!o.shared) note((s ? 'سمح' : 'أوقف السماح') + ' لمن يرد على «' + n[1] + '» برؤية محادثات زملائه');
          SET[id] = { priv: p.checked, shared: s }; LIST.forEach(drop); close(); keepTeam(); toast('حُفظت إعدادات الرقم');
        });
      });
    };
    team.addEventListener('change', function (e) {
      var s = e.target.closest('[data-num]'), c = e.target.closest('[data-k]'), u, id;
      if (s) {
        id = s.getAttribute('data-num'); u = LIST.filter(function (x) { return String(x.id) === s.getAttribute('data-u'); })[0];
        var d = draft[u.id] = draft[u.id] || {}; if (s.value === level(u, id)) delete d[id]; else d[id] = s.value;
        paintTeam(); team.querySelector('[data-u="' + u.id + '"][data-num="' + id + '"]').focus();
      } else if (c) {
        var r = role(c.getAttribute('data-r')), k = c.getAttribute('data-k'), name = RIGHTS.reduce(function (a, g) { return a.concat(g[1]); }, []).filter(function (x) { return x[0] === k; })[0][1];
        r.can = r.can.filter(function (x) { return x !== k; }); if (c.checked) r.can.push(k);
        note((c.checked ? 'منح دور «' : 'سحب من دور «') + r.n + '»: ' + name); keepTeam(); team.querySelector('[data-r="' + r.id + '"][data-k="' + k + '"]').focus(); toast('حُفظ التغيير');
      }
    });
    team.addEventListener('click', function (e) {
      var t = e.target.closest('[data-t]'), b = e.target.closest('[data-a]');
      if (t) { tab = t.getAttribute('data-t'); try { history.replaceState(null, '', tab === 'people' ? location.pathname + location.search : '#' + tab); } catch (x) {} paintTeam(); team.querySelector('[data-t="' + tab + '"]').focus(); return; }
      if (!b) return;
      var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'), u = LIST.filter(function (x) { return String(x.id) === id; })[0];
      if (a === 'add') member(); else if (a === 'invite') member(null, true); else if (a === 'edit') member(u); else if (a === 'num') numSet(id);
      else if (a === 'undo') { draft = {}; paintTeam(); }
      else if (a === 'save') {
        var back = 0;
        LIST.forEach(function (x) { var d = draft[x.id]; if (!d) return; back += lost(x, function (k) { return now(x, k); }); var nx = Object.assign({}, x.lv, d); diff(x, x.lv || {}, nx); x.lv = nx; delete draft[x.id]; drop(x); });
        keepTeam(); toast(back ? 'حُفظت الصلاحيات، وعادت ' + conv(back) + ' إلى «غير معيّنة»' : 'حُفظت الصلاحيات');
      }
      else if (a === 'role') dialog('دور جديد', '<label class="ctm-f">اسم الدور<input name="n" maxlength="30" autocomplete="off" placeholder="مثال: محاسب"></label><label class="ctm-f">يبدأ بصلاحيات<select name="f">' + ROLES.map(function (r) { return '<option value="' + r.id + '"' + (r.id === 'agent' ? ' selected' : '') + '>' + esc(r.n) + '</option>'; }).join('') + '</select><small>تُعدّل بعد الإضافة من الجدول.</small></label>', 'إضافة', function (m, close, err) {
        m.querySelector('form').addEventListener('submit', function (ev) {
          ev.preventDefault(); var n = m.querySelector('[name="n"]'), v = n.value.trim(); if (!v) return err('اكتب اسم الدور.', n);
          if (v === role('owner').n || ROLES.some(function (r) { return r.n === v; })) return err('يوجد دور بهذا الاسم.', n);
          ROLES.push({ id: 'r' + Date.now(), n: v, can: role(m.querySelector('[name="f"]').value).can.slice() }); note('أضاف دور «' + v + '»'); close(); keepTeam(); toast('أُضيف الدور');
        });
      });
      else if (a === 'rdel') {
        var r = role(id), has = LIST.filter(function (x) { return x.r === id; }).length;
        dialog('حذف دور «' + r.n + '»', '<p style="margin:0;line-height:1.8">' + (has ? 'عدد من لهم هذا الدور: ' + has + '. يتحولون إلى دور «موظف»، وتبقى صلاحياتهم على الأرقام كما هي.' : 'لا يستخدم أحد هذا الدور.') + '</p>', 'حذف', function (m, close) { m.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); LIST.forEach(function (x) { if (x.r === id) x.r = 'agent'; }); ROLES = ROLES.filter(function (x) { return x !== r; }); note('حذف دور «' + r.n + '»'); close(); keepTeam(); toast('حُذف الدور'); }); });
      }
      else if (a === 'del') { var c = lost(u, function () { return 'none'; }); dialog('إزالة ' + u.n, '<p style="margin:0;line-height:1.8">يفقد الوصول فوراً، ويبقى اسمه على ما أرسله من قبل.' + (c ? ' لديه ' + conv(c) + '، وتعود إلى «غير معيّنة».' : '') + '</p>', 'إزالة', function (m, close) { m.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); LIST = LIST.filter(function (x) { return x !== u; }); delete draft[u.id]; note('أزال ' + u.n + ' من الفريق'); close(); keepTeam(); toast('أُزيل ' + u.n + ' من الفريق'); }); }); }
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
