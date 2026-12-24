"""The storybook page around every picture, plus one frames.js with all sprite positions."""
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
import places
from paint import BLOOM, FIBRE, PATCH, WX, wx

OUT = Path(__file__).resolve().parent.parent / 'live'
W, H, PW, PH = 1920, 1080, 1840, 868
page = np.array([252, 248, 238], np.float32) * (1 - .04 * FIBRE[:H, :W] - .035 * BLOOM[:H, :W])[..., None]
Image.fromarray(page.astype(np.uint8)).save(OUT / 'page.webp', quality=84)
# torn watercolor edge: opaque inside, wobbly at the rim
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
d = np.minimum.reduce([xx, yy, PW - xx, PH - yy]) + 50 * (PATCH[:PH, :PW] - .5) + 18 * wx[:PH, :PW] - 26
Image.fromarray(np.dstack([np.zeros((PH, PW, 3), np.uint8), (np.clip(d / 4, 0, 1) * 255).astype(np.uint8)])).save(OUT / 'edge.webp', quality=90)
road = places.ROAD
step = np.r_[0, np.cumsum(np.hypot(*np.diff(road, axis=0).T))]
even = np.linspace(0, step[-1], 161)
pts = [[round(float(np.interp(e, step, road[:, k]))) for k in (0, 1)] for e in even]
frames = json.loads((OUT / 'sprites.json').read_text())
(OUT / 'frames.js').write_text('// Where each cutout sits in its sheet: x, y, width, height, offset x, offset y. Made by src/page.py.\nconst FRAMES=' + json.dumps(frames) + ';\n// Evenly spaced points along the road in the view from above.\nconst ROAD=' + json.dumps(pts) + ';\n')
