"""Stand-in places and props."""
import numpy as np
from paint import Shape as S, curve, ellipse, rect, star

R = np.random.RandomState(3)


def land(pts, col, H=1000, **k):
    return S(np.r_[curve(pts, False), [(pts[-1][0], H + 40), (pts[0][0], H + 40)]], col, **{'shade': .15, 'ink': .7, **k})


def arch(x, y, w, h, col, **k):
    return S(np.r_[[(x, y + h)], ellipse(x + w / 2, y + w / 2, w / 2, w / 2, 40)[20:], [(x + w, y + w / 2), (x + w, y + h)]], col, **k)


def tower(x, y, w, h, wall, roof, flag=None):
    out = []
    if flag:
        out += [S([(x + w / 2, y - w * 1.5), (x + w / 2, y - w * 2.0)], '#4a3a3a', line=5, ink=0, shade=0), S([(x + w / 2, y - w * 2.0), (x + w / 2 + 46, y - w * 2.0 + 14), (x + w / 2, y - w * 2.0 + 30)], flag, ink=.6)]
    return out + [S(rect(x, y, w, h), wall, shade=.8, ink=.8), S([(x - w * .2, y + 6), (x + w / 2, y - w * 1.55), (x + w * 1.2, y + 6)], roof, shade=.9, ink=.8), arch(x + w * .34, y + w * .5, w * .32, w * .6, '#5b4d7d', ink=.5)]


def castle(x, y, k=1., wall='#a99cc0', roof='#7a6aa0', flag='#d8565a'):
    p = tower(-250, -300, 95, 300, wall, roof, flag) + tower(155, -300, 95, 300, wall, roof, flag) + [S(rect(-165, -210, 330, 210), wall, shade=.7, ink=.8)]
    p += [S(rect(-165 + i * 62, -240, 34, 34), wall, shade=.4, ink=.7) for i in range(6)]
    p += tower(-62, -400, 124, 220, wall, roof, flag) + [arch(-48, -120, 96, 120, '#5b4d7d', ink=.7)]
    return [s.moved(x, y, k) for s in p]


def house(x, y, w, h, wall, roof):
    return [S(rect(x, y - h, w, h), wall, shade=.7, ink=.8), S([(x - 16, y - h + 4), (x + w * .5, y - h - w * .62), (x + w + 16, y - h + 4)], roof, shade=.8, ink=.8), arch(x + w * .38, y - h * .5, w * .24, h * .5, '#6b4a3a', ink=.6),
            S(rect(x + w * .1, y - h * .72, w * .19, w * .19), '#f4e3a0', ink=.6, shade=.1), S(rect(x + w * .71, y - h * .72, w * .19, w * .19), '#f4e3a0', ink=.6, shade=.1)]


def tree(x, y, r, c='#5d9d62'):
    b = np.array([(np.cos(t) * r * (1.08 if i % 2 else .88), np.sin(t) * r * (1.08 if i % 2 else .88)) for i, t in enumerate(np.linspace(0, 2 * np.pi, 14, endpoint=False))])
    return [S([(x - r * .13, y), (x - r * .1, y - r * .9), (x + r * .1, y - r * .9), (x + r * .13, y)], '#7d5b43', shade=.6, ink=.7), S(curve(b) + [x, y - r * 1.6], c, shade=.8, ink=.8)]


def tuft(x, y, c='#5d9560'):
    return S([(x - 26, y + 6), (x - 21, y - 21), (x - 10, y), (x - 2, y - 34), (x + 8, y), (x + 21, y - 20), (x + 26, y + 6)], c, ink=.6, shade=.3)


def cloud(x, y, k=1.):
    return S(curve([(0, 85), (35, 40), (90, 35), (125, 0), (185, 15), (215, 55), (265, 60), (280, 95), (125, 110)]) * k + [x, y], '#f7f6ef', ink=.45, shade=.12)


