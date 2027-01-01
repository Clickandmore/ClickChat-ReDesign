/* ClickChat inbox behaviour for the static snapshot:
   rows open their conversation in place (no page load), reply / internal-note switch, details panel toggle.
   Kept in step with the live app (Click-Chat: Pages/Inbox/Wa.jsx), last pulled 30 Dec 2026. */
(function () {
  'use strict';

  /* ---------------------------------------------------------- list rows open the conversation */
  var list = document.querySelector('.cci-list'), ME = 'عبدالمنعم امين';
  var allRows = list ? [].slice.call(list.querySelectorAll('.cci-row')) : [], HOOKS = [];
  /** Run for every row now, and for each row added later (a new conversation). */
  function eachRow(fn) { HOOKS.push(fn); allRows.forEach(fn); }
  eachRow(function (row) {
    function go(e) {
      if (e.target.closest('button')) return; // the row's own options button
      if (row.closest('.selecting')) { toggleSel(row); return; }
      if (e.ctrlKey || e.metaKey) { window.open(row.getAttribute('data-href')); return; }
      openRow(row);
    }
    row.addEventListener('click', go);
    row.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); }
    });
  });

  /* ---------------------------------------------------------- list filters
     One state (F) decides which rows show; the tab counts follow the chosen channel, as in the live app.
     The page holds a slice of the inbox, so "all channels" keeps the real totals of the snapshot. */
  var F = { folder: 'open', channel: '', num: '', chip: 'الكل', cat: '', dept: '', q: '' };
  var PLUS = window.CCI_PLUS;
  var CH_TITLE = { 'واتساب': 'WhatsApp', 'إنستجرام': 'Instagram', 'ماسنجر': 'Messenger', 'تيليجرام': 'Telegram', 'دردشة الموقع': 'دردشة الموقع' };
  var DEPTS = ['المبيعات', 'الدعم الفني', ''];
  var FOLDERS = { 'الكل': 'all', 'مفتوحة': 'open', 'مؤجلة': 'snoozed', 'مغلقة': 'closed', 'الأرشيف': 'archived' };
  var lead = allRows.length && allRows[0].hasAttribute('data-erp-sample') ? 1 : 0;
  eachRow(function (r, i) {
    i -= lead;
    r.cciFolder = 'open'; r.cciKey = i < 0 ? 'erp' : String(i);
    r.cciDept = i < 0 ? DEPTS[0] : DEPTS[i % 3];
    var ck = document.createElement('i'); ck.className = 'cci-ck'; ck.setAttribute('aria-hidden', 'true');
    r.insertBefore(ck, r.firstChild);
  });
  function rtags(r) { var t = r.querySelector('.cci-rtags'); return t ? t.textContent : ''; }
  var CHIPS = {
    'محادثاتي': function (r) { return !isFree(r); },
    'غير مقروءة': function (r) { return r.classList.contains('is-unread'); },
    'بانتظار ردك': function (r) { return r.cciCame || !r.cciReplied && rtags(r).indexOf('منذ') !== -1; },
    'متأخرة': function (r) { return !r.cciReplied && /منذ\s*\d+\s*[يس]/.test(rtags(r)); },
    'المميزة': function (r) { return r.classList.contains('is-starred'); },
    'غير معيّنة': isFree,
    'تنبيهات العملاء': function (r) { return PLUS.alerts(r).length > 0; }
  };
  /** Nobody owns it: what the snapshot says, until someone is assigned here (cciOwner). */
  function isFree(r) { return r.cciOwner === undefined ? rtags(r).indexOf('غير مسندة') !== -1 : !r.cciOwner; }
  function since(t) { // «منذ 27ي» -> «منذ 27 يوماً»
    var m = /(\d+)\s*(\S)/.exec(t), n = +m[1], w = { 'ي': ['يوم', 'أيام', 'يوماً', 'يومين'], 'س': ['ساعة', 'ساعات', 'ساعة', 'ساعتين'], 'د': ['دقيقة', 'دقائق', 'دقيقة', 'دقيقتين'] }[m[2]];
    if (w && n < 3) return 'منذ ' + w[n === 2 ? 3 : 0];
    return w ? 'منذ ' + n + ' ' + w[n > 10 ? 2 : n > 2 ? 1 : 0] : t;
  }

  /* WhatsApp numbers and who may see them. In the app these come with the page (channelAccounts, already limited
     to the numbers the signed-in employee may open); here the preview strip picks one of four cases.
     qr: linked by QR code (provider 'qr'): no 24-hour window and no templates. The others are official Meta numbers. */
  var NUMS = [
    { id: 'sales', name: 'المبيعات', code: 'مب', phone: '+966 55 214 0010', c: '#3E6FC4' },
    { id: 'support', name: 'الدعم الفني', code: 'دع', phone: '+966 55 214 0020', c: '#2A93A8' },
    { id: 'follow', name: 'المتابعة', code: 'مت', phone: '+966 55 214 0030', c: '#7568C4', qr: true },
    { id: 'jeddah', name: 'فرع جدة', code: 'جد', phone: '+966 55 214 0040', c: '#4E8FBF', off: true },
    { id: 'dammam', name: 'فرع الدمام', code: 'دم', phone: '+966 55 214 0050', c: '#5E7FA8' },
    { id: 'booking', name: 'الحجوزات', code: 'حج', phone: '+966 55 214 0060', c: '#2F9E75', qr: true },
    { id: 'store', name: 'المتجر', code: 'جر', phone: '+966 55 214 0070', c: '#64748B' },
    { id: 'billing', name: 'الحسابات', code: 'حس', phone: '+966 55 214 0080', c: '#9A6FB5' }
  ];
  var SCENES = { admin: { n: 3 }, many: { n: 8 }, single: { n: 1 }, agent: { n: 3, only: 'sales' }, watch: { n: 3, lv: { sales: 'reply', follow: 'watch' } } };
  /* lv: the signed-in employee's level on each number, set in the team page (reply, or watch = reads and writes internal notes only). A number without a level does not exist for them. */
  var scene = new URLSearchParams(location.search).get('as');
  try { scene = scene || sessionStorage.getItem('cciScene'); } catch (e) {}
  if (!SCENES[scene]) scene = 'admin';
  var numsOpen = false, refreshConv = null;
  eachRow(function (r, i) {
    i -= lead;
    r.cciWa = !!r.querySelector('[title="WhatsApp"]');
    r.cciSeq = r.textContent.indexOf('Mahmoud Amer') !== -1 || i < 0 ? 0 : i;
    /* two lines: name and time, then the last message and only what needs attention. Waiting keeps its length in the tooltip */
    var late = /منذ\s*\d+\s*\S/.exec(rtags(r)), opt = r.querySelector('[aria-label="خيارات المحادثة"]');
    r.cciLate = late ? since(late[0]) : ''; r.cciAt = -i;
    r.cciX = document.createElement('span'); r.cciX.className = 'cci-x';
    opt.parentNode.insertBefore(r.cciX, r.querySelector('.cci-unread') || opt);
    r.cciC = document.createElement('span'); r.cciC.className = 'cci-rcat'; r.querySelector('bdi').parentNode.after(r.cciC);
    /* WhatsApp gives no profile photos, so the row starts with the conversation's state; the channel mark moves to line two */
    var chm = r.querySelector('.cci-chm') || r.querySelector(':scope > span.relative > span:last-child'); chm.classList.add('cci-chm'); opt.parentNode.insertBefore(chm, opt);
    r.cciL = document.createElement('span'); r.cciL.className = 'cci-ld'; r.querySelector(':scope > span.relative').appendChild(r.cciL);
    r.cciT = document.createElement('span'); r.cciT.className = 'cci-lt'; opt.parentNode.insertBefore(r.cciT, opt.parentNode.firstChild);
  });
  /** What the row needs, in three states only: failed, new messages (how many), read but not answered. Nothing to do = empty.
      A customer waiting an hour or more is also said in words on line two. */
  function paintLead(r) {
    var ub = r.querySelector('.cci-unread'), un = r.classList.contains('is-unread') && ub ? ub.textContent : '', w = r.cciLate && !r.cciReplied, late = w && CHIPS['متأخرة'](r), s;
    if (r.querySelector('[aria-label="فشل الإرسال"]')) s = ['fail', PLUS.icon('circle-alert'), 'لم تُرسل الرسالة الأخيرة'];
    else if (un) s = ['new', '<b>' + un + '</b>', un === '1' ? 'رسالة غير مقروءة' : un === '2' ? 'رسالتان غير مقروءتين' : un + (+un > 10 ? ' رسالة' : ' رسائل') + ' غير مقروءة'];
    else if (w || r.cciCame) s = [late ? 'late' : 'wait', PLUS.icon('reply'), 'بانتظار ردك' + (w ? ' ' + r.cciLate : '')];
    else s = ['', '', ''];
    r.cciL.setAttribute('data-k', s[0]); r.cciL.title = s[2];
    if (s[0]) { r.cciL.setAttribute('role', 'img'); r.cciL.setAttribute('aria-label', s[2]); } else { r.cciL.removeAttribute('role'); r.cciL.removeAttribute('aria-label'); }
    if (r.cciLh !== s[1]) r.cciL.innerHTML = r.cciLh = s[1];
    r.cciT.textContent = late ? 'بانتظار ردك ' + r.cciLate : '';
  }
  function nums() { var lv = SCENES[scene].lv; return NUMS.slice(0, SCENES[scene].n).filter(function (n) { return !lv || lv[n.id]; }); }
  function watching(r) { var lv = SCENES[scene].lv, n = lv && rowNum(r); return !!n && lv[n.id] === 'watch'; }
  function limited() { return !!(SCENES[scene].only || SCENES[scene].lv); }
  function numById(id) { return NUMS.filter(function (n) { return n.id === id; })[0]; }
  function rowNum(r) { return r.cciWa ? NUMS[r.cciSeq % SCENES[scene].n] : null; }
  function manyNums() { return nums().length > 1 && !SCENES[scene].only; }
  function mayOpen(r) { var o = SCENES[scene].only, lv = SCENES[scene].lv; if (lv) return !!(rowNum(r) && lv[rowNum(r).id]); return !o || !!(rowNum(r) && rowNum(r).id === o); }
  function narrowed() { return !!(F.channel || F.num || limited()); }
  function inChannel(r) {
    return mayOpen(r) && (!F.channel || !!r.querySelector('[title="' + CH_TITLE[F.channel] + '"]')) && (!F.num || (rowNum(r) || {}).id === F.num);
  }
  function inFolder(r, f) { return f === 'all' ? r.cciFolder !== 'archived' && r.cciFolder !== 'deleted' : r.cciFolder === f; }
  var ftabs = list ? [].slice.call(list.querySelectorAll('[role="tab"]')) : [];
  var fchips = list ? [].slice.call(list.querySelectorAll('.cci-chips [aria-pressed]')) : [];
  function chipName(b) { return (b.cciName = b.cciName || Object.keys(CHIPS).filter(function (k) { return b.textContent.indexOf(k) !== -1; })[0] || 'الكل'); }
  function tabName(t) { return (t.querySelector('span.relative') || t).textContent.trim(); }
  var noneEl = null;
  if (allRows.length) PLUS.boot({
    rows: allRows, openRow: function (r) { openRow(r); }, addRow: addRow, rowNum: rowNum, F: F, me: ME, applyList: applyList, ltoast: ltoastShow, rowName: rowName, rowAct: rowAct, preview: preview, mayOpen: mayOpen,
    visible: function (r) { return inFolder(r, F.folder) && inChannel(r); }, nums: nums, agent: function () { return !!SCENES[scene].only; }, watching: watching, mayReply: function (id) { var lv = SCENES[scene].lv; return !lv || lv[id] !== 'watch'; }
  });

  /* the bar beside the list: same state as the chips and the channel menu, kept while moving between inbox pages */
  var side = document.querySelector('.cci-side'), sideReady = false;
  function setChannel(label) {
    F.channel = label === 'كل القنوات' ? '' : label;
    F.num = '';
    paintChan();
  }
  function setNum(id) { F.num = id; if (id) F.channel = ''; paintChan(); }
  function paintChan() {
    if (chan) { chan.querySelector('span').textContent = F.num ? numById(F.num).name : F.channel || 'كل القنوات'; chan.classList.toggle('filtered', !!(F.channel || F.num)); }
    document.querySelectorAll('.cci-menu [data-label]').forEach(function (b) {
      b.setAttribute('aria-checked', !F.num && b.getAttribute('data-label') === (F.channel || 'كل القنوات') ? 'true' : 'false');
    });
    document.querySelectorAll('.cci-menu [role="menuitemradio"]:not([data-label])').forEach(function (b) {
      b.setAttribute('aria-checked', (b.getAttribute('data-num') || '') === F.num ? 'true' : 'false');
    });
  }
  var CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  function waitingOn(id) { return allRows.filter(function (r) { return r.cciFolder === 'open' && (rowNum(r) || {}).id === id && CHIPS['بانتظار ردك'](r); }).length; }
  function dot(n) { return '<i class="cci-nd" style="--n:' + n.c + '">' + n.code + '</i>'; }
  /** Everything that depends on the case: the numbers under WhatsApp, the employee's own number, the phone menu. */
  function buildNums() {
    var box = side.querySelector('.cci-nums'), my = SCENES[scene].only && numById(SCENES[scene].only), all = nums();
    var cut = all.length > 5 && !numsOpen && all.slice(4).every(function (n) { return n.id !== F.num; });
    box.hidden = !manyNums();
    side.querySelector('.cci-side-h b').textContent = my ? 'رقمك' : manyNums() ? 'أرقام واتساب' : 'العرض';
    side.querySelector('.cci-side-v').hidden = !my && !manyNums();
    box.innerHTML = '<button type="button" class="cci-si cci-num" data-side-num="" title="كل الأرقام (Alt+0)"><i class="cci-nd all">الكل</i><span>كل الأرقام</span></button>' + (cut ? all.slice(0, 4) : all).map(function (n, i) {
      var w = waitingOn(n.id);
      return '<button type="button" class="cci-si cci-num" data-side-num="' + n.id + '" aria-pressed="false" title="' + n.name + ' \u2066' + n.phone + '\u2069 · ' + (n.qr ? 'مربوط برمز QR' : 'رقم رسمي من ميتا') +
        (n.off ? ' · غير متصل' : w ? ' · ' + w + ' بانتظار ردك' : '') + ' (Alt+' + (i + 1) + ')">' + dot(n) + '<span>' + n.name + '</span>' + (SCENES[scene].lv && SCENES[scene].lv[n.id] === 'watch' ? '<em class="see">متابعة</em>' : '') +
        (n.off ? '<em>غير متصل</em>' : w ? '<b>' + w + '</b>' : '') + '</button>';
    }).join('') + (all.length > 5 ? '<button type="button" class="cci-num-more" aria-expanded="' + !cut + '">' + (cut ? 'عرض ' + (all.length - 4) + ' أرقام أخرى' : 'عرض أقل') + '</button>' : '');
    /* phones have no bar: the numbers are a row of their own above the filters */
    var row = list.querySelector('.cci-nrow');
    if (!row) {
      row = document.createElement('div'); row.className = 'cci-nrow'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'أرقام واتساب');
      list.querySelector('.cci-chips').before(row);
      row.addEventListener('click', function (e) { var b = e.target.closest('[data-row-num]'); if (b) { setNum(b.getAttribute('data-row-num')); applyList(); } });
    }
    row.hidden = !manyNums();
    row.innerHTML = '<button type="button" data-row-num="">كل الأرقام</button>' + all.map(function (n) { return '<button type="button" data-row-num="' + n.id + '">' + dot(n) + n.name + '</button>'; }).join('');
    side.querySelector('.cci-side-chs').hidden = limited();
    side.querySelectorAll('[data-manager]').forEach(function (a) { a.hidden = limited(); });
    document.querySelectorAll('.cci-mynum').forEach(function (m) { m.remove(); });
    if (my) {
      var card = '<div class="cci-mynum" title="صلاحيتك تقتصر على محادثات هذا الرقم">' + dot(my) + '<span><b>' + my.name + '</b><small dir="ltr">' + my.phone + '</small></span></div>';
      side.querySelector('.cci-side-b').insertAdjacentHTML('afterbegin', card);
      list.querySelector('.cci-srow').insertAdjacentHTML('beforebegin', card);
    }
    if (menu) {
      menu.querySelectorAll('[data-num]').forEach(function (b) { b.remove(); });
      var allB = menu.querySelector('[role="menuitemradio"]:not([data-label])');
      if (allB && manyNums()) all.slice().reverse().forEach(function (n) {
        var b = allB.cloneNode(true); b.setAttribute('data-num', n.id);
        b.querySelector('.cci-mi').innerHTML = dot(n); b.querySelector('.cci-mi + span').textContent = n.name;
        allB.after(b);
      });
      menu.parentNode.classList.toggle('is-off', limited());
    }
    document.querySelectorAll('[data-scene]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-scene') === scene ? 'true' : 'false'); });
    paintChan();
  }
  function paintSide() {
    if (!side) return;
    if (!side.cciBuilt) { side.cciBuilt = true; buildNums(); }
    document.querySelectorAll('[data-row-num]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-row-num') === F.num ? 'true' : 'false'); });
    side.querySelectorAll('[data-side-num]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-side-num') === F.num ? 'true' : 'false'); });
    allRows.forEach(function (r) {
      var n = manyNums() && !F.num && rowNum(r), free = isFree(r), to = r.cciOwner || ME;
      var mark = r.querySelector('[title="WhatsApp"], [data-num-mark]');
      r.cciC.innerHTML = PLUS.marks(r);
      r.cciX.innerHTML = (free ? '<i class="none" role="img" title="غير مسندة لموظف" aria-label="غير مسندة لموظف">' + PLUS.icon('user-plus') + '</i>' : to === ME ? '' : '<i>' + to + '</i>'); // yours is the normal case: not written
      paintLead(r);
      r.classList.toggle('has-num', !!n); if (n) r.style.setProperty('--n', n.c);
      if (mark && r.cciWa) { mark.setAttribute('data-num-mark', ''); mark.parentNode.title = n ? 'واتساب · ' + n.name : 'واتساب'; }
    });
    side.querySelectorAll('[data-side-ch]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-side-ch') === F.channel ? 'true' : 'false'); });
    side.querySelectorAll('[data-side-chip]').forEach(function (b) {
      var k = b.getAttribute('data-side-chip'), c = b.querySelector('b');
      b.setAttribute('aria-pressed', k === F.chip && !F.cat ? 'true' : 'false');
      if (!c) return;
      var n = allRows.filter(function (r) { return inFolder(r, F.folder) && inChannel(r) && (!CHIPS[k] || CHIPS[k](r)); }).length;
      if (!narrowed() && (F.folder === 'open' || F.folder === 'all')) n += sideBase(k);
      c.textContent = n; c.hidden = !n;
    });
    var rb = document.querySelector('.ccs-rl.here .ccs-rl-badge'); // the rail counts what this employee may open
    if (rb) { var un = allRows.filter(function (r) { return mayOpen(r) && r.cciFolder === 'open' && CHIPS['غير مقروءة'](r); }).length; rb.textContent = un; rb.hidden = !un; }
    try { if (sideReady) sessionStorage.setItem('cciView', JSON.stringify([F.chip, F.channel, F.num])); } catch (e) {}
  }
  /* open conversations that are not on this page: the snapshot's own totals (597 open, 11 overdue) */
  var bases = null;
  function sideBase(k) {
    if (!bases) {
      var lateChip = fchips.filter(function (b) { return chipName(b) === 'متأخرة'; })[0], num = lateChip && lateChip.querySelector('span');
      var openTab = ftabs.filter(function (t) { return tabName(t) === 'مفتوحة'; })[0];
      var late = num ? Math.max(0, +num.textContent - allRows.filter(CHIPS['متأخرة']).length) : 0;
      bases = { 'الكل': openTab && openTab.cciBase || 0, 'متأخرة': late, 'بانتظار ردك': late };
    }
    return bases[k] || 0;
  }
  function applyList() {
    if (!list || !allRows.length) return;
    var any = 0;
    allRows.forEach(function (r) {
      var ok = inFolder(r, F.folder) && inChannel(r) && (!CHIPS[F.chip] || CHIPS[F.chip](r) || r.cciKeep === F.chip) &&
        (!F.cat || PLUS.inCat(r, F.cat)) && (!F.dept || r.cciDept === F.dept) && (!F.q || r.textContent.toLowerCase().indexOf(F.q) !== -1);
      r.classList.toggle('is-gone', !ok);
      if (ok) any++;
    });
    ftabs.forEach(function (t) {
      var f = FOLDERS[tabName(t)], n = allRows.filter(function (r) { return inFolder(r, f) && inChannel(r); }).length;
      var c = t.querySelector('span.relative + span.relative');
      if (t.cciBase === undefined) t.cciBase = c ? +c.textContent - allRows.filter(function (r) { return inFolder(r, f); }).length : 0; // conversations that are not on this page
      if (!narrowed()) n += t.cciBase;
      if (!c && n) { c = document.createElement('span'); c.className = 'relative'; t.appendChild(c); }
      if (c) { c.textContent = n; c.hidden = !n; c.style.display = n ? '' : 'none'; }
      t.setAttribute('aria-selected', F.folder === f ? 'true' : 'false');
      if (fold && F.folder === f) fold.querySelector('span').textContent = tabName(t);
    });
    fchips.forEach(function (b) { b.setAttribute('aria-pressed', chipName(b) === F.chip && !F.cat ? 'true' : 'false'); });
    var fb = list.querySelector('[aria-label="فلترة"]'); if (fb) fb.classList.toggle('is-filtered', !!(F.cat || F.dept));
    if (!noneEl) {
      noneEl = document.createElement('div'); noneEl.className = 'cci-none-here';
      noneEl.innerHTML = 'لا توجد محادثات هنا.<button type="button">امسح الفلاتر</button>';
      noneEl.querySelector('button').addEventListener('click', function () {
        Object.assign(F, { folder: 'all', channel: '', num: '', chip: 'الكل', cat: '', dept: '', q: '' });
        setChannel('');
        var si = list.querySelector('.cci-srow input'); if (si) si.value = '';
        document.querySelectorAll('[data-f-dept]').forEach(function (b) {
          b.setAttribute('aria-checked', b.getAttribute('data-f-dept') === '' ? 'true' : 'false');
        });
        applyList();
      });
      allRows[0].parentNode.appendChild(noneEl);
    }
    noneEl.hidden = any > 0;
    paintSide(); sortRows(); PLUS.paint();
  }
  /** Newest first, pinned above them; a reply brings its row to the top. */
  function sortRows() {
    var box = allRows[0].parentNode, now = [].slice.call(box.querySelectorAll('.cci-row')), want = now.slice().sort(function (a, b) {
      return b.classList.contains('is-pinned') - a.classList.contains('is-pinned') || b.cciAt - a.cciAt;
    });
    if (want.every(function (r, i) { return r === now[i]; })) return;
    var focused = document.activeElement;
    want.forEach(function (r) { box.insertBefore(r, noneEl); });
    if (box.contains(focused) && focused !== document.activeElement) focused.focus({ preventScroll: true });
  }

  /* the status tabs drop down from the title */
  var fold = list && list.querySelector('.cci-fold');
  function setFold(open) { if (fold) { list.classList.toggle('fold-open', open); fold.setAttribute('aria-expanded', String(open)); } }
  if (fold) {
    fold.addEventListener('click', function () { setFold(!list.classList.contains('fold-open')); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.cci-fold')) setFold(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && list.classList.contains('fold-open')) { setFold(false); fold.focus(); } });
  }
  ftabs.forEach(function (t) { t.addEventListener('click', function () { F.folder = FOLDERS[tabName(t)] || 'open'; applyList(); }); });
  fchips.forEach(function (b) { b.addEventListener('click', function () { F.chip = chipName(b); F.cat = ''; applyList(); }); });
  var listQ = list && list.querySelector('.cci-srow input');
  if (listQ) listQ.addEventListener('input', function () { F.q = listQ.value.trim().toLowerCase(); applyList(); });

  /* the list's own menu and the labels / departments filter */
  var lmenus = document.querySelectorAll('.cci-lmenu');
  function closeL() { lmenus.forEach(function (m) { if (!m.hidden) { m.hidden = true; if (m.cciBtn) m.cciBtn.setAttribute('aria-expanded', 'false'); } }); }
  [['list', '.cci-lhead [aria-label="القائمة"]'], ['filter', '[aria-label="فلترة"]']].forEach(function (p) {
    var btn = list && list.querySelector(p[1]), m = document.querySelector('[data-lmenu="' + p[0] + '"]');
    if (!btn || !m) return;
    m.cciBtn = btn; btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var was = !m.hidden; closeL(); closeRmenu(); if (was) return;
      m.hidden = false; btn.setAttribute('aria-expanded', 'true');
      var r = btn.getBoundingClientRect();
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
      m.style.top = Math.min(r.bottom + 4, window.innerHeight - m.offsetHeight - 8) + 'px';
      m.querySelector('a, button').focus();
    });
    m.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b) return;
      var act = b.getAttribute('data-list-act');
      if (act === 'select') setSelecting(true);
      else if (act === 'look') PLUS.looks();
      else if (act === 'demo') document.documentElement.classList.toggle('cci-demo-on');
      else if (act === 'new') { setTimeout(PLUS.compose, 0); }
      ['cat', 'dept'].forEach(function (k) {
        if (!b.hasAttribute('data-f-' + k)) return;
        F[k] = b.getAttribute('data-f-' + k); if (k === 'cat') F.chip = 'الكل';
        m.querySelectorAll('[data-f-' + k + ']').forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); });
        applyList();
      });
      closeL();
    });
  });
  document.addEventListener('click', closeL);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { lmenus.forEach(function (m) { if (!m.hidden) { closeL(); m.cciBtn.focus(); } }); } });

  /* several conversations at once */
  var selbar = document.querySelector('.cci-selbar');
  if (selbar && list) list.appendChild(selbar);
  function picked() { return allRows.filter(function (r) { return r.classList.contains('is-sel'); }); }
  function paintSel() { selbar.querySelector('b').textContent = picked().length + ' محددة'; }
  function toggleSel(row) { row.classList.toggle('is-sel'); row.setAttribute('aria-selected', row.classList.contains('is-sel') ? 'true' : 'false'); paintSel(); }
  function setSelecting(on) {
    list.classList.toggle('selecting', on); selbar.hidden = !on;
    allRows.forEach(function (r) { r.classList.remove('is-sel'); r.removeAttribute('aria-selected'); });
    paintSel();
  }
  if (selbar) selbar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sel]'); if (!b) return;
    var k = b.getAttribute('data-sel'), rows = picked();
    if (k === 'cancel') { setSelecting(false); return; }
    if (!rows.length) return;
    if (k === 'cats') { setTimeout(function () { PLUS.catMenu(rows, b); }, 0); return; }
    if (k === 'read') { rows.forEach(markRead); applyList(); setSelecting(false); ltoastShow('مُيّزت المحادثات كمقروءة'); return; }
    if (k === 'archive') { moveRows(rows, 'archived', 'أُرشفت ' + rows.length + ' محادثة'); setSelecting(false); return; }
    if (k === 'delete' && !window.confirm('حذف ' + rows.length + ' محادثة نهائيًا؟\nتُمسح كل رسائلها وملاحظاتها ولا يمكن استرجاعها.')) return;
    moveRows(rows, k === 'close' ? 'closed' : 'deleted', k === 'close' ? 'أُغلقت ' + rows.length + ' محادثة' : 'حُذفت المحادثة نهائيًا', k === 'close');
    setSelecting(false);
  });

  /* ---------------------------------------------------------- channel / number menu */
  var chan = document.querySelector('.cci-chan');
  var menu = document.querySelector('.cci-menu');
  if (chan && menu) {
    function setMenu(open) {
      menu.hidden = !open;
      chan.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { var on = menu.querySelector('[aria-checked="true"]'); if (on) on.focus(); }
    }
    chan.addEventListener('click', function (e) { e.stopPropagation(); setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) {
      var item = e.target.closest('[role="menuitemradio"]');
      if (!item) return;
      e.stopPropagation();
      var group = item.hasAttribute('data-label') ? '[data-label]' : ':not([data-label])';
      menu.querySelectorAll('[role="menuitemradio"]' + group).forEach(function (b) {
        b.setAttribute('aria-checked', b === item ? 'true' : 'false');
      });
      if (item.hasAttribute('data-label')) {
        var label = item.getAttribute('data-label');
        setChannel(label);
        applyList();
      } else { setNum(item.getAttribute('data-num') || ''); applyList(); }
      setMenu(false);
      chan.focus();
    });
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('.cci-chan-wrap')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); chan.focus(); }
    });
  }

  /* ---------------------------------------------------------- the bar beside the list */
  var SIDE_KEY = 'cciSideMin';
  function sideMin() {
    var pref = null; try { pref = localStorage.getItem(SIDE_KEY); } catch (e) {}
    if (pref !== null) return pref === '1';
    var c = document.querySelector('.cci-conv'), info = c && !c.classList.contains('info-closed') && window.innerWidth >= 1280;
    return window.innerWidth < (info ? 1600 : 1360); // icons only when the thread would get narrow
  }
  function paintMin() {
    if (!side) return;
    var min = sideMin(), t = side.querySelector('.cci-side-t'), txt = min ? 'توسيع الشريط' : 'تصغير الشريط';
    side.classList.toggle('is-min', min);
    t.setAttribute('aria-expanded', min ? 'false' : 'true'); t.title = txt; t.setAttribute('aria-label', txt);
  }
  if (side && list) {
    side.querySelector('.cci-side-t').addEventListener('click', function () {
      try { localStorage.setItem(SIDE_KEY, sideMin() ? '0' : '1'); } catch (e) {}
      paintMin();
    });
    side.addEventListener('click', function (e) {
      var b = e.target.closest('[data-side-chip], [data-side-ch], [data-side-num], .cci-num-more'); if (!b) return;
      if (b.classList.contains('cci-num-more')) { numsOpen = !numsOpen; if (!numsOpen && F.num) setNum(''); buildNums(); applyList(); side.querySelector('.cci-num-more').focus(); return; }
      if (b.hasAttribute('data-side-num')) { var id = b.getAttribute('data-side-num'); setNum(F.num === id ? '' : id); applyList(); return; }
      if (b.hasAttribute('data-side-chip')) { F.chip = b.getAttribute('data-side-chip'); F.cat = ''; }
      else { var ch = b.getAttribute('data-side-ch'); setChannel(F.channel === ch ? '' : ch); } // a second click shows every channel again
      applyList();
    });
    window.addEventListener('resize', paintMin);
    paintMin();
    applyList(); // totals are read before any kept channel narrows the rows
    try {
      var kept = JSON.parse(sessionStorage.getItem('cciView') || 'null');
      if (kept) { if (CHIPS[kept[0]]) F.chip = kept[0]; if (CH_TITLE[kept[1]] && !limited()) setChannel(kept[1]); if (kept[2] && manyNums() && nums().indexOf(numById(kept[2])) !== -1) { setNum(kept[2]); buildNums(); } }
    } catch (e) {}
    sideReady = true;
    document.querySelectorAll('[data-scene]').forEach(function (b) {
      b.addEventListener('click', function () {
        scene = b.getAttribute('data-scene'); numsOpen = false;
        try { sessionStorage.setItem('cciScene', scene); } catch (e) {}
        F.chip = 'الكل'; setChannel(''); buildNums(); applyList();
        if (refreshConv) refreshConv();
      });
    });
    if (/[?&]as=/.test(location.search)) { try { sessionStorage.setItem('cciScene', scene); } catch (e) {} }
    /* Alt+1…8 a number, Alt+0 all of them */
    document.addEventListener('keydown', function (e) {
      var m = /^Digit(\d)$/.exec(e.code || '');
      if (!m || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !manyNums()) return;
      var n = m[1] === '0' ? { id: '' } : nums()[m[1] - 1]; if (!n) return;
      e.preventDefault(); if (!n.id) setChannel(''); setNum(n.id); buildNums(); applyList();
    });
    applyList();
  }

  /* ---------------------------------------------------------- row actions (options menu + quick dismiss) */
  var rmenu = document.querySelector('.cci-rmenu');
  var ltoast = document.querySelector('.cci-ltoast');
  var mrow = null, undoFn = null, ltT = null;
  function ltoastShow(text, undo) {
    if (!ltoast) return;
    ltoast.querySelector('span').textContent = text;
    ltoast.querySelector('button').hidden = !undo;
    undoFn = undo || null;
    ltoast.hidden = false;
    clearTimeout(ltT);
    ltT = setTimeout(function () { ltoast.hidden = true; undoFn = null; }, 6000);
  }
  function closeRmenu() {
    if (!rmenu || rmenu.hidden) return;
    rmenu.hidden = true;
    if (mrow) mrow.classList.remove('menu-open');
  }
  function rowIcon(row, cls, on, svg) {
    var btn = row.querySelector('[aria-label="خيارات المحادثة"]');
    var el = row.querySelector('.' + cls);
    if (on && !el && btn) { el = document.createElement('span'); el.className = cls; el.innerHTML = svg; btn.parentNode.insertBefore(el, btn); }
    if (!on && el) el.remove();
  }
  /** Move rows to another folder (closed, archived, …), with an undo unless they were deleted. */
  function moveRows(rows, folder, msg, undo) {
    var held = rows.filter(watching); // follow only: nothing that changes the conversation
    if (held.length) { rows = rows.filter(function (r) { return !watching(r); }); if (!rows.length) { ltoastShow('صلاحيتك على هذا الرقم متابعة فقط'); return; } }
    var was = rows.map(function (r) { return [r.cciFolder, r.cciIgnored]; });
    rows.forEach(function (r) { r.cciFolder = folder; });
    applyList(); rows.forEach(syncConv);
    ltoastShow(msg, undo === false ? null : function () {
      rows.forEach(function (r, i) { r.cciFolder = was[i][0]; r.cciIgnored = was[i][1]; });
      applyList(); rows.forEach(syncConv); ltoastShow('أُعيدت المحادثة إلى القائمة');
    });
  }
  function rowName(row) { var b = row.querySelector('bdi'); return b ? b.textContent : ''; }
  var WATCH_NO = ['ignore', 'undismiss', 'close', 'archive', 'delete', 'cats', 'block', 'transfer', 'snooze', 'handoff'];
  function rowAct(act, row) {
    if (watching(row) && WATCH_NO.indexOf(act) !== -1) { ltoastShow('صلاحيتك على هذا الرقم متابعة فقط'); return; }
    var vis = row.getAttribute('data-visitor');
    var ico = function (n) { var b = rmenu && rmenu.querySelector('[data-row-act="' + n + '"] svg'); return b ? b.outerHTML : ''; };
    switch (act) {
      case 'open': openRow(row); break;
      case 'ignore': moveRows([row], 'archived', 'تم تجاهل محادثة ' + rowName(row) + '. السجل محفوظ في الأرشيف.'); row.cciIgnored = true; syncConv(row); break;
      case 'undismiss': row.cciIgnored = false; moveRows([row], 'open', 'أُعيدت المحادثة إلى الوارد', false); break;
      case 'close': if (row.cciFolder === 'closed') moveRows([row], 'open', 'أعيد فتح المحادثة'); else moveRows([row], 'closed', 'أُغلقت المحادثة'); break;
      case 'archive': if (row.cciFolder === 'archived') { row.cciIgnored = false; moveRows([row], 'open', 'استُرجعت المحادثة'); } else moveRows([row], 'archived', 'نُقلت المحادثة إلى الأرشيف'); break;
      case 'delete':
        if (window.confirm('حذف محادثة ' + rowName(row) + ' نهائيًا؟\nتُمسح كل رسائلها وملاحظاتها من النظام ولا يمكن استرجاعها. تبقى الرسائل عند العميل كما هي.')) moveRows([row], 'deleted', 'حُذفت المحادثة نهائيًا', false);
        break;
      case 'pin': row.classList.toggle('is-pinned'); rowIcon(row, 'cci-rpin', row.classList.contains('is-pinned'), ico('pin'));
        applyList();
        ltoastShow(row.classList.contains('is-pinned') ? 'تم تثبيت المحادثة أعلى القائمة' : 'أُلغي تثبيت المحادثة'); break;
      case 'star': row.classList.toggle('is-starred'); rowIcon(row, 'cci-rstar', row.classList.contains('is-starred'), ico('star'));
        ltoastShow(row.classList.contains('is-starred') ? 'تم تمييز المحادثة بنجمة' : 'أُزيلت النجمة'); break;
      case 'mute': row.classList.toggle('is-muted'); rowIcon(row, 'cci-rmute', row.classList.contains('is-muted'), ico('mute'));
        ltoastShow(row.classList.contains('is-muted') ? 'كُتمت إشعارات المحادثة' : 'أُعيد تشغيل إشعارات المحادثة'); break;
      case 'cats': setTimeout(function () { PLUS.catMenu([row], row); }, 0); break;
      case 'unread':
        var on = !row.classList.contains('is-unread'); row.classList.toggle('is-unread', on);
        var badge = row.querySelector('.cci-unread'), ob = row.querySelector('[aria-label="خيارات المحادثة"]');
        if (on && !badge && ob) { badge = document.createElement('span'); badge.className = 'cci-unread'; badge.textContent = '1'; ob.parentNode.insertBefore(badge, ob); }
        if (!on && badge) badge.remove();
        paintLead(row);
        ltoastShow(on ? 'تم تمييز المحادثة كغير مقروءة' : 'تم تمييز المحادثة كمقروءة'); break;
      case 'block': ltoastShow(vis ? 'تم حظر الزائر من دردشة الموقع' : 'حُظر الرقم من الردود الآلية'); break;
      case 'transfer': openRow(row, 'transfer'); break;
      case 'snooze': openRow(row, 'snooze'); break;
      case 'handoff': openRow(row, 'handoff'); break;
    }
  }
  if (rmenu) {
    eachRow(function (row) {
      var ob = row.querySelector('[aria-label="خيارات المحادثة"]');
      if (ob) ob.setAttribute('aria-haspopup', 'menu');
      row.addEventListener('click', function (e) {
        var q = e.target.closest('.cci-rq');
        if (q) { e.stopPropagation(); rowAct(q.getAttribute('data-row-act'), row); return; }
        if (!e.target.closest('[aria-label="خيارات المحادثة"]')) return;
        e.stopPropagation();
        var reopen = rmenu.hidden || mrow !== row;
        closeRmenu(); closeL();
        if (!reopen) return;
        mrow = row; row.classList.add('menu-open');
        var vis = row.getAttribute('data-visitor');
        rmenu.querySelectorAll('.cci-rmenu-vis').forEach(function (g) { g.hidden = g.getAttribute('data-vis') !== (row.cciIgnored ? 'ignored' : row.cciFolder === 'archived' ? '' : vis); });
        rmenu.querySelectorAll('[data-on]').forEach(function (b) {
          var act = b.getAttribute('data-row-act');
          var on = act === 'close' ? row.cciFolder === 'closed' : act === 'archive' ? row.cciFolder === 'archived' : row.classList.contains(act === 'pin' ? 'is-pinned' : act === 'star' ? 'is-starred' : act === 'mute' ? 'is-muted' : 'is-unread');
          if (!b.hasAttribute('data-off')) b.setAttribute('data-off', b.querySelector('span').textContent);
          b.querySelector('span').textContent = on ? b.getAttribute('data-on') : b.getAttribute('data-off');
        });
        rmenu.classList.toggle('is-watch', watching(row));
        var snz = rmenu.querySelector('[data-row-act="snooze"]'); if (snz) snz.hidden = !!vis;
        rmenu.hidden = false;
        var r = ob.getBoundingClientRect(), w = rmenu.offsetWidth, h = rmenu.offsetHeight;
        var left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
        var top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - h - 8));
        rmenu.style.left = left + 'px'; rmenu.style.top = top + 'px';
        var first = rmenu.querySelector('button:not([hidden])'); if (first) first.focus();
      }, true);
    });
    rmenu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-row-act]'); if (!b || !mrow) return;
      e.stopPropagation();
      var row = mrow; closeRmenu(); rowAct(b.getAttribute('data-row-act'), row);
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.cci-rmenu')) closeRmenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !rmenu.hidden) { var ob = mrow && mrow.querySelector('[aria-label="خيارات المحادثة"]'); closeRmenu(); if (ob) ob.focus(); }
    });
    window.addEventListener('resize', closeRmenu);
    document.querySelectorAll('.cci-list .overflow-y-auto').forEach(function (l) { l.addEventListener('scroll', closeRmenu, { passive: true }); });
  }
  applyList();
  if (ltoast) ltoast.querySelector('button').addEventListener('click', function () { var f = undoFn; undoFn = null; ltoast.hidden = true; if (f) f(); });

  /* ========================================================== switching conversations
     Nothing reloads: each conversation is built once, kept (drafts, sent messages, reading position) and swapped in.
     The address still changes, so reload, back / forward and a copied link open the same conversation. */
  var VIEWS = window.CCI_VIEWS || {}, root = document.querySelector('.cci'), strip = document.querySelector('.cci-scene');
  var current = null, TITLE = 'المحادثات - ClickChat';
  var EN = { 'صباح الخير': 'Good morning', 'السلام عليكم': 'Peace be upon you', 'مش محتاجين': 'We do not need it' };
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function make(html) { var t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; }
  function syncConv(r) { if (r.cciConv) r.cciConv.cciFromList(); }
  function preview(r) { return r.querySelector('.truncate:not(bdi):not(:has(bdi)):not(.cci-dr)'); }
  /** A conversation with a number that is not in the list yet. */
  function addRow(name, numId) {
    var from = allRows.filter(function (r) { return r.cciWa && !r.hasAttribute('data-main') && !r.hasAttribute('data-erp-sample'); })[0], r = from.cloneNode(true);
    r.className = r.className.replace(/\b(is-\S+|has-\S+|menu-open)\b/g, ''); r.querySelectorAll('.cci-ck, .cci-x, .cci-ld, .cci-lt, .cci-rcat, .cci-unread, .cci-rstar, .cci-rpin, .cci-rmute, .cci-dr, .cci-rtags > *').forEach(function (x) { x.remove(); });
    r.querySelector('bdi').textContent = name; preview(r).textContent = ''; var ic = preview(r).previousElementSibling; if (ic) ic.remove();
    r.querySelector(':scope > span > span:first-child').innerHTML = PLUS.icon('user-round');
    r.setAttribute('data-new', ''); r.setAttribute('data-href', 'inbox__conversation.html?c=' + (allRows.length - lead));
    allRows.push(r); allRows[0].parentNode.insertBefore(r, noneEl);
    HOOKS.forEach(function (fn) { fn(r, allRows.length - 1); });
    var at = nums().map(function (n) { return n.id; }).indexOf(numId); if (at !== -1) r.cciSeq = at;
    r.cciOwner = ME; r.cciAt = Date.now(); applyList();
    return r;
  }
  /** A message was sent (or came in): the row shows it, moves up and stops counting the wait. */
  function sentOn(r, text, time, came) {
    if (came && current !== r.cciConv) { r.classList.add('is-unread'); var ub = r.querySelector('.cci-unread'), opt = r.querySelector('[aria-label="خيارات المحادثة"]'); if (ub) ub.textContent = +ub.textContent + 1; else { ub = document.createElement('span'); ub.className = 'cci-unread'; ub.textContent = '1'; opt.parentNode.insertBefore(ub, opt); } }
    var p = preview(r), d = r.querySelector('.text-\\[12px\\]');
    if (p) { p.textContent = text; var ic = p.previousElementSibling; if (ic) ic.remove(); }
    if (d) { d.textContent = time; d.removeAttribute('title'); }
    r.cciReplied = true; r.cciCame = !!came; r.cciAt = Date.now(); applyList();
  }
  function markRead(r) { r.classList.remove('is-unread'); var b = r.querySelector('.cci-unread'); if (b) b.remove(); paintLead(r); }

  /** The sample view filled with what the list knows about this row: name, number, date, last message. */
  function fill(conv, r) {
    var i = allRows.indexOf(r) - lead, name = rowName(r), web = !!r.getAttribute('data-visitor'), q = function (x) { return conv.querySelector(x); };
    var face = r.querySelector(':scope > span.relative > span:first-child'), p = preview(r), text = r.cciText, date = r.cciDate;
    var isNum = /^\+?\d+$/.test(name), phone = isNum ? name : '+966 55 214 ' + (7800 + i);
    conv.querySelectorAll('.cci-av').forEach(function (a) { var b = a.querySelector('.cci-chb'); a.innerHTML = face.innerHTML; a.appendChild(b); });
    conv.querySelectorAll('.cci-who b, .cci-id-t > b').forEach(function (b) { b.innerHTML = '<bdi>' + esc(name) + '</bdi>'; });
    q('.cci-thread').setAttribute('aria-label', name);
    if (web) {
      var msgs = conv.querySelectorAll('.cci-scroll .cci-msg.in .cci-bub'), last = msgs[msgs.length - 1];
      last.firstChild.textContent = text;
      return;
    }
    conv.querySelectorAll('.cci-id .ph bdi, .cci-chl bdi').forEach(function (b) { b.textContent = phone; });
    conv.querySelectorAll('.cci-chl')[1].remove();
    q('.cci-links .danger span').textContent = 'حظر ' + name;
    var old = r.cciOld, clock = /\d:\d/.test(date), day = clock ? 'اليوم' : date, at = clock ? date : '4:20 م', hm = /(\d+):(\d+)(.*)/.exec(at), min = Math.max(0, hm[2] - 4), ago = hm[1] + ':' + (min < 10 ? '0' : '') + min + hm[3];
    var mine = !r.cciWaits, full = /\d/.test(day) ? day + ' 2026' : day, count = mine ? 2 : 3;
    conv.querySelectorAll('.cci-info .cci-kv').forEach(function (k) {
      var v = k.lastElementChild, key = k.firstElementChild.textContent;
      if (key === 'عميل منذ' || key === 'تاريخ البدء') v.textContent = full;
      else if (key === 'الرسائل') v.textContent = count;
      else if (key === 'رقم المحادثة') v.textContent = '#' + (1020 - i);
      else if (key === 'تقييم العميل' || key === 'الفرصة') v.innerHTML = '<span class="cci-none">لم يُحدد بعد</span>';
    });
    conv.querySelectorAll('[data-utags] .cci-tag:not(.add), .cci-cnotes > *').forEach(function (x) { x.remove(); });
    var recs = conv.querySelectorAll('.cci-rec-c'); recs[1].remove();
    recs[0].querySelector('small').firstChild.textContent = full; recs[0].querySelector('b').textContent = text || 'رسالة';
    var sum = q('[data-sec="summary"] .cci-sec-b');
    sum.innerHTML = '<p class="cci-p">' + (mine ? 'آخر رسالة من فريقك، ولم يرد العميل بعدها.' : 'آخر رسالة من العميل، وما زالت بانتظار الرد.') + '</p><p class="cci-p"><b>الخطوة التالية:</b> ' +
      (mine ? 'المتابعة مع العميل عند الحاجة.' : old ? 'الرد بقالب معتمد، فقد انتهت نافذة الـ 24 ساعة.' : 'الرد على العميل.') + '</p>';
    q('[data-ip="media"]').innerHTML = '<div class="cci-sec-b"><p class="cci-p cci-none">لا توجد وسائط بعد</p></div>';
    var mc = q('[data-itab="media"] small'); if (mc) mc.remove();
    /* the thread */
    var sc = q('.cci-scroll'), voice = q('.cci-scroll .cci-voice').closest('.cci-msg'), tick = (q('.cci-meta .read') || {}).outerHTML || '', note = q('.cci-scroll > .cci-sys').outerHTML;
    var latin = /^[\x00-\u024F\u2018-\u201F]*[A-Za-z]/.test(text), failed = r.cciFailed;
    function m(side, first, body, time, bad) {
      return '<div class="cci-msg ' + side + (first ? ' first' : '') + (bad ? ' failed' : '') + '"><div class="cci-bub">' + body + '<span class="cci-meta">' + time +
        (bad ? '<span class="cci-fail">لم تُرسل</span><button type="button" class="cci-retry">إعادة المحاولة</button>' : side === 'out' ? tick : '') + '</span></div></div>';
    }
    var body = text ? esc(text).replace(/\n\s*\n/g, '\n').replace(/\*([^*\n]+)\*/g, '<b>$1</b>') : '<span class="cci-none">رسالة من نوع لا يمكن عرضه هنا</span>';
    var isVoice = text === 'رسالة صوتية', bot = '<span class="cci-from bot">روبوت الدردشة</span>';
    if (r.hasAttribute('data-new')) { sc.innerHTML = note + '<div class="cci-day">اليوم</div>'; return; }
    sc.innerHTML = note + '<div class="cci-day">' + day + '</div>' +
      m('in', true, latin ? 'Hello' : 'السلام عليكم ورحمة الله', ago) +
      (mine ? '' : m('out', true, bot + (latin ? 'Hello, how can we help you?' : 'وعليكم السلام، أهلاً بك في كليك آند مور. كيف يمكنني خدمتك؟'), ago)) +
      (isVoice ? '' : m(mine ? 'out' : 'in', true, (mine && !failed ? bot : '') + body, at, failed));
    if (isVoice) {
      voice.classList.add('first');
      var vav = voice.querySelector('.cci-vav'); if (vav) vav.firstChild.textContent = face.textContent;
      if (mine) { voice.classList.remove('in'); voice.classList.add('out'); }
      voice.querySelector('.cci-meta').firstChild.textContent = at; sc.appendChild(voice);
    }
    if (r.hasAttribute('data-erp-sample')) PLUS.sample(conv, m);
  }

  function show(el) {
    var old = document.querySelector('.cci-conv') || (document.querySelector('.cci-empty') || {}).parentNode;
    if (old && old.parentNode && old.classList.contains('cci-conv') === false) old = old.parentNode;
    if (!old || old === el) return;
    if (old.cciLeave) old.cciLeave();
    document.querySelectorAll('audio, video').forEach(function (m) { m.pause(); });
    old.replaceWith(el);
  }
  function setActive(r) {
    allRows.forEach(function (o) { o.classList.toggle('is-active', o === r); if (o === r) o.setAttribute('aria-current', 'page'); else o.removeAttribute('aria-current'); if (o !== r) o.cciKeep = ''; });
  }
  function address(url, push) { if (push) { try { history.pushState(null, '', url); } catch (e) {} } } // file:// pages may not change their address
  /** Show a row's conversation. act: 'transfer' | 'snooze' | 'handoff' | a state to start in. */
  function openRow(r, act, fromHistory) {
    var kind = r.getAttribute('data-visitor') ? 'web' : 'wa', fresh = !r.cciConv;
    if (!VIEWS[kind]) { window.location.href = r.getAttribute('data-href'); return; }
    if (rmenu) closeRmenu();
    setActive(r);
    if (r.classList.contains('is-unread')) { r.cciKeep = F.chip; markRead(r); }
    if (fresh) {
      r.cciConv = make(VIEWS[kind]);
      if (!r.hasAttribute('data-main') && r.getAttribute('data-visitor') !== 'online') fill(r.cciConv, r);
    }
    var was = current; current = r.cciConv;
    if (was !== current) {
      show(current);
      if (fresh) initConv(current, r, act);
      paintPick();
      address(r.getAttribute('data-href'), !fromHistory);
      document.title = rowName(r) + ' · ' + TITLE;
      current.classList.remove('cci-in'); void current.offsetWidth; current.classList.add('cci-in');
    }
    root.classList.add('cci-page');
    current.cciShown(act);
    applyList();
    if (fromHistory) r.scrollIntoView({ block: 'nearest' });
    if (window.innerWidth < 900) { var back = current.querySelector('.cci-back'); if (back && back.offsetParent) back.focus({ preventScroll: true }); }
  }
  /** Back to the list with no conversation open. */
  var homeEl = null;
  function openHome(fromHistory) {
    if (!VIEWS.home) { window.location.href = 'inbox.html'; return; }
    var left = allRows.filter(function (r) { return r.cciConv === current; })[0];
    show(homeEl = homeEl || make(VIEWS.home));
    current = null; setActive(null); paintPick(); applyList(); paintMin();
    root.classList.remove('cci-page');
    address('inbox.html', !fromHistory); document.title = TITLE;
    if (left && !fromHistory) left.focus({ preventScroll: true });
  }
  function paintPick() {
    if (!strip) return;
    var old = strip.querySelector('.cci-scene-st'); if (old) old.remove();
    if (current && current.cciPick) strip.appendChild(current.cciPick);
  }
  /** The row an address points to: ?c=7, the visitor page (#left: the one who left) or the main sample. */
  function rowAt(url) {
    var u = new URL(url, location.href), file = u.pathname.split('/').pop(), c = (u.searchParams.get('c') || '').replace(/\W/g, ''), one = function (x) { return allRows.filter(function (r) { return r.matches(x); })[0]; };
    if (file === 'inbox__webchat.html') return one(u.hash === '#left' ? '[data-visitor="left"]' : '[data-visitor="online"]');
    if (file !== 'inbox__conversation.html') return null;
    return (c && one('[data-href$="?c=' + c + '"]')) || one('[data-main]');
  }
  function isHome(url) { return new URL(url, location.href).pathname.split('/').pop() === 'inbox.html'; }
  /* links between the inbox's own pages switch in place too */
  if (root) root.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank') return;
    var r = rowAt(a.href);
    if (!r && !isHome(a.href)) return;
    e.preventDefault();
    if (r) openRow(r); else openHome();
  });
  window.addEventListener('popstate', function () {
    var r = rowAt(location.href);
    if (r) openRow(r, null, true); else if (isHome(location.href)) openHome(true);
  });
  refreshConv = function () { if (current) current.cciRefresh(); };
  eachRow(function (r) { // read once, before replies change the row
    var p = preview(r), d = r.querySelector('.text-\\[12px\\]');
    r.cciText = p ? p.textContent.trim() : ''; r.cciDate = d ? d.textContent : ''; r.cciOld = r.hasAttribute('data-new') || !/\d:\d|أمس/.test(r.cciDate);
    r.cciWaits = rtags(r).indexOf('منذ') !== -1; r.cciFailed = !!r.querySelector('[aria-label="فشل الإرسال"]');
  });

  var first = document.querySelector('.cci-conv');
  if (first) {
    var startRow = rowAt(location.href) || allRows.filter(function (r) { return r.classList.contains('is-active'); })[0], hash = location.hash.slice(1);
    if (startRow && startRow.classList.contains('is-active')) { // the page already holds this conversation
      current = startRow.cciConv = first;
      initConv(first, startRow, hash); paintPick(); first.cciShown(hash);
    } else if (startRow) openRow(startRow, hash, true);
  }
  document.documentElement.classList.remove('cci-wait');

  /* ========================================================== one conversation */
  function initConv(conv, row, start) {
  function onDoc(type, fn, opt) { document.addEventListener(type, function (e) { if (conv.isConnected) fn.call(this, e); }, opt); }

  /* ---------------------------------------------------------- details panel */
  var wide = window.matchMedia('(min-width: 1280px)');
  var KEY = 'cciInfoClosed';
  var toggles = conv.querySelectorAll('[data-cci-info]');

  function infoShown() {
    return wide.matches ? !conv.classList.contains('info-closed') : conv.classList.contains('info-open');
  }
  function sync() {
    toggles.forEach(function (t) {
      t.setAttribute('aria-expanded', infoShown() ? 'true' : 'false');
      if (t.classList.contains('cci-ib')) t.classList.toggle('on', infoShown());
    });
    paintMin();
  }
  function infoTab(k) {
    conv.querySelectorAll('[data-itab]').forEach(function (b) { var on = b.getAttribute('data-itab') === k; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    conv.querySelectorAll('[data-ip]').forEach(function (p) { p.hidden = p.getAttribute('data-ip') !== k; });
    var i = conv.querySelector('.cci-info'); if (i) i.scrollTop = 0;
  }
  conv.querySelectorAll('[data-itab]').forEach(function (b, i, all) {
    b.addEventListener('click', function () { infoTab(b.getAttribute('data-itab')); });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!d) return;
      if (document.documentElement.dir === 'ltr') d = -d;
      var n = all[(i + d + all.length) % all.length]; infoTab(n.getAttribute('data-itab')); n.focus();
    });
  });
  function setInfo(show) {
    if (wide.matches) {
      conv.classList.toggle('info-closed', !show);
      try { localStorage.setItem(KEY, show ? '0' : '1'); } catch (e) {}
    } else {
      conv.classList.toggle('info-open', show);
    }
    sync();
  }
  function infoPref() { try { conv.classList.toggle('info-closed', localStorage.getItem(KEY) !== '0'); } catch (e) {} }
  infoPref();
  toggles.forEach(function (t) {
    t.addEventListener('click', function () {
      var mode = t.getAttribute('data-cci-info');
      setInfo(mode === 'close' ? false : !infoShown());
    });
  });
  var scrim = conv.querySelector('.cci-scrim');
  if (scrim) scrim.addEventListener('click', function () { setInfo(false); });
  onDoc('keydown', function (e) {
    if (e.key === 'Escape' && conv.classList.contains('info-open')) setInfo(false);
  });
  wide.addEventListener('change', function () {
    if (!conv.isConnected) return;
    conv.classList.remove('info-open');
    sync();
  });
  sync();

  /* ---------------------------------------------------------- composer */
  var box = conv.querySelector('.cci-cbox');
  var ta = box && box.querySelector('textarea');
  var tabs = box ? box.querySelectorAll('.cci-tab') : [];
  var send = box && box.querySelector('.cci-send');

  function grow() {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
    box.classList.toggle('has-text', ta.value.trim() !== '');
    var voiceOk = conv.getAttribute('data-kind') !== 'web';
    send.setAttribute('aria-label', ta.value.trim() ? (box.classList.contains('is-note') ? 'حفظ الملاحظة' : 'إرسال') : (voiceOk ? 'تسجيل رسالة صوتية' : 'إرسال'));
  }
  if (ta) {
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (conv.cciQrOpen && conv.cciQrOpen()) return; // Enter picks the highlighted quick reply
        if (conv.cciSendText) conv.cciSendText();
      }
    });
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var note = tab.getAttribute('data-mode') === 'note';
        tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
        box.classList.toggle('is-note', note);
        ta.placeholder = note ? 'ملاحظة داخلية، العميل لا يراها' : 'اكتب رسالة أو / للردود السريعة';
        ta.focus();
        grow();
      });
    });
    grow();
  }

  /* ---------------------------------------------------------- voice notes
     One <audio> per note, created on first play (nothing downloads before that). */
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  var SPEEDS = [1, 1.5, 2];
  conv.querySelectorAll('.cci-voice').forEach(function (v) {
    var btn = v.querySelector('.cci-play');
    var wave = v.querySelector('.cci-wave');
    var bars = wave.querySelectorAll('i');
    var time = v.querySelector('time');
    var speed = v.querySelector('.cci-speed');
    var total = time.textContent;
    var audio = null, rate = 0;

    function paint() {
      var p = audio && audio.duration ? audio.currentTime / audio.duration : 0;
      var n = Math.round(p * bars.length);
      bars.forEach(function (b, i) { b.classList.toggle('on', i < n); });
      wave.setAttribute('aria-valuenow', Math.round(p * 100));
      time.textContent = audio && (audio.currentTime > 0) ? fmt(audio.currentTime) : total;
    }
    function ensure() {
      if (audio) return audio;
      audio = new Audio(v.getAttribute('data-src'));
      audio.playbackRate = SPEEDS[rate];
      (conv.cciQuiet = conv.cciQuiet || []).push(audio);
      audio.addEventListener('timeupdate', paint);
      audio.addEventListener('play', function () { v.classList.add('is-playing'); btn.setAttribute('aria-label', 'إيقاف مؤقت'); });
      audio.addEventListener('pause', function () { v.classList.remove('is-playing'); btn.setAttribute('aria-label', 'تشغيل الرسالة الصوتية'); });
      audio.addEventListener('ended', function () { audio.currentTime = 0; paint(); });
      return audio;
    }
    v.cciToggle = function () {
      var a = ensure();
      if (a.paused) {
        document.querySelectorAll('audio, video').forEach(function (m) { if (m !== a) m.pause(); });
        a.play().catch(function () {});
      } else a.pause();
    };
    btn.addEventListener('click', v.cciToggle);
    function seekTo(p) {
      var a = ensure();
      function go() { a.currentTime = p * a.duration; paint(); }
      if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
    }
    wave.addEventListener('click', function (e) {
      var r = wave.getBoundingClientRect();
      var rtl = getComputedStyle(wave).direction === 'rtl';
      seekTo(Math.max(0, Math.min(1, (rtl ? r.right - e.clientX : e.clientX - r.left) / r.width)));
    });
    wave.addEventListener('keydown', function (e) {
      var a = ensure();
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); v.cciToggle(); return; }
      var step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (!step || !a.duration) return;
      e.preventDefault();
      if (getComputedStyle(wave).direction !== 'rtl') step = -step;
      a.currentTime = Math.max(0, Math.min(a.duration, a.currentTime + step * 2));
      paint();
    });
    speed.addEventListener('click', function () {
      rate = (rate + 1) % SPEEDS.length;
      speed.textContent = SPEEDS[rate] + '×';
      if (audio) audio.playbackRate = SPEEDS[rate];
    });
    var trb = v.querySelector('.cci-trb');
    var tr = v.parentNode.querySelector('.cci-tr');
    if (trb && tr) trb.addEventListener('click', function () {
      tr.hidden = !tr.hidden;
      trb.setAttribute('aria-expanded', tr.hidden ? 'false' : 'true');
    });
  });
  conv.querySelectorAll('[data-play-voice]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = conv.querySelector('.cci-voice');
      if (!v) return;
      v.scrollIntoView({ block: 'center', behavior: 'smooth' });
      v.cciToggle();
    });
  });

  /* ---------------------------------------------------------- media viewer */
  var lb = conv.querySelector('.cci-lb');
  if (lb) {
    var items = [];
    conv.querySelectorAll('.cci-scroll [data-media]').forEach(function (el) {
      var i = +el.getAttribute('data-media');
      if (items[i]) return;
      var vid = el.classList.contains('cci-vid');
      var msg = el.closest('.cci-msg');
      items[i] = {
        type: vid ? 'video' : 'image',
        src: vid ? 'assets/media/tour.mp4' : el.querySelector('img').getAttribute('src'),
        poster: el.querySelector('img').getAttribute('src'),
        cap: (msg.querySelector('.cci-cap') || {}).textContent || '',
        who: msg.classList.contains('out') ? 'أنت' : (conv.querySelector('.cci-who b') || {}).textContent,
        time: (msg.querySelector('.cci-meta') || {}).textContent || ''
      };
    });
    var img = lb.querySelector('figure img');
    var video = lb.querySelector('figure video');
    var cap = lb.querySelector('figcaption');
    var thumbs = lb.querySelectorAll('.cci-lb-t');
    var dl = lb.querySelector('[data-lb="download"]');
    var cur = 0, opener = null;

    function show(i) {
      cur = (i + items.length) % items.length;
      var it = items[cur];
      video.pause();
      img.hidden = it.type !== 'image';
      video.hidden = it.type !== 'video';
      if (it.type === 'image') { img.src = it.src; img.alt = it.cap; video.removeAttribute('src'); }
      else { video.poster = it.poster; video.src = it.src; video.play().catch(function () {}); }
      cap.textContent = it.cap;
      lb.querySelector('.cci-lb-who b').textContent = it.who;
      lb.querySelector('.cci-lb-who small').textContent = it.time;
      lb.querySelector('.cci-lb-n').textContent = (cur + 1) + ' / ' + items.length;
      dl.href = it.src;
      thumbs.forEach(function (t, k) { t.setAttribute('aria-current', k === cur ? 'true' : 'false'); });
    }
    function open(i, from) {
      opener = from || null;
      lb.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      document.querySelectorAll('.cci-voice audio, audio').forEach(function (m) { m.pause(); });
      show(i);
      lb.querySelector('[data-lb="close"]').focus();
    }
    function close() {
      video.pause();
      lb.hidden = true;
      document.documentElement.style.overflow = '';
      if (opener) opener.focus();
    }
    conv.addEventListener('click', function (e) {
      var t = e.target.closest('[data-media]');
      if (!t) return;
      if (t.classList.contains('cci-lb-t')) { show(+t.getAttribute('data-media')); return; }
      open(+t.getAttribute('data-media'), t);
    });
    lb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lb]');
      var act = b && b.getAttribute('data-lb');
      if (act === 'close' || e.target === lb.querySelector('.cci-lb-stage')) close();
      else if (act === 'prev') show(cur - 1);
      else if (act === 'next') show(cur + 1);
    });
    onDoc('keydown', function (e) {
      if (lb.hidden) return;
      var rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowLeft') show(cur + (rtl ? 1 : -1));
      else if (e.key === 'ArrowRight') show(cur + (rtl ? -1 : 1));
      else if (e.key === 'Tab') { // keep focus inside the viewer
        var f = lb.querySelectorAll('button:not([hidden]), a[href], video:not([hidden])');
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }, true);
  }

  /* ---------------------------------------------------------- attach menu */
  var att = conv.querySelector('.cci-att');
  var attMenu = conv.querySelector('.cci-att-menu');
  if (att && attMenu) {
    function setAtt(open) { attMenu.hidden = !open; att.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) attMenu.querySelector('button').focus(); }
    att.addEventListener('click', function (e) { e.stopPropagation(); setAtt(attMenu.hidden); });
    attMenu.addEventListener('click', function () { setAtt(false); att.focus(); });
    onDoc('click', function (e) { if (!attMenu.hidden && !e.target.closest('.cci-att-wrap')) setAtt(false); });
    onDoc('keydown', function (e) { if (e.key === 'Escape' && !attMenu.hidden) { setAtt(false); att.focus(); } });
  }

  /* ---------------------------------------------------------- voice recording (demo: no microphone access) */
  var rec = conv.querySelector('.cci-rec');
  if (rec && send && box) {
    var recWave = rec.querySelector('.cci-rec-wave');
    var recTime = rec.querySelector('time');
    var timer = null, secs = 0;
    function stopRec() {
      clearInterval(timer); timer = null;
      box.classList.remove('is-rec'); rec.classList.remove('paused'); rec.hidden = true;
      ta.focus();
    }
    send.addEventListener('click', function () {
      if (ta.value.trim()) { if (conv.cciSendText) conv.cciSendText(); return; }
      if (box.classList.contains('is-note') || conv.getAttribute('data-kind') === 'web') return;
      box.classList.add('is-rec'); rec.hidden = false; secs = 0;
      recWave.innerHTML = ''; recTime.textContent = '0:00';
      var tick = 0;
      timer = setInterval(function () {
        if (rec.classList.contains('paused')) return;
        var bar = document.createElement('i');
        bar.style.height = (20 + Math.round(Math.random() * 80)) + '%';
        recWave.appendChild(bar);
        if (recWave.children.length > 80) recWave.removeChild(recWave.firstChild);
        if (++tick % 8 === 0) recTime.textContent = fmt(++secs);
      }, 125);
      rec.querySelector('.cci-rec-send').focus();
    });
    rec.querySelector('.cci-rec-x').addEventListener('click', stopRec);
    rec.querySelector('.cci-rec-p').addEventListener('click', function () {
      var p = rec.classList.toggle('paused');
      rec.querySelector('.cci-rec-dot').classList.toggle('paused', p);
      rec.querySelector('small').textContent = p ? 'التسجيل متوقف مؤقتاً' : 'جاري التسجيل…';
      this.setAttribute('aria-label', p ? 'استكمال' : 'إيقاف مؤقت'); this.title = p ? 'استكمال' : 'إيقاف مؤقت';
    });
    rec.querySelector('.cci-rec-send').addEventListener('click', function () {
      var t = recTime.textContent;
      stopRec();
      if (conv.cciAppend) conv.cciAppend('out', '<span class="cci-sentvoice">' + (window.CCI_ICONS ? '' : '') + '🎤 رسالة صوتية · ' + t + '</span>');
    });
  }

  /* ========================================================== conversation options
     Popovers (data-pop), dialogs (data-open / data-modal), toasts (data-toast), message actions,
     search in chat, quick replies, emoji, AI suggestion, website-visitor states + WhatsApp handoff. */
  var web = conv.getAttribute('data-kind') === 'web';
  var state = conv.getAttribute('data-st'), before = null, blocked = false;
  var scroll = conv.querySelector('.cci-scroll');
  var toastEl = conv.querySelector('.cci-toast');
  var toastT = null;
  function toast(text, undo) {
    if (!toastEl) return;
    toastEl.textContent = text;
    if (undo) {
      var u = document.createElement('button'); u.type = 'button'; u.textContent = 'تراجع';
      u.addEventListener('click', function () { toastEl.hidden = true; undo(); });
      toastEl.appendChild(u);
    }
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.hidden = true; }, undo ? 6000 : 2600);
  }
  function now() { var d = new Date(), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return (h % 12 || 12) + ':' + m + (h < 12 ? ' ص' : ' م'); }
  function toBottom() { scroll.scrollTo({ top: scroll.scrollHeight, behavior: 'smooth' }); }
  var tickSvg = (conv.querySelector('.cci-meta .read') || { outerHTML: '' }).outerHTML;

  /* append a message (or a system line) at the end of the thread */
  function append(side, html, opts) {
    opts = opts || {};
    var typing = scroll.querySelector('.cci-typing');
    var el = document.createElement('div');
    if (side === 'sys') {
      el.className = 'cci-sys event';
      el.innerHTML = html;
    } else if (side === 'note') {
      el.className = 'cci-note';
      el.innerHTML = '<header>ملاحظة داخلية · أنت<span>' + now() + '</span></header>' + html;
    } else {
      el.className = 'cci-msg ' + side + (opts.media ? ' media' : '');
      el.innerHTML = '<div class="cci-bub">' + html + '<span class="cci-meta">' + now() + (side === 'out' ? tickSvg : '') + '</span></div>';
    }
    scroll.insertBefore(el, typing && !typing.hidden ? typing : null);
    if (side === 'out') sentOn(row, msgText(el), now());
    else if (side === 'in') sentOn(row, msgText(el), now(), true);
    if (side === 'out') {
      var mt = el.querySelector('.cci-meta'), mark = function (h) { var t = mt.querySelector('.cci-tk'); if (!t) { t = document.createElement('span'); t.className = 'cci-tk'; mt.textContent = mt.firstChild.textContent; mt.appendChild(t); } t.innerHTML = h; };
      mark(PLUS.icon('check')); setTimeout(function () { mark(PLUS.icon('check-check')); }, 700); setTimeout(function () { mark(tickSvg); }, 2000);
    }
    addTools(el);
    if (conv.cciHint) conv.cciHint();
    toBottom();
    return el;
  }
  conv.cciAppend = append;

  /* ---------------------------------------------------------- popovers */
  var openPop = null;
  function closePop() {
    if (!openPop) return;
    openPop.pop.hidden = true;
    openPop.btn.setAttribute('aria-expanded', 'false');
    openPop = null;
  }
  conv.querySelectorAll('[data-pop]').forEach(function (btn) {
    var pop = btn.parentNode.querySelector('[data-pop-id="' + btn.getAttribute('data-pop') + '"]');
    if (!pop) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var was = openPop && openPop.pop === pop;
      closePop();
      if (was) return;
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      openPop = { btn: btn, pop: pop };
      var f = pop.querySelector('input[type="search"], [aria-checked="true"], button');
      if (f) f.focus();
    });
  });
  conv.querySelectorAll('[data-pop-proxy]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var t = conv.querySelector('[data-pop="' + b.getAttribute('data-pop-proxy') + '"]');
      if (!t) return;
      closePop(); hideMenu();
      t.click();
    });
  });
  onDoc('click', function (e) {
    if (openPop && !openPop.pop.contains(e.target)) closePop();
  });

  /* radio menus: who replies */
  conv.querySelectorAll('.cci-pop [role="menuitemradio"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var pop = b.closest('.cci-pop');
      pop.querySelectorAll('[role="menuitemradio"]').forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); });
      var label = b.getAttribute('data-label');
      var pill = conv.querySelector('[data-pop="' + pop.getAttribute('data-pop-id') + '"] .cci-pl');
      if (pill) pill.textContent = label;
      var who = conv.querySelector('.cci-who-v');
      if (who) who.textContent = label === 'يرد موظف' ? 'موظف' : label;
      append('sys', '<span>' + (label === 'يرد موظف' ? 'أصبحت المحادثة مع موظف، وتوقفت الردود الآلية' : label === 'المساعد الذكي' ? 'سيبدأ المساعد الذكي الرد من الرسالة التالية' : 'توقفت الردود الآلية في هذه المحادثة') + '</span>');
      closePop();
    });
  });

  /* transfer */
  var trPop = conv.querySelector('[data-pop-id="transfer"]');
  if (trPop) {
    var trSearch = trPop.querySelector('input[type="search"]');
    trSearch.addEventListener('input', function () {
      var q = trSearch.value.trim();
      trPop.querySelectorAll('[data-transfer]').forEach(function (b) { b.hidden = q && b.textContent.indexOf(q) === -1; });
    });
    trPop.querySelectorAll('[data-transfer]').forEach(function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute('data-transfer');
        var note = trPop.querySelector('.cci-pnote').value.trim();
        setOwner(name, b.getAttribute('data-initials'));
        row.cciOwner = name; applyList();
        if (!web && (name ? state === 'unassigned' : state !== 'expired')) { setState(name ? 'open' : 'unassigned'); if (name) setOwner(name, b.getAttribute('data-initials')); }
        append('sys', '<span>' + (name ? 'حُوّلت المحادثة إلى ' + esc(name) + (note ? ' · «' + esc(note) + '»' : '') : 'أُلغي إسناد المحادثة') + '</span>');
        toast(name ? 'تم التحويل' : 'أُلغي الإسناد'); 
        trPop.querySelector('.cci-pnote').value = '';
        closePop();
      });
    });
  }

  /* snooze */
  function snooze(when) {
    var why = conv.querySelector('.cci-snz-why'), reason = why ? why.value.trim() : '';
    conv.querySelectorAll('.cci-snz-t').forEach(function (t) { t.textContent = when + (reason ? ' · ' + reason : ''); });
    if (why) why.value = '';
    closePop();
    setState('snoozed'); folder('snoozed');
    append('sys', '<span>أُجّلت المحادثة حتى ' + esc(when) + ' بواسطة ' + ME + '</span>');
    toast('أُجلت المحادثة');
  }
  conv.querySelectorAll('[data-act="unsnooze"]').forEach(function (b) { b.addEventListener('click', function () { setState('open'); folder('open'); toast('رجعت المحادثة للمفتوحة'); }); });
  conv.querySelectorAll('[data-snooze]').forEach(function (b) {
    b.addEventListener('click', function () {
      snooze(b.getAttribute('data-snooze'));
    });
  });
  var dt = conv.querySelector('.cci-pdate input');
  if (dt) dt.addEventListener('change', function () {
    if (!dt.value) return;
    var d = new Date(dt.value);
    var when = d.toLocaleString('ar-SA-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    snooze(when);
  });

  /* close / reopen / archive / block */
  function folder(f) { row.cciFolder = f; applyList(); }
  function openState() { return web ? (before && before !== 'closed' ? before : 'online') : home; }
  function reopenNow() { setState(openState()); folder('open'); toast('أعيد فتح المحادثة'); }
  conv.querySelectorAll('[data-act="close"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closePop();
      if (state === 'closed') { reopenNow(); return; }
      setState('closed'); folder('closed');
      toast('أُغلقت المحادثة', reopenNow);
    });
  });
  conv.querySelectorAll('[data-act="archive"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closePop(); setState('closed'); folder('archived');
      conv.querySelector('.cci-done-t').textContent = 'محادثة مؤرشفة';
      toast('نُقلت المحادثة إلى الأرشيف', reopenNow);
    });
  });
  conv.querySelectorAll('[data-act="reopen"]').forEach(function (b) { b.addEventListener('click', function () { closePop(); reopenNow(); ta.focus(); }); });
  conv.querySelectorAll('[data-act="reopen-tpl"]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openModal('template', true); }); });
  function setBlocked(on) {
    blocked = on;
    conv.querySelectorAll('[data-blocked]').forEach(function (x) { x.hidden = !on; });
    conv.querySelectorAll('[data-act="block"] span').forEach(function (x) {
      if (!x.cciOff) x.cciOff = x.textContent;
      x.textContent = on ? 'إلغاء ' + x.cciOff : x.cciOff;
    });
  }
  conv.querySelectorAll('[data-act="block"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closePop();
      setBlocked(!blocked);
      if (state === 'blocked' && !blocked) setState('open');
      toast(web ? (blocked ? 'تم حظر الزائر: لا رسائل ولا مكالمات من الموقع.' : 'يستطيع الزائر الكتابة والاتصال من جديد.') : (blocked ? 'حُظر الرقم من الردود الآلية' : 'أُلغي حظر الرقم'));
    });
  });
  conv.querySelectorAll('[data-act="copylink"]').forEach(function (b) {
    b.addEventListener('click', function () { closePop(); try { navigator.clipboard.writeText(location.href.split('#')[0]); } catch (x) {} toast('تم نسخ الرابط'); });
  });
  conv.querySelectorAll('[data-act="copyphone"]').forEach(function (b) {
    b.addEventListener('click', function () { try { navigator.clipboard.writeText(b.parentNode.textContent.replace(/\s/g, '')); } catch (x) {} toast('تم نسخ الرقم'); });
  });
  conv.querySelectorAll('[data-act="pdf"]').forEach(function (b) { b.addEventListener('click', function () { closePop(); toast('يُفتح نص المحادثة في نافذة جديدة لحفظه PDF (للعرض فقط)'); }); });
  conv.querySelectorAll('[data-info-open]').forEach(function (b) { b.addEventListener('click', function () { closePop(); infoTab('cust'); setInfo(true); }); });

  /* ---------------------------------------------------------- the customer: tags and notes in the details panel */
  var utags = conv.querySelector('[data-utags]');
  if (utags) utags.addEventListener('click', function (e) {
    var rm = e.target.closest('[data-utag-rm]');
    if (rm) { rm.closest('.cci-tag').remove(); return; }
    var add = e.target.closest('[data-utag-add]');
    if (!add || utags.querySelector('input')) return;
    var inp = document.createElement('input');
    inp.className = 'cci-input'; inp.maxLength = 64; inp.placeholder = 'اكتب الوسم ثم Enter'; inp.setAttribute('aria-label', 'إضافة وسم');
    utags.appendChild(inp); inp.focus();
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); inp.remove(); add.focus(); return; }
      if (ev.key !== 'Enter' || ev.isComposing) return;
      ev.preventDefault();
      var name = inp.value.trim(); if (!name) return;
      var t = document.createElement('span'); t.className = 'cci-tag'; t.style.cssText = 'background:#EAF1FF;color:#2554C7';
      t.innerHTML = esc(name) + '<button type="button" data-utag-rm aria-label="إزالة ' + esc(name) + '">✕</button>';
      utags.insertBefore(t, add); inp.remove(); add.focus();
    });
  });
  var cnote = conv.querySelector('.cci-cnote'), cadd = conv.querySelector('[data-act="cnote"]');
  if (cnote && cadd) {
    cnote.addEventListener('input', function () { cadd.disabled = !cnote.value.trim(); });
    cnote.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) cadd.click(); });
    cadd.addEventListener('click', function () {
      var n = document.createElement('div'); n.className = 'cci-note';
      n.innerHTML = '<header><b>' + ME + '</b> · ' + now() + '<button type="button" data-cnote-rm aria-label="حذف">✕</button></header>' + esc(cnote.value.trim());
      conv.querySelector('.cci-cnotes').prepend(n);
      cnote.value = ''; cadd.disabled = true;
    });
    conv.querySelector('.cci-cnotes').addEventListener('click', function (e) { var b = e.target.closest('[data-cnote-rm]'); if (b) b.closest('.cci-note').remove(); });
  }

  /* generic: data-toast, data-flip (toggle a menu label) */
  conv.addEventListener('click', function (e) {
    var t = e.target.closest('[data-toast]');
    if (t) {
      var flip = t.getAttribute('data-flip');
      if (flip) {
        var parts = flip.split('|'), lab = t.querySelector('span');
        var on = lab.firstChild.textContent === parts[1];
        lab.firstChild.textContent = on ? parts[0] : parts[1];
        toast(on ? t.getAttribute('data-toast') : 'أُلغي');
      } else toast(t.getAttribute('data-toast'));
      if (t.closest('.cci-pop')) closePop();
    }
  });

  /* ---------------------------------------------------------- dialogs */
  var lastFocus = null;
  function openModal(key, reopening) {
    var m = conv.querySelector('[data-modal="' + key + '"]');
    if (!m) return;
    closePop();
    closeAtt();
    lastFocus = document.activeElement;
    m.hidden = false;
    if (key === 'template') { // the same picker sends a template, or reopens a closed conversation with one
      renderTpl();
      m.cciReopen = !!reopening;
      m.querySelector('header b').textContent = reopening ? 'إعادة فتح المحادثة بقالب' : 'إرسال قالب معتمد';
      m.querySelector('.cci-dlg > footer .cci-hint').textContent = reopening ? 'تُعاد المحادثة مفتوحة وتُسند لك بعد قبول القالب.' : 'بعد انتهاء نافذة الـ 24 ساعة، القالب المعتمد هو الطريقة الوحيدة للتواصل.';
      m.querySelector('[data-send="template"]').lastChild.textContent = reopening ? 'إعادة الفتح وإرسال القالب' : 'إرسال القالب';
    }
    var f = m.querySelector('input[type="search"], input:checked, input, button.cci-btn:not(.ghost)');
    if (f) f.focus();
  }
  function closeModal(m) { m.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  conv.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) { e.stopPropagation(); openModal(o.getAttribute('data-open')); return; }
    var c = e.target.closest('[data-close]');
    if (c) { closeModal(c.closest('.cci-modal')); return; }
    if (e.target.classList && e.target.classList.contains('cci-modal')) closeModal(e.target);
  });
  onDoc('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var m = conv.querySelector('.cci-modal:not([hidden])');
    if (m) { closeModal(m); return; }
    if (openPop) { var b = openPop.btn; closePop(); b.focus(); }
    hideMenu();
  });
  function closeAtt() {
    var am = conv.querySelector('.cci-att-menu'), ab = conv.querySelector('.cci-att');
    if (am && !am.hidden) { am.hidden = true; ab.setAttribute('aria-expanded', 'false'); }
  }

  /* location dialog */
  conv.querySelectorAll('.cci-seg2').forEach(function (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-seg]');
      if (!b) return;
      seg.querySelectorAll('[data-seg]').forEach(function (o) { o.setAttribute('aria-selected', o === b ? 'true' : 'false'); });
      seg.parentNode.querySelectorAll('[data-seg-p]').forEach(function (p) { p.hidden = p.getAttribute('data-seg-p') !== b.getAttribute('data-seg'); });
    });
  });
  function locCard(title, addr, coords) {
    return '<a class="cci-loc" href="https://maps.google.com/?q=' + encodeURIComponent(coords.replace(/\s/g, '')) + '" target="_blank" rel="noopener">' +
      '<img src="assets/media/map.jpg" alt="" width="300" height="162"><span class="cci-loc-t"><b>📍 ' + esc(title) + '</b><small>' + esc(addr) + '</small><em>فتح في الخرائط</em></span></a>';
  }
  var sendHandlers = {
    location: function (m) {
      var coordsTab = !m.querySelector('[data-seg-p="coords"]').hidden;
      if (coordsTab) {
        var raw = m.querySelector('[data-coords-in]').value;
        var hit = raw.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
        if (!hit) { toast('تعذّرت قراءة الإحداثيات. انسخ الرقمين من الخريطة، مثال 24.7136, 46.6753'); return false; }
        var name = m.querySelector('[data-loc-name]').value.trim() || 'موقع';
        append('out', locCard(name, hit[1] + ', ' + hit[2], hit[1] + ',' + hit[2]), { media: true });
      } else {
        var r = m.querySelector('input[name="cci-br"]:checked');
        append('out', locCard(r.getAttribute('data-title'), r.getAttribute('data-addr'), r.getAttribute('data-coords')), { media: true });
      }
    },
    contact: function (m) {
      var r = m.querySelector('input[name="cci-ct"]:checked');
      append('out', '<div class="cci-ccard"><div class="cci-ccard-h"><span class="cci-mini lg" style="background:' + r.dataset.bg + ';color:' + r.dataset.ink + '">' + esc(r.dataset.i) + '</span>' +
        '<span><b>' + esc(r.dataset.n) + '</b><small>' + esc(r.dataset.r) + '</small><small dir="ltr">' + esc(r.dataset.p) + '</small></span></div>' +
        '<div class="cci-ccard-a"><button type="button" data-toast="يفتح محادثة جديدة مع جهة الاتصال">مراسلة</button><button type="button" data-toast="تم الحفظ في جهات الاتصال">حفظ</button></div></div>', { media: true });
    },
    product: function (m) {
      var picked = m.querySelectorAll('.cci-prod input:checked');
      if (!picked.length) { toast('اختر منتجاً أولاً'); return false; }
      picked.forEach(function (p) {
        append('out', '<div class="cci-pcard"><span class="cci-prod-img" style="background:' + p.dataset.bg + ';color:' + p.dataset.ink + '">📦</span>' +
          '<span><b>' + esc(p.dataset.n) + '</b><small>' + esc(p.dataset.p) + '</small><em>عرض المنتج في المتجر</em></span></div>', { media: true });
        p.checked = false;
      });
      m.querySelector('[data-prod-n]').textContent = 'اختر منتجاً أو أكثر';
    },
    template: function (m) {
      var r = m.querySelector('input[name="cci-tp"]:checked');
      append('out', '<span class="cci-tplb">قالب · <bdi dir="ltr">' + esc(r.dataset.name) + '</bdi></span>' + m.querySelector('.cci-tprev').innerHTML);
      if (m.cciReopen) { setState('open'); folder('open'); toast('أُعيد فتح المحادثة وأُرسل القالب'); } else toast('أُرسل القالب');
      conv.cciAnswer();
    },
    forward: function (m) {
      var picked = Array.prototype.map.call(m.querySelectorAll('input[type="checkbox"]:checked'), function (c) { return c.dataset.n; });
      if (!picked.length) { toast('اختر جهة اتصال'); return false; }
      toast('أُعيد توجيهها إلى ' + picked.join('، '));
      m.querySelectorAll('input:checked').forEach(function (c) { c.checked = false; });
    },
    discuss: function (m) {
      var body = m.querySelector('textarea').value.trim();
      var ats = [].map.call(m.querySelectorAll('[data-at][aria-pressed="true"]'), function (b) { return '<mark>@' + esc(b.getAttribute('data-at')) + '</mark>'; }).join(' ');
      if (!body && !ats) { toast('اكتب سؤالك أو اذكر زميلاً'); return false; }
      append('note', '<b>نقاش على رسالة:</b> «' + esc(m.querySelector('.cci-dq').textContent) + '»<br>' + ats + ' ' + esc(body));
      toast('بدأ النقاش الداخلي');
    },
    canned: function (m) {
      var key = m.querySelector('[data-c="key"]').value.trim().replace(/^\//, '').replace(/\s+/g, '_'), body = m.querySelector('[data-c="body"]').value.trim();
      if (!key || !body) { toast('اكتب الاختصار ونص الرد'); return false; }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cci-qr-i'; b.setAttribute('role', 'option'); b.setAttribute('data-text', body);
      b.innerHTML = '<b dir="ltr">/' + esc(key) + '</b><span><strong>' + esc(m.querySelector('[data-c="title"]').value.trim()) + '</strong><small>' + esc(body) + '</small></span>';
      qr.appendChild(b);
      toast('تم حفظ الرد السريع');
    },
    mail: function (m) {
      var inp = m.querySelector('input');
      if (!/^\S+@\S+\.\S+$/.test(inp.value.trim())) { toast('اكتب بريداً صحيحاً'); inp.focus(); return false; }
      inp.value = '';
      toast('تم إرسال النسخة (للعرض فقط)');
    }
  };
  conv.querySelectorAll('[data-send]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.closest('.cci-modal');
      if (sendHandlers[b.getAttribute('data-send')](m) === false) return;
      closeModal(m);
    });
  });
  conv.querySelectorAll('.cci-prod input').forEach(function (c) {
    c.addEventListener('change', function () {
      var n = c.closest('.cci-modal').querySelectorAll('.cci-prod input:checked').length;
      c.closest('.cci-modal').querySelector('[data-prod-n]').textContent = n ? n + ' منتج محدد' : 'اختر منتجاً أو أكثر';
    });
  });
  conv.querySelectorAll('.cci-modal .cci-psearch input').forEach(function (inp) {
    inp.addEventListener('input', function () {
      var q = inp.value.trim();
      inp.closest('.cci-dlg-b').querySelectorAll('.cci-opt, .cci-prod').forEach(function (o) { o.hidden = q && o.textContent.indexOf(q) === -1; });
    });
  });

  conv.querySelectorAll('.cci-ats [data-at]').forEach(function (b) { b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); }); });

  /* template variables + live preview */
  function renderTpl() {
    var m = conv.querySelector('[data-modal="template"]');
    if (!m) return;
    var r = m.querySelector('input[name="cci-tp"]:checked');
    var vars = r.dataset.vars.split('|');
    var box2 = m.querySelector('.cci-vars');
    box2.innerHTML = vars.map(function (v, i) {
      return '<label class="cci-fld"><span>قيمة المتغير {{' + (i + 1) + '}}</span><input type="text" value="' + esc(v) + '" data-var="' + (i + 1) + '"></label>';
    }).join('');
    function paint() {
      var body = esc(r.dataset.body);
      box2.querySelectorAll('input').forEach(function (inp) {
        body = body.replace('{{' + inp.dataset.var + '}}', '<mark>' + (esc(inp.value) || '{{' + inp.dataset.var + '}}') + '</mark>');
      });
      m.querySelector('.cci-tprev').innerHTML = body;
    }
    box2.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('input', paint); });
    paint();
  }
  conv.querySelectorAll('input[name="cci-tp"]').forEach(function (r) { r.addEventListener('change', renderTpl); });

  /* file pickers (photos / document / camera) */
  var fileIn = conv.querySelector('.cci-file-in');
  conv.querySelectorAll('[data-file]').forEach(function (b) {
    b.addEventListener('click', function () {
      fileIn.accept = b.getAttribute('data-file');
      if (b.hasAttribute('data-capture')) fileIn.setAttribute('capture', 'environment'); else fileIn.removeAttribute('capture');
      fileIn.click();
    });
  });
  if (fileIn) fileIn.addEventListener('change', function () { var f = [].slice.call(fileIn.files); fileIn.value = ''; if (conv.cciFiles) conv.cciFiles(f); });

  /* ---------------------------------------------------------- message actions */
  var mmenu = conv.querySelector('.cci-mmenu');
  var target = null;
  var ICON_DOTS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var ICON_SMILE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/></svg>';
  var ICON_REPLY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/></svg>';
  function addTools(m) {
    if (!m.classList || !m.classList.contains('cci-msg') || m.querySelector('.cci-mtools')) return;
    var t = document.createElement('span');
    t.className = 'cci-mtools';
    t.innerHTML = '<button type="button" data-mt="react" aria-label="تفاعل">' + ICON_SMILE + '</button>' +
      '<button type="button" data-mt="reply" aria-label="رد">' + ICON_REPLY + '</button>' +
      '<button type="button" data-mt="menu" aria-label="خيارات الرسالة" aria-haspopup="menu">' + ICON_DOTS + '</button>';
    m.appendChild(t);
  }
  scroll.querySelectorAll('.cci-msg').forEach(addTools);

  function msgText(m) {
    var b = m.querySelector('.cci-bub').cloneNode(true);
    b.querySelectorAll('.cci-meta, .cci-quote, .cci-mtools').forEach(function (x) { x.remove(); });
    var t = b.textContent.replace(/\s+/g, ' ').trim();
    var br = m.querySelector('[data-brief]'), fm = m.querySelector('.cci-from');
    if (br) return br.getAttribute('data-brief');
    if (fm) t = t.slice(fm.textContent.trim().length).trim();
    if (m.querySelector('.cci-voice')) return 'رسالة صوتية (0:10)';
    if (m.querySelector('.cci-album')) return '📷 3 صور · ' + t;
    if (m.querySelector('.cci-vid')) return '🎬 فيديو · ' + t;
    if (m.querySelector('.cci-loc')) return '📍 موقع';
    return t.slice(0, 90);
  }
  function msgWho(m) { return m.classList.contains('out') ? 'أنت' : (conv.querySelector('.cci-who b') || {}).textContent; }
  function showMenu(btn, m, reactsOnly) {
    target = m;
    mmenu.cciAt = Date.now();
    mmenu.classList.toggle('only-reacts', !!reactsOnly);
    mmenu.querySelectorAll('[data-side]').forEach(function (x) { x.hidden = !m.classList.contains(x.getAttribute('data-side')); });
    var pinT = mmenu.querySelector('[data-mact="pin"] span'), pb = conv.querySelector('.cci-pinned');
    pinT.textContent = !pb.hidden && pb.cciTarget === m ? 'إلغاء التثبيت' : 'تثبيت';
    mmenu.querySelector('[data-mact="star"] span').textContent = m.classList.contains('starred') ? 'إزالة النجمة' : 'تمييز بنجمة';
    mmenu.hidden = false;
    var r = btn.getBoundingClientRect(), c = conv.getBoundingClientRect();
    var top = r.bottom - c.top + 4;
    var h = mmenu.offsetHeight;
    if (r.bottom + h > window.innerHeight - 8) top = r.top - c.top - h - 4;
    mmenu.style.top = Math.max(8, top) + 'px';
    var left = Math.min(Math.max(8, r.left - c.left - mmenu.offsetWidth / 2), c.width - mmenu.offsetWidth - 8);
    mmenu.style.left = left + 'px';
    var f = mmenu.querySelector('button'); if (f) f.focus();
  }
  function hideMenu() { if (mmenu && !mmenu.hidden) { mmenu.hidden = true; target = null; } }
  onDoc('click', function (e) { if (mmenu && !mmenu.contains(e.target) && !e.target.closest('.cci-mtools')) hideMenu(); });
  scroll.addEventListener('scroll', function () { if (mmenu && Date.now() - (mmenu.cciAt || 0) > 400) hideMenu(); }, { passive: true });

  var replyBar = conv.querySelector('.cci-replyto');
  function startReply(m) {
    replyBar.hidden = false;
    replyBar.querySelector('b').textContent = msgWho(m);
    replyBar.querySelector('span span').textContent = msgText(m);
    replyBar.cciTarget = m;
    ta.focus();
  }
  var noReply = conv.querySelector('[data-act="noreply"]');
  if (noReply) noReply.addEventListener('click', function () { replyBar.hidden = true; replyBar.cciTarget = null; ta.focus(); });

  function react(m, e) {
    var r = m.querySelector('.cci-reacts');
    if (r && r.textContent === e) { r.remove(); return; }
    if (!r) { r = document.createElement('span'); r.className = 'cci-reacts'; m.insertBefore(r, m.querySelector('.cci-mtools')); }
    r.textContent = e;
  }
  scroll.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mt]');
    if (b) {
      e.stopPropagation();
      var m = b.closest('.cci-msg');
      var k = b.getAttribute('data-mt');
      if (k === 'reply') { hideMenu(); startReply(m); } else showMenu(b, m, k === 'react');
      return;
    }
    var rt = e.target.closest('.cci-retry');
    if (rt) {
      var fm = rt.closest('.cci-msg');
      fm.classList.remove('failed');
      rt.closest('.cci-meta').innerHTML = fm.querySelector('.cci-meta').firstChild.textContent + ' <span class="cci-sending">جارٍ الإرسال…</span>';
      setTimeout(function () { fm.querySelector('.cci-meta').innerHTML = now() + tickSvg; sentOn(row, msgText(fm), now()); toast('أُرسلت الرسالة'); }, 900);
    }
  });
  if (mmenu) mmenu.addEventListener('click', function (e) {
    var r = e.target.closest('[data-react]');
    var a = e.target.closest('[data-mact]');
    if (!target || (!r && !a)) return;
    var m = target;
    hideMenu();
    if (r) { react(m, r.getAttribute('data-react')); return; }
    var k = a.getAttribute('data-mact');
    var txt = msgText(m);
    if (k === 'reply') startReply(m);
    else if (k === 'copy') { try { navigator.clipboard.writeText(txt); } catch (x) {} toast('تم نسخ الرسالة'); }
    else if (k === 'forward') openModal('forward');
    else if (k === 'pin') {
      var bar = conv.querySelector('.cci-pinned');
      if (!bar.hidden && bar.cciTarget === m) { bar.hidden = true; bar.cciTarget = null; toast('أُلغي التثبيت'); return; }
      bar.hidden = false; bar.querySelector('.cci-pinned-t').textContent = txt; bar.cciTarget = m;
      toast('ثُبتت الرسالة للفريق');
    } else if (k === 'star') {
      var on = m.classList.toggle('starred');
      var n = conv.querySelector('.cci-star-n');
      if (n) n.textContent = scroll.querySelectorAll('.cci-msg.starred').length;
      toast(on ? 'مُيّزت بنجمة' : 'أُزيلت النجمة');
    } else if (k === 'note') { append('note', '«' + esc(txt) + '»'); toast('أُضيفت كملاحظة داخلية'); }
    else if (k === 'discuss') {
      var dm = conv.querySelector('[data-modal="discuss"]');
      dm.querySelector('.cci-dq').textContent = txt; dm.querySelector('textarea').value = '';
      dm.querySelectorAll('[data-at]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      openModal('discuss'); dm.querySelector('textarea').focus();
    } else if (k === 'canned') {
      var cm = conv.querySelector('[data-modal="canned"]');
      cm.querySelector('[data-c="key"]').value = ''; cm.querySelector('[data-c="title"]').value = ''; cm.querySelector('[data-c="body"]').value = txt;
      openModal('canned');
    }
    else if (k === 'link') toast('تم نسخ الرابط');
    else if (k === 'info' || k === 'select' || k === 'erp') conv.cciMsg(k, m, txt);
    else if (k === 'delete') { conv.cciDelTarget = m; openModal('delmsg'); }
  });
  var pinBar = conv.querySelector('.cci-pinned');
  if (pinBar) {
    pinBar.addEventListener('click', function (e) {
      if (e.target.closest('[data-act="unpin"]')) { pinBar.hidden = true; toast('أُلغي التثبيت'); return; }
      if (pinBar.cciTarget) { pinBar.cciTarget.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(pinBar.cciTarget); }
    });
  }
  function flash(m) { m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); }
  conv.querySelectorAll('[data-del]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = conv.cciDelTarget;
      if (!m) return;
      m.querySelector('.cci-bub').innerHTML = '<span class="cci-deleted">🚫 حُذفت هذه الرسالة</span>';
      m.classList.remove('media');
      var rr = m.querySelector('.cci-reacts'); if (rr) rr.remove();
      closeModal(b.closest('.cci-modal'));
      toast('حُذفت من الوارد فقط');
    });
  });
  /* clicking a quote jumps to the original */
  scroll.addEventListener('click', function (e) {
    var q = e.target.closest('.cci-quote');
    if (!q) return;
    var v = scroll.querySelector('.cci-voice');
    var orig = v && v.closest('.cci-msg');
    if (q.cciTarget) orig = q.cciTarget;
    if (orig) { orig.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(orig); }
  });

  /* ---------------------------------------------------------- sending text */
  conv.cciSendText = function () {
    var v = ta.value.trim();
    if (!v) return;
    var note = box.classList.contains('is-note');
    if (note) append('note', esc(v).replace(/@(\S+)/g, '<mark>@$1</mark>'));
    else {
      var q = '';
      if (replyBar && !replyBar.hidden) q = '<span class="cci-quote"><b>' + esc(replyBar.querySelector('b').textContent) + '</b><span>' + esc(replyBar.querySelector('span span').textContent) + '</span></span>';
      var el = append('out', q + PLUS.format(esc(v)));
      var qq = el.querySelector('.cci-quote'); if (qq) qq.cciTarget = replyBar.cciTarget;
    }
    if (replyBar) { replyBar.hidden = true; replyBar.cciTarget = null; }
    ta.value = '';
    ta.dispatchEvent(new Event('input'));
  };

  /* ---------------------------------------------------------- quick replies ("/" or ⚡) */
  var qr = conv.querySelector('.cci-qr');
  var qrSel = 0;
  function qrItems() { return Array.prototype.filter.call(qr.querySelectorAll('.cci-qr-i'), function (i) { return !i.hidden; }); }
  function qrPaint() { qrItems().forEach(function (i, k) { i.setAttribute('aria-selected', k === qrSel ? 'true' : 'false'); }); }
  function qrFilter() {
    var q = ta.value.trim().replace(/^\//, '');
    qr.querySelectorAll('.cci-qr-i').forEach(function (i) { i.hidden = q && i.textContent.indexOf(q) === -1; });
    qrSel = 0; qrPaint();
  }
  function qrPick(i) { ta.value = i.getAttribute('data-text'); qr.hidden = true; ta.focus(); ta.dispatchEvent(new Event('input')); }
  conv.cciQrOpen = function () {
    if (!qr || qr.hidden) return false;
    var it = qrItems()[qrSel];
    if (it) { qrPick(it); return true; }
    return false;
  };
  if (qr && ta) {
    ta.addEventListener('input', function () {
      if (ta.value.indexOf('/') === 0 && ta.value.indexOf(' ') === -1 && ta.value.length < 20) { qr.hidden = false; qrFilter(); }
      else if (!qr.cciManual) qr.hidden = true;
    });
    ta.addEventListener('keydown', function (e) {
      if (qr.hidden) return;
      var items = qrItems();
      if (e.key === 'ArrowDown') { e.preventDefault(); qrSel = (qrSel + 1) % items.length; qrPaint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); qrSel = (qrSel - 1 + items.length) % items.length; qrPaint(); }
      else if (e.key === 'Escape') { qr.hidden = true; }
    });
    qr.addEventListener('click', function (e) { var i = e.target.closest('.cci-qr-i'); if (i) qrPick(i); });
    conv.querySelector('[data-act="qr"]').addEventListener('click', function (e) {
      e.stopPropagation();
      qr.hidden = !qr.hidden; qr.cciManual = !qr.hidden;
      qr.querySelectorAll('.cci-qr-i').forEach(function (i) { i.hidden = false; });
      qrSel = 0; qrPaint();
    });
    onDoc('click', function (e) { if (!qr.hidden && !qr.contains(e.target) && e.target !== ta) { qr.hidden = true; qr.cciManual = false; } });
  }

  /* emoji */
  var emo = conv.querySelector('.cci-emo');
  var emoBtn = conv.querySelector('[data-act="emoji"]');
  if (emo && emoBtn) {
    emoBtn.addEventListener('click', function (e) { e.stopPropagation(); emo.hidden = !emo.hidden; });
    emo.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var p = ta.selectionStart || ta.value.length;
      ta.value = ta.value.slice(0, p) + b.textContent + ta.value.slice(p);
      ta.dispatchEvent(new Event('input'));
      ta.focus();
    });
    onDoc('click', function (e) { if (!emo.hidden && !emo.contains(e.target)) emo.hidden = true; });
  }

  /* ---------------------------------------------------------- AI */
  var sug = conv.querySelector('.cci-suggest');
  var SUGGEST = conv.getAttribute('data-kind') === 'web'
    ? 'مدة التنفيذ من 10 إلى 14 يوم عمل من استلام المحتوى، وتشمل التصميم والربط مع واتساب والدفع عند الاستلام. هل تودّ أن أرسل لك نماذج من متاجر نفّذناها؟'
    : !row.hasAttribute('data-main') ? 'أهلاً بك، شكراً لتواصلك مع كليك آند مور. كيف يمكننا مساعدتك؟'
    : 'أهلاً أستاذ محمود، عرض السعر لمتجر سلة مع ربط واتساب جاهز 👍 التكلفة 4,900 ر.س والتسليم خلال 10 أيام عمل. هل تودّ حجز مكالمة قصيرة لمراجعة المتطلبات؟';
  conv.querySelectorAll('[data-ai]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var k = b.getAttribute('data-ai');
      closePop();
      if (k === 'suggest') {
        sug.hidden = false;
        sug.querySelector('p').textContent = 'يكتب…';
        setTimeout(function () { sug.querySelector('p').textContent = SUGGEST; }, 600);
      } else if (k === 'summary') {
        var s2 = conv.querySelector('[data-sec="summary"]');
        infoTab('conv'); setInfo(true);
        if (s2) { s2.open = true; s2.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); flash(s2); }
        toast('الملخص في لوحة التفاصيل');
      } else if (k === 'translate') {
        var last = Array.prototype.filter.call(scroll.querySelectorAll('.cci-msg.in'), function (m) { return !m.hidden; }).pop();
        var en = last && (web ? row.getAttribute('data-visitor') === 'left' ? 'How much is the account management package?' : 'Okay, and how long does it take?'
          : row.hasAttribute('data-main') ? 'This is the shop location if you want to visit us' : EN[msgText(last)]);
        if (!en) toast('لا يوجد نص لترجمته في آخر رسالة');
        else if (!last.querySelector('.cci-tr2')) {
          var p = document.createElement('p'); p.className = 'cci-tr cci-tr2';
          p.innerHTML = '<span></span><button type="button">إخفاء الترجمة</button>';
          p.querySelector('button').addEventListener('click', function () { p.remove(); });
          p.firstChild.textContent = 'EN: ' + en;
          last.querySelector('.cci-bub').insertBefore(p, last.querySelector('.cci-meta'));
        }
      } else if (k === 'improve') {
        if (!ta.value.trim()) { toast('اكتب ردّك أولاً ثم اطلب تحسين صياغته'); ta.focus(); return; }
        var draft = ta.value;
        ta.value = ta.value.trim().replace(/^/, 'أهلاً بك، ') + ' 🌷';
        ta.dispatchEvent(new Event('input'));
        toast('تم تحسين صياغة ردّك', function () { ta.value = draft; ta.dispatchEvent(new Event('input')); ta.focus(); });
      }
    });
  });
  if (sug) sug.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sug]'); if (!b) return;
    if (b.getAttribute('data-sug') === 'use') { ta.value = sug.querySelector('p').textContent; ta.dispatchEvent(new Event('input')); ta.focus(); }
    sug.hidden = true;
  });

  /* ---------------------------------------------------------- search in chat */
  var find = conv.querySelector('.cci-find');
  var findIn = find && find.querySelector('input');
  var hits = [], hitAt = 0;
  function clearHits() {
    scroll.querySelectorAll('mark.cci-hit').forEach(function (mk) { mk.replaceWith(document.createTextNode(mk.textContent)); });
    scroll.normalize();
    hits = [];
  }
  function runFind() {
    clearHits();
    var q = findIn.value.trim();
    var n = find.querySelector('.cci-find-n');
    if (!q) { n.textContent = ''; return; }
    var walker = document.createTreeWalker(scroll, NodeFilter.SHOW_TEXT, {
      acceptNode: function (t) { return t.parentNode.closest('.cci-bub, .cci-note') && !t.parentNode.closest('.cci-meta, .cci-mtools') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }
    });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (t) {
      var i = t.textContent.indexOf(q);
      if (i === -1) return;
      var r = t.splitText(i); r.splitText(q.length);
      var mk = document.createElement('mark'); mk.className = 'cci-hit'; mk.textContent = r.textContent;
      r.replaceWith(mk); hits.push(mk);
    });
    hitAt = hits.length - 1;
    goHit();
  }
  function goHit() {
    var n = find.querySelector('.cci-find-n');
    hits.forEach(function (h, i) { h.classList.toggle('on', i === hitAt); });
    n.textContent = hits.length ? (hitAt + 1) + ' من ' + hits.length : 'لا نتائج';
    if (hits[hitAt]) hits[hitAt].scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  if (find) {
    conv.querySelector('[data-act="search"]').addEventListener('click', function () {
      find.hidden = !find.hidden;
      if (!find.hidden) findIn.focus(); else { clearHits(); findIn.value = ''; }
    });
    var ft = null;
    findIn.addEventListener('input', function () { clearTimeout(ft); ft = setTimeout(runFind, 150); });
    findIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); if (hits.length) { hitAt = (hitAt + (e.shiftKey ? 1 : -1) + hits.length) % hits.length; goHit(); } }
      if (e.key === 'Escape') { e.stopPropagation(); find.hidden = true; clearHits(); findIn.value = ''; }
    });
    find.addEventListener('click', function (e) {
      var b = e.target.closest('[data-find]'); if (!b) return;
      var k = b.getAttribute('data-find');
      if (k === 'close') { find.hidden = true; clearHits(); findIn.value = ''; return; }
      if (!hits.length) return;
      hitAt = (hitAt + (k === 'prev' ? -1 : 1) + hits.length) % hits.length;
      goHit();
    });
  }

  /* ---------------------------------------------------------- jump to latest */
  var tb = conv.querySelector('.cci-tobottom');
  if (tb) {
    scroll.addEventListener('scroll', function () {
      tb.hidden = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 240;
    }, { passive: true });
    tb.addEventListener('click', toBottom);
  }

  /* ---------------------------------------------------------- conversation states
     Website chat: where the visitor is. WhatsApp: open, unassigned, snoozed, window over, closed, number offline, blocked. */
  var LEFT = 'غادر الموقع منذ 3 د', HERE = 'متصل الآن · يتصفح «الأسعار»';
  var STATES = web ? {
    online: [HERE, true], 'online-nophone': [HERE, true], reopened: [HERE, true],
    'left-phone': [LEFT, false], left: [LEFT, false], ignored: [LEFT + ' · تم التجاهل', false], moved: [LEFT, false], closed: [LEFT, false]
  } : { open: ['مفتوحة'], unassigned: ['مفتوحة'], snoozed: ['مؤجلة'], expired: ['مفتوحة'], closed: ['مغلقة'], offline: ['مفتوحة'], blocked: ['مفتوحة'] };
  var GONE = ['left-phone', 'left', 'ignored', 'moved'];
  function onQr() { return !web && !!(rowNum(row) || {}).qr; }
  function setState(st) {
    if (st === 'expired' && onQr()) st = 'open'; // the 24-hour window is Meta's rule: a QR number has none
    conv.classList.toggle('is-wqr', onQr());
    if (state !== 'closed') before = state;
    state = st;
    conv.setAttribute('data-st', st);
    conv.querySelectorAll('[data-show]').forEach(function (el) {
      el.hidden = el.getAttribute('data-show').split(' ').indexOf(st) === -1;
    });
    var s3 = STATES[st];
    if (web) {
      conv.querySelectorAll('.cci-pres').forEach(function (p) { p.classList.toggle('off', !s3[1]); });
      conv.querySelectorAll('.cci-pres-t').forEach(function (p) { p.textContent = p.closest('.cci-head') ? s3[0] : s3[1] ? 'متصل الآن' : LEFT; });
      var live = row.querySelector('.cci-live');
      if (live) { live.classList.toggle('off', !s3[1]); live.textContent = s3[1] ? 'متصل' : 'غادر'; live.title = s3[1] ? 'الزائر على الموقع الآن' : 'غادر الزائر الموقع'; paintSide(); }
      // Gone from the site: only internal notes can be written.
      var gone = GONE.indexOf(st) !== -1, comp = conv.querySelector('.cci-composer');
      comp.classList.toggle('is-gone', gone);
      var rt = conv.querySelector('[data-mode="reply"]'), nt = conv.querySelector('[data-mode="note"]');
      if (rt.disabled !== gone) {
        rt.disabled = gone; rt.title = gone ? 'غادر الزائر الموقع، فلن تصله رسائل دردشة الموقع' : '';
        var focused = document.activeElement;
        (gone ? nt : rt).click();
        if (focused !== ta) ta.blur();
      }
    } else {
      var own = conv.querySelector('[data-pop="transfer"] .cci-pl'), sub = conv.querySelector('.cci-sub-t');
      if (st === 'unassigned') setOwner('', '');
      else if (own.cciNone && !isFree(row)) setOwner(ME, 'عا');
      conv.cciVia = function () { return SCENES[scene].n > 1 && rowNum(row) ? rowNum(row).name : 'Click & More'; };
      conv.cciSub = function () {
        var n = SCENES[scene].n > 1 && rowNum(row);
        sub.innerHTML = '<em class="cci-hst" data-k="' + (st === 'closed' || st === 'snoozed' ? st : 'open') + '">' + s3[0] + '</em>' + (n ? dot(n) : '') + '<span title="الرقم المستقبِل">' + esc(conv.cciVia()) + '</span>' + (onQr() ? '<em class="cci-wqr" title="رقم مربوط برمز QR: لا نافذة 24 ساعة ولا قوالب">QR</em>' : ''); conv.querySelectorAll('.cci-via-v').forEach(function (v) { v.textContent = conv.cciVia(); });
      };
      conv.cciSub();
      setBlocked(st === 'blocked');
    }
    conv.querySelectorAll('.cci-st-v').forEach(function (v) { v.setAttribute('data-k', st === 'closed' || st === 'snoozed' ? st : 'open'); v.textContent = web ? (st === 'closed' ? 'مغلقة' : st === 'ignored' ? 'مؤرشفة' : 'مفتوحة') : s3[0]; });
    conv.querySelector('.cci-done-t').textContent = 'محادثة مكتملة';
    conv.querySelectorAll('[data-act="close"] span').forEach(function (x) { x.textContent = st === 'closed' ? (x.closest('.cci-links') ? 'إعادة فتح المحادثة' : 'إعادة فتح') : x.closest('.cci-head > .cci-btn') ? 'إغلاق' : 'إغلاق المحادثة'; });
    var sel = conv.cciPick && conv.cciPick.querySelector('select'); if (sel) sel.value = st;
    conv.querySelectorAll('.cci-demo [data-st]').forEach(function (b) {
      var on = b.getAttribute('data-st') === st;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && b.parentNode.scrollWidth > b.parentNode.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    scroll.querySelectorAll('.cci-msg[data-show]').forEach(function (m) { if (!m.hidden) addTools(m); });
    if (conv.cciHint) conv.cciHint();
    toBottom();
  }
  function setOwner(name, initials) {
    var pill = conv.querySelector('[data-pop="transfer"]'), pl = pill.querySelector('.cci-pl');
    pl.textContent = name || 'عيّن موظف'; pl.cciNone = !name;
    conv.querySelectorAll('.cci-owner-n').forEach(function (o) { o.textContent = name || 'غير مسندة'; });
    [pill.querySelector('.cci-mini'), conv.querySelector('.cci-owner .cci-mini')].forEach(function (o) {
      if (!o) return;
      o.textContent = initials; o.classList.toggle('none', !name);
      if (!name) o.removeAttribute('style');
    });
    conv.querySelectorAll('.cci-owner .cci-link').forEach(function (o) { o.textContent = name ? 'تغيير' : 'إسناد'; });
    conv.querySelectorAll('.cci-owner small').forEach(function (o) { o.hidden = !name; });
  }
  /* the 24-hour window counts down */
  var win = conv.querySelector('.cci-win');
  if (win) {
    var winEnd = Date.now() + (23 * 3600 + 18 * 60 + 4) * 1000;
    setInterval(function () {
      var t = Math.max(0, Math.round((winEnd - Date.now()) / 1000)), p = function (n) { return String(n).padStart(2, '0'); };
      win.textContent = p(Math.floor(t / 3600)) + ':' + p(Math.floor(t / 60) % 60) + ':' + p(t % 60);
    }, 1000);
  }
  /* one preview strip on the page: the states join it as a list */
  var demo = conv.querySelector('.cci-demo');
  if (demo) {
    var pick = document.createElement('label'); pick.className = 'cci-scene-st';
    pick.innerHTML = 'حالة المحادثة <select>' + [].map.call(demo.querySelectorAll('[data-st]'), function (b) { return '<option value="' + b.getAttribute('data-st') + '">' + b.textContent + '</option>'; }).join('') + '</select>';
    conv.cciPick = pick;
    pick.querySelector('select').addEventListener('change', function (e) { setState(e.target.value); });
  }
  conv.querySelectorAll('.cci-demo [data-st]').forEach(function (b) {
    b.addEventListener('click', function () { setState(b.getAttribute('data-st')); });
  });
  conv.querySelectorAll('[data-act="askphone"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closeAtt();
      append('out', '<div class="cci-form ask"><header>📱 طلب رقم واتساب</header>يرجى إدخال رقم جوالك لنتمكن من متابعة التواصل معك عبر واتساب بعد إغلاق الصفحة.' +
        '<span class="cci-fake-in" dir="ltr">+966 5X XXX XXXX</span><span class="cci-fake-chk">☐ أوافق على التواصل عبر واتساب</span></div>', { media: true });
      toast('أُرسل إلى الزائر نموذج لإدخال رقمه والموافقة على التواصل عبر واتساب');
    });
  });
  /* move to WhatsApp: no dialog; the first message there is an approved template */
  conv.querySelectorAll('[data-act="handoff"]').forEach(function (b) {
    b.addEventListener('click', function () { setState('moved'); toast('انتقلت المحادثة إلى واتساب. اختر قالباً معتمداً لبدء المراسلة'); });
  });
  /* visitor left with no number: dismiss the chat from the inbox, keep the history */
  conv.querySelectorAll('[data-act="ignore"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closePop(); setState('ignored'); row.cciIgnored = true; folder('archived');
      toast('تم تجاهل محادثة ' + (conv.querySelector('.cci-who b') || {}).textContent + '. السجل محفوظ في الأرشيف.', function () { setState('left'); row.cciIgnored = false; folder('open'); });
    });
  });
  conv.querySelectorAll('[data-act="unignore"]').forEach(function (b) {
    b.addEventListener('click', function () { closePop(); setState('left'); row.cciIgnored = false; folder('open'); toast('أُعيدت المحادثة إلى الوارد'); });
  });
  PLUS.conv(conv, row, {
    append: append, toast: toast, state: function (v) { if (v) { home = 'open'; setState(v); } return state; }, openModal: openModal, closePop: closePop, text: msgText, who: msgWho, reply: startReply,
    jump: function (m) { if (!wide.matches) setInfo(false); m.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(m); }, tab: function (k) { infoTab(k); setInfo(true); }
  });
  var hash = start || '';
  /* each finished day in its own box, so its sticky date leaves with it; new messages go after the last day */
  var days = scroll.querySelectorAll('.cci-day');
  days.forEach(function (d, i) {
    if (i === days.length - 1) return;
    var g = document.createElement('div'); g.className = 'cci-dayg';
    d.parentNode.insertBefore(g, d);
    while (g.nextSibling && g.nextSibling !== days[i + 1]) g.appendChild(g.nextSibling);
  });

  var home = web ? (row.getAttribute('data-visitor') === 'left' ? 'left' : 'online') : row.hasAttribute('data-main') || row.hasAttribute('data-erp-sample') || !row.cciOld ? 'open' : 'expired'; // no message today: the 24-hour window is over
  setState(STATES[hash] ? hash : home);
  if (!web && !row.hasAttribute('data-main') && isFree(row)) setOwner('', '');
  /* the list moved it to another folder (row menu, several at once) */
  conv.cciFromList = function () {
    var f = row.cciFolder, st = row.cciIgnored ? 'ignored' : f === 'closed' || f === 'archived' ? 'closed' : f === 'snoozed' ? 'snoozed' : openState();
    if (st !== state) { if (state === 'ignored') before = home; setState(st); }
  };
  if (row.cciFolder !== 'open') conv.cciFromList();
  /* follow only: the composer becomes a notice, and the one thing left to write is an internal note */
  function watchOnly(on) {
    var bar = conv.querySelector('.cci-watch'), comp = conv.querySelector('.cci-composer'), box = comp.querySelector('.cci-cbox');
    conv.classList.toggle('is-watch', on);
    if (!on) { if (bar) { bar.remove(); if (box.classList.contains('is-note')) conv.querySelector('[data-mode="reply"]').click(); } conv.classList.remove('is-noting'); return; }
    if (bar) return;
    comp.insertAdjacentHTML('beforebegin', '<div class="cci-off cci-watch" role="status">' + PLUS.icon('eye') + '<p><b>متابعة فقط</b><span>تقرأ محادثات رقم «' + rowNum(row).name + '» وتكتب ملاحظات داخلية، ولا ترسل إلى العميل.</span></p><button type="button" class="cci-btn ghost" data-watch-note>' + PLUS.icon('sticky-note') + 'ملاحظة داخلية</button></div>');
    conv.querySelector('[data-watch-note]').addEventListener('click', function () {
      conv.classList.add('is-noting'); conv.querySelector('[data-mode="note"]').click(); var ta = comp.querySelector('textarea'); if (ta) ta.focus();
    });
  }
  /* a link to a conversation on a channel or number this employee may not open */
  conv.cciRefresh = function () {
    if (state === 'expired' && onQr()) setState('open'); // the preview case changed and the number is now a QR one
    conv.classList.toggle('is-wqr', onQr());
    if (conv.cciSub) conv.cciSub();
    if (conv.cciErp && !web) conv.cciErp();
    var wall = conv.querySelector('.cci-wall');
    if (wall) wall.remove();
    [].forEach.call(conv.children, function (c) { c.inert = false; });
    watchOnly(mayOpen(row) && watching(row));
    if (mayOpen(row)) return;
    var my = numById(SCENES[scene].only), mine = my ? 'رقم «' + my.name + '»' : 'أرقام: ' + nums().map(function (n) { return n.name; }).join('، ');
    [].forEach.call(conv.children, function (c) { c.inert = true; });
    conv.insertAdjacentHTML('beforeend', '<div class="cci-wall" role="status"><b>لا تملك صلاحية على هذه المحادثة</b><p>وردت المحادثة عبر ' + (rowNum(row) ? 'رقم «' + rowNum(row).name + '»' : 'دردشة الموقع') +
      '، وصلاحيتك تقتصر على ' + mine + '. لفتحها، اطلب الصلاحية من مدير الحساب.</p><a href="inbox.html">العودة إلى محادثاتي</a></div>');
  };
  function runAct(act) {
    var open = { transfer: '[data-pop="transfer"]', snooze: '[data-pop="snooze"]', handoff: '[data-act="handoff"]' }[act];
    var btn = open && [].filter.call(conv.querySelectorAll(open), function (b) { return b.offsetParent; })[0];
    if (!btn && act === 'transfer') btn = conv.querySelector('[data-pop-proxy="transfer"]');
    if (btn) btn.click();
  }
  var top = null;
  /** On screen (again): the panel as last left, the reading position, then what the list asked for. */
  conv.cciShown = function (act) {
    infoPref(); sync(); conv.cciRefresh();
    scroll.scrollTop = top === null ? scroll.scrollHeight : top;
    if (act) setTimeout(function () { runAct(act); }, 50);
  };
  conv.cciLeave = function () {
    top = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 40 ? null : scroll.scrollTop;
    closePop(); hideMenu(); conv.classList.remove('info-open');
    if (toastEl) toastEl.hidden = true;
    if (conv.cciQuiet) conv.cciQuiet.forEach(function (a) { a.pause(); });
  };
  }
})();
