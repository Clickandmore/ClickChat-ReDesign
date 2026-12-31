"""Website visitors + notification sounds redesign.

Run from anywhere (safe to re-run):
    python3 -I tools/build_visitors.py

  * website-visitors.html: the radar snapshot (fixed pixel positions) is replaced by a live stage
    drawn by assets/cc-visitors.js: rings by time on site, a live activity panel, and sounds.
    The visitors are read from the snapshot once and kept as JSON in the page.
  * settings__profile__sounds.html: loads assets/cc-sounds.js + cc-sounds-page.js, which redraw
    the per-event list with the new tone set (preview, picker, both tabs).
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIS = os.path.join(ROOT, 'website-visitors.html')
SND = os.path.join(ROOT, 'settings__profile__sounds.html')

V_HEAD = ('<!--ccv:head--><link rel="stylesheet" href="assets/cc-visitors.css">'
          '<script src="assets/cc-sounds.js" defer></script>'
          '<script src="assets/cc-visitors.js" defer></script><!--/ccv:head-->')
S_HEAD = ('<!--snd:head--><link rel="stylesheet" href="assets/cc-sounds.css">'
          '<script src="assets/cc-sounds.js" defer></script>'
          '<script src="assets/cc-sounds-page.js" defer></script><!--/snd:head-->')

RADAR_START = '<div class="relative flex min-h-0 flex-1 justify-center items-center overflow-hidden p-3">'
LEGEND_END = 'أقل من دقيقة</button></div>'

COUNTRIES = {'sa': 'السعودية', 'ae': 'الإمارات', 'eg': 'مصر', 'kw': 'الكويت', 'qa': 'قطر', 'bh': 'البحرين', 'jo': 'الأردن'}


def seconds(label):
    total = 0
    for n, unit in re.findall(r'(\d+)\s*([سدث])', label):
        total += int(n) * {'س': 3600, 'د': 60, 'ث': 1}[unit]
    return total


def snapshot_visitors(s):
    out = []
    for m in re.finditer(r'<button type="button" data-visitor="" title="([^"]*)"(.*?)</span></span></button>', s, re.S):
        b = m.group(2)
        flag = re.search(r'src="https://flagcdn.com/(\w+).svg"', b)
        t = re.search(r'tabular-nums">([^<]*)</span>', b).group(1)
        src = re.search(r'title="([^"]*)" aria-label="[^"]*" style="width: 14px; height: 14px; '
                        r'background: (rgb\([\d, ]+\)); color: (rgb\([\d, ]+\));[^"]*">(.*?)</span><span class="max-w', b, re.S)
        vid = re.search(r'max-w-\[90px\] truncate">([^<]*)', b).group(1)
        glyph = re.sub(r'\s(width|height)="\d+"', '', src.group(4))
        out.append({'id': vid, 'page': m.group(1), 'sec': seconds(t), 'src': src.group(1), 'bg': src.group(2),
                    'fg': src.group(3), 'glyph': glyph, 'ad': 'إعلان</span>' in b, 'cc': flag.group(1) if flag else 'sa'})
    if len(out) < 20:
        raise SystemExit(f'build_visitors: only {len(out)} visitors found in the radar snapshot')
    return out


def fill_to_46(vs):
    """The snapshot drew 26 visitors and a «+20» bubble: add the other 20 so the counts in the chips are real."""
    pool = {v['src']: v for v in vs}
    srcs = list(pool.values())
    pages = sorted({v['page'] for v in vs})
    times = [17 * 60 + 4, 21 * 60 + 40, 26 * 60 + 12, 33 * 60 + 8, 48 * 60 + 51,
             13 * 60 + 2, 11 * 60 + 37, 10 * 60 + 5, 7 * 60 + 48, 6 * 60 + 30, 5 * 60 + 12,
             4 * 60 + 58, 4 * 60 + 2, 2 * 60 + 49, 2 * 60 + 13, 1 * 60 + 41, 1 * 60 + 6,
             38, 29, 18]
    ads = [v for v in srcs if v['ad']]
    org = [v for v in srcs if not v['ad']]
    ccs = ['sa', 'sa', 'sa', 'kw', 'sa', 'qa', 'sa', 'ae', 'sa', 'bh', 'sa', 'jo', 'sa', 'eg', 'sa', 'sa', 'kw', 'sa', 'ae', 'sa']
    extra = []
    for i, sec in enumerate(times):
        base = ads[i % len(ads)] if i % 2 == 0 and len([e for e in extra if e['ad']]) < 9 else org[i % len(org)]
        extra.append({**base, 'id': str(310000 + (i * 48271) % 689999), 'page': pages[(i * 5) % len(pages)],
                      'sec': sec, 'cc': ccs[i]})
    return vs + extra


def enrich(vs):
    vs = sorted(vs, key=lambda v: -v['sec'])
    for i, v in enumerate(vs):
        v['country'] = COUNTRIES.get(v['cc'], v['cc'].upper())
        v['pages'] = 1 + (int(v['id']) % 7) + v['sec'] // 400
        v['back'] = i % 3 == 1                         # 16 returning visitors
        v['chat'] = i in (0, 3, 9, 14)                 # 4 in a conversation
    return vs


def stage(vs):
    data = json.dumps(vs, ensure_ascii=False).replace('</', '<\\/')
    # Country outlines (Natural Earth 1:110m, public domain) projected for the region; see tools/gulf-map.json.
    geo = open(os.path.join(ROOT, 'tools', 'gulf-map.json'), encoding='utf-8').read().strip().replace('</', '<\\/')
    return ('<!--ccv:stage--><div class="ccv" data-ccv>'
            '<section class="ccv-stage" aria-label="رادار الزوار">'
            '<div class="ccv-views" role="tablist" aria-label="طريقة العرض">'
            '<button type="button" role="tab" data-view="radar" aria-selected="true">رادار</button>'
            '<button type="button" role="tab" data-view="map" aria-selected="false">الخريطة</button>'
            '<button type="button" role="tab" data-view="list" aria-selected="false">قائمة</button>'
            '<button type="button" role="tab" data-view="kanban" aria-selected="false">أعمدة</button></div>'
            '<div class="ccv-glance" data-ccv-glance aria-label="لمحة سريعة"></div>'
            '<div class="ccv-radar" data-ccv-radar></div>'
            '<div class="ccv-map" data-ccv-map hidden></div>'
            '<div class="ccv-alt" data-ccv-alt hidden></div>'
            '<div class="ccv-legend" data-ccv-legend></div>'
            '</section>'
            '<aside class="ccv-side" data-ccv-side aria-label="النشاط المباشر"></aside>'
            f'<script type="application/json" id="ccv-data">{data}</script>'
            f'<script type="application/json" id="ccv-geo">{geo}</script>'
            '</div><!--/ccv:stage-->')


def svg(paths, cls='ccv-i'):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" class="{cls}" aria-hidden="true">{paths}</svg>')


GLOBE = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'
VOL = '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>'
PANEL = '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>'
MORE = '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'
PLUS = '<path d="M12 5v14"/><path d="M5 12h14"/>'
CODE = '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'
BELL = '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'
MUSIC = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'
SITES = '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>'
RADAR = '<circle cx="12" cy="12" r="2"/><path d="M4.93 19.07a10 10 0 0 1 0-14.14"/><path d="M7.76 16.24a6 6 0 0 1 0-8.49"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
MAPPIN = '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'
LIST = '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>'
COLUMNS = '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>'
SLIDERS = '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>'
ZAP = '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>'
INFO = '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'

FILTERS = [('all', 'الكل'), ('new', 'زوار جدد'), ('back', 'عائدون'), ('ad', 'زوار من حملات'), ('chat', 'في محادثة')]


def bar():
    chips = ''.join(f'<button type="button" role="tab" data-filter="{k}" aria-selected="{str(k == "all").lower()}">{t}<span data-count="{k}">0</span></button>'
                    for k, t in FILTERS)
    menu = (
        '<div class="ccv-menu" role="menu" hidden>'
        '<p>على الرادار</p>'
        '<label role="menuitemcheckbox"><input type="checkbox" data-ccv-opt="time" checked><span>إظهار مدة الزيارة</span></label>'
        '<label role="menuitemcheckbox"><input type="checkbox" data-ccv-opt="flag" checked><span>إظهار علم الدولة</span></label>'
        '<label role="menuitemcheckbox"><input type="checkbox" data-ccv-opt="sweep" checked><span>حركة المسح في الرادار</span></label>'
        '<hr><p>طريقة العرض</p>'
        + ''.join(f'<button type="button" class="ccv-mi" role="menuitemradio" aria-checked="false" data-ccv-view="{k}">{svg(ic)}{t}</button>'
                  for k, t, ic in [('radar', 'رادار', RADAR), ('map', 'الخريطة', MAPPIN), ('list', 'قائمة', LIST), ('kanban', 'أعمدة', COLUMNS)]) +
        f'<button type="button" class="ccv-mi" role="menuitem" data-ccv-sort>{svg(SLIDERS)}حدد طريقة عرض</button>'
        '<hr>'
        f'<a role="menuitem" href="settings__website-chat__sites.html">{svg(CODE)}المواقع وكود التتبع</a>'
        f'<a role="menuitem" href="settings__automation__triggers.html">{svg(ZAP)}المشغّلات</a>'
        f'<a role="menuitem" href="settings__profile__sounds.html">{svg(VOL)}أصوات التنبيهات</a>'
        '<hr>'
        f'<p class="ccv-menu-note">{svg(INFO)}<span>يُحسب الزائر متصلاً ما دامت الصفحة مفتوحة عنده. الدائرة المحددة بإطار تتصفح الآن، والباهتة خاملة: بلا حركة لدقيقة ونصف أو الصفحة خلف نافذة أخرى. ويغادر عند إغلاق الصفحة أو بعد 3 دقائق بلا إشارة منها.</span></p>'
        '</div>'
    )
    return (
        '<!--ccv:bar--><div class="ccv-bar">'
        f'<div class="ccv-bar-s"><h1>{svg(GLOBE)}زوار الموقع</h1>'
        '<span class="ccv-livepill" title="متصلون الآن"><i></i><b data-ccv-online>0</b>متصل الآن<span class="ccv-states" data-ccv-states></span></span>'
        '<div class="ccv-seg" role="tablist" aria-label="طريقة العرض">'
        '<button type="button" role="tab" aria-selected="true">عرض مباشر</button>'
        '<a role="tab" aria-selected="false" href="reports__visitors.html">كل الزوار</a></div></div>'
        f'<div class="ccv-filters" role="tablist" aria-label="الشرائح">{chips}</div>'
        '<div class="ccv-bar-e">'
        f'<a class="ccv-demo" href="settings__website-chat__sites.html" title="لم يُثبَّت كود التتبع بعد، والزوار المعروضون بيانات تجريبية. ثبّت الكود لعرض زوارك الفعليين.">{svg(CODE)}بيانات تجريبية · ثبّت كود التتبع</a>'
        f'<button type="button" class="ccv-ib" aria-pressed="true" aria-label="صوت وصول زائر" title="إيقاف التنبيهات الصوتية">{svg(VOL)}</button>'
        f'<button type="button" class="ccv-ib" data-ccv-panel aria-pressed="false" title="لوحة النشاط المباشر" aria-label="لوحة النشاط المباشر">{svg(PANEL)}<span class="ccv-ib-dot" hidden></span></button>'
        f'<div class="ccv-more"><button type="button" class="ccv-ib" aria-haspopup="menu" aria-expanded="false" title="خيارات" aria-label="خيارات">{svg(MORE)}</button>{menu}</div>'
        '</div></div><!--/ccv:bar-->'
    )


INNER = '<div class="flex min-h-0 flex-1 flex-col bg-white dark:bg-neutral-950">'


def put_bar(s):
    if '<!--ccv:bar-->' in s:
        return re.sub(r'<!--ccv:bar-->.*?<!--/ccv:bar-->', lambda m: bar(), s, flags=re.S)
    a = s.find('<div class="ccv-page')
    a = s.find('>', a) + 1
    b = s.find('<!--ccv:stage-->', a)
    if a <= 0 or b < 0 or INNER not in s[a:b]:
        raise SystemExit('build_visitors: header rows not found')
    return s[:a] + bar() + INNER + s[b:]


def build_visitors():
    s = open(VIS, encoding='utf-8').read()
    if '<!--ccv:stage-->' in s:
        vs = json.loads(re.search(r'<script type="application/json" id="ccv-data">(.*?)</script>', s, re.S).group(1).replace('<\\/', '</'))
        s = re.sub(r'<!--ccv:stage-->.*?<!--/ccv:stage-->', lambda m: stage(vs), s, flags=re.S)
    else:
        a = s.find(RADAR_START)
        b = s.find(LEGEND_END, a)
        if a < 0 or b < 0:
            raise SystemExit('build_visitors: radar block not found')
        vs = enrich(fill_to_46(snapshot_visitors(s[a:b])))
        s = s[:a] + stage(vs) + s[b + len(LEGEND_END):]
    if 'ccv-page' not in s:
        marker = '<div class="flex min-h-0 flex-1 flex-col bg-white dark:bg-neutral-950"><div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-6">'
        if marker not in s:
            raise SystemExit('build_visitors: page wrapper not found')
        s = s.replace(marker, marker.replace('class="flex min-h-0', 'class="ccv-page flex min-h-0', 1), 1)
    s = put_bar(s)
    s = re.sub(r'<!--ccv:head-->.*?<!--/ccv:head-->', '', s, flags=re.S)
    s = s.replace('</head>', V_HEAD + '</head>', 1)
    open(VIS, 'w', encoding='utf-8').write(s)
    return len(vs)


def build_sounds():
    s = open(SND, encoding='utf-8').read()
    s = re.sub(r'<!--snd:head-->.*?<!--/snd:head-->', '', s, flags=re.S)
    s = s.replace('</head>', S_HEAD + '</head>', 1)
    s = s.replace('<div class="ccs-page min-w-0', '<div class="min-w-0', 1)  # old name, clashed with the sidebar's ccs-*
    if 'snd-page' not in s:
        s = s.replace('<div class="min-w-0 space-y-5 max-w-5xl">', '<div class="snd-page min-w-0 space-y-5 max-w-5xl">', 1)
    open(SND, 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    n = build_visitors()
    build_sounds()
    print(f'ok: website-visitors.html ({n} visitors), settings__profile__sounds.html')
