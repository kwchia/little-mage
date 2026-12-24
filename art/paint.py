"""Watercolor and cut-paper painter, first written for the opening cinematic.

Same recipe as the approved mockups (concept-art/style-mockups), rewritten to
paint pictures of any size. A picture is a list of Shapes, back to front.
"""
import cv2
import numpy as np

FW, FH = 5600, 1900  # size of the shared noise fields that shapes sample from
INK = np.array([38, 34, 40], np.float32)
PAPER = np.array([252, 250, 244], np.float32)


def curve(pts, closed=True, n=12):
    """Smooth curve through the points."""
    p = np.asarray(pts, float)
    N = len(p)
    get = (lambda k: p[k % N]) if closed else (lambda k: p[min(max(k, 0), N - 1)])
    t = (np.arange(n) / n)[:, None]
    out = []
    for i in range(N if closed else N - 1):
        a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2)
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(p[-1:])
    return np.concatenate(out)


def ellipse(cx, cy, rx, ry, n=48):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.c_[cx + rx * np.cos(t), cy + ry * np.sin(t)]


def rect(x, y, w, h):
    return np.array([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], float)


def star(cx, cy, r, points=5, inner=.45, turn=-90):
    t = np.radians(turn) + np.arange(points * 2) * np.pi / points
    q = np.where(np.arange(points * 2) % 2 == 0, r, r * inner)
    return np.c_[cx + q * np.cos(t), cy + q * np.sin(t)]


