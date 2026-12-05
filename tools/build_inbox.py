"""Inbox redesign: restyle the conversation list and build the open-conversation page.

Run from anywhere, then re-run the sidebar so the new page gets it too:
    python3 -I tools/build_inbox.py && python3 -I tools/build_sidebar.py

What it does:
  * inbox.html: adds cci-* hooks (styled by assets/cc-inbox.css) and links every row to
    inbox__conversation.html. Safe to re-run: each hook is added once.
  * inbox__conversation.html: generated from inbox.html with one conversation open
    (thread, composer, customer details panel). Rebuilt from scratch on every run.
"""
import html
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = json.load(open(os.path.join(ROOT, 'tools', 'lucide-icons.json'), encoding='utf-8'))
SRC = os.path.join(ROOT, 'inbox.html')
OUT = os.path.join(ROOT, 'inbox__conversation.html')
CONV_HREF = 'inbox__conversation.html'

HEAD = ('<!--cci:head--><link rel="stylesheet" href="assets/cc-inbox.css">'
        '<script src="assets/cc-inbox.js" defer></script><!--/cci:head-->')

# Avatar tints from the snapshot (rgb on a black label) -> palette tint + matching ink.
AVATAR = {
    (252, 225, 199): ('#FFF1E0', '#A35F00'),
    (213, 237, 217): ('#E7F9F3', '#087F62'),
    (218, 228, 250): ('#EAF1FF', '#2554C7'),
    (245, 214, 228): ('#FDEEF3', '#B4235A'),
    (227, 219, 247): ('#F1ECFE', '#6D4BD8'),
    (208, 236, 241): ('#E4F5F9', '#0E7490'),
    (242, 231, 192): ('#FBF3DC', '#8A6400'),
    (205, 228, 234): ('#0B1B3A', '#FFFFFF'),  # the signed-in user
}

ROW = '<div class="group relative flex items-center gap-3 ps-3 pe-0 cursor-pointer select-none hover:bg-[var(--wa-hover)]">'


def icon(name, cls='cci-ico'):
    parts = []
    for tag, attrs in ICONS[name]:
        a = ' '.join(f'{k}="{html.escape(str(v))}"' for k, v in attrs.items())
        parts.append(f'<{tag} {a}/>')
    c = f' class="{cls}"' if cls else ''
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
            f'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"{c} aria-hidden="true">'
            + ''.join(parts) + '</svg>')


def add_class(s, marker, cls):
    """Prefix cls to the class attribute that starts with `marker` (once)."""
    if f'class="{cls} ' in s:
        return s
    if marker not in s:
        raise SystemExit(f'build_inbox: markup not found: {marker[:60]}')
    return s.replace(marker, marker.replace('class="', f'class="{cls} ', 1), 1)


def avatar_colors(s):
    def sub(m):
        rgb = tuple(int(x) for x in m.group(3).split(','))
        if rgb not in AVATAR:
            return m.group(0)
        bg, ink = AVATAR[rgb]
        return f'{m.group(1)}style="{m.group(2)}background: {bg}; color: {ink};'
    return re.sub(r'(<span class="inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 font-semibold text-\[#111B21\]" )'
                  r'style="(width: [\d.]+px; height: [\d.]+px; )background: rgb\(([\d, ]+)\);', sub, s)


def rows(s):
    return s.replace(ROW, ROW.replace('class="', 'class="cci-row ', 1)[:-1]
                     + f' data-href="{CONV_HREF}" tabindex="0" role="link">')


def mark_unread(s, name, count):
    """Give the first row of `name` an unread count (bold name, mint time, mint badge)."""
    i = s.find(f'<bdi>{name}</bdi>')
    start = s.rfind('<div class="cci-row ', 0, i)
    if 'is-unread' in s[start:start + 300]:
        return s
    s = s[:start] + s[start:].replace('class="cci-row ', 'class="cci-row is-unread ', 1)
    i = s.find(f'<bdi>{name}</bdi>', start)
    j = s.find('<button type="button" aria-label="خيارات المحادثة"', i)
    return s[:j] + f'<span class="cci-unread" aria-label="{count} رسائل غير مقروءة">{count}</span>' + s[j:]


def style_list(s):
    s = add_class(s, 'class="wa flex flex-1', 'cci')
    s = add_class(s, 'class="w-[64px] shrink-0 bg-[var(--wa-head)]', 'cci-ch')
    s = add_class(s, 'class="bg-[var(--wa-panel)] flex flex-col min-h-0 w-[340px]', 'cci-list')
    s = add_class(s, 'class="flex-1 flex flex-col items-center justify-center gap-5 bg-[var(--wa-head)]', 'cci-empty')
    s = rows(s)
    s = avatar_colors(s)
    s = mark_unread(s, 'gamla4704', 2)
    s = re.sub(r'<!--cci:head-->.*?<!--/cci:head-->', '', s, flags=re.S)
    return s.replace('</head>', HEAD + '</head>', 1)


