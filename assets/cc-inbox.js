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
      if (ta.value.trim() || box.classList.contains('is-note')) return;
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
    rec.querySelector('.cci-rec-send').addEventListener('click', stopRec);
  }

  /* start at the latest message */
  var sc = conv.querySelector('.cci-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
})();
