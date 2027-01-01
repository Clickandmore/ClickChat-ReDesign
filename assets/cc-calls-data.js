/* Contact center (Yeastar PBX): demo data and saved settings. Built into the call-center pages by
   tools/build_calls.py; read by cc-calls.js, cc-calls-report.js and cc-calls-setup.js.

   The calls are generated from a fixed seed relative to "now", so every visit shows a full day.
   What people change (names, outcomes, notes, tickets, every setting) is kept in localStorage;
   there is no server behind these pages. */
(function () {
  'use strict';

  const SKEY = 'cccSettings.v1';
  const EKEY = 'cccEdits.v1';

  /* ------------------------------------------------------------------ people & PBX */

  const EMPLOYEES = [
    { ext: '1001', name: 'عبدالمنعم امين', pbx: 'Abdelmonem', email: 'monem@clickandmore.sa', user: 1, role: 'مشرف' },
    { ext: '1002', name: 'سهام الحربي', pbx: 'Seham', email: '', user: null, role: 'موظفة' },
    { ext: '1003', name: 'نوره القحطاني', pbx: 'Noura', email: 'noura@clickandmore.sa', user: 3, role: 'موظفة' },
    { ext: '1004', name: 'ريم العتيبي', pbx: 'Reem', email: 'reem@clickandmore.sa', user: 4, role: 'موظفة' },
    { ext: '1005', name: 'تهاني الشمري', pbx: 'Tahani', email: 'tahani@clickandmore.sa', user: 5, role: 'موظفة' },
    { ext: '1006', name: 'محمد مصطفى', pbx: 'M.Mostafa', email: '', user: null, role: 'موظف' },
    { ext: '1007', name: 'خالد الدوسري', pbx: 'Khaled', email: 'khaled@clickandmore.sa', user: 7, role: 'موظف' }
  ];
  /* ClickChat team members that an extension can be linked to (the extensions tab). */
  const USERS = [
    { id: 1, name: 'عبدالمنعم امين', email: 'monem@clickandmore.sa' },
    { id: 2, name: 'سهام الحربي', email: 'seham@clickandmore.sa' },
    { id: 3, name: 'نوره القحطاني', email: 'noura@clickandmore.sa' },
    { id: 4, name: 'ريم العتيبي', email: 'reem@clickandmore.sa' },
    { id: 5, name: 'تهاني الشمري', email: 'tahani@clickandmore.sa' },
    { id: 6, name: 'محمد مصطفى', email: 'm.mostafa@clickandmore.sa' },
    { id: 7, name: 'خالد الدوسري', email: 'khaled@clickandmore.sa' }
  ];

  const QUEUES = [
    { num: '6400', kind: 'queue', name: 'طابور خدمة العملاء', members: ['1003', '1004', '1005'], strategy: 'الأقل مكالمات' },
    { num: '6300', kind: 'ring', name: 'مجموعة المبيعات', members: ['1001', '1002', '1007'], strategy: 'رنين للجميع' },
    { num: '6500', kind: 'queue', name: 'طابور الاستقدام', members: ['1003', '1006'], strategy: 'بالترتيب' }
  ];

  /* What each Yeastar model can do with ClickChat (from the ppx plans and the module README). */
  const MODELS = {
    cloud: { name: 'Yeastar P-Series Cloud', short: 'Cloud', fw: '84.23.0.123 أو أحدث', edition: 'cloud', api: true,
      note: 'السحابة: الموظف يُعرف ببريد التحويلة، وملخص الذكاء الاصطناعي يصل بعد المكالمة.' },
    p520: { name: 'Yeastar P520', short: 'P520', fw: '37.x', edition: 'appliance', api: false,
      note: 'لا تتيح ياستر الـ API على P520 حتى مع باقة Enterprise (errcode 70123). المزايا الأساسية تعمل بقالب CRM، والتسجيلات عن طريق الأرشيف.' },
    p550: { name: 'Yeastar P550 / P560 / P570', short: 'P550', fw: '37.x', edition: 'appliance', api: true,
      note: 'جهاز في المكتب مع الـ API: كل المزايا متاحة، بما فيها الاتصال من الشاشة والأحداث الحية.' }
  };
  /* Feature → how it works on each model: 'yes' (method) · 'alt' (method) · 'no'. */
  const FEATURES = [
    { k: 'pop', name: 'تعريف المتصل وفتح ملفه عند الرنين', cloud: ['yes', 'قالب CRM'], p520: ['yes', 'قالب CRM'], p550: ['yes', 'قالب CRM'] },
    { k: 'contact', name: 'إنشاء عميل للأرقام الجديدة', cloud: ['yes', 'قالب CRM'], p520: ['yes', 'قالب CRM'], p550: ['yes', 'قالب CRM'] },
    { k: 'journal', name: 'تسجيل كل مكالمة في ملف العميل', cloud: ['yes', 'قالب CRM'], p520: ['yes', 'قالب CRM'], p550: ['yes', 'قالب CRM'] },
    { k: 'missed', name: 'تذكرة متابعة ورد واتساب للفائتة', cloud: ['yes', 'كليك شات'], p520: ['yes', 'كليك شات'], p550: ['yes', 'كليك شات'] },
    { k: 'reports', name: 'التقارير والتقرير الأسبوعي', cloud: ['yes', 'كليك شات'], p520: ['yes', 'كليك شات'], p550: ['yes', 'كليك شات'] },
    { k: 'rec', name: 'تشغيل التسجيل وتفريغه', cloud: ['yes', 'الـ API'], p520: ['alt', 'الأرشيف (SFTP)'], p550: ['yes', 'الـ API'] },
    { k: 'sync', name: 'سحب سجل المكالمات القديم', cloud: ['yes', 'الـ API'], p520: ['no', 'يحتاج P550'], p550: ['yes', 'الـ API'] },
    { k: 'live', name: 'الأحداث الحية وشاشة المشرف', cloud: ['yes', 'الـ API'], p520: ['no', 'يحتاج P550'], p550: ['yes', 'الـ API'] },
    { k: 'dial', name: 'الاتصال من الشاشة (Click to Call)', cloud: ['yes', 'الـ API'], p520: ['no', 'من تطبيق Linkus'], p550: ['yes', 'الـ API'] },
    { k: 'ai', name: 'ملخص المكالمة بالذكاء الاصطناعي', cloud: ['yes', 'ياستر أو كليك شات'], p520: ['alt', 'من التسجيل'], p550: ['yes', 'من التسجيل'] }
  ];

  /* Yeastar API error codes shown in plain words (setup, health bar, connection log). */
  const ERRCODES = {
    70004: 'عنوان الـ IP محظور مؤقتاً بعد محاولات دخول خاطئة. أزل الحظر من Remove Blocked API IP Addresses في ياستر.',
    70087: 'عنوان سيرفر كليك شات غير مسموح، أو الـ API مغلق في Remote Access (System ← Network ← Yeastar FQDN).',
    70123: 'هذا الموديل لا يتيح الـ API (P520). المزايا الأساسية تعمل بقالب CRM، والتسجيلات عن طريق الأرشيف.',
    10004: 'انتهت صلاحية التوكن. يأخذ كليك شات توكناً جديداً تلقائياً.',
    40002: 'Client ID أو Client Secret غير صحيح.'
  };

  const CUSTOMERS = [
    ['فهد العنزي', 'عميل'], ['منيرة السبيعي', 'عميل'], ['عبدالله الغامدي', 'عميل'], ['سارة المطيري', 'عميل'],
    ['ماجد الشهري', 'عميل'], ['هيا الزهراني', 'عميل'], ['تركي العمري', 'عميل'], ['نوف القرني', 'عميل'],
    ['بندر الحربي', 'عميل'], ['لطيفة الدوسري', 'عميل'], ['سلطان المالكي', 'عميل'], ['أمل الرشيدي', 'عميل'],
    ['ناصر البقمي', 'عميل'], ['ريما الخالدي', 'عميل'], ['مشاري الجهني', 'عميل'], ['العنود الشمراني', 'عميل'],
    ['وليد الأحمدي', 'عميل'], ['جواهر العتيبي', 'عميل'], ['يزيد القحطاني', 'عميل'], ['دانة الحمدان', 'عميل'],
    ['مكتب الأفق للاستقدام', 'مورد'], ['شركة سواعد للخدمات', 'مورد'], ['ماريا سانتوس', 'عاملة'], ['أنيتا كوماري', 'عاملة'],
    ['خالد الفيفي', 'عميل'], ['شهد الرويلي', 'عميل'], ['عمر باوزير', 'عميل'], ['مها الشريف', 'عميل']
  ];

  /* ------------------------------------------------------------------ seeded generator */

  let seed = 20261209;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));

  function phone() {
    const p = pick(['50', '53', '54', '55', '56', '58', '59']);
    let n = '';
    for (let i = 0; i < 7; i++) n += Math.floor(rnd() * 10);
    return '9665' + p.slice(1) + n;
  }

  const customers = CUSTOMERS.map((c, i) => ({ id: 'c' + (i + 1), name: c[0], kind: c[1], phones: [phone()], since: 30 + between(0, 400) }));
  /* Unknown numbers: created by the first call, named by the number until someone adds a name. */
  for (let i = 0; i < 9; i++) customers.push({ id: 'u' + (i + 1), name: '', kind: 'عميل', phones: [phone()], since: between(0, 12), fromCall: true });

  /* Customer categories, a one-line summary, and the campaign that brought them (no rnd(): the seeded
     calls below must stay the same). */
  const TAGS = {
    vip: { name: 'عميل مهم', tone: 'gold' }, hot: { name: 'مهتم', tone: 'mint' }, new: { name: 'عميل جديد', tone: 'blue' },
    contract: { name: 'عقد جارٍ', tone: 'slate' }, late: { name: 'متأخر في السداد', tone: 'amber' }, complaint: { name: 'لديه شكوى', tone: 'red' },
    lost: { name: 'غير مهتم', tone: 'muted' }
  };
  const CUST_TAGS = {
    c1: ['vip', 'contract'], c2: ['contract'], c3: ['hot'], c4: ['new', 'hot'], c5: ['vip'], c6: ['late', 'contract'], c7: ['hot'],
    c8: ['complaint', 'contract'], c9: ['new'], c10: ['vip', 'contract'], c11: ['lost'], c12: ['hot'], c13: ['late'], c14: ['new'],
    c15: ['contract'], c16: ['hot', 'new'], c17: ['contract'], c18: ['vip', 'hot'], c19: ['new'], c20: ['contract'], c25: ['hot'],
    c26: ['new'], c27: ['late'], c28: ['vip']
  };
  const BRIEFS = {
    c1: 'يريد عاملة من الفلبين بخبرة في رعاية كبار السن، وأُرسل له عرض السعر.',
    c2: 'عقدها في مرحلة التفييز، وتسأل عن موعد الوصول.', c3: 'طلب عرض سعر لعقد تأجير شهري.',
    c4: 'جاءت من إعلان سناب شات، وتقارن بين الفلبين وكينيا.', c5: 'عميل منذ ثلاث سنوات، وله عقدان سابقان.',
    c6: 'متأخر في القسط الثاني، ووعد بالتحويل يوم الأحد.', c7: 'يسأل عن رسوم نقل الكفالة.',
    c8: 'شكوى من تأخر التذكرة، والتذكرة #1213 مفتوحة.', c10: 'عقد تأجير ينتهي خلال أسبوعين.',
    c11: 'وجد سعراً أقل لدى مكتب آخر.', c12: 'يريد عاملة تجيد الطبخ، وطلب مكالمة مساء.',
    c13: 'عليه مبلغ متبقٍ من عقد سابق.', c16: 'سجلت في نموذج الموقع وتنتظر الاتصال.',
    c18: 'تريد عاملتين لعقد طويل، وهي مهتمة جداً.', c28: 'من كبار العملاء، ويفضل التواصل عبر واتساب.'
  };
  const CAMPAIGNS = [
    { id: 'k1', name: 'عروض الشتاء: استقدام من الفلبين', src: 'إعلان سناب شات', goal: 'إرسال عرض السعر وحجز عاملة', ends: 5, members: ['c4', 'c3', 'c7', 'c12', 'c16', 'c18', 'c25', 'c19', 'c14', 'c26'] },
    { id: 'k2', name: 'تجديد عقود التأجير الشهري', src: 'العملاء الحاليون', goal: 'تجديد العقد قبل انتهائه', ends: 12, members: ['c10', 'c1', 'c2', 'c15', 'c17', 'c20', 'c6'] },
    { id: 'k3', name: 'طلبات نموذج الموقع', src: 'الموقع الإلكتروني', goal: 'التواصل خلال 24 ساعة من التسجيل', ends: 1, members: ['c16', 'c9', 'c14', 'c19', 'c26'] }
  ];
  /* Seeded results so the campaigns show progress: r = done (تم التواصل) · noanswer (لم يرد) · later (طلب الاتصال لاحقاً). */
  const CAMP_SEED = { k1: { c4: 'done', c3: 'noanswer', c7: 'done', c12: 'later' }, k2: { c10: 'done', c1: 'done', c2: 'noanswer' }, k3: { c16: 'done' } };
  customers.forEach(c => {
    c.tags = CUST_TAGS[c.id] || (c.fromCall ? ['new'] : []);
    c.brief = BRIEFS[c.id] || '';
    const k = CAMPAIGNS.find(x => x.members.includes(c.id));
    c.campaign = k ? k.id : null;
  });

  const OUTCOMES = ['استفسار', 'طلب عرض سعر', 'شكوى', 'متابعة عقد', 'غير مهتم'];
  const NOTES = [
    'يسأل عن مدة وصول العاملة بعد التفييز.', 'طلب عرض سعر لعقد استقدام من الفلبين، أُرسل له على واتساب.',
    'متأخر في السداد، وعد بالتحويل يوم الأحد.', 'يريد تغيير العاملة بعد فترة التجربة.',
    'استفسار عن رسوم نقل الكفالة.', 'تأكيد موعد استلام العاملة من المطار.', 'شكوى من تأخر التذكرة.'
  ];

  const now = Date.now();
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const day0 = new Date(); day0.setHours(0, 0, 0, 0);

  const calls = [];
  const IVR_KEYS = { 6400: '1', 6300: '2', 6500: '3' };
  let cid = 48210;

  function stagesFor(c) {
    const st = [];
    const emp = EMPLOYEES.find(e => e.ext === c.ext);
    const q = c.queue ? QUEUES.find(x => x.num === c.queue) : null;
    if (c.dir === 'out') {
      st.push({ s: 0, k: 'dial', t: 'اتصلت ' + (emp ? emp.name : 'التحويلة') + ' من التحويلة ' + c.ext });
      if (c.status === 'answered') { st.push({ s: c.ring, k: 'answer', t: 'ردّ العميل' }); st.push({ s: c.ring + c.talk, k: 'end', t: 'انتهت المكالمة' }); }
      else st.push({ s: c.ring, k: 'miss', t: c.status === 'busy' ? 'الرقم مشغول' : 'لم يرد العميل' });
      return st;
    }
    if (c.dir === 'internal') {
      st.push({ s: 0, k: 'dial', t: 'مكالمة داخلية من ' + c.from + ' إلى ' + c.to });
      st.push({ s: c.ring, k: c.status === 'answered' ? 'answer' : 'miss', t: c.status === 'answered' ? 'تم الرد' : 'لم يُرد' });
      return st;
    }
    st.push({ s: 0, k: 'in', t: 'وصلت على الخط الرئيسي ' + (c.trunk || '920012345') });
    // Calls that reach a queue pass the IVR menu first: 1 customer service · 2 sales · 3 recruitment.
    if (q) st.push({ s: 1, k: 'ivr', t: 'الرد الآلي (IVR): اختار المتصل ' + IVR_KEYS[q.num] + ' «' + q.name.replace('طابور ', '').replace('مجموعة ', '') + '»', key: IVR_KEYS[q.num] });
    if (q) st.push({ s: 2, k: 'queue', t: 'دخلت ' + q.name + ' (' + q.num + ')' });
    const rang = q ? q.members : [c.ext];
    st.push({ s: 3, k: 'ring', t: 'رنّت عند ' + rang.map(x => { const e = EMPLOYEES.find(y => y.ext === x); return (e ? e.name.split(' ')[0] : x) + ' (' + x + ')'; }).join('، ') });
    if (c.status === 'answered') {
      st.push({ s: c.ring, k: 'answer', t: 'ردّ ' + (emp && emp.user ? emp.name : 'التحويلة ' + c.ext) });
      if (c.transfer) {
        const to = EMPLOYEES.find(e => e.ext === c.transfer);
        st.push({ s: c.ring + Math.round(c.talk / 3), k: 'transfer', t: 'حُوّلت إلى ' + to.name + ' (' + to.ext + ')' });
      }
      st.push({ s: c.ring + c.talk, k: 'end', t: 'انتهت المكالمة' });
    } else {
      st.push({ s: c.ring, k: 'miss', t: 'لم يرد أحد، وأغلق المتصل بعد ' + c.ring + ' ثانية' });
    }
    return st;
  }

  function makeCall(at, opts) {
    const o = opts || {};
    const dir = o.dir || (rnd() < 0.62 ? 'in' : rnd() < 0.9 ? 'out' : 'internal');
    let status = o.status;
    if (!status) {
      if (dir === 'in') status = rnd() < 0.78 ? 'answered' : 'missed';
      else if (dir === 'out') status = rnd() < 0.72 ? 'answered' : rnd() < 0.6 ? 'noanswer' : 'busy';
      else status = rnd() < 0.85 ? 'answered' : 'noanswer';
    }
    const cust = o.cust || (dir === 'internal' ? null : pick(rnd() < 0.18 ? customers.filter(c => c.fromCall) : customers));
    const viaQueue = dir === 'in' && rnd() < 0.7;
    const queue = o.queue !== undefined ? o.queue : viaQueue ? (rnd() < 0.6 ? '6400' : rnd() < 0.6 ? '6300' : '6500') : null;
    const q = queue ? QUEUES.find(x => x.num === queue) : null;
    let ext = o.ext || (q ? pick(q.members) : pick(EMPLOYEES).ext);
    if (dir === 'in' && status === 'missed' && !q && !o.ext) ext = pick(EMPLOYEES).ext;
    const talk = status === 'answered' ? (o.talk || between(25, dir === 'internal' ? 120 : 540)) : 0;
    const ring = o.ring || between(4, status === 'answered' ? 22 : 40);
    const c = {
      id: String(cid++), dir, status, at, ext, queue, talk, ring, wait: q ? ring + between(0, 30) : ring,
      cust: cust ? cust.id : null, from: '', to: '', trunk: '920012345',
      rec: status === 'answered' ? (rnd() < 0.85 ? 'ready' : rnd() < 0.5 ? 'none' : 'failed') : null,
      outcome: null, note: '', wa: null, ticket: null, transfer: null
    };
    if (dir === 'internal') { c.from = ext; c.to = pick(EMPLOYEES.filter(e => e.ext !== ext)).ext; }
    if (status === 'answered' && dir !== 'internal') {
      if (rnd() < 0.62) c.outcome = pick(OUTCOMES);
      if (rnd() < 0.3) c.note = pick(NOTES);
      if (dir === 'in' && q && rnd() < 0.1) c.transfer = pick(EMPLOYEES.filter(e => e.ext !== ext && e.user)).ext;
    }
    Object.assign(c, o.extra || {});
    c.stages = stagesFor(c);
    return c;
  }

  /* Previous 13 days: working hours, more calls mid-morning and after 'Asr. */
  const HOURS = [8, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 13, 14, 16, 16, 17, 17, 18, 19, 20];
  for (let d = 13; d >= 1; d--) {
    const date = new Date(day0.getTime() - d * DAY);
    if (date.getDay() === 5) continue; // Friday: office closed
    const n = between(date.getDay() === 6 ? 8 : 16, date.getDay() === 6 ? 14 : 30);
    for (let i = 0; i < n; i++) {
      const at = date.getTime() + pick(HOURS) * HOUR + between(0, 59) * MIN + between(0, 59) * 1000;
      calls.push(makeCall(at));
    }
  }

  /* Today: the last eight hours, with the stories the pages need to show. */
  const today = [];
  for (let i = 0; i < 26; i++) today.push(makeCall(now - between(15, 480) * MIN - between(0, 59) * 1000));
  const unknown = customers.filter(c => c.fromCall);
  // A new number that called three times in a row and was missed every time (grouped row + open ticket).
  for (let i = 0; i < 3; i++) today.push(makeCall(now - (38 - i * 6) * MIN, { dir: 'in', status: 'missed', cust: unknown[0], queue: '6400', extra: { ring: 30 } }));
  // A missed call that was called back (handled), with WhatsApp read.
  const handled = makeCall(now - 95 * MIN, { dir: 'in', status: 'missed', cust: customers[1], queue: '6300' });
  today.push(handled);
  today.push(makeCall(now - 71 * MIN, { dir: 'out', status: 'answered', cust: customers[1], ext: '1007', talk: 184, extra: { outcome: 'متابعة عقد', note: 'تم التواصل بعد المكالمة الفائتة، والعقد في مرحلة التفييز.' } }));
  // Answered calls on extensions not linked to anybody (health bar).
  today.push(makeCall(now - 50 * MIN, { dir: 'in', status: 'answered', ext: '1002', queue: '6300', cust: customers[4] }));
  today.push(makeCall(now - 132 * MIN, { dir: 'in', status: 'answered', ext: '1006', queue: '6500', cust: customers[22] }));
  // A recorded and transcribed call.
  today.push(makeCall(now - 24 * MIN, { dir: 'in', status: 'answered', ext: '1003', queue: '6400', cust: customers[0], talk: 236,
    extra: { rec: 'ready', outcome: 'طلب عرض سعر', note: 'يريد عاملة من الفلبين بخبرة في رعاية كبار السن.', transcript: true } }));
  // Just now: a missed call within the callback window.
  today.push(makeCall(now - 6 * MIN, { dir: 'in', status: 'missed', cust: customers[7], queue: '6400' }));
  calls.push(...today);
  calls.sort((a, b) => b.at - a.at);

  /* WhatsApp after missed calls, and follow-up tickets. */
  const tickets = [];
  let tid = 1180;
  const reached = (c) => calls.some(x => x.cust === c.cust && x.at > c.at && x.status === 'answered' && x.dir !== 'internal');
  calls.filter(c => c.dir === 'in' && c.status === 'missed').reverse().forEach(c => {
    const isReached = reached(c);
    c.wa = now - c.at < MIN ? null : rnd() < 0.15 ? 'failed' : isReached && rnd() < 0.5 ? 'replied' : rnd() < 0.6 ? 'read' : 'sent';
    let t = tickets.find(x => x.cust === c.cust && x.status === 'open');
    if (!t) {
      const q = c.queue ? QUEUES.find(x => x.num === c.queue) : null;
      t = { id: String(tid++), cust: c.cust, calls: [], status: 'open', assignee: c.ext, priority: rnd() < 0.2 ? 'high' : 'normal',
        due: c.at + 60 * MIN, at: c.at, subject: 'مكالمة فائتة', source: q ? q.name : 'الخط الرئيسي',
        history: [{ at: c.at + MIN, t: 'فُتحت التذكرة تلقائياً بعد مكالمة فائتة', by: 'النظام' }] };
      if (c.wa && c.wa !== 'failed') t.history.push({ at: c.at + MIN, t: 'أُرسل قالب واتساب للمكالمة الفائتة', by: 'النظام' });
      tickets.push(t);
    }
    t.calls.push(c.id);
    c.ticket = t.id;
    if (isReached) {
      const back = calls.find(x => x.cust === c.cust && x.at > c.at && x.status === 'answered');
      t.status = 'closed'; t.closedAt = back.at; t.closedBy = back.ext;
      t.history.push({ at: back.at, t: 'أُغلقت تلقائياً: تم التواصل مع العميل هاتفياً', by: 'النظام' });
    }
  });
  // Two manual tickets opened from answered calls.
  const manual = calls.filter(c => c.status === 'answered' && c.dir === 'in' && c.cust).slice(2, 4);
  manual.forEach((c, i) => {
    const t = { id: String(tid++), cust: c.cust, calls: [c.id], status: 'open', assignee: c.ext, priority: i ? 'normal' : 'high',
      due: now + (i ? 26 : 3) * HOUR, at: c.at + 3 * MIN, subject: i ? 'إرسال عرض سعر مكتوب' : 'شكوى: تأخر وصول العاملة', source: 'من مكالمة',
      history: [{ at: c.at + 3 * MIN, t: 'فتحها الموظف من المكالمة #' + c.id, by: EMPLOYEES.find(e => e.ext === c.ext).name }] };
    if (!i) t.history.push({ at: c.at + 9 * MIN, t: 'ملاحظة: تواصلنا مع المكتب في الفلبين، والرد متوقع غداً.', by: EMPLOYEES.find(e => e.ext === c.ext).name });
    tickets.push(t);
    c.ticket = t.id;
  });
  tickets.sort((a, b) => b.at - a.at);

  /* ------------------------------------------------------------------ settings */

  const DEFAULTS = {
    v: 1,
    role: 'admin',          // admin · agent (demo switch: what an employee sees)
    presence: 'available',  // the signed-in agent's queue status
    connected: true,
    model: 'p550',
    pbx: { name: 'سنترال كليك آند مور', host: 'clickandmore.ras.yeastar.com', fw: '37.24.0.30', sn: '3637E2794768', tz: 'Asia/Riyadh' },
    key: { tail: 'qFuw', at: now - 11 * DAY },
    api: { host: 'https://clickandmore.ras.yeastar.com', clientId: 'cc-ab51c2d7', secret: true, ok: true, at: now - 4 * MIN },
    archive: { on: false, host: 'app.clickchat.sa', port: 22, user: 'pbx14', folder: '/in' },
    sync: { cdr: true, recordings: true, live: true, oldContacts: false, every: 10, lastRun: now - 3 * MIN, listener: true, sections: 15, total: 26 },
    rec: { copy: true, keep: 180, listen: 'owner', transcribe: false, notice: true },
    outcomes: OUTCOMES.slice(),
    cycle: {
      identify: { on: true, create: true, kind: 'عميل', source: true, pop: true },
      answered: { ask: true, required: false, closeTickets: true },
      ai: { on: true, auto: false },
      survey: { on: false, delay: 5, template: 'call_feedback_ar' },
      wa: { on: true, delay: 1, account: '+966 55 012 3344', template: 'missed_call_ar', once: 60, skip: true },
      ticket: { on: true, assign: 'rang', fixed: '1003', priority: 'normal', within: 60 },
      escalate: { on: true, after: 30, to: 'supervisor', reassign: false },
      close: { phone: true, wa: false, out: true },
      hours: { on: true, source: 'pbx', from: '09:00', to: '18:00', days: [0, 1, 2, 3, 4], template: 'after_hours_ar', due: '10:00' },
      outgoing: { ask: true, closeTickets: true, block: false }
    },
    alerts: { weekly: true, to: '', silent: 60, unlinked: true, listener: true, recFail: true },
    links: {},               // ext → user id overrides made on the extensions tab
    wizard: { step: 1, done: true, checks: {} }
  };

  function merge(a, b) {
    if (Array.isArray(a) || typeof a !== 'object' || a === null) return b === undefined ? a : b;
    const o = {};
    Object.keys(a).forEach(k => { o[k] = b && k in b ? merge(a[k], b[k]) : a[k]; });
    if (b) Object.keys(b).forEach(k => { if (!(k in o)) o[k] = b[k]; });
    return o;
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  const S = merge(DEFAULTS, read(SKEY));
  const E = merge({ names: {}, kinds: {}, phones: {}, calls: {}, tickets: {}, newTickets: [], log: [], tags: {}, camp: {} }, read(EKEY));

  Object.assign(TAGS, E.customTags || {});
  // Apply saved edits on top of the generated data.
  (E.newCusts || []).forEach(c => { if (!customers.some(x => x.id === c.id)) customers.push(c); });
  customers.forEach(c => { if (E.names[c.id] != null) c.name = E.names[c.id]; if (E.kinds[c.id]) c.kind = E.kinds[c.id]; if (E.phones[c.id]) c.phones = E.phones[c.id]; if (E.tags[c.id]) c.tags = E.tags[c.id]; });
  CAMPAIGNS.forEach(k => {
    const t0 = now - 2 * DAY;
    k.ends = day0.getTime() + k.ends * DAY;
    k.res = {};
    Object.keys(CAMP_SEED[k.id] || {}).forEach((id, i) => { k.res[id] = { r: CAMP_SEED[k.id][id], at: t0 + i * 3 * HOUR, by: '1003' }; });
    Object.assign(k.res, (E.camp || {})[k.id] || {});
  });
  (E.newCamps || []).slice().reverse().forEach(k => CAMPAIGNS.unshift(Object.assign({}, k, { res: Object.assign({}, (E.camp || {})[k.id] || {}) })));
  calls.forEach(c => { const e = E.calls[c.id]; if (e) Object.assign(c, e); });
  E.newTickets.forEach(t => tickets.unshift(t));
  tickets.forEach(t => { const e = E.tickets[t.id]; if (e) Object.assign(t, e); });
  Object.keys(S.links).forEach(ext => {
    const emp = EMPLOYEES.find(e => e.ext === ext);
    const u = USERS.find(x => x.id === S.links[ext]);
    if (emp) { emp.user = u ? u.id : null; if (u) emp.name = u.name; }
  });

  window.CCC = {
    S, E, DEFAULTS, EMPLOYEES, USERS, QUEUES, MODELS, FEATURES, ERRCODES, customers, calls, tickets, TAGS, CAMPAIGNS,
    MIN, HOUR, DAY, now, day0: day0.getTime(),
    saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { /* private mode */ } },
    saveEdits() { try { localStorage.setItem(EKEY, JSON.stringify(E)); } catch (e) { /* private mode */ } },
    resetAll() { try { localStorage.removeItem(SKEY); localStorage.removeItem(EKEY); } catch (e) { /* ignore */ } location.reload(); },
    views: {}
  };
})();
