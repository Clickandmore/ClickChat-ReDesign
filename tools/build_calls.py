"""Contact center redesign (Yeastar PBX): every call-center page is drawn by assets/cc-calls*.js.

Run from anywhere (safe to re-run):
    python3 -I tools/build_calls.py

  * The content of each page below (everything after the top bar) is replaced by one mount,
    <div class="ccc" data-ccc="VIEW">, that assets/cc-calls.js draws. The sidebar and top bar stay.
  * assets/cc-calls-icons.js is written from lucide-react in the Click-Chat app (same icons as the
    live app), so the pages carry only the icons they use.
  * Pages: calls log, live, queues, team, follow-up tickets, report, and the setup page
    (connection wizard, call cycle, extensions, sync & recordings, alerts, connection log, developer tools).
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LUCIDE = '/Applications/MAMP/htdocs/Click-Chat/node_modules/lucide-react/dist/esm/icons'

PAGES = {
    'telephony.html': ('calls', 'المكالمات · مركز الاتصال'),
    'telephony__live.html': ('live', 'مباشر · مركز الاتصال'),
    'telephony__queues.html': ('queues', 'الطوابير · مركز الاتصال'),
    'telephony__team.html': ('team', 'الموظفون · مركز الاتصال'),
    'telephony__tickets.html': ('tickets', 'المتابعة · مركز الاتصال'),
    'reports__calls.html': ('report', 'تقرير المكالمات · مركز الاتصال'),
    'telephony__center.html': ('setup', 'الإعداد والربط · مركز الاتصال'),
    'telephony__extensions.html': ('setup:extensions', 'ربط التحويلات · مركز الاتصال'),
    'telephony__dev.html': ('setup:dev', 'أدوات المطور · مركز الاتصال'),
}

ICONS = '''phone phone-incoming phone-outgoing phone-missed phone-call phone-off phone-forwarded voicemail
play pause message-circle ticket sticky-note user-plus user users pencil link unlink x check chevron-down
chevron-left chevron-right search download copy key-round plug-zap radio activity headset clock timer
triangle-alert circle-alert info settings sliders-horizontal refresh-cw trash-2 sparkles file-text list-checks
workflow calendar arrow-up arrow-down arrow-left ellipsis grid-3x3 delete mic server shield-check wifi wifi-off
building-2 hash bell mail printer circle-check circle-x hourglass zap bot repeat corner-down-left
chart-column eye coffee log-out plus minus arrow-right-left route moon sun lock audio-lines git-merge
volume-2 square-pen external-link funnel flag terminal undo-2 badge-check signal upload
megaphone tag star mic-off skip-forward list layout-grid arrow-up-down trending-up trending-down share-2'''.split()

HEAD = ('<!--ccc:head--><link rel="stylesheet" href="assets/cc-calls.css">'
        '<script src="assets/cc-calls-icons.js" defer></script>'
        '<script src="assets/cc-calls-data.js" defer></script>'
        '<script src="assets/cc-calls.js" defer></script>'
        '<script src="assets/cc-calls-report.js" defer></script>'
        '<script src="assets/cc-calls-setup.js" defer></script><!--/ccc:head-->')


def icon_nodes(name):
    src = open(os.path.join(LUCIDE, name + '.js'), encoding='utf-8').read()
    body = src[src.index('__iconNode = [') + len('__iconNode = '):src.index('];', src.index('__iconNode')) + 1]
    out = []
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', body, re.S):
        a = {k: v.strip('"') for k, v in re.findall(r'(\w+):\s*("[^"]*"|[\d.]+)', attrs) if k != 'key'}
        out.append([tag, a])
    if not out:
        raise SystemExit('build_calls: no nodes for icon ' + name)
    return out


def write_icons():
    data = {n: icon_nodes(n) for n in ICONS}
    path = os.path.join(ROOT, 'assets', 'cc-calls-icons.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('/* Lucide icons used by the contact center pages. Written by tools/build_calls.py: do not edit. */\n')
        f.write('window.CCC_ICONS=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')


def find_close(s, start, tag='div'):
    depth = 0
    for m in re.compile(r'<(/?)%s\b[^>]*>' % tag).finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    raise ValueError('unclosed ' + tag)


def build(page, view, title):
    path = os.path.join(ROOT, page)
    s = open(path, encoding='utf-8').read()
    mount = (f'<!--ccc:start--><div class="ccc" data-ccc="{view}">'
             '<noscript>هذه الصفحة تحتاج إلى تفعيل JavaScript.</noscript></div><!--ccc:end-->')
    if '<!--ccc:start-->' in s:
        s = re.sub(r'<!--ccc:start-->.*?<!--ccc:end-->', lambda m: mount, s, flags=re.S)
    else:
        at = s.find('<!--cct:end-->')
        if at == -1:
            raise SystemExit(f'build_calls: top bar marker not found in {page}')
        start = s.index('<div', at)
        s = s[:start] + mount + s[find_close(s, start):]
    s = re.sub(r'<!--ccc:head-->.*?<!--/ccc:head-->', '', s, flags=re.S)
    s = s.replace('</head>', HEAD + '</head>', 1)
    s = re.sub(r'<title inertia="">.*?</title>', f'<title inertia="">{title} - ClickChat</title>', s, count=1)
    open(path, 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    write_icons()
    for page, (view, title) in PAGES.items():
        build(page, view, title)
    print('build_calls:', ', '.join(PAGES))
