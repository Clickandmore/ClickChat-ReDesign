"""AI pages: overview (ai.html), providers (ai__providers.html) and the chat assistant (ai__chat.html).

Run from anywhere (safe to re-run), then run build_sidebar.py so the menu marks the new page:
    python3 -I tools/build_ai.py

  * ai.html and ai__providers.html keep their shell; their <main> becomes one mount drawn by assets/cc-ai-links.js.
  * ai__chat.html is made from the shell of settings__website-chat__sites.html and drawn by assets/cc-ai-chat.js.
"""
import hashlib
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ver(name):
    return f'assets/{name}?v=' + hashlib.md5(open(os.path.join(ROOT, 'assets', name), 'rb').read()).hexdigest()[:8]


def build(src, out, kind, title, script, cls=''):
    s = open(os.path.join(ROOT, src), encoding='utf-8').read()
    s = re.sub(r'<!--(ccw|cca):head-->.*?<!--/\1:head-->', '', s, flags=re.S)
    mount = (f'<main class="cw-app cw-shell ccw-main"><div class="ccw ccv cca{cls}" data-cca="{kind}">'
             '<noscript>هذه الصفحة تحتاج إلى تفعيل JavaScript.</noscript></div></main>')
    s, n = re.subn(r'<main class="cw-app cw-shell[^"]*">.*?</main>', lambda m: mount, s, count=1, flags=re.S)
    s, t = re.subn(r'<title inertia="">[^<]*</title>', f'<title inertia="">{title} - ClickChat</title>', s, count=1)
    if n != 1 or t != 1:
        raise SystemExit(f'build_ai: <main> or <title> not found in {src}')
    css = ''.join(f'<link rel="stylesheet" href="{ver(c)}">' for c in ('cc-widget.css', 'cc-voice.css', 'cc-invite.css', 'cc-ai.css'))
    js = ''.join(f'<script src="{ver(j)}" defer></script>' for j in ('cc-voice.js', 'cc-ai.js', script))
    s = s.replace('</head>', f'<!--cca:head-->{css}{js}<!--/cca:head--></head>', 1)
    open(os.path.join(ROOT, out), 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    build('ai.html', 'ai.html', 'overview', 'الذكاء الاصطناعي', 'cc-ai-links.js')
    build('ai__providers.html', 'ai__providers.html', 'providers', 'مزوّدو الذكاء الاصطناعي', 'cc-ai-links.js', ' cca-narrow')
    build('settings__website-chat__sites.html', 'ai__chat.html', 'chat', 'مساعد الدردشة', 'cc-ai-chat.js')
    print('build_ai: ai.html, ai__providers.html, ai__chat.html')
