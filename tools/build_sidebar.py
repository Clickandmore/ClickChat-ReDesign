"""Put the department rail + panel sidebar (assets/cc-shell.*) into every page.

Run from anywhere:  python3 -I tools/build_sidebar.py
Safe to re-run: the generated block sits between <!--ccs:start--> and <!--ccs:end-->.
Edit NAV / PARENT below to change the menu, then re-run.
"""
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = json.load(open(os.path.join(ROOT, 'tools', 'lucide-icons.json'), encoding='utf-8'))

USER = {'name': 'عبدالمنعم امين', 'initials': 'عا', 'sub': 'مالك الحساب'}

# Departments. Each item: (label, href, icon[, badge]). href None = not built yet ("قريباً").
NAV = [
    {'key': 'home', 'label': 'الرئيسية', 'short': 'الرئيسية', 'icon': 'house',
     'desc': 'لوحة التحكم والصفحات المثبّتة',
     'sections': [(None, [('لوحة التحكم', 'dashboard.html', 'layout-dashboard')])]},
    {'key': 'conversations', 'label': 'المحادثات', 'short': 'المحادثات', 'icon': 'inbox',
     'desc': 'محادثات العملاء ودردشة الفريق والموقع', 'badge': '3',
     'sections': [
         ('محادثات العملاء', [
             ('صندوق الوارد', 'inbox.html', 'inbox', '597'),
             ('الردود الجاهزة', 'inbox__canned-replies.html', 'message-square'),
             ('الأقسام والتوجيه', 'inbox__routing.html', 'users'),
             ('مراقب المحادثات', 'inbox__monitor.html', 'activity'),
         ]),
         ('الفريق', [
             ('الدردشة الداخلية', 'team-chat.html', 'messages-square', '1', 'hot'),
         ]),
         ('دردشة الموقع', [
             ('زوار الموقع', 'website-visitors.html', 'globe'),
             ('التثبيت والإعدادات', 'settings__website-chat__sites.html', 'code-xml'),
         ]),
     ]},
    {'key': 'calls', 'label': 'مركز الاتصال', 'short': 'الاتصال', 'icon': 'headset',
     'desc': 'المكالمات والمتابعة وربط السنترال',
     'sections': [(None, [
         ('المكالمات', 'telephony.html', 'phone'),
         ('المتابعة', 'telephony__tickets.html', 'ticket', '4'),
         ('التقارير', 'reports__calls.html', 'chart-column'),
         ('الإعداد والربط', 'telephony__center.html', 'plug-zap'),
     ])]},
    {'key': 'customers', 'label': 'العملاء والمبيعات', 'short': 'العملاء', 'icon': 'contact',
     'desc': 'CRM وجهات الاتصال والمتجر',
     'sections': [
         ('العملاء', [
             ('إدارة العملاء (CRM)', 'crm__today.html', 'briefcase'),
             ('جهات الاتصال', 'contacts.html', 'users'),
             ('الشرائح', 'segments.html', 'tag'),
             ('أداة جمع العملاء', 'leads.html', 'map-pin'),
         ]),
         ('المتجر', [
             ('الطلبات', 'ecommerce__orders.html', 'package'),
             ('المنتجات', 'ecommerce__products.html', 'tag'),
             ('المتاجر', 'ecommerce__stores.html', 'shopping-bag'),
         ]),
     ]},
    {'key': 'marketing', 'label': 'التسويق', 'short': 'التسويق', 'icon': 'megaphone',
     'desc': 'الحملات وقوالب واتساب والتواصل الاجتماعي',
     'sections': [
         ('الحملات', [
             ('الحملات', 'broadcasts__campaigns.html', 'megaphone'),
             ('قوالب واتساب', 'whatsapp__templates.html', 'layout-template'),
         ]),
         ('التواصل الاجتماعي', [
             ('منشئ المنشورات', 'social__composer.html', 'square-pen'),
             ('المنشورات', 'social__posts.html', 'newspaper'),
             ('التقويم', 'social__calendar.html', 'calendar-days'),
             ('حسابات التواصل', 'social__accounts.html', 'share-2'),
         ]),
     ]},
    {'key': 'ai', 'label': 'الذكاء والأتمتة', 'short': 'الذكاء', 'icon': 'bot',
     'desc': 'المزوّدون والمساعدون والأتمتة',
     'sections': [
         ('الذكاء الاصطناعي', [
             ('نظرة عامة', 'ai.html', 'sparkles'),
             ('مزوّدو الذكاء', 'ai__providers.html', 'cpu'),
             ('مساعد الدردشة', 'ai__chat.html', 'bot'),
             ('المساعد الصوتي', 'ai__voice.html', 'mic'),
             ('قواعد المعرفة', 'ai__knowledge-bases.html', 'database'),
         ]),
         ('الأتمتة', [
             ('الأتمتة', 'automations.html', 'zap'),
             ('الردود التلقائية', 'whatsapp__auto-replies.html', 'reply'),
         ]),
     ]},
    {'key': 'reports', 'label': 'التقارير', 'short': 'التقارير', 'icon': 'chart-column',
     'desc': 'كل التقارير في مكان واحد',
     'sections': [
         ('المحادثات', [
             ('تحليلات المحادثات', 'reports__insights.html', 'sparkles'),
             ('صندوق الوارد والوكلاء', 'reports__inbox.html', 'chart-column'),
             ('زوار الموقع', 'reports__visitors.html', 'globe'),
             ('المكالمات', 'reports__calls.html', 'phone'),
         ]),
         ('التسويق', [
             ('الحملات', None, 'radio'),
             ('التواصل الاجتماعي', 'reports__social.html', 'share-2'),
         ]),
         ('الذكاء والأتمتة', [
             ('استخدام AI', 'reports__ai.html', 'cpu'),
             ('سجل تشغيل الأتمتة', 'reports__automations.html', 'activity'),
         ]),
     ]},
    {'key': 'settings', 'label': 'الإعدادات', 'short': 'الإعدادات', 'icon': 'settings',
     'desc': 'القنوات والحساب والمطورين والمساعدة',
     'sections': [
         ('القنوات والربط', [
             ('قنوات المحادثة', 'inbox__setup.html', 'plug'),
             ('بوابات SMS', 'broadcasts__sms-gateways.html', 'message-square'),
             ('خادم البريد', 'broadcasts__email-server.html', 'mail'),
             ('زر واتساب للموقع', 'whatsapp__widget.html', 'app-window'),
         ]),
         ('الحساب', [
             ('الإعدادات العامة', 'settings.html', 'settings'),
             ('الفريق', 'team.html', 'users'),
             ('الأمان', 'profile__two-factor.html', 'shield-check'),
             ('مساحات العمل', 'workspaces.html', 'layers'),
             ('الاشتراك والفواتير', 'subscription.html', 'credit-card'),
             ('مكتبة الوسائط', 'media.html', 'image'),
             ('سجل الأنشطة', 'audit-log.html', 'clipboard-list'),
         ]),
         ('المطورين', [
             ('رموز API', 'api-tokens.html', 'key'),
             ('Webhooks', 'webhooks.html', 'webhook'),
             ('وثائق API', 'api-docs.html', 'book-open'),
             ('دليل الربط مع ClickERP', 'guides__integration.html', 'cable'),
         ]),
         ('المساعدة', [
             ('تذاكر الدعم', 'support.html', 'life-buoy'),
             ('دليل ربط واتساب', 'guides__whatsapp.html', 'book-open'),
         ]),
     ]},
]


