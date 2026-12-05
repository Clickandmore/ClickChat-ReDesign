"""Builds tools/gulf-map.json, the map behind the visitors «الخريطة» view.

Source data (public domain, Natural Earth), downloaded once:
    B=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
    curl -O $B/ne_50m_admin_0_countries.geojson
    curl -O $B/ne_10m_admin_1_states_provinces.geojson
Then:
    python3 -I tools/make_gulf_map.py <countries.geojson> <provinces.geojson>
    python3 -I tools/build_visitors.py

Projection: equirectangular around 24°N (x = (lon-28)·k·cos24°, y = (33-lat)·k); the inverse is in
cc-visitors.js so the map can show the coordinates under the cursor. Outlines are simplified
(Douglas-Peucker, 0.25 units ≈ 1.4 km) to keep the page light.
"""
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LON0, LON1, LAT0, LAT1 = 28.0, 60.0, 12.0, 33.0
K = 20.0
C = math.cos(math.radians(24))
TOL = 0.25

COUNTRIES = {'SAU': 'السعودية', 'ARE': 'الإمارات', 'QAT': 'قطر', 'KWT': 'الكويت', 'BHR': 'البحرين', 'OMN': 'عُمان',
             'YEM': 'اليمن', 'JOR': 'الأردن', 'IRQ': 'العراق', 'EGY': 'مصر', 'IRN': 'إيران', 'SDN': 'السودان',
             'ERI': 'إريتريا', 'ISR': '', 'PSX': '', 'SYR': 'سوريا', 'DJI': '', 'ETH': '', 'LBN': ''}
LABELS = {'SAU': (44.5, 23.2), 'EGY': (30.0, 26.5), 'IRQ': (43.5, 32.2), 'IRN': (56.5, 30.5), 'OMN': (56.5, 20.5),
          'YEM': (47.5, 15.6), 'SDN': (31.0, 17.5), 'JOR': (36.6, 30.6), 'ARE': (54.2, 23.4), 'QAT': (51.2, 24.95),
          'KWT': (47.6, 29.9)}
# Cities that visitors come from (positions of the bubbles).
CITIES = {'الرياض': (46.68, 24.71), 'جدة': (39.19, 21.49), 'الدمام': (50.10, 26.43), 'مكة المكرمة': (39.86, 21.39),
          'المدينة المنورة': (39.61, 24.47), 'الخبر': (50.21, 26.28), 'دبي': (55.27, 25.20), 'أبوظبي': (54.38, 24.45),
          'الشارقة': (55.42, 25.35), 'القاهرة': (31.24, 30.04), 'الإسكندرية': (29.92, 31.20), 'مدينة الكويت': (47.98, 29.37),
          'الدوحة': (51.53, 25.29), 'المنامة': (50.59, 26.23), 'عمّان': (35.93, 31.95)}
# Reference cities, shown only when zoomed in.
REFS = {'تبوك': (36.57, 28.38), 'حائل': (41.69, 27.52), 'بريدة': (43.97, 26.33), 'الطائف': (40.42, 21.27),
        'أبها': (42.50, 18.22), 'جازان': (42.55, 16.89), 'نجران': (44.13, 17.49), 'الجبيل': (49.66, 27.01),
        'الأحساء': (49.59, 25.38), 'ينبع': (38.06, 24.09), 'الباحة': (41.47, 20.01), 'سكاكا': (40.21, 29.97),
        'عرعر': (41.04, 30.98), 'العلا': (37.92, 26.61), 'مسقط': (58.41, 23.59), 'العين': (55.74, 24.21),
        'حفر الباطن': (45.97, 28.43), 'الخرج': (47.33, 24.15)}


def P(lon, lat):
    return ((lon - LON0) * K * C, (LAT1 - lat) * K)


def simplify(pts, tol):
    if len(pts) < 4:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]
        bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy)
        best, idx = 0, None
        for i in range(a + 1, b):
            px, py = pts[i]
            # closed rings start and end on the same point: measure from that point instead of a line
            d = abs(dy * px - dx * py + bx * ay - by * ax) / norm if norm > 1e-6 else math.hypot(px - ax, py - ay)
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def inside(ring):
    return any(LON0 - 6 <= lon <= LON1 + 6 and LAT0 - 6 <= lat <= LAT1 + 6 for lon, lat in ring)


def path(geom):
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    out = []
    for poly in polys:
        ring = poly[0]
        if not inside(ring):
            continue
        pts = simplify([P(*pt[:2]) for pt in ring], TOL)
        if len(pts) < 3:
            continue
        out.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
    return ''.join(out)


def main(countries_file, provinces_file):
    out = {'w': round((LON1 - LON0) * K * C, 1), 'h': round((LAT1 - LAT0) * K, 1),
           'proj': {'lon0': LON0, 'lat1': LAT1, 'k': K, 'c': round(C, 6)},
           'countries': [], 'provinces': [], 'cities': {}, 'refs': []}
    for f in json.load(open(countries_file, encoding='utf-8'))['features']:
        p = f['properties']
        code = p.get('ADM0_A3') or p.get('adm0_a3')
        if code not in COUNTRIES:
            continue
        item = {'id': code, 'name': COUNTRIES[code], 'd': path(f['geometry'])}
        if code in LABELS:
            item['lx'], item['ly'] = (round(v, 1) for v in P(*LABELS[code]))
        out['countries'].append(item)
    for f in json.load(open(provinces_file, encoding='utf-8'))['features']:
        p = f['properties']
        if p.get('adm0_a3') != 'SAU':
            continue
        name = p.get('name_ar') or p.get('name')
        lx, ly = P(p['longitude'], p['latitude'])
        out['provinces'].append({'name': name, 'd': path(f['geometry']), 'lx': round(lx, 1), 'ly': round(ly, 1)})
    for name, (lon, lat) in CITIES.items():
        out['cities'][name] = [round(v, 1) for v in P(lon, lat)] + [lat, lon]
    for name, (lon, lat) in REFS.items():
        x, y = P(lon, lat)
        out['refs'].append([name, round(x, 1), round(y, 1)])
    dest = os.path.join(ROOT, 'tools', 'gulf-map.json')
    json.dump(out, open(dest, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"ok: {dest} ({os.path.getsize(dest) // 1024} KB, {len(out['countries'])} countries, {len(out['provinces'])} provinces)")


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
