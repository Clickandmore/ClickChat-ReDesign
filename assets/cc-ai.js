/* The AI settings shared by every place that uses AI:
     ai.html             how everything is linked (cc-ai-links.js)
     ai__providers.html  connecting Gemini, ChatGPT, Claude and OpenRouter, and which one does each job (cc-ai-links.js)
     ai__chat.html       the chat assistant (cc-ai-chat.js)
     ai__voice.html      shows which service runs the live call (cc-voice-page.js)
   One store (localStorage) and one rule, CCA.chain(job): who answers first and who takes over when it fails.

   The rule follows the app (LlmManager): the client's own enabled keys in their order; the platform key only when there are
   none, or when no own key can do the job. The live call is the exception: own key only (mine: true), so its cost is the
   client's. The store starts with a sample ChatGPT key linked. «backup» (platform key after the own keys) and a provider per job are new here.
   This is a design: a key typed in the dialog is never sent or stored, only the fact that one was added. */
(function () {
  'use strict';
  var KEY = 'ccAi.v1', ERP = 'cciAi'; // cciAi: what the assistant may do with ClickERP, shared with the inbox

  /* Models are suggestions only: the app reads the list from the provider itself once a key is added. */
  var PROV = {
    gemini: { t: 'Gemini', by: 'Google', pre: 'AIza', url: 'https://aistudio.google.com/app/apikey', def: 'gemini-3.7-flash', m: [['gemini-3.7-flash', ''], ['gemini-3.6-flash', '']],
      d: 'يرد على المحادثات، ويفهم الرسائل الصوتية ويرد بالصوت.' },
    openai: { t: 'ChatGPT', by: 'OpenAI', pre: 'sk-', url: 'https://platform.openai.com/api-keys', def: 'gpt-4o-mini', m: [['gpt-4o-mini', 'اقتصادي'], ['gpt-4o', '']],
      d: 'يرد على المحادثات، ويشغّل المكالمة الصوتية المباشرة.' },
    anthropic: { t: 'Claude', by: 'Anthropic', pre: 'sk-ant-', url: 'https://console.anthropic.com/settings/keys', def: 'claude-haiku-5-5', m: [['claude-haiku-5-5', 'سريع واقتصادي'], ['claude-sonnet-5-6', 'متوازن'], ['claude-opus-5-6', 'للمهام الأصعب']],
      d: 'يرد على المحادثات ويلخصها. الصوت وفهرسة المعرفة يتولاهما مزوّد آخر.' },
    openrouter: { t: 'OpenRouter', by: 'وسيط يجمع عدة مزوّدين', pre: 'sk-or-', url: 'https://openrouter.ai/keys', def: 'anthropic/claude-sonnet-5', m: [['anthropic/claude-sonnet-5', ''], ['openai/gpt-5-mini', ''], ['google/gemini-2.5-flash', '']],
      d: 'مفتاح واحد لنماذج من شركات مختلفة.' }
  };
  /* can: the providers able to do the job, each with its own models when they are not the chat ones */
  var ALL = ['gemini', 'openai', 'anthropic', 'openrouter'], JOBS = [
    { id: 'chat', t: 'الرد على العملاء', d: 'مساعد الدردشة في الموقع وواتساب', g: 'text', can: ALL },
    { id: 'assist', t: 'مساعدة الموظف', d: 'اقتراح الرد وتحسين الصياغة والترجمة في صندوق الوارد', g: 'text', can: ALL },
    { id: 'analyze', t: 'تلخيص المحادثات وتحليلها', d: 'الموضوع والرضا والتوزيع على الأقسام', g: 'text', can: ALL },
    { id: 'write', t: 'كتابة المنشورات وبناء الأتمتة', d: 'في التسويق والأتمتة', g: 'text', can: ALL },
    { id: 'index', t: 'فهرسة قاعدة المعرفة', d: 'ليجد المساعد الفقرة المناسبة للسؤال', g: 'know', can: ['gemini', 'openai'], own: { gemini: ['text-embedding-004'], openai: ['text-embedding-3-small'] } },
    { id: 'hear', t: 'فهم الرسائل الصوتية', d: 'تحويل رسالة العميل الصوتية إلى نص', g: 'voice', can: ['gemini'] },
    { id: 'speak', t: 'الرد برسالة صوتية', d: 'عند تفعيله في مساعد الدردشة', g: 'voice', can: ['gemini'], own: { gemini: ['الأصوات الجاهزة'] } },
    { id: 'live', t: 'المكالمة الصوتية المباشرة', d: 'المساعد الصوتي', g: 'voice', can: ['openai'], mine: true, own: { openai: ['gpt-realtime-2.1-mini', 'gpt-realtime-2.1'] } }
  ];
  function job(id) { return JOBS.filter(function (j) { return j.id === id; })[0]; }

  function bot(name, role, base) {
    return { on: true, name: name, role: role, hello: 'أهلاً بكم في كليك آند مور. كيف يمكننا مساعدتكم؟', tone: 'professional', dialect: 'msa', len: 'short', voice: 'never', base: base, faqs: true, only: true,
      fallback: 'ليست لدي معلومة مؤكدة عن ذلك. سيرد عليكم أحد موظفينا قريباً.', ask: true, angry: true, misses: '2', words: 'موظف، شكوى، مدير', dept: 'support',
      data: { on: true, name: true, phone: true, city: false, service: true, when: 'after' } };
  }
  var D = {
    order: ALL.slice(), backup: false,
    prov: { gemini: { key: false, on: false, model: '' }, openai: { key: true, on: true, model: '' }, anthropic: { key: false, on: false, model: '' }, openrouter: { key: false, on: false, model: '' } },
    jobs: { chat: '', assist: '', analyze: '', write: '', index: '', hear: '', speak: '', live: '' },
    bots: {
      support: bot('روبوت الدعم', 'أنت مساعد خدمة العملاء في مكتب استقدام. أجب عن الخدمات والأسعار والمستندات وحالة العقد، ولا تعِد بمواعيد أو خصومات.', 'support'),
      recruit: bot('استقدام', 'أنت مساعد المبيعات في مكتب استقدام. ساعد العميل على اختيار الخدمة المناسبة، ثم سجّل طلبه.', '')
    },
    ch: { web: { bot: 'support', when: 'always' }, care: { bot: 'support', when: 'always' }, sales: { bot: 'support', when: 'off' }, branch: { bot: '', when: 'always' } },
    gaps: { g1: '', g2: '', g3: '', g4: '' }
  };
  var CH = [['web', 'دردشة الموقع', 'clickandmore.sa'], ['care', 'خدمة العملاء', 'واتساب رسمي'], ['sales', 'المبيعات', 'واتساب رسمي'], ['branch', 'فرع الرياض', 'واتساب برمز QR']];
  var WHEN = [['always', 'دائماً'], ['off', 'خارج أوقات العمل'], ['late', 'إذا تأخر الموظف 5 دقائق']];
  var BASES = [['', 'بدون قاعدة معرفة'], ['support', 'أسئلة الدعم'], ['recruit', 'خدمات الاستقدام']];
  var ERPD = { contract: 'auto', money: 'auto', cv: 'auto', book: 'ask', order: 'ask', complaint: 'log', notify: true };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(a, b) {
    Object.keys(b || {}).forEach(function (k) {
      if (!(k in a)) return;
      if (Array.isArray(a[k])) { if (Array.isArray(b[k]) && b[k].slice().sort().join() === a[k].slice().sort().join()) a[k] = b[k]; }
      else if (a[k] && typeof a[k] === 'object') { if (b[k] && typeof b[k] === 'object') merge(a[k], b[k]); } else if (typeof b[k] === typeof a[k]) a[k] = b[k];
    });
    return a;
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function load() { var s = merge(clone(D), read(KEY)); s.erp = merge(clone(ERPD), read(ERP)); return s; }
  function save(s) {
    var o = clone(s), e = o.erp; delete o.erp;
    try { localStorage.setItem(KEY, JSON.stringify(o)); localStorage.setItem(ERP, JSON.stringify(Object.assign(read(ERP), e))); } catch (x) { /* private mode */ }
  }

  /* ------------------------------------------------------------------ who does a job */
  function usable(s, p) { return s.prov[p].key && s.prov[p].on; }
  function models(j, p) { return j.own ? (j.own[p] || []).map(function (m) { return [m, '']; }) : PROV[p].m; }
  /** In try order: [{ p, model, src: 'own' | 'platform' }]. */
  function chain(s, id) {
    var j = job(id), pick = (s.jobs[id] || '').split('|'), out = [];
    s.order.forEach(function (p) { if (usable(s, p) && j.can.indexOf(p) >= 0) out.push({ p: p, model: j.own ? j.own[p][0] : s.prov[p].model || PROV[p].def, src: 'own' }); });
    var at = out.map(function (x) { return x.p; }).indexOf(pick[0]);
    if (at >= 0) { var f = out.splice(at, 1)[0]; if (pick[1]) f.model = pick[1]; out.unshift(f); }
    if (!j.mine && (!out.length || s.backup)) { var q = 'gemini'; out.push({ p: q, model: j.own ? j.own[q][0] : PROV[q].def, src: 'platform' }); }
    return out;
  }
  function own(s) { return s.order.filter(function (p) { return usable(s, p); }); }

  /* ------------------------------------------------------------------ drawing */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ltr(t) { return '<bdi dir="ltr">' + esc(t) + '</bdi>'; }
  var LOGO = {
    openai: '<path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.896zm16.597 3.855l-5.843-3.372L15.115 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.403-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08-4.778 2.758a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" fill="currentColor"/>',
    anthropic: '<path d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-3.654 0H6.57L0 20h3.603l1.357-3.415h6.85l1.356 3.415h3.604L10.173 3.52zm-4.17 10.222 2.444-6.317 2.444 6.317H5.997z" fill="currentColor"/>',
    gemini: '<path d="M12 24A14.304 14.304 0 0 0 0 12 14.304 14.304 0 0 0 12 0a14.304 14.304 0 0 0 12 12 14.304 14.304 0 0 0-12 12z" fill="#5B7FD9"/>',
    openrouter: '<path d="M3 7.5h4.2c1.1 0 1.7.5 2.6 1.2l1.6 1.3c.9.7 1.5 1.2 2.6 1.2H18M3 16.5h4.2c1.1 0 1.7-.5 2.6-1.2l1.6-1.3c.9-.7 1.5-1.2 2.6-1.2H18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 9 21 12l-4.5 3V9z" fill="currentColor"/>'
  };
  function logo(p) { return '<span class="cca-logo" aria-hidden="true"><svg viewBox="0 0 24 24">' + LOGO[p] + '</svg></span>'; }
  var P = {
    back: '<path d="m9 18 6-6-6-6"/>', next: '<path d="m15 18-6-6 6-6"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
    ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>', refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>', send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>', bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
    voice: '<path d="M3 10v4"/><path d="M7.5 6v12"/><path d="M12 3v18"/><path d="M16.5 7v10"/><path d="M21 10v4"/>', book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    erp: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>', user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>', wa: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'
  };
  function I(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ccw-i" aria-hidden="true">' + P[n] + '</svg>'; }
  function opts(list, v) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + (o[2] ? ' disabled' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function note(t, warn) { return '<p class="ccw-note' + (warn ? ' warn' : '') + '">' + I(warn ? 'alert' : 'info') + '<span>' + t + '</span></p>'; }
  function card(t, d, b, side) { return '<section class="ccw-card"><header' + (side ? ' class="cca-hs"' : '') + '><div><h3>' + t + '</h3>' + (d ? '<p>' + d + '</p>' : '') + '</div>' + (side || '') + '</header>' + b + '</section>'; }
  function who(x) { return '<b>' + PROV[x.p].t + '</b> ' + ltr(x.model) + (x.src === 'platform' ? ' <em>مفتاح المنصة</em>' : ''); }
  var tt; function toast(m) {
    var t = document.querySelector('.cca-toast'); if (!t) { t = document.createElement('div'); t.className = 'ccw-toast cca-toast'; t.setAttribute('role', 'status'); document.querySelector('[data-cca]').appendChild(t); }
    t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2800);
  }

  /* ------------------------------------------------------------------ connecting a provider: get a key, test it, pick the model */
  function connect(s, p, done) {
    var v = PROV[p], had = s.prov[p].key, ok = had, d = document.createElement('dialog');
    d.className = 'cca-dlg'; d.setAttribute('aria-label', 'ربط ' + v.t);
    function draw(err) {
      d.innerHTML = '<form method="dialog" novalidate><header>' + logo(p) + '<div><h2>' + (had ? 'إعداد ' : 'ربط ') + v.t + '</h2><p>' + v.by + '</p></div><button type="button" class="ccw-ib" data-x aria-label="إغلاق">' + I('x') + '</button></header><div class="cca-dlg-b">' +
        (ok ? '<div class="ccw-status ok"><i></i><div><b>المفتاح يعمل</b><span>محفوظ في الخادم، ولا يظهر بعد حفظه</span></div><button type="button" class="ccw-btn sm" data-again>استبدال المفتاح</button></div>' +
            '<label>النموذج<select class="ccw-in" data-model>' + opts(v.m.map(function (m) { return [m[0], m[0] + (m[1] ? ' (' + m[1] + ')' : '')]; }), s.prov[p].model || v.def) + '</select></label><p class="ccw-hint">في التطبيق تُقرأ قائمة النماذج من المزوّد مباشرة، فتبقى محدّثة.</p>'
          : '<ol><li>افتح <a href="' + v.url + '" target="_blank" rel="noopener noreferrer">صفحة المفاتيح في ' + v.by.replace('وسيط يجمع عدة مزوّدين', 'OpenRouter') + '</a> وأنشئ مفتاح API جديداً.</li><li>انسخ المفتاح وألصقه هنا.</li></ol>' +
            '<label>مفتاح API<input class="ccw-in mono" type="password" dir="ltr" autocomplete="off" data-key placeholder="' + v.pre + '…"' + (err ? ' aria-invalid="true" aria-describedby="cca-err"' : '') + '></label>' + (err ? '<p class="cca-err" id="cca-err">' + err + '</p>' : '') +
            '<button type="button" class="ccw-lnk cca-demo" data-demo>استخدام مفتاح تجريبي</button>' + (p === 'openrouter' ? '' : note('اشتراك ' + v.t + ' الشخصي لا يكفي. يلزم مفتاح API من حساب المطورين، وله فاتورة مستقلة.')) + note('هذا تصميم: لا تكتب مفتاحاً حقيقياً. لا يُرسل ما تكتبه ولا يُحفظ.', true)) +
        '</div><footer>' + (had ? '<button type="button" class="ccw-btn cca-del" data-del>إلغاء الربط</button>' : '') + '<button type="button" class="ccw-btn" data-x>إغلاق</button>' +
        (ok ? '<button type="button" class="ccw-btn pri" data-save>' + (had ? 'حفظ' : 'حفظ وتشغيل') + '</button>' : '<button type="button" class="ccw-btn pri" data-test>فحص المفتاح</button>') + '</footer></form>';
      var f = d.querySelector(ok ? '[data-model]' : '[data-key]'); if (d.open) f.focus();
    }
    function test() {
      var k = d.querySelector('[data-key]').value.trim(), b = d.querySelector('[data-test]');
      if (!k) return draw('ألصق المفتاح أولاً.');
      if (k.indexOf(v.pre) || (p === 'openai' && /^sk-(ant|or)-/.test(k))) return draw('هذا ليس مفتاح ' + v.t + '. يبدأ المفتاح بـ ' + ltr(v.pre) + '.');
      b.disabled = true; b.textContent = 'جارٍ الفحص…';
      setTimeout(function () { ok = true; if (d.open) draw(); }, 600);
    }
    function end(m) { d.close(); done(m); }
    d.addEventListener('click', function (e) {
      if (e.target === d) return d.close();
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-x')) d.close();
      else if (t.hasAttribute('data-demo')) { d.querySelector('[data-key]').value = v.pre + 'demo'; test(); }
      else if (t.hasAttribute('data-test')) test();
      else if (t.hasAttribute('data-again')) { ok = false; draw(); }
      else if (t.hasAttribute('data-save')) { var n = s.prov[p]; n.model = d.querySelector('[data-model]').value; if (!had) n.on = true; n.key = true; end(had ? 'حُفظ إعداد ' + v.t : 'رُبط ' + v.t + ' وأصبح يعمل'); }
      else if (t.hasAttribute('data-del')) { s.prov[p] = { key: false, on: false, model: '' }; Object.keys(s.jobs).forEach(function (j) { if (s.jobs[j].split('|')[0] === p) s.jobs[j] = ''; }); end('أُلغي ربط ' + v.t); }
    });
    d.addEventListener('submit', function (e) { e.preventDefault(); if (!ok) test(); });
    d.addEventListener('close', function () { d.remove(); });
    document.querySelector('[data-cca], [data-ccv]').appendChild(d); draw(); d.showModal();
    d.querySelector(ok ? '[data-model]' : '[data-key]').focus();
  }

  window.CCA = { PROV: PROV, JOBS: JOBS, CH: CH, WHEN: WHEN, BASES: BASES, load: load, save: save, clone: clone, chain: chain, own: own, usable: usable, models: models, job: job, connect: connect, toast: toast,
    esc: esc, ltr: ltr, logo: logo, icon: I, opts: opts, note: note, card: card, who: who };
})();
