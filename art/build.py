"""Paints the first level's pictures: python art/build.py [name ...]

Names: map, battle-road, battle-camp, soldier, army, above, props, ui, mage. No name paints everything.
The map is painted from src/data/level1.json, which the game also reads for walls, so the two always agree.
Only the mage comes from Keaton's drawing. Everything painted here is stand-in art.
Needs numpy, pillow and opencv-python-headless.
"""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import scenery
from paint import Shape as S, curve, ellipse, paint, rect, star
from scenery import castle, cloud, land, tree, tuft

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/art'
LEVEL = json.loads((ROOT / 'src/data/level1.json').read_text())
TILE = 900
GLOW = '#8fd05a'


# ---------- packing
def crop(im, ox=0, oy=0):
    ys, xs = np.where(im[..., 3] > 6)
    a, b, c, d = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return im[a:b, c:d], int(c - ox), int(a - oy)


def sheet(name, parts):
    """Packs cutouts into one picture. Each frame is x, y, w, h, then its offset from the drawing's origin."""
    frames, placed, x, y, row = {}, [], 0, 0, 0
    W = max(1600, *(im.shape[1] for im, _, _ in parts.values()))
    for key, (im, ox, oy) in sorted(parts.items(), key=lambda q: -q[1][0].shape[0]):
        h, w = im.shape[:2]
        if x + w > W:
            x, y, row = 0, y + row + 4, 0
        frames[key] = [x, y, w, h, ox, oy]
        placed.append((im, x, y))
        x, row = x + w + 4, max(row, h)
    big = np.zeros((y + row, W, 4), np.uint8)
    for im, px, py in placed:
        big[py:py + im.shape[0], px:px + im.shape[1]] = im
    Image.fromarray(big).save(OUT / f'{name}.webp', quality=86)
    return frames


def sheets(name, drawings, size, origin=(0, 0), boils=3, **k):
    parts = {key: [crop(im, *origin) for im in paint(shapes, *size, boils=boils, **k)] for key, shapes in drawings.items()}
    return {f'{name}{b}': sheet(f'{name}{b}', {key: v[b] for key, v in parts.items()}) for b in range(boils)}


# ---------- the walking view
def flat(*a, **k):
    return S(*a, **{'kind': 'flat', 'shade': 0, **k})


def leafy(x, y, r, a='#4f8a58', b='#6ba869'):
    t, t2 = np.arange(18) * np.pi / 9 + x, np.arange(14) * np.pi / 7 + y
    q, q2 = r * np.where(np.arange(18) % 2, 1.05, .9), r * np.where(np.arange(14) % 2, .6, .5)
    return [S(curve(np.c_[x + q * np.cos(t), y + q * np.sin(t)], n=6), a, shade=.6),
            S(curve(np.c_[x - r * .12 + q2 * np.cos(t2), y - r * .14 + q2 * np.sin(t2)], n=6), b, shade=.4, ink=.6)]


def rock(x, y, r):
    return S(curve([(x - r, y + r * .3), (x - r * .6, y - r * .6), (x + r * .3, y - r * .8), (x + r, y), (x + r * .6, y + r * .7), (x - r * .4, y + r * .75)]), '#a9a7ab', shade=.6, ink=.8)


def cone(x, y, r, c):
    return [S(ellipse(x, y, r, r), c, shade=.9)] + [flat([(x, y), (x + r * .96 * np.cos(t), y + r * .96 * np.sin(t))], '#3b3050', line=3, ink=0) for t in np.arange(8) * np.pi / 4]


def fort(x, y, k):
    wall, roof = '#b3a6ca', '#7a6aa0'
    o = [S(rect(x - 190 * k, y - 160 * k, 380 * k, 320 * k), wall, shade=.3), S(rect(x - 150 * k, y - 120 * k, 300 * k, 240 * k), '#d9cbb4', shade=.1, ink=.8), S(rect(x - 85 * k, y - 85 * k, 170 * k, 150 * k), wall, shade=.4)]
    for dx, dy, r in [(-180, -150, 62), (180, -150, 62), (-180, 150, 62), (180, 150, 62), (0, -10, 78)]:
        o += cone(x + dx * k, y + dy * k, r * k, roof)
    return o + [S([(x, y - 10 * k), (x + 60 * k, y - 40 * k), (x + 46 * k, y + 2 * k)], '#d8565a', shade=.2, ink=.7)]


