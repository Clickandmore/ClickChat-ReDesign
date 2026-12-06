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
  function hideRow(row, msg) {
    var wasActive = row.classList.contains('is-active');
    row.classList.add('is-gone');
    ltoastShow(msg, function () { row.classList.remove('is-gone'); ltoastShow('أُعيدت المحادثة إلى القائمة'); });
    return wasActive;
  }
  function rowAct(act, row) {
    var vis = row.getAttribute('data-visitor');
    var href = (row.getAttribute('data-href') || '').split('#')[0];
    var ico = function (n) { var b = rmenu && rmenu.querySelector('[data-row-act="' + n + '"] svg'); return b ? b.outerHTML : ''; };
    switch (act) {
      case 'ignore': hideRow(row, 'تم تجاهل المحادثة، وسجلها محفوظ في ملف الزائر وفي «المغلقة»'); break;
      case 'close': hideRow(row, 'أُغلقت المحادثة ونُقلت إلى «المغلقة»'); break;
      case 'archive': hideRow(row, 'تمت أرشفة المحادثة، وستعود عند مراسلة العميل'); break;
      case 'delete':
        if (window.confirm('حذف المحادثة نهائياً؟ ستُحذف جميع الرسائل والملاحظات من النظام ولا يمكن استرجاعها.')) {
          row.classList.add('is-gone'); ltoastShow('تم حذف المحادثة نهائياً (للعرض فقط)');
        }
        break;
      case 'pin': row.classList.toggle('is-pinned'); rowIcon(row, 'cci-rpin', row.classList.contains('is-pinned'), ico('pin'));
        if (row.classList.contains('is-pinned')) row.parentNode.insertBefore(row, row.parentNode.querySelector('.cci-row'));
        ltoastShow(row.classList.contains('is-pinned') ? 'تم تثبيت المحادثة أعلى القائمة' : 'أُلغي تثبيت المحادثة'); break;
      case 'star': row.classList.toggle('is-starred'); rowIcon(row, 'cci-rstar', row.classList.contains('is-starred'), ico('star'));
        ltoastShow(row.classList.contains('is-starred') ? 'تم تمييز المحادثة بنجمة' : 'أُزيلت النجمة'); break;
      case 'unread':
        var on = !row.classList.contains('is-unread'); row.classList.toggle('is-unread', on);
        var badge = row.querySelector('.cci-unread'), ob = row.querySelector('[aria-label="خيارات المحادثة"]');
        if (on && !badge && ob) { badge = document.createElement('span'); badge.className = 'cci-unread'; badge.textContent = '1'; ob.parentNode.insertBefore(badge, ob); }
        if (!on && badge) badge.remove();
        ltoastShow(on ? 'تم تمييز المحادثة كغير مقروءة' : 'تم تمييز المحادثة كمقروءة'); break;
      case 'block': ltoastShow(vis ? 'تم حظر الزائر من دردشة الموقع' : 'تم حظر الرقم من الردود الآلية'); break;
      case 'transfer': window.location.href = href + '#transfer'; break;
      case 'snooze': window.location.href = href + '#snooze'; break;
      case 'handoff': window.location.href = href + '#handoff'; break;
    }
  }
  if (rmenu) {
    document.querySelectorAll('.cci-row').forEach(function (row) {
      var ob = row.querySelector('[aria-label="خيارات المحادثة"]');
      if (ob) ob.setAttribute('aria-haspopup', 'menu');
      row.addEventListener('click', function (e) {
        var q = e.target.closest('.cci-rq');
        if (q) { e.stopPropagation(); rowAct(q.getAttribute('data-row-act'), row); return; }
        if (!e.target.closest('[aria-label="خيارات المحادثة"]')) return;
        e.stopPropagation();
        var reopen = rmenu.hidden || mrow !== row;
        closeRmenu();
        if (!reopen) return;
        mrow = row; row.classList.add('menu-open');
        var vis = row.getAttribute('data-visitor');
        rmenu.querySelectorAll('.cci-rmenu-vis').forEach(function (g) { g.hidden = g.getAttribute('data-vis') !== vis; });
        rmenu.querySelectorAll('[data-on]').forEach(function (b) {
          var act = b.getAttribute('data-row-act');
          var on = row.classList.contains(act === 'pin' ? 'is-pinned' : act === 'star' ? 'is-starred' : 'is-unread');
          if (!b.hasAttribute('data-off')) b.setAttribute('data-off', b.querySelector('span').textContent);
          b.querySelector('span').textContent = on ? b.getAttribute('data-on') : b.getAttribute('data-off');
        });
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
  if (ltoast) ltoast.querySelector('button').addEventListener('click', function () { var f = undoFn; undoFn = null; ltoast.hidden = true; if (f) f(); });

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
        ta.placeholder = note ? 'ملاحظة داخلية، العميل لا يراها… اذكر زملاءك بـ @' : 'اكتب رسالة… أو / للردود الجاهزة';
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
        who: msg.classList.contains('out') ? 'أنت' : (document.querySelector('.cci-who b') || {}).textContent,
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
    document.addEventListener('keydown', function (e) {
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
    document.addEventListener('click', function (e) { if (!attMenu.hidden && !e.target.closest('.cci-att-wrap')) setAtt(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !attMenu.hidden) { setAtt(false); att.focus(); } });
  }

  /* ---------------------------------------------------------- voice recording (demo: no microphone access) */
  var rec = conv.querySelector('.cci-rec');
  if (rec && send && box) {
    var recWave = rec.querySelector('.cci-rec-wave');
    var recTime = rec.querySelector('time');
    var timer = null, secs = 0;
    function stopRec() {
      clearInterval(timer); timer = null;
      box.classList.remove('is-rec'); rec.hidden = true;
      ta.focus();
    }
    send.addEventListener('click', function () {
      if (ta.value.trim()) { if (conv.cciSendText) conv.cciSendText(); return; }
      if (box.classList.contains('is-note') || conv.getAttribute('data-kind') === 'web') return;
      box.classList.add('is-rec'); rec.hidden = false; secs = 0;
      recWave.innerHTML = ''; recTime.textContent = '0:00';
      var tick = 0;
      timer = setInterval(function () {
        var bar = document.createElement('i');
        bar.style.height = (20 + Math.round(Math.random() * 80)) + '%';
        recWave.appendChild(bar);
        if (recWave.children.length > 80) recWave.removeChild(recWave.firstChild);
        if (++tick % 8 === 0) recTime.textContent = fmt(++secs);
      }, 125);
      rec.querySelector('.cci-rec-send').focus();
    });
    rec.querySelector('.cci-rec-x').addEventListener('click', stopRec);
    rec.querySelector('.cci-rec-send').addEventListener('click', function () {
      var t = recTime.textContent;
      stopRec();
      if (conv.cciAppend) conv.cciAppend('out', '<span class="cci-sentvoice">' + (window.CCI_ICONS ? '' : '') + '🎤 رسالة صوتية · ' + t + '</span>');
    });
  }

  /* ========================================================== conversation options
     Popovers (data-pop), dialogs (data-open / data-modal), toasts (data-toast), message actions,
     search in chat, quick replies, emoji, AI suggestion, website-visitor states + WhatsApp handoff. */
  var thread = conv.querySelector('.cci-thread');
  var scroll = conv.querySelector('.cci-scroll');
  var toastEl = conv.querySelector('.cci-toast');
  var toastT = null;
  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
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
    addTools(el);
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
      t.click();
    });
  });
  document.addEventListener('click', function (e) {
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
        var pill = conv.querySelector('[data-pop="transfer"]');
        pill.querySelector('.cci-pl').textContent = name || 'غير مسندة';
        var mini = pill.querySelector('.cci-mini');
        mini.textContent = b.getAttribute('data-initials') || '؟';
        conv.querySelectorAll('.cci-owner-n').forEach(function (o) { o.textContent = name || 'غير مسندة'; });
        conv.querySelectorAll('.cci-owner .cci-mini').forEach(function (o) { o.textContent = b.getAttribute('data-initials') || '؟'; });
        append('sys', '<span>' + (name ? 'حُوّلت المحادثة إلى ' + esc(name) + (note ? ' · «' + esc(note) + '»' : '') : 'أُلغي إسناد المحادثة') + '</span>');
        toast(name ? 'تم التحويل' : 'أُلغي الإسناد');
        trPop.querySelector('.cci-pnote').value = '';
        closePop();
      });
    });
  }

  /* snooze */
  conv.querySelectorAll('[data-snooze]').forEach(function (b) {
    b.addEventListener('click', function () {
      var when = b.getAttribute('data-snooze');
      var st = conv.querySelector('.cci-st-v'); if (st) st.textContent = 'مؤجلة';
      var sub = conv.querySelector('.cci-sub-t'); if (sub) sub.textContent = 'مؤجلة حتى ' + when;
      append('sys', '<span>أُجّلت المحادثة حتى ' + esc(when) + '، وستعود فور مراسلة العميل</span>');
      toast('أُجلت المحادثة حتى ' + when);
      closePop();
    });
  });
  var dt = conv.querySelector('.cci-pdate input');
  if (dt) dt.addEventListener('change', function () {
    if (!dt.value) return;
    var d = new Date(dt.value);
    var when = d.toLocaleString('ar-SA-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    append('sys', '<span>أُجّلت المحادثة حتى ' + esc(when) + '</span>');
    toast('أُجلت المحادثة');
    closePop();
  });

  /* close / reopen */
  var closed = false;
  conv.querySelectorAll('[data-act="close"]').forEach(function (b) {
    b.addEventListener('click', function () {
      closed = !closed;
      conv.querySelectorAll('[data-act="close"] span').forEach(function (s) { s.textContent = closed ? 'إعادة فتح' : (s.closest('.cci-links') ? 'إغلاق المحادثة' : 'إغلاق'); });
      var st = conv.querySelector('.cci-st-v'); if (st) st.textContent = closed ? 'مغلقة' : 'مفتوحة';
      append('sys', '<span>' + (closed ? 'أُغلقت المحادثة' : 'أُعيد فتح المحادثة') + '</span>');
      toast(closed ? 'أُغلقت المحادثة' : 'أعيد فتح المحادثة');
    });
  });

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
  function openModal(key) {
    var m = conv.querySelector('[data-modal="' + key + '"]');
    if (!m) return;
    closePop();
    closeAtt();
    lastFocus = document.activeElement;
    m.hidden = false;
    if (key === 'template') renderTpl();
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
  document.addEventListener('keydown', function (e) {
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
      toast('أُرسل القالب');
    },
    forward: function (m) {
      var picked = Array.prototype.map.call(m.querySelectorAll('input[type="checkbox"]:checked'), function (c) { return c.dataset.n; });
      if (!picked.length) { toast('اختر جهة اتصال'); return false; }
      toast('أُعيد توجيهها إلى ' + picked.join('، '));
      m.querySelectorAll('input:checked').forEach(function (c) { c.checked = false; });
    },
    handoff: function () { setState('moved'); toast('أُرسل القالب عبر واتساب، ونُقلت المحادثة'); }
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
  if (fileIn) fileIn.addEventListener('change', function () {
    var f = fileIn.files[0];
    if (!f) return;
    var kb = Math.max(1, Math.round(f.size / 1024));
    append('out', '<span class="cci-file"><span>' + esc((f.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase()) + '</span><span><b>' + esc(f.name) + '</b><small><bdi dir="ltr">' + kb + ' KB</bdi></small></span></span>');
    fileIn.value = '';
  });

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
  document.addEventListener('click', function (e) { if (mmenu && !mmenu.contains(e.target) && !e.target.closest('.cci-mtools')) hideMenu(); });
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
      setTimeout(function () { fm.querySelector('.cci-meta').innerHTML = now() + tickSvg; toast('أُرسلت الرسالة'); }, 900);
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
      bar.hidden = false; bar.querySelector('.cci-pinned-t').textContent = txt; bar.cciTarget = m;
      toast('ثُبّتت الرسالة للفريق');
    } else if (k === 'star') {
      var on = m.classList.toggle('starred');
      var n = conv.querySelector('.cci-star-n');
      if (n) n.textContent = scroll.querySelectorAll('.cci-msg.starred').length;
      toast(on ? 'مُيّزت بنجمة' : 'أُزيلت النجمة');
    } else if (k === 'note' || k === 'discuss') {
      append('note', (k === 'discuss' ? '<b>نقاش على رسالة:</b> ' : '') + '«' + esc(txt) + '»' + (k === 'discuss' ? ' — <mark>@سارة</mark> ما رأيك؟' : ''));
    } else if (k === 'canned') toast('حُفظت كرد سريع، ويمكن استدعاؤها بـ /');
    else if (k === 'link') toast('تم نسخ رابط الرسالة');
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
      var both = b.getAttribute('data-del') === 'both';
      if (both && !m.classList.contains('out')) { toast('الحذف لدى الطرفين متاح للرسائل المرسلة منك فقط'); return; }
      m.querySelector('.cci-bub').innerHTML = '<span class="cci-deleted">🚫 حُذفت هذه الرسالة</span>';
      m.classList.remove('media');
      var rr = m.querySelector('.cci-reacts'); if (rr) rr.remove();
      closeModal(b.closest('.cci-modal'));
      toast(both ? 'حُذفت من الوارد، وطُلب حذفها من جهاز العميل' : 'حُذفت من الوارد فقط');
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
      var el = append('out', q + esc(v));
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
    document.addEventListener('click', function (e) { if (!qr.hidden && !qr.contains(e.target) && e.target !== ta) { qr.hidden = true; qr.cciManual = false; } });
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
    document.addEventListener('click', function (e) { if (!emo.hidden && !emo.contains(e.target)) emo.hidden = true; });
  }

  /* ---------------------------------------------------------- AI */
  var sug = conv.querySelector('.cci-suggest');
  var SUGGEST = conv.getAttribute('data-kind') === 'web'
    ? 'مدة التنفيذ من 10 إلى 14 يوم عمل من استلام المحتوى، وتشمل التصميم والربط مع واتساب والدفع عند الاستلام. هل تودّ أن أرسل لك نماذج من متاجر نفّذناها؟'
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
        if (s2) { s2.open = true; s2.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); flash(s2); }
        if (window.matchMedia('(max-width: 1279.98px)').matches) conv.classList.add('info-open');
        toast('الملخص في لوحة التفاصيل');
      } else if (k === 'translate') {
        var last = Array.prototype.filter.call(scroll.querySelectorAll('.cci-msg.in'), function (m) { return !m.hidden; }).pop();
        if (last && !last.querySelector('.cci-tr2')) {
          var p = document.createElement('p'); p.className = 'cci-tr cci-tr2';
          p.textContent = 'EN: ' + (conv.getAttribute('data-kind') === 'web' ? 'Okay, and how long does it take?' : 'This is the shop location if you want to visit us');
          last.querySelector('.cci-bub').insertBefore(p, last.querySelector('.cci-meta'));
        }
      } else if (k === 'improve') {
        if (!ta.value.trim()) { toast('اكتب رسالتك أولاً ثم حسّن صياغتها'); ta.focus(); return; }
        ta.value = ta.value.trim().replace(/^/, 'أهلاً بك، ') + ' 🌷';
        ta.dispatchEvent(new Event('input'));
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

  /* ---------------------------------------------------------- website visitor states */
  var STATES = {
    online: { pres: 'متصل الآن · يتصفح «الأسعار»', kv: 'متصل · يتصفح «الأسعار»', on: true },
    'online-nophone': { pres: 'متصل الآن · يتصفح «الأسعار»', kv: 'متصل · يتصفح «الأسعار»', on: true },
    'left-phone': { pres: 'غادر الموقع منذ 3 دقائق', kv: 'غادر · آخر صفحة «الأسعار» 10:52 ص', on: false },
    left: { pres: 'غادر الموقع منذ 3 دقائق', kv: 'غادر · آخر صفحة «الأسعار» 10:52 ص', on: false },
    moved: { pres: 'نُقلت إلى واتساب', kv: 'غادر · المحادثة مستمرة على واتساب', on: false },
    ignored: { pres: 'غادر الموقع · تم التجاهل', kv: 'غادر · المحادثة متجاهلة والسجل محفوظ', on: false }
  };
  function setState(st) {
    if (conv.getAttribute('data-kind') !== 'web') return;
    conv.setAttribute('data-st', st);
    conv.querySelectorAll('[data-show]').forEach(function (el) {
      el.hidden = el.getAttribute('data-show').split(' ').indexOf(st) === -1;
    });
    var s3 = STATES[st];
    conv.querySelectorAll('.cci-pres').forEach(function (p) { p.classList.toggle('off', !s3.on); });
    conv.querySelectorAll('.cci-pres-t').forEach(function (p) { p.textContent = s3.pres; });
    var kv = conv.querySelector('.cci-pres-kv'); if (kv) kv.textContent = s3.kv;
    document.querySelectorAll('.cci-row.is-active .cci-live').forEach(function (l) { l.hidden = !s3.on; });
    conv.querySelectorAll('.cci-demo [data-st]').forEach(function (b) {
      var on = b.getAttribute('data-st') === st || (st === 'moved' && b.getAttribute('data-st') === 'left-phone') || (st === 'ignored' && b.getAttribute('data-st') === 'left');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    scroll.querySelectorAll('.cci-msg[data-show]').forEach(function (m) { if (!m.hidden) addTools(m); });
    toBottom();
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
  /* visitor left with no number: dismiss the chat from the inbox, keep the history */
  function rowOf() { return document.querySelector('.cci-row.is-active'); }
  conv.querySelectorAll('[data-act="ignore"]').forEach(function (b) {
    b.addEventListener('click', function () {
      append('sys', 'تم تجاهل المحادثة · أنت · ' + now() + ' · السجل محفوظ');
      var r = rowOf(); if (r) r.classList.add('is-ignored');
      setState('ignored');
      toast('أُزيلت من الوارد، والسجل محفوظ في ملف الزائر وفي «المغلقة»');
    });
  });
  conv.querySelectorAll('[data-act="unignore"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var sys = scroll.querySelectorAll('.cci-sys.event'), last = sys[sys.length - 1];
      if (last && last.textContent.indexOf('تم تجاهل') === 0) last.remove();
      var r = rowOf(); if (r) r.classList.remove('is-ignored');
      setState('left');
      toast('أُعيدت المحادثة إلى الوارد');
    });
  });
  var hash = window.location.hash.slice(1);
  if (conv.getAttribute('data-kind') === 'web') setState(STATES[hash] ? hash : 'online');
  setTimeout(function () {
    var open = { transfer: '[data-pop="transfer"]', snooze: '[data-pop="snooze"]', handoff: '[data-open="handoff"]' }[hash];
    var btn = open && [].filter.call(conv.querySelectorAll(open), function (b) { return b.offsetParent; })[0];
    if (!btn && hash === 'transfer') btn = conv.querySelector('[data-pop-proxy="transfer"]');
    if (btn) btn.click();
  }, 50);

  /* start at the latest message */
  var sc = conv.querySelector('.cci-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
})();