def kingdom():
    out = [S(rect(-40, -40, 2280, 1080), '#bfe0f0', ink=0, shade=0)]
    out += [land([(-60, 520), (250, 440), (600, 500), (1000, 400), (1500, 470), (1900, 390), (2260, 450)], '#a9cfb2')]
    out += castle(1480, 545, .78)
    out += [land([(-60, 640), (300, 560), (700, 610), (1150, 520), (1500, 500), (1850, 530), (2260, 600)], '#8fc08d')]
    for x, y, w, h, a, b in [(250, 640, 130, 105, '#f1e2c4', '#cf6a55'), (430, 660, 150, 125, '#e9cfd6', '#5f86b8'), (640, 650, 125, 100, '#dfe8cf', '#d9a24a'), (820, 655, 150, 130, '#f1e2c4', '#7a6aa0'), (1010, 628, 118, 95, '#d9e4ee', '#cf6a55'), (1900, 640, 150, 120, '#f1e2c4', '#5f86b8')]:
        out += house(x, y, w, h, a, b)
    out += tree(180, 690, 62) + tree(1190, 640, 52) + tree(1790, 640, 58) + tree(2110, 690, 74)
    out += [land([(-60, 730), (400, 690), (900, 740), (1500, 680), (2260, 740)], '#79b277')]
    out += [S(np.r_[curve([(1440, 520), (1400, 610), (1210, 720), (1000, 840), (860, 1040)], False), curve([(1420, 1040), (1420, 860), (1500, 720), (1540, 610), (1520, 520)], False)], '#dcc48f', shade=.2, ink=.6)]
    out += tree(330, 860, 100, '#4f8f58') + tree(1950, 880, 110, '#4f8f58')
    return out + [tuft(x, y) for x, y in [(120, 940), (620, 850), (760, 930), (1620, 830), (1720, 950), (2110, 930), (520, 960)]]


def shelf(x, y, w, h, rows, seed):
    r = np.random.RandomState(seed)
    cols = ['#b5524f', '#4f7fb0', '#6b9a5e', '#d6a94a', '#7d5fa0', '#c77f4a', '#4f8f8c', '#a8627f']
    out = [S(rect(x, y, w, h), '#6e4a35', shade=.6)]
    rh = (h - 24) / rows
    for i in range(rows):
        yy = y + 14 + i * rh
        out.append(S(rect(x + 18, yy, w - 36, rh - 20), '#3e2a26', shade=.2, ink=.6))
        q = x + 24
        while q < x + w - 60:
            bw, bh = r.randint(20, 40), (rh - 30) * (.66 + .32 * r.rand())
            if r.rand() > .1:
                out.append(S(rect(q, yy + rh - 21 - bh, bw, bh), cols[r.randint(8)], shade=.5, ink=.5))
            q += bw + 3
    return out


def library():
    out = [S(rect(-40, -40, 2280, 900), '#6f7fa6', ink=0, shade=.2)]
    out += [arch(850, 60, 500, 560, '#5a4a4a', shade=.4), arch(880, 90, 440, 505, '#2f4a86', shade=.2, ink=.6), S(ellipse(1180, 235, 62, 62), '#f6eec4', ink=.5, shade=.1)]
    out += [S(star(x, y, 13, 4, .35), '#f6eec4', ink=.3, shade=0) for x, y in [(960, 250), (1040, 160), (980, 400), (1250, 400)]]
    out += [S(rect(1092, 92, 16, 500), '#5a4a4a', ink=.5), S(rect(884, 330, 432, 14), '#5a4a4a', ink=.5)]
    out += shelf(60, 70, 350, 720, 5, 1) + shelf(440, 70, 350, 720, 5, 2) + shelf(1410, 70, 350, 720, 5, 3) + shelf(1790, 70, 350, 720, 5, 4)
    out += [S(rect(-40, 780, 2280, 280), '#94694c', shade=.2)] + [S([(-40, y), (2240, y)], '#6b4836', line=4, ink=0, shade=0) for y in (850, 930)]
    out += [S(ellipse(1100, 905, 520, 74), '#a5485a', shade=.4), S(ellipse(1100, 905, 440, 56), '#d9a24a', shade=.2, ink=.5), S(ellipse(1100, 905, 410, 48), '#a5485a', shade=.2, ink=.5)]
    out += [S([(985, 910), (1010, 860), (1190, 860), (1215, 910)], '#b9b2bd', shade=.7), S(rect(1040, 660, 120, 205), '#cbc5cf', shade=.8), S([(990, 660), (1010, 620), (1190, 620), (1210, 660)], '#b9b2bd', shade=.7)]
    return out


