"""Scenery shared with the opening cinematic."""
import numpy as np
from paint import Shape as S, curve, ellipse, rect, star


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


def cloud(x, y, k=1.):
    return S(curve([(0, 85), (35, 40), (90, 35), (125, 0), (185, 15), (215, 55), (265, 60), (280, 95), (125, 110)]) * k + [x, y], '#f7f6ef', ink=.45, shade=.12)


def tuft(x, y, c='#5d9560'):
    return S([(x - 26, y + 6), (x - 21, y - 21), (x - 10, y), (x - 2, y - 34), (x + 8, y), (x + 21, y - 20), (x + 26, y + 6)], c, ink=.6, shade=.3)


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
