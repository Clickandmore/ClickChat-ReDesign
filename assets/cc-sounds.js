/* ClickChat notification sounds, made in the browser with the Web Audio API (0 KB of audio files).

   Why they sound better than the old set
     * musical tones (bells, marimba, glass) built from real partial ratios instead of raw
       square / sawtooth waves and white noise
     * every voice has a soft attack and a natural exponential decay, so nothing clicks
     * one shared chain: high-pass 110 Hz -> soft compressor -> volume, plus a short synthetic
       room reverb mixed in low, so all tones sit at the same loudness and feel like one family
     * notes are tuned to one key (C major) so tones that overlap never clash

   API: window.CCSound
     play(eventKey)          plays the event's tone if settings allow (once per 3 s for visitor events)
     preview(toneKey)        plays a tone now, ignoring mute and throttle (settings page)
     TONES, EVENTS, prefs(), set(changes), reset(), onChange(fn), unlocked()

   Settings are kept in localStorage (cc.sound.prefs) and shared with other tabs. */
(function () {
  'use strict';

  const KEY = 'cc.sound.prefs';
  const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5,
              D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760, C7: 2093 };

  // Partial recipes: [frequency ratio, loudness, decay multiplier]
  const P = {
    soft:    [[1, 1, 1], [2, 0.12, 0.5]],
    bell:    [[1, 1, 1], [2, 0.28, 0.6], [3, 0.1, 0.4], [4.2, 0.05, 0.25]],
    glass:   [[1, 1, 1], [2.76, 0.32, 0.55], [5.4, 0.14, 0.3], [8.93, 0.05, 0.18]],
    marimba: [[1, 1, 1], [3.93, 0.3, 0.22], [9.2, 0.06, 0.07]],
  };

  let ctx = null, input = null, volume = null, noiseBuf = null;

  function impulse(c, seconds, decay) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = last * 0.55 + (Math.random() * 2 - 1) * 0.45; // a little darker than white noise
        d[i] = last * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  /** The shared output chain: high-pass -> gentle top cut -> compressor -> volume, plus a low room reverb. */
  function chain(c) {
    const inp = c.createGain();
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const top = c.createBiquadFilter(); top.type = 'highshelf'; top.frequency.value = 7000; top.gain.value = -4;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.25;
    const vol = c.createGain();
    inp.connect(hp).connect(top).connect(comp);
    const verb = c.createConvolver(); verb.buffer = impulse(c, 1.4, 3.4);
    const send = c.createBiquadFilter(); send.type = 'highpass'; send.frequency.value = 400;
    const wet = c.createGain(); wet.gain.value = 0.2;
    inp.connect(send).connect(verb).connect(wet).connect(comp);
    comp.connect(vol).connect(c.destination);
    return { inp, vol };
  }

  function audio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
    const c = chain(ctx);
    input = c.inp; volume = c.vol;
    applyVolume();
    return ctx;
  }

  function applyVolume() {
    if (!volume) return;
    const v = Math.max(0, Math.min(1, (state.prefs.volume ?? 70) / 100));
    volume.gain.setTargetAtTime(v * v * 1.4, ctx.currentTime, 0.02); // perceptual curve
  }

  function out(pan) {
    if (!pan || !ctx.createStereoPanner) return input;
    const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(input);
    return p;
  }

  function envelope(t, attack, decay, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  /** A pitched note made of partials. */
  function note(t, f, o) {
    o = o || {};
    const d = o.d ?? 0.6, g = o.g ?? 0.2, a = o.a ?? 0.005;
    const dest = out(o.pan);
    let tail = 0;
    for (const [ratio, amp, dm] of (o.partials || P.soft)) {
      const len = d * dm;
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(f * ratio, t);
      if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide * ratio, t + (o.glideT ?? len * 0.5));
      const env = envelope(t, a, len, g * amp);
      let node = osc;
      if (o.lowpass) {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lowpass;
        osc.connect(lp); node = lp;
      }
      node.connect(env).connect(dest);
      osc.start(t); osc.stop(t + a + len + 0.05);
      tail = Math.max(tail, a + len);
    }
    return tail;
  }

  /** A filtered breath of air (used under the transfer tone). */
  function air(t, o) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = o.q ?? 1.2;
    bp.frequency.setValueAtTime(o.f1, t); bp.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(o.g, t + o.d * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(bp).connect(env).connect(out(o.pan));
    src.start(t); src.stop(t + o.d + 0.05);
    return o.d;
  }

  // name: shown in the picker; hint: what it sounds like.
  // trim (dB) evens out loudness: every tone measures about -20 dBFS RMS at full volume (CCSound.measure),
  // the timeout alert a little louder, the farewell a little softer.
  const TONES = {
    breeze:   { trim: 4, name: 'نسمة', hint: 'نغمتان ناعمتان صاعدتان', render: (t) => Math.max(
                  note(t, N.A5, { d: 0.55, g: 0.17, partials: P.bell, pan: -0.15 }),
                  0.1 + note(t + 0.1, N.E6, { d: 0.75, g: 0.15, partials: P.bell, pan: 0.15 })) },
    droplet:  { trim: 0, name: 'قطرة', hint: 'قطرتا ماء خفيفتان', render: (t) => Math.max(
                  note(t, 620, { d: 0.14, g: 0.3, glide: 1500, glideT: 0.05, a: 0.003 }),
                  0.11 + note(t + 0.11, 820, { d: 0.16, g: 0.24, glide: 1900, glideT: 0.05, a: 0.003 })) },
    crystal:  { trim: 5.6, name: 'كريستال', hint: 'رنين زجاجي صافٍ', render: (t) => Math.max(
                  note(t, N.G6, { d: 1.1, g: 0.11, partials: P.glass, pan: 0.1 }),
                  0.07 + note(t + 0.07, N.C7, { d: 0.9, g: 0.06, partials: P.glass, pan: -0.1 })) },
    marimba:  { trim: -4.6, name: 'ماريمبا', hint: 'ضربتان خشبيتان دافئتان', render: (t) => Math.max(
                  note(t, N.G5, { d: 0.5, g: 0.3, partials: P.marimba, a: 0.003 }),
                  0.12 + note(t + 0.12, N.C6, { d: 0.6, g: 0.3, partials: P.marimba, a: 0.003 })) },
    welcome:  { trim: 0, name: 'ترحيب', hint: 'لحن قصير من أربع نغمات', render: (t) => {
                  const notes = [N.C5, N.E5, N.G5, N.C6];
                  return Math.max(...notes.map((f, i) => i * 0.09 + note(t + i * 0.09, f,
                    { d: i === 3 ? 0.9 : 0.4, g: 0.2, partials: P.marimba, a: 0.003, pan: (i - 1.5) * 0.12 }))); } },
    chime:    { trim: 0, name: 'جرس الاستقبال', hint: 'جرس مكتب هادئ', render: (t) => Math.max(
                  note(t, N.E6, { d: 1.4, g: 0.16, partials: P.bell }),
                  note(t, N.E6 * 1.003, { d: 1.2, g: 0.05, partials: P.soft })) },
    farewell: { trim: 1, name: 'وداع', hint: 'نغمتان هابطتان خافتتان', render: (t) => Math.max(
                  note(t, N.E6, { d: 0.35, g: 0.1, partials: P.soft, lowpass: 4000 }),
                  0.12 + note(t + 0.12, N.B5, { d: 0.5, g: 0.09, partials: P.soft, lowpass: 3500 })) },
    pop:      { trim: 7.6, name: 'فقاعة', hint: 'فقاعة قصيرة جداً', render: (t) =>
                  note(t, 420, { d: 0.1, g: 0.34, glide: 980, glideT: 0.04, a: 0.002 }) },
    mention:  { trim: 2, name: 'إشارة', hint: 'نقرتان سريعتان لامعتان', render: (t) => Math.max(
                  note(t, N.G6, { d: 0.18, g: 0.14, partials: P.glass, a: 0.002 }),
                  0.08 + note(t + 0.08, N.C7, { d: 0.3, g: 0.14, partials: P.glass, a: 0.002 })) },
    handover: { trim: 3, name: 'تحويل', hint: 'نسمة هواء ثم جرس', render: (t) => Math.max(
                  air(t, { d: 0.32, g: 0.05, f1: 500, f2: 3200, pan: -0.3 }),
                  0.22 + note(t + 0.22, N.C6, { d: 0.6, g: 0.14, partials: P.bell, pan: 0.2 }),
                  0.3 + note(t + 0.3, N.G6, { d: 0.7, g: 0.08, partials: P.bell, pan: 0.2 })) },
    alert:    { trim: 1, name: 'تنبيه', hint: 'تنبيه واضح يتكرر مرتين', render: (t) => {
                  let end = 0;
                  [0, 0.5].forEach((o) => {
                    end = Math.max(end, o + note(t + o, N.D6, { d: 0.22, g: 0.2, partials: P.marimba, a: 0.003 }));
                    end = Math.max(end, o + 0.13 + note(t + o + 0.13, N.A5, { d: 0.3, g: 0.2, partials: P.marimba, a: 0.003 }));
                  });
                  return end; } },
    close:    { trim: 2, name: 'إغلاق', hint: 'نقرة منخفضة ثم نغمتان', render: (t) => Math.max(
                  note(t, 150, { d: 0.16, g: 0.3, glide: 70, glideT: 0.14, a: 0.003 }),
                  0.06 + note(t + 0.06, N.G5, { d: 0.3, g: 0.12, partials: P.marimba }),
                  0.16 + note(t + 0.16, N.C5, { d: 0.45, g: 0.12, partials: P.marimba })) },
  };

  // group: which tab of the settings page lists it.
  const EVENTS = {
    visitor_arrived:  { group: 'visitors', tone: 'breeze',   label: 'وصول زائر إلى الموقع', desc: 'زائر جديد فتح موقعك الآن.' },
    visitor_left:     { group: 'visitors', tone: 'farewell', label: 'مغادرة زائر الموقع', desc: 'زائر أغلق موقعك أو غاب عنه.' },
    visitor_returned: { group: 'visitors', tone: 'marimba',  label: 'عودة زائر سابق (عائد)', desc: 'زائر زار موقعك من قبل عاد الآن.' },
    visitor_campaign: { group: 'visitors', tone: 'crystal',  label: 'وصول زائر من حملة إعلانية', desc: 'زائر جاء من إعلان مدفوع أو رابط حملة.' },
    webchat_new:      { group: 'visitors', tone: 'welcome',  label: 'محادثة جديدة واردة من الموقع', desc: 'أول رسالة من زائر في محادثة جديدة. تدعم نغمة مخصصة.' },
    chat_message:     { group: 'visitors', tone: 'droplet',  label: 'رسالة جديدة من العميل في محادثة جارية', desc: 'رسالة في محادثة موقع مفتوحة لك أو غير مسندة.' },
    social_message:   { group: 'visitors', tone: 'pop',      label: 'رسالة واردة على واتساب أو إنستغرام أو ماسنجر', desc: 'رسالة جديدة على قنوات التواصل.' },
    chat_timeout:     { group: 'visitors', tone: 'alert',    label: 'تنبيه قبل انتهاء مهلة المحادثة الواردة دون رد', desc: 'آخر 10 ثوانٍ قبل انتهاء مهلة الرد.' },
    chat_ended:       { group: 'visitors', tone: 'close',    label: 'أنهى العميل المحادثة', desc: 'العميل أنهى المحادثة بنفسه.' },
    chat_abandoned:   { group: 'visitors', tone: 'farewell',    label: 'أغلق العميل النافذة دون إنهاء المحادثة', desc: 'العميل غادر والمحادثة ما زالت مفتوحة.' },
    assigned:         { group: 'team', tone: 'chime',    label: 'أُسندت إليك محادثة', desc: 'محادثة جديدة صارت مسؤوليتك.' },
    transferred:      { group: 'team', tone: 'handover', label: 'حُوّلت إليك محادثة', desc: 'زميل حوّل لك محادثة جارية.' },
    bot_handover:     { group: 'team', tone: 'handover', label: 'الروبوت سلّمك محادثة', desc: 'العميل طلب موظفاً أو لم يجد الروبوت إجابة.' },
    team_chat:        { group: 'team', tone: 'pop',      label: 'رسالة في دردشة الفريق', desc: 'رسالة جديدة من زميل.' },
    mention:          { group: 'team', tone: 'mention',  label: 'إشارة إليك ‎@‎', desc: 'زميل ذكر اسمك في ملاحظة أو رسالة.' },
    missed_assigned:  { group: 'team', tone: 'alert',    label: 'محادثة مسندة لك بلا رد', desc: 'مرّت مدة الرد ولم ترد على محادثة مسندة إليك.' },
  };

  const DEFAULTS = {
    volume: 70, muted: false,
    quiet: { enabled: false, from: '22:00', to: '07:00' },
    when_busy: 'play', when_offline: 'mute',
    events: Object.fromEntries(Object.entries(EVENTS).map(([k, v]) => [k, v.tone])),
  };

  function merge(p) {
    p = p || {};
    return { ...DEFAULTS, ...p, quiet: { ...DEFAULTS.quiet, ...(p.quiet || {}) }, events: { ...DEFAULTS.events, ...(p.events || {}) } };
  }
  function load() { try { return merge(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return merge(null); } }

  const state = { prefs: load(), unlocked: false };
  const listeners = new Set();
  const last = {};
  const emit = () => listeners.forEach((fn) => { try { fn(state); } catch (e) { /* ignore */ } });

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state.prefs)); } catch (e) { /* ignore */ }
  }
  window.addEventListener('storage', (e) => { if (e.key === KEY) { state.prefs = load(); applyVolume(); emit(); } });

  // Browsers keep audio off until the first click or key press on the page.
  function unlock() {
    const c = audio();
    if (!c) return;
    const done = () => { if (!state.unlocked && c.state === 'running') { state.unlocked = true; emit(); } };
    if (c.state !== 'running') c.resume().then(done).catch(() => {}); else done();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));

  /** Schedules a tone through its loudness trim, so every tone lands near the same level. */
  function play(tone, t) {
    const saved = input;
    const g = ctx.createGain();
    g.gain.value = Math.pow(10, (TONES[tone].trim || 0) / 20);
    g.connect(input);
    input = g;
    try { return TONES[tone].render(t); } finally { input = saved; }
  }

  function render(tone) {
    const c = audio();
    if (!c || !TONES[tone]) return 0;
    if (c.state === 'running') return play(tone, c.currentTime + 0.02);
    // Still waking up (the click that unlocks audio is often the same click that asked for the sound).
    c.resume().then(() => play(tone, c.currentTime + 0.02)).catch(() => {});
    return 0.8;
  }

  const mins = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  function quietNow(q) {
    if (!q || !q.enabled) return false;
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), a = mins(q.from), b = mins(q.to);
    if (a === b) return false;
    return a < b ? now >= a && now < b : now >= a || now < b;
  }

  const API = {
    TONES, EVENTS, DEFAULTS,
    prefs: () => state.prefs,
    unlocked: () => state.unlocked,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    set(changes) {
      state.prefs = merge({ ...state.prefs, ...changes,
        events: { ...state.prefs.events, ...(changes.events || {}) },
        quiet: { ...state.prefs.quiet, ...(changes.quiet || {}) } });
      applyVolume(); save(); emit();
    },
    reset(group) {
      const events = { ...state.prefs.events };
      Object.entries(EVENTS).forEach(([k, v]) => { if (!group || v.group === group) events[k] = v.tone; });
      API.set({ events });
    },
    toneOf: (eventKey) => state.prefs.events[eventKey] ?? EVENTS[eventKey]?.tone ?? 'none',
    allowed(eventKey) {
      const p = state.prefs;
      if (!EVENTS[eventKey] || p.muted || p.volume <= 0) return false;
      if (API.toneOf(eventKey) === 'none') return false;
      return !quietNow(p.quiet);
    },
    /** Plays the event's tone; visitor events at most once per 3 s so a burst of arrivals is one sound. */
    play(eventKey) {
      if (!API.allowed(eventKey)) return 0;
      const now = Date.now(), win = eventKey.startsWith('visitor_') ? 3000 : 1200;
      if (last[eventKey] && now - last[eventKey] < win) return 0;
      last[eventKey] = now;
      return render(API.toneOf(eventKey));
    },
    /** Hear a tone now (settings page): ignores mute, quiet hours and throttle. Returns its length in seconds. */
    preview: (tone) => render(tone),
  };
  /** QA: render a tone offline at full volume and measure it (peak and loudest 50 ms RMS, in dBFS). */
  API.measure = async function (tone) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(2, 44100 * 3, 44100);
    const saved = [ctx, input, noiseBuf];
    const c = chain(off);
    c.vol.gain.value = 1;
    ctx = off; input = c.inp; noiseBuf = null;
    let len = 0;
    try { len = play(tone, 0.01); } finally { [ctx, input, noiseBuf] = saved; }
    const buf = await off.startRendering();
    const d = buf.getChannelData(0), win = 2205;
    let peak = 0, loud = 0;
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    for (let i = 0; i + win < d.length; i += win) {
      let sum = 0;
      for (let j = i; j < i + win; j++) sum += d[j] * d[j];
      loud = Math.max(loud, Math.sqrt(sum / win));
    }
    const db = (x) => Math.round(20 * Math.log10(x || 1e-9) * 10) / 10;
    return { tone, length: Math.round(len * 100) / 100, peak: db(peak), rms: db(loud) };
  };
  window.CCSound = API;

  // The top bar's sound button (assets/cc-topbar.js toggles .is-blocked): mute/unmute every tone,
  // and show it on once the browser lets audio play.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.cct-sound');
    if (b) setTimeout(() => API.set({ muted: b.classList.contains('is-blocked') }), 0);
  });
  API.onChange(() => {
    document.querySelectorAll('.cct-sound').forEach((b) => {
      const off = state.prefs.muted || !state.unlocked;
      b.classList.toggle('is-blocked', off);
      b.setAttribute('aria-pressed', String(!off));
    });
    if (!state.unlocked) return;
    document.querySelectorAll('button[aria-label="المتصفح منع الصوت. اضغط لتفعيله"]').forEach((b) => {
      b.querySelector('span.bg-rose-500')?.remove();
      b.setAttribute('aria-label', 'الأصوات مفعّلة');
      b.title = 'الأصوات مفعّلة';
    });
  });
})();
