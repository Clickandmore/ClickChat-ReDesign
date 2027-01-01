/* Website chat settings: one page for how the chat looks and behaves on the client's website.
   Built into settings__website-chat__widget.html by tools/build_widget.py.

   Left: the sections, grouped (install · look · conversation · assistant · privacy & general).
   Middle: the open section. Right: a live preview of the client's website with the chat on it;
   the preview reads the draft, so it changes as you type, and you can talk to the assistant there.
   The assistant answers from the FAQs and the knowledge sources and, when «complete the customer»
   is on, asks for the missing contact details before it hands over to a member of staff.
   Saving keeps the settings in this browser (localStorage); there is no server behind this page. */
(function () {
  'use strict';

  var root = document.querySelector('[data-ccw]');
  if (!root) return;

  var KEY = 'ccwSettings.v1';

  /* ------------------------------------------------------------------ defaults */

  var FAQS = [
    { id: 'f1', cat: 'التنفيذ والتسليم', q: 'كم مدة تنفيذ المتجر الإلكتروني؟', a: 'يُنفَّذ المتجر خلال 10 إلى 14 يوم عمل من استلام الشعار والمحتوى وصور المنتجات.', k: 'مدة تنفيذ متجر وقت تسليم كم يوم' },
    { id: 'f2', cat: 'الخدمات', q: 'هل تعملون على منصتي سلة وزد؟', a: 'نعم، نصمّم المتاجر على منصتي سلة وزد، ونربطها بواتساب وبوابات الدفع وشركات الشحن.', k: 'سلة زد منصة shopify' },
    { id: 'f3', cat: 'الأسعار والدفع', q: 'كم تكلفة تصميم متجر على سلة؟', a: 'تبدأ باقة متجر سلة من 4,900 ر.س، وتشمل التصميم والربط مع واتساب والدفع عند الاستلام.', k: 'سعر تكلفة باقة اسعار كم' },
    { id: 'f4', cat: 'الأسعار والدفع', q: 'ما طرق الدفع المتاحة؟', a: 'التحويل البنكي، ومدى، وApple Pay، والتقسيط عبر تمارا.', k: 'دفع تحويل مدى تقسيط تمارا' },
    { id: 'f5', cat: 'الدعم', q: 'هل يوجد دعم فني بعد التسليم؟', a: 'نعم، يشمل كل مشروع دعماً فنياً مجانياً لمدة 3 أشهر من تاريخ التسليم.', k: 'دعم فني بعد التسليم ضمان صيانة' },
    { id: 'f6', cat: 'الدعم', q: 'ما ساعات العمل؟', a: 'نستقبلكم من الأحد إلى الخميس، من 9 صباحاً إلى 6 مساءً بتوقيت الرياض.', k: 'دوام ساعات العمل مواعيد' },
    { id: 'f7', cat: 'الخدمات', q: 'هل تديرون الحملات الإعلانية؟', a: 'نعم، ندير الحملات على Google وSnapchat وTikTok وInstagram، وتبدأ الحملة الممولة من 3,000 ر.س.', k: 'حملات اعلانات تسويق سناب جوجل' },
    { id: 'f8', cat: 'الخدمات', q: 'أين يقع مكتبكم؟', a: 'مكتبنا في الرياض، طريق الملك فهد، برج العليا، الدور 12.', k: 'موقع مكتب عنوان مقر' }
  ];

  var SOURCES = [
    { id: 's1', kind: 'file', name: 'دليل الخدمات والأسعار.pdf', meta: '24 صفحة · 1.8 م.ب', status: 'ready',
      facts: [{ k: 'هوية بصرية شعار تصميم', a: 'تبدأ باقة الهوية البصرية من 1,800 ر.س، وتشمل الشعار والألوان والخطوط ودليل الاستخدام.' },
              { k: 'ادارة حسابات التواصل سوشيال', a: 'إدارة حسابات التواصل الاجتماعي بـ 2,500 ر.س شهرياً، وتشمل 12 منشوراً وتقريراً شهرياً.' }] },
    { id: 's2', kind: 'file', name: 'سياسة الاسترجاع والإلغاء.docx', meta: '3 صفحات · 48 ك.ب', status: 'ready',
      facts: [{ k: 'استرجاع الغاء استرداد', a: 'يمكن إلغاء الطلب واسترداد المبلغ كاملاً قبل بدء التنفيذ، وبعد البدء يُسترد 50% خلال 7 أيام.' }] },
    { id: 's3', kind: 'url', name: 'clickandmore.sa/pricing', meta: 'صفحة الأسعار · 6 أقسام', status: 'ready', facts: [] },
    { id: 's4', kind: 'file', name: 'أسئلة العملاء.xlsx', meta: '42 صفاً', status: 'failed', note: 'عمود الإجابة فارغ في 3 صفوف. أكمل الصفوف ثم أعد الرفع.', facts: [] }
  ];

  var D = {
    install: { platform: 'website', domains: ['clickandmore.sa', 'www.clickandmore.sa'], restrict: true, hideMobile: false, track: true },
    launcher: { visibility: 'visible', openSelector: '[data-clickchat-open]', rules: { mode: 'show', paths: ['/pricing', '/services/*', '/contact'] }, delay: 0,
      hidden: { invite: true, link: true, api: false },
      style: 'coin', shape: 'circle', size: 'md', presence: true, badge: true, motion: 'fade',
      color: { mode: 'solid', solid: '#0B1B3A', from: '#0B1B3A', to: '#1E3A5F' }, message: 'مرحباً، هل تحتاج إلى مساعدة؟ نحن متصلون الآن.', hideMessage: false, msgDelay: 5, msgOnce: true,
      hideOffline: false, side: 'right', x: 20, y: 20, mside: 'right', mx: 12, my: 12, seasonal: 'none', icon: 'chat' },
    track: { pages: true, source: true, device: true, scroll: true, clicks: true, notify: true },
    window: { size: 'medium', theme: 'light', showLogo: true, title: 'مرحباً بك 👋', desc: 'فريق كليك آند مور هنا لمساعدتك. اسألنا عن خدماتنا وأسعارنا.',
      header: 'brand', home: { chat: true, faqs: true, articles: false, conversations: true, whatsapp: true } },
    forms: { style: 'conversational', when: 'assistant',
      fields: [
        { k: 'name', label: 'الاسم', on: true, req: true },
        { k: 'phone', label: 'رقم الجوال', on: true, req: true },
        { k: 'email', label: 'البريد الإلكتروني', on: true, req: false },
        { k: 'city', label: 'المدينة', on: false, req: false },
        { k: 'service', label: 'الخدمة المطلوبة', on: true, req: false }
      ], waConsent: true },
    responses: {
      greeting: 'أهلاً بك في %brand.name%. كيف يمكننا مساعدتك اليوم؟',
      waiting: 'شكراً لتواصلك، سيرد عليك أحد موظفينا خلال %wait.time%.',
      joined: 'انضم %operator.name% إلى المحادثة.',
      busy: 'جميع موظفينا مشغولون حالياً. اترك رسالتك وسنتواصل معك في أقرب وقت.',
      offline: 'نحن خارج أوقات العمل الآن. اترك رسالتك وسنتواصل معك صباح يوم العمل التالي.',
      closing: 'شكراً لتواصلك مع %brand.name%. نسعد بخدمتك دائماً.'
    },
    ratings: { on: true, type: 'emoji', question: 'كيف تقيّم هذه المحادثة؟', comment: true },
    bot: { on: true, bot: 'support', name: 'مساعد كليك', avatar: 'bot', tone: 'formal', when: 'always',
      greeting: 'أهلاً بك، أنا مساعد كليك الذكي. أستطيع الإجابة عن أسئلتك حول خدماتنا وأسعارنا، وتحويلك إلى أحد موظفينا متى شئت.',
      complete: { on: true, fields: { name: true, phone: true, email: false, city: false, service: true }, timing: 'after_answer', crm: true, label: 'عميل محتمل - الموقع' },
      handover: { onRequest: true, unanswered: 2, keywords: 'شكوى, عقد, خصم خاص', dept: 'sales', showButton: true },
      limits: { onlyKnowledge: true, noPromises: true, sources: true },
      fallback: 'لا تتوفر لدي إجابة دقيقة عن هذا السؤال. هل تود أن أحولك إلى أحد موظفينا؟' },
    knowledge: { base: 'support', sources: SOURCES },
    faqs: { items: FAQS, chips: true, chipsCount: 3, inHelp: true, inHome: true,
      suggested: [{ q: 'هل تصممون تطبيقات جوال؟', n: 7 }, { q: 'هل يمكن نقل متجري من منصة أخرى؟', n: 4 }, { q: 'هل تقدمون استضافة؟', n: 3 }] },
    privacy: { consent: 'banner', bannerText: 'نستخدم معرّفاً مجهولاً على جهازك لمعرفة الصفحات التي تزورها والتمكن من محادثتك. هل توافق؟',
      policyUrl: 'https://clickandmore.sa/privacy', anonymizeIp: true, retention: '12', captureForms: false },
    config: { waitSeconds: 60, idle: { on: true, after: 30 }, hours: { on: true, from: '09:00', to: '18:00', days: [0, 1, 2, 3, 4] }, transcript: true, css: '' }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.launcher) return merge(clone(D), s); } catch (e) { /* first visit */ }
    return clone(D);
  }
  function merge(a, b) {
    Object.keys(b).forEach(function (k) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], b[k]);
      else a[k] = b[k];
    });
    return a;
  }

  var saved = load();
  /* the voice assistant has one store for all its places (cc-voice.js); only where it stands on this site is set here */
  var V = window.CCV;
  saved.voice = V.load();
  var S = clone(saved);

  function get(path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, S); }
  function set(path, v) {
    var ks = path.split('.'), o = S;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }

  /* ------------------------------------------------------------------ helpers */

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var P = {
    code: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
    circle: '<circle cx="12" cy="12" r="10"/>',
    voice: '<path d="M3 10v4"/><path d="M7.5 6v12"/><path d="M12 3v18"/><path d="M16.5 7v10"/><path d="M21 10v4"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    window: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/>',
    form: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    reply: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    gear: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    back: '<path d="m9 18 6-6-6-6"/>',
    ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    text: '<path d="M17 6.1H3"/><path d="M21 12.1H3"/><path d="M15.1 18H3"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    wa: '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h16"/><path d="M12 17v4"/>',
    phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="m2 2 20 20"/>',
    pages: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    pointer: '<path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    scroll: '<path d="M12 2v20"/><path d="m8 18 4 4 4-4"/><path d="m8 6 4-4 4 4"/>',
    play: '<path d="M6 3l14 9-14 9z"/>',
    spark: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>'
  };
  function I(name, cls) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || 'ccw-i') + '" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  /* ------------------------------------------------------------------ sections */

  var GROUPS = [
    { label: 'التثبيت والظهور', items: [['install', 'كود التثبيت والنطاقات', 'code'], ['visibility', 'الظهور وقياس الزوار', 'eye']] },
    { label: 'المظهر', items: [['launcher', 'زر الدردشة', 'chat'], ['window', 'نافذة الدردشة', 'window']] },
    { label: 'المحادثة', items: [['forms', 'بيانات الزائر', 'form'], ['responses', 'الرسائل التلقائية', 'reply'], ['ratings', 'التقييم', 'star']] },
    { label: 'المساعد الذكي', items: [['bot', 'المساعد وإكمال بيانات العميل', 'bot'], ['voice', 'المساعد الصوتي', 'voice'], ['knowledge', 'قاعدة المعرفة', 'book'], ['faqs', 'الأسئلة المتكررة', 'help']] },
    { label: 'الخصوصية والإعدادات', items: [['privacy', 'الخصوصية والموافقة', 'shield'], ['config', 'إعدادات عامة', 'gear']] }
  ];
  var TITLES = {}, ICONS = {};
  GROUPS.forEach(function (g) { g.items.forEach(function (it) { TITLES[it[0]] = it[1]; ICONS[it[0]] = it[2]; }); });
  var DESC = {
    install: 'أضف الكود إلى موقعك مرة واحدة، وحدد النطاقات المسموح لها بعرض الدردشة.',
    visibility: 'هل يرى الزائر زر الدردشة، وفي أي صفحات، وما الذي يُسجَّل عن زيارته. يمكن إخفاء الزر تماماً مع استمرار قياس الزوار.',
    launcher: 'الزر الثابت في زاوية موقعك الذي يفتح الدردشة: الأيقونة والشكل واللون والمكان.',
    window: 'ما يراه الزائر عند فتح الدردشة: الحجم والألوان والصفحة الرئيسية.',
    forms: 'البيانات التي تُطلب من الزائر، وطريقة طلبها.',
    responses: 'رسائل تُرسل تلقائياً في مراحل المحادثة. اكتب % لإدراج متغير.',
    ratings: 'سؤال يظهر للزائر عند انتهاء المحادثة.',
    bot: 'يرد المساعد على الزائر من قاعدة المعرفة والأسئلة المتكررة، ويكمل بيانات العميل قبل تحويله إلى موظف.',
    voice: 'زر يتحدث به الزائر صوتياً مع المساعد، بجانب زر الدردشة أو داخلها.',
    knowledge: 'الملفات والصفحات التي يجيب منها المساعد. لا يجيب المساعد إلا عمّا هو موجود هنا.',
    faqs: 'أسئلة وأجوبة جاهزة تظهر للزائر في الدردشة وفي تبويب المساعدة، ويستخدمها المساعد في إجاباته.',
    privacy: 'طريقة طلب موافقة الزائر، وما يُحفظ من بياناته، ومدة الاحتفاظ بها.',
    config: 'أوقات العمل، ومدة الانتظار، والإغلاق التلقائي، وتخصيصات متقدمة.'
  };
  var VIEW_OF = { install: 'launcher', visibility: 'launcher', launcher: 'launcher', window: 'home', forms: 'form', responses: 'chat', ratings: 'rating', bot: 'chat', voice: 'launcher', knowledge: 'chat', faqs: 'help', privacy: 'consent', config: 'chat' };

  var page = (location.hash || '').slice(1);
  if (!TITLES[page]) page = 'launcher';
  var view = VIEW_OF[page];
  var device = 'desktop';
  var online = true;

  /* ------------------------------------------------------------------ controls */

  function card(title, desc, body, extra) {
    return '<section class="ccw-card"' + (extra || '') + '><header><h3>' + title + '</h3>' + (desc ? '<p>' + desc + '</p>' : '') + '</header>' + body + '</section>';
  }
  function row(label, ctl, hint) {
    return '<div class="ccw-row"><div class="ccw-row-l"><span>' + label + '</span>' + (hint ? '<small>' + hint + '</small>' : '') + '</div><div class="ccw-row-c">' + ctl + '</div></div>';
  }
  function toggle(k, re) {
    return '<label class="ccw-sw"><input type="checkbox" data-k="' + k + '"' + (get(k) ? ' checked' : '') + (re ? ' data-re' : '') + '><i></i></label>';
  }
  function seg(k, opts, re) {
    var v = get(k);
    return '<div class="ccw-seg" role="radiogroup">' + opts.map(function (o) {
      return '<button type="button" role="radio" data-k="' + k + '" data-v="' + esc(o[0]) + '" aria-checked="' + (String(v) === String(o[0])) + '"' + (re ? ' data-re' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function input(k, attrs) { return '<input class="ccw-in" data-k="' + k + '" value="' + esc(get(k)) + '"' + (attrs || '') + '>'; }
  function area(k, rows) { return '<textarea class="ccw-in" rows="' + (rows || 2) + '" data-k="' + k + '">' + esc(get(k)) + '</textarea>'; }
  function select(k, opts, re) {
    var v = get(k);
    return '<select class="ccw-in" data-k="' + k + '"' + (re ? ' data-re' : '') + '>' + opts.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(v) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('') + '</select>';
  }
  function note(text, kind) { return '<p class="ccw-note ' + (kind || '') + '">' + I(kind === 'warn' ? 'alert' : 'spark') + '<span>' + text + '</span></p>'; }
  var VARS = ['%visitor.name%', '%operator.name%', '%brand.name%', '%wait.time%'];

  /* ------------------------------------------------------------------ section bodies */

  var B = {};

  B.install = function () {
    var snippet = '<script id="cwscript" src="https://chat.clickandmore.sa/widget?wc=7f3a9c2e41b84d0fa6e5c3b1d8274e90" defer></script>';
    var plats = [['website', 'موقع عادي (HTML)'], ['wordpress', 'ووردبريس'], ['salla', 'سلة'], ['zid', 'زد'], ['shopify', 'شوبيفاي'], ['gtm', 'Google Tag Manager']];
    var steps = {
      website: 'الصق الكود قبل الوسم &lt;/body&gt; في كل صفحات موقعك.',
      wordpress: 'من لوحة ووردبريس: المظهر ← محرر القالب ← footer.php، والصق الكود قبل &lt;/body&gt;. أو استخدم إضافة «Insert Headers and Footers».',
      salla: 'من لوحة سلة: المتجر الإلكتروني ← إعدادات المتجر ← أكواد مخصصة، والصق الكود في خانة «أكواد الفوتر».',
      zid: 'من لوحة زد: الإعدادات ← إعدادات المتجر ← الأكواد الإضافية، والصق الكود في خانة «قبل نهاية الصفحة».',
      shopify: 'من Shopify: Online Store ← Themes ← Edit code ← theme.liquid، والصق الكود قبل &lt;/body&gt;.',
      gtm: 'أنشئ وسماً جديداً من نوع «Custom HTML»، والصق الكود، واختر المشغّل «All Pages»، ثم انشر الحاوية.'
    };
    return card('حالة التثبيت', '', '<div class="ccw-status ok"><i></i><div><b>الكود مثبّت ويعمل</b><span>آخر اتصال من clickandmore.sa قبل دقيقتين · 46 زائراً متصلاً الآن</span></div><button type="button" class="ccw-btn sm" data-act="recheck">' + I('refresh') + 'إعادة الفحص</button></div>') +
      card('كود التثبيت', 'كود واحد لكل موقع، يعمل في كل الصفحات.',
        row('منصة موقعك', select('install.platform', plats, true)) +
        '<div class="ccw-code"><code dir="ltr">' + esc(snippet) + '</code><button type="button" class="ccw-btn sm" data-copy="' + esc(snippet) + '">' + I('copy') + 'نسخ</button></div>' +
        '<ol class="ccw-steps"><li>' + steps[S.install.platform] + '</li><li>افتح موقعك في نافذة جديدة، وسيظهر زر الدردشة في الزاوية خلال ثوانٍ.</li></ol>' +
        '<div class="ccw-inline"><button type="button" class="ccw-btn sm" data-act="mail-dev">' + I('ext') + 'إرسال التعليمات إلى المطوّر</button></div>') +
      card('النطاقات المسموح بها', 'لا تظهر الدردشة إلا في هذه النطاقات، حتى لا يستخدم أحد الكود في موقع آخر.',
        row('تقييد النطاقات', toggle('install.restrict', true)) +
        (S.install.restrict ? '<div class="ccw-chips">' + S.install.domains.map(function (d, i) {
          return '<span class="ccw-chip" dir="ltr">' + esc(d) + '<button type="button" data-act="dom-del" data-i="' + i + '" aria-label="حذف">' + I('x') + '</button></span>';
        }).join('') + '<span class="ccw-add"><input class="ccw-in" dir="ltr" placeholder="example.com" data-dom-new><button type="button" class="ccw-btn sm" data-act="dom-add">' + I('plus') + 'إضافة</button></span></div>' : '') +
        '') +
      note('إظهار الزر أو إخفاؤه، وقياس الزوار، في قسم <a href="#visibility" data-go="visibility">الظهور وقياس الزوار</a>.');
  };

  /* ---- the launcher button: one renderer for the section's samples and for the preview ---- */

  function glyph(icon) {
    if (icon === 'logo') return '<b class="pv-lb">C</b>';
    if (icon === 'agent') return '<span class="pv-lagent">ن</span>';
    if (icon === 'headset') return I('headset', 'pv-g st');
    if (icon === 'square') return '<svg viewBox="0 0 24 24" class="pv-g" aria-hidden="true"><path fill="currentColor" d="M6 3.5h12A3.5 3.5 0 0 1 21.5 7v7.5A3.5 3.5 0 0 1 18 18h-5.2l-4.6 3.3c-.5.4-1.2 0-1.2-.6V18H6a3.5 3.5 0 0 1-3.5-3.5V7A3.5 3.5 0 0 1 6 3.5z"/>' +
      '<rect x="7" y="8" width="10" height="1.8" rx=".9" fill="var(--lc)"/><rect x="7" y="11.6" width="6.5" height="1.8" rx=".9" fill="var(--lc)"/></svg>';
    return '<svg viewBox="0 0 24 24" class="pv-g" aria-hidden="true"><path fill="currentColor" d="M12 2.8c-5.3 0-9.6 3.8-9.6 8.6 0 2.6 1.3 5 3.4 6.5l-.7 3.4c-.1.5.4.8.8.6l3.9-2.1c.7.1 1.4.2 2.2.2 5.3 0 9.6-3.8 9.6-8.6S17.3 2.8 12 2.8z"/>' +
      '<circle cx="8" cy="11.4" r="1.3" fill="var(--lc)"/><circle cx="12" cy="11.4" r="1.3" fill="var(--lc)"/><circle cx="16" cy="11.4" r="1.3" fill="var(--lc)"/></svg>';
  }
  /* state: closed · unread · open · offline. demo = a static sample in the settings column. */
  function lbtn(state, demo) {
    var L = S.launcher, open = state === 'open', slider = L.style === 'slider' && !open;
    var cls = 'pv-launch sz-' + L.size + ' sh-' + (slider ? 'pill' : L.shape) + (slider ? ' slider' : '') + (state === 'offline' ? ' is-off' : '');
    var dot = L.presence && !open ? '<i class="pv-ldot' + (state === 'offline' ? ' off' : '') + '"></i>' : '';
    var badge = L.badge && state === 'unread' ? '<em class="pv-lbadge">1</em>' : '';
    var season = !open && SEASON[L.seasonal] ? '<span class="pv-season">' + SEASON[L.seasonal] + '</span>' : '';
    var inner = open ? I('x', 'pv-g st') : glyph(L.icon) + (slider ? '<span>' + esc(L.message) + '</span>' : '');
    var style = ' style="background:' + paint(L.color) + ';--lc:' + base(L.color) + '"';
    if (demo) return '<span class="' + cls + '"' + style + '>' + inner + dot + badge + season + '</span>';
    return '<button type="button" class="' + cls + '"' + style + ' data-pv="' + (open ? 'launcher' : 'home') + '" aria-label="' + (open ? 'إغلاق الدردشة' : 'فتح الدردشة') + '">' + inner + dot + badge + season + '</button>';
  }
  var LSTATES = [['closed', 'الحالة العادية'], ['unread', 'عند وصول رسالة'], ['open', 'أثناء فتح النافذة'], ['offline', 'خارج أوقات العمل']];
  function showcase() {
    return LSTATES.map(function (s) {
      return '<div class="ccw-ls"><div class="ccw-ls-st">' + lbtn(s[0], true) + '</div><span>' + s[1] + '</span></div>';
    }).join('');
  }
  var LICONS = [['chat', 'فقاعة محادثة'], ['square', 'رسالة'], ['headset', 'سماعة دعم'], ['logo', 'شعار الموقع'], ['agent', 'صورة موظف']];
  function corner(k) {
    var v = get(k);
    return '<div class="ccw-corners" role="radiogroup">' + [['right', 'أسفل اليمين'], ['left', 'أسفل اليسار']].map(function (o) {
      return '<button type="button" role="radio" class="ccw-corner" data-k="' + k + '" data-v="' + o[0] + '" aria-checked="' + (v === o[0]) + '"><span class="ccw-corner-s ' + o[0] + '"><i></i></span><small>' + o[1] + '</small></button>';
    }).join('') + '</div>';
  }

  B.visibility = function () {
    var L = S.launcher, T = S.track, mode = L.visibility, tracking = S.install.track;
    var modes = [
      ['visible', 'eye', 'ظاهر لكل الزوار', 'يظهر زر الدردشة في كل صفحات موقعك.'],
      ['pages', 'pages', 'ظاهر في صفحات محددة', 'تحدد الصفحات التي يظهر فيها الزر أو يختفي.'],
      ['hidden', 'eyeOff', 'مخفي، مع قياس الزوار', 'لا يرى الزائر أي زر، وتُسجَّل زيارته وتفاصيلها في «زوار الموقع».'],
      ['action', 'pointer', 'يفتح عند action فقط', 'لا تظهر الفقاعة العائمة، وتفتح الدردشة عند الضغط على زر في موقعك أو من الكود.']
    ];
    var out = card('طريقة ظهور الدردشة', 'اختر هل يرى الزائر زر الدردشة، وفي أي صفحات، أو تفتح الدردشة من موقعك فقط. يستمر قياس الزوار في كل الحالات ما دام مفعّلاً.',
      '<div class="ccw-opts" role="radiogroup">' + modes.map(function (m) {
        return '<button type="button" role="radio" class="ccw-opt" data-k="launcher.visibility" data-v="' + m[0] + '" aria-checked="' + (mode === m[0]) + '">' +
          '<span class="ccw-opt-ic">' + I(m[1]) + '</span><span class="ccw-opt-t"><b>' + m[2] + '</b><small>' + m[3] + '</small></span><i class="ccw-opt-r"></i></button>';
      }).join('') + '</div>' +
      (mode === 'pages' ?
        row('القاعدة', seg('launcher.rules.mode', [['show', 'يظهر في هذه الصفحات فقط'], ['hide', 'يختفي في هذه الصفحات']])) +
        row('الصفحات', '<div class="ccw-chips">' + L.rules.paths.map(function (pth, i) {
          return '<span class="ccw-chip" dir="ltr">' + esc(pth) + '<button type="button" data-act="path-del" data-i="' + i + '" aria-label="حذف">' + I('x') + '</button></span>';
        }).join('') + '<span class="ccw-add"><input class="ccw-in" dir="ltr" placeholder="/pricing" data-path-new><button type="button" class="ccw-btn sm" data-act="path-add">' + I('plus') + 'إضافة</button></span></div>',
          'اكتب مسار الصفحة، مثل ‎/pricing‎. استخدم * لكل الصفحات تحت مسار، مثل ‎/blog/*‎.') : '') +
      (mode !== 'hidden' && mode !== 'action' ?
        row('إظهار الزر بعد', '<div class="ccw-xy"><label><input class="ccw-in" type="number" min="0" max="120" data-k="launcher.delay" value="' + L.delay + '"> ثانية من فتح الصفحة</label></div>', '0 يعني أن الزر يظهر فوراً.') +
        row('إخفاء الزر خارج أوقات العمل', toggle('launcher.hideOffline'), 'عند تفعيل المساعد الذكي ليرد دائماً يُفضّل إبقاء الزر ظاهراً.') +
        row('إخفاء الزر على الجوال', toggle('install.hideMobile'), 'يستمر قياس زوار الجوال.') : ''));

    if (mode === 'action') {
      var btnCode = '<button data-clickchat-open>الدعم الفني</button>';
      var evCode = "window.dispatchEvent(new CustomEvent('clickchat:open', {\n  detail: { name, phone, email, company, tenant, userId, page }\n}));\n// للإغلاق:\nwindow.dispatchEvent(new CustomEvent('clickchat:close'));";
      var box = function (c) { return '<div class="ccw-code sm"><code dir="ltr">' + esc(c) + '</code><button type="button" class="ccw-btn sm" data-copy="' + esc(c) + '">' + I('copy') + 'نسخ</button></div>'; };
      out += card('فتح الدردشة عند action', 'لا يظهر أي زر عائم، ولا تفتح الدردشة من نفسها ولا بدعوة من موظف. تفتح فقط بإحدى الطرق التالية.',
        '<div class="ccw-list ccw-act">' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('pointer') + '</span><div><b>CSS selector للعناصر التي تفتح الدردشة (اختياري)</b><small>الضغط على أي عنصر يطابقه يفتح الدردشة، ومنها العناصر التي تُضاف للصفحة لاحقاً. العناصر التي تحمل <bdi dir="ltr">data-clickchat-open</bdi> تفتحها دائماً.</small>' +
          '<input class="ccw-in" dir="ltr" maxlength="200" data-k="launcher.openSelector" aria-label="CSS selector" placeholder="[data-clickchat-open]" value="' + esc(L.openSelector == null ? '[data-clickchat-open]' : L.openSelector) + '"></div></div>' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('link') + '</span><div><b>زر في موقعك</b><small>أضف الخاصية إلى أي زر موجود في صفحتك.</small>' + box(btnCode) + '</div></div>' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('code') + '</span><div><b>من الكود، مع بيانات العميل</b><small>تُملأ بها خانات بدء المحادثة، وتظهر لموظف الدعم مع المحادثة. لا ترسل أي مفتاح سري من المتصفح.</small>' + box(evCode) + '</div></div>' +
        '</div>');
    }
    if (mode === 'hidden') {
      var linkCode = '<a href="#clickchat">تحدث معنا</a>', apiCode = '$clickwhats.chat.open();';
      out += card('فتح الدردشة والزر مخفي', 'يبقى الزر مخفياً، ويمكن أن تُفتح نافذة الدردشة للزائر بإحدى الطرق التالية فقط.',
        '<div class="ccw-list">' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('reply') + '</span><div><b>عند دعوة موظف للزائر</b><small>يختار الموظف الزائر من صفحة «زوار الموقع» ويرسل له رسالة، فتظهر نافذة الدردشة عنده.</small></div>' + toggle('launcher.hidden.invite') + '</div>' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('link') + '</span><div><b>من رابط أو زر في موقعك</b><small>أي رابط يشير إلى ‎#clickchat‎ يفتح الدردشة، مثل زر «تواصل معنا».</small>' +
          (L.hidden.link ? '<div class="ccw-code sm"><code dir="ltr">' + esc(linkCode) + '</code><button type="button" class="ccw-btn sm" data-copy="' + esc(linkCode) + '">' + I('copy') + 'نسخ</button></div>' : '') + '</div>' + toggle('launcher.hidden.link', true) + '</div>' +
        '<div class="ccw-mi"><span class="ccw-mi-ic">' + I('code') + '</span><div><b>من كود JavaScript</b><small>للمطوّر: يفتح الدردشة عند حدث يحدده، مثل إتمام الطلب.</small>' +
          (L.hidden.api ? '<div class="ccw-code sm"><code dir="ltr">' + esc(apiCode) + '</code><button type="button" class="ccw-btn sm" data-copy="' + esc(apiCode) + '">' + I('copy') + 'نسخ</button></div>' : '') + '</div>' + toggle('launcher.hidden.api', true) + '</div>' +
        '</div>');
    }

    var items = [
      ['track.pages', 'pages', 'الصفحات ومدة البقاء', 'كل صفحة يفتحها الزائر، والمدة التي قضاها فيها، وترتيب تنقله.'],
      ['track.source', 'globe', 'مصدر الزيارة', 'Google أو إعلان ممول أو سناب شات أو رابط مباشر، مع معاملات UTM.'],
      ['track.device', 'monitor', 'الجهاز والمدينة', 'نوع الجهاز والمتصفح، والمدينة التي يتصفح منها.'],
      ['track.scroll', 'scroll', 'القراءة والتفاعل', 'نسبة ما قرأه من كل صفحة، ووقت التفاعل الفعلي.'],
      ['track.clicks', 'pointer', 'النقر على أزرار التواصل', 'زر الاتصال وزر واتساب وروابط البريد في موقعك.'],
      ['privacy.captureForms', 'form', 'نماذج الموقع', 'يحفظ الاسم ورقم الجوال من نماذج موقعك ويربطهما بالزائر.'],
      ['track.notify', 'bell', 'تنبيه عند عودة زائر مهتم', 'يُنبَّه الفريق عندما يعود زائر سبق أن فتح صفحة الأسعار أو بدأ محادثة.']
    ];
    out += card('قياس الزوار', mode === 'hidden' ? 'في الوضع المخفي يعمل الكود في الخلفية فقط، ولا يغيّر شكل موقعك ولا يؤثر في سرعته.' : 'ما يُسجَّل عن كل زائر ويظهر في صفحة «زوار الموقع».',
      row('تتبع الزوار', toggle('install.track', true), tracking ? '' : 'متوقف: تعمل الدردشة فقط، ولا يظهر الزوار في «زوار الموقع».') +
      (tracking ?
        '<div class="ccw-stats"><div><b>1,284</b><span>زائراً خلال 7 أيام</span></div><div><b>3.1</b><span>صفحات في الزيارة</span></div><div><b>27%</b><span>زوار عائدون</span></div><div><b>2:48</b><span>متوسط مدة الزيارة</span></div>' +
          '<a class="ccw-lnk" href="website-visitors.html">' + I('ext') + 'عرض زوار الموقع</a></div>' +
        '<div class="ccw-list">' + items.map(function (it) {
          return '<div class="ccw-mi"><span class="ccw-mi-ic">' + I(it[1]) + '</span><div><b>' + it[2] + '</b><small>' + it[3] + '</small></div>' + toggle(it[0]) + '</div>';
        }).join('') + '</div>' +
        note('يُطلب من الزائر الموافقة قبل القياس حسب إعداد <a href="#privacy" data-go="privacy">الخصوصية والموافقة</a>، ولا تُحفظ كلمات المرور ولا بيانات الدفع.') :
        (mode === 'hidden' ? note('الزر مخفي والقياس متوقف، فلن يظهر أي أثر للكود في موقعك. فعّل تتبع الزوار ليعمل الوضع المخفي.', 'warn') : '')));
    return out;
  };

  var SWATCHES = ['#0B1B3A', '#1E3A5F', '#334155', '#0F4C5C', '#14532D', '#7C2D12'];
  B.launcher = function () {
    var L = S.launcher;
    var sw = '<div class="ccw-sws">' + SWATCHES.map(function (c) {
      return '<button type="button" class="ccw-swatch" style="background:' + c + '" data-act="color" data-c="' + c + '" aria-label="' + c + '" aria-pressed="' + (L.color.mode === 'solid' && L.color.solid.toLowerCase() === c.toLowerCase()) + '"></button>';
    }).join('') + '<label class="ccw-swatch custom" title="لون مخصص"><input type="color" data-k="launcher.color.solid" value="' + esc(L.color.solid) + '"></label></div>';
    var tiles = '<div class="ccw-itiles">' + LICONS.map(function (ic) {
      return '<button type="button" class="ccw-itile" data-k="launcher.icon" data-v="' + ic[0] + '" aria-pressed="' + (L.icon === ic[0]) + '"><span class="ccw-itile-b" style="background:' + paint(L.color) + ';--lc:' + base(L.color) + '">' + glyph(ic[0]) + '</span><small>' + ic[1] + '</small></button>';
    }).join('') + '</div>';
    return (L.visibility === 'hidden' || L.visibility === 'action' ? note('الزر مخفي حالياً من قسم <a href="#visibility" data-go="visibility">الظهور وقياس الزوار</a>. تُحفظ هذه الإعدادات وتُطبَّق عند إظهاره.', 'warn') : '') +
      card('الزر كما يظهر في موقعك', 'حالات الزر الأربع. تتغير مع كل تعديل أدناه.',
        '<div class="ccw-lshow' + (L.style === 'slider' ? ' wide' : '') + '" data-lshow>' + showcase() + '</div>' +
        '<div class="ccw-inline"><button type="button" class="ccw-btn sm" data-act="replay">' + I('play') + 'تشغيل حركة الظهور</button><span class="ccw-hint">الزر ثابت في زاوية الشاشة، ولا يتحرك مع تمرير الصفحة.</span></div>') +
      card('الشكل', '',
        row('الأيقونة', tiles) +
        row('نوع الزر', seg('launcher.style', [['coin', 'زر فقط'], ['slider', 'زر مع نص']], true), L.style === 'slider' ? 'يظهر نص «الرسالة بجانب الزر» داخل الزر.' : '') +
        (L.style === 'coin' ? row('الإطار', seg('launcher.shape', [['circle', 'دائري'], ['rounded', 'مربع بحواف منحنية']], true)) : '') +
        row('الحجم', seg('launcher.size', [['sm', 'صغير'], ['md', 'متوسط'], ['lg', 'كبير']], true), 'المتوسط هو الأنسب لأغلب المواقع.') +
        row('اللون', seg('launcher.color.mode', [['solid', 'لون واحد'], ['gradient', 'متدرج']], true) + (L.color.mode === 'solid' ? sw :
          '<div class="ccw-grad"><label>من <input type="color" data-k="launcher.color.from" value="' + esc(L.color.from) + '"></label><label>إلى <input type="color" data-k="launcher.color.to" value="' + esc(L.color.to) + '"></label></div>'),
          'يُستخدم اللون نفسه في رأس نافذة الدردشة وفي أزرارها.')) +
      card('ما يظهر على الزر', '',
        row('مؤشر الاتصال', toggle('launcher.presence', true), 'نقطة خضراء عند توفر الموظفين، ورمادية خارج أوقات العمل.') +
        row('عدد الرسائل الجديدة', toggle('launcher.badge', true), 'رقم صغير على الزر عند وصول رد لم يقرأه الزائر.') +
        row('حركة الظهور', seg('launcher.motion', [['none', 'بدون حركة'], ['fade', 'ظهور هادئ']], true), 'يظهر الزر مرة واحدة عند فتح الصفحة، دون اهتزاز أو نبض يشتت الزائر.') +
        row('مظهر المناسبات', select('launcher.seasonal', [['none', 'بدون'], ['ramadan', 'رمضان 🌙'], ['eid', 'العيد 🎉'], ['national_day', 'اليوم الوطني 🇸🇦'], ['founding_day', 'يوم التأسيس'], ['new_year', 'العام الجديد']], true), 'علامة صغيرة على الزر خلال المناسبة.')) +
      card('الرسالة بجانب الزر', 'رسالة ترحيب قصيرة تظهر فوق الزر لتشجيع الزائر على بدء المحادثة.',
        row('إظهار الرسالة', '<label class="ccw-sw"><input type="checkbox" data-act-inv="launcher.hideMessage"' + (L.hideMessage ? '' : ' checked') + '><i></i></label>') +
        (L.hideMessage ? '' :
          row('النص', input('launcher.message', ' maxlength="70"')) +
          row('تظهر بعد', '<div class="ccw-xy"><label><input class="ccw-in" type="number" min="0" max="120" data-k="launcher.msgDelay" value="' + L.msgDelay + '"> ثانية</label></div>') +
          row('مرة واحدة لكل زائر', toggle('launcher.msgOnce'), 'لا تتكرر بعد أن يغلقها الزائر أو يفتح الدردشة.'))) +
      card('المكان', 'الزر ثابت في الزاوية التي تختارها، ويبقى في مكانه أثناء تمرير الصفحة.',
        row('على الكمبيوتر', corner('launcher.side') +
          '<div class="ccw-xy"><label>من الجانب <input class="ccw-in" type="number" min="0" max="200" data-k="launcher.x" value="' + L.x + '"> بكسل</label><label>من الأسفل <input class="ccw-in" type="number" min="0" max="200" data-k="launcher.y" value="' + L.y + '"> بكسل</label></div>') +
        row('على الجوال', corner('launcher.mside') +
          '<div class="ccw-xy"><label>من الجانب <input class="ccw-in" type="number" min="0" max="100" data-k="launcher.mx" value="' + L.mx + '"> بكسل</label><label>من الأسفل <input class="ccw-in" type="number" min="0" max="100" data-k="launcher.my" value="' + L.my + '"> بكسل</label></div>',
          'ارفع الزر إن كان في موقعك زر واتساب عائم أو شريط سفلي.'));
  };

  B.window = function () {
    var W = S.window;
    var homes = [['chat', 'زر بدء المحادثة'], ['faqs', 'الأسئلة المتكررة'], ['articles', 'مقالات مركز المساعدة'], ['conversations', 'المحادثات السابقة'], ['whatsapp', 'التواصل عبر واتساب']];
    return card('الحجم والمظهر', '',
        row('الحجم', seg('window.size', [['medium', 'متوسط'], ['large', 'كبير'], ['full', 'ملء الشاشة']])) +
        row('المظهر', seg('window.theme', [['light', 'فاتح'], ['dark', 'داكن']])) +
        row('رأس المحادثة يعرض', seg('window.header', [['brand', 'اسم الموقع وشعاره'], ['operator', 'اسم الموظف وصورته']]))) +
      card('الصفحة الرئيسية', 'أول ما يراه الزائر عند فتح الدردشة.',
        row('إظهار الشعار', toggle('window.showLogo')) +
        row('العنوان', input('window.title', ' maxlength="40"')) +
        row('الوصف', area('window.desc', 2)) +
        '<div class="ccw-list">' + homes.map(function (h) {
          return '<label class="ccw-li"><span>' + h[1] + '</span>' + toggle('window.home.' + h[0]) + '</label>';
        }).join('') + '</div>');
  };

  B.forms = function () {
    var F = S.forms;
    return card('طريقة طلب البيانات', '',
        row('متى تُطلب بيانات الزائر؟', select('forms.when', [['assistant', 'يطلبها المساعد الذكي أثناء المحادثة'], ['before', 'نموذج قبل بدء المحادثة'], ['never', 'لا تُطلب']], true),
          F.when === 'assistant' ? 'يسأل المساعد عن البيانات الناقصة بأسلوب المحادثة، دون نموذج يُنفّر الزائر. تُضبط من قسم «المساعد».' : '') +
        (F.when === 'before' ? row('شكل النموذج', seg('forms.style', [['conversational', 'محادثة (سؤال بعد سؤال)'], ['classic', 'نموذج كامل']])) : '')) +
      card('الحقول', 'الحقول المطلوبة لا يستطيع الزائر تخطيها.',
        '<div class="ccw-tbl"><div class="ccw-tr th"><span>الحقل</span><span>إظهار</span><span>مطلوب</span></div>' + F.fields.map(function (f, i) {
          return '<div class="ccw-tr"><span>' + esc(f.label) + '</span><span>' + toggle('forms.fields.' + i + '.on') + '</span><span>' + toggle('forms.fields.' + i + '.req') + '</span></div>';
        }).join('') + '</div>' +
        row('طلب الموافقة على التواصل عبر واتساب', toggle('forms.waConsent'), 'تظهر مع رقم الجوال. لا يمكن مراسلة الزائر على واتساب دون هذه الموافقة.') +
        note('رقم الجوال الذي يكتبه الزائر يُحفظ «غير موثّق»، ولا يُدمج مع عميل موجود إلا بعد تأكيد هويته.'));
  };

  B.responses = function () {
    var names = [['greeting', 'رسالة الترحيب', 'عند بدء الزائر المحادثة'], ['waiting', 'رسالة الانتظار', 'إلى أن يرد موظف'], ['joined', 'انضمام موظف', 'عند استلام موظف للمحادثة'],
      ['busy', 'الموظفون مشغولون', 'بعد انتهاء مدة الانتظار'], ['offline', 'خارج أوقات العمل', 'حسب أوقات العمل في الإعدادات العامة'], ['closing', 'رسالة الإغلاق', 'عند إغلاق المحادثة']];
    return card('الرسائل', '', names.map(function (n) {
      return '<div class="ccw-msg"><div class="ccw-row-l"><span>' + n[1] + '</span><small>' + n[2] + '</small></div>' + area('responses.' + n[0], 2) + '</div>';
    }).join('') + '<div class="ccw-vars"><span>المتغيرات:</span>' + VARS.map(function (v) { return '<code dir="ltr">' + v + '</code>'; }).join('') + '</div>');
  };

  B.ratings = function () {
    return card('التقييم بعد المحادثة', '',
      row('طلب التقييم', toggle('ratings.on', true)) +
      (S.ratings.on ? row('نوع التقييم', seg('ratings.type', [['emoji', 'وجوه تعبيرية'], ['stars', 'نجوم'], ['thumbs', 'إعجاب / عدم إعجاب']])) +
        row('السؤال', input('ratings.question')) +
        row('طلب تعليق مع التقييم', toggle('ratings.comment')) : ''));
  };

  var BOTS = [['support', 'روبوت الدعم · مرتبط بقاعدة «اسئله الدعم»'], ['recruit', 'استقدام · بدون قاعدة معرفة']];
  B.bot = function () {
    var b = S.bot, c = b.complete, h = b.handover;
    var flds = [['name', 'الاسم'], ['phone', 'رقم الجوال'], ['email', 'البريد الإلكتروني'], ['city', 'المدينة'], ['service', 'الخدمة المطلوبة']];
    var avatars = [['bot', I('bot')], ['spark', I('spark')], ['headset', I('headset')], ['logo', '<b>C</b>']];
    var body = card('تشغيل المساعد', '',
      row('المساعد الذكي في دردشة الموقع', toggle('bot.on', true)) +
      (b.on ? row('الروبوت', select('bot.bot', BOTS) + '<a class="ccw-lnk" href="ai__chat.html">' + I('ext') + 'إعداد مساعد الدردشة والمزوّد</a>') +
        row('متى يرد؟', select('bot.when', [['always', 'دائماً، ويحوّل إلى موظف عند الحاجة'], ['offline', 'خارج أوقات العمل فقط'], ['busy', 'عند انشغال الموظفين أو خارج أوقات العمل']])) : ''));
    if (!b.on) return body + note('عند إيقاف المساعد تصل كل المحادثات إلى الموظفين مباشرة.');
    return body +
      card('الهوية والأسلوب', '',
        row('اسم المساعد', input('bot.name', ' maxlength="30"')) +
        row('الصورة', '<div class="ccw-avs">' + avatars.map(function (a) {
          return '<button type="button" class="ccw-av" data-k="bot.avatar" data-v="' + a[0] + '" aria-pressed="' + (b.avatar === a[0]) + '">' + a[1] + '</button>';
        }).join('') + '</div>') +
        row('أسلوب الرد', seg('bot.tone', [['formal', 'رسمي'], ['friendly', 'ودود'], ['brief', 'مختصر']])) +
        row('رسالة الترحيب', area('bot.greeting', 3))) +
      card('إكمال بيانات العميل', 'يسأل المساعد عن البيانات الناقصة أثناء المحادثة، ويحفظ الزائر عميلاً محتملاً، حتى يتابع معه فريقك لو غادر الموقع.',
        row('تفعيل', toggle('bot.complete.on', true)) +
        (c.on ? row('البيانات المطلوبة', '<div class="ccw-checks">' + flds.map(function (f) {
            return '<label><input type="checkbox" data-k="bot.complete.fields.' + f[0] + '"' + (c.fields[f[0]] ? ' checked' : '') + '><span>' + f[1] + '</span></label>';
          }).join('') + '</div>') +
          row('متى يسأل؟', select('bot.complete.timing', [['after_answer', 'بعد أول إجابة (موصى به)'], ['start', 'في بداية المحادثة'], ['handover', 'قبل التحويل إلى موظف فقط']]),
            'السؤال بعد الإجابة الأولى يرفع نسبة من يتركون بياناتهم، لأن الزائر حصل على فائدة أولاً.') +
          row('حفظه في إدارة العملاء', toggle('bot.complete.crm'), 'يُنشأ عميل محتمل بمسار التصفح والحملة التي جاء منها.') +
          (c.crm ? row('الوسم', input('bot.complete.label')) : '') : '')) +
      card('التحويل إلى موظف', '',
        row('عند طلب الزائر التحدث إلى موظف', toggle('bot.handover.onRequest')) +
        row('بعد أسئلة دون إجابة', select('bot.handover.unanswered', [['1', 'سؤال واحد'], ['2', 'سؤالين'], ['3', 'ثلاثة أسئلة'], ['0', 'لا يحوّل تلقائياً']])) +
        row('كلمات تحوّل مباشرة', input('bot.handover.keywords'), 'افصل بين الكلمات بفاصلة.') +
        row('القسم', select('bot.handover.dept', [['sales', 'المبيعات'], ['support', 'الدعم الفني'], ['any', 'أول موظف متاح']])) +
        row('إظهار زر «التحدث إلى موظف»', toggle('bot.handover.showButton'))) +
      card('حدود المساعد', '',
        row('يجيب من قاعدة المعرفة والأسئلة المتكررة فقط', toggle('bot.limits.onlyKnowledge'), 'لا يخترع أسعاراً أو معلومات غير موجودة.') +
        row('لا يعِد بمواعيد أو خصومات', toggle('bot.limits.noPromises')) +
        row('إظهار مصدر الإجابة للزائر', toggle('bot.limits.sources')) +
        row('عند عدم معرفة الإجابة', area('bot.fallback', 2))) +
      note('جرّب المساعد في المعاينة: اكتب سؤالاً في خانة الرسالة، مثل «كم سعر المتجر؟».');
  };

  B.voice = function () {
    var v = S.voice;
    return (v.on ? '' : note('المساعد الصوتي متوقف من <a href="ai__voice.html">صفحة إعداداته</a>، فلا يظهر على الموقع.', 'warn')) +
      V.sitePlace(v, { card: card, row: row, toggle: toggle, input: input }, 'voice.') +
      card('داخل نافذة الدردشة', '',
        row('إتاحته في الدردشة', toggle('voice.places.chat.on', true)) + (v.places.chat.on ?
          row('في الصفحة الرئيسية للدردشة', toggle('voice.places.chat.home')) + row('زر بجانب خانة الكتابة', toggle('voice.places.chat.composer')) : '')) +
      card('بقية الإعدادات', 'الصوت والأسلوب وبيانات ClickERP والحدود مشتركة بين الموقع وواتساب.', '<a class="ccw-btn sm" href="ai__voice.html">' + I('ext') + 'إعدادات المساعد الصوتي</a>');
  };

  var KIND = { file: ['file', 'ملف'], url: ['link', 'صفحة ويب'], text: ['text', 'نص'] };
  var STATUS = { ready: ['ok', 'جاهز'], indexing: ['busy', 'قيد المعالجة'], failed: ['bad', 'يحتاج مراجعة'] };
  B.knowledge = function () {
    var K = S.knowledge;
    var ready = K.sources.filter(function (s) { return s.status === 'ready'; }).length;
    return card('القاعدة المرتبطة', '',
        row('قاعدة المعرفة', select('knowledge.base', [['support', 'اسئله الدعم'], ['new', '+ قاعدة جديدة لهذا الموقع']]) + '<a class="ccw-lnk" href="ai__knowledge-bases.html">' + I('ext') + 'كل قواعد المعرفة</a>') +
        '<div class="ccw-kstat"><div><b>' + K.sources.length + '</b><span>مصدر</span></div><div><b>' + ready + '</b><span>جاهز للإجابة</span></div><div><b>' + S.faqs.items.length + '</b><span>سؤال متكرر</span></div></div>') +
      card('إضافة محتوى', 'المستندات القصيرة الواضحة أفضل من ملف واحد كبير.',
        '<label class="ccw-drop" data-drop><input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt" data-upload hidden>' + I('upload') +
        '<b>اسحب الملفات إلى هنا أو اضغط للاختيار</b><span>PDF وWord وExcel وCSV وTXT · حتى 20 م.ب للملف</span></label>' +
        '<div class="ccw-addrow"><span class="ccw-in-ic">' + I('link') + '</span><input class="ccw-in" dir="ltr" placeholder="https://clickandmore.sa/services" data-url-new><button type="button" class="ccw-btn sm" data-act="url-add">إضافة صفحة</button></div>' +
        '<p class="ccw-hint">يمكن إضافة خريطة الموقع (sitemap.xml) لقراءة كل الصفحات، ويُعاد قراءتها كل أسبوع.</p>' +
        '<details class="ccw-det"><summary>' + I('text') + 'كتابة نص مباشرة</summary><input class="ccw-in" placeholder="العنوان، مثل: سياسة الشحن" data-txt-title><textarea class="ccw-in" rows="3" placeholder="المحتوى" data-txt-body></textarea><button type="button" class="ccw-btn sm" data-act="txt-add">حفظ النص</button></details>') +
      card('المصادر', '', '<ul class="ccw-src">' + K.sources.map(function (s, i) {
        var st = STATUS[s.status];
        return '<li><span class="ccw-src-ic">' + I(KIND[s.kind][0]) + '</span><div><b' + (s.kind === 'url' ? ' dir="ltr"' : '') + '>' + esc(s.name) + '</b><small>' + KIND[s.kind][1] + ' · ' + esc(s.meta) + '</small>' +
          (s.note ? '<small class="bad">' + esc(s.note) + '</small>' : '') + '</div><span class="ccw-pill ' + st[0] + '">' + st[1] + '</span>' +
          (s.status === 'failed' ? '<button type="button" class="ccw-ib" data-act="src-retry" data-i="' + i + '" title="إعادة المعالجة" aria-label="إعادة المعالجة">' + I('refresh') + '</button>' : '') +
          '<button type="button" class="ccw-ib" data-act="src-del" data-i="' + i + '" title="حذف" aria-label="حذف">' + I('trash') + '</button></li>';
      }).join('') + '</ul>') +
      card('جرّب سؤالاً', 'اكتب سؤالاً كما يكتبه العميل، وشاهد إجابة المساعد ومصدرها.',
        '<div class="ccw-addrow"><input class="ccw-in" placeholder="مثال: هل يمكن إلغاء الطلب؟" data-try><button type="button" class="ccw-btn sm pri" data-act="try">اسأل</button></div><div data-try-out></div>');
  };

  B.faqs = function () {
    var F = S.faqs;
    var cats = [];
    F.items.forEach(function (f) { if (cats.indexOf(f.cat) < 0) cats.push(f.cat); });
    return card('طريقة العرض', '',
        row('أزرار أسئلة سريعة في بداية المحادثة', toggle('faqs.chips', true)) +
        (F.chips ? row('عدد الأزرار', seg('faqs.chipsCount', [['2', '2'], ['3', '3'], ['4', '4']])) : '') +
        row('في الصفحة الرئيسية للدردشة', toggle('faqs.inHome')) +
        row('في تبويب «المساعدة»', toggle('faqs.inHelp')) +
        '<a class="ccw-lnk" href="settings__website-chat__help-center.html">' + I('ext') + 'المقالات والأقسام في مركز المساعدة</a>') +
      (F.suggested.length ? card('أسئلة تكررت دون إجابة', 'سألها الزوار خلال آخر 30 يوماً ولم يجد المساعد لها إجابة.',
        '<ul class="ccw-sugg">' + F.suggested.map(function (s, i) {
          return '<li><span>' + esc(s.q) + '</span><small>' + s.n + ' مرات</small><button type="button" class="ccw-btn sm" data-act="sugg-add" data-i="' + i + '">' + I('plus') + 'إضافة إجابة</button><button type="button" class="ccw-ib" data-act="sugg-del" data-i="' + i + '" title="تجاهل" aria-label="تجاهل">' + I('x') + '</button></li>';
        }).join('') + '</ul>') : '') +
      card('الأسئلة', F.items.length + ' سؤالاً في ' + cats.length + ' أقسام. الأزرار السريعة تعرض أول الأسئلة في الترتيب.',
        '<div class="ccw-inline end"><label class="ccw-btn sm">' + I('upload') + 'استيراد من Excel<input type="file" accept=".xlsx,.xls,.csv" data-faq-import hidden></label><button type="button" class="ccw-btn sm pri" data-act="faq-new">' + I('plus') + 'سؤال جديد</button></div>' +
        '<div data-faq-form></div>' +
        cats.map(function (cat) {
          return '<h4 class="ccw-cat">' + esc(cat) + '</h4><ul class="ccw-faq">' + F.items.map(function (f, i) {
            if (f.cat !== cat) return '';
            return '<li><div><b>' + esc(f.q) + '</b><p>' + esc(f.a) + '</p></div><div class="ccw-faq-a">' +
              '<button type="button" class="ccw-ib" data-act="faq-up" data-i="' + i + '" title="أعلى" aria-label="أعلى"' + (sameCat(i, -1) < 0 ? ' disabled' : '') + '>' + I('up') + '</button>' +
              '<button type="button" class="ccw-ib" data-act="faq-down" data-i="' + i + '" title="أسفل" aria-label="أسفل"' + (sameCat(i, 1) < 0 ? ' disabled' : '') + '>' + I('down') + '</button>' +
              '<button type="button" class="ccw-ib" data-act="faq-edit" data-i="' + i + '" title="تعديل" aria-label="تعديل">' + I('form') + '</button>' +
              '<button type="button" class="ccw-ib" data-act="faq-del" data-i="' + i + '" title="حذف" aria-label="حذف">' + I('trash') + '</button></div></li>';
          }).join('') + '</ul>';
        }).join(''));
  };

  /** The next question up (-1) or down (1) in the same section, or -1. */
  function sameCat(i, dir) {
    var it = S.faqs.items;
    for (var j = i + dir; j >= 0 && j < it.length; j += dir) if (it[j].cat === it[i].cat) return j;
    return -1;
  }

  B.privacy = function () {
    var p = S.privacy;
    return card('موافقة الزائر', 'وفق نظام حماية البيانات الشخصية، يجب أن يعرف الزائر أن الموقع يجمع بياناته.',
        row('طريقة طلب الموافقة', select('privacy.consent', [['banner', 'إشعار صغير من الدردشة (موصى به)'], ['external', 'إشعار الموافقة الخاص بالموقع'], ['none', 'دون طلب موافقة']], true)) +
        (p.consent === 'banner' ? row('نص الإشعار', area('privacy.bannerText', 3)) : '') +
        (p.consent === 'external' ? note('عند موافقة الزائر في إشعار موقعك، يستدعي الموقع: <code dir="ltr">ClickChat.consent(true)</code>') : '') +
        (p.consent === 'none' ? note('دون طلب موافقة تقع مسؤولية إبلاغ الزوار على صاحب الموقع، ويجب ذكر الدردشة في سياسة الخصوصية.', 'warn') : '') +
        row('رابط سياسة الخصوصية', input('privacy.policyUrl', ' dir="ltr"'), 'يظهر في الإشعار وفي أسفل نموذج البيانات.')) +
      card('البيانات المحفوظة', '',
        row('إخفاء آخر جزء من عنوان IP', toggle('privacy.anonymizeIp'), 'يكفي لمعرفة المدينة، ولا يحدد جهاز الزائر.') +
        row('مدة الاحتفاظ ببيانات الزوار', select('privacy.retention', [['3', '3 أشهر'], ['6', '6 أشهر'], ['12', '12 شهراً (موصى به)'], ['24', '24 شهراً']]),
          'تُحذف تلقائياً بيانات الزائر الذي لم يعد طوال هذه المدة. لا تُحذف بيانات من أصبح عميلاً.') +
        row('قراءة نماذج الموقع', toggle('privacy.captureForms'), 'يقرأ الاسم والجوال والبريد من نماذج موقعك عند إرسالها، ولا يقرأ كلمات المرور.') +
        (p.captureForms ? note('أضف إلى سياسة الخصوصية في موقعك أن بيانات النماذج تُرسل إلى نظام خدمة العملاء.', 'warn') : '')) +
      card('طلبات الزوار', '', '<p class="ccw-p">عندما يطلب زائر حذف بياناته، احذفها من صفحة الزائر ← «حذف بيانات الزائر». يُحذف سجل الزيارات والمحادثات خلال 24 ساعة، ويُسجَّل الطلب في سجل الأنشطة.</p>');
  };

  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  B.config = function () {
    var c = S.config;
    return card('أوقات العمل', 'خارجها تظهر رسالة «خارج أوقات العمل»، ويرد المساعد حسب إعداده.',
        row('تفعيل أوقات العمل', toggle('config.hours.on', true)) +
        (c.hours.on ? row('الأيام', '<div class="ccw-days">' + DAYS.map(function (d, i) {
            return '<button type="button" data-act="day" data-i="' + i + '" aria-pressed="' + (c.hours.days.indexOf(i) >= 0) + '">' + d + '</button>';
          }).join('') + '</div>') +
          row('الوقت', '<div class="ccw-xy"><label>من <input class="ccw-in" type="time" data-k="config.hours.from" value="' + c.hours.from + '"></label><label>إلى <input class="ccw-in" type="time" data-k="config.hours.to" value="' + c.hours.to + '"></label></div>', 'بتوقيت الرياض.') : '')) +
      card('المحادثة', '',
        row('مدة انتظار رد الموظف', select('config.waitSeconds', [['30', '30 ثانية'], ['60', 'دقيقة'], ['120', 'دقيقتان'], ['300', '5 دقائق']]), 'بعدها تظهر رسالة «الموظفون مشغولون».') +
        row('إغلاق المحادثة عند عدم النشاط', toggle('config.idle.on', true)) +
        (c.idle.on ? row('بعد', select('config.idle.after', [['15', '15 دقيقة'], ['30', '30 دقيقة'], ['60', 'ساعة'], ['240', '4 ساعات']])) : '') +
        row('إرسال نسخة من المحادثة إلى بريد الزائر', toggle('config.transcript'))) +
      card('تخصيص متقدم', 'للمطورين: تنسيقات CSS تُطبّق على نافذة الدردشة.',
        '<textarea class="ccw-in mono" dir="ltr" rows="4" data-k="config.css" placeholder=".cw-header { font-weight: 700; }">' + esc(c.css) + '</textarea>');
  };

  /* ------------------------------------------------------------------ the assistant (preview + tester) */

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^؀-ۿa-z0-9\s]/g, ' ');
  }
  var STOP = ['هل', 'ما', 'كم', 'في', 'من', 'على', 'عن', 'الى', 'او', 'و', 'يا', 'انا', 'ابغى', 'ابي', 'عندكم', 'لو', 'سمحت', 'هو', 'هي', 'كيف', 'متى', 'اين', 'ايش', 'وش'];
  function words(s) {
    return norm(s).split(/\s+/).filter(function (w) { return w.length > 1 && STOP.indexOf(w) < 0; }).map(function (w) { return w.replace(/^ال/, '').replace(/^(وال|بال|لل)/, ''); });
  }
  function score(q, text) {
    var a = words(q), b = words(text), n = 0;
    a.forEach(function (w) {
      if (b.some(function (x) { return x === w || (w.length > 2 && x.length > 2 && (x.indexOf(w) === 0 || w.indexOf(x) === 0)); })) n++;
    });
    return a.length ? n / a.length : 0;
  }
  function answer(q) {
    var best = null;
    S.faqs.items.forEach(function (f) {
      var s = Math.max(score(q, f.q + ' ' + f.k), score(q, f.q) + 0.05);
      if (!best || s > best.s) best = { s: s, a: f.a, src: 'الأسئلة المتكررة' };
    });
    S.knowledge.sources.forEach(function (src) {
      if (src.status !== 'ready') return;
      (src.facts || []).forEach(function (f) {
        var s = score(q, f.k + ' ' + f.a);
        if (!best || s > best.s) best = { s: s, a: f.a, src: src.name };
      });
    });
    return best && best.s >= 0.34 ? best : null;
  }
  function wantsHuman(q) {
    var n = norm(q);
    if (/(موظف|شخص|انسان|بشري|مندوب|كلمني|اتصل|تواصل معي|خدمه العملاء)/.test(n)) return 'request';
    var kws = String(S.bot.handover.keywords || '').split(/[,،]/).map(function (k) { return norm(k).trim(); }).filter(Boolean);
    return kws.some(function (k) { return n.indexOf(k) >= 0; }) ? 'keyword' : null;
  }

  var FIELD_Q = {
    name: ['الاسم', 'حتى نتمكن من متابعتك لو أغلقت الصفحة، ما اسمك الكريم؟'],
    phone: ['رقم الجوال', 'شكراً %n%. ما رقم جوالك للتواصل؟'],
    email: ['البريد الإلكتروني', 'وما بريدك الإلكتروني؟'],
    city: ['المدينة', 'في أي مدينة أنت؟'],
    service: ['الخدمة المطلوبة', 'ما الخدمة التي تهمك؟']
  };
  var SERVICES = ['متجر إلكتروني', 'هوية بصرية', 'حملات إعلانية', 'إدارة حسابات التواصل'];

  var convo = null;   // preview conversation, rebuilt when settings that shape it change
  function freshConvo() {
    var msgs = [];
    var bot = S.bot.on;
    msgs.push({ who: bot ? 'bot' : 'sys', text: bot ? S.bot.greeting : fill(S.responses.greeting) });
    convo = { msgs: msgs, asking: null, data: {}, misses: 0, answered: 0, handed: false, chipsShown: true };
  }
  function fill(t) {
    return String(t || '').replace(/%visitor\.name%/g, (convo && convo.data.name) || 'أحمد').replace(/%operator\.name%/g, 'عبدالمنعم')
      .replace(/%brand\.name%/g, 'كليك آند مور').replace(/%wait\.time%/g, 'دقيقتين');
  }
  function neededFields() {
    var c = S.bot.complete;
    if (!S.bot.on || !c.on) return [];
    return ['name', 'phone', 'email', 'city', 'service'].filter(function (k) { return c.fields[k] && !convo.data[k]; });
  }
  function askNext() {
    var need = neededFields();
    if (!need.length) {
      convo.asking = null;
      convo.msgs.push({ who: 'note', text: S.bot.complete.crm ? 'حُفظ الزائر عميلاً محتملاً بوسم «' + S.bot.complete.label + '»' : 'اكتملت بيانات الزائر' });
      convo.msgs.push({ who: 'bot', text: 'شكراً لك. هل لديك سؤال آخر؟ ويمكنني تحويلك إلى أحد موظفينا متى شئت.' });
      return;
    }
    convo.asking = need[0];
    convo.msgs.push({ who: 'bot', text: FIELD_Q[need[0]][1].replace('%n%', convo.data.name || ''), ask: need[0] });
  }
  function handover(reason) {
    convo.handed = true;
    convo.asking = null;
    var need = S.bot.complete.on && S.bot.complete.timing === 'handover' ? neededFields() : [];
    if (need.length) { convo.pendingHandover = reason; askNext(); return; }
    var dept = { sales: 'المبيعات', support: 'الدعم الفني', any: 'خدمة العملاء' }[S.bot.handover.dept];
    if (!online) {
      convo.msgs.push({ who: 'sys', text: fill(S.responses.offline) });
      return;
    }
    convo.msgs.push({ who: 'note', text: 'حُوّلت المحادثة إلى قسم ' + dept + (reason === 'keyword' ? ' (كلمة تحويل)' : reason === 'miss' ? ' (أسئلة دون إجابة)' : '') });
    convo.msgs.push({ who: 'sys', text: fill(S.responses.waiting) });
  }
  function visitorSays(text) {
    text = String(text || '').trim();
    if (!text) return;
    if (!convo) freshConvo();
    convo.msgs.push({ who: 'me', text: text });
    convo.chipsShown = false;
    if (!S.bot.on || (S.bot.when === 'offline' && online)) {
      if (convo.msgs.filter(function (m) { return m.who === 'me'; }).length === 1) convo.msgs.push({ who: 'sys', text: fill(online ? S.responses.waiting : S.responses.offline) });
      return;
    }
    if (convo.asking) {
      var k = convo.asking;
      if (k === 'phone' && !/^[+\d][\d\s-]{7,}$/.test(text.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }))) {
        convo.msgs.push({ who: 'bot', text: 'يبدو أن الرقم غير مكتمل. اكتبه بهذا الشكل: 05XXXXXXXX' });
        return;
      }
      if (k === 'email' && !/\S+@\S+\.\S+/.test(text)) { convo.msgs.push({ who: 'bot', text: 'يرجى كتابة بريد إلكتروني صحيح، مثل name@example.com' }); return; }
      convo.data[k] = text;
      if (convo.pendingHandover && !neededFields().length) { var r = convo.pendingHandover; convo.pendingHandover = null; convo.handed = false; handover(r); return; }
      askNext();
      return;
    }
    if (convo.handed) { convo.msgs.push({ who: 'sys', text: 'وصلت رسالتك إلى الموظف، وسيرد عليك قريباً.' }); return; }
    var hw = wantsHuman(text);
    if (hw && (hw === 'keyword' || S.bot.handover.onRequest)) { handover(hw); return; }
    var a = answer(text);
    if (a) {
      convo.answered++;
      convo.msgs.push({ who: 'bot', text: a.a, src: S.bot.limits.sources ? a.src : null });
      var c = S.bot.complete;
      if (c.on && neededFields().length && ((c.timing === 'after_answer' && convo.answered === 1) || c.timing === 'start')) askNext();
      return;
    }
    convo.misses++;
    var lim = +S.bot.handover.unanswered;
    if (lim && convo.misses >= lim) { convo.msgs.push({ who: 'bot', text: S.bot.fallback }); handover('miss'); return; }
    convo.msgs.push({ who: 'bot', text: S.bot.fallback, offer: true });
  }

  /* ------------------------------------------------------------------ preview */

  function paint(c) { return c.mode === 'gradient' ? 'linear-gradient(135deg,' + c.from + ',' + c.to + ')' : c.solid; }
  function base(c) { return c.mode === 'gradient' ? c.from : c.solid; }
  var SEASON = { ramadan: '🌙', eid: '🎉', national_day: '🇸🇦', founding_day: '🏛️', new_year: '✨' };

  function botAv() {
    var a = S.bot.avatar;
    return '<span class="pv-av" style="background:' + paint(S.launcher.color) + '">' + (a === 'logo' ? '<b>C</b>' : I(a === 'spark' ? 'spark' : a === 'headset' ? 'headset' : 'bot')) + '</span>';
  }

  function pvHeader(title, sub, back) {
    var brand = S.window.header === 'brand';
    var av = S.bot.on && view === 'chat' && !(convo && convo.handed) ? botAv() : brand ? '<span class="pv-av logo">C</span>' : '<span class="pv-av op">عا</span>';
    return '<div class="pv-head" style="background:' + paint(S.launcher.color) + '">' + (back ? '<button type="button" class="pv-hb" data-pv="home" aria-label="رجوع">' + I('back') + '</button>' : '') +
      av + '<div class="pv-ht"><b>' + title + '</b><small><i class="' + (online ? 'on' : '') + '"></i>' + sub + '</small></div><button type="button" class="pv-hb" data-pv="launcher" aria-label="إغلاق">' + I('x') + '</button></div>';
  }

  function pvHome() {
    var W = S.window, h = W.home;
    var faqs = S.faqs.items.slice(0, 3);
    return '<div class="pv-home"><div class="pv-hero" style="background:' + paint(S.launcher.color) + '">' +
      '<div class="pv-hero-top">' + (W.showLogo ? '<span class="pv-logo">C</span><span>كليك آند مور</span>' : '<span></span>') + '<button type="button" class="pv-hb" data-pv="launcher" aria-label="إغلاق">' + I('x') + '</button></div>' +
      '<h4>' + esc(W.title) + '</h4><p>' + esc(W.desc) + '</p></div><div class="pv-cards">' +
      (h.chat ? '<button type="button" class="pv-card pv-start" data-pv="chat"><div><b>' + (online || S.bot.on ? 'ابدأ محادثة' : 'اترك رسالتك') + '</b><small>' +
        (S.bot.on ? 'يرد المساعد فوراً، ويتوفر الموظفون ' + (online ? 'الآن' : 'في أوقات العمل') : online ? 'نرد عادةً خلال دقائق' : 'نحن خارج أوقات العمل الآن') + '</small></div><span class="pv-go" style="background:' + base(S.launcher.color) + '">' + I('send') + '</span></button>' : '') +
      (V.active(S.voice) && S.voice.places.chat.on && S.voice.places.chat.home ? '<button type="button" class="pv-card pv-start" data-vc-open><div><b>تحدث مع المساعد</b><small>مكالمة صوتية، يجيب فوراً</small></div><span class="pv-go" style="background:' + base(S.launcher.color) + '">' + I('voice') + '</span></button>' : '') +
      (h.faqs && S.faqs.inHome && faqs.length ? '<div class="pv-card"><div class="pv-search">' + I('search') + '<span>ابحث في الأسئلة المتكررة</span></div>' + faqs.map(function (f) {
        return '<button type="button" class="pv-faqrow" data-pv-ask="' + esc(f.q) + '"><span>' + esc(f.q) + '</span>' + I('back') + '</button>';
      }).join('') + '</div>' : '') +
      (h.conversations ? '<button type="button" class="pv-card pv-row" data-pv="chat">' + I('history') + '<span>محادثتك الأخيرة</span></button>' : '') +
      (h.whatsapp ? '<div class="pv-card pv-row">' + I('wa') + '<span>تواصل معنا عبر واتساب</span></div>' : '') +
      '</div>' + pvTabs('home') + '</div>';
  }

  function pvTabs(on) {
    var t = [['home', 'الرئيسية', 'window'], ['chat', 'المحادثة', 'chat'], ['help', 'المساعدة', 'help']];
    return '<nav class="pv-tabs">' + t.map(function (x) {
      return '<button type="button" data-pv="' + x[0] + '"' + (on === x[0] ? ' class="on" style="color:' + base(S.launcher.color) + '"' : '') + '>' + I(x[2]) + '<span>' + x[1] + '</span></button>';
    }).join('') + '</nav>';
  }

  function pvChat() {
    if (!convo) freshConvo();
    var bot = S.bot.on && !convo.handed;
    var title = bot ? esc(S.bot.name) : S.window.header === 'brand' ? 'كليك آند مور' : 'عبدالمنعم امين';
    var sub = bot ? 'مساعد ذكي · يرد فوراً' : online ? 'متصل الآن' : 'غير متصل';
    var col = base(S.launcher.color);
    var chips = S.faqs.chips && convo.chipsShown ? S.faqs.items.slice(0, +S.faqs.chipsCount) : [];
    var body = convo.msgs.map(function (m) {
      if (m.who === 'note') return '<div class="pv-note">' + I('check') + esc(m.text) + '</div>';
      if (m.who === 'me') return '<div class="pv-m me" style="background:' + col + '">' + esc(m.text) + '</div>';
      return '<div class="pv-m">' + (m.who === 'bot' ? '<small class="pv-by">' + esc(S.bot.name) + '</small>' : '') + esc(fill(m.text)) +
        (m.src ? '<small class="pv-src">' + I('book') + 'المصدر: ' + esc(m.src) + '</small>' : '') +
        (m.ask === 'service' ? '<span class="pv-opts">' + SERVICES.map(function (s) { return '<button type="button" data-pv-ask="' + s + '">' + s + '</button>'; }).join('') + '</span>' : '') +
        (m.offer ? '<span class="pv-opts"><button type="button" data-pv-human>التحدث إلى موظف</button></span>' : '') + '</div>';
    }).join('');
    if (chips.length) body += '<div class="pv-chips">' + chips.map(function (f) { return '<button type="button" data-pv-ask="' + esc(f.q) + '" style="border-color:' + col + ';color:' + col + '">' + esc(f.q) + '</button>'; }).join('') + '</div>';
    var need = S.bot.on && S.bot.complete.on ? ['name', 'phone', 'email', 'city', 'service'].filter(function (k) { return S.bot.complete.fields[k]; }) : [];
    var got = need.filter(function (k) { return convo.data[k]; }).length;
    var progress = need.length && (convo.asking || got) ? '<div class="pv-prog"><span>بيانات العميل</span><i><b style="width:' + Math.round(got / need.length * 100) + '%;background:' + col + '"></b></i><span>' + got + ' من ' + need.length + '</span></div>' : '';
    var ph = convo.asking ? FIELD_Q[convo.asking][0] + '…' : 'اكتب رسالتك…';
    var waOk = convo.asking === 'phone' && S.forms.waConsent ? '<label class="pv-consent"><input type="checkbox" checked> أوافق على التواصل معي عبر واتساب</label>' : '';
    return '<div class="pv-chat">' + pvHeader(title, sub) + progress + '<div class="pv-body" data-pv-body>' + body + '</div>' +
      (bot && S.bot.handover.showButton && !convo.asking ? '<button type="button" class="pv-human" data-pv-human>' + I('headset') + 'التحدث إلى موظف</button>' : '') + waOk +
      '<form class="pv-comp" data-pv-form><input placeholder="' + ph + '" aria-label="رسالة تجريبية" data-pv-in' + (convo.asking === 'phone' ? ' inputmode="tel" dir="ltr"' : '') + '>' +
      (V.active(S.voice) && S.voice.places.chat.on && S.voice.places.chat.composer ? '<button type="button" class="ccv-mic" data-vc-open aria-label="التحدث مع المساعد" title="التحدث مع المساعد">' + I('voice') + '</button>' : '') + '<span class="pv-ci">' + I('clip') + '</span><span class="pv-ci">' + I('smile') + '</span><button type="submit" class="pv-send" style="background:' + col + '" aria-label="إرسال">' + I('send') + '</button></form>' +
      '<p class="pv-pw">مدعوم من ClickChat' + (S.privacy.policyUrl ? ' · <span>سياسة الخصوصية</span>' : '') + '</p></div>';
  }

  function pvForm() {
    var f = S.forms.fields.filter(function (x) { return x.on; });
    return '<div class="pv-chat">' + pvHeader('كليك آند مور', online ? 'متصل الآن' : 'غير متصل') + '<div class="pv-body pv-formb">' +
      (S.forms.when === 'never' ? '<p class="pv-empty">لا يُطلب من الزائر أي بيانات.</p>' : S.forms.when === 'assistant' ?
        '<p class="pv-empty">يطلب المساعد البيانات أثناء المحادثة. اختر «المحادثة» في المعاينة لتجربتها.</p>' :
        '<p class="pv-ft">قبل أن نبدأ، عرّفنا بنفسك:</p>' + f.map(function (x) {
          return '<label class="pv-fl"><span>' + esc(x.label) + (x.req ? ' <i>*</i>' : '') + '</span><input disabled placeholder="' + esc(x.label) + '"></label>';
        }).join('') + (S.forms.waConsent ? '<label class="pv-consent"><input type="checkbox" checked disabled> أوافق على التواصل معي عبر واتساب</label>' : '') +
        '<button type="button" class="pv-btn" style="background:' + paint(S.launcher.color) + '">بدء المحادثة</button>') + '</div></div>';
  }

  function pvHelp() {
    var cats = {};
    S.faqs.items.forEach(function (f) { (cats[f.cat] = cats[f.cat] || []).push(f); });
    return '<div class="pv-chat">' + pvHeader('المساعدة', 'إجابات فورية') + '<div class="pv-body pv-help"><div class="pv-search box">' + I('search') + '<span>ابحث عن سؤالك</span></div>' +
      (S.faqs.inHelp ? Object.keys(cats).map(function (c) {
        return '<p class="pv-hc">' + esc(c) + '</p>' + cats[c].map(function (f, i) {
          return '<details class="pv-q"' + (i === 0 && c === Object.keys(cats)[0] ? ' open' : '') + '><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>';
        }).join('');
      }).join('') : '<p class="pv-empty">الأسئلة المتكررة مخفية من تبويب المساعدة.</p>') + '</div>' + pvTabs('help') + '</div>';
  }

  function pvRating() {
    var r = S.ratings;
    var opts = r.type === 'stars' ? '<div class="pv-stars">' + [1, 2, 3, 4, 5].map(function (i) { return '<span class="' + (i <= 4 ? 'on' : '') + '">' + I('star') + '</span>'; }).join('') + '</div>' :
      r.type === 'thumbs' ? '<div class="pv-emo"><span>👍</span><span>👎</span></div>' : '<div class="pv-emo"><span>😞</span><span>😐</span><span>🙂</span><span>😍</span></div>';
    return '<div class="pv-chat">' + pvHeader('كليك آند مور', 'انتهت المحادثة') + '<div class="pv-body pv-rate">' +
      '<div class="pv-m">' + esc(fill(S.responses.closing)) + '</div>' +
      (r.on ? '<div class="pv-rcard"><b>' + esc(r.question) + '</b>' + opts + (r.comment ? '<textarea disabled placeholder="أضف تعليقاً (اختياري)"></textarea>' : '') +
        '<button type="button" class="pv-btn" style="background:' + paint(S.launcher.color) + '">إرسال</button></div>' : '<p class="pv-empty">التقييم متوقف.</p>') + '</div></div>';
  }

  function pvConsent() {
    var p = S.privacy;
    if (p.consent !== 'banner') return pvHome();
    return '<div class="pv-chat">' + pvHeader('كليك آند مور', online ? 'متصل الآن' : 'غير متصل') + '<div class="pv-body pv-cons"><div class="pv-rcard">' + I('shield') +
      '<p>' + esc(p.bannerText) + '</p>' + (p.policyUrl ? '<u>سياسة الخصوصية</u>' : '') +
      '<div class="pv-cbtns"><button type="button" class="pv-btn" style="background:' + paint(S.launcher.color) + '">موافق</button><button type="button" class="pv-btn ghost">لا، شكراً</button></div></div></div></div>';
  }

  function launcher() {
    var L = S.launcher;
    if (L.visibility === 'hidden' || L.visibility === 'action') return '';
    if (L.hideOffline && !online) return '';
    var open = view !== 'launcher';
    var msg = !L.hideMessage && !open && L.style === 'coin' ?
      '<div class="pv-bubble"><span class="pv-bav" style="background:' + paint(L.color) + '">ن</span><div><b>نورة · كليك آند مور</b><span>' + esc(L.message) + '</span></div><button type="button" class="pv-bx" aria-label="إغلاق الرسالة" data-pv="launcher">' + I('x') + '</button></div>' : '';
    var btn = lbtn(open ? 'open' : !online ? 'offline' : msg ? 'unread' : 'closed');
    return open ? btn : msg + V.dock(S.voice, btn, paint(L.color), online, glyph(L.icon));
  }

  /* what the hidden mode records, shown only in the preview */
  function trackPanel() {
    if (!S.install.track) return '<div class="pv-track off"><header><i></i><b>الزر مخفي والقياس متوقف</b></header><p>لا يُسجَّل شيء عن هذا الزائر.</p></div>';
    var T = S.track, ev = [];
    if (T.pages) ev.push(['pages', 'فتح الصفحة الرئيسية', 'الآن']);
    if (T.source) ev.push(['globe', 'المصدر: إعلان Google · حملة «متاجر سلة»', 'الآن']);
    if (T.device) ev.push(['monitor', 'آيفون · Safari · الرياض', 'الآن']);
    if (T.scroll) ev.push(['scroll', 'قرأ 65% من الصفحة', '0:42']);
    if (T.pages) ev.push(['pages', 'انتقل إلى ‎/pricing‎ · بقي 1:20', '1:05']);
    if (T.clicks) ev.push(['pointer', 'نقر زر واتساب', '2:26']);
    if (S.privacy.captureForms) ev.push(['form', 'أرسل نموذج «اطلب عرض سعر»', '2:58']);
    return '<div class="pv-track"><header><i></i><b>وضع القياس</b><small>معاينة فقط، لا يراها الزائر</small></header>' +
      (ev.length ? '<ul>' + ev.map(function (e) { return '<li>' + I(e[0]) + '<span>' + e[1] + '</span><time>' + e[2] + '</time></li>'; }).join('') + '</ul>' : '<p>اختر ما يُقاس من قسم «قياس الزوار».</p>') + '</div>';
  }

  /* a voice call in the preview: kept while the page around it is redrawn */
  var voiceCall = null;
  function dropCall() { if (voiceCall) { voiceCall.destroy(); voiceCall = null; } }
  function renderPreview() {
    var box = root.querySelector('[data-pv-stage]');
    if (!box) return;
    var mobile = device === 'mobile';
    var L = S.launcher;
    var side = mobile ? L.mside : L.side, x = mobile ? L.mx : L.x, y = mobile ? L.my : L.y;
    var path = L.visibility === 'pages' && L.rules.mode === 'show' && L.rules.paths[0] ? L.rules.paths[0].replace(/\*$/, '') : '';
    var hiddenMode = L.visibility === 'hidden', actionMode = L.visibility === 'action'; // action: a button of the site itself opens the chat
    var panel = { launcher: '', home: pvHome(), chat: pvChat(), form: pvForm(), help: pvHelp(), rating: pvRating(), consent: pvConsent(), voice: '<div class="ccv-slot" data-slot></div>' }[view];
    if (S.install.hideMobile && mobile && !actionMode) panel = '';
    var dock = 'style="' + (side === 'right' ? 'right' : 'left') + ':' + Math.round(x * 0.7) + 'px;bottom:' + Math.round(y * 0.7) + 'px"';
    var size = mobile ? 'full' : S.window.size;
    box.className = 'pv-site ' + device + (S.window.theme === 'dark' ? ' pv-dark' : '');
    box.innerHTML = '<div class="pv-bar"><i></i><i></i><i></i><span dir="ltr">' + (S.install.domains[0] || 'example.com') + esc(path) + '</span></div>' +
      '<div class="pv-page"><div class="pv-nav"><b>كليك آند مور</b><span></span><span></span><span></span></div><div class="pv-hero-s"><span></span><span></span><span class="s"></span></div><div class="pv-grid"><span></span><span></span><span></span></div>' +
      '<div class="pv-sec"><span></span><span></span><span class="w"></span></div><div class="pv-grid two"><span></span><span></span></div><div class="pv-sec"><span></span><span class="w"></span></div><div class="pv-foot"></div></div>' +
      (S.install.hideMobile && mobile && !hiddenMode && !actionMode ? '<p class="pv-hidden">الزر مخفي على الجوال، ويستمر قياس الزوار</p>' :
        '<div class="pv-dock ' + side + '" ' + dock + '>' + (panel ? '<div class="pv-panel ' + size + '">' + panel + '</div>' : '') + (panel && size === 'full' ? '' : launcher()) + '</div>') +
      (actionMode && view === 'launcher' ? '<button type="button" class="pv-actbtn" data-pv="home">الدعم الفني</button>' : '') +
      (hiddenMode && view === 'launcher' ? trackPanel() : '');
    var vs = box.querySelector('[data-slot]');
    if (!vs) dropCall();
    else {
      if (!voiceCall) voiceCall = V.call(document.createElement('div'), { S: V.clone(S.voice), color: base(L.color), from: 'site', onType: function () { view = 'chat'; renderPreview(); }, onClose: function () { view = 'launcher'; renderPreview(); } });
      vs.appendChild(voiceCall.el);
    }
    var b = box.querySelector('[data-pv-body]');
    if (b) b.scrollTop = b.scrollHeight;
    root.querySelectorAll('[data-view]').forEach(function (el) { el.setAttribute('aria-selected', String(el.getAttribute('data-view') === view)); });
  }

  /* ------------------------------------------------------------------ page */

  function menu() {
    return '<nav class="ccw-menu" aria-label="أقسام الإعدادات">' + GROUPS.map(function (g) {
      return '<p>' + g.label + '</p>' + g.items.map(function (it) {
        return '<a href="#' + it[0] + '" data-go="' + it[0] + '"' + (it[0] === page ? ' aria-current="page"' : '') + '>' + I(it[2]) + '<span>' + it[1] + '</span>' +
          (it[0] === 'knowledge' && S.knowledge.sources.some(function (s) { return s.status === 'failed'; }) ? '<i class="ccw-dot warn" title="مصدر يحتاج مراجعة"></i>' : '') +
          (it[0] === 'faqs' && S.faqs.suggested.length ? '<em>' + S.faqs.suggested.length + '</em>' : '') + '</a>';
      }).join('');
    }).join('') + '</nav>';
  }

  var VIEWS = [['launcher', 'الزر'], ['home', 'الرئيسية'], ['chat', 'المحادثة'], ['form', 'النموذج'], ['help', 'المساعدة'], ['rating', 'التقييم']];

  function shell() {
    root.innerHTML =
      '<div class="ccw-top"><a class="ccw-ib" href="settings__website-chat__sites.html" aria-label="رجوع إلى المواقع">' + I('back') + '</a>' +
      '<nav class="ccw-crumb" aria-label="مسار التنقل"><a href="settings.html">الإعدادات</a><span>›</span><a href="settings__website-chat__sites.html">المواقع</a><span>›</span><b>إعدادات الدردشة ومظهرها</b></nav>' +
      '<select class="ccw-in ccw-site-sel" aria-label="الموقع"><option>موقع كليك آند مور · clickandmore.sa</option></select>' +
      '<a class="ccw-btn" href="settings__website-chat__sites.html" data-act="demo">' + I('ext') + 'معاينة على موقع تجريبي</a></div>' +
      '<div class="ccw-grid"><aside class="ccw-side" data-menu></aside><section class="ccw-body" data-body aria-live="polite"></section>' +
      '<aside class="ccw-pv" aria-label="معاينة حية"><div class="ccw-pv-bar"><div class="ccw-pv-views" role="tablist">' +
      VIEWS.map(function (v) { return '<button type="button" role="tab" data-view="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="ccw-pv-opts"><div class="ccw-seg sm" role="radiogroup" aria-label="الجهاز"><button type="button" data-device="desktop" aria-checked="true" role="radio">' + I('monitor') + 'كمبيوتر</button><button type="button" data-device="mobile" aria-checked="false" role="radio">' + I('phone') + 'جوال</button></div>' +
      '<div class="ccw-seg sm" role="radiogroup" aria-label="الحالة"><button type="button" data-online="1" aria-checked="true" role="radio">في أوقات العمل</button><button type="button" data-online="0" aria-checked="false" role="radio">خارجها</button></div>' +
      '<button type="button" class="ccw-ib" data-act="pv-reset" title="بدء المحادثة التجريبية من جديد" aria-label="بدء المحادثة التجريبية من جديد">' + I('refresh') + '</button></div>' +
      '<div data-pv-stage></div><p class="ccw-pv-note">المعاينة تتغير مع كل تعديل، ويمكنك محادثة المساعد فيها.</p></aside></div>' +
      '<div class="ccw-save" role="region" aria-label="حفظ التغييرات" data-save hidden><p>لديك تغييرات غير محفوظة</p><button type="button" class="ccw-btn" data-act="discard">تجاهل</button><button type="button" class="ccw-btn pri" data-act="save">حفظ التغييرات</button></div>' +
      '<div class="ccw-toast" role="status" aria-live="polite" data-toast hidden></div>';
  }

  function renderMenu() { root.querySelector('[data-menu]').innerHTML = menu(); }
  function renderBody() {
    root.querySelector('[data-body]').innerHTML = '<header class="ccw-h"><span class="ccw-h-ic">' + I(ICONS[page]) + '</span><div><h1>' + TITLES[page] + '</h1><p>' + DESC[page] + '</p></div></header>' + B[page]();
  }
  function dirty() { return JSON.stringify(S) !== JSON.stringify(saved); }
  function renderSave() { root.querySelector('[data-save]').hidden = !dirty(); }
  var tt;
  function toast(msg) {
    var t = root.querySelector('[data-toast]');
    t.textContent = msg; t.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function changed(re, keepConvo) {
    if (!keepConvo) convo = null;
    dropCall();
    if (re) renderBody();
    else if (page === 'launcher') {
      var sh = root.querySelector('[data-lshow]');
      if (sh) sh.innerHTML = showcase();
      root.querySelectorAll('.ccw-itile-b').forEach(function (b) { b.style.background = paint(S.launcher.color); b.style.setProperty('--lc', base(S.launcher.color)); });
    }
    renderMenu(); renderPreview(); renderSave();
  }
  function go(p) {
    if (!TITLES[p]) return;
    page = p; view = VIEW_OF[p];
    if (location.hash.slice(1) !== p) history.replaceState(null, '', '#' + p);
    renderMenu(); renderBody(); renderPreview();
    root.querySelector('[data-body]').scrollTop = 0;
    if (window.matchMedia('(max-width: 1023px)').matches) root.querySelector('[data-body]').scrollIntoView({ block: 'start' });
  }

  function cast(k, v) {
    var old = get(k);
    if (typeof old === 'number') return +v;
    if (typeof old === 'boolean') return !!v;
    return v;
  }

  /* ------------------------------------------------------------------ events */

  root.addEventListener('input', function (e) {
    var el = e.target, k = el.getAttribute('data-k');
    if (!k || el.type === 'checkbox') return;
    if (el.type === 'number') { var n = parseInt(el.value, 10); if (isNaN(n)) return; set(k, Math.max(+el.min || 0, Math.min(+el.max || 999, n))); }
    else set(k, cast(k, el.value));
    if (k === 'launcher.color.solid') { root.querySelectorAll('.ccw-swatch[data-c]').forEach(function (s) { s.setAttribute('aria-pressed', 'false'); }); }
    changed(el.hasAttribute('data-re') || el.tagName === 'SELECT', !/^(bot|faqs|responses|forms|knowledge)/.test(k));
  });
  root.addEventListener('change', function (e) {
    var el = e.target, k = el.getAttribute('data-k');
    if (el.hasAttribute('data-act-inv')) { set(el.getAttribute('data-act-inv'), !el.checked); changed(true, true); return; }
    if (k && el.type === 'checkbox') { set(k, el.checked); changed(el.hasAttribute('data-re'), !/^(bot|faqs|forms)/.test(k)); return; }
    if (el.matches('[data-upload]')) { addFiles(el.files); el.value = ''; return; }
    if (el.matches('[data-faq-import]')) { importFaqs(el.files[0]); el.value = ''; }
  });

  root.addEventListener('click', function (e) {
    var t = e.target.closest('button, a, [data-drop]');
    if (!t || !root.contains(t)) return;

    if (t.closest('.vc')) return;
    if (t.hasAttribute('data-vc-open')) { dropCall(); view = 'voice'; renderPreview(); return; }
    if (t.hasAttribute('data-go')) { e.preventDefault(); go(t.getAttribute('data-go')); return; }
    if (t.hasAttribute('data-view')) { view = t.getAttribute('data-view'); renderPreview(); return; }
    if (t.hasAttribute('data-device')) { device = t.getAttribute('data-device'); t.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(b === t)); }); renderPreview(); return; }
    if (t.hasAttribute('data-online')) { online = t.getAttribute('data-online') === '1'; t.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(b === t)); }); convo = null; renderPreview(); return; }
    if (t.hasAttribute('data-pv')) { view = t.getAttribute('data-pv'); renderPreview(); return; }
    if (t.hasAttribute('data-pv-ask')) { if (view !== 'chat') view = 'chat'; if (!convo) freshConvo(); visitorSays(t.getAttribute('data-pv-ask')); renderPreview(); return; }
    if (t.hasAttribute('data-pv-human')) { if (!convo) freshConvo(); convo.msgs.push({ who: 'me', text: 'أريد التحدث إلى موظف' }); convo.chipsShown = false; handover('request'); renderPreview(); return; }
    if (t.hasAttribute('data-copy')) {
      var txt = t.getAttribute('data-copy');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('نُسخ الكود'); }, function () { toast('تعذّر النسخ، انسخ الكود يدوياً'); });
      return;
    }
    if (t.matches('[data-k][data-v]')) {
      set(t.getAttribute('data-k'), cast(t.getAttribute('data-k'), t.getAttribute('data-v')));
      if (t.getAttribute('data-k') === 'launcher.visibility' && S.launcher.visibility === 'hidden' && !S.install.track) { S.install.track = true; toast('فُعّل تتبع الزوار، لأن الوضع المخفي يعتمد عليه'); }
      changed(true, !/^(bot|faqs)/.test(t.getAttribute('data-k'))); return; }

    var act = t.getAttribute('data-act');
    if (!act) return;
    var i = +t.getAttribute('data-i');
    switch (act) {
      case 'save':
        saved = clone(S);
        V.save(S.voice);
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (err) { /* private mode */ }
        renderSave(); toast('حُفظت التغييرات. تظهر في موقعك خلال دقيقة.');
        break;
      case 'discard': S = clone(saved); convo = null; changed(true); toast('أُلغيت التغييرات'); break;
      case 'demo': e.preventDefault(); toast('في التطبيق تفتح صفحة تجريبية فيها الدردشة بالإعدادات المحفوظة.'); break;
      case 'recheck': toast('الكود مثبّت ويعمل على clickandmore.sa'); break;
      case 'mail-dev': toast('في التطبيق تُرسل الخطوات والكود إلى بريد المطوّر.'); break;
      case 'replay': {
        var sh = root.querySelector('[data-lshow]');
        if (!sh) return;
        if (S.launcher.motion === 'none') { toast('حركة الظهور متوقفة: يظهر الزر مباشرة دون حركة'); return; }
        sh.classList.remove('play'); void sh.offsetWidth; sh.classList.add('play'); break;
      }
      case 'path-del': S.launcher.rules.paths.splice(i, 1); changed(true, true); break;
      case 'path-add': {
        var pi = root.querySelector('[data-path-new]'), pv = pi.value.trim().replace(/^https?:\/\/[^/]+/, '');
        if (pv && pv.charAt(0) !== '/') pv = '/' + pv;
        if (!/^\/[^\s]*$/.test(pv)) { toast('اكتب مسار صفحة صحيحاً، مثل /pricing'); pi.focus(); return; }
        if (S.launcher.rules.paths.indexOf(pv) < 0) S.launcher.rules.paths.push(pv);
        changed(true, true); break;
      }
      case 'color': S.launcher.color.solid = t.getAttribute('data-c'); changed(true, true); break;
      case 'dom-del': S.install.domains.splice(i, 1); changed(true, true); break;
      case 'dom-add': {
        var inp = root.querySelector('[data-dom-new]'), d = inp.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) { toast('اكتب نطاقاً صحيحاً، مثل example.com'); inp.focus(); return; }
        if (S.install.domains.indexOf(d) < 0) S.install.domains.push(d);
        changed(true, true); break;
      }
      case 'day': {
        var days = S.config.hours.days, at = days.indexOf(i);
        if (at >= 0) days.splice(at, 1); else days.push(i);
        days.sort(); changed(true, true); break;
      }
      case 'src-del': S.knowledge.sources.splice(i, 1); changed(true); break;
      case 'src-retry': index(S.knowledge.sources[i]); break;
      case 'url-add': {
        var u = root.querySelector('[data-url-new]'), url = u.value.trim().replace(/^https?:\/\//, '');
        if (!/^[^\s/]+\.[^\s/]+/.test(url)) { toast('اكتب رابط صفحة صحيحاً'); u.focus(); return; }
        var s = { id: 's' + Date.now(), kind: 'url', name: url, meta: /sitemap/.test(url) ? 'خريطة موقع' : 'صفحة ويب', status: 'indexing', facts: [] };
        S.knowledge.sources.unshift(s); changed(true); index(s); break;
      }
      case 'txt-add': {
        var ti = root.querySelector('[data-txt-title]').value.trim(), bo = root.querySelector('[data-txt-body]').value.trim();
        if (!ti || !bo) { toast('اكتب العنوان والمحتوى'); return; }
        var st = { id: 's' + Date.now(), kind: 'text', name: ti, meta: bo.length + ' حرفاً', status: 'indexing', facts: [{ k: ti, a: bo }] };
        S.knowledge.sources.unshift(st); changed(true); index(st); break;
      }
      case 'try': {
        var q = root.querySelector('[data-try]').value.trim(), out = root.querySelector('[data-try-out]');
        if (!q) return;
        var a = answer(q);
        out.innerHTML = a ? '<div class="ccw-try ok"><b>' + esc(a.a) + '</b><small>' + I('book') + 'المصدر: ' + esc(a.src) + '</small></div>' :
          '<div class="ccw-try bad"><b>' + esc(S.bot.fallback) + '</b><small>' + I('alert') + 'لا توجد إجابة في المصادر. أضفه سؤالاً متكرراً.</small><button type="button" class="ccw-btn sm" data-act="try-faq">' + I('plus') + 'إضافة كسؤال متكرر</button></div>';
        break;
      }
      case 'try-faq': faqForm({ q: root.querySelector('[data-try]').value.trim(), a: '', cat: 'الخدمات' }, -1, true); break;
      case 'faq-new': faqForm({ q: '', a: '', cat: S.faqs.items[0] ? S.faqs.items[0].cat : 'عام' }, -1); break;
      case 'faq-edit': faqForm(S.faqs.items[i], i); break;
      case 'faq-del': if (window.confirm('حذف السؤال «' + S.faqs.items[i].q + '»؟')) { S.faqs.items.splice(i, 1); changed(true); } break;
      case 'faq-up': case 'faq-down': {
        var it = S.faqs.items, j = sameCat(i, act === 'faq-up' ? -1 : 1);
        if (j < 0) return;
        var tmp = it[i]; it[i] = it[j]; it[j] = tmp; changed(true); break;
      }
      case 'faq-save': {
        var box = root.querySelector('[data-faq-form]');
        var fq = box.querySelector('[name=q]').value.trim(), fa = box.querySelector('[name=a]').value.trim(), fc = box.querySelector('[name=cat]').value.trim() || 'عام';
        if (!fq || !fa) { toast('اكتب السؤال والإجابة'); return; }
        var idx = +box.getAttribute('data-i');
        if (idx >= 0) { S.faqs.items[idx].q = fq; S.faqs.items[idx].a = fa; S.faqs.items[idx].cat = fc; }
        else S.faqs.items.push({ id: 'f' + Date.now(), q: fq, a: fa, cat: fc, k: '' });
        var sg = box.getAttribute('data-sugg');
        if (sg !== null && sg !== '') S.faqs.suggested.splice(+sg, 1);
        var back = box.hasAttribute('data-back');
        changed(true);
        if (back) go('knowledge');
        toast(idx >= 0 ? 'عُدّل السؤال' : 'أُضيف السؤال، ويستخدمه المساعد فوراً');
        break;
      }
      case 'faq-cancel': root.querySelector('[data-faq-form]').innerHTML = ''; break;
      case 'sugg-add': faqForm({ q: S.faqs.suggested[i].q, a: '', cat: 'الخدمات' }, -1, false, i); break;
      case 'sugg-del': S.faqs.suggested.splice(i, 1); changed(true, true); break;
      case 'pv-reset': convo = null; renderPreview(); break;
    }
  });

  root.addEventListener('submit', function (e) {
    if (!e.target.matches('[data-pv-form]')) return;
    e.preventDefault();
    var inp = e.target.querySelector('[data-pv-in]');
    visitorSays(inp.value);
    renderPreview();
    var again = root.querySelector('[data-pv-in]');
    if (again) again.focus();
  });
  root.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.matches('[data-try]')) { e.preventDefault(); root.querySelector('[data-act="try"]').click(); }
    if (e.target.matches('[data-path-new]')) { e.preventDefault(); root.querySelector('[data-act="path-add"]').click(); }
    if (e.target.matches('[data-dom-new]')) { e.preventDefault(); root.querySelector('[data-act="dom-add"]').click(); }
    if (e.target.matches('[data-url-new]')) { e.preventDefault(); root.querySelector('[data-act="url-add"]').click(); }
  });

  /* drag & drop files on the knowledge drop zone */
  root.addEventListener('dragover', function (e) { var z = e.target.closest && e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
  root.addEventListener('dragleave', function (e) { var z = e.target.closest && e.target.closest('[data-drop]'); if (z) z.classList.remove('over'); });
  root.addEventListener('drop', function (e) { var z = e.target.closest && e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.remove('over'); addFiles(e.dataTransfer.files); } });

  function addFiles(files) {
    var ok = /\.(pdf|docx?|xlsx?|csv|txt)$/i, n = 0;
    Array.prototype.forEach.call(files || [], function (f) {
      if (!ok.test(f.name)) { toast('نوع الملف «' + f.name + '» غير مدعوم'); return; }
      if (f.size > 20 * 1024 * 1024) { toast('الملف «' + f.name + '» أكبر من 20 م.ب'); return; }
      var kb = f.size / 1024, s = { id: 's' + Date.now() + n, kind: 'file', name: f.name, meta: kb > 1024 ? (kb / 1024).toFixed(1) + ' م.ب' : Math.max(1, Math.round(kb)) + ' ك.ب', status: 'indexing', facts: [] };
      S.knowledge.sources.unshift(s); n++;
      index(s);
    });
    if (n) { changed(true); toast('رُفع ' + (n === 1 ? 'ملف واحد' : n + ' ملفات') + '، وتجري معالجته'); }
  }
  function index(s) {
    s.status = 'indexing'; s.note = '';
    if (page === 'knowledge') renderBody();
    setTimeout(function () {
      var live = S.knowledge.sources.filter(function (x) { return x.id === s.id; })[0];
      if (!live) return;
      live.status = 'ready';
      if (page === 'knowledge') renderBody();
      renderMenu(); renderSave();
    }, 1800);
  }
  function importFaqs(file) {
    if (!file) return;
    toast('في التطبيق يُقرأ الملف: عمود للسؤال وعمود للإجابة وعمود اختياري للقسم. «' + file.name + '»');
  }
  function faqForm(f, i, back, sugg) {
    if (page !== 'faqs') go('faqs');
    var box = root.querySelector('[data-faq-form]');
    var cats = [];
    S.faqs.items.forEach(function (x) { if (cats.indexOf(x.cat) < 0) cats.push(x.cat); });
    box.setAttribute('data-i', i);
    box.setAttribute('data-sugg', sugg == null ? '' : sugg);
    if (back) box.setAttribute('data-back', ''); else box.removeAttribute('data-back');
    box.innerHTML = '<div class="ccw-faqf"><label>السؤال<input class="ccw-in" name="q" value="' + esc(f.q) + '"></label><label>الإجابة<textarea class="ccw-in" name="a" rows="3">' + esc(f.a) + '</textarea></label>' +
      '<label>القسم<input class="ccw-in" name="cat" list="ccw-cats" value="' + esc(f.cat) + '"><datalist id="ccw-cats">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></label>' +
      '<div class="ccw-inline end"><button type="button" class="ccw-btn" data-act="faq-cancel">إلغاء</button><button type="button" class="ccw-btn pri" data-act="faq-save">' + (i >= 0 ? 'حفظ التعديل' : 'إضافة السؤال') + '</button></div></div>';
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    box.querySelector(f.q ? '[name=a]' : '[name=q]').focus();
  }

  window.addEventListener('hashchange', function () { var p = location.hash.slice(1); if (p !== page && TITLES[p]) go(p); });
  window.addEventListener('beforeunload', function (e) { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });

  shell();
  renderMenu(); renderBody(); renderPreview(); renderSave();
})();