def moonsky():
    r = np.random.RandomState(5)
    out = [S(rect(-40, -40, 2280, 1080), '#34467f', ink=0, shade=0), S(ellipse(1100, 430, 330, 330), '#f6eec4', shade=.18, ink=.6)]
    out += [S(ellipse(x, y, a, b), '#e6d9a4', ink=.25, shade=.2) for x, y, a, b in [(980, 320, 55, 42), (1230, 520, 70, 56), (1010, 590, 38, 30), (1260, 270, 32, 26)]]
    out += [S(star(r.randint(20, 2180), r.randint(20, 560), r.randint(9, 19), 4, .35), '#f6eec4', ink=.25, shade=0) for _ in range(34)]
    out = [s for s in out if s.ink != .25 or len(s.pts) != 8 or np.hypot(*(s.pts.mean(0) - [1100, 430])) > 360]
    out += [land([(-60, 830), (400, 760), (900, 830), (1500, 770), (2260, 840)], '#46608a')] + castle(480, 850, .85, '#5d5a8c', '#43406e')
    for x in (840, 1000, 1160, 1330, 1500, 1690, 1860):
        out += house(x, 880 + x % 23, 110 + x % 31, 80 + x % 17, '#6a6c94', '#4b4a78')
    return out + [land([(-60, 890), (500, 850), (1200, 890), (2260, 860)], '#33496b')]


def academy():
    st, tr = '#d9cbb4', '#7f6fa8'
    out = [S(rect(-40, -40, 2280, 1080), '#c4e2ee', ink=0, shade=0), cloud(120, 60, 1.1), cloud(1790, 90, 1.0)]
    out += [land([(-60, 560), (400, 480), (1100, 540), (1800, 470), (2260, 540)], '#a4cdab')]
    out += tower(330, 250, 150, 480, st, tr, '#e3b43f') + tower(1720, 250, 150, 480, st, tr, '#e3b43f')
    out += [S(rect(470, 330, 1260, 400), st, shade=.4), S([(440, 336), (560, 190), (1640, 190), (1760, 336)], tr, shade=.5)]
    out += [S([(860, 336), (1100, 70), (1340, 336)], st, shade=.5), S(ellipse(1100, 236, 46, 46), '#f4e3a0', shade=.3), S(star(1100, 236, 32), '#e3b43f', ink=.6)]
    for x in (540, 690, 1390, 1540):
        out += [arch(x, 440, 90, 180, '#6f8fb8', ink=.8), S([(x + 45, 440), (x + 45, 620)], '#d9cbb4', line=7, ink=0)]
    out += [arch(1000, 470, 200, 260, '#7a4f3a', shade=.5), S([(1100, 470), (1100, 730)], '#4e3226', line=6, ink=0)]
    out += [S(rect(790, 366, 620, 66), '#f1e2c4', shade=.2)]
    out += [S(rect(-40, 725, 2280, 330), '#8fc08d', shade=.1, ink=.7), S([(820, 730), (1380, 730), (2240, 860), (2240, 1040), (-40, 1040), (-40, 860)], '#e0cfa2', shade=.12, ink=.6)]
    out += [S([(a, 870), (b, 1040)], '#c9b483', line=4, ink=0, shade=0) for a, b in [(500, 330), (900, 840), (1300, 1360), (1700, 1870)]]
    return out + tree(150, 800, 105) + tree(2060, 800, 110)


