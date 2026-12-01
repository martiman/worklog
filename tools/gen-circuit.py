#!/usr/bin/env python3
"""Generate the circuit-board background (chips, pins, traces, vias) as inline SVG for public/index.html."""
import random, re, sys

random.seed(20260)
W, H, G = 1600, 1000, 20
DIRS = [(1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)]
occ = set()
paths, vias, chips, dots = [], [], [], []

def cell(x, y): return (round(x / G), round(y / G))
def free(x, y): return 0 < x < W and 0 < y < H and cell(x, y) not in occ

def walk(x, y, d, steps):
    pts = [(x, y)]
    for _ in range(steps):
        # prefer keeping direction, sometimes turn 45 degrees
        if random.random() < 0.38:
            i = DIRS.index(d); d = DIRS[(i + random.choice([-1, 1])) % 8] if d in DIRS else d
            # keep traces mostly orthogonal: allow diagonals only as short connectors
        run = random.randint(1, 4)
        for _ in range(run):
            nx, ny = x + d[0] * G, y + d[1] * G
            if not free(nx, ny): break
            occ.add(cell(nx, ny)); x, y = nx, ny
        if (x, y) != pts[-1]: pts.append((x, y))
        else: break
    return pts

def add_trace(pts):
    if len(pts) < 2: return
    paths.append('M' + ' L'.join(f'{x} {y}' for x, y in pts))
    ex, ey = pts[-1]
    (vias if random.random() < .65 else dots).append((ex, ey))

# chips with pins and traces
placed = []
for _ in range(9):
    for _try in range(40):
        w, h = random.choice([(100, 70), (120, 80), (80, 80), (140, 60), (90, 110)])
        x, y = random.randrange(60, W - 200, G), random.randrange(60, H - 160, G)
        if all(abs(x - px) > pw + 80 or abs(y - py) > ph + 80 for px, py, pw, ph in placed):
            placed.append((x, y, w, h)); break
    else: continue
    chips.append((x, y, w, h))
    for xx in range(x - 20, x + w + 21, G):
        for yy in range(y - 20, y + h + 21, G): occ.add(cell(xx, yy))
    # pins on four sides
    for px in range(x + 20, x + w - 10, 20):
        for side in (0, 1):
            sy = y - 14 if side == 0 else y + h + 14
            d = (0, -1) if side == 0 else (0, 1)
            if random.random() < .7:
                paths.append(f'M{px} {y if side == 0 else y + h} L{px} {sy}')
                add_trace(walk(px, sy, d, random.randint(2, 7)))
    for py_ in range(y + 20, y + h - 10, 20):
        for side in (0, 1):
            sx = x - 14 if side == 0 else x + w + 14
            d = (-1, 0) if side == 0 else (1, 0)
            if random.random() < .7:
                paths.append(f'M{x if side == 0 else x + w} {py_} L{sx} {py_}')
                add_trace(walk(sx, py_, d, random.randint(2, 7)))

# free-standing traces
for _ in range(60):
    x, y = random.randrange(40, W - 40, G), random.randrange(40, H - 40, G)
    if free(x, y):
        occ.add(cell(x, y)); add_trace(walk(x, y, random.choice(DIRS[:4]), random.randint(3, 9)))

svg = ['<svg class="bg-circuit" viewBox="0 0 %d %d" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' % (W, H),
       '<g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">',
       f'<path d="{" ".join(paths)}"/>']
for x, y, w, h in chips:
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4"/><rect x="{x + 10}" y="{y + 10}" width="{w - 20}" height="{h - 20}" rx="2" stroke-width=".8"/><circle cx="{x + 18}" cy="{y + 18}" r="3" stroke-width=".8"/>')
for x, y in vias: svg.append(f'<circle cx="{x}" cy="{y}" r="4.5"/>')
svg.append('</g><g fill="currentColor">' + ''.join(f'<circle cx="{x}" cy="{y}" r="2.6"/>' for x, y in dots) + '</g></svg>')
markup = '\n'.join(svg)

target = sys.argv[1]
html = open(target, encoding='utf-8').read()
html = re.sub(r'<svg class="bg-circuit".*?</svg>', lambda m: markup, html, flags=re.S) if 'class="bg-circuit"' in html else html.replace('<div id="app"></div>', markup + '\n  <div id="app"></div>')
open(target, 'w', encoding='utf-8').write(html)
print(len(markup), 'bytes of circuit svg;', len(chips), 'chips,', len(paths), 'segments')
