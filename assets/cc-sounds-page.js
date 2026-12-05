/* Notification sounds settings page (settings__profile__sounds.html), on top of cc-sounds.js.
   Redraws the per-event list for both tabs with the new tone set, adds a tone library to audition
   every tone, and makes volume / mute / quiet hours / status selects work. */
(function () {
  'use strict';
  const page = document.querySelector('.snd-page');
  const S = window.CCSound;
  if (!page || !S) return;

  const svg = (p, c) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${c || 'snd-i'}" aria-hidden="true">${p}</svg>`;
  const PLAY = svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>');
  const CHEV = svg('<path d="m6 9 6 6 6-6"/>');
  const CHECK = svg('<path d="M20 6 9 17l-5-5"/>', 'snd-i snd-tick');
  const OFF = svg('<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>');
  const BARS = '<span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  const toneName = (k) => (k === 'none' ? 'بدون صوت' : S.TONES[k]?.name || k);

  /** Plays a tone and animates the button that asked for it while it sounds. */
  function audition(tone, btn) {
    if (!tone || tone === 'none') return;
    const len = S.preview(tone) || 0.6;
    if (!btn) return;
    btn.classList.add('is-playing');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => btn.classList.remove('is-playing'), Math.max(350, len * 1000));
  }

  // ---------------------------------------------------------------- top settings card
  const range = page.querySelector('input[aria-label="مستوى الصوت"]');
  const pct = range && range.parentElement.querySelector('.tabular-nums');
  const muteBtn = [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === 'كتم الكل');
  const quiet = page.querySelector('[role="switch"][aria-label="لا صوت بين"]');
  const from = page.querySelector('input[aria-label="من"]');
  const to = page.querySelector('input[aria-label="إلى"]');
  const selects = [...page.querySelectorAll('select')];
  const banner = page.querySelector(':scope > .border-rose-200');

  function paintRange() {
    if (!range) return;
    const v = +range.value;
    range.style.setProperty('--p', v + '%');
    if (pct) pct.textContent = v + '%';
  }
  if (range) {
    range.classList.add('snd-range');
    range.value = S.prefs().volume;
    paintRange();
    range.addEventListener('input', () => { paintRange(); S.set({ volume: +range.value }); });
    range.addEventListener('change', () => audition(S.toneOf('visitor_arrived')));
  }
  if (muteBtn) {
    muteBtn.addEventListener('click', () => S.set({ muted: !S.prefs().muted }));
  }
  if (quiet) {
    quiet.addEventListener('click', () => S.set({ quiet: { enabled: !S.prefs().quiet.enabled } }));
    [from, to].forEach((inp) => inp && inp.addEventListener('change', () => S.set({ quiet: { from: from.value, to: to.value } })));
  }
  if (selects[0]) { selects[0].value = S.prefs().when_busy; selects[0].addEventListener('change', () => S.set({ when_busy: selects[0].value })); }
  if (selects[1]) { selects[1].value = S.prefs().when_offline; selects[1].addEventListener('change', () => S.set({ when_offline: selects[1].value })); }

  function paintTop() {
    const p = S.prefs();
    if (muteBtn) {
      muteBtn.setAttribute('aria-pressed', String(p.muted));
      muteBtn.classList.toggle('snd-muted', p.muted);
      muteBtn.lastChild.textContent = p.muted ? 'إلغاء الكتم' : 'كتم الكل';
    }
    if (quiet) {
      quiet.setAttribute('aria-checked', String(p.quiet.enabled));
      quiet.classList.toggle('snd-on', p.quiet.enabled);
      [from, to].forEach((i) => { if (i) i.disabled = !p.quiet.enabled; });
      if (from) from.value = p.quiet.from;
      if (to) to.value = p.quiet.to;
    }
    page.classList.toggle('snd-all-muted', p.muted);
    if (banner) banner.hidden = S.unlocked();
  }

  // ---------------------------------------------------------------- tone library
  const settingsCard = page.querySelector('section');
  const lib = document.createElement('section');
  lib.className = 'snd-lib';
  lib.innerHTML = '<header><div><h2>مكتبة النغمات</h2><p>نغمات موسيقية هادئة مصممة لبيئة العمل: واضحة بدون إزعاج، ومتناسقة مع بعضها. اضغط أي نغمة لسماعها.</p></div>' +
    '<button type="button" class="snd-ghost" data-snd-all>' + PLAY + 'استمع للكل</button></header>' +
    '<div class="snd-grid">' + Object.entries(S.TONES).map(([k, t]) =>
      `<button type="button" class="snd-tile" data-tone="${k}"><span class="snd-play">${PLAY}${BARS}</span>` +
      `<span class="snd-tile-t"><b>${t.name}</b><small>${t.hint}</small></span></button>`).join('') + '</div>';
  settingsCard.after(lib);
  lib.addEventListener('click', (e) => {
    const tile = e.target.closest('.snd-tile');
    if (tile) { audition(tile.dataset.tone, tile); return; }
    if (e.target.closest('[data-snd-all]')) {
      Object.keys(S.TONES).forEach((k, i) => setTimeout(() => audition(k, lib.querySelector(`[data-tone="${k}"]`)), i * 1300));
    }
  });

  // ---------------------------------------------------------------- per-event list
  const listCard = lib.nextElementSibling;
  const tabs = [...listCard.querySelectorAll('[role="tab"]')];
  const resetBtn = [...listCard.querySelectorAll('button')].find((b) => b.textContent.trim() === 'استعادة الافتراضي');
  const ul = listCard.querySelector('ul');
  ul.classList.add('snd-list');
  let group = 'visitors';

  function row(key, ev) {
    const tone = S.toneOf(key);
    const changed = tone !== ev.tone;
    return `<li class="snd-row" data-event="${key}">` +
      `<div class="snd-row-t"><p>${ev.label}${changed ? '<span class="snd-chg">مخصص</span>' : ''}</p><small>${ev.desc}</small></div>` +
      `<button type="button" class="snd-play-btn" data-snd-play aria-label="استمع: ${ev.label}" ${tone === 'none' ? 'disabled' : ''}>${PLAY}${BARS}</button>` +
      `<div class="snd-pick"><button type="button" class="snd-pick-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="نغمة: ${ev.label}">` +
      `${tone === 'none' ? OFF : '<span class="snd-wave" aria-hidden="true"><i></i><i></i><i></i></span>'}<span class="snd-pick-n">${toneName(tone)}</span>${CHEV}</button></div>` +
      '</li>';
  }
  function drawList() {
    ul.innerHTML = Object.entries(S.EVENTS).filter(([, v]) => v.group === group).map(([k, v]) => row(k, v)).join('');
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => {
    group = i === 0 ? 'visitors' : 'team';
    tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on));
      x.classList.toggle('snd-tab-on', on);
    });
    closeMenu();
    drawList();
  }));
  if (tabs[0]) tabs[0].classList.add('snd-tab-on');
  if (resetBtn) resetBtn.addEventListener('click', () => { S.reset(group); drawList(); });

  // ---------------------------------------------------------------- tone picker
  let menu = null, hoverT = null;
  function closeMenu() {
    if (!menu) return;
    menu.btn.setAttribute('aria-expanded', 'false');
    menu.el.remove();
    menu = null;
  }
  function openMenu(btn, key) {
    closeMenu();
    const cur = S.toneOf(key);
    const el = document.createElement('div');
    el.className = 'snd-menu';
    el.setAttribute('role', 'listbox');
    el.setAttribute('aria-label', 'اختر نغمة');
    el.innerHTML = '<p>مرّر لتسمع · اضغط للاختيار</p>' + ['none', ...Object.keys(S.TONES)].map((k) =>
      `<div role="option" tabindex="-1" data-tone="${k}" aria-selected="${k === cur}" class="${k === S.EVENTS[key].tone ? 'is-default' : ''}">` +
      `<span class="snd-mi">${k === 'none' ? OFF : PLAY + BARS}</span>` +
      `<span class="snd-mt"><b>${toneName(k)}</b><small>${k === 'none' ? 'لا يصدر صوت لهذا الحدث' : S.TONES[k].hint}</small></span>` +
      `${k === S.EVENTS[key].tone ? '<em>افتراضي</em>' : ''}${CHECK}</div>`).join('');
    btn.parentElement.appendChild(el);
    btn.setAttribute('aria-expanded', 'true');
    menu = { el, btn, key };
    const sel = el.querySelector('[aria-selected="true"]');
    if (sel) { sel.focus({ preventScroll: true }); sel.scrollIntoView({ block: 'nearest' }); }

    el.addEventListener('mouseover', (e) => {
      const o = e.target.closest('[role="option"]');
      if (!o || o.dataset.tone === 'none' || o === el._last) return;
      el._last = o;
      clearTimeout(hoverT);
      hoverT = setTimeout(() => audition(o.dataset.tone, o), 140);
    });
    el.addEventListener('mouseleave', () => { el._last = null; clearTimeout(hoverT); });
    el.addEventListener('click', (e) => {
      const o = e.target.closest('[role="option"]');
      if (!o) return;
      choose(key, o.dataset.tone);
    });
    el.addEventListener('keydown', (e) => {
      const opts = [...el.querySelectorAll('[role="option"]')];
      const i = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length];
        n.focus();
        audition(n.dataset.tone, n);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (opts[i]) choose(key, opts[i].dataset.tone);
      } else if (e.key === 'Escape') {
        closeMenu(); btn.focus();
      }
    });
  }
  function choose(key, tone) {
    S.set({ events: { [key]: tone } });
    closeMenu();
    drawList();
    const li = ul.querySelector(`[data-event="${key}"]`);
    if (li) { li.classList.add('is-saved'); setTimeout(() => li.classList.remove('is-saved'), 1200); }
    audition(tone, li && li.querySelector('[data-snd-play]'));
  }

  ul.addEventListener('click', (e) => {
    const li = e.target.closest('.snd-row');
    if (!li) return;
    if (e.target.closest('[data-snd-play]')) audition(S.toneOf(li.dataset.event), e.target.closest('[data-snd-play]'));
    const pick = e.target.closest('.snd-pick-btn');
    if (pick) {
      if (menu && menu.btn === pick) closeMenu(); else openMenu(pick, li.dataset.event);
    }
  });
  document.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.snd-pick')) closeMenu(); });

  drawList();
  paintTop();
  S.onChange(paintTop);
})();
