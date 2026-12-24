"""Paints every picture: python build.py [name ...]. Writes ../live/*.webp and sprites.json."""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import cv2
import people, places
from paint import Shape, paint

OUT = Path(__file__).resolve().parent.parent / 'live'


def sheet(name, parts):
    """Packs named cutouts into one picture and returns their frames: x, y, w, h, offset x, offset y."""
    frames, placed, x, y, row = {}, [], 0, 0, 0
    W = max(1900, *(im.shape[1] for im, _, _ in parts.values()))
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


def crop(im, ox=0, oy=0):
    ys, xs = np.where(im[..., 3] > 6)
    a, b, c, d = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return im[a:b, c:d], int(c - ox), int(a - oy)


def lettering(text, font, size, y, W):
    """The words as a mask, and the row it starts on."""
    f = ImageFont.truetype(str(OUT / font), size)
    img = Image.new('L', (W, size * 2), 0)
    ImageDraw.Draw(img).text((W / 2, size), text, 255, font=f, anchor='mm')
    return np.asarray(img), y - size


def title():
    W, H = 1700, 520
    im = np.zeros((H, W), np.uint8)
    for t, s, y in [('The', 130, 95), ('Little Mage', 260, 300)]:
        a, top = lettering(t, 'ChelseaMarket.ttf', s, y, W)
        y0, y1 = max(0, top), min(H, top + a.shape[0])
        im[y0:y1] = np.maximum(im[y0:y1], a[y0 - top:y1 - top])
    cs, tree = cv2.findContours(im, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    halo = cv2.dilate(im, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45)))
    out = [Shape(c[:, 0], '#fbf6e6', ink=1, shade=.1) for c in cv2.findContours(halo, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]]
    for i, c in enumerate(cs):
        if tree[0][i][3] < 0:
            out.append(Shape(c[:, 0], '#7a3f9a' if c[:, 0, 1].mean() < 165 else '#cf4a50', shade=.7, ink=.9))
    out += [Shape(c[:, 0], '#fbf6e6', shade=0, ink=.7) for i, c in enumerate(cs) if tree[0][i][3] >= 0]
    return out, W, H


def job(name):
    if name in places.PLACES:
        shapes = places.PLACES[name]()
        im = paint(shapes, 2200, 1000, seed=1)[0][..., :3]
        if name == 'academy':
            p = Image.fromarray(im)
            ImageDraw.Draw(p).text((1100, 399), 'Whazzol Magic Academy', '#3a3040', font=ImageFont.truetype(str(OUT / 'ChelseaMarket.ttf'), 44), anchor='mm')
            im = np.asarray(p)
        Image.fromarray(im).save(OUT / f'bg-{name}.webp', quality=88)
        return {}
    if name == 'fromabove':
        Image.fromarray(paint(places.fromabove(), 3000, 1416, 'paper', ink=6, seed=2)[0][..., :3]).save(OUT / 'bg-fromabove.webp', quality=86)
        return {}
    if name == 'props':
        parts = {k: paint(v, 800, 800, boils=3, seed=3) for k, v in places.props().items()}
        parts = {k: [crop(im, 400, 400) for im in v] for k, v in parts.items()}
    elif name == 'wide':
        t, W, H = title()
        parts = {'title': [crop(i, 850, 260) for i in paint(t, W, H, boils=3, ink=8, seed=4)],
                 'crowd': [crop(i, 1200, 0) for i in paint(people.CROWD, 2400, 430, boils=3, seed=4)], 'flying': [crop(i, 400, 350) for i in paint(places.flying(), 760, 640, boils=3, seed=4)]}
    else:
        who = {**people.students(), 'king': people.king(), 'evil': people.evil()}[name]
        parts = {k: [crop(i) for i in paint(v, 1200, 1200, boils=3, seed=5, ink=9)] for k, v in who.items()}
    return {f'{name}{b}': sheet(f'{name}{b}', {k: v[b] for k, v in parts.items()}) for b in range(3)}


if __name__ == '__main__':
    cv2.setNumThreads(1)
    names = sys.argv[1:] or [*places.PLACES, 'fromabove', 'props', 'wide', 'king', 'evil', 'sa', 'sb', 'sc', 'sd']
    path = OUT / 'sprites.json'
    frames = json.loads(path.read_text()) if path.exists() else {}
    with ProcessPoolExecutor(4) as pool:
        for got in pool.map(job, names):
            frames.update(got)
    path.write_text(json.dumps(frames))