# Fixed on the rail right after «الرئيسية»: opens the page straight away (no panel).
# Website visitors are watched all day, so they get their own rail button with a live count.
RAIL_LINKS = [
    {'label': 'زوار الموقع', 'short': 'الزوار', 'href': 'website-visitors.html', 'icon': 'globe',
     'badge': '46', 'live': True},
]

# Pages that are not in the menu: which menu item they belong to.
PARENT = {
    'ai__chatbots.html': 'ai__chat.html',
    'billing.html': 'subscription.html',
    'pricing.html': 'subscription.html',
    'broadcasts__campaigns__create.html': 'broadcasts__campaigns.html',
    'contacts__bulk-import.html': 'contacts.html',
    'crm.html': 'crm__today.html',
    'crm__bin.html': 'crm__today.html',
    'crm__dashboard.html': 'crm__today.html',
    'crm__settings.html': 'crm__today.html',
    'inbox__labels.html': 'inbox.html',
    'inbox__conversation.html': 'inbox.html',
    'inbox__webchat.html': 'inbox.html',
    'settings__automation__triggers.html': 'settings__website-chat__sites.html',
    'settings__website-chat__help-center.html': 'settings__website-chat__sites.html',
    'settings__website-chat__widget.html': 'settings__website-chat__sites.html',
    'settings__notifications.html': 'settings.html',
    'settings__profile__sounds.html': 'settings.html',
    'profile.html': 'settings.html',
    'profile__sessions.html': 'profile__two-factor.html',
    'support__create.html': 'support.html',
    'telephony__dev.html': 'telephony__center.html',
    'telephony__extensions.html': 'telephony__center.html',
    'telephony__live.html': 'telephony.html',
    'telephony__queues.html': 'telephony.html',
    'telephony__team.html': 'telephony.html',
    'whatsapp__qr.html': 'inbox__setup.html',
    'whatsapp__templates__create.html': 'whatsapp__templates.html',
    'notifications.html': 'dashboard.html',
    'onboarding.html': 'dashboard.html',
}