# ------------------------------------------------------------------ open conversation

NAME = 'Mahmoud Amer'
PHONE = '+966 55 214 7730'
ACCOUNT = 'Click &amp; More'
ME = 'عبدالمنعم امين'


def thread(wa):
    """Messages, oldest first. wa = WhatsApp brand badge markup."""
    read = icon('check-check', 'read')
    bot = icon('bot')
    agent = icon('user-round')

    def msg(side, body, time, first=False, who=None, tick=True):
        cls = ['cci-msg', side] + (['first'] if first else []) + (['bot'] if who == 'bot' else [])
        head = ''
        if first and who == 'bot':
            head = f'<span class="cci-from bot">{bot}روبوت الدردشة</span>'
        elif first and who == 'agent':
            head = f'<span class="cci-from agent">{agent}{ME}</span>'
        meta = f'<span class="cci-meta">{time}{read if side == "out" and tick else ""}</span>'
        return f'<div class="{" ".join(cls)}">{head}<div class="cci-bub">{body}{meta}</div></div>'

    return ''.join([
        f'<div class="cci-sys">{icon("lock")}<span>الرسائل تمر عبر WhatsApp Business API. الملاحظات الداخلية الصفراء يراها فريقك فقط.</span></div>',
        '<div class="cci-day">الثلاثاء 4 نوفمبر</div>',
        msg('in', 'السلام عليكم', '9:14 م', first=True),
        msg('out', 'وعليكم السلام ورحمة الله 👋\nأهلاً بك في كليك آند مور، كيف أقدر أخدمك؟', '9:14 م', first=True, who='bot'),
        '<div class="cci-day">اليوم</div>',
        msg('in', 'ممكن أعرف إيش الخدمات اللي تقدمونها؟', '10:31 ص', first=True),
        msg('out', 'يا هلا والله وألف مرحباً فيك يا غالي، وأبشر بسعدك!\n'
                   'إحنا في <b>كليك آند مور</b> نقدّم باقة متكاملة من الخدمات التسويقية والرقمية:'
                   '<ul><li>إدارة حسابات التواصل الاجتماعي</li><li>الحملات الإعلانية الممولة</li>'
                   '<li>تصميم المواقع والمتاجر الإلكترونية</li><li>أنظمة ClickChat وClickERP</li></ul>'
                   'وش الخدمة اللي تهمك؟', '10:31 ص', first=True, who='bot'),
        msg('in', 'حلو، أبغى عرض سعر لتصميم متجر إلكتروني', '10:38 ص', first=True),
        msg('in', '<span class="cci-file"><span>PDF</span><span><b>متطلبات-المتجر.pdf</b><small>صفحتان · <bdi dir="ltr">340 KB</bdi></small></span></span>'
                  'هذي متطلباتنا', '10:38 ص'),
        f'<div class="cci-sys event">{icon("user-round")}<span>طلب العميل التحدث مع موظف، فتوقف الروبوت وأُسندت المحادثة إلى {ME}</span></div>',
        f'<div class="cci-note"><header>{icon("sticky-note")}ملاحظة داخلية · {ME}<span>10:40 ص</span></header>'
        '<mark>@سارة</mark> تابعي معه عرض السعر، العميل مهتم بمتجر على سلة ويبغى ربط واتساب.</div>',
        msg('out', 'أهلاً أستاذ محمود، استلمنا الملف 👍\nبنرسل لك عرض السعر خلال اليوم إن شاء الله.', '10:42 ص', first=True, who='agent'),
        '<div class="cci-typing" aria-label="العميل يكتب الآن"><i></i><i></i><i></i></div>',
    ])