def roof(x, y, w, h, c):
    lines = [flat([(x + 8, y + h * f), (x + w - 8, y + h * f)], '#4a3a3a', line=2, ink=0) for f in (.17, .34, .67, .84)]
    return [S(rect(x, y, w, h / 2), c, shade=.2), flat(rect(x, y + h / 2, w, h / 2), c)] + lines + [S(rect(x + w * .68, y + h * .14, w * .14, h * .2), '#a9a7ab', shade=.3, ink=.7)]


def flower(x, y, i):
    t = np.arange(10) * np.pi / 5
    q = np.where(np.arange(10) % 2, 9, 20)
    return [flat(curve(np.c_[x + q * np.cos(t), y + q * np.sin(t)], n=5), ['#f4a7b0', '#f7e48f', '#cfe0f5'][i % 3], ink=.5), flat(ellipse(x, y, 6, 6), '#c9803e', ink=0)]


def level_map():
    L, W, H = LEVEL, LEVEL['width'], LEVEL['height']
    rng = np.random.RandomState(4)
    road = curve(L['road'], False, 16)
    out = [flat(rect(-40, -40, W + 80, H + 80), '#9cc78c', ink=0)]
    out += [flat(curve([(W + 80, -60), (4240, -60), (4080, 260), (4170, 620), (4060, 960), (4180, 1330), (4090, 1600), (4200, H + 60), (W + 80, H + 60)]), '#8fa585', ink=.7)]
    out += [flat(curve([(W + 80, 200), (5290, 420), (5170, 640), (5210, 940), (5120, 1230), (5260, 1500), (W + 80, 1640)]), '#7f9f72', ink=.7)]
    for x, y, a, b in L['ponds']:
        t = np.linspace(0, 2 * np.pi, 10, endpoint=False)
        out += [flat(curve(np.c_[a * (1 + .1 * np.sin(t * 3)) * np.cos(t) + x, b * np.sin(t) + y]), '#74aecb', ink=.8)]
        out += [flat(curve([(x + d - 38, y + e), (x + d, y + e - 10), (x + d + 38, y + e)], False), '#b9dcea', line=7, ink=0) for d, e in [(-a * .4, -10), (a * .3, b * .3)]]
    rv = L['river']
    ys = np.arange(-60, H + 121, 180)
    left = [(rv['x'] + 14 * np.sin(y / 130), y) for y in ys]
    right = [(rv['x'] + rv['width'] + 14 * np.sin(y / 130 + 1), y) for y in ys]
    out += [flat(np.r_[curve(left, False), curve(right[::-1], False)], '#74aecb', ink=.9)]
    out += [flat(curve([(rv['x'] + 50 + (i % 2) * 60, y), (rv['x'] + 62 + (i % 2) * 60, y + 30), (rv['x'] + 48 + (i % 2) * 60, y + 62)], False), '#b9dcea', line=7, ink=0) for i, y in enumerate(range(30, H, 115))]
    out += [flat(road, '#dcc593', line=L['roadWidth'], ink=.7)]
    out += [flat(rect(1590, 700, 220, 150), '#dcc593', ink=0)]
    out += [flat([(x, 690), (x, 818)], '#2f2733', line=4, ink=0) for x in (1590, 1810)]
    by, bh = rv['bridgeY'], rv['bridgeHeight']
    out += [S(rect(rv['x'] - 28, by - bh / 2, rv['width'] + 56, bh), '#a87a56', shade=.15)]
    out += [flat([(x, by - bh / 2 + 4), (x, by + bh / 2 - 4)], '#6b4836', line=4, ink=0) for x in range(rv['x'] - 2, rv['x'] + rv['width'] + 28, 27)]
    out += [S(rect(rv['x'] - 40, y - 9, rv['width'] + 80, 18), '#7d5b43', shade=.5) for y in (by - bh / 2, by + bh / 2)]

    def busy(x, y, pad):
        if np.hypot(*(road - [x, y]).T).min() < L['roadWidth'] / 2 + pad or rv['x'] - pad < x < rv['x'] + rv['width'] + pad:
            return True
        if any(abs(x - q[0]) < q[2] + pad and abs(y - q[1]) < q[3] + pad for q in L['ponds']):
            return True
        return any(q[0] - pad < x < q[0] + q[2] + pad and q[1] - pad < y < q[1] + q[3] + pad for q in L['houses']) or (1560 < x < 1840 and 560 < y < 880)

    for i in range(300):
        x, y = rng.randint(40, W - 40), rng.randint(200, H - 200)
        if not busy(x, y, 28):
            if i % 4 == 0 and x < 4050:
                out += flower(x, y, i // 4)
            else:
                out.append(flat([(x - 15, y + 4), (x - 11, y - 12), (x - 5, y), (x, y - 19), (x + 5, y), (x + 12, y - 12), (x + 15, y + 4)], '#7fb077' if x < 4100 else '#74906c', ink=.35))
    c = L['castle']
    out += fort(c['x'], c['y'], c['size'])
    for h in L['houses']:
        out += roof(*h)
    x, y, r = L['well']
    out += [S(ellipse(x, y, r, r), '#b9b2bd', shade=.6), flat(ellipse(x, y, r * .66, r * .66), '#3f6f94', ink=.8), S(rect(x - r - 8, y - 9, r * 2 + 16, 18), '#7d5b43', shade=.4), S(ellipse(x + 6, y, 17, 17), '#a87a56', shade=.5, ink=.7)]
    x, y, w, h = L['stall']
    out += [S(rect(x - w / 2 + 14, y + h / 2 - 6, w - 28, 34), '#a87a56', shade=.3)]
    out += [S(ellipse(x - 92 + i * 37, y + h / 2 + 12, 13, 12), q, shade=.4, ink=.6) for i, q in enumerate(['#c9474d', '#ecc94f', '#7d5fa0', '#c9474d', '#8fc08d', '#ecc94f'])]
    n = 8
    out += [S([(x - w / 2 + i * w / n, y - h / 2), (x - w / 2 + (i + 1) * w / n, y - h / 2), (x - w / 2 + (i + 1) * w / n, y + h / 2 - 10), (x - w / 2 + (i + .5) * w / n, y + h / 2 + 8), (x - w / 2 + i * w / n, y + h / 2 - 10)], ['#c9474d', '#f6efdc'][i % 2], shade=.25, ink=.8) for i in range(n)]
    for x, y, r in L['tents']:
        q = [(x + r * np.cos(a), y + r * np.sin(a)) for a in np.arange(6) * np.pi / 3 + .3]
        out += [S(q, '#6d5688', shade=.7)] + [flat([(x, y), p], '#352a45', line=4, ink=0) for p in q] + [S(ellipse(x, y, 13, 13), GLOW, shade=.3, ink=.7)]
    x, y, r = L['fire'][0], L['fire'][1] - 190, L['fire'][2]
    out += [S(ellipse(x + r * np.cos(a), y + r * np.sin(a), 15, 13), '#a9a7ab', shade=.5, ink=.7) for a in np.arange(8) * np.pi / 4]
    out += [flat(curve(np.c_[x + np.where(np.arange(12) % 2, 26, 14) * np.cos(np.arange(12) * np.pi / 6), y + np.where(np.arange(12) % 2, 26, 14) * np.sin(np.arange(12) * np.pi / 6)], n=4), '#f2a03c', ink=.5), flat(ellipse(x, y, 9, 9), '#fbe58a', ink=0)]
    out += [rock(*r) for r in L['rocks']]
    b = L['border']
    for i, x in enumerate(range(40, W + 60, b['every'])):
        dull = x > 4120
        for y in (b['top'], b['bottom']):
            if not rv['x'] - 90 < x < rv['x'] + rv['width'] + 90:
                out += leafy(x, y + (i % 3 - 1) * 14, b['radius'] - i % 2 * 9, *(('#55705a', '#769170') if dull else ()))
    for x, y, r in L['trees']:
        out += leafy(x, y, r, *(('#55705a', '#769170') if x > 4120 else ()))
    im = paint(out, W, H, 'paper', ink=6, seed=2)[0][..., :3]
    n = 0
    for y in range(0, H, TILE):
        for x in range(0, W, TILE):
            Image.fromarray(im[y:y + TILE, x:x + TILE]).save(OUT / f'map-{x // TILE}-{y // TILE}.webp', quality=84)
            n += 1
    return {}


def above():
    """People and things seen from above, facing up, centred on 400, 400. Same scale as the mage's walking parts."""
    c = 400
    A = lambda p: np.asarray(p, float) + c
    hand = lambda x, y, col: S(A(ellipse(x, y, 26, 26)), col, shade=.4, ink=.8)

    def body(shirt, skin):
        return [S(A(ellipse(0, 10, 172, 74)), shirt, shade=.8), hand(-150, -46, skin), hand(150, -46, skin)]

    def helmet(x, y, r, plume=True, trim='#5d4a78'):
        o = [S(A(ellipse(x, y, r, r)), '#4a3a63', shade=.95), S(A(curve([(x - r * .92, y - r * .3), (x, y - r * .62), (x + r * .92, y - r * .3)], False)), trim, line=r * .16, shade=.3, ink=.6)]
        return o + ([S(A(curve([(x - r * .16, y + r * .95), (x - r * .22, y), (x, y - r * .72), (x + r * .22, y), (x + r * .16, y + r * .95), (x, y + r * 1.12)])), GLOW, shade=.6, ink=.8)] if plume else [])

    def spear(x, y0, y1):
        return [S(A([(x - 8, y0), (x + 8, y0), (x + 8, y1), (x - 8, y1)]), '#7d5b43', shade=.4, ink=.8), S(A([(x, y0 - 62), (x + 24, y0 + 6), (x - 24, y0 + 6)]), '#c9c6d2', shade=.5, ink=.8)]

    o = {}
    o['guard'] = spear(168, -190, 190) + body('#7a6aa0', '#cf9f7c') + [S(A(ellipse(0, 0, 104, 104)), '#c9c6d2', shade=.9), S(A(curve([(-16, 100), (-20, 0), (0, -70), (20, 0), (16, 100)])), '#d8565a', shade=.5, ink=.8)]
    o['villager'] = body('#d06f98', '#8a5a42') + [S(A(ellipse(0, 0, 112, 112)), '#ecc94f', shade=.9), S(A(ellipse(0, 0, 60, 60)), '#f4dc82', shade=.3, ink=.6), S(A(ellipse(0, 0, 18, 18)), '#e0703c', shade=.5, ink=.7)]
    o['shopkeeper'] = body('#4f9a63', '#e3b48e') + [S(A([(-72, -84), (72, -84), (84, -20), (-84, -20)]), '#f6efdc', shade=.2, ink=.7), S(A(ellipse(0, 6, 98, 98)), '#d9d4cf', shade=.7), S(A(ellipse(0, 14, 66, 66)), '#8a5a78', shade=.8), S(A(ellipse(0, 14, 15, 15)), '#ecc94f', shade=.4, ink=.7)]
    o['soldier'] = spear(170, -230, 180) + body('#56456e', '#33284a') + helmet(0, 0, 108)
    grid = [(-250, 190), (-90, 215), (80, 210), (250, 185), (-170, 70), (175, 60)]
    o['army'] = [q for x, y in grid for q in spear(x + 74, y - 170, y + 110)] + [q for x, y in grid for q in [S(A(ellipse(x, y + 8, 92, 46)), '#56456e', shade=.7)] + helmet(x, y, 62, False)]
    o['army'] += [S(A(curve([(-170, -60), (-200, 120), (0, 170), (200, 120), (170, -60), (0, -90)])), '#6b2f55', shade=.7)]
    o['army'] += [S(A(ellipse(0, -96, 205, 84)), '#56456e', shade=.8), hand(-185, -160, '#33284a'), hand(185, -160, '#33284a')] + spear(212, -300, 60) + helmet(0, -106, 134, True, '#d6a94a')
    o['army'] += [S(A(curve([(s * 110, -150), (s * 190, -190), (s * 214, -262), (s * 160, -222), (s * 90, -196)], n=6)), '#efe3c4', shade=.6, ink=.8) for s in (-1, 1)]
    o['sign'] = [S(A(rect(-9, -10, 18, 100)), '#7d5b43', shade=.4), S(A([(-110, -62), (96, -70), (130, -26), (98, 22), (-108, 26)]), '#b98a55', shade=.5)] + [S(A([(-82, y), (72, y - 3)]), '#5b3b2c', line=7, ink=0, shade=0) for y in (-38, -8)]
    o['basket'] = [S(A(ellipse(0, 0, 100, 72)), '#b98a55', shade=.7), S(A(curve([(-84, -16), (0, -58), (84, -20), (70, 36), (0, 54), (-72, 34)])), '#f6efdc', shade=.3, ink=.7)] + [S(A(ellipse(x, y, 11, 11)), '#c9474d', ink=.4, shade=0) for x, y in [(-44, -8), (0, -28), (42, -6), (-20, 24), (24, 26)]] + [S(A(curve([(0, -84), (12, 0), (0, 84)], False)), '#7d5b43', line=17, shade=.3)]
    o['chest'] = [S(A(rect(-108, -70, 216, 140)), '#a8673f', shade=.7), S(A([(-108, 0), (108, 0)]), '#5b3b2c', line=6, ink=0, shade=0)] + [S(A(rect(x, -74, 24, 148)), '#d6a94a', shade=.4, ink=.7) for x in (-82, 58)] + [S(A(rect(-20, 34, 40, 48)), '#ecc94f', shade=.4, ink=.8)]
    return sheets('above', o, (800, 800), (c, c), style='paper', ink=9, seed=6)


# ---------- the battle view
T = lambda p: np.asarray(p, float) * 1.3 + [184, 92]
HEAD = ellipse(544, 592, 130, 113)


def trooper(cloth, plate, emblem):
    """Body parts with the mage's own proportions, so the mage's poses work on them too."""
    dark = '#2f2542'
    return {
        'legL': [S(ellipse(517, 1067, 36, 18), '#2b2730', shade=.2), S(T([(226, 612), (307, 606), (309, 737), (233, 746)]), dark, shade=.9), S(T([(228, 672), (308, 668), (309, 737), (233, 746)]), plate, shade=.8, ink=.8)],
        'legR': [S(ellipse(652, 1048, 38, 18), '#2b2730', shade=.2), S(T([(305, 606), (361, 598), (373, 716), (308, 737)]), dark, shade=.9), S(T([(307, 664), (367, 658), (373, 716), (308, 737)]), plate, shade=.8, ink=.8)],
        'slvL': [S(T([(219, 492), (148, 606), (188, 641), (226, 578)]), cloth, shade=.9), S(curve([(430, 742), (440, 690), (490, 694), (500, 744), (464, 776)]), plate, shade=.8, ink=.8)],
        'slvR': [S(T([(359, 482), (431, 571), (385, 614), (358, 566)]), cloth, shade=.9), S(curve([(622, 736), (634, 682), (684, 684), (696, 736), (660, 768)]), plate, shade=.8, ink=.8)],
        'torso': [S(rect(528, 690, 45, 44), dark, shade=.9), S(T([(217, 494), (361, 483), (362, 600), (226, 616)]), cloth, shade=.9), S(T([(228, 500), (350, 491), (346, 560), (290, 588), (236, 568)]), plate, shade=.8, ink=.8)] + emblem,
        'head': [S(HEAD, '#241b36', shade=.5)],
    }


def eye_emblem(x, y, k=1.):
    return [S(curve(np.array([(-40, 0), (0, -26), (40, 0), (0, 22)]) * k + [x, y], n=8), '#c8f07a', shade=.1, ink=.7), S(ellipse(x, y, 7 * k, 18 * k), '#241b36', ink=0, shade=0)]


def spear_front(top=330):
    return [S([(720, top), (738, top), (740, 1064), (718, 1064)], '#7d5b43', shade=.6), S(rect(712, top - 6, 34, 26), '#d6a94a', shade=.5, ink=.7), S([(729, top - 118), (766, top - 6), (692, top - 6)], '#c9c6d2', shade=.8)]


def soldier():
    p = trooper('#5d4a7c', '#8d84a4', eye_emblem(566, 800, .8))
    p['hat'] = [S(curve([(540, 440), (500, 350), (560, 300), (660, 330), (720, 420), (690, 470), (640, 400), (580, 400)], n=8), GLOW, shade=.8),
                S(np.r_[curve([(404, 640), (402, 540), (450, 460), (545, 430), (640, 456), (688, 536), (690, 634)], False), [(650, 640), (640, 566), (574, 556), (566, 640), (524, 640), (516, 558), (446, 568), (438, 646)]], '#8d84a4', shade=.95),
                S(curve([(408, 552), (545, 520), (686, 546)], False), '#5d4a7c', line=20, shade=.3, ink=.6)]
    p['staff'] = spear_front()
    return p


def captain():
    p = trooper('#6b2f55', '#8d84a4', eye_emblem(566, 804, 1.))
    p['hat'] = [S(curve([(s * 118 + 545, 500), (s * 205 + 545, 470), (s * 236 + 545, 360), (s * 180 + 545, 410), (s * 92 + 545, 440)], n=8), '#efe3c4', shade=.8) for s in (-1, 1)]
    p['hat'] += [S(curve([(545, 440), (480, 330), (545, 232), (616, 330)], n=8), GLOW, shade=.8),
                 S(np.r_[curve([(400, 650), (398, 540), (446, 450), (545, 416), (644, 446), (692, 536), (694, 644)], False), [(652, 654), (640, 566), (574, 556), (566, 660), (524, 660), (516, 558), (446, 568), (436, 656)]], '#776d92', shade=.95),
                 S(curve([(404, 548), (545, 512), (690, 542)], False), '#d6a94a', line=24, shade=.4, ink=.7), S(ellipse(545, 506, 19, 19), GLOW, shade=.3, ink=.7)]
    p['staff'] = spear_front(300)
    cape = [S(np.r_[curve([(450, 716), (560, 690), (664, 712), (760, 880), (830, 1060)], False), curve([(830, 1060), (700, 1088), (560, 1072), (420, 1092), (296, 1062)], False), curve([(296, 1062), (370, 880), (450, 716)], False)], '#4c2240', shade=.9)]
    p['cape'] = cape
    return p


def crowd():
    """The rest of the army, massed behind its captain."""
    out = []
    for row, (y, n, k) in enumerate([(560, 7, .8), (690, 6, .95)]):
        for i in range(n):
            x = 150 + (1500 - 300) * (i + .5 * (row % 2)) / (n - 1) * (.95 if row else 1)
            yy = y + (i * 37 % 50) - 20
            out += [S([(x + 82 * k, yy - 330 * k), (x + 94 * k, yy - 330 * k), (x + 92 * k, yy + 330), (x + 80 * k, yy + 330)], '#7d5b43', shade=.4, ink=.7), S([(x + 88 * k, yy - 420 * k), (x + 112 * k, yy - 328 * k), (x + 64 * k, yy - 328 * k)], '#c9c6d2', shade=.7, ink=.8)]
            out += [S(curve([(x - 112 * k, 960), (x - 104 * k, yy + 110 * k), (x, yy + 74 * k), (x + 104 * k, yy + 110 * k), (x + 112 * k, 960), (x, 985)], n=6), ['#54446f', '#5d4a7c'][row], shade=.8)]
            out += [S(ellipse(x, yy + 16, 84 * k, 82 * k), '#241b36', shade=.3), S(np.r_[ellipse(x, yy, 96 * k, 100 * k, 40)[20:], [(x + 96 * k, yy + 26 * k), (x - 96 * k, yy + 26 * k)]], ['#776d92', '#8d84a4'][row], shade=.9)]
            out += [S(ellipse(x + d * k, yy + 50 * k, 8 * k, 13 * k), '#c8f07a', ink=0, shade=0) for d in (-34, 30)]
    out += [S([(700, 700), (714, 100), (728, 100), (724, 700)], '#7d5b43', shade=.4, ink=.8), S(curve([(724, 110), (860, 90), (1000, 130), (990, 240), (1010, 330), (860, 300), (724, 320)], n=6), '#4c2240', shade=.7)] + eye_emblem(850, 205, 1.6)
    return out


def tent(x, y, w, col='#6d5688'):
    return [S([(x - w / 2, y), (x, y - w * .72), (x + w / 2, y)], col, shade=.9), S([(x - w * .1, y), (x, y - w * .42), (x + w * .1, y)], '#2f2542', shade=.4, ink=.7), S([(x, y - w * .72), (x, y - w * .92)], '#4a3a3a', line=5, ink=0, shade=0), S([(x, y - w * .92), (x + 38, y - w * .86), (x, y - w * .79)], GLOW, ink=.6, shade=.2)]


def battle_road():
    out = [S(rect(-40, -40, 1680, 980), '#bfe0f0', ink=0, shade=0), cloud(520, 200, .8), cloud(1290, 190, .95)]
    out += [land([(-60, 420), (300, 350), (760, 410), (1200, 330), (1660, 390)], '#a9cfb2')] + castle(165, 425, .5)
    out += [land([(-60, 480), (400, 430), (900, 480), (1300, 420), (1660, 460)], '#8fc08d')]
    for x, y, r in [(90, 520, 58), (640, 500, 46), (820, 490, 40), (1480, 500, 62), (1330, 480, 44)]:
        out += tree(x, y, r, '#4f8f58')
    out += [land([(-60, 550), (500, 530), (1100, 548), (1660, 528)], '#dcc48f', shade=.12)]
    return out + [tuft(x, y) for x, y in [(70, 590), (690, 575), (850, 600), (1540, 585)]]


def battle_camp():
    out = [S(rect(-40, -40, 1680, 980), '#c9a9c4', ink=0, shade=0), S(ellipse(300, 170, 74, 74), '#f6d9a4', ink=.5, shade=.1), cloud(480, 210, .8)]
    out += [land([(-60, 410), (400, 350), (900, 400), (1300, 320), (1660, 360)], '#9a86ac')] + castle(770, 390, .34, '#5d5a7c', '#43406e', GLOW)
    out += [land([(-60, 480), (500, 440), (1000, 470), (1660, 430)], '#8b9c86')]
    out += tent(170, 520, 210) + tent(620, 500, 160, '#7d5f8f') + tree(420, 510, 52, '#55705a') + tree(860, 495, 46, '#55705a')
    out += [land([(-60, 550), (500, 530), (1100, 548), (1660, 528)], '#cbb28f', shade=.12)]
    return out + [tuft(x, y, '#6f8a68') for x, y in [(70, 590), (690, 575), (850, 600), (1540, 585)]]


# ---------- icons, dice and panels
def rounded(x, y, w, h, r):
    q = []
    for cx, cy, a in [(x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)]:
        t = np.radians(np.linspace(a, a + 90, 9))
        q.append(np.c_[cx + r * np.cos(t), cy + r * np.sin(t)])
    return np.concatenate(q)


def props():
    c = 400
    A = lambda p: np.asarray(p, float) + c
    o = {k: v for k, v in scenery.props().items() if k in ('card1', 'card2', 'card3', 'coin', 'spark', 'spark2', 'spark3', 'smoke', 'bag')}
    o['bolt'] = [S(A([(30, -130), (-62, 18), (-6, 14), (-38, 130), (66, -26), (8, -20), (62, -124)]), '#f7dc4f', shade=.4, ink=.9)]
    o['bun'] = [S(A(curve([(-104, 40), (-96, -30), (0, -82), (96, -30), (104, 40), (0, 70)])), '#d79a55', shade=.8), S(A(curve([(-78, -24), (0, -72), (78, -24), (50, 2), (24, -10), (0, 14), (-30, -8), (-56, 6)])), '#f6efdc', shade=.3, ink=.7)] + [S(A(ellipse(x, y, 13, 13)), '#7d3f7a', shade=.5, ink=.6) for x, y in [(-34, -36), (6, -48), (40, -28)]]
    o['potion'] = [S(A(rect(-24, -112, 48, 60)), '#cfe8f5', shade=.4), S(A(rect(-30, -132, 60, 30)), '#a87a56', shade=.5), S(A(curve([(-26, -58), (26, -58), (84, 20), (76, 92), (0, 112), (-76, 92), (-84, 20)])), '#cfe8f5', shade=.3), S(A(curve([(-74, 12), (0, 22), (74, 10), (68, 84), (0, 102), (-68, 84)])), '#d8506a', shade=.7, ink=.6), S(A(ellipse(-30, 46, 9, 18)), '#f7c9d0', ink=0, shade=0)]
    o['tea'] = [S(A(curve([(76, -30), (128, -26), (120, 40), (58, 48)], False)), '#5f86b8', line=17, shade=.3, ink=.8), S(A([(-90, -52), (90, -52), (62, 78), (-62, 78)]), '#5f86b8', shade=.8), S(A(ellipse(0, -52, 90, 24)), '#c77f4a', shade=.3), S(A(star(-4, 18, 36)), '#f4e3a0', ink=.7, shade=0)]
    o['orb'] = [S(A(curve([(np.cos(t) * q, np.sin(t) * q) for t, q in zip(np.linspace(0, 2 * np.pi, 16, endpoint=False), [92, 74] * 8)])), '#4a3170', shade=.7), S(A(curve([(-40, 10), (-20, -36), (30, -34), (44, 8), (12, 34), (-10, 14), (4, -6)], False)), '#9d7cc8', line=9, ink=0, shade=0)]
    got = sheets('props', o, (800, 800), (c, c), boils=1, seed=3)
    pips = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
    d = {f'{who}{n}': [S(A(rounded(-62, -62, 124, 124, 26)), col, shade=.35)] + [S(A(ellipse(x * 32, y * 32, 12, 12)), dot, ink=.2, shade=0) for x, y in q] for who, col, dot in [('you', '#fbf6e6', '#b8393c'), ('foe', '#5d4a7c', '#c8f07a')] for n, q in pips.items()}
    return {**got, **sheets('dice', d, (800, 800), (c, c), boils=1, seed=8)}


def ui():
    o = {'panel': [S(rounded(50, 50, 700, 400, 34), '#f8f1de', shade=.06)], 'button': [S(rounded(50, 50, 400, 100, 26), '#fffaf0', shade=.12)],
         'plum': [S(rounded(50, 50, 400, 100, 26), '#6b4288', shade=.3)]}
    return sheets('ui', o, (800, 500), boils=1, style='paper', ink=6, seed=9)


def mage():
    """Keaton's mage, from the approved animation mockups."""
    src = ROOT / 'concept-art/animations/player'
    meta = json.loads(re.match(r'const META=(\{.*?\});', next(q for q in (src / 'rig.js').read_text().splitlines() if q.startswith('const META='))).group(1))
    got = {}
    for old, new in [('f', 'mage'), ('t', 'magetop')]:
        for b in range(3):
            (OUT / f'{new}{b}.webp').write_bytes((src / f'{old}{b}.webp').read_bytes())
            got[f'{new}{b}'] = meta[f'{old}{b}']
    return got


def scene(name, shapes):
    im = paint(shapes, 1600, 900, seed=1, ink=6)[0][..., :3]
    Image.fromarray(im).save(OUT / f'{name}.webp', quality=86)
    return {}


JOBS = {
    'map': level_map,
    'battle-road': lambda: scene('battle-road', battle_road()),
    'battle-camp': lambda: scene('battle-camp', battle_camp()),
    'soldier': lambda: sheets('soldier', soldier(), (1200, 1200), ink=9, seed=5),
    'army': lambda: {**sheets('army', captain(), (1200, 1200), ink=9, seed=5), **sheets('crowd', {'crowd': crowd()}, (1500, 1000), ink=8, seed=5)},
    'above': above, 'props': props, 'ui': ui, 'mage': mage,
}


def job(name):
    return JOBS[name]()


if __name__ == '__main__':
    cv2.setNumThreads(1)
    OUT.mkdir(parents=True, exist_ok=True)
    path = ROOT / 'src/data/sheets.json'
    frames = json.loads(path.read_text()) if path.exists() else {}
    with ProcessPoolExecutor(2) as pool:
        for got in pool.map(job, sys.argv[1:] or JOBS):
            frames.update(got)
    path.write_text(json.dumps(frames, separators=(',', ':')) + '\n')
