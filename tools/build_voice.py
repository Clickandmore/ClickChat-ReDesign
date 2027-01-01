"""Voice assistant: its settings page and the page a WhatsApp link opens.

Run from anywhere (safe to re-run), then run build_sidebar.py so the menu marks the new page:
    python3 -I tools/build_voice.py

  * ai__voice.html is made from the shell of settings__website-chat__sites.html; its <main> is one mount
    that assets/cc-voice-page.js draws.
  * voice-call.html stands alone: the customer opens it from a link, so it has no menu and no top bar.
"""
import hashlib
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ver(name):
    return f'assets/{name}?v=' + hashlib.md5(open(os.path.join(ROOT, 'assets', name), 'rb').read()).hexdigest()[:8]


def page():
    s = open(os.path.join(ROOT, 'settings__website-chat__sites.html'), encoding='utf-8').read()
    s = re.sub(r'<!--ccw:head-->.*?<!--/ccw:head-->', '', s, flags=re.S)
    s, n = re.subn(r'<main class="cw-app cw-shell[^"]*">.*?</main>',
                   '<main class="cw-app cw-shell ccw-main"><div class="ccw ccv" data-ccv><noscript>هذه الصفحة تحتاج إلى تفعيل JavaScript.</noscript></div></main>', s, count=1, flags=re.S)
    s, t = re.subn(r'<title inertia="">[^<]*</title>', '<title inertia="">المساعد الصوتي - ClickChat</title>', s, count=1)
    if n != 1 or t != 1:
        raise SystemExit('build_voice: <main> or <title> not found in the sites page')
    head = (f'<!--ccv:head--><link rel="stylesheet" href="{ver("cc-widget.css")}"><link rel="stylesheet" href="{ver("cc-voice.css")}"><link rel="stylesheet" href="{ver("cc-invite.css")}">'
            f'<script src="{ver("cc-voice.js")}" defer></script><script src="{ver("cc-ai.js")}" defer></script><script src="{ver("cc-voice-page.js")}" defer></script><!--/ccv:head-->')
    s = s.replace('</head>', head + '</head>', 1)
    open(os.path.join(ROOT, 'ai__voice.html'), 'w', encoding='utf-8').write(s)


def link():
    open(os.path.join(ROOT, 'voice-call.html'), 'w', encoding='utf-8').write(
        '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="robots" content="noindex">\n'
        f'<title>التحدث مع المساعد الصوتي</title>\n<link rel="stylesheet" href="{ver("cc-voice.css")}">\n'
        f'<script src="{ver("cc-voice.js")}" defer></script>\n<script src="{ver("cc-voice-link.js")}" defer></script>\n</head>\n'
        '<body class="vcp"><main><div class="vcp-b" style="flex:none"><b>كليك آند مور</b><span>صفحة تجريبية، لا يُفتح الميكروفون</span></div>'
        '<div data-call><noscript>هذه الصفحة تحتاج إلى تفعيل JavaScript.</noscript></div></main></body>\n</html>\n')


if __name__ == '__main__':
    page()
    link()
    print('build_voice: ai__voice.html, voice-call.html')