def conversation(wa):
    av = f'<span class="cci-av" style="background:#EAF1FF;color:#2554C7">MA<span class="cci-chb">{wa}</span></span>'
    head = (
        '<header class="cci-head">'
        f'<button type="button" class="cci-who" data-cci-info="toggle" aria-expanded="true" title="معلومات جهة الاتصال">{av}'
        f'<span style="min-width:0"><b>{NAME}</b><small><span class="cci-dot"></span>مفتوحة · عبر {ACCOUNT} · مع {ME}</small></span></button>'
        f'<button type="button" class="cci-pill cci-hide-md" title="من يرد على هذه المحادثة؟">{icon("user-round")}يرد موظف{icon("chevron-down")}</button>'
        f'<button type="button" class="cci-pill cci-hide-md" title="تحويل المحادثة"><span class="cci-mini" style="background:#0B1B3A;color:#fff">عا</span>{ME}{icon("chevron-down")}</button>'
        '<span class="cci-vsep cci-hide-md"></span>'
        f'<button type="button" class="cci-ib" aria-label="بحث في المحادثة" title="بحث في المحادثة">{icon("search")}</button>'
        f'<button type="button" class="cci-ib cci-hide-sm" aria-label="مساعد المحادثة" title="مساعد المحادثة">{icon("sparkles")}</button>'
        f'<button type="button" class="cci-ib cci-hide-sm" aria-label="تأجيل" title="تأجيل">{icon("clock")}</button>'
        f'<button type="button" class="cci-btn ghost cci-hide-md" title="إغلاق المحادثة">{icon("circle-check")}إغلاق</button>'
        f'<button type="button" class="cci-ib" aria-label="المزيد" title="المزيد">{icon("ellipsis-vertical")}</button>'
        f'<button type="button" class="cci-ib on" data-cci-info="toggle" aria-label="تفاصيل العميل" title="تفاصيل العميل">{icon("user-round")}</button>'
        '</header>'
    )
    banner = (
        f'<div class="cci-banner" role="status">{icon("clock")}'
        '<p>نافذة خدمة العملاء (24 ساعة) تنتهي خلال <strong>23:18:04</strong> '
        '<span style="color:#6b7a92">— بعدها يلزم إرسال قالب معتمد.</span></p>'
        '<span class="cci-meter cci-hide-md" aria-hidden="true"><i></i></span>'
        f'<button type="button" class="cci-btn ghost">{icon("layout-template")}اختر قالباً</button></div>'
    )
    composer = (
        '<div class="cci-composer"><div class="cci-cbox">'
        '<div class="cci-tabs" role="tablist" aria-label="نوع الرسالة">'
        f'<button type="button" role="tab" class="cci-tab" data-mode="reply" aria-selected="true">{icon("reply")}رد على العميل</button>'
        f'<button type="button" role="tab" class="cci-tab" data-mode="note" aria-selected="false">{icon("sticky-note")}ملاحظة داخلية</button>'
        '<small class="cci-hide-md"><kbd>/</kbd> للردود الجاهزة · <kbd>Shift</kbd>+<kbd>Enter</kbd> سطر جديد</small></div>'
        '<div class="cci-field">'
        f'<button type="button" class="cci-ib" aria-label="إرفاق" title="إرفاق">{icon("plus")}</button>'
        f'<button type="button" class="cci-ib" aria-label="رموز تعبيرية" title="رموز تعبيرية">{icon("smile")}</button>'
        '<textarea rows="1" placeholder="اكتب رسالة… أو / للردود الجاهزة" aria-label="الرسالة"></textarea>'
        f'<button type="button" class="cci-ib" aria-label="الردود الجاهزة" title="الردود الجاهزة">{icon("zap")}</button>'
        f'<button type="button" class="cci-ib" aria-label="اكتب الرد بالذكاء الاصطناعي" title="اكتب الرد بالذكاء الاصطناعي">{icon("sparkles")}</button>'
        f'<button type="button" class="cci-send" aria-label="تسجيل رسالة صوتية">{icon("mic", "i-mic")}{icon("send", "i-send")}</button>'
        '</div></div></div>'
    )
    info = (
        '<aside class="cci-info" aria-label="تفاصيل العميل">'
        '<div class="cci-info-top"><b>تفاصيل العميل</b>'
        f'<button type="button" class="cci-ib cci-close" data-cci-info="close" aria-label="إغلاق">{icon("x")}</button>'
        f'<button type="button" class="cci-ib cci-collapse" data-cci-info="close" aria-label="إخفاء اللوحة" title="إخفاء اللوحة">{icon("chevrons-left")}</button></div>'

        f'<section class="cci-card cci-id">{av}<b>{NAME}</b><span class="ph" dir="ltr">{PHONE}</span>'
        f'<span class="ch"><span class="cci-chb" style="display:inline-grid">{wa}</span>واتساب · {ACCOUNT}</span>'
        '<div class="cci-acts">'
        f'<a href="contacts.html">{icon("contact")}ملف العميل</a>'
        f'<button type="button">{icon("arrow-right-left")}تحويل</button>'
        f'<a href="telephony.html">{icon("phone")}اتصال</a>'
        '</div></section>'

        '<section class="cci-card"><h3>المسؤول<button type="button">تغيير</button></h3>'
        f'<div class="cci-owner"><span class="cci-mini">عا</span><span class="cci-owner-t"><b>{ME}</b><small>متاح الآن</small></span>'
        f'<span class="cci-status human" style="flex:none">{icon("user-round")}يرد موظف</span></div></section>'

        '<section class="cci-card"><h3>التسميات<a href="inbox__labels.html">إدارة</a></h3><div class="cci-tags">'
        '<span class="cci-tag" style="background:#E7F9F3;color:#087F62">عميل محتمل</span>'
        '<span class="cci-tag" style="background:#EAF1FF;color:#2554C7">متجر إلكتروني</span>'
        f'<button type="button" class="cci-tag add">{icon("plus")}إضافة</button></div></section>'

        '<section class="cci-card"><h3>' + icon('sparkles') + 'ملخص المحادثة</h3><div class="cci-insight">'
        '<p>يطلب عرض سعر لتصميم متجر إلكتروني على سلة مع ربط واتساب، وأرسل ملف المتطلبات.</p>'
        '<div class="cci-tags"><span class="cci-status ok">مهتم بالشراء</span><span class="cci-status open">إيجابي</span></div></div></section>'

        '<section class="cci-card"><h3>تفاصيل المحادثة</h3>'
        '<div class="cci-kv"><span>الحالة</span><span><span class="cci-status open">مفتوحة</span></span></div>'
        f'<div class="cci-kv"><span>القناة</span><span><span class="cci-chb" style="display:inline-grid">{wa}</span>واتساب</span></div>'
        f'<div class="cci-kv"><span>رقم الاستقبال</span><span>{ACCOUNT}</span></div>'
        '<div class="cci-kv"><span>أول تواصل</span><span>04/11/2026</span></div>'
        '<div class="cci-kv"><span>الرسائل</span><span>8</span></div></section>'

        '<section class="cci-card"><h3>الوسائط والمستندات<span style="margin-inline-start:auto;font-weight:600">1</span></h3>'
        f'<div class="cci-media"><span class="pdf">PDF</span><span>{icon("image")}</span><span>{icon("file-text")}</span></div></section>'

        '<section class="cci-card"><h3>موافقات التواصل</h3>'
        f'<div class="cci-kv"><span>واتساب</span><span><span class="cci-status ok">{icon("check")}موافق</span></span></div>'
        '<div class="cci-kv"><span>SMS</span><span style="color:#94a3b8">—</span></div>'
        '<div class="cci-kv"><span>البريد الإلكتروني</span><span style="color:#94a3b8">—</span></div></section>'

        '<section class="cci-card cci-links">'
        f'<button type="button">{icon("star")}الرسائل المميزة بنجمة<small>0</small></button>'
        f'<button type="button">{icon("archive")}إغلاق المحادثة</button>'
        f'<button type="button" class="danger">{icon("ban")}حظر {NAME}</button>'
        '</section></aside>'
    )
    return (f'<div class="cci-conv"><section class="cci-thread" aria-label="{NAME}">'
            f'{head}{banner}<div class="cci-scroll">{thread(wa)}</div>{composer}</section>'
            f'{info}<div class="cci-scrim" data-cci-info="close"></div></div>')


