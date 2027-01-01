"""Top bar: one calm 64px bar on every page (assets/cc-topbar.*).

Run from anywhere:  python3 -I tools/build_topbar.py
Safe to re-run: the bar sits between <!--cct:start--> and <!--cct:end-->.

Before: search, setup progress, workspace, language, theme, sound, status, notifications, account
        (nine controls, several of them repeated in the sidebar).
After:  search (⌘K command palette) | sound · notifications | account menu.
        Status, workspace, setup progress, language, theme, profile and sign-out live in the
        account menu; the avatar carries the status dot so it is still visible at a glance.
"""
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = json.load(open(os.path.join(ROOT, 'tools', 'lucide-icons.json'), encoding='utf-8'))

USER = {'name': 'عبدالمنعم امين', 'initials': 'عا', 'role': 'مالك الحساب', 'workspace': 'Click &amp; More', 'ws_initial': 'C'}

STATUSES = [  # (key, label, hint, colour)
    ('online', 'متوفر', 'تستقبل محادثات جديدة', '#12C99B'),
    ('busy', 'مشغول', 'لا تُسند لك محادثات جديدة', '#E5484D'),
    ('away', 'بعيد', 'تظهر للفريق أنك غير موجود', '#F5A524'),
    ('offline', 'غير متصل', 'لا تصلك إشعارات', '#94A3B8'),
]

NOTIFS = [  # (icon, tint, ink, title, body, time, href, unread)
    ('inbox', '#E7F9F3', '#087F62', 'محادثة جديدة أُسندت لك', 'Mahmoud Amer · أبغى عرض سعر لتصميم متجر إلكتروني', 'منذ 3 د', 'inbox__conversation.html', True),
    ('clock', '#FDECEC', '#B3262D', 'محادثة متأخرة بدون رد', 'gamla4704 تنتظر ردك منذ 27 يوم', 'منذ ساعة', 'inbox.html', True),
    ('phone', '#FFF4E5', '#A35F00', 'مكالمة فائتة', '+966 55 214 7730 · مدة الانتظار 0:42', 'منذ 2 س', 'telephony.html', True),
    ('megaphone', '#EAF1FF', '#2554C7', 'انتهت حملة «عروض الشتاء»', 'وصلت 1,240 من 1,300 رسالة · 31% فتحوا الرسالة', 'أمس', 'broadcasts__campaigns.html', False),
]


def icon(name, cls=''):
    parts = []
    for tag, attrs in ICONS[name]:
        a = ' '.join(f'{k}="{html.escape(str(v))}"' for k, v in attrs.items())
        parts.append(f'<{tag} {a}/>')
    c = f' class="{cls}"' if cls else ''
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
            f'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"{c} aria-hidden="true">'
            + ''.join(parts) + '</svg>')


def notifications():
    rows = []
    for ic, bg, ink, title, body, time, href, unread in NOTIFS:
        rows.append(f'<a class="cct-n{" unread" if unread else ""}" href="{href}">'
                    f'<span class="cct-n-ic" style="background:{bg};color:{ink}">{icon(ic)}</span>'
                    f'<span class="cct-n-t"><b>{title}</b><span>{body}</span><small>{time}</small></span>'
                    + ('<i class="cct-n-dot" aria-label="غير مقروء"></i>' if unread else '') + '</a>')
    unread = sum(1 for n in NOTIFS if n[-1])
    return ('<div class="cct-pop cct-notifs" role="dialog" aria-label="الإشعارات" hidden>'
            '<div class="cct-pop-h"><b>الإشعارات</b>'
            '<button type="button" class="cct-link" data-cct="read-all">تحديد الكل كمقروء</button></div>'
            '<div class="cct-seg" role="tablist">'
            '<button type="button" role="tab" aria-selected="true" data-filter="all">الكل</button>'
            f'<button type="button" role="tab" aria-selected="false" data-filter="unread">غير مقروءة<small>{unread}</small></button></div>'
            f'<div class="cct-n-list">{"".join(rows)}</div>'
            f'<a class="cct-pop-f" href="notifications.html">عرض كل الإشعارات{icon("chevron-left", "cct-flip")}</a></div>')