def bedroom():
    out = [S(rect(-40, -40, 2280, 860), '#b99fc0', ink=0, shade=.15)] + [S(star(x, y, 15), '#cdb8d2', ink=0, shade=0) for x in range(80, 2200, 170) for y in (90 + x % 60, 330 + x % 70, 570 + x % 50)]
    out += [S(rect(-40, 780, 2280, 280), '#a87a56', shade=.15)] + [S([(-40, y), (2240, y)], '#805a40', line=4, ink=0, shade=0) for y in (850, 930)]
    out += [S(rect(1180, 110, 440, 460), '#7d5b43', shade=.4), S(rect(1212, 142, 376, 396), '#2f4a86', shade=.2, ink=.6), S(ellipse(1480, 235, 48, 48), '#f6eec4', ink=.5, shade=.1)]
    out += [S(star(x, y, 13, 4, .35), '#f6eec4', ink=.3, shade=0) for x, y in [(1270, 210), (1340, 330), (1500, 400), (1290, 460)]]
    out += [S([(1130, 90), (1300, 90), (1250, 300), (1190, 600), (1130, 610)], '#c9606a', shade=.8), S([(1670, 90), (1500, 90), (1550, 300), (1610, 600), (1670, 610)], '#c9606a', shade=.8), S(rect(1110, 78, 580, 22), '#7d5b43', shade=.4)]
    # bed
    out += [S(curve([(130, 860), (130, 500), (190, 460), (250, 500), (250, 860)], n=4), '#7d5b43', shade=.7), S(rect(190, 650, 600, 150), '#f3efe6', shade=.4), S(curve([(230, 660), (240, 590), (340, 575), (410, 600), (410, 660)]), '#ffffff', shade=.4), S(curve([(390, 790), (380, 640), (560, 618), (790, 640), (820, 830), (600, 850), (400, 840)], n=6), '#5f86b8', shade=.7), S(rect(780, 610, 50, 260), '#7d5b43', shade=.6)]
    out += [S(star(x, y, 22), '#f4e3a0', ink=.5, shade=0) for x, y in [(470, 710), (590, 770), (690, 690)]]
    # table for the candle
    return out + [S(rect(1800, 690, 26, 210), '#7d5b43', shade=.5), S(rect(1990, 690, 26, 210), '#7d5b43', shade=.5), S([(1760, 690), (1780, 655), (2040, 655), (2060, 690)], '#93694a', shade=.4)]