SKIP = {'index.html', 'login.html', 'voice-call.html'}


def icon(name, cls=''):
    parts = []
    for tag, attrs in ICONS[name]:
        a = ' '.join(f'{k}="{html.escape(str(v))}"' for k, v in attrs.items())
        parts.append(f'<{tag} {a}/>')
    c = f' class="{cls}"' if cls else ''
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
            f'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"{c} aria-hidden="true">'
            + ''.join(parts) + '</svg>')


def first_href(dept):
    for _, items in dept['sections']:
        for it in items:
            if it[1]:
                return it[1]


def esc(s):
    return html.escape(s, quote=True)


def render(page, mode):
    target = PARENT.get(page, page)
    here = next((d['key'] for d in NAV for _, items in d['sections'] for it in items if it[1] == target), None)
    link_here = next((l for l in RAIL_LINKS if l['href'] == target), None)
    open_dept = here or 'home'

    out = [f'<!--ccs:start--><div class="ccs" data-mode="{mode}">']

    # Rail
    out.append('<nav class="ccs-rail" aria-label="الإدارات">')
    out.append(f'<a class="ccs-mark" href="dashboard.html" title="ClickChat"><img src="assets/39a3ac49d4.svg" alt="ClickChat"></a>')
    for i, d in enumerate(NAV):
        cls = ['ccs-rl']
        if d['key'] == open_dept and not link_here:
            cls.append('on')
        if d['key'] == here and not link_here:
            cls.append('here')
        pressed = 'true' if 'on' in cls else 'false'
        out.append(f'<a class="{" ".join(cls)}" href="{first_href(d)}" data-dept="{d["key"]}" '
                   f'title="{esc(d["label"])}" aria-pressed="{pressed}">{icon(d["icon"])}<small>{esc(d["short"])}</small>'
                   + (f'<b class="ccs-rl-badge">{d["badge"]}</b>' if d.get('badge') else '') + '</a>')
        if i == 0:
            for l in RAIL_LINKS:
                cur = l is link_here
                aria = ' aria-current="page"' if cur else ''
                badge = ''
                if l.get('badge'):
                    badge = (f'<b class="ccs-rl-badge{" live" if l.get("live") else ""}" '
                             f'title="{esc(l["badge"])} متصل الآن">{l["badge"]}</b>')
                out.append(f'<a class="ccs-rl ccs-rl-link{" on here" if cur else ""}" href="{l["href"]}" '
                           f'title="{esc(l["label"])}"{aria}>'
                           f'{icon(l["icon"])}<small>{esc(l["short"])}</small>{badge}</a>')
            out.append('<span class="ccs-sep" aria-hidden="true"></span>')
    out.append('<div class="ccs-rail-foot">')
    if mode == 'full':
        out.append(f'<button type="button" class="ccs-rl ccs-expand ccs-flip" title="توسيع القائمة">{icon("chevrons-right")}<small>توسيع</small></button>')
    out.append(f'<a class="ccs-av" href="profile.html" title="{esc(USER["name"])}">{esc(USER["initials"])}</a>')
    out.append('</div></nav>')

    # Panel
    out.append('<div class="ccs-panel">')
    out.append('<div class="ccs-head"><a href="dashboard.html" aria-label="ClickChat">'
               '<img src="assets/ac54f1b76a.svg" alt="ClickChat"></a>'
               f'<button type="button" class="ccs-ib ccs-collapse ccs-flip" title="طي القائمة" aria-label="طي القائمة">{icon("chevrons-left")}</button>'
               f'<button type="button" class="ccs-ib ccs-close" title="إغلاق" aria-label="إغلاق القائمة">{icon("x")}</button></div>')
    out.append(f'<div class="ccs-search"><label>{icon("search")}'
               '<input type="search" placeholder="ابحث في القائمة…" aria-label="ابحث في القائمة" autocomplete="off"></label></div>')
    out.append('<div class="ccs-nav">')
    out.append('<div class="ccs-results" hidden></div>')

    for d in NAV:
        hidden = '' if d['key'] == open_dept else ' hidden'
        out.append(f'<div class="ccs-dept" data-dept="{d["key"]}" data-name="{esc(d["label"])}"{hidden}>')
        out.append(f'<div class="ccs-dh"><b>{esc(d["label"])}</b><small>{esc(d["desc"])}</small></div>')
        for title, items in d['sections']:
            if title:
                out.append(f'<div class="ccs-sec">{esc(title)}</div>')
            for it in items:
                label, href, ic = it[0], it[1], it[2]
                badge = it[3] if len(it) > 3 else None
                hot = len(it) > 4 and it[4] == 'hot'
                if not href:
                    out.append(f'<span class="ccs-item soon" aria-disabled="true">{icon(ic)}<span>{esc(label)}</span><em>قريباً</em></span>')
                    continue
                on = href == target
                attrs = ' aria-current="page"' if on else ''
                b = f'<span class="ccs-badge{" hot" if hot else ""}">{badge}</span>' if badge else ''
                pin = '' if d['key'] == 'home' else \
                    f'<span class="ccs-pin" role="button" tabindex="0" data-pin="{href}" title="تثبيت في الرئيسية">{icon("pin")}</span>'
                out.append(f'<a class="ccs-item{" on" if on else ""}" href="{href}"{attrs}>{icon(ic)}<span>{esc(label)}</span>{b}{pin}</a>')
        if d['key'] == 'home':
            for l in RAIL_LINKS:
                cur = l is link_here
                b = f'<span class="ccs-badge hot">{l["badge"]}</span>' if l.get('badge') else ''
                out.append(f'<a class="ccs-item{" on" if cur else ""}" href="{l["href"]}"'
                           f'{" aria-current=" + chr(34) + "page" + chr(34) if cur else ""}>{icon(l["icon"])}'
                           f'<span>{esc(l["label"])}</span>{b}</a>')
            out.append('<div class="ccs-sec">المثبّتة<small class="ccs-pins-count">0</small></div>')
            out.append('<div class="ccs-pins"></div>')
            out.append(f'<div class="ccs-pins-empty">{icon("pin")}<span>ثبّت الصفحات اللي بتستخدمها كتير بالضغط على الدبوس جنبها.</span></div>')
            out.append(f'<div class="ccs-sec">الإدارات<small>{len(NAV) - 1}</small></div>')
            for row in NAV[1:]:
                out.append(f'<a class="ccs-dep" href="{first_href(row)}" data-go="{row["key"]}">{icon(row["icon"])}'
                           f'<span><b>{esc(row["label"])}</b><small>{esc(row["desc"])}</small></span>{icon("chevron-left", "ccs-flip-i")}</a>')
        out.append('</div>')
    out.append('</div>')  # .ccs-nav

    out.append(f'<div class="ccs-foot"><span class="ccs-av">{esc(USER["initials"])}</span>'
               f'<div class="ccs-foot-t"><b>{esc(USER["name"])}</b><span>{esc(USER["sub"])}</span></div>'
               f'<a class="ccs-ib" href="login.html" title="تسجيل الخروج" aria-label="تسجيل الخروج">{icon("log-out", "ccs-flip-i")}</a></div>')
    out.append('</div>')  # .ccs-panel
    out.append('<div class="ccs-scrim" aria-hidden="true"></div>')
    out.append('</div><!--ccs:end-->')
    return ''.join(out)


