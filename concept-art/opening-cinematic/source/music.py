"""Placeholder music and sounds, made from scratch in code. python music.py out.wav"""
import sys
import wave
import numpy as np

SR, LEN = 44100, 111.0
N = int(SR * LEN)
dry, wet = np.zeros(N), np.zeros(N)
rng = np.random.RandomState(4)


def add(t, y, vol, room=.35):
    i = int(t * SR)
    y = y[:max(0, N - i)] * vol
    dry[i:i + len(y)] += y
    wet[i:i + len(y)] += y * room


def tone(midi, dur, partials, attack=.004, decay=None, vibrato=0):
    t = np.arange(int(dur * SR)) / SR
    f = 440 * 2**((midi - 69) / 12)
    ph = 2 * np.pi * f * t + vibrato * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t * 2)
    y = sum(a * np.sin(k * ph) * np.exp(-t * d) for k, a, d in partials if f * k < 16000)
    y *= np.minimum(1, t / attack) * np.minimum(1, (dur - t) / .05)
    return y * (np.exp(-t * decay) if decay else 1)


def bell(t, m, v=.16):  # music box
    add(t, tone(m, 2.2, [(1, 1, 2.6), (2, .25, 4), (4.02, .22, 7), (6.9, .06, 14)]), v, .6)


def pluck(t, m, v=.2):
    add(t, tone(m, .7, [(1, 1, 6), (2, .5, 9), (3, .28, 13), (4, .1, 18)]), v, .3)


def pad(t, notes, dur, v=.045):
    for m in notes:
        for det in (-.06, .06):
            add(t, tone(m + det, dur + .5, [(1, 1, 0), (2, .3, 0), (3, .1, 0)], attack=.45) * np.minimum(1, np.linspace(dur * 2.2, 0, int((dur + .5) * SR))), v, .5)


def horn(t, m, dur, v=.09):
    add(t, tone(m, dur, [(1, 1, 0), (2, .6, .5), (3, .4, 1), (4, .2, 2), (5, .1, 3)], attack=.05, vibrato=.12), v, .5)