def hall():
    out = [S(rect(-40, -40, 2280, 900), '#e6d6b8', ink=0, shade=.1)]
    for x in (360, 700, 1360, 1700):
        out += [arch(x, 90, 150, 420, '#bfe0f0', shade=.1), S([(x + 75, 90), (x + 75, 510)], '#a48f74', line=8, ink=0), S([(x, 300), (x + 150, 300)], '#a48f74', line=8, ink=0)]
    for x, c in [(250, '#5f86b8'), (605, '#c9474d'), (1605, '#c9474d'), (1955, '#5f86b8')]:
        out += [S([(x - 50, 40), (x + 50, 40), (x + 50, 330), (x, 380), (x - 50, 330)], c, shade=.6), S(star(x, 190, 34), '#f4d56a', ink=.6)]
    for x in (60, 930, 1190, 2060):
        out += [S(rect(x, 40, 80, 720), '#cdbfa6', shade=.9), S(rect(x - 16, 20, 112, 40), '#b9a98e', shade=.5), S(rect(x - 16, 735, 112, 40), '#b9a98e', shade=.5)]
    out += [S(rect(-40, 768, 2280, 290), '#c9b294', shade=.1)] + [S([(a, 770), (b, 1040)], '#ab9478', line=4, ink=0, shade=0) for a, b in [(200, -60), (560, 420), (1640, 1780), (2000, 2260)]]
    # throne on its steps
    out += [S(rect(830, 742, 540, 46), '#b9a98e', shade=.4), S(rect(870, 700, 460, 46), '#cdbfa6', shade=.4)]
    out += [S(curve([(985, 700), (975, 300), (1020, 210), (1100, 170), (1180, 210), (1225, 300), (1215, 700)], n=8), '#e3b43f', shade=.7), S(curve([(1015, 690), (1008, 330), (1050, 255), (1100, 235), (1150, 255), (1192, 330), (1185, 690)], n=8), '#a5384a', shade=.6), S(star(1100, 185, 34), '#f7dc6f', ink=.7)]
    out += [S(rect(950, 540, 55, 160), '#e3b43f', shade=.7), S(rect(1195, 540, 55, 160), '#e3b43f', shade=.7)]
    return out + [S([(985, 700), (1215, 700), (1235, 788), (1420, 1040), (780, 1040), (965, 788)], '#b83a48', shade=.4), S([(1010, 700), (1190, 700), (1205, 790), (1370, 1040), (830, 1040), (995, 790)], '#cc4f5a', shade=.2, ink=.4)]