HEAD = ('<!--ccs:head--><link rel="stylesheet" href="assets/cc-shell.css">'
        '<script>try{if(localStorage.getItem("ccsCollapsed")==="1")document.documentElement.classList.add("ccs-collapsed")}catch(e){}'
        'window.CCS_ICONS={pin:%s,pinOff:%s};</script>'
        '<script src="assets/cc-shell.js" defer></script><!--/ccs:head-->')


def find_close(s, start, tag):
    """Index just past the element that opens at `start`, counting nested <tag>."""
    depth, i = 0, start
    pat = re.compile(r'<(/?)%s\b[^>]*>' % tag)
    for m in pat.finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    raise ValueError('unclosed ' + tag)


def process(path):
    page = os.path.basename(path)
    s = open(path, encoding='utf-8').read()

    if '<!--ccs:start-->' in s:
        mode = re.search(r'<div class="ccs" data-mode="(\w+)"', s).group(1)
        s = re.sub(r'<!--ccs:start-->.*?<!--ccs:end-->', lambda _: render(page, mode), s, flags=re.S)
    else:
        full = s.find('<div class="hidden border-e border-black/5 lg:fixed')
        compact = s.find('<nav aria-label="القائمة" class="hidden w-[72px]')
        if full != -1:
            end = find_close(s, full, 'div')
            s = s[:full] + render(page, 'full') + s[end:]
            if s.count('lg:ps-[19.5rem]') != 1:
                raise SystemExit(f'{page}: content padding not found once')
            s = s.replace('lg:ps-[19.5rem]', 'ccs-main')
        elif compact != -1:
            end = find_close(s, compact, 'nav')
            s = s[:compact] + render(page, 'compact') + s[end:]
        else:
            return 'no sidebar'

    head = HEAD % (json.dumps(icon('pin')), json.dumps(icon('pin-off')))
    s = re.sub(r'<!--ccs:head-->.*?<!--/ccs:head-->', '', s, flags=re.S)
    s = s.replace('</head>', head + '</head>', 1)
    open(path, 'w', encoding='utf-8').write(s)
    return 'ok'


if __name__ == '__main__':
    pages = sorted(glob.glob(os.path.join(ROOT, '*.html')))
    stats = {}
    for p in pages:
        if os.path.basename(p) in SKIP:
            continue
        r = process(p)
        stats.setdefault(r, []).append(os.path.basename(p))
    for k, v in stats.items():
        print(k, len(v), '' if k == 'ok' else v)
    sys.exit(0 if set(stats) <= {'ok'} else 1)
