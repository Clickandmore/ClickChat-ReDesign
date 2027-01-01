"""Inbox redesign: restyle the conversation list and build the open-conversation page.

Run from anywhere, then re-run the sidebar so the new page gets it too:
    python3 -I tools/build_inbox.py && python3 -I tools/build_sidebar.py

What it does:
  * inbox.html: adds cci-* hooks (styled by assets/cc-inbox.css) and links every row to
    inbox__conversation.html. Safe to re-run: each hook is added once.
  * inbox__conversation.html: generated from inbox.html with one conversation open
    (thread, composer, customer details panel). Rebuilt from scratch on every run.
  * assets/cc-inbox-views.js: the same two conversations and the empty state as strings, so cc-inbox.js
    switches conversations in place. Each row has its own address (?c=<row>), for reload, back and sharing.

Kept in step with the live app (Click-Chat: Pages/Inbox/Wa.jsx, Components/Inbox/ContactSidePanel.jsx),
last pulled 30 Dec 2026. Anything with data-show="a b" is shown only in those states (see STATES in
assets/cc-inbox.js); the dark strip under the header switches between them.
"""
import hashlib
import html
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = json.load(open(os.path.join(ROOT, 'tools', 'lucide-icons.json'), encoding='utf-8'))
SRC = os.path.join(ROOT, 'inbox.html')
OUT = os.path.join(ROOT, 'inbox__conversation.html')
CONV_HREF = 'inbox__conversation.html'

def ver(name):
    """Changes with the file, so browsers never pair a new page with an old stylesheet or script."""
    return f'assets/{name}?v=' + hashlib.md5(open(os.path.join(ROOT, 'assets', name), 'rb').read()).hexdigest()[:8]


VIEWS = 'cc-inbox-views.js'
JS_ICONS = ('x check check-check plus tag square-pen archive chevron-right copy plug-zap file-text reply send search star forward circle-alert '
            'user-round user-plus contact clipboard-list external-link mic credit-card bot globe log-out bell phone play eye calendar hourglass house arrow-left-right').split()  # used by cc-inbox-plus.js


def head():
    return (f'<!--cci:head--><link rel="stylesheet" href="{ver("cc-inbox.css")}"><link rel="stylesheet" href="{ver("cc-invite.css")}">'
            # opened at another conversation's address: keep the page's own one hidden until it is swapped
            '<script>if(/[?&]c=\\w/.test(location.search))document.documentElement.classList.add("cci-wait")</script>'
            f'<script src="{ver(VIEWS)}" defer></script><script src="{ver("cc-inbox-desk.js")}" defer></script><script src="{ver("cc-inbox-ai.js")}" defer></script><script src="{ver("cc-voice.js")}" defer></script><script src="{ver("cc-inbox-voice.js")}" defer></script><script src="{ver("cc-inbox-plus.js")}" defer></script><script src="{ver("cc-inbox.js")}" defer></script><!--/cci:head-->')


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
    if i < 0:  # already the sample customers
        return s
    start = s.rfind('<div class="cci-row ', 0, i)
    if 'is-unread' in s[start:start + 300]:
        return s
    s = s[:start] + s[start:].replace('class="cci-row ', 'class="cci-row is-unread ', 1)
    i = s.find(f'<bdi>{name}</bdi>', start)
    j = s.find('<button type="button" aria-label="خيارات المحادثة"', i)
    return s[:j] + f'<span class="cci-unread" aria-label="{count} رسائل غير مقروءة">{count}</span>' + s[j:]


MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

CHANNELS = [  # (strip title, menu label, brand colour)
    ('كل المحادثات', 'كل القنوات', '#0B1B3A'),
    ('واتساب', 'واتساب', '#16A34A'),
    ('إنستجرام', 'إنستجرام', '#C13584'),
    ('ماسنجر', 'ماسنجر', '#0866FF'),
    ('تيليجرام', 'تيليجرام', '#229ED9'),
    ('دردشة الموقع', 'دردشة الموقع', '#0E7490'),
]


def channel_menu(s):
    """The channel strip (a whole column) becomes one «القناة» button next to search."""
    if 'cci-chan' in s:
        return s
    items = []
    for title, label, color in CHANNELS:
        m = re.search(r'<button type="button" title="' + title + r'"[^>]*>(?:<span[^>]*></span>)?(<svg.*?</svg>)</button>', s, flags=re.S)
        if not m:
            raise SystemExit(f'build_inbox: channel {title} not found')
        on = 'true' if title == 'كل المحادثات' else 'false'
        count = '<b>597</b>' if on == 'true' else ''
        items.append(f'<button type="button" role="menuitemradio" aria-checked="{on}" data-label="{label}">'
                     f'<span class="cci-mi" style="color:{color}">{m.group(1)}</span><span>{label}</span>{count}{icon("check", "cci-tick")}</button>')
    wa = re.search(r'<button type="button" title="واتساب"[^>]*>(<svg.*?</svg>)</button>', s, flags=re.S).group(1)
    menu = ('<div class="cci-chan-wrap">'
            f'<button type="button" class="cci-chan" aria-haspopup="menu" aria-expanded="false" title="القناة ورقم الاستقبال">{icon("layers")}'
            f'<span>كل القنوات</span>{icon("chevron-down")}</button>'
            '<div class="cci-menu" role="menu" aria-label="القناة" hidden><p>القناة</p>' + ''.join(items) +
            '<hr><p>رقم الاستقبال</p>'
            f'<button type="button" role="menuitemradio" aria-checked="true"><span class="cci-mi" style="color:#16A34A">{wa}</span><span>كل الأرقام</span>{icon("check", "cci-tick")}</button>'
            '</div></div>')
    j = s.index('<button type="button" aria-label="فلترة"')
    return s[:j] + menu + s[j:]


TAGS_LINE = re.compile(
    r'(<button type="button" aria-label="خيارات المحادثة"(?:(?!</button>).)*</button>)</span>'
    r'<span class="flex items-center gap-1 mt-0.5 overflow-hidden empty:hidden">((?:(?!</div>).)+?)</span></span></div>', re.S)


def inline_tags(s):
    """Tags move up next to the preview, so every row is two lines tall."""
    return TAGS_LINE.sub(lambda m: f'<span class="cci-rtags">{m.group(2)}</span>{m.group(1)}</span>'
                                   '<span class="flex items-center gap-1 mt-0.5 overflow-hidden empty:hidden"></span></span></div>', s)


WEB_HREF = 'inbox__webchat.html'