def props():
    c, o = 400, {}
    A = lambda p: np.asarray(p, float) + c
    star4 = lambda x, y, r, col: S(A(star(x, y, r, 4, .35)), col, ink=.6, shade=.1)
    o['grimoire'] = [S(A([(-120, -150), (118, -156), (132, 146), (-110, 156)]), '#efe3c4', shade=.5), S(A([(-135, -160), (100, -165), (112, 150), (-125, 158)]), '#4a2c66', shade=.9), S(A([(-135, -160), (-100, -161), (-90, 156), (-125, 158)]), '#331d4a', shade=.6, ink=.7)]
    o['grimoire'] += [S(A(q), '#d6a94a', shade=.4, ink=.7) for q in ([(48, -164), (100, -165), (102, -112)], [(110, 98), (112, 150), (60, 152)])]
    o['grimoire'] += [S(A(ellipse(4, -6, 62, 62)), '#d6a94a', shade=.5, ink=.8), S(A(curve([(-46, -6), (4, -36), (54, -6), (4, 24)], n=8)), '#c8f07a', shade=.1, ink=.7), S(A(ellipse(4, -6, 9, 25)), '#241b36', ink=0, shade=0)]
    o['candle'] = [S(A(ellipse(0, 78, 62, 15)), '#d6a94a', shade=.6, ink=.8), S(A([(-22, -50), (22, -54), (24, 74), (-24, 74)]), '#f6efdc', shade=.5, ink=.8), S(A([(0, -54), (2, -72)]), '#2f2733', line=5, ink=0, shade=0)]
    o['flame'] = [S(A(curve([(0, -48), (17, -10), (18, 14), (0, 30), (-18, 14), (-15, -10)])), '#f2a03c', shade=0, ink=.6), S(A(curve([(0, -18), (9, 6), (0, 22), (-9, 6)])), '#fbe58a', shade=0, ink=0)]
    puffs = [(np.cos(t) * 74, np.sin(t) * 62) for t in np.linspace(0, 2 * np.pi, 7, endpoint=False)]
    blob = np.array([(x + 46 * np.cos(np.arctan2(y, x) + a), y + 46 * np.sin(np.arctan2(y, x) + a)) for x, y in puffs for a in (-1.0, -.4, .4, 1.0)])
    o['smoke'] = [S(A(curve(blob, n=5)), '#7c58a6', ink=.5, shade=.6), S(A(curve([(-50, 14), (-46, -34), (4, -44), (34, -14), (12, 14), (-14, 0)], False)), '#a98acb', line=8, ink=0, shade=0)]
    o['cloud'] = [cloud(c - 140, c - 55)]
    o['bag'] = [S(A(curve([(-52, -80), (0, -66), (52, -82), (40, -42), (96, 30), (92, 92), (0, 112), (-92, 92), (-96, 30), (-40, -42)])), '#b98a55', shade=.9), S(A([(-46, -46), (46, -46)]), '#c9474d', line=13, ink=.7, shade=0), S(A(ellipse(0, 36, 36, 36)), '#ecc94f', shade=.4, ink=.8), S(A(star(0, 36, 21)), '#f9eaa0', ink=.5, shade=0)]
    o['coin'] = [S(A(ellipse(0, 0, 30, 30)), '#ecc94f', shade=.6, ink=.8), S(A(star(0, 0, 17)), '#f9eaa0', ink=.4, shade=0)]
    card = lambda col: [S(A([(-88, -122), (86, -126), (90, 122), (-86, 126)]), '#f6efdc', shade=.25), S(A([(-70, -104), (69, -107), (72, 104), (-69, 107)]), col, shade=.5, ink=.6)]
    o['card1'] = card('#e0703c') + [S(A(star(0, 0, 66, 9, .62)), '#f7dc6f', shade=.2, ink=.7), S(A([(-10, -36), (12, -38), (7, 10), (-6, 10)]), '#c9474d', ink=.5, shade=0), S(A(ellipse(0, 27, 10, 10)), '#c9474d', ink=.5, shade=0)]
    o['card2'] = card('#4d86c4') + [S(A([(-44, 46), (20, 6), (-6, -34)]), '#ecc94f', shade=.4, ink=.8)] + [S(A(ellipse(x, y, 8, 8)), q, ink=.5, shade=0) for x, y, q in [(24, -40, '#e58f93'), (46, -14, '#f7f5ef'), (8, -66, '#f7dc6f'), (48, -58, '#8fc08d'), (52, 20, '#e08a45')]]
    o['card3'] = card('#d06f98') + [S(A(ellipse(0, -4, 48, 48)), '#f7dc6f', shade=.3, ink=.8), S(A(curve([(-25, 4), (0, 26), (25, 2)], False)), '#4a3a3a', line=6, ink=0, shade=0)] + [S(A(ellipse(x, -16, 5, 9)), '#2f2733', ink=0, shade=0) for x in (-16, 16)]
    o['map'] = [S(A([(-130, -86), (-46, -100), (44, -84), (130, -98), (134, 82), (46, 98), (-44, 84), (-128, 98)]), '#efdcb0', shade=.35), S(A(curve([(-96, 52), (-50, 20), (-10, 46), (30, 0), (76, -20)], False)), '#c9474d', line=7, ink=0, shade=0), S(A([(68, -56), (108, -16)]), '#c9474d', line=9, ink=0, shade=0), S(A([(108, -56), (68, -16)]), '#c9474d', line=9, ink=0, shade=0), S(A([(-96, -20), (-70, -64), (-44, -22)]), '#8fc08d', ink=.6, shade=.2)]
    o['pack'] = [S(A(curve([(-70, -80), (0, -110), (70, -80)], False)), '#7d5b43', line=16, ink=.8, shade=0), S(A(curve([(-104, -60), (0, -78), (104, -60), (116, 90), (0, 104), (-116, 90)])), '#a8774a', shade=.9), S(A(curve([(-100, -58), (0, -74), (100, -58), (92, 10), (0, 30), (-92, 10)])), '#c08a55', shade=.5), S(A(rect(-16, 10, 32, 38)), '#ecc94f', shade=.4, ink=.7)]
    o['leaf'] = [S(A(curve([(0, 40), (-24, 4), (-12, -36), (12, -40), (26, 0)])), '#e08e55', shade=.5, ink=.7), S(A([(0, 38), (4, -26)]), '#a8602f', line=4, ink=0, shade=0)]
    o['spark'] = [star4(0, 0, 44, '#f7dc6f')]
    o['spark2'] = [star4(0, 0, 44, '#9fd0f0')]
    o['spark3'] = [star4(0, 0, 44, '#f0a0c0')]
    o['glyphq'] = [S(A(curve([(-34, -40), (-22, -74), (14, -80), (38, -52), (26, -20), (2, -2), (0, 26)], False)), '#5f86b8', line=20, shade=.2, ink=.8), S(A(ellipse(0, 62, 13, 13)), '#5f86b8', shade=.2, ink=.8)]
    return o