def rush(t, dur, lo, hi, v, rise=.3):  # wind and smoke
    n = int(dur * SR)
    x = np.fft.rfft(rng.randn(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    y = np.fft.irfft(x * np.exp(-((np.log(f + 1) - np.log((lo * hi)**.5)) / (np.log(hi / lo) / 2))**2), n)
    q = np.linspace(0, 1, n)
    add(t, y / np.abs(y).max() * np.minimum(q / rise, ((1 - q) / (1 - rise))**1.5), v, .5)


def slide(t, a, b, dur, v):
    q = np.linspace(0, 1, int(dur * SR))
    f = 440 * 2**((a + (b - a) * q - 69) / 12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    add(t, (np.sin(ph) + .3 * np.sin(2 * ph)) * np.sin(np.pi * q)**.6, v, .3)


def thump(t, v=.3, m=36):
    q = np.arange(int(.3 * SR)) / SR
    add(t, np.sin(2 * np.pi * (55 * q + 9 * (1 - np.exp(-q * 30)))) * np.exp(-q * 14), v, .2)


def shimmer(t, base=84, n=7, v=.05):
    for i in range(n):
        bell(t + i * .06, base + [0, 4, 7, 12, 16, 19, 24][i % 7], v)


CH = {'C': [48, 52, 55], 'F': [53, 57, 60], 'G': [55, 59, 62], 'Am': [57, 60, 64], 'Dm': [50, 53, 57], 'Em': [52, 55, 59], 'E': [52, 56, 59], 'D': [50, 54, 57], 'Bm': [47, 50, 54], 'Bb': [46, 50, 53], 'G7': [55, 59, 65], 'A': [57, 61, 64]}


def waltz(t0, beat, chords, tune, bells=True, soft=1.):
    for i, c in enumerate(chords):
        t, n = t0 + i * 3 * beat, CH[c]
        pluck(t, n[0] - 12, .22 * soft)
        for k in (1, 2):
            for m in n:
                pluck(t + k * beat, m, .055 * soft)
        pad(t, n, 3 * beat, .028 * soft)
    play(t0, beat, tune, soft, bells)


def play(t0, beat, tune, soft=1., bells=True):
    t = t0
    for m, d in tune:
        if m:
            bell(t, m, .17 * soft)
            if not bells:
                horn(t, m - 12, d * beat * .95, .07 * soft)
        t += d * beat


def tense(t0, t1, root=45, step=.36, v=.13, grow=1.5):
    t, i = t0, 0
    while t < t1:
        k = v * (1 + (grow - 1) * (t - t0) / (t1 - t0))
        pluck(t, root + [0, 0, 1, 0, 3, 0, 1, -1][i % 8], k)
        t += step
        i += 1
    pad(t0, [root - 12, root - 5], t1 - t0, .06)


# the friendly kingdom, then the library (slower, minor)
b = 8 / 18
waltz(.2, b, ['C', 'F', 'C', 'G', 'Am'], [(76, 2), (79, 1), (81, 1.5), (79, .5), (77, 1), (76, 2), (72, 1), (74, 1), (76, 1), (74, 1), (72, 3)])
for i, c in enumerate(['Am', 'F', 'Dm', 'E']):
    pad(8 + i * 1.88, CH[c], 1.88, .04)
play(8.2, .47, [(69, 1), (72, 1), (76, 2), (77, 1), (76, 1), (72, 2), (74, 1), (77, 1), (81, 2), (80, 3)], .8)
bell(12.65, 92, .07); bell(12.72, 98, .06)  # the eye opens
# the theft
tense(15.6, 21.4)
for i in range(4):
    rush(16.0 + i * .3, .3, 500, 4000, .09)
for t, m in [(19.9, 57), (19.9, 60), (19.9, 63), (19.9, 66)]:
    horn(t, m, 1.3, .07)
thump(19.9, .5)
for i in range(4):
    slide(20.65 + i * .23, 58 - i, 54 - i, .19, .1)
rush(21.55, 1.5, 200, 2600, .3); thump(21.6, .6)
tense(23.4, 28.6, 50, .18, .11, 1)
rush(24.4, 3.6, 250, 1500, .16, .5)
play(23.8, .36, [(74, 2), (77, 1), (81, 2), (80, 1), (77, 2), (74, 1), (73, 3)], .8, False)
# the king comes to the academy: a small, proud march
b = .5
for i, c in enumerate(['G', 'D', 'Em', 'C', 'G', 'C', 'D', 'G', 'C']):
    t = 29.2 + i * 1.0
    pluck(t, CH[c][0] - 12, .22); pluck(t + .5, CH[c][2] - 12, .16)
    for k in (.25, .75):
        [pluck(t + k, m, .05) for m in CH[c]]
    pad(t, CH[c], 1, .025)
play(29.2, .5, [(67, 1), (71, .5), (74, .5), (74, 1.5), (72, .5), (71, 1), (69, .5), (71, .5), (72, 2), (74, 1), (71, .5), (67, .5), (69, 1), (72, 1), (71, .5), (69, .5), (67, 1)], .8, False)
# the twin shines
for i, c in enumerate(['G', 'C', 'D', 'G', 'G']):
    [pluck(38.7 + i * 1.0 + k * .25, CH[c][[0, 1, 2, 1][k]] + 12, .1) for k in range(4)]; pad(38.7 + i, CH[c], 1, .04)
for i, s in enumerate([1.4, 1.9, 2.5, 3.1, 3.6, 4.0]):
    slide(38.5 + s - .3, 70, 88, .3, .03); shimmer(38.5 + s, 79 + [0, 5, 7, 0, 5, 12][i]); rush(38.5 + s, .8, 1500, 9000, .07, .05)
# you try too
slide(44.8, 60, 74, .9, .06); rush(45.7, .5, 300, 3000, .2, .08); bell(46.55, 96, .12)
for i, m in enumerate([62, 61, 60, 59]):
    horn(46.9 + i * .42, m, .36 if i < 3 else 1.0, .08)
# one day to prepare, then something in the night
play(49.3, .42, [(72, 1), (76, 1), (79, 1), (77, 1.5), (76, .5), (74, 1), (72, 1), (74, 1), (76, 1)], .75)
for i, c in enumerate(['C', 'F', 'G', 'Am']):
    pad(49.2 + i * 1.1, CH[c], 1.1, .035)
for s in (.9, 1.9, 2.9):
    thump(49 + s + .9, .22); bell(49 + s + .92, 84, .06)
tense(53.4, 55.6, 45, .3, .14, 2)
rush(54.95, .35, 500, 4000, .16); slide(55.15, 66, 82, .2, .07)
rush(55.7, 1.6, 200, 2600, .32); thump(55.75, .6)
bell(57.2, 76, .06); bell(57.7, 71, .06); bell(58.2, 69, .06)
# where is the twin?
for i, c in enumerate(['Dm', 'G', 'Dm', 'A', 'Dm', 'G', 'Bb', 'A']):
    t = 58.9 + i * 1.3
    pluck(t, CH[c][0] - 12, .2); pluck(t + .65, CH[c][1], .1); pluck(t + .98, CH[c][2], .1)
    pad(t, CH[c], 1.3, .025)
play(59.0, .325, [(74, 1), (0, 1), (77, 1), (76, 1), (74, 2), (71, 2), (74, 1), (0, 1), (77, 1), (79, 1), (81, 4), (77, 1), (0, 1), (74, 1), (76, 1), (77, 2), (79, 2), (77, 1), (76, 1), (74, 2), (73, 4)], .7)
for s in (1.3, 1.7, 2.4, 6.7, 8.5, 9.0):
    slide(58.5 + s, 74, 81, .16, .06)
# there you are!
pad(69.6, CH['G7'], 1, .04)
for k, m in enumerate((67, 72, 76)):
    horn(70.45 + k * .13, m, .3 if k < 2 else .9, .1)
slide(71.95, 62, 86, .28, .13); shimmer(72.1, 84, 4)
for i, c in enumerate(['C', 'F', 'G', 'C', 'F', 'G']):
    t = 73.6 + i * .9
    [pluck(t + k * .225, (CH[c] + [CH[c][0] + 12])[[0, 2, 1, 2][k]], .11) for k in range(4)]; pluck(t, CH[c][0] - 12, .2); pad(t, CH[c], .9, .03)
play(73.6, .45, [(76, 1), (79, 1), (81, 1), (77, 1), (79, 1), (74, 1), (76, 1), (72, 1), (77, 1), (81, 1), (79, 2)], .8)
slide(74.7, 72, 79, .25, .05)
# gifts
for i, c in enumerate(['F', 'G', 'Em', 'Am', 'F', 'G', 'G7']):
    pad(79.2 + i * 1.18, CH[c], 1.18, .045); pluck(79.2 + i * 1.18, CH[c][0] - 12, .16)
for i, s in enumerate((.7, 1.6, 2.2, 2.8, 3.6)):
    shimmer(79 + s, 72 + [0, 4, 5, 7, 12][i], 5, .08); thump(79 + s, .15)
for j in range(9):
    bell(80.1 + j * .09 + .03 * rng.rand(), 93 + j % 4, .035)
play(83.8, .42, [(77, 1), (79, 1), (81, 1), (83, 1), (84, 1), (86, 3)], .8)
# the road: the whole tune, with everyone playing
b = 12 / 27
waltz(87.6, b, ['C', 'F', 'C', 'G', 'Am', 'F', 'C', 'G7', 'G7'], [(76, 2), (79, 1), (81, 1.5), (79, .5), (77, 1), (76, 2), (72, 1), (74, 3), (72, 2), (76, 1), (81, 1.5), (79, .5), (77, 1), (79, 2), (76, 1), (74, 1), (76, 1), (77, 1), (79, 3)], False, 1.1)
for i in range(27):
    rush(87.7 + i * .42, .07, 900, 5000, .03 * (1 - i / 34), .1)
thump(95.9, .4); pad(95.8, [33, 40, 45], 2.4, .06)
# title
t = 99.6
for m in (36, 43):
    pluck(t, m, .3)
for c, k in (('C', 0), ('F', 2.0), ('C', 4.0)):
    pad(t + k, CH[c] + [CH[c][0] + 12], 2.2 if k < 4 else 4.6, .04); pluck(t + k, CH[c][0] - 12, .2)
thump(100.9, .4); shimmer(100.9, 72, 7, .1)
play(100.9, .5, [(79, 1), (84, 2), (81, 1), (84, 1), (88, 1), (84, 4)], .9, False)

# a small hall echo, then level
k = np.arange(int(1.8 * SR)) / SR
ir = rng.randn(len(k)) * np.exp(-k * 4.2)
ir = np.convolve(ir, np.ones(6) / 6, 'same')
size = 2**int(np.ceil(np.log2(N + len(ir))))
echo = lambda seed: np.fft.irfft(np.fft.rfft(wet, size) * np.fft.rfft(np.roll(ir, seed), size), size)[:N]
L, Rr = dry + .045 * echo(0), dry + .045 * echo(700)
mix = np.stack([L, Rr], 1)
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.8) * .75)
T = np.arange(N) / SR
mix *= (np.minimum(1, T / .1) * np.clip((109 - T) / 1.6, 0, 1))[:, None]
mix = mix[:109 * SR]
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 30000).astype('<i2').tobytes())
for a in range(0, 109, 6):
    print(a, round(float(np.sqrt((mix[a * SR:(a + 6) * SR]**2).mean())), 3), end=' | ')