def build_conversation(s):
    s = s.replace('<title inertia="">المحادثات - ClickChat</title>', f'<title inertia="">{NAME} · المحادثات - ClickChat</title>', 1)
    s = s.replace('class="wa cci ', 'class="wa cci cci-page ', 1)

    m = re.search(r'<span class="inline-flex items-center justify-center rounded-full bg-\[var\(--wa-panel\)\] shrink-0" title="WhatsApp" style="[^"]*">(<svg.*?</svg>)</span>', s, flags=re.S)
    if not m:
        raise SystemExit('build_inbox: WhatsApp badge not found')
    wa = f'<span title="WhatsApp" style="display:inline-grid">{m.group(1)}</span>'

    # Mark the open conversation in the list and bring its preview up to date.
    i = s.find(f'<bdi>{NAME}</bdi>')
    start = s.rfind('<div class="cci-row ', 0, i)
    s = s[:start] + s[start:].replace('class="cci-row ', 'class="cci-row is-active ', 1).replace('role="link">', 'role="link" aria-current="page">', 1)
    i = s.find(f'<bdi>{NAME}</bdi>', start)
    s = s[:i] + re.sub(r'(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-sub\)\]">)[^<]*', r'\g<1>10:42 ص', s[i:], count=1)
    s = s[:i] + re.sub(r'(<span class="truncate">)[^<]*', r'\g<1>أهلاً أستاذ محمود، استلمنا الملف 👍', s[i:], count=1, flags=re.S)

    a = s.find('<div class="flex-1 min-w-0 flex relative">')
    end_marker = 'رسالة جديدة</button></div></div></div>'
    b = s.find(end_marker, a)
    if a < 0 or b < 0:
        raise SystemExit('build_inbox: empty-state block not found')
    return s[:a] + conversation(wa) + s[b + len(end_marker):]


if __name__ == '__main__':
    s = style_list(open(SRC, encoding='utf-8').read())
    open(SRC, 'w', encoding='utf-8').write(s)
    open(OUT, 'w', encoding='utf-8').write(build_conversation(s))
    print('ok: inbox.html, inbox__conversation.html')
