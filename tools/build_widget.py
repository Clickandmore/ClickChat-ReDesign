"""Website chat: widget settings page + the sites list that opens it.

Run from anywhere (safe to re-run):
    python3 -I tools/build_widget.py

  * settings__website-chat__widget.html is made from the shell of settings__website-chat__sites.html.
    Its <main> holds one mount that assets/cc-widget.js draws: the section menu, the open section,
    and a live preview of the chat as the visitor sees it on the client's website (launcher, home,
    chat with the assistant, form, help/FAQs). Same sections as the live app's
    Settings/WebsiteChat/Widget page, plus the assistant, knowledge, FAQs and privacy sections.
  * settings__website-chat__sites.html: the empty state becomes a site card with
    «إعدادات الدردشة ومظهرها» and «كود التثبيت».
"""
import hashlib
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITES = os.path.join(ROOT, 'settings__website-chat__sites.html')
WIDGET = os.path.join(ROOT, 'settings__website-chat__widget.html')

def ver(name):
    return f'assets/{name}?v=' + hashlib.md5(open(os.path.join(ROOT, 'assets', name), 'rb').read()).hexdigest()[:8]


HEAD = (f'<!--ccw:head--><link rel="stylesheet" href="{ver("cc-widget.css")}"><link rel="stylesheet" href="{ver("cc-voice.css")}">'
        f'<script src="{ver("cc-voice.js")}" defer></script><script src="{ver("cc-widget.js")}" defer></script><!--/ccw:head-->')

MAIN_RE = re.compile(r'<main class="cw-app cw-shell[^"]*">.*?</main>', re.S)

EMPTY = '<div class="rounded-xl border border-dashed border-line py-14 text-center text-sm text-neutral-500">أضف موقعك لتبدأ في رؤية الزوار والتحدث معهم.</div>'


def svg(paths):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" class="ccw-i" aria-hidden="true">{paths}</svg>')


BRUSH = '<path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>'
CODE = '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>'
GLOBE = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'


def site_card():
    return (
        '<!--ccw:sites--><div class="ccw-sites">'
        '<article class="ccw-site">'
        f'<div class="ccw-site-ic">{svg(GLOBE)}</div>'
        '<div class="ccw-site-b"><h2>موقع كليك آند مور</h2>'
        '<p dir="ltr">clickandmore.sa · www.clickandmore.sa</p>'
        '<div class="ccw-site-tags"><span class="ok"><i></i>الكود مثبّت · آخر نشاط قبل دقيقتين</span>'
        '<span>المساعد الذكي: روبوت الدعم</span><span>الموافقة: إشعار من الدردشة</span></div></div>'
        '<div class="ccw-site-a">'
        f'<a class="ccw-btn pri" href="settings__website-chat__widget.html">{svg(BRUSH)}إعدادات الدردشة ومظهرها</a>'
        f'<a class="ccw-btn" href="settings__website-chat__widget.html#install">{svg(CODE)}كود التثبيت</a>'
        '</div></article></div><!--/ccw:sites-->'
    )


def build_sites():
    s = open(SITES, encoding='utf-8').read()
    if '<!--ccw:sites-->' in s:
        s = re.sub(r'<!--ccw:sites-->.*?<!--/ccw:sites-->', lambda m: site_card(), s, flags=re.S)
    elif EMPTY in s:
        s = s.replace(EMPTY, site_card(), 1)
    else:
        raise SystemExit('build_widget: empty state not found in the sites page')
    s = re.sub(r'<!--ccw:head-->.*?<!--/ccw:head-->', '', s, flags=re.S)
    s = s.replace('</head>', HEAD + '</head>', 1)
    open(SITES, 'w', encoding='utf-8').write(s)
    return s


def build_widget(sites_html):
    s = sites_html
    if not MAIN_RE.search(s):
        raise SystemExit('build_widget: <main> not found in the sites page')
    main = ('<main class="cw-app cw-shell ccw-main"><div class="ccw" data-ccw>'
            '<noscript>هذه الصفحة تحتاج إلى تفعيل JavaScript.</noscript></div></main>')
    s = MAIN_RE.sub(lambda m: main, s, count=1)
    s = s.replace('<title inertia="">المواقع وكود التضمين - ClickChat</title>',
                  '<title inertia="">إعدادات الدردشة ومظهرها - ClickChat</title>', 1)
    open(WIDGET, 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    build_widget(build_sites())
    print('build_widget: settings__website-chat__sites.html, settings__website-chat__widget.html')