class Shape:
    """col: hex colour. line: draw as a stroke this wide. ink: outline weight.
    shade: strength of the blended shadow. clip: only paint inside that shape."""

    def __init__(self, pts, col, line=None, ink=1., shade=.45, clip=None, kind=''):
        self.pts = np.asarray(pts, float)
        self.col = np.array([int(col[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        self.line, self.ink, self.shade, self.clip, self.kind = line, ink, shade, clip, kind

    def moved(self, dx, dy, k=1.):
        s = Shape.__new__(Shape)
        s.__dict__.update(self.__dict__)
        s.pts = self.pts * k + [dx, dy]
        s.line = self.line and self.line * k
        s.clip = self.clip and self.clip.moved(dx, dy, k)
        return s

    def mask(self, x0, y0, w, h):
        m = np.zeros((h * 2, w * 2), np.uint8)
        p = np.round((self.pts - [x0, y0]) * 32).astype(np.int32)
        if self.line is None:
            cv2.fillPoly(m, [p], 255, shift=4)
        else:
            cv2.polylines(m, [p], False, 255, max(1, round(self.line * 2)), cv2.LINE_8, shift=4)
        m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        return m * self.clip.mask(x0, y0, w, h) if self.clip else m


_rng = np.random.RandomState(7)


def _noise(scale, octaves=1):
    out = np.zeros((FH, FW), np.float32)
    amp = 1.
    for i in range(octaves):
        s = max(1., scale / 2**i)
        g = _rng.rand(int(FH / s) + 2, int(FW / s) + 2).astype(np.float32)
        out += amp * cv2.resize(g, (FW, FH), interpolation=cv2.INTER_CUBIC)
        amp *= .5
    out -= out.min()
    return out / out.max()


BLOOM, PATCH, GRAIN, CHALK = _noise(190, 4), _noise(70, 3), _noise(5, 3), _noise(3.2, 3)
FIBRE, FLECK = _noise(2, 2), _noise(7, 3)
WX, WY, wx, wy = _noise(90) - .5, _noise(90) - .5, _noise(14) - .5, _noise(14) - .5


def _cut(field, w, h, seed):
    r = np.random.RandomState(seed)
    y, x = r.randint(0, FH - h + 1), r.randint(0, FW - w + 1)
    return field[y:y + h, x:x + w]


def _blur(m, s):
    if s > 12 and min(m.shape) > 16:
        h, w = m.shape
        q = cv2.resize(m, (max(1, w // 4), max(1, h // 4)), interpolation=cv2.INTER_AREA)
        return cv2.resize(cv2.GaussianBlur(q, (0, 0), s / 4), (w, h))
    return cv2.GaussianBlur(m, (0, 0), s)


def _wobble(m, big, small, seed):
    h, w = m.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    mx = xx + _cut(WX, w, h, seed) * big + _cut(wx, w, h, seed) * small
    my = yy + _cut(WY, w, h, seed) * big + _cut(wy, w, h, seed) * small
    return cv2.remap(m, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def _outline(m, width):
    b = (m > .5).astype(np.uint8)
    d = np.maximum(cv2.distanceTransform(b, 2, 5), cv2.distanceTransform(1 - b, 2, 5))
    return np.clip(width / 2 + 1 - d, 0, 1)


def _light(shape, x0, y0, w, h):
    """1 at the upper left of the shape, 0 at the lower right."""
    a, b = shape.pts.min(0), shape.pts.max(0)
    yy, xx = np.mgrid[y0:y0 + h, x0:x0 + w].astype(np.float32)
    span = np.maximum(b - a, 1)
    return np.clip(1 - (.6 * (xx - a[0]) / span[0] + .4 * (yy - a[1]) / span[1]), 0, 1).astype(np.float32)


def _box(s, W, H, pad):
    pad += int((s.line or 0) / 2)
    lo, hi = np.floor(s.pts.min(0)).astype(int) - pad, np.ceil(s.pts.max(0)).astype(int) + pad
    x0, y0, x1, y1 = max(0, lo[0]), max(0, lo[1]), min(W, hi[0]), min(H, hi[1])
    return (x0, y0, x1 - x0, y1 - y0) if x1 - x0 > 1 and y1 - y0 > 1 else None


def _watercolor(s, m, box, i, depth):
    x0, y0, w, h = box
    v = np.clip((_blur(_wobble(m, 11, 4, i), 1.6) - .35) * 3.4, 0, 1)
    edge = v * np.clip(1 - _blur(v, 9), 0, 1) * 1.6
    light = _light(s, x0, y0, w, h)
    dens = (.42 + .85 * _cut(BLOOM, w, h, i) + .25 * _cut(PATCH, w, h, i) - .12 * _cut(GRAIN, w, h, i)) * (.75 + .5 * (1 - light))
    c = s.col / 255
    c = np.clip(c.mean() + (c - c.mean()) * 1.3, .04, .995)
    rgb = 250 * np.exp(np.log(c) * (v * dens + edge * .5)[..., None] * depth)
    if s.shade:
        t = np.clip((1 - light - .32) / .55, 0, 1) * s.shade * (.82 + .36 * _cut(BLOOM, w, h, i + 50)) * v
        rgb *= np.exp(-np.array([.92, 1.12, .70], np.float32) * (t * .88)[..., None])
    return rgb


def _cutpaper(s, box, i):
    x0, y0, w, h = box
    c = s.col
    l = (_light(s, x0, y0, w, h) - .5)[..., None] * 2 * s.shade
    rgb = np.where(l > 0, c + (np.minimum(255, c * 1.22 + [24, 18, 4]) - c) * l, c - (c * .54 - [6, 0, 26]) * -l)
    return rgb * (1 + .1 * (_cut(FIBRE, w, h, i) - .5) + .1 * (_cut(FLECK, w, h, i) - .5))[..., None]


def paint(shapes, W, H, style='watercolor', depth=1.05, ink=7., boils=1, seed=0):
    """Returns `boils` RGBA pictures that differ only in their redrawn outlines."""
    paper = style == 'paper'
    im = np.broadcast_to(PAPER, (H, W, 3)).astype(np.float32).copy()
    cover = np.zeros((H, W), np.float32)
    lines = [np.zeros((H, W), np.float32) for _ in range(boils)]
    for i, s in enumerate(shapes):
        i += seed * 1000
        box = _box(s, W, H, 45)
        if box is None:
            continue
        x0, y0, w, h = box
        win = np.s_[y0:y0 + h, x0:x0 + w]
        m = s.mask(*box)
        if s.kind == 'blush':
            im[win] *= 1 - (1 - np.array([235, 110, 120], np.float32) / 255) * (_blur(m, 9) * .85)[..., None]
            continue
        if s.kind == 'shadow':
            a = _blur(m, 10) * .5
            im[win] = im[win] * (1 - a[..., None]) + np.array([66, 44, 60], np.float32) * a[..., None]
            continue
        if paper and s.kind != 'flat':
            sh = _blur(cv2.warpAffine(m, np.float32([[1, 0, 9], [0, 1, 12]]), (w, h)), 9) * .4
            im[win] *= 1 - sh[..., None]
        rgb = _cutpaper(s, box, i) if paper else _watercolor(s, m, box, i, depth)
        im[win] = im[win] * (1 - m[..., None]) + rgb * m[..., None]
        cover[win] = np.maximum(cover[win], m)
        for b, l in enumerate(lines):
            l[win] *= 1 - np.minimum(1, m * 1.2)
            if s.ink:
                q = _outline(m, ink * s.ink)
                k = i * 9 + b * 5003
                l[win] = np.maximum(l[win], np.maximum(_wobble(q, 10, 2.6, k), .75 * _wobble(q, 10, 2.6, k + 77)))
    if not paper:  # softer colours, as Keaton asked for in round three
        g = (im @ np.array([.3, .59, .11], np.float32))[..., None]
        im = 250 - (250 - (g + (im - g) * .9)) * .94
    out = []
    for l in lines:
        a = np.clip(l * 1.5 - CHALK[:H, :W] * .75, 0, 1) * .92
        al = 1 - (1 - cover) * (1 - a)
        rgb = (im * (cover * (1 - a))[..., None] + INK * a[..., None]) / np.maximum(al, 1e-3)[..., None]
        out.append(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8))
    return out