def web_row(s):
    """A website-chat conversation at the top of the list (live visitor: green dot)."""
    if 'data-visitor="left"' in s:
        return s
    while f'data-href="{WEB_HREF}' in s:  # an older build: drop its visitor row and rebuild it
        k = s.find(f'data-href="{WEB_HREF}')
        a = s.rfind('<div ', 0, k)
        depth = 0
        for m in re.finditer(r'<(/?)div\b[^>]*>', s[a:]):
            depth += -1 if m.group(1) else 1
            if depth == 0:
                s = s[:a] + s[a + m.end():]
                break
    i = s.find('<bdi>Mahmoud Amer</bdi>')
    a = s.rfind('<div class="cci-row ', 0, i)
    depth = 0
    for m in re.finditer(r'<(/?)div\b[^>]*>', s[a:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            b = a + m.end()
            break
    r = s[a:b]
    r = r.replace(f'data-href="{CONV_HREF}"', f'data-href="{WEB_HREF}"', 1)
    r = r.replace('background: #EAF1FF; color: #2554C7;', 'background: #E7F9F3; color: #087F62;', 1).replace('>MA</span>', '>أش</span>', 1)
    r = re.sub(r'<span class="inline-flex items-center justify-center rounded-full bg-\[var\(--wa-panel\)\] shrink-0" title="WhatsApp" style="([^"]*)">.*?</svg></span>',
               lambda m: f'<span class="inline-flex items-center justify-center rounded-full bg-[var(--wa-panel)] shrink-0 cci-webb" title="دردشة الموقع" style="{m.group(1)}">{icon("globe")}</span>',
               r, count=1, flags=re.S)
    r = r.replace('<bdi>Mahmoud Amer</bdi>', '<bdi>أحمد الشهري</bdi>', 1)
    r = re.sub(r'(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-sub\)\]">)[^<]*', r'\g<1>10:51 ص', r, count=1)
    r = re.sub(r'(<span class="truncate">)[^<]*', r'\g<1>تمام، وكم مدة التنفيذ؟', r, count=1, flags=re.S)
    r = r.replace('<span class="cci-rtags">', '<span class="cci-rtags">', 1)
    r = r.replace('<button type="button" aria-label="خيارات المحادثة"',
                  '<span class="cci-live" title="الزائر على الموقع الآن">متصل</span><button type="button" aria-label="خيارات المحادثة"', 1)
    r = r.replace(f' data-href="{WEB_HREF}"', f' data-visitor="online" data-href="{WEB_HREF}"', 1)
    # a second visitor who left without a number: the agent can dismiss it from the list
    r2 = r.replace('data-visitor="online"', 'data-visitor="left"', 1).replace(f'data-href="{WEB_HREF}"', f'data-href="{WEB_HREF}#left"', 1)
    r2 = r2.replace('<bdi>أحمد الشهري</bdi>', '<bdi>زائر · الرياض</bdi>', 1).replace('>أش</span>', '>زا</span>', 1)
    r2 = r2.replace('background: #E7F9F3; color: #087F62;', 'background: #EEF1F5; color: #475569;', 1)
    r2 = re.sub(r'(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-sub\)\]">)[^<]*', r'\g<1>10:20 ص', r2, count=1)
    r2 = re.sub(r'(<span class="truncate">)[^<]*', r'\g<1>كم سعر باقة إدارة الحسابات؟', r2, count=1, flags=re.S)
    r2 = r2.replace('<span class="cci-live" title="الزائر على الموقع الآن">متصل</span>',
                    '<span class="cci-live off" title="غادر الزائر الموقع دون أن يترك رقمه">غادر</span>'
                    f'<button type="button" class="cci-rq" data-row-act="ignore" aria-label="تجاهل المحادثة" title="تجاهل المحادثة (يبقى السجل محفوظاً)">{icon("archive")}</button>', 1)
    first = s.find('<div class="cci-row ')
    return s[:first] + r + r2 + s[first:]


LAST = ('10:48 ص', 'كما أرسلت لك عرض السعر عبر البريد الإلكتروني 📧')  # the open conversation's last message


def row_span(s, i):
    """Start and end of the row that holds position i."""
    a = s.rfind('<div class="cci-row ', 0, i)
    depth = 0
    for m in re.finditer(r'<(/?)div\b[^>]*>', s[a:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return a, a + m.end()


def main_row(s):
    """The sample conversation in full: today's time and last message, right under the newest row."""
    if 'data-main' in s:
        return s
    a, b = row_span(s, s.find(f'<bdi>{NAME}</bdi>'))
    r, s = s[a:b], s[:a] + s[b:]
    r = r.replace(' data-href=', ' data-main data-href=', 1)
    r = re.sub(r'(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-sub\)\]")[^>]*>[^<]*', lambda m: f'{m.group(1)}>{LAST[0]}', r, count=1)
    r = re.sub(r'(<span class="truncate">)[^<]*', lambda m: m.group(1) + LAST[1], r, count=1, flags=re.S)
    fail = re.search(r'<svg(?:(?!<svg).)*?aria-label="فشل الإرسال".*?</svg>', s, flags=re.S).group(0)  # not sent, as in the thread
    r = r.replace('<span class="truncate">' + LAST[1], fail + '<span class="truncate">' + LAST[1], 1)
    _, j = row_span(s, s.find(f'data-href="{WEB_HREF}"'))
    return s[:j] + r + s[j:]


ERP_NAME = 'نورة القحطاني'


def erp_row(s):
    """The sample ClickERP customer: first in the list, rebuilt on every run."""
    k = s.find('data-erp-sample')
    if k >= 0:
        a, b = row_span(s, k)
        s = s[:a] + s[b:]
    a, b = row_span(s, s.find(f'data-href="{WEB_HREF}"'))
    r = s[a:b].replace('cci-row is-unread ', 'cci-row ', 1).replace('class="cci-row ', 'class="cci-row is-unread ', 1)
    mark = re.search(r'<span class="inline-flex items-center justify-center rounded-full bg-\[var\(--wa-panel\)\] shrink-0" title="WhatsApp".*?</svg></span>', s, flags=re.S).group(0)
    r = re.sub(r'<span class="[^"]*cci-webb".*?</svg></span>', lambda m: mark, r, count=1, flags=re.S)
    r = r.replace(f' data-visitor="online" data-href="{WEB_HREF}"', f' data-erp-sample data-href="{CONV_HREF}?c=erp"', 1)
    r = r.replace('<bdi>أحمد الشهري</bdi>', f'<bdi>{ERP_NAME}</bdi>', 1).replace('>أش</span>', '>نق</span>', 1).replace('10:51 ص', '10:56 ص', 1)
    r = r.replace('تمام، وكم مدة التنفيذ؟', 'وأبغى كمان سير ذاتية لسائق خاص، وكم باقي علي من المبلغ؟', 1)
    r = re.sub(r'<span class="cci-live"[^>]*>متصل</span>', '<span class="cci-unread" aria-label="2 رسائل غير مقروءة">2</span>', r, count=1)
    assert 'data-erp-sample' in r and ERP_NAME in r and 'cci-webb' not in r
    first = s.find('<div class="cci-row ')
    return s[:first] + r + s[first:]


# the other rows: (name, last message, time, customer waits, nobody owns it, unread, failed)
PEOPLE = [
    ('عبدالله الزهراني', 'متى ينتهي عقد التأجير الحالي؟', '10:12 ص', '24د', 0, 1, 0), ('ريم العنزي', 'ممتاز، بانتظار عرض السعر', '9:58 ص', '', 0, 0, 0),
    ('Omar Khalid', 'Hello, do you offer monthly plans?', '9:46 ص', '50د', 1, 2, 0), ('سلطان المطيري', 'رسالة صوتية', '9:31 ص', '1س', 1, 0, 0),
    ('هند الشمري', 'رسالة صوتية', '9:20 ص', '', 0, 0, 0), ('مؤسسة روافد التجارية', 'تم تحويل الدفعة الأولى، ومرفق الإيصال', '9:05 ص', '', 0, 0, 0),
    ('+966552147810', 'السلام عليكم، ممكن تفاصيل الخدمة؟', '8:52 ص', '2س', 1, 1, 0), ('فيصل الحربي', 'عندي شكوى بخصوص تأخر الموعد', '8:40 ص', '2س', 0, 0, 0),
    ('لطيفة السبيعي', 'شكراً لكم، خدمة ممتازة', '8:15 ص', '', 0, 0, 0), ('Sara Mitchell', 'Please share a copy of the invoice', 'أمس', '18س', 0, 0, 0),
    ('بدر القرني', 'نجدد العقد ستة أشهر إن شاء الله', 'أمس', '', 0, 0, 0), ('شركة إتقان للمقاولات', 'نحتاج عرض سعر لخمسة موظفين', 'أمس', '', 0, 0, 0),
    ('منى الغامدي', 'تم تأكيد الموعد، نراكم غداً', 'أمس', '', 0, 0, 0), ('+966552147817', 'كم مدة التوصيل إلى جدة؟', 'أمس', '20س', 1, 0, 0),
    ('ماجد الشهراني', 'أرسلنا لك رابط الدفع', 'أمس', '', 0, 0, 1), ('جواهر الدوسري', 'وصل الطلب، شكراً', 'أمس', '', 0, 0, 0),
    ('عيادات الندى', 'نرغب في ربط الحجوزات مع واتساب', 'أمس', '', 0, 0, 0), ('تركي البقمي', 'هل يشمل السعر الضريبة؟', 'أمس', '', 0, 0, 0),
    ('James Carter', 'Thank you, that works for us', 'الأربعاء', '', 0, 0, 0), ('أمل الرشيد', 'تم استلام المستندات', 'الأربعاء', '', 0, 0, 0),
    ('متجر سدرة', 'أضفنا المنتجات الجديدة', 'الأربعاء', '', 0, 0, 0), ('خالد السلمي', 'سنعاود التواصل معك غداً', 'الثلاثاء', '', 0, 0, 0),
    ('نوف العمري', 'ممتاز، اعتمدت التصميم', 'الثلاثاء', '', 0, 0, 0), ('يوسف باوزير', 'أحتاج نسخة من العقد', 'الثلاثاء', '', 0, 0, 0),
    ('+966552147829', 'أين موقع الفرع؟', '28 ديسمبر', '', 0, 0, 0), ('دانة الخالدي', 'شكراً على سرعة الرد', '28 ديسمبر', '', 0, 0, 0),
    ('مطاعم الديرة', 'نبدأ الحملة مطلع الشهر', '27 ديسمبر', '', 0, 0, 0), ('سامي اليامي', 'تم، بانتظار الفاتورة', '27 ديسمبر', '', 0, 0, 0),
    ('وفاء الأحمدي', 'أرغب في تغيير الباقة', '26 ديسمبر', '', 0, 0, 0), ('Nadia Rahman', 'Great, see you next week', '26 ديسمبر', '', 0, 0, 0)]


def initials(name):
    w = [x for x in name.split() if x not in ('مؤسسة', 'شركة', 'عيادات', 'متجر', 'مطاعم')]
    return (''.join(x.removeprefix('ال')[0] for x in w[:2])).upper()


def people(s):
    """Sample customers in place of the snapshot's test conversations. Same result on every run."""
    fail = re.search(r'<svg(?:(?!<svg).)*?aria-label="فشل الإرسال".*?</svg>', s, flags=re.S).group(0)
    parts = re.split(r'(?=<div class="cci-row )', s)
    k = 0
    for i, r in enumerate(parts):
        if not r.startswith('<div class="cci-row ') or any(x in r[:r.index('>')] for x in ('data-main', 'data-visitor', 'data-erp-sample')):
            continue
        name, text, time, wait, free, unread, bad = PEOPLE[k]
        k += 1
        r = r.replace('cci-row is-unread ', 'cci-row ', 1)
        if unread:
            r = r.replace('class="cci-row ', 'class="cci-row is-unread ', 1)
        face = icon('user-round') if name.startswith('+') else initials(name)
        r = re.sub(r'(<span class="inline-flex items-center justify-center rounded-full overflow-hidden shrink-0[^>]*>).*?</span>(?=<span class="absolute)', lambda m: m.group(1) + face + '</span>', r, count=1, flags=re.S)
        lead = icon('mic', 'shrink-0') if text == 'رسالة صوتية' else fail if bad else ''
        a, b = r.index('<bdi'), r.index('<button type="button" aria-label="خيارات المحادثة"')
        r = (r[:a] + f'<bdi{" dir=ltr" if name.startswith("+") else ""}>{name}</bdi></span><span class="text-[12px] shrink-0 text-[var(--wa-sub)]">{time}</span></span>'
             '<span class="flex items-center gap-1.5 text-[14px] text-[var(--wa-sub)]"><span class="flex-1 min-w-0"><span class="flex items-center gap-1 min-w-0">'
             f'{lead}<span class="truncate">{text}</span></span></span><span class="cci-rtags">{f"<span>منذ {wait}</span>" if wait else ""}{"<span>غير مسندة</span>" if free else ""}</span>'
             + (f'<span class="cci-unread" aria-label="{unread} رسائل غير مقروءة">{unread}</span>' if unread else '') + r[b:])
        parts[i] = r
    assert k <= len(PEOPLE), k
    return ''.join(parts)


def addresses(s):
    """Every WhatsApp row but the main one gets its own address."""
    n = [-1]

    def sub(m):
        t = m.group(0)
        if 'data-erp-sample' in t:
            return t
        n[0] += 1
        if 'data-main' in t or WEB_HREF in t:
            return t
        return re.sub(r'data-href="[^"]*"', f'data-href="{CONV_HREF}?c={n[0]}"', t)
    return re.sub(r'<div class="cci-row [^>]*>', sub, s)


def row_menu():
    """One menu for every list row, opened from the row's options button (as in Wa.jsx)."""
    def it(act, ic, label, extra=''):
        return f'<button type="button" role="menuitem" data-row-act="{act}"{extra}>{icon(ic)}<span>{label}</span></button>'
    return ('<div class="cci-rmenu" role="menu" aria-label="خيارات المحادثة" hidden>'
            '<div class="cci-rmenu-vis" data-vis="left"><p class="cci-pop-h">زائر غادر دون أن يترك رقمه</p>'
            + it('ignore', 'archive', 'تجاهل المحادثة<small>تُزال من الوارد ويبقى السجل محفوظاً</small>') + '</div>'
            '<div class="cci-rmenu-vis" data-vis="online"><p class="cci-pop-h">زائر على الموقع الآن</p>'
            + it('open', 'message-square', 'فتح المحادثة والرد الآن')
            + it('handoff', 'message-circle', 'النقل إلى واتساب') + '</div>'
            '<div class="cci-rmenu-vis" data-vis="ignored">' + it('undismiss', 'rotate-ccw', 'إرجاع المحادثة إلى الوارد') + '</div>'
            + it('close', 'circle-check', 'إغلاق المحادثة', ' data-on="إعادة فتح"')
            + it('pin', 'pin', 'تثبيت المحادثة', ' data-on="إلغاء التثبيت"')
            + it('star', 'star', 'تمييز بنجمة', ' data-on="إزالة التمييز"')
            + it('cats', 'tag', 'تصنيف المحادثة')
            + it('mute', 'bell-off', 'كتم الإشعارات', ' data-on="إلغاء الكتم"')
            + it('unread', 'mail', 'تمييز كغير مقروءة', ' data-on="تمييز كمقروءة"')
            + it('transfer', 'users', 'تحويل لموظف')
            + it('snooze', 'clock', 'تأجيل')
            + it('archive', 'archive', 'أرشفة المحادثة', ' data-on="استرجاع المحادثة"')
            + '<hr>'
            + it('delete', 'trash-2', 'حذف نهائي', ' class="danger"')
            + it('block', 'ban', 'حظر', ' class="danger"')
            + '</div><div class="cci-ltoast" role="status" aria-live="polite" hidden><span></span>'
            '<button type="button" data-row-act="undo">تراجع</button></div>')



def list_extras():
    """The list's own menu, the labels / departments filter and the bar for selected conversations."""
    def it(ic, label, attrs):
        return f'<button type="button" role="menuitem" {attrs}>{icon(ic)}<span>{label}</span></button>'

    def link(ic, label, href):
        return f'<a role="menuitem" href="{href}">{icon(ic)}<span>{label}</span></a>'

    def pick(kind, value, label, lead, on=False):
        return (f'<button type="button" role="menuitemradio" aria-checked="{"true" if on else "false"}" data-f-{kind}="{value}">'
                f'{lead}<span>{label}</span>{icon("check", "cci-tick")}</button>')
    return ('<!--cci:list--><div class="cci-rmenu cci-lmenu" data-lmenu="list" role="menu" aria-label="القائمة" hidden>'
            + it('square-pen', 'رسالة جديدة بقالب', 'data-list-act="new"')
            + it('list-checks', 'تحديد محادثات', 'data-list-act="select"')
            + it('image', 'مظهر الدردشة', 'data-list-act="look"')
            + it('eye', 'حالات المعاينة', 'data-list-act="demo"')
            + link('zap', 'الردود السريعة', 'inbox__canned-replies.html')
            + link('tag', 'إدارة التصنيفات', 'inbox__labels.html')
            + link('users', 'الأقسام والتوجيه', 'inbox__routing.html') + '</div>'
            '<div class="cci-rmenu cci-lmenu" data-lmenu="filter" role="menu" aria-label="فلترة" hidden><p class="cci-pop-h">التصنيفات</p><div data-cat-list></div>'  # filled by cc-inbox-plus.js
            '<hr><p class="cci-pop-h">الأقسام</p>'
            + pick('dept', '', 'كل الأقسام', icon('users'), True)
            + ''.join(pick('dept', n, n, icon('users')) for n in ('المبيعات', 'الدعم الفني')) + '</div>'
            '<div class="cci-selbar" hidden>'
            f'<button type="button" class="cci-ib" data-sel="cancel" aria-label="إلغاء التحديد" title="إلغاء التحديد">{icon("x")}</button>'
            '<b aria-live="polite">0 محددة</b>'
            f'<button type="button" class="cci-ib" data-sel="cats" aria-label="تصنيف المحددة" title="تصنيف المحددة">{icon("tag")}</button>'
            f'<button type="button" class="cci-ib" data-sel="read" aria-label="تمييز كمقروءة" title="تمييز كمقروءة">{icon("check-check")}</button>'
            f'<button type="button" class="cci-ib" data-sel="archive" aria-label="أرشفة المحددة" title="أرشفة المحددة">{icon("archive")}</button>'
            f'<button type="button" class="cci-ib" data-sel="close" aria-label="إغلاق المحددة" title="إغلاق المحددة">{icon("circle-check")}</button>'
            f'<button type="button" class="cci-ib danger" data-sel="delete" aria-label="حذف نهائي" title="حذف نهائي">{icon("trash-2")}</button></div><!--/cci:list-->')


def side_bar(s):
    """The fixed bar beside the list, on inbox pages only: views, channels and tools in one place.
    (The live app has a channel strip here.) From 1024px it replaces the chips and the channel menu."""
    def item(ic, label, attrs, count=False, on=False):
        return (f'<button type="button" class="cci-si" title="{label}" aria-pressed="{"true" if on else "false"}" {attrs}>'
                f'{ic}<span>{label}</span>{"<b hidden></b>" if count else ""}</button>')

    views = [('inbox', 'كل المحادثات', 'الكل', True), ('user-round', 'محادثاتي', 'محادثاتي', False),
             ('user-plus', 'غير معيّنة', 'غير معيّنة', False), ('mail', 'غير مقروءة', 'غير مقروءة', True),
             ('message-square', 'بانتظار ردك', 'بانتظار ردك', True), ('clock', 'متأخرة', 'متأخرة', True),
             ('bell', 'تنبيهات العملاء', 'تنبيهات العملاء', True), ('star', 'المميزة', 'المميزة', False)]
    chans = []
    for title, label, _ in CHANNELS[1:]:
        m = re.search(r'<button type="button" title="' + title + r'"[^>]*>(?:<span[^>]*></span>)?(<svg.*?</svg>)</button>', s, flags=re.S)
        chans.append(item(m.group(1), label, f'data-side-ch="{label}"'))
    tools = [('zap', 'الردود السريعة', 'الردود', 'inbox__canned-replies.html'), ('tag', 'إدارة التصنيفات', 'التصنيفات', 'inbox__labels.html'),
             ('users', 'الأقسام والتوجيه', 'الأقسام', 'inbox__routing.html')]
    return ('<!--cci:side--><nav class="cci-side" aria-label="شريط المحادثات">'
            '<div class="cci-side-h"><b>العرض</b>'
            f'<button type="button" class="cci-side-t" aria-expanded="true" title="تصغير الشريط" aria-label="تصغير الشريط">{icon("chevrons-right")}</button></div>'
            '<div class="cci-side-b"><div class="cci-nums" role="group" aria-label="أرقام واتساب" hidden></div>'  # filled by cc-inbox.js
            '<p class="cci-side-v" hidden>العرض</p><div role="group" aria-label="العرض">'
            + ''.join(item(icon(ic), label, f'data-side-chip="{chip}"', count, chip == 'الكل') for ic, label, chip, count in views)
            + f'</div><p class="cci-side-p">التصنيفات<button type="button" data-cat-new aria-label="تصنيف جديد" title="تصنيف جديد">{icon("plus")}</button></p><div class="cci-side-cats" role="group" aria-label="التصنيفات"></div>'
            + f'<div class="cci-side-chs"><p><button type="button" data-fold aria-expanded="false">القنوات{icon("chevron-down")}</button></p><div role="group" aria-label="القنوات">' + ''.join(chans) + '</div></div></div>'
            f'<button type="button" class="cci-side-erp" title="الربط مع ClickERP">{icon("plug-zap")}<span>ClickERP</span><em>متصل</em></button>'
            '<div class="cci-side-f">'
            + ''.join(f'<a class="cci-si"{"" if ic == "zap" else " data-manager"} title="{label}" href="{href}">{icon(ic)}<span>{short}</span></a>' for ic, label, short, href in tools)
            + '</div></nav><!--/cci:side-->')


SCENES = [('admin', 'مدير · 3 أرقام'), ('many', 'مدير · 8 أرقام'), ('single', 'حساب برقم واحد'), ('agent', 'موظف · رقم المبيعات فقط'), ('watch', 'موظف · يرد على المبيعات ويتابع «المتابعة»')]



ERP_STATES = [('ok', 'يعمل'), ('wait', 'جارٍ التحميل'), ('down', 'لا يستجيب'), ('deny', 'دون صلاحية'), ('many', 'أكثر من عميل')]


def scenes(s):
    """Design-only strip: the same inbox for a manager, a one-number account and an employee limited to one number."""
    s = re.sub(r'<!--cci:scene-->.*?<!--/cci:scene-->', '', s, flags=re.S)
    strip = ('<!--cci:scene--><div class="cci-scene" role="group" aria-label="معاينة الأرقام والصلاحيات"><span>معاينة (للعرض فقط):</span>'
             + ''.join(f'<button type="button" data-scene="{k}" aria-pressed="false">{t}</button>' for k, t in SCENES)
             + '<span class="sep">ClickERP:</span>'
             + ''.join(f'<button type="button" data-erp-st="{k}" aria-pressed="{"true" if k == "ok" else "false"}">{t}</button>' for k, t in ERP_STATES) + '</div><!--/cci:scene-->')
    j = s.index('<div class="cci wa flex')
    return s[:j] + strip + s[j:]


def style_list(s):
    s = add_class(s, 'class="wa flex flex-1', 'cci')
    s = add_class(s, 'class="w-[64px] shrink-0 bg-[var(--wa-head)]', 'cci-ch')
    s = add_class(s, 'class="bg-[var(--wa-panel)] flex flex-col min-h-0 w-[340px]', 'cci-list')
    s = add_class(s, 'class="h-[60px] px-4 flex items-center gap-1 shrink-0"><h1', 'cci-lhead')
    s = add_class(s, 'class="px-3 pb-2 flex items-center gap-2 shrink-0"><label', 'cci-srow')
    s = add_class(s, 'class="px-3 pb-2 shrink-0"><button type="button" aria-label="اختيار الرقم"', 'cci-gone')
    s = add_class(s, 'class="px-3 pb-2 flex gap-2 overflow-x-auto no-scrollbar shrink-0"', 'cci-chips')
    s = add_class(s, 'class="flex-1 flex flex-col items-center justify-center gap-5 bg-[var(--wa-head)]', 'cci-empty')
    s = channel_menu(s)
    s = re.sub(r'<!--cci:side-->.*?<!--/cci:side-->', '', s, flags=re.S)
    j = s.index('<nav aria-label="القنوات" class="cci-ch')
    s = s[:j] + side_bar(s) + s[j:]
    s = scenes(s)
    if 'cci-fold' not in s:  # the status tabs open from the title, so the list starts right under the search
        s = re.sub(r'(<h1 class="text-\[22px\] font-bold me-auto">المحادثات</h1>)', lambda m: m.group(1) +
                   f'<button type="button" class="cci-fold" aria-expanded="false" title="حالة المحادثات"><span>مفتوحة</span>{icon("chevron-down")}</button>', s, count=1)
    s = s.replace('placeholder="ابحث بالاسم أو الرقم أو الرسالة"', 'placeholder="بحث بالاسم أو الرقم" title="ابحث بالاسم أو الرقم أو الرسالة"', 1)
    s = re.sub(r'<title inertia="">[^<]*</title>', '<title inertia="">المحادثات - ClickChat</title>', s, count=1)
    s = rows(s)
    s = inline_tags(s)
    s = avatar_colors(s)
    s = mark_unread(s, 'gamla4704', 2)
    s = web_row(s)
    s = people(erp_row(addresses(main_row(s))))
    # 05/11/2026 -> 5 نوفمبر, with the full date on hover; a year other than the snapshot's stays
    s = re.sub(r'(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-sub\)\]")>(\d\d)/(\d\d)/2026</span>',
               lambda m: f'{m.group(1)} title="{m.group(2)}/{m.group(3)}/2026">{int(m.group(2))} {MONTHS[int(m.group(3)) - 1]}</span>', s)
    # rows the snapshot itself shows as unread: same marks as every other unread row
    def own_unread(m):
        return (m.group(0).replace('class="cci-row ', 'class="cci-row is-unread ', 1)
                .replace(m.group(1), f'<span class="text-[12px] shrink-0 text-[var(--wa-sub)]" title="{m.group(2)}/{m.group(3)}/2026">{int(m.group(2))} {MONTHS[int(m.group(3)) - 1]}</span>', 1))
    s = re.sub(r'<div class="cci-row (?:(?!<div class="cci-row ).)*?(<span class="text-\[12px\] shrink-0 text-\[var\(--wa-green-d\)\] font-semibold">(\d\d)/(\d\d)/2026</span>)', own_unread, s, flags=re.S)
    s = re.sub(r'<span class="min-w-5 h-5 px-1\.5 rounded-full bg-\[var\(--wa-badge\)\][^>]*>(\d+)</span>',
               lambda m: f'<span class="cci-unread" aria-label="{m.group(1)} رسائل غير مقروءة">{m.group(1)}</span>', s)
    s = s.replace(' truncate">غير مسندة</span>', ' truncate cci-noown" title="غير مسندة لموظف">غير مسندة</span>')
    s = re.sub(r'<!--cci:head-->.*?<!--/cci:head-->', '', s, flags=re.S)
    s = re.sub(r'<div class="cci-rmenu" role="menu" aria-label="خيارات المحادثة".*?data-row-act="undo">تراجع</button></div>', '', s, flags=re.S)
    s = re.sub(r'<!--cci:list-->.*?<!--/cci:list-->', '', s, flags=re.S)
    s = s.replace('</body>', row_menu() + list_extras() + '</body>', 1)
    return s


# ------------------------------------------------------------------ open conversation

NAME = 'Mahmoud Amer'
PHONE = '+966 55 214 7730'
ACCOUNT = 'Click &amp; More'
ME = 'عبدالمنعم امين'


MEDIA = 'assets/media/'
WAVE = [61, 99, 93, 89, 70, 58, 66, 81, 72, 88, 83, 94, 69, 95, 84, 59, 89, 92, 75, 73,
        85, 23, 96, 41, 87, 84, 90, 12, 81, 12, 93, 86, 66, 69, 99, 75, 77, 89, 100, 30]  # RMS of voice.m4a
VOICE_TEXT = 'السلام عليكم، أبغى المتجر يكون فيه دفع عند الاستلام، وربط مع واتساب. ومتى تقدرون تسلّمون؟'
# Every picture / video in the thread, in order: the viewer pages through this list.
GALLERY = [
    ('image', MEDIA + 'home.jpg', 'الصفحة الرئيسية لمتجر عطور', NAME, '10:39 ص'),
    ('image', MEDIA + 'product.jpg', 'صفحة منتج مع زر الطلب عبر واتساب', NAME, '10:39 ص'),
    ('image', MEDIA + 'checkout.jpg', 'صفحة الدفع عند الاستلام', NAME, '10:39 ص'),
    ('video', MEDIA + 'tour.mp4', 'جولة في متجر شبيه', ME, '10:44 ص'),
]


def media_btn(i, cls, extra=''):
    kind, src, alt, _, _ = GALLERY[i]
    poster = MEDIA + 'tour-poster.jpg' if kind == 'video' else src
    return (f'<button type="button" class="{cls}" data-media="{i}" aria-label="{"تشغيل الفيديو" if kind == "video" else "عرض الصورة"}: {alt}">'
            f'<img src="{poster}" alt="" loading="lazy" decoding="async" width="240" height="{426 if kind == "video" else 360}">{extra}</button>')


def album():
    """Three photos sent together: one bubble, a 2-up grid with the first one tall."""
    return ('<div class="cci-album">' + ''.join(media_btn(i, 'cci-ph') for i in range(3)) + '</div>')


def video_card():
    return media_btn(3, 'cci-vid',
                     f'<span class="cci-vplay" aria-hidden="true">{icon("play")}</span>'
                     f'<span class="cci-vdur">{icon("video")}0:14 · <bdi dir="ltr">126 KB</bdi></span>')


def voice(av):
    bars = ''.join(f'<i style="--h:{h}%"></i>' for h in WAVE)
    return (f'<div class="cci-voice" data-src="{MEDIA}voice.m4a">'
            f'<button type="button" class="cci-play" aria-label="تشغيل الرسالة الصوتية">{icon("play", "i-play")}{icon("pause", "i-pause")}</button>'
            '<div class="cci-vbody">'
            f'<div class="cci-wave" role="slider" tabindex="0" aria-label="موضع التشغيل" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">{bars}</div>'
            '<div class="cci-vrow"><time>0:10</time>'
            '<button type="button" class="cci-speed" dir="ltr" aria-label="سرعة التشغيل">1×</button>'
            f'<button type="button" class="cci-trb" aria-expanded="false">{icon("captions")}تفريغ نصي</button></div></div>'
            f'{av}</div>'
            f'<p class="cci-tr" hidden>{icon("sparkles")}<span>{VOICE_TEXT}</span></p>')


def viewer():
    """One full-screen viewer for every picture and video in the thread (cc-inbox.js fills it)."""
    thumbs = ''.join(media_btn(i, 'cci-lb-t') for i in range(len(GALLERY)))
    return ('<div class="cci-lb" role="dialog" aria-modal="true" aria-label="عرض الوسائط" hidden>'
            '<header><span class="cci-lb-who"><b></b><small></small></span>'
            '<span class="cci-lb-n" aria-live="polite"></span>'
            f'<button type="button" class="cci-lb-ib" data-lb="reply" title="رد">{icon("reply")}</button>'
            f'<button type="button" class="cci-lb-ib" data-lb="forward" title="إعادة توجيه">{icon("forward")}</button>'
            f'<a class="cci-lb-ib" data-lb="download" title="تنزيل" download>{icon("download")}</a>'
            f'<button type="button" class="cci-lb-ib" data-lb="close" title="إغلاق (Esc)">{icon("x")}</button></header>'
            f'<div class="cci-lb-stage"><button type="button" class="cci-lb-nav prev" data-lb="prev" aria-label="السابق">{icon("chevron-right")}</button>'
            '<figure><img alt=""><video controls playsinline preload="none"></video><figcaption></figcaption></figure>'
            f'<button type="button" class="cci-lb-nav next" data-lb="next" aria-label="التالي">{icon("chevron-left")}</button></div>'
            f'<div class="cci-lb-strip">{thumbs}</div></div>')


# ------------------------------------------------------------------ shared pieces
# Everything the live app (Click-Chat, Pages/Inbox/Wa.jsx) can do in a conversation has a place
# here: message actions, reply/quote, reactions, location / contact / product / template,
# snooze, transfer, who replies, search in chat, quick replies, emoji, AI suggestion.

WEB_NAME = 'أحمد الشهري'
PHONE_KNOWN = 'online reopened left-phone moved closed'  # visitor states in which the number is known
PHONE_NONE = 'online-nophone left ignored'
WEB_PHONE = '+966 50 118 4420'
TEAM = [('عا', ME, 'متاح', '#12C99B', '#0B1B3A', '#fff'), ('سأ', 'سارة أحمد', 'متاحة', '#12C99B', '#FDEEF3', '#B4235A'),
        ('حع', 'حسين عادل', 'مشغول', '#F5A524', '#EAF1FF', '#2554C7'), ('مع', 'محمد عيد', 'غير متصل', '#94A3B8', '#F1ECFE', '#6D4BD8')]
DEPTS = [('المبيعات', '3 في الانتظار'), ('الدعم الفني', '1 في الانتظار')]
CANNED = [('/سعر', 'عرض السعر', 'أرسلنا لك عرض السعر، ويسعدنا الرد على أي استفسار.'),
          ('/دوام', 'ساعات العمل', 'نستقبلكم من الأحد إلى الخميس، من 9 صباحاً إلى 6 مساءً.'),
          ('/موقع', 'موقعنا', 'مكتبنا في الرياض، طريق الملك فهد، برج العليا، الدور 12.'),
          ('/شكرا', 'شكر', 'شكراً لتواصلك مع كليك آند مور، يسعدنا خدمتك دائماً 🌷')]
EMOJI = '😀 😁 😂 🤣 😊 😍 😘 😉 😎 🤔 😅 🙂 😮 😢 😡 🥳 👍 👎 👏 🙏 🤝 👋 💪 ✌️ ❤️ 🔥 ⭐ ✅ 🎉 💯 💰 📄 📍 📞 ⏰ 📅'.split()
REACTS = ['👍', '❤️', '😂', '😮', '😢', '🙏']
BRANCHES = [('المكتب الرئيسي', 'الرياض، طريق الملك فهد، برج العليا', '24.7136, 46.6753'),
            ('فرع جدة', 'جدة، حي الروضة، شارع الأمير سلطان', '21.5433, 39.1728')]
TEMPLATES = [('متابعة_عرض_سعر', 'تسويق', 'أهلاً {{1}} 👋 أرسلنا لك عرض السعر الخاص بـ {{2}}. هل تودّ حجز مكالمة لشرح التفاصيل؟', ['Mahmoud', 'متجر إلكتروني']),
             ('تذكير_موعد', 'خدمة', 'تذكير بموعدك مع كليك آند مور يوم {{1}} الساعة {{2}}.', ['الأحد', '11:00 ص'])]
PRODUCTS = [('باقة متجر سلة', '4,900 ر.س', True, '#E7F9F3', '#087F62'), ('إدارة حسابات التواصل', '2,500 ر.س / شهر', True, '#EAF1FF', '#2554C7'),
            ('حملة إعلانية ممولة', '3,000 ر.س', True, '#FDEEF3', '#B4235A'), ('هوية بصرية', '1,800 ر.س', False, '#FFF4E5', '#A35F00')]


def pw(btn, pop):
    return f'<span class="cci-pw">{btn}{pop}</span>'


def popbox(key, body, cls='', role='menu'):
    return f'<div class="cci-pop {cls}" data-pop-id="{key}" role="{role}" hidden>{body}</div>'


def mi(ic, label, attrs='', cls='', sub=''):
    small = f'<small>{sub}</small>' if sub else ''
    return f'<button type="button" class="cci-mi2 {cls}" role="menuitem" {attrs}>{icon(ic)}<span>{label}{small}</span></button>'


def radio(ic, label, sub, on, attrs=''):
    return (f'<button type="button" class="cci-mi2 rad" role="menuitemradio" aria-checked="{"true" if on else "false"}" data-label="{label}" {attrs}>'
            f'{icon(ic)}<span>{label}<small>{sub}</small></span>{icon("check", "cci-tick")}</button>')


def modal(key, title, body, foot, sub='', wide=False):
    return (f'<div class="cci-modal" data-modal="{key}" hidden><div class="cci-dlg{" wide" if wide else ""}" role="dialog" aria-modal="true" aria-label="{title}">'
            f'<header><span><b>{title}</b>{f"<small>{sub}</small>" if sub else ""}</span>'
            f'<button type="button" class="cci-ib" data-close aria-label="إغلاق">{icon("x")}</button></header>'
            f'<div class="cci-dlg-b">{body}</div><footer>{foot}</footer></div></div>')


def loc_card(title, addr, coords):
    q = coords.replace(' ', '')
    return (f'<a class="cci-loc" href="https://maps.google.com/?q={q}" target="_blank" rel="noopener">'
            f'<img src="{MEDIA}map.jpg" alt="خريطة: {title}" loading="lazy" decoding="async" width="300" height="162">'
            f'<span class="cci-loc-t"><b>{icon("map-pin")}{title}</b><small>{addr}</small><em>فتح في الخرائط{icon("external-link")}</em></span></a>')


def contact_card(initials, name, role, phone, bg='#FDEEF3', ink='#B4235A'):
    return (f'<div class="cci-ccard"><div class="cci-ccard-h"><span class="cci-mini lg" style="background:{bg};color:{ink}">{initials}</span>'
            f'<span><b>{name}</b><small>{role}</small><small dir="ltr">{phone}</small></span></div>'
            '<div class="cci-ccard-a"><button type="button" data-toast="يفتح محادثة جديدة مع جهة الاتصال">مراسلة</button>'
            '<button type="button" data-toast="تم الحفظ في جهات الاتصال">حفظ</button></div></div>')


def quote(who, text, ic=''):
    return f'<span class="cci-quote"><b>{who}</b><span>{ic}{text}</span></span>'


def make_msg():
    read = icon('check-check', 'read')

    def msg(side, body, time, first=False, who=None, tick=True, media=False, react=None, failed=False, show=None, sender=None):
        cls = ['cci-msg', side] + (['first'] if first else []) + (['bot'] if who == 'bot' else []) + (['media'] if media else []) + (['failed'] if failed else [])
        head = ''
        if first and who == 'bot':
            head = f'<span class="cci-from bot">{icon("bot")}روبوت الدردشة</span>'
        elif first and who == 'agent':
            head = f'<span class="cci-from agent">{icon("user-round")}{sender or ME}</span>'
        if failed:
            meta = (f'<span class="cci-meta">{time}<span class="cci-fail">{icon("circle-alert")}لم تُرسل</span>'
                    f'<button type="button" class="cci-retry">{icon("rotate-cw")}إعادة المحاولة</button></span>')
        else:
            meta = f'<span class="cci-meta">{time}{read if side == "out" and tick else ""}</span>'
        r = f'<span class="cci-reacts">{react}</span>' if react else ''
        sh = f' data-show="{show}"' + ('' if {'online', 'open'} & set(show.split()) else ' hidden') if show else ''
        return f'<div class="{" ".join(cls)}"{sh}><div class="cci-bub">{head}{body}{meta}</div>{r}</div>'
    return msg


def sys(ic, text, cls='event', show=None):
    sh = f' data-show="{show}"' + ('' if {'online', 'open'} & set(show.split()) else ' hidden') if show else ''
    return f'<div class="cci-sys {cls}"{sh}>{icon(ic)}<span>{text}</span></div>'


def thread():
    msg = make_msg()
    cav = '<span class="cci-vav" style="background:#EAF1FF;color:#2554C7">MA' + icon('mic') + '</span>'
    return ''.join([
        f'<button type="button" class="cci-older" data-toast="جارٍ تحميل رسائل أقدم…">{icon("chevron-up")}رسائل أقدم</button>',
        f'<div class="cci-sys">{icon("lock")}<span>الرسائل تمر عبر WhatsApp Business API. الملاحظات الداخلية يراها فريقك فقط.</span></div>',
        '<div class="cci-day">الثلاثاء 4 نوفمبر</div>',
        msg('in', 'السلام عليكم', '9:14 م', first=True),
        msg('out', 'وعليكم السلام ورحمة الله 👋\nأهلاً بك في كليك آند مور، كيف يمكنني خدمتك؟', '9:14 م', first=True, who='bot'),
        '<div class="cci-day">اليوم</div>',
        msg('in', 'ممكن أعرف إيش الخدمات اللي تقدمونها؟', '10:31 ص', first=True),
        msg('out', 'أهلاً وسهلاً بك، ويسعدنا خدمتك!\n'
                   'نقدّم في <b>كليك آند مور</b> باقة متكاملة من الخدمات التسويقية والرقمية:'
                   '<ul><li>إدارة حسابات التواصل الاجتماعي</li><li>الحملات الإعلانية الممولة</li>'
                   '<li>تصميم المواقع والمتاجر الإلكترونية</li><li>أنظمة ClickChat وClickERP</li></ul>'
                   'ما الخدمة التي تهمك؟', '10:31 ص', first=True, who='bot'),
        msg('in', 'حلو، أبغى عرض سعر لتصميم متجر إلكتروني', '10:38 ص', first=True),
        msg('in', '<span class="cci-file"><span>PDF</span><span><b>متطلبات-المتجر.pdf</b><small>صفحتان · <bdi dir="ltr">340 KB</bdi></small></span></span>'
                  'هذي متطلباتنا', '10:38 ص'),
        msg('in', album() + '<span class="cci-cap">زي كذا أبغى الشكل تقريباً</span>', '10:39 ص', media=True),
        msg('in', voice(cav), '10:39 ص', media=True),
        msg('in', '<span class="cci-none">رسالة من نوع لا يمكن عرضه هنا</span>', '10:39 ص'),
        sys('user-round', f'حُوّلت المحادثة من الروبوت إلى {ME} بطلب العميل'),
        f'<div class="cci-note"><header>{icon("sticky-note")}ملاحظة داخلية · {ME}<span>10:40 ص</span></header>'
        '<mark>@سارة</mark> يرجى متابعة عرض السعر معه؛ العميل مهتم بمتجر على سلة مع ربط واتساب.</div>',
        msg('out', 'أهلاً أستاذ محمود، استلمنا الملف 👍\nسنرسل لك عرض السعر خلال اليوم بإذن الله.', '10:42 ص', first=True, who='agent'),
        msg('out', quote(NAME, 'رسالة صوتية (0:10)', icon('mic')) + 'بالتأكيد، الدفع عند الاستلام وربط واتساب متاحان، والتسليم خلال 10 أيام عمل.', '10:43 ص'),
        msg('out', video_card() + '<span class="cci-cap">جولة سريعة في متجر مشابه لما تطلبه 👇 يتضمن الدفع عند الاستلام وزر واتساب</span>', '10:44 ص', media=True, react='😍'),
        msg('in', loc_card('موقع المحل', 'الرياض، حي النرجس، شارع الثمامة', '24.8466, 46.6427') + '<span class="cci-cap">هذا موقع المحل لو تبغون تزورونا</span>', '10:46 ص', first=True, media=True),
        msg('in', '<span class="cci-none">طلب شراء</span>', '10:46 ص'),
        msg('out', contact_card('سأ', 'سارة أحمد', 'مسؤولة المبيعات · كليك آند مور', '+966 55 010 2233'), '10:47 ص', first=True, who='agent', media=True),
        msg('out', 'كما أرسلت لك عرض السعر عبر البريد الإلكتروني 📧', '10:48 ص', failed=True),
        '<div class="cci-typing" aria-label="العميل يكتب الآن"><i></i><i></i><i></i></div>',
    ])


def web_thread():
    msg = make_msg()
    globe = icon('globe')
    form = ('<div class="cci-form"><header>' + icon('clipboard-check') + 'بيانات الزائر</header>'
            f'<div class="cci-kv"><span>الاسم</span><span>{WEB_NAME}</span></div>'
            f'<div class="cci-kv"><span>الجوال</span><span dir="ltr">{WEB_PHONE}</span></div>'
            f'<div class="cci-ok">{icon("shield-check")}موافق على التواصل عبر واتساب</div></div>')
    return ''.join([
        f'<div class="cci-sys">{icon("lock")}<span>دردشة الموقع: رسائلك تظهر للزائر فوراً ما دام الموقع مفتوحاً لديه.</span></div>',
        '<div class="cci-day">اليوم</div>',
        sys('globe', 'بدأ الزائر المحادثة من صفحة «الأسعار» · <bdi dir="ltr">clickandmore.sa/pricing</bdi>'),
        msg('in', 'مرحبا، عندكم باقة لمتجر على سلة؟', '10:41 ص', first=True),
        msg('out', 'أهلاً وسهلاً 👋 بالتأكيد! لدينا باقة متكاملة لمتجر سلة، من التصميم حتى الربط مع واتساب.\n'
                   'هل يمكنك تزويدنا باسمك ورقم جوالك لنواصل التواصل معك حتى بعد إغلاق الصفحة؟', '10:41 ص', first=True, who='bot'),
        msg('in', form, '10:43 ص', first=True, media=True, show=PHONE_KNOWN),
        sys('user-plus', f'سجّل الزائر رقمه · أُنشئت جهة اتصال «{WEB_NAME}»', show=PHONE_KNOWN),
        msg('in', 'خليني أتصفح أول وأرجع لك', '10:43 ص', first=True, show=PHONE_NONE),
        sys('user-round', f'انضم {ME} للمحادثة'),
        msg('out', 'أهلاً، معك عبدالمنعم 👋 الباقة تشمل التصميم والربط مع واتساب والدفع عند الاستلام. هل تودّ أن أرسل لك نماذج من أعمالنا؟', '10:46 ص', first=True, who='agent'),
        msg('in', 'تمام، وكم مدة التنفيذ؟', '10:51 ص', first=True),
        sys('log-out', 'غادر الزائر الموقع · 10:52 ص', cls='event left', show='left-phone left moved ignored'),
        f'<div class="cci-sys event moved" data-show="moved" hidden>{icon("message-circle")}<span>انتقلت المحادثة إلى واتساب بواسطة {ME}، والمتابعة مستمرة هناك</span>'
        '<a href="inbox__conversation.html">فتح محادثة واتساب</a></div>',
        '<div class="cci-typing" aria-label="الزائر يكتب الآن" data-show="online online-nophone reopened"><i></i><i></i><i></i></div>',
    ])


# a window with its side panel: what the button opens (the person icon already means "assigned to")
PANEL = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
         'stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>')


def header(kind, av, name, sub):
    who = popbox('who',
                 '<p class="cci-pop-h">من يرد على هذه المحادثة؟</p>'
                 + radio('user-round', 'يرد موظف', 'يتوقف المساعد والردود الآلية في هذه المحادثة', True)
                 + radio('bot', 'المساعد الذكي', 'مساعد الرقم نفسه: يرد على الرسائل النصية، وعلى الصوتية بصوت', False)
                 + radio('ban', 'بدون ردود آلية', 'لا ردود آلية في هذه المحادثة', False), cls='w300', role='menu')
    people = ''.join(
        f'<button type="button" class="cci-mi2 person" role="menuitem" data-transfer="{n}" data-initials="{i}">'
        f'<span class="cci-mini" style="background:{bg};color:{ink}">{i}<i style="background:{dot}"></i></span>'
        f'<span>{n}{" (أنت)" if n == ME else ""}<small>{st}</small></span></button>'
        for i, n, st, dot, bg, ink in TEAM)
    depts = ''.join(f'<button type="button" class="cci-mi2" role="menuitem" data-transfer="قسم {n}" data-initials="{n[0]}">{icon("users")}<span>{n}<small>{q}</small></span></button>' for n, q in DEPTS)
    transfer = popbox('transfer',
                      f'<label class="cci-psearch">{icon("search")}<input type="search" placeholder="بحث عن موظف أو قسم…" aria-label="بحث عن موظف"></label>'
                      f'<p class="cci-pop-h">الفريق</p>{people}<p class="cci-pop-h">الأقسام (قائمة الانتظار)</p>{depts}'
                      '<textarea class="cci-pnote" rows="2" placeholder="ملاحظة للموظف (اختياري، لا يراها العميل)"></textarea>'
                      f'<button type="button" class="cci-mi2 muted" data-transfer="" data-initials="">{icon("x")}<span>إلغاء الإسناد</span></button>', cls='w300')
    snooze = popbox('snooze',
                    '<p class="cci-pop-h">تأجيل المحادثة<small>تعود إلى المفتوحة في الموعد المحدد، أو فور مراسلة العميل</small></p>'
                    + mi('clock', 'ساعة', 'data-snooze="بعد ساعة"', sub='11:48 ص')
                    + mi('clock', '3 ساعات', 'data-snooze="بعد 3 ساعات"', sub='1:48 م')
                    + mi('calendar-days', 'غداً', 'data-snooze="غداً 9:00 ص"', sub='الأحد 9:00 ص')
                    + mi('calendar-days', 'الأسبوع القادم', 'data-snooze="الأحد القادم 9:00 ص"', sub='الأحد 13 ديسمبر')
                    + '<label class="cci-pdate"><span>موعد مخصص</span><input type="datetime-local" aria-label="موعد مخصص"></label>'
                    '<label class="cci-pdate plain"><span>السبب (اختياري)</span><input type="text" class="cci-snz-why" maxlength="120"></label>', cls='w260')
    ai = popbox('ai',
                '<p class="cci-pop-h">مساعد المحادثة<small>يقدّم الذكاء الاصطناعي اقتراحات فقط، ولا يُرسل شيئاً دون موافقتك</small></p>'
                + mi('wand-sparkles', 'اقترح رداً', 'data-ai="suggest"')
                + mi('list-checks', 'لخّص المحادثة', 'data-ai="summary"')
                + mi('languages', 'ترجمة آخر رسالة', 'data-ai="translate"')
                + mi('sparkles', 'تحسين صياغتي', 'data-ai="improve"', sub='اكتب ردّك في خانة الرسالة أولاً'), cls='w260')
    web = kind == 'web'
    more = popbox('more',
                  mi('contact', 'معلومات جهة الاتصال', 'data-info-open')
                  + mi('user-round', 'من يرد على المحادثة…', 'data-pop-proxy="who"')
                  + mi('arrow-right-left', 'تحويل المحادثة…', 'data-pop-proxy="transfer"')
                  + ('' if web else mi('clock', 'تأجيل المحادثة…', 'data-pop-proxy="snooze"'))
                  + mi('sparkles', 'مساعد المحادثة', 'data-pop-proxy="ai"')
                  + '<hr>'
                  + mi('star', 'تمييز المحادثة', 'data-row-do="star" data-cls="is-starred" data-on="إزالة التمييز"')
                  + mi('pin', 'تثبيت المحادثة', 'data-row-do="pin" data-cls="is-pinned" data-on="إلغاء تثبيت المحادثة"')
                  + mi('bell-off', 'كتم الإشعارات', 'data-row-do="mute" data-cls="is-muted" data-on="إلغاء الكتم"')
                  + mi('eye', 'تمييز كغير مقروءة', 'data-row-do="unread" data-cls="is-unread" data-on="تمييز كمقروءة"')
                  + mi('tag', 'التصنيفات…', 'data-act="cats"')
                  + mi('link', 'نسخ رابط المحادثة', 'data-act="copylink"')
                  + mi('file-text', 'تصدير PDF', 'data-act="pdf"')
                  + mi('mail', 'إرسال النسخة بالبريد', 'data-open="mail"')
                  + '<hr>'
                  + mi('circle-check', 'إغلاق المحادثة', 'data-act="close"')
                  + (mi('archive', 'تجاهل المحادثة', 'data-act="ignore" data-show="left" hidden', sub='تُزال من الوارد ويبقى السجل محفوظاً')
                     + mi('history', 'إرجاع المحادثة إلى الوارد', 'data-act="unignore" data-show="ignored" hidden') if web else '')
                  + mi('archive', 'أرشفة المحادثة', 'data-act="archive"')
                  + mi('ban', 'حظر', 'data-act="block"', cls='danger')
                  + mi('trash-2', 'حذف نهائي', 'data-open="delconv"', cls='danger'), cls='w260')

    pill_who = f'<button type="button" class="cci-pill cci-hide-md" data-pop="who" aria-haspopup="menu" aria-expanded="false" title="من يرد على هذه المحادثة؟">{icon("user-round")}<span class="cci-pl">يرد موظف</span>{icon("chevron-down")}</button>'
    pill_tr = (f'<button type="button" class="cci-pill cci-hide-md" data-pop="transfer" aria-haspopup="menu" aria-expanded="false" title="تحويل المحادثة">'
               f'<span class="cci-mini" style="background:#0B1B3A;color:#fff">عا</span><span class="cci-pl">{ME}</span>{icon("chevron-down")}</button>')
    return (
        '<header class="cci-head">'
        f'<a class="cci-ib cci-back" href="inbox.html" aria-label="رجوع إلى المحادثات" title="رجوع إلى المحادثات">{icon("chevron-right")}</a>'
        f'<button type="button" class="cci-who" data-cci-info="toggle" aria-expanded="true" title="معلومات جهة الاتصال">{av}'
        f'<span style="min-width:0"><b>{name}</b><small class="cci-sub">{sub}</small></span></button><span class="cci-hcats"></span>'
        + pw(pill_who, who) + pw(pill_tr, transfer) +
        '<span class="cci-hgrp">'
        f'<button type="button" class="cci-ib" data-act="search" aria-label="بحث في المحادثة" title="بحث في المحادثة">{icon("search")}</button>'
        + pw(f'<button type="button" class="cci-ib cci-hide-sm" data-pop="ai" aria-haspopup="menu" aria-expanded="false" aria-label="مساعد المحادثة" title="مساعد المحادثة">{icon("sparkles")}</button>', ai)
        + ('' if kind == 'web' else pw(f'<button type="button" class="cci-ib cci-hide-sm" data-pop="snooze" aria-haspopup="menu" aria-expanded="false" aria-label="تأجيل" title="تأجيل">{icon("clock")}</button>', snooze))
        + '</span>'
        + f'<button type="button" class="cci-btn ghost cci-hide-md" data-act="close" title="إغلاق المحادثة">{icon("circle-check")}<span>إغلاق</span></button>'
        + pw(f'<button type="button" class="cci-ib" data-pop="more" aria-haspopup="menu" aria-expanded="false" aria-label="المزيد" title="المزيد">{icon("ellipsis-vertical")}</button>', more)
        + f'<button type="button" class="cci-ib on" data-cci-info="toggle" aria-label="تفاصيل العميل" title="تفاصيل العميل">{PANEL}</button>'
        '</header>'
        '<div class="cci-find" hidden>'
        f'<label>{icon("search")}<input type="search" placeholder="ابحث في الرسائل" aria-label="ابحث في الرسائل"></label>'
        '<span class="cci-find-n" aria-live="polite"></span>'
        f'<button type="button" class="cci-ib" data-find="prev" aria-label="النتيجة السابقة">{icon("chevron-up")}</button>'
        f'<button type="button" class="cci-ib" data-find="next" aria-label="النتيجة التالية">{icon("chevron-down")}</button>'
        f'<button type="button" class="cci-ib" data-find="close" aria-label="إغلاق البحث">{icon("x")}</button></div>'
        f'<div class="cci-pinned" hidden>{icon("pin")}<span><b>رسالة مثبتة للفريق</b><span class="cci-pinned-t"></span></span>'
        f'<button type="button" class="cci-ib" data-act="unpin" aria-label="إلغاء التثبيت" title="إلغاء التثبيت">{icon("x")}</button></div>'
    )


def composer(kind):
    att = []
    if True:
        att.append(f'<button type="button" role="menuitem" data-file="image/*,video/*"><span style="background:#EAF1FF;color:#2554C7">{icon("images")}</span>صور وفيديو</button>')
        att.append(f'<button type="button" role="menuitem" data-file=""><span style="background:#F1ECFE;color:#6D4BD8">{icon("file-text")}</span>مستند</button>')
    if kind == 'wa':
        att.append(f'<button type="button" role="menuitem" data-file="image/*" data-capture><span style="background:#FDEEF3;color:#B4235A">{icon("camera")}</span>كاميرا</button>')
    att.append(f'<button type="button" role="menuitem" data-open="location"><span style="background:#FFF4E5;color:#A35F00">{icon("map-pin")}</span>موقع</button>')
    att.append(f'<button type="button" role="menuitem" data-open="contact"><span style="background:#E4F5F9;color:#0E7490">{icon("contact")}</span>جهة اتصال</button>')
    att.append(f'<button type="button" role="menuitem" data-open="product"><span style="background:#FBF3DC;color:#8A6400">{icon("package")}</span>منتج من المتجر</button>')
    if kind == 'wa':
        att.append(f'<button type="button" role="menuitem" data-open="template"><span style="background:#E7F9F3;color:#087F62">{icon("shield-check")}</span>قالب معتمد</button>')
        att.append(f'<button type="button" role="menuitem" data-erp="cv"><span style="background:#EAF1FF;color:#2554C7">{icon("user-round")}</span>سيرة ذاتية</button>')
        att.append(f'<button type="button" role="menuitem" data-erp="deal"><span style="background:#EAF1FF;color:#2554C7">{icon("clipboard-list")}</span>حالة العقد</button>')
    else:
        att.append(f'<button type="button" role="menuitem" data-act="askphone"><span style="background:#E7F9F3;color:#087F62">{icon("smartphone")}</span>طلب رقم واتساب</button>')
    att.append(f'<button type="button" role="menuitem" data-voice="invite"><span style="background:#EAF1FF;color:#2554C7">{icon("bot")}</span>دعوة المساعد</button>')
    qr = ''.join(f'<button type="button" class="cci-qr-i" role="option" data-text="{t}"><b dir="ltr">{k}</b><span><strong>{n}</strong><small>{t}</small></span></button>' for k, n, t in CANNED)
    emo = ''.join(f'<button type="button" aria-label="{e}">{e}</button>' for e in EMOJI)
    mic = (f'<button type="button" class="cci-send" aria-label="تسجيل رسالة صوتية">{icon("mic", "i-mic")}{icon("send", "i-send")}</button>' if kind == 'wa'
           else f'<button type="button" class="cci-send" aria-label="إرسال">{icon("send", "i-send")}</button>')
    gone = 'left-phone left ignored moved'
    here = f'online online-nophone reopened {gone}' if kind == 'web' else 'open unassigned snoozed offline blocked'
    off = ''
    if kind == 'web':
        off = ('<div class="cci-off" role="status" data-show="left-phone" hidden>' + icon('log-out') + f'<p><b>غادر الزائر الموقع</b><span>لن تصله رسائل دردشة الموقع، لكنه ترك رقمه <bdi dir="ltr">{WEB_PHONE}</bdi> ويمكنك متابعته عبر واتساب.</span></p>'
               f'<button type="button" class="cci-btn wa" data-act="handoff">{icon("message-circle")}المتابعة عبر واتساب</button></div>'
               '<div class="cci-off" role="status" data-show="left" hidden>' + icon('log-out') + '<p><b>غادر الزائر الموقع دون أن يترك رقمه</b><span>لا توجد وسيلة للتواصل معه حالياً. يمكنك تجاهل المحادثة مع الاحتفاظ بسجلها.</span></p>'
               f'<button type="button" class="cci-btn ghost" data-act="ignore">{icon("archive")}تجاهل المحادثة</button></div>'
               '<div class="cci-off" role="status" data-show="ignored" hidden>' + icon('archive') + '<p><b>تم تجاهل المحادثة</b><span>أُزيلت من الوارد وسجلها محفوظ بالكامل، وتعود تلقائياً إذا كتب الزائر مجدداً.</span></p>'
               f'<button type="button" class="cci-btn ghost" data-act="unignore">{icon("history")}تراجع</button></div>'
               '<div class="cci-off ok" role="status" data-show="moved" hidden>' + icon('message-circle') + '<p><b>انتقلت المحادثة إلى واتساب</b><span>تابع الرد من محادثة واتساب. تعود هذه المحادثة للعمل إذا كتب الزائر من الموقع مجدداً.</span></p>'
               f'<a class="cci-btn wa" href="inbox__conversation.html">{icon("message-circle")}فتح محادثة واتساب</a></div>')
    else:
        off = ('<div class="cci-off warn" data-show="expired" hidden>' + icon('clock') + '<p><b>انتهت نافذة الـ 24 ساعة</b><span>لا يمكن إرسال رسالة حرّة الآن. أرسل قالباً معتمداً، وعندما يرد العميل تُفتح النافذة من جديد.</span></p>'
               f'<button type="button" class="cci-btn" data-open="template">{icon("shield-check")}اختر قالباً</button></div>')
    reopen = popbox('reopen', mi('message-square', 'رسالة', 'data-act="reopen"') + ('' if kind == 'web' else mi('shield-check', 'قالب', 'data-act="reopen-tpl"')), cls='up')
    off += ('<div class="cci-off ok" data-show="closed" hidden>' + icon('circle-check')
            + f'<p><b class="cci-done-t">محادثة مكتملة</b><span>بواسطة {ME} · <button type="button" class="cci-link" style="padding:0" data-info-open>إظهار التفاصيل</button></span></p>'
            f'<span class="cci-split"><button type="button" class="cci-btn" data-act="reopen">{icon("rotate-ccw")}إعادة فتح</button>'
            + pw(f'<button type="button" class="cci-btn" data-pop="reopen" aria-haspopup="menu" aria-expanded="false" aria-label="خيارات إعادة الفتح">{icon("chevron-down")}</button>', reopen)
            + '</span></div>')
    blocked = (f'<div role="status" class="cci-banner err cci-inbox-blocked" data-blocked hidden>{icon("ban")}'
               f'<p>{"هذا الزائر محظور: لا يستطيع إرسال رسائل أو الاتصال من الموقع." if kind == "web" else "جهة الاتصال محظورة: الردود التلقائية متوقفة لها."}</p>'
               '<button type="button" class="cci-btn ghost" data-act="block">إلغاء الحظر</button></div>')
    hint = '<kbd>/</kbd> للردود الجاهزة · <kbd>Shift</kbd>+<kbd>Enter</kbd> سطر جديد'
    return (
        off + f'<div class="cci-composer{" no-voice" if kind == "web" else ""}" data-show="{here}">' + blocked +
        '<div class="cci-suggest" hidden><header>' + icon('wand-sparkles') + 'رد مقترح<small>يقدّم الذكاء الاصطناعي اقتراحات فقط، ولا يُرسل شيئاً دون موافقتك</small></header>'
        '<p></p><div><button type="button" class="cci-btn" data-sug="use">استخدم الرد</button><button type="button" class="cci-btn ghost" data-sug="no">تجاهل</button></div></div>'
        f'<div class="cci-qr" role="listbox" aria-label="الردود السريعة" hidden><p class="cci-pop-h">الردود السريعة<a href="inbox__canned-replies.html">إدارة</a></p>{qr}</div>'
        f'<div class="cci-emo" hidden>{emo}</div>'
        + ('<div class="cci-erpbar" role="group" aria-label="بيانات من ClickERP" hidden><small>من ClickERP</small><div></div></div>' if kind == 'wa' else '') +
        '<div class="cci-cbox">'
        f'<div class="cci-replyto" hidden>{icon("reply")}<span><b></b><span></span></span><button type="button" class="cci-ib" data-act="noreply" aria-label="إلغاء الرد">{icon("x")}</button></div>'
        '<div class="cci-tabs" role="tablist" aria-label="نوع الرسالة">'
        f'<button type="button" role="tab" class="cci-tab" data-mode="reply" aria-selected="true" title="العودة إلى الرد">{icon("reply")}{"رد على العميل" if kind == "wa" else "رد على الزائر"}</button>'
        f'<button type="button" role="tab" class="cci-tab" data-mode="note" aria-selected="false" title="ملاحظة داخلية لا يراها العميل">{icon("sticky-note")}ملاحظة داخلية</button>'
        f'<small class="cci-hide-md">{hint}</small></div>'
        '<div class="cci-field">'
        '<span class="cci-att-wrap">'
        f'<button type="button" class="cci-ib cci-att" aria-label="إرفاق" title="إرفاق" aria-haspopup="menu" aria-expanded="false">{icon("plus")}</button>'
        '<span class="cci-att-menu" role="menu" hidden>' + ''.join(att) + '</span></span>'
        '<input type="file" class="cci-file-in" hidden>'
        f'<button type="button" class="cci-ib" data-act="emoji" aria-label="الإيموجي" title="الإيموجي">{icon("smile")}</button>'
        '<textarea rows="1" placeholder="اكتب رسالة أو / للردود السريعة" aria-label="الرسالة"></textarea>'
        + (f'<button type="button" class="cci-ib cci-erpb" data-erp-menu aria-haspopup="menu" aria-label="بيانات من ClickERP" title="بيانات من ClickERP">{icon("database")}</button>' if kind == 'wa' else '') +
        f'<button type="button" class="cci-ib" data-act="qr" aria-label="الردود السريعة" title="الردود السريعة">{icon("zap")}</button>'
        f'<button type="button" class="cci-ib" data-ai="suggest" aria-label="اقترح رداً بالذكاء الاصطناعي" title="اقترح رداً بالذكاء الاصطناعي">{icon("sparkles")}</button>'
        f'{mic}</div>'
        '<div class="cci-rec" hidden>'
        f'<button type="button" class="cci-ib cci-rec-x" aria-label="حذف التسجيل" title="حذف">{icon("trash-2")}</button>'
        '<span class="cci-rec-dot" aria-hidden="true"></span><time>0:00</time>'
        '<span class="cci-rec-wave" aria-hidden="true"></span>'
        '<small>جاري التسجيل…</small>'
        f'<button type="button" class="cci-ib cci-rec-p" aria-label="إيقاف مؤقت" title="إيقاف مؤقت">{icon("pause", "i-pause")}{icon("mic", "i-mic")}</button>'
        f'<button type="button" class="cci-send cci-rec-send" aria-label="إرسال الرسالة الصوتية">{icon("send", "i-send")}</button>'
        '</div></div>'
        + (f'<p class="cci-chint" data-show="online online-nophone reopened">{icon("clock")}دردشة الموقع: متاح ما دام الزائر متصلاً</p>' if kind == 'web' else '')
        + '</div>'
    )


def msg_menu():
    reacts = ''.join(f'<button type="button" data-react="{e}" aria-label="تفاعل {e}">{e}</button>' for e in REACTS)
    return ('<div class="cci-mmenu" role="menu" aria-label="خيارات الرسالة" hidden>'
            f'<div class="cci-mreacts">{reacts}</div>'
            + mi('reply', 'رد', 'data-mact="reply"')
            + mi('copy', 'نسخ', 'data-mact="copy"')
            + mi('forward', 'إعادة توجيه', 'data-mact="forward"')
            + mi('pin', 'تثبيت', 'data-mact="pin"')
            + mi('star', 'تمييز بنجمة', 'data-mact="star"')
            + mi('list-checks', 'تحديد رسائل', 'data-mact="select"')
            + mi('info', 'معلومات الرسالة', 'data-mact="info" data-side="out"')
            + '<hr>'
            + mi('message-square', 'نقاش داخلي', 'data-mact="discuss" data-side="out"', sub='ملاحظة داخلية مرتبطة بالرسالة، لا يراها العميل.')
            + mi('clipboard-list', 'تسجيل طلب في ClickERP', 'data-mact="erp" data-side="in"')
            + mi('sticky-note', 'إضافة كملاحظة', 'data-mact="note" data-side="in"')
            + mi('zap', 'حفظ كرد سريع', 'data-mact="canned" data-side="in"')
            + mi('link', 'نسخ رابط الرسالة', 'data-mact="link" data-side="out"')
            + '<hr data-side="out">'
            + mi('trash-2', 'حذف من الوارد فقط', 'data-mact="delete" data-side="out"', cls='danger')
            + '</div>')


def modals(kind):
    out = []
    br = ''.join(f'<label class="cci-opt"><input type="radio" name="cci-br" {"checked" if i == 0 else ""} data-title="{t}" data-addr="{a}" data-coords="{c}"><span><b>{t}</b><small>{a}</small></span></label>'
                 for i, (t, a, c) in enumerate(BRANCHES))
    out.append(modal('location', 'إرسال موقع',
                     '<div class="cci-seg2" role="tablist"><button type="button" role="tab" aria-selected="true" data-seg="saved">مواقع الشركة</button>'
                     '<button type="button" role="tab" aria-selected="false" data-seg="coords">إحداثيات أو رابط</button></div>'
                     f'<div data-seg-p="saved">{br}</div>'
                     '<div data-seg-p="coords" hidden><label class="cci-fld"><span>الإحداثيات أو رابط خرائط Google *</span>'
                     '<input type="text" dir="ltr" placeholder="24.7136, 46.6753" data-coords-in></label>'
                     '<p class="cci-hint">من الخريطة: انقر بزر الفأرة الأيمن على المكان وانسخ الإحداثيات. الروابط المختصرة غير مدعومة.</p>'
                     '<label class="cci-fld"><span>اسم المكان (اختياري)</span><input type="text" data-loc-name placeholder="مثلاً: مستودع الشمال"></label></div>'
                     f'<img class="cci-mapprev" src="{MEDIA}map.jpg" alt="" width="480" height="260" loading="lazy">',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="location">{icon("send")}إرسال الموقع</button>'))
    people = [('سأ', 'سارة أحمد', 'مسؤولة المبيعات', '+966 55 010 2233', '#FDEEF3', '#B4235A'),
              ('دف', 'الدعم الفني', 'خط الدعم 24/7', '+966 920 012 345', '#E4F5F9', '#0E7490'),
              ('حع', 'حسين عادل', 'مدير المشاريع', '+966 54 330 7781', '#EAF1FF', '#2554C7')]
    pl = ''.join(f'<label class="cci-opt"><input type="radio" name="cci-ct" {"checked" if i == 0 else ""} data-i="{a}" data-n="{n}" data-r="{r}" data-p="{p}" data-bg="{bg}" data-ink="{ink}">'
                 f'<span class="cci-mini" style="background:{bg};color:{ink}">{a}</span><span><b>{n}</b><small>{r} · <bdi dir="ltr">{p}</bdi></small></span></label>'
                 for i, (a, n, r, p, bg, ink) in enumerate(people))
    out.append(modal('contact', 'مشاركة جهة اتصال',
                     f'<label class="cci-psearch">{icon("search")}<input type="search" placeholder="ابحث في الفريق وجهات الاتصال" aria-label="بحث"></label>{pl}'
                     '<p class="cci-hint">تصل إلى العميل كبطاقة يمكنه حفظها أو المراسلة منها مباشرة.</p>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="contact">{icon("send")}إرسال</button>'))
    pr = ''.join(f'<label class="cci-prod{"" if ok else " off"}"><input type="checkbox" {"" if ok else "disabled"} data-n="{n}" data-p="{p}" data-bg="{bg}" data-ink="{ink}">'
                 f'<span class="cci-prod-img" style="background:{bg};color:{ink}">{icon("package")}</span><b>{n}</b><small>{p}</small>'
                 f'<em>{"متوفر" if ok else "غير متوفر"}</em></label>' for n, p, ok, bg, ink in PRODUCTS)
    out.append(modal('product', 'إرسال منتج من المتجر',
                     f'<label class="cci-psearch">{icon("search")}<input type="search" placeholder="ابحث في المنتجات" aria-label="بحث في المنتجات"></label>'
                     f'<div class="cci-prods">{pr}</div>',
                     '<span class="cci-hint" data-prod-n>اختر منتجاً أو أكثر</span>'
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="product">{icon("send")}إرسال</button>', wide=True))
    tl = ''.join(f'<label class="cci-opt"><input type="radio" name="cci-tp" {"checked" if i == 0 else ""} data-body="{b}" data-vars="{"|".join(v)}" data-name="{n}">'
                 f'<span><b dir="ltr">{n}</b><small>{c} · العربية · معتمد</small></span></label>' for i, (n, c, b, v) in enumerate(TEMPLATES[:2]))
    out.append(modal('template', 'إرسال قالب معتمد',
                     f'<div class="cci-tpl"><div>{tl}</div><div><p class="cci-pop-h">المتغيرات</p><div class="cci-vars"></div>'
                     '<p class="cci-pop-h">المعاينة</p><div class="cci-tprev"></div></div></div>',
                     '<span class="cci-hint">بعد انتهاء نافذة الـ 24 ساعة، القالب المعتمد هو الطريقة الوحيدة للتواصل.</span>'
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="template">{icon("send")}إرسال القالب</button>', wide=True))
    fw = ''.join(f'<label class="cci-opt"><input type="checkbox" data-n="{n}"><span class="cci-mini" style="background:{bg};color:{ink}">{a}</span><span><b>{n}</b><small dir="ltr">{p}</small></span></label>'
                 for a, n, p, bg, ink in [('MA', 'Mahmoud', '+966 50 220 1144', '#E7F9F3', '#087F62'), ('GA', 'gamla4704', '+966 56 778 0012', '#FFF1E0', '#A35F00'), ('عط', 'عبدالمنعم ططاوي', '+20 10 1505 2218', '#FBF3DC', '#8A6400')])
    out.append(modal('forward', 'إعادة توجيه الرسالة',
                     f'<label class="cci-psearch">{icon("search")}<input type="search" placeholder="ابحث بالاسم أو الرقم" aria-label="بحث"></label>{fw}'
                     '<p class="cci-hint">تصل الرسالة إلى هاتف العميل المختار، ولا يمكن استرجاعها على الأرقام الرسمية.</p>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="forward">{icon("forward")}إعادة توجيه</button>'))
    out.append(modal('delmsg', 'حذف هذه الرسالة من الوارد فقط؟',
                     '<p class="cci-p">ستبقى عند العميل، فواتساب الرسمي لا يتيح حذفها من هاتفه.</p>' if kind == 'wa' else '<p class="cci-p">ستبقى عند الزائر في نافذة المحادثة.</p>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn danger" data-del="inbox">{icon("trash-2")}حذف من الوارد فقط</button>'))
    out.append(modal('discuss', 'نقاش داخلي',
                     '<p class="cci-dq" dir="auto"></p><p class="cci-pop-h" style="padding-inline:0">ذكر زملاء</p><div class="cci-ats">'
                     + ''.join(f'<button type="button" aria-pressed="false" data-at="{n}">@{n}</button>' for _, n, *_ in TEAM if n != ME) + '</div>'
                     '<label class="cci-fld"><textarea rows="3" placeholder="اكتب سؤالك أو تعليقك للفريق…" aria-label="نص النقاش"></textarea></label>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     '<button type="button" class="cci-btn" data-send="discuss">بدء النقاش</button>', sub='ملاحظة داخلية مرتبطة بالرسالة، لا يراها العميل.'))
    out.append(modal('canned', 'حفظ كرد سريع',
                     '<label class="cci-fld"><span>الاختصار</span><input type="text" dir="ltr" placeholder="welcome" data-c="key"></label>'
                     '<p class="cci-hint">يُستدعى بكتابة / ثم الاختصار</p>'
                     '<label class="cci-fld"><span>العنوان (اختياري)</span><input type="text" data-c="title"></label>'
                     '<label class="cci-fld"><span>نص الرد</span><textarea rows="5" dir="auto" data-c="body"></textarea></label>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     '<button type="button" class="cci-btn" data-send="canned">حفظ</button>'))
    out.append(modal('mail', 'إرسال النسخة بالبريد',
                     '<label class="cci-fld"><span>بريد المستلم</span><input type="email" dir="ltr" placeholder="name@example.com"></label>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn" data-send="mail">{icon("mail")}إرسال</button>', sub='لن تُرسل إلا بعد ضغطك على «إرسال». الملاحظات الداخلية لا تُضمَّن.'))
    out.append(modal('delconv', 'حذف المحادثة نهائياً',
                     '<p class="cci-p">ستُحذف جميع الرسائل والملاحظات من النظام نهائياً ولا يمكن استرجاعها، وتبقى الرسائل لدى العميل كما هي.</p>',
                     '<button type="button" class="cci-btn ghost" data-close>إلغاء</button>'
                     f'<button type="button" class="cci-btn danger" data-close data-toast="تم حذف المحادثة نهائياً (للعرض فقط)">{icon("trash-2")}حذف نهائي</button>'))
    return ''.join(out)


def sec(title, body, open_=True, extra='', attrs=''):
    return (f'<details class="cci-sec"{" open" if open_ else ""}{attrs}><summary>{title}{extra}{icon("chevron-down", "cci-chev")}</summary>'
            f'<div class="cci-sec-b">{body}</div></details>')


def owner_sec():
    return sec('المسؤول والتصنيفات',
               f'<div class="cci-owner"><span class="cci-mini">عا</span><span class="cci-owner-t"><b class="cci-owner-n">{ME}</b><small>متاح الآن</small></span>'
               '<button type="button" class="cci-link" data-pop-proxy="transfer">تغيير</button></div>'
               '<div class="cci-tags" data-cats></div>')


def kv(k, v):
    return f'<div class="cci-kv"><span>{k}</span><span>{v}</span></div>'


def conv_secs(wa, web=False):
    """The conversation itself: state, who answers, where it came in."""
    chb = f'<span class="cci-chb web" style="display:inline-grid">{icon("globe")}</span>' if web else f'<span class="cci-chb" style="display:inline-grid">{wa}</span>'
    return owner_sec() + sec('معلومات المحادثة',
                             kv('الحالة', '<span class="cci-status open cci-st-v">مفتوحة</span>')
                             + kv('من يرد', '<span class="cci-who-v">موظف</span>')
                             + kv('القسم', 'المبيعات')
                             + kv('القناة', f'{chb}{"دردشة الموقع" if web else "واتساب"}')
                             + (kv('الموقع', '<bdi dir="ltr">clickandmore.sa</bdi>') if web else kv('الرقم المستقبِل', '<span class="cci-via-v">المبيعات</span>'))
                             + kv('تاريخ البدء', '2 ديسمبر 2026' if web else '4 نوفمبر 2026')
                             + kv('الرسائل', '6' if web else '16')
                             + kv('رقم المحادثة', f'<span dir="ltr">#{"1084" if web else "1021"}</span>'))


def info_tabs(first, cust, conv, media, count, erp=False):
    """Three short tabs instead of one long column."""
    tabs = [('cust', first)] + ([('erp', 'ClickERP')] if erp else []) + [('conv', 'المحادثة'), ('media', 'الوسائط' + (f'<small>{count}</small>' if count else ''))]
    return ('<div class="cci-itabs" role="tablist" aria-label="أقسام التفاصيل">'
            + ''.join(f'<button type="button" role="tab" data-itab="{k}" aria-selected="{"true" if i == 0 else "false"}">{t}</button>' for i, (k, t) in enumerate(tabs))
            + '</div>' + ''.join(f'<div class="cci-ip" role="tabpanel" data-ip="{k}"{"" if i == 0 else " hidden"}>{body}</div>'
                                 for i, (k, body) in enumerate([('cust', cust)] + ([('erp', '')] if erp else []) + [('conv', conv), ('media', media)])))


def contact_secs(wa, web=False):
    """The customer: how to reach them, who they are, their tags."""
    phone = WEB_PHONE if web else PHONE
    known = f' data-show="{PHONE_KNOWN}"' if web else ''
    ch = (f'<div class="cci-chl"{known}><span style="color:#16A34A">{wa}</span><bdi dir="ltr">{phone}</bdi>'
          + ('' if web else f'<i title="موثّق" class="cci-ver">{icon("shield-check")}</i>')
          + f'<a class="cci-ib" href="inbox__conversation.html" title="المراسلة من خلال واتساب" aria-label="المراسلة من خلال واتساب">{icon("message-circle")}</a></div>')
    if web:
        ch += f'<div class="cci-chl"><span style="color:#0E7490">{icon("globe")}</span><bdi>دردشة الموقع</bdi></div>'
    else:
        ch += f'<div class="cci-chl"><span>{icon("mail")}</span><bdi dir="ltr">mahmoud@example.com</bdi><a class="cci-ib" href="mailto:mahmoud@example.com" title="إرسال بريد" aria-label="إرسال بريد">{icon("mail")}</a></div>'
    tags = ''.join(f'<span class="cci-tag" style="background:{bg};color:{ink}">{n}<button type="button" data-utag-rm aria-label="إزالة {n}">{icon("x")}</button></span>'
                   for n, bg, ink in ([('زائر عائد', '#EAF1FF', '#2554C7')] if web else [('مهتم بالأسعار', '#FFF4E5', '#A35F00'), ('الرياض', '#EAF1FF', '#2554C7')]))
    gauge = 55 if web else 60
    data = sec('بيانات العميل',
               kv('عميل منذ', '18 نوفمبر 2026' if web else '4 نوفمبر 2026')
               + kv('النوع', 'عائد' if web else 'جديد')
               + kv('المصدر', 'Google Ads' if web else 'واتساب')
               + kv('تقييم العميل', f'<span class="cci-gauge" aria-hidden="true"><i style="width:{72 if web else 64}%"></i></span><bdi dir="ltr" class="cci-score">{"72" if web else "64"}/100</bdi>')
               + kv('الفرصة', f'<span class="cci-gauge" aria-hidden="true"><i style="width:{gauge}%"></i></span>{gauge}%'))
    return (sec('قنوات التواصل', ch) + data
            + sec('وسوم المستخدم', f'<div class="cci-tags" data-utags>{tags}<button type="button" class="cci-tag add" data-utag-add>{icon("plus")}إضافة وسم</button></div>'))


def contact_tail(web=False):
    """Consents, earlier conversations and notes about the contact: closed until asked for."""
    ok = f'<span class="cci-status ok">{icon("check")}موافق</span>'
    no = '<span class="cci-none">لا</span>'
    wa_ok = f'<span data-show="{PHONE_KNOWN}">{ok}</span><span data-show="{PHONE_NONE}" hidden>{no}</span>' if web else ok

    def rec(href, ic, color, date, st, text, cur=False):
        tag = 'div' if cur else f'a href="{href}"'
        return (f'<{tag} class="cci-rec-c{" cur" if cur else ""}"><span style="color:{color}">{icon(ic)}</span><span><small>{date}<em>{st}</em>{" · الحالية" if cur else ""}</small>'
                f'<b dir="auto">{text}</b></span></{tag.split(" ")[0]}>')
    if web:
        recent = rec('', 'globe', '#0E7490', '02/12/2026', 'مفتوحة', 'مرحبا، عندكم باقة لمتجر على سلة؟', True) + rec('inbox__conversation.html', 'globe', '#0E7490', '18/11/2026', 'مغلقة', 'كم سعر إدارة الحسابات؟')
    else:
        recent = rec('', 'message-circle', '#16A34A', '04/11/2026', 'مفتوحة', 'السلام عليكم', True) + rec('inbox__webchat.html', 'globe', '#0E7490', '29/10/2026', 'مغلقة', 'أبغى أعرف خدماتكم')
    notes = sec('ملاحظات على العميل',
                '<textarea class="cci-input cci-cnote" rows="2" placeholder="ملاحظة يراها الفريق في كل محادثات هذا العميل…" aria-label="ملاحظة على العميل"></textarea>'
                '<div class="cci-cnote-a"><button type="button" class="cci-btn" style="height:32px" data-act="cnote" disabled>إضافة</button></div>'
                f'<div class="cci-cnotes"><div class="cci-note"><header><b>سارة أحمد</b> · 01/12/2026<button type="button" data-cnote-rm aria-label="حذف">{icon("trash-2")}</button></header>يفضّل التواصل بعد العصر.</div></div>')
    return (notes + sec('المحادثات الأخيرة', f'<div class="cci-recs">{recent}</div>', open_=False)
            + sec('موافقات التواصل', kv('واتساب', wa_ok) + kv('الرسائل النصية', no) + kv('البريد الإلكتروني', no), open_=False))


def info_panel(wa):
    av = f'<span class="cci-av" style="background:#EAF1FF;color:#2554C7">MA<span class="cci-chb">{wa}</span></span>'
    chb = f'<span class="cci-chb" style="display:inline-grid">{wa}</span>'
    return (
        '<aside class="cci-info" aria-label="تفاصيل العميل">'
        '<div class="cci-info-top"><b>تفاصيل العميل</b>'
        f'<button type="button" class="cci-ib cci-close" data-cci-info="close" aria-label="إغلاق">{icon("x")}</button>'
        f'<button type="button" class="cci-ib cci-collapse" data-cci-info="close" aria-label="طي اللوحة" title="طي اللوحة">{icon("chevrons-left")}</button></div>'
        f'<div class="cci-id">{av}<div class="cci-id-t"><b>{NAME}</b><span class="ph"><bdi dir="ltr">{PHONE}</bdi><button type="button" data-act="copyphone" aria-label="نسخ الرقم" title="نسخ الرقم">{icon("copy")}</button></span>'
        '<span class="cci-id-c"><em class="cci-hst cci-st-v">مفتوحة</em><span class="cci-via-v">المبيعات</span></span></div>'
        '<div class="cci-acts">'
        f'<a href="contacts.html">{icon("contact")}الملف</a>'
        f'<button type="button" data-pop-proxy="transfer">{icon("arrow-right-left")}تحويل</button>'
        f'<a href="telephony.html">{icon("phone")}اتصال</a>'
        '</div></div>'
        + info_tabs('العميل',
                    contact_secs(wa) + contact_tail(),
                    sec(f'{icon("sparkles", "cci-ai")}ملخص المحادثة',
                        '<p class="cci-p">يطلب عرض سعر لتصميم متجر إلكتروني على سلة مع ربط واتساب، وأرسل ملف المتطلبات وموقع المحل.</p>'
                        '<p class="cci-p"><b>الخطوة التالية:</b> إرسال عرض السعر وحجز مكالمة.</p>'
                        '<div class="cci-tags"><span class="cci-status ok">مهتم بالشراء</span><span class="cci-status open">إيجابي</span></div>', attrs=' data-sec="summary"')
                    + conv_secs(wa)
                    + '<div class="cci-links">'
                    f'<button type="button" data-act="starred">{icon("star")}الرسائل المميزة بنجمة<small class="cci-star-n">0</small></button>'
                    f'<button type="button" data-act="close">{icon("archive")}<span>إغلاق المحادثة</span></button>'
                    f'<button type="button" class="danger" data-act="block">{icon("ban")}<span>حظر {NAME}</span></button></div>',
                    '<div class="cci-sec-b"><p class="cci-ip-h">الصور والفيديو</p><div class="cci-media">' + ''.join(media_btn(i, 'cci-mt') for i in range(3))
                    + media_btn(3, 'cci-mt vid', f'<span class="cci-vdur">{icon("play")}0:14</span>') + '</div>'
                    '<p class="cci-ip-h">الملفات</p><div class="cci-mfiles">'
                    f'<span class="cci-mf"><span class="pdf">PDF</span><span><b>متطلبات-المتجر.pdf</b><small><bdi dir="ltr">340 KB</bdi> · 10:38 ص</small></span></span>'
                    f'<button type="button" class="cci-mf" data-play-voice><span class="aud">{icon("mic")}</span><span><b>رسالة صوتية</b><small>0:10 · 10:39 ص</small></span></button>'
                    f'<a class="cci-mf" href="https://maps.google.com/?q=24.8466,46.6427" target="_blank" rel="noopener"><span class="loc">{icon("map-pin")}</span><span><b>موقع المحل</b><small>حي النرجس · 10:46 ص</small></span></a>'
                    '</div></div>', 7, erp=True)
        + '</aside>')


def web_info(wa):
    av = f'<span class="cci-av" style="background:#E7F9F3;color:#087F62">أش<span class="cci-chb web">{icon("globe")}</span></span>'
    pages = [('الرئيسية', '/', '10:29 ص', '2 د'), ('خدمات المتاجر', '/services/stores', '10:31 ص', '6 د'), ('الأسعار', '/pricing', '10:37 ص', 'الآن')]
    now = ' class="now"'
    journey = ''.join(f'<li{now if i == len(pages) - 1 else ""}><b>{t}</b><small><bdi dir="ltr">{u}</bdi> · {tm} · {d}</small></li>' for i, (t, u, tm, d) in enumerate(pages))
    return (
        '<aside class="cci-info" aria-label="تفاصيل الزائر">'
        '<div class="cci-info-top"><b>تفاصيل الزائر</b>'
        f'<button type="button" class="cci-ib cci-close" data-cci-info="close" aria-label="إغلاق">{icon("x")}</button>'
        f'<button type="button" class="cci-ib cci-collapse" data-cci-info="close" aria-label="طي اللوحة" title="طي اللوحة">{icon("chevrons-left")}</button></div>'
        f'<div class="cci-id">{av}<div class="cci-id-t"><b class="cci-web-name">{WEB_NAME}</b>'
        f'<span class="ph" dir="ltr" data-show="{PHONE_KNOWN}">{WEB_PHONE}</span>'
        f'<span class="ph" data-show="{PHONE_NONE}" hidden>لم يترك رقماً بعد</span>'
        f'<span class="ch"><span class="cci-pres"><i></i><span class="cci-pres-t">متصل الآن</span></span></span></div>'
        f'<button type="button" class="cci-btn wa full" data-act="handoff" data-show="online reopened left-phone">{icon("message-circle")}المتابعة عبر واتساب</button>'
        f'<a class="cci-btn wa full" href="inbox__conversation.html" data-show="moved" hidden>{icon("message-circle")}فتح محادثة واتساب</a>'
        f'<button type="button" class="cci-btn ghost full" data-act="askphone" data-show="online-nophone" hidden>{icon("smartphone")}طلب رقم واتساب</button>'
        '<div class="cci-acts">'
        f'<a href="contacts.html">{icon("contact")}الملف</a>'
        f'<button type="button" data-pop-proxy="transfer">{icon("arrow-right-left")}تحويل</button>'
        f'<a href="website-visitors.html">{icon("globe")}الزوار</a>'
        '</div></div>'
        + info_tabs('الزائر',
                    sec('الزيارة الحالية',
                        kv('مدة الزيارة', '11 دقيقة') + kv('الزيارات', '3') + kv('الصفحات المشاهدة', '3')
                        + f'<ol class="cci-journey">{journey}</ol>')
                    + sec('المصدر والجهاز',
                          kv('قادم من', 'Google Ads · winter') + kv('الجهاز', 'جوال · iOS · Safari') + kv('الموقع', 'الرياض، السعودية'))
                    + sec('من ClickERP',
                          kv('الشركة', 'مؤسسة أفق الرياض') + kv('التينانت', '<bdi dir="ltr">ofuq</bdi>')
                          + kv('المستخدم', '<bdi dir="ltr">U-2041</bdi> <span class="cci-pres-ok"><i></i>موثّق</span>')
                          + kv('البريد', '<bdi dir="ltr">ahmad@example.com</bdi>') + kv('الصفحة', 'الفواتير'), open_=False)
                    + contact_secs(wa, web=True) + contact_tail(web=True),
                    conv_secs(wa, web=True)
                    + '<div class="cci-links">'
                    f'<button type="button" data-act="close">{icon("archive")}<span>إغلاق المحادثة</span></button>'
                    f'<button type="button" class="danger" data-act="block">{icon("ban")}<span>حظر الزائر</span></button></div>',
                    '<div class="cci-sec-b"><p class="cci-p cci-none">لا توجد وسائط بعد</p></div>', 0)
        + '</aside>')


def conversation(wa, kind='wa'):
    if kind == 'wa':
        av = f'<span class="cci-av" style="background:#EAF1FF;color:#2554C7">MA<span class="cci-chb">{wa}</span></span>'
        sub = f'<span class="cci-sub-t"><em class="cci-hst">مفتوحة</em>المبيعات</span>'
        banner = (
            f'<div class="cci-banner snz" role="status" data-show="snoozed" hidden>{icon("clock")}<p>مؤجلة حتى <b class="cci-snz-t">غداً 9:00 ص</b></p>'
            '<button type="button" class="cci-btn ghost" data-act="unsnooze">إلغاء التأجيل</button></div>'
            f'<div class="cci-banner warn" role="status" data-show="unassigned" hidden>{icon("circle-alert")}<p>هذه المحادثة غير مسندة لموظف</p>'
            '<button type="button" class="cci-btn" data-pop-proxy="transfer">إسناد</button></div>'
            f'<div class="cci-banner err" role="status" data-show="offline" hidden>{icon("circle-alert")}<p>الرقم «{ACCOUNT}» غير متصل؛ الإرسال متوقف حتى يعاد الربط.</p></div>')
        foot = (
            f'<div class="cci-banner at-foot" role="status" data-show="open unassigned snoozed offline blocked">{icon("clock")}'
            '<p>تنتهي نافذة الرد خلال <strong class="cci-win" dir="ltr">23:18:04</strong> '
            '<span>— بعدها يلزم إرسال قالب معتمد.</span></p>'
            '<span class="cci-meter cci-hide-md" aria-hidden="true"><i></i></span>'
            f'<button type="button" class="cci-btn ghost" data-open="template">{icon("shield-check")}اختر قالباً</button></div>')
        body, info, name = thread(), info_panel(wa), NAME
    else:
        av = f'<span class="cci-av" style="background:#E7F9F3;color:#087F62">أش<span class="cci-chb web">{icon("globe")}</span></span>'
        sub = '<span class="cci-pres"><i></i><span class="cci-pres-t">متصل الآن · يتصفح «الأسعار»</span></span><span class="cci-sub-t"> · دردشة الموقع</span>'
        banner = ''
        phone_btn = f'<button type="button" class="cci-btn ghost" data-act="askphone">{icon("smartphone")}طلب رقم واتساب</button></div>'
        move_btn = f'<button type="button" class="cci-btn ghost" data-act="handoff">{icon("message-circle")}النقل إلى واتساب</button></div>'
        foot = (
            f'<div class="cci-banner web on at-foot" role="status" data-show="online">{icon("globe")}'
            '<p><b>الزائر على الموقع الآن</b> · تظهر له رسائلك فوراً، وقد ترك رقمه، فيمكنك متابعته عبر واتساب إذا غادر.</p>' + move_btn +
            f'<div class="cci-banner web on at-foot" role="status" data-show="online-nophone" hidden>{icon("globe")}'
            '<p><b>الزائر على الموقع الآن</b> · لم يترك رقمه بعد. اطلبه الآن لتتمكن من متابعته عبر واتساب إذا غادر.</p>' + phone_btn +
            f'<div class="cci-banner web on at-foot" role="status" data-show="reopened" hidden>{icon("rotate-ccw")}'
            '<p><b>عاد الزائر إلى الموقع</b> · أُعيدت المحادثة إلى الوارد بعد تجاهلها، وتظهر له رسائلك فوراً.</p>' + move_btn)
        body, info, name = web_thread(), web_info(wa), WEB_NAME
    states = ([('online', 'متصل وترك رقمه'), ('online-nophone', 'متصل دون رقم'), ('left-phone', 'غادر وترك رقمه'), ('left', 'غادر دون رقم'),
               ('ignored', 'تم تجاهلها'), ('reopened', 'عاد بعد التجاهل'), ('moved', 'انتقلت إلى واتساب'), ('closed', 'مكتملة')] if kind == 'web' else
              [('open', 'مفتوحة'), ('unassigned', 'غير مسندة'), ('snoozed', 'مؤجلة'), ('expired', 'انتهت نافذة 24 ساعة'), ('closed', 'مكتملة'),
               ('offline', 'الرقم غير متصل'), ('blocked', 'محظورة')])
    demo = (f'<div class="cci-demo" role="group" aria-label="{"معاينة حالة الزائر" if kind == "web" else "معاينة حالة المحادثة"}"><span>معاينة (للعرض فقط):</span>'
            + ''.join(f'<button type="button" data-st="{k}" aria-pressed="{"true" if i == 0 else "false"}">{t}</button>' for i, (k, t) in enumerate(states)) + '</div>')
    return (f'<div class="cci-conv{" cci-web" if kind == "web" else ""}" data-kind="{kind}" data-st="{states[0][0]}">'
            f'<section class="cci-thread" aria-label="{name}">'
            f'{header(kind, av, name, sub)}{demo}{banner}<div class="cci-scrollwrap"><div class="cci-scroll">{body}</div>'
            f'<button type="button" class="cci-tobottom" hidden aria-label="انزل لآخر رسالة">{icon("arrow-down")}<b hidden>0</b></button></div>'
            f'{foot}{composer(kind)}</section>'
            f'{info}<div class="cci-scrim" data-cci-info="close"></div>{viewer()}{msg_menu()}{modals(kind)}'
            f'<div class="cci-toast" role="status" aria-live="polite" hidden></div></div><!--/cci:conv-->')


END = 'رسالة جديدة</button></div></div></div>'  # the empty state's last words


def build_conversation(s, kind='wa'):
    title = NAME if kind == 'wa' else WEB_NAME
    s = s.replace('<title inertia="">المحادثات - ClickChat</title>', f'<title inertia="">{title} · المحادثات - ClickChat</title>', 1)
    s = s.replace('class="wa cci ', 'class="wa cci cci-page ', 1)

    m = re.search(r'<span class="inline-flex items-center justify-center rounded-full bg-\[var\(--wa-panel\)\] shrink-0" title="WhatsApp" style="[^"]*">(<svg.*?</svg>)</span>', s, flags=re.S)
    if not m:
        raise SystemExit('build_inbox: WhatsApp badge not found')
    wa = f'<span title="WhatsApp" style="display:inline-grid">{m.group(1)}</span>'

    if kind == 'web':
        j = s.find(f'data-href="{WEB_HREF}"')
        start = s.rfind('<div class="cci-row ', 0, j)
        s = s[:start] + s[start:].replace('class="cci-row ', 'class="cci-row is-active ', 1).replace('role="link">', 'role="link" aria-current="page">', 1)
        a = s.find('<div class="flex-1 min-w-0 flex relative">')
        b = s.find(END, a)
        return s[:a] + conversation(wa, kind) + s[b + len(END):]

    # Mark the open conversation in the list.
    i = s.find(f'<bdi>{NAME}</bdi>', s.find(f'data-href="{CONV_HREF}"'))
    start = s.rfind('<div class="cci-row ', 0, i)
    s = s[:start] + s[start:].replace('class="cci-row ', 'class="cci-row is-active ', 1).replace('role="link">', 'role="link" aria-current="page">', 1)
    a = s.find('<div class="flex-1 min-w-0 flex relative">')
    b = s.find(END, a)
    if a < 0 or b < 0:
        raise SystemExit('build_inbox: empty-state block not found')
    return s[:a] + conversation(wa, kind) + s[b + len(END):]


if __name__ == '__main__':
    s = style_list(open(SRC, encoding='utf-8').read())
    conv, web = build_conversation(s), build_conversation(s, 'web')
    i = s.index('<div class="flex-1 min-w-0 flex relative">')
    views = {'home': s[i:s.index(END, i) + len(END)]}
    for key, page in (('wa', conv), ('web', web)):
        i = page.index('<div class="cci-conv')
        views[key] = page[i:page.index('<!--/cci:conv-->', i)]
    with open(os.path.join(ROOT, 'assets', VIEWS), 'w', encoding='utf-8') as f:
        f.write('/* Built by tools/build_inbox.py, do not edit: the conversation views cc-inbox.js switches between. */\n'
                'window.CCI_ICONS = ' + json.dumps({n: icon(n) for n in JS_ICONS}, ensure_ascii=False) + ';\n'
                'window.CCI_VIEWS = ' + json.dumps(views, ensure_ascii=False) + ';\n')
    h = head()
    for path, page in ((SRC, s), (OUT, conv), (os.path.join(ROOT, WEB_HREF), web)):
        open(path, 'w', encoding='utf-8').write(page.replace('إدارة الوسوم', 'إدارة التصنيفات').replace('</head>', h + '</head>', 1))
    print('ok: inbox.html, inbox__conversation.html, inbox__webchat.html, assets/' + VIEWS)