def account():
    sts = ''.join(
        f'<button type="button" role="menuitemradio" aria-checked="{"true" if k == "online" else "false"}" data-status="{k}" data-label="{label}" style="--dot:{c}">'
        f'<i class="cct-dot"></i><span><b>{label}</b><small>{hint}</small></span>{icon("check", "cct-tick")}</button>'
        for k, label, hint, c in STATUSES)
    seg = lambda name, opts: ('<div class="cct-seg sm" role="radiogroup" aria-label="' + name + '">' + ''.join(
        f'<button type="button" role="radio" aria-checked="{"true" if i == 0 else "false"}">{icon(ic)}{label}</button>'
        for i, (ic, label) in enumerate(opts)) + '</div>')
    return (
        '<div class="cct-pop cct-acct" role="menu" aria-label="الحساب" hidden>'
        f'<div class="cct-me"><span class="cct-av lg">{USER["initials"]}<i class="cct-dot" style="--dot:#12C99B"></i></span>'
        f'<span><b>{USER["name"]}</b><small>{USER["role"]}</small></span></div>'
        f'<p class="cct-lbl">حالتي</p><div class="cct-status">{sts}</div>'
        '<hr>'
        f'<a class="cct-mi" href="workspaces.html" role="menuitem"><span class="cct-ws">{USER["ws_initial"]}</span>'
        f'<span><b>{USER["workspace"]}</b><small>مساحة العمل الحالية</small></span><em>تبديل</em></a>'
        '<a class="cct-mi cct-setup" href="onboarding.html" role="menuitem">'
        f'<span class="cct-ring" style="--p:88" aria-hidden="true">{icon("check")}</span>'
        '<span><b>إكمال الإعداد</b><small>اكتمل 7 من 8 خطوات</small></span><em>88%</em></a>'
        '<hr>'
        '<div class="cct-row"><span>اللغة</span>' + seg('اللغة', [('languages', 'العربية'), ('globe', 'English')]) + '</div>'
        '<div class="cct-row"><span>المظهر</span>' + seg('المظهر', [('sun', 'فاتح'), ('moon', 'داكن'), ('monitor', 'تلقائي')]) + '</div>'
        '<hr>'
        f'<a class="cct-mi" href="profile.html" role="menuitem">{icon("user-round")}<span><b>ملفي الشخصي</b></span></a>'
        f'<a class="cct-mi" href="profile__two-factor.html" role="menuitem">{icon("shield-check")}<span><b>الأمان والأجهزة</b></span></a>'
        f'<a class="cct-mi" href="settings__notifications.html" role="menuitem">{icon("bell")}<span><b>إعدادات الإشعارات والأصوات</b></span></a>'
        f'<a class="cct-mi danger" href="login.html" role="menuitem">{icon("log-out", "cct-flip")}<span><b>تسجيل الخروج</b></span></a>'
        '</div>')


def palette():
    return ('<div class="cct-k" role="dialog" aria-modal="true" aria-label="البحث والأوامر" hidden>'
            '<div class="cct-k-box">'
            f'<label class="cct-k-in">{icon("search")}<input type="search" placeholder="ابحث عن عميل أو محادثة أو صفحة…" '
            'aria-label="بحث" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="cct-k-list">'
            '<kbd>Esc</kbd></label>'
            '<div class="cct-k-list" id="cct-k-list" role="listbox"></div>'
            '<div class="cct-k-foot"><span><kbd>↑</kbd><kbd>↓</kbd> للتنقل</span><span><kbd>Enter</kbd> للفتح</span>'
            '<span><kbd dir="ltr">⌘K</kbd> للفتح من أي صفحة</span></div>'
            '</div></div>')


def render():
    return (
        '<!--cct:start--><header class="cct" role="banner">'
        f'<button type="button" class="cct-ib cct-menu" aria-label="فتح القائمة">{icon("menu")}</button>'
        '<button type="button" class="cct-search" aria-haspopup="dialog" title="بحث (⌘K)">'
        f'{icon("search")}<span>ابحث عن عميل أو محادثة أو صفحة…</span><kbd dir="ltr">⌘K</kbd></button>'
        '<span class="cct-sp"></span>'
        '<button type="button" class="cct-ib cct-sound is-blocked" aria-pressed="false" '
        f'title="المتصفح منع الصوت. اضغط لتفعيله" aria-label="المتصفح منع الصوت. اضغط لتفعيله">{icon("volume-x", "i-off")}{icon("volume-2", "i-on")}</button>'
        '<div class="cct-wrap">'
        f'<button type="button" class="cct-ib cct-bell" aria-haspopup="dialog" aria-expanded="false" aria-label="الإشعارات (3 غير مقروءة)" title="الإشعارات">'
        f'{icon("bell")}<b class="cct-badge">3</b></button>{notifications()}</div>'
        '<span class="cct-vsep" aria-hidden="true"></span>'
        '<div class="cct-wrap">'
        f'<button type="button" class="cct-me-btn" aria-haspopup="menu" aria-expanded="false" aria-label="الحساب والحالة: {USER["name"]}، متوفر">'
        f'<span class="cct-av">{USER["initials"]}<i class="cct-dot" style="--dot:#12C99B"></i></span>'
        f'<span class="cct-me-t"><b>{USER["name"]}</b><small class="cct-st">متوفر</small></span>{icon("chevron-down", "cct-chev")}</button>'
        f'{account()}</div>'
        f'</header>{palette()}<!--cct:end-->')


HEAD = ('<!--cct:head--><link rel="stylesheet" href="assets/cc-topbar.css">'
        '<script src="assets/cc-topbar.js" defer></script><!--/cct:head-->')


def find_close(s, start, tag):
    depth = 0
    for m in re.compile(r'<(/?)%s\b[^>]*>' % tag).finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    raise ValueError('unclosed ' + tag)


def process(path):
    s = open(path, encoding='utf-8').read()
    if '<!--cct:start-->' in s:
        s = re.sub(r'<!--cct:start-->.*?<!--cct:end-->', lambda _: render(), s, flags=re.S)
    else:
        a = s.find('<header class="topbar ')
        if a < 0:
            return 'no topbar'
        s = s[:a] + render() + s[find_close(s, a, 'header'):]
    s = re.sub(r'<!--cct:head-->.*?<!--/cct:head-->', '', s, flags=re.S)
    s = s.replace('</head>', HEAD + '</head>', 1)
    open(path, 'w', encoding='utf-8').write(s)
    return 'ok'


if __name__ == '__main__':
    only = set(sys.argv[1:])
    stats = {}
    for p in sorted(glob.glob(os.path.join(ROOT, '*.html'))):
        name = os.path.basename(p)
        if only and name not in only:
            continue
        stats.setdefault(process(p), []).append(name)
    for k, v in stats.items():
        print(k, len(v), '' if k == 'ok' else v)
