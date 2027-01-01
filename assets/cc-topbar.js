/* ClickChat top bar: popovers (notifications, account), status, sound, ⌘K palette.
   The palette lists every page from the sidebar menu, so it never goes out of date. */
(function () {
  'use strict';

  var bar = document.querySelector('.cct');
  if (!bar) return;

  /* ------------------------------------------------------------ theme and language, kept in this browser
     ?theme=dark and ?lang=en open a page that way without changing the saved choice. */
  var root = document.documentElement, ask = new URLSearchParams(location.search), night = window.matchMedia('(prefers-color-scheme: dark)');
  function pref(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var theme = ask.get('theme') || pref('ccTheme') || 'light', lang = ask.get('lang') || pref('ccLang') || 'ar';
  function paintTheme() { root.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && night.matches)); }
  night.addEventListener('change', paintTheme);
  paintTheme();
  [['المظهر', ['light', 'dark', 'auto'], theme], ['اللغة', ['ar', 'en'], lang]].forEach(function (g, gi) {
    var box = bar.querySelector('[role="radiogroup"][aria-label="' + g[0] + '"]'); if (!box) return;
    box.querySelectorAll('[role="radio"]').forEach(function (b, i) {
      b.setAttribute('aria-checked', String(g[1][i] === g[2]));
      b.addEventListener('click', function () {
        if (!gi) { theme = g[1][i]; pref('ccTheme', theme); paintTheme(); return; }
        if (g[1][i] === lang) return;
        pref('ccLang', g[1][i]); ask.delete('lang'); location.search = ask.toString(); if (!location.search) location.reload();
      });
    });
  });
  if (lang === 'en') { var en = document.createElement('script'); en.src = 'assets/cc-en.js'; document.head.appendChild(en); }

  /* ------------------------------------------------------------ popovers */
  var pops = [];
  function popover(btn, pop) {
    if (!btn || !pop) return;
    var p = { btn: btn, pop: pop };
    pops.push(p);
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = pop.hidden;
      closeAll();
      pop.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { var f = pop.querySelector('[aria-checked="true"], a, button'); if (f) f.focus(); }
    });
  }
  function closeAll(focusBack) {
    pops.forEach(function (p) {
      if (!p.pop.hidden && focusBack) p.btn.focus();
      p.pop.hidden = true;
      p.btn.setAttribute('aria-expanded', 'false');
    });
  }
  popover(bar.querySelector('.cct-bell'), bar.querySelector('.cct-notifs'));
  popover(bar.querySelector('.cct-me-btn'), bar.querySelector('.cct-acct'));
  document.addEventListener('click', function (e) { if (!e.target.closest('.cct-wrap')) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(true); });

  /* ------------------------------------------------------------ notifications */
  var notifs = bar.querySelector('.cct-notifs');
  var badge = bar.querySelector('.cct-badge');
  var bell = bar.querySelector('.cct-bell');
  if (notifs) {
    notifs.querySelectorAll('[data-filter]').forEach(function (t) {
      t.addEventListener('click', function () {
        notifs.querySelectorAll('[data-filter]').forEach(function (o) { o.setAttribute('aria-selected', o === t ? 'true' : 'false'); });
        notifs.classList.toggle('only-unread', t.getAttribute('data-filter') === 'unread');
      });
    });
    notifs.querySelector('[data-cct="read-all"]').addEventListener('click', function () {
      notifs.querySelectorAll('.cct-n.unread').forEach(function (n) { n.classList.remove('unread'); var d = n.querySelector('.cct-n-dot'); if (d) d.remove(); });
      notifs.querySelector('[data-filter="unread"] small').textContent = '0';
      badge.hidden = true;
      bell.setAttribute('aria-label', 'الإشعارات');
    });
  }

  /* ------------------------------------------------------------ status + segmented radios */
  var acct = bar.querySelector('.cct-acct');
  var meBtn = bar.querySelector('.cct-me-btn');
  if (acct) {
    acct.querySelectorAll('[data-status]').forEach(function (b) {
      b.addEventListener('click', function () {
        acct.querySelectorAll('[data-status]').forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); });
        var color = b.style.getPropertyValue('--dot');
        var label = b.getAttribute('data-label');
        document.querySelectorAll('.cct-av .cct-dot').forEach(function (d) { d.style.setProperty('--dot', color); });
        bar.querySelector('.cct-st').textContent = label;
        meBtn.setAttribute('aria-label', meBtn.getAttribute('aria-label').replace(/،.*$/, '، ' + label));
      });
    });
    acct.querySelectorAll('[role="radiogroup"]').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('[role="radio"]');
        if (!b) return;
        g.querySelectorAll('[role="radio"]').forEach(function (o) { o.setAttribute('aria-checked', o === b ? 'true' : 'false'); });
      });
    });
  }

  /* ------------------------------------------------------------ sound */
  var sound = bar.querySelector('.cct-sound');
  if (sound) sound.addEventListener('click', function () {
    var on = sound.classList.contains('is-blocked');
    sound.classList.toggle('is-blocked', !on);
    sound.setAttribute('aria-pressed', on ? 'true' : 'false');
    var t = on ? 'أصوات التنبيه تعمل. اضغط للكتم' : 'الصوت مكتوم. اضغط للتفعيل';
    sound.title = t; sound.setAttribute('aria-label', t);
  });

  /* ------------------------------------------------------------ ⌘K palette */
  var k = document.querySelector('.cct-k');
  var search = bar.querySelector('.cct-search');
  if (!k || !search) return;
  var input = k.querySelector('input');
  var list = k.querySelector('.cct-k-list');
  var opener = null, sel = 0, shown = [];

  function svgOf(el) { var s = el && el.querySelector('svg'); return s ? s.outerHTML : ''; }
  var pages = [], seen = {};
  document.querySelectorAll('.ccs-item[href], .ccs-rl-link[href]').forEach(function (a) {
    var href = a.getAttribute('href');
    if (seen[href]) return;
    seen[href] = 1;
    var dept = a.closest('.ccs-dept');
    var label = (a.querySelector('span') || a.querySelector('small') || a).textContent.trim();
    pages.push({ group: 'الصفحات', title: label, sub: dept ? dept.getAttribute('data-name') : '', href: href, ic: svgOf(a) });
  });
  var people = [
    ['Mahmoud Amer', 'أهلاً أستاذ محمود، استلمنا الملف 👍', 'MA', '#EAF1FF', '#2554C7'],
    ['gamla4704', '❤️ · منذ 27 يوم بدون رد', 'GA', '#FFF1E0', '#A35F00'],
    ['عبدالمنعم ططاوي', 'رسالة صوتية', 'عط', '#FBF3DC', '#8A6400'],
  ].map(function (p) {
    return { group: 'المحادثات', title: p[0], sub: p[1], href: 'inbox__conversation.html',
      ic: '<span class="cct-k-ic" style="background:' + p[3] + ';color:' + p[4] + '">' + p[2] + '</span>' };
  });
  var actions = [
    { group: 'إجراءات سريعة', title: 'رسالة جديدة', sub: 'ابدأ محادثة واتساب مع رقم', href: 'inbox.html', ic: '+' },
    { group: 'إجراءات سريعة', title: 'إضافة جهة اتصال', sub: 'جهات الاتصال', href: 'contacts.html', ic: '+' },
    { group: 'إجراءات سريعة', title: 'حملة جديدة', sub: 'التسويق', href: 'broadcasts__campaigns__create.html', ic: '+' },
  ];

  function norm(s) { return (s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function render() {
    var q = norm(input.value.trim());
    var all = q ? people.concat(pages, actions) : people.concat(actions, pages.slice(0, 6));
    shown = all.filter(function (it) { return !q || norm(it.title + ' ' + it.sub).indexOf(q) !== -1; }).slice(0, 30);
    sel = 0;
    if (!shown.length) { list.innerHTML = '<p class="cct-k-none">لا نتائج لـ «' + esc(input.value) + '»</p>'; return; }
    var html = '', g = '';
    shown.forEach(function (it, i) {
      if (it.group !== g) { g = it.group; html += '<p class="cct-k-g">' + g + '</p>'; }
      var ic = it.ic.indexOf('cct-k-ic') !== -1 ? it.ic : '<span class="cct-k-ic">' + it.ic + '</span>';
      html += '<a class="cct-k-i" role="option" id="cct-k-' + i + '" href="' + esc(it.href) + '" aria-selected="' + (i === 0) + '">' + ic +
        '<span class="cct-k-t"><b>' + esc(it.title) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span>' +
        '<span class="cct-k-go">فتح ↵</span></a>';
    });
    list.innerHTML = html;
    input.setAttribute('aria-activedescendant', 'cct-k-0');
  }
  function move(d) {
    var items = list.querySelectorAll('.cct-k-i');
    if (!items.length) return;
    sel = (sel + d + items.length) % items.length;
    items.forEach(function (a, i) { a.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
    items[sel].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', items[sel].id);
  }
  function openK() {
    closeAll();
    opener = document.activeElement;
    k.hidden = false;
    input.value = '';
    render();
    input.focus();
  }
  function closeK() { k.hidden = true; if (opener && opener.focus) opener.focus(); }

  search.addEventListener('click', openK);
  input.addEventListener('input', render);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { var a = list.querySelectorAll('.cct-k-i')[sel]; if (a) { e.preventDefault(); window.location.href = a.getAttribute('href'); } }
  });
  list.addEventListener('mousemove', function (e) {
    var a = e.target.closest('.cct-k-i');
    if (!a) return;
    var items = Array.prototype.indexOf.call(list.querySelectorAll('.cct-k-i'), a);
    if (items !== sel) move(items - sel);
  });
  k.addEventListener('click', function (e) { if (e.target === k) closeK(); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (k.hidden) openK(); else closeK(); return; }
    if (k.hidden) return;
    if (e.key === 'Escape') { e.stopPropagation(); closeK(); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
  }, true);
})();
