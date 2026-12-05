/* ClickChat shell behaviour: switch department panels, collapse, pins, menu search, mobile drawer.
   Without this script every rail item is a plain link to its department's first page. */
(function () {
  'use strict';

  var shell = document.querySelector('.ccs');
  if (!shell) return;

  var root = document.documentElement;
  var mode = shell.getAttribute('data-mode');
  var rails = shell.querySelectorAll('.ccs-rl[data-dept]');
  var depts = shell.querySelectorAll('.ccs-dept');
  var search = shell.querySelector('.ccs-search input');
  var results = shell.querySelector('.ccs-results');
  var PIN_KEY = 'ccsPins';
  var COLLAPSE_KEY = 'ccsCollapsed';

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { return null; }
  }

  /* ------------------------------------------------------------ panels */

  function panelHidden() {
    if (root.classList.contains('ccs-drawer')) return false;
    if (mode === 'compact') return true;
    if (root.classList.contains('ccs-collapsed')) return true;
    return window.matchMedia('(max-width: 1023.98px)').matches;
  }

  function showDept(key) {
    depts.forEach(function (d) { d.hidden = d.getAttribute('data-dept') !== key; });
    rails.forEach(function (r) {
      var on = r.getAttribute('data-dept') === key;
      r.classList.toggle('on', on);
      r.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    clearSearch();
    var nav = shell.querySelector('.ccs-nav');
    if (nav) nav.scrollTop = 0;
  }

  function openPeek() { shell.classList.add('peek'); }
  function closePeek() {
    shell.classList.remove('peek');
    // Back to the department of the current page.
    var here = shell.querySelector('.ccs-rl.here');
    if (here && here.getAttribute('data-dept')) showDept(here.getAttribute('data-dept'));
  }

  rails.forEach(function (r) {
    r.addEventListener('click', function (e) {
      var key = r.getAttribute('data-dept');
      e.preventDefault();
      var isOpen = r.classList.contains('on');
      if (panelHidden()) {
        if (shell.classList.contains('peek') && isOpen) { closePeek(); return; }
        showDept(key);
        openPeek();
        return;
      }
      showDept(key);
    });
  });

  shell.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.preventDefault();
      showDept(b.getAttribute('data-go'));
    });
  });

  var scrim = shell.querySelector('.ccs-scrim');
  if (scrim) scrim.addEventListener('click', function () { closePeek(); closeDrawer(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePeek(); closeDrawer(); }
  });

  /* ------------------------------------------------------------ collapse */

  var collapseBtns = shell.querySelectorAll('.ccs-collapse, .ccs-expand');
  collapseBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var collapsed = !root.classList.contains('ccs-collapsed');
      root.classList.toggle('ccs-collapsed', collapsed);
      store(COLLAPSE_KEY, collapsed ? '1' : '0');
      shell.classList.remove('peek');
    });
  });

  /* ------------------------------------------------------------ mobile drawer */

  function openDrawer() { root.classList.add('ccs-drawer'); }
  function closeDrawer() { root.classList.remove('ccs-drawer'); }
  document.querySelectorAll('button[aria-label="فتح القائمة"]').forEach(function (b) {
    b.addEventListener('click', openDrawer);
  });
  var closeBtn = shell.querySelector('.ccs-close');
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

  /* ------------------------------------------------------------ pins */

  var pinList = shell.querySelector('.ccs-pins');
  var pinEmpty = shell.querySelector('.ccs-pins-empty');
  var pinCount = shell.querySelector('.ccs-pins-count');

  function readPins() {
    try { return JSON.parse(store(PIN_KEY) || '[]'); } catch (e) { return []; }
  }

  function renderPins() {
    var pins = readPins();
    shell.querySelectorAll('.ccs-pin[data-pin]').forEach(function (p) {
      var is = pins.indexOf(p.getAttribute('data-pin')) !== -1;
      p.classList.toggle('is', is);
      p.title = is ? 'إلغاء التثبيت' : 'تثبيت في الرئيسية';
      p.innerHTML = is ? window.CCS_ICONS.pinOff : window.CCS_ICONS.pin;
    });
    if (!pinList) return;
    pinList.innerHTML = '';
    pins.forEach(function (href) {
      var src = shell.querySelector('.ccs-dept:not([data-dept="home"]) .ccs-item[href="' + href + '"]');
      if (!src) return;
      var a = src.cloneNode(true);
      var badge = a.querySelector('.ccs-badge');
      if (badge) badge.remove();
      pinList.appendChild(a);
    });
    var n = pinList.children.length;
    if (pinEmpty) pinEmpty.hidden = n > 0;
    if (pinCount) pinCount.textContent = n;
    bindPinButtons(pinList);
  }

  function togglePin(href) {
    var pins = readPins();
    var i = pins.indexOf(href);
    if (i === -1) pins.push(href); else pins.splice(i, 1);
    store(PIN_KEY, JSON.stringify(pins));
    renderPins();
  }

  function bindPinButtons(scope) {
    scope.querySelectorAll('.ccs-pin[data-pin]').forEach(function (p) {
      p.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        togglePin(p.getAttribute('data-pin'));
      });
      p.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePin(p.getAttribute('data-pin')); }
      });
    });
  }

  bindPinButtons(shell.querySelector('.ccs-nav'));
  renderPins();

  /* ------------------------------------------------------------ menu search */

  var allItems = [];
  depts.forEach(function (d) {
    if (d.getAttribute('data-dept') === 'home') return;
    var deptName = d.getAttribute('data-name');
    d.querySelectorAll('.ccs-item[href]').forEach(function (a) {
      allItems.push({ el: a, dept: deptName, text: a.textContent.trim().toLowerCase() });
    });
  });

  function clearSearch() {
    if (!search || !search.value) return;
    search.value = '';
    runSearch();
  }

  function runSearch() {
    var q = search.value.trim().toLowerCase();
    var active = shell.querySelector('.ccs-rl.on');
    var activeKey = active ? active.getAttribute('data-dept') : 'home';
    if (!q) {
      results.hidden = true;
      depts.forEach(function (d) { d.hidden = d.getAttribute('data-dept') !== activeKey; });
      return;
    }
    depts.forEach(function (d) { d.hidden = true; });
    results.hidden = false;
    results.innerHTML = '';
    var seen = {};
    allItems.forEach(function (it) {
      if (it.text.indexOf(q) === -1 || seen[it.el.getAttribute('href')]) return;
      seen[it.el.getAttribute('href')] = true;
      var a = it.el.cloneNode(true);
      a.querySelectorAll('.ccs-pin, .ccs-badge').forEach(function (x) { x.remove(); });
      var tag = document.createElement('small');
      tag.textContent = it.dept;
      a.appendChild(tag);
      results.appendChild(a);
    });
    if (!results.children.length) {
      var p = document.createElement('p');
      p.className = 'ccs-noresults';
      p.textContent = 'لا توجد نتائج لـ «' + search.value.trim() + '»';
      results.appendChild(p);
    }
  }

  if (search && results) {
    search.addEventListener('input', runSearch);
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var first = results.querySelector('.ccs-item[href]');
        if (first) { e.preventDefault(); window.location.href = first.getAttribute('href'); }
      }
    });
  }
})();