def flying():
    d, e = '#2c2142', '#473463'
    return [S(curve([(420, 330), (300, 300), (150, 350), (40, 310), (90, 400), (20, 440), (120, 470), (70, 540), (210, 520), (260, 580), (380, 510), (520, 470), (560, 380)], n=8), d, shade=.6), S(curve([(500, 400), (600, 420), (690, 470), (700, 440), (610, 370), (520, 350)], n=8), d, shade=.4), S(ellipse(520, 320, 70, 60), '#1f172f', shade=.2),
            S(np.r_[curve([(442, 300), (400, 210), (330, 150), (240, 130), (350, 110), (470, 160), (590, 268)], False), [(442, 300)]], d, shade=.6), S(curve([(390, 330), (500, 282), (640, 250), (650, 272), (520, 312), (410, 352)]), e, shade=.4)]


# ---------- the walking view, cut from paper. Drawn 3000 x 1416.
ROAD = curve([(520, 1010), (620, 1090), (800, 1120), (980, 1040), (1040, 880), (1180, 760), (1400, 740), (1560, 860), (1740, 960), (1960, 930), (2100, 780), (2230, 600), (2420, 480), (2560, 400)], False, 16)


def fromabove():
    f = lambda *a, **k: S(*a, **{'kind': 'flat', 'shade': 0, **k})
    out = [f(rect(-40, -40, 3080, 1500), '#9cc78c', ink=0), f(curve([(1500, 1500), (1430, 1180), (1520, 1010), (1500, 780), (1640, 680), (1900, 720), (2140, 690), (2300, 860), (2330, 1130), (2260, 1500)]), '#7f9f72', ink=.7), f(curve([(3080, -40), (3080, 700), (2820, 790), (2520, 700), (2310, 560), (2180, 330), (2260, -40)]), '#9a8fa6', ink=.7)]
    out += [f(ROAD, '#dcc593', line=96, ink=.7)]
    for x, y, a, b in [(1600, 1180, 130, 80), (1960, 1130, 170, 90), (1790, 790, 105, 48), (2150, 1010, 80, 60)]:
        out += [f(curve(np.array([(np.cos(t) * a * (1 + .12 * np.sin(t * 3)), np.sin(t) * b) for t in np.linspace(0, 6.28, 10, endpoint=False)]) + [x, y]), '#6f9a94', ink=.8), f(curve([(x - 40, y), (x, y - 10), (x + 40, y)], False), '#a9c9bd', line=7, ink=0)]

    def cone(x, y, r, c):
        o = [S(ellipse(x, y, r, r), c, shade=.9)]
        return o + [f([(x, y), (x + r * .96 * np.cos(t), y + r * .96 * np.sin(t))], '#3b3050', line=3, ink=0) for t in np.arange(8) * np.pi / 4]

    def fort(x, y, k, wall, court, roof, flag):
        o = [S(rect(x - 190 * k, y - 160 * k, 380 * k, 320 * k), wall, shade=.3), S(rect(x - 150 * k, y - 120 * k, 300 * k, 240 * k), court, shade=.1, ink=.8), S(rect(x - 85 * k, y - 85 * k, 170 * k, 150 * k), wall, shade=.4)]
        for dx, dy, r in [(-180, -150, 62), (180, -150, 62), (-180, 150, 62), (180, 150, 62), (0, -10, 78)]:
            o += cone(x + dx * k, y + dy * k, r * k, roof)
        return o + [S([(x, y - 10 * k), (x + 60 * k, y - 40 * k), (x + 46 * k, y + 2 * k)], flag, shade=.2, ink=.7)]

    out += fort(350, 900, 1.05, '#b3a6ca', '#d9cbb4', '#7a6aa0', '#d8565a') + fort(2640, 270, 1.15, '#5a4a70', '#40344f', '#3a2c50', '#8fd05a')

    def roof(x, y, w, h, c):
        return [S(rect(x, y, w, h / 2), c, shade=.2), f(rect(x, y + h / 2, w, h / 2), c), S(rect(x + w * .68, y + h * .16, w * .15, h * .2), '#a9a7ab', shade=.3, ink=.7)]

    for x, y, w, h, c in [(1120, 520, 170, 130, '#c98a62'), (1340, 500, 150, 120, '#7f9fc4'), (1530, 560, 150, 125, '#c96a5a'), (1200, 880, 150, 120, '#d6a94a'), (1360, 900, 130, 110, '#a88ac0')]:
        out += roof(x, y, w, h, c)

    def tr(x, y, r, a='#4f8a58', b='#6ba869'):
        t = np.arange(18) * np.pi / 9
        q = r * np.where(np.arange(18) % 2, 1.05, .9)
        t2 = np.arange(14) * np.pi / 7
        q2 = r * np.where(np.arange(14) % 2, .6, .5)
        return [S(curve(np.c_[x + q * np.cos(t), y + q * np.sin(t)], n=6), a, shade=.6), S(curve(np.c_[x - r * .12 + q2 * np.cos(t2), y - r * .14 + q2 * np.sin(t2)], n=6), b, shade=.4, ink=.6)]

    for x, y, r in [(90, 560, 100), (330, 600, 78), (720, 770, 80), (180, 1270, 110), (470, 1290, 82), (760, 1290, 96), (820, 900, 88), (1160, 1130, 96), (1330, 1240, 80), (640, 480, 92), (900, 600, 74), (880, 330, 104), (420, 300, 96), (130, 210, 90), (660, 130, 84), (1080, 150, 96), (1360, 250, 88), (1640, 180, 100), (1760, 440, 84), (1980, 300, 88)]:
        out += tr(x, y, r)
    for x, y, r in [(1730, 1130, 70), (1580, 1330, 84), (1860, 1310, 88), (2140, 1240, 78), (2020, 800, 60), (1640, 740, 52)]:
        out += tr(x, y, r, '#55705a', '#769170')
    for x, y, r in [(2400, 700, 40), (2860, 560, 52), (2330, 300, 46), (2640, 640, 34), (980, 1220, 30), (700, 970, 24)]:
        out.append(S(curve([(x - r, y + r * .3), (x - r * .6, y - r * .6), (x + r * .3, y - r * .8), (x + r, y), (x + r * .6, y + r * .7), (x - r * .4, y + r * .75)]), '#a9a7ab', shade=.6, ink=.8))
    for i, (x, y) in enumerate([(560, 1200), (900, 1230), (740, 700), (230, 480), (1000, 430), (1480, 400), (1250, 340), (520, 60), (60, 1080), (1060, 1310), (880, 480), (300, 130)]):
        t = np.arange(10) * np.pi / 5
        q = np.where(np.arange(10) % 2, 9, 20)
        out += [f(curve(np.c_[x + q * np.cos(t), y + q * np.sin(t)], n=5), ['#f4a7b0', '#f7e48f'][i % 2], ink=.5), f(ellipse(x, y, 6, 6), '#c9803e', ink=0)]
    return out


PLACES = {'kingdom': kingdom, 'library': library, 'moonsky': moonsky, 'academy': academy, 'bedroom': bedroom, 'hall': hall}
