/* ClickChat inbox behaviour for the static snapshot:
   rows open the conversation page, reply / internal-note switch, details panel toggle. */
(function () {
  'use strict';

  /* ---------------------------------------------------------- list rows open the conversation */
  document.querySelectorAll('.cci-row[data-href]').forEach(function (row) {
    function go(e) {
      if (e.target.closest('button')) return; // the row's own options button
      window.location.href = row.getAttribute('data-href');
    }
    row.addEventListener('click', go);
    row.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); }
    });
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
        chan.querySelector('span').textContent = label;
        chan.classList.toggle('filtered', label !== 'كل القنوات');
      }
      setMenu(false);
      chan.focus();
    });
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('.cci-chan-wrap')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); chan.focus(); }
    });
  }

  var conv = document.querySelector('.cci-conv');
  if (!conv) return;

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
  }
  function setInfo(show) {
    if (wide.matches) {
      conv.classList.toggle('info-closed', !show);
      try { localStorage.setItem(KEY, show ? '0' : '1'); } catch (e) {}
    } else {
      conv.classList.toggle('info-open', show);
    }
    sync();
  }
  try { if (localStorage.getItem(KEY) === '1') conv.classList.add('info-closed'); } catch (e) {}
  toggles.forEach(function (t) {
    t.addEventListener('click', function () {
      var mode = t.getAttribute('data-cci-info');
      setInfo(mode === 'close' ? false : !infoShown());
    });
  });
  var scrim = conv.querySelector('.cci-scrim');
  if (scrim) scrim.addEventListener('click', function () { setInfo(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && conv.classList.contains('info-open')) setInfo(false);
  });
  (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function () {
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
    send.setAttribute('aria-label', ta.value.trim() ? (box.classList.contains('is-note') ? 'حفظ الملاحظة' : 'إرسال') : 'تسجيل رسالة صوتية');
  }
  if (ta) {
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); }
    });
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var note = tab.getAttribute('data-mode') === 'note';
        tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
        box.classList.toggle('is-note', note);
        ta.placeholder = note ? 'ملاحظة داخلية، العميل لا يراها… اذكر زملاءك بـ @' : 'اكتب رسالة… أو / للردود الجاهزة';
        ta.focus();
        grow();
      });
    });
    grow();
  }

  /* start at the latest message */
  var sc = conv.querySelector('.cci-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
})();
