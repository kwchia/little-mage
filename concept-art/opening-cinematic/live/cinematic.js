// The opening cinematic. film(ctx, seconds) paints one frame, 1920 x 1080.
// Needs rig.js (Keaton's mage) and frames.js (stand-in characters and props).
const PW = 1840, PH = 868, PX = 40, PY = 34; // the picture on the storybook page
const HAND = 'Gaegu, "Comic Sans MS", cursive';
const PLACES = ['kingdom', 'library', 'moonsky', 'academy', 'bedroom', 'hall', 'fromabove'];
const TAU = Math.PI * 2;

const loadFilm = (base = '') => {
  Object.assign(META, FRAMES);
  const names = [...Object.keys(META), ...PLACES.map(p => 'bg-' + p), 'page', 'edge'];
  return Promise.all(names.map(n => new Promise((ok, no) => {
    const i = new Image();
    i.onload = ok; i.onerror = () => no(new Error(n)); i.src = base + n + '.webp'; IMG[n] = i;
  })));
};

// ---------- small tools
const wave = (t, every, late = 0) => Math.sin((t - late) / every * TAU);
const fadeIn = (t, a, len = .5) => ease(seg(t, a, a + len));
const during = (t, a, b, soft = .35) => fadeIn(t, a, soft) * (1 - fadeIn(t, b - soft, soft));
const rand = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };

// Point the camera at (x, y) in the place, never past its edges.
const camera = (c, place, x, y, zoom) => {
  const im = IMG['bg-' + place], w = PW / zoom / 2, h = PH / zoom / 2;
  x = clamp(x, w, im.width - w); y = clamp(y, h, im.height - h);
  c.setTransform(zoom, 0, 0, zoom, PW / 2 - x * zoom, PH / 2 - y * zoom);
  c.drawImage(im, 0, 0);
};
const veil = (c, colour, a, mode = 'multiply') => {
  if (a <= 0) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = mode; c.globalAlpha = clamp(a);
  c.fillStyle = colour; c.fillRect(0, 0, PW, PH); c.restore();
};
const glow = (c, x, y, r, rgb, a, mode = 'screen') => {
  if (a <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [s, k] of [[0, 1], [.35, .55], [.7, .14], [1, 0]]) g.addColorStop(s, `rgba(${rgb},${a * k})`);
  c.save(); c.globalCompositeOperation = mode; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
};
const prop = (c, name, x, y, size = 1, turn = 0, a = 1, set = 'props') => {
  if (a <= 0 || size <= 0) return;
  c.save(); c.globalAlpha *= clamp(a); c.translate(x, y); c.rotate(turn * D); c.scale(size, size); put(c, set, name); c.restore();
};
const smoke = (c, t, x, y, spread, seed = 0) => { // t runs 0 to 1
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < 24; i++) {
    const w = i * 2.4, r = spread * (.35 + .65 * ease(clamp(t * 1.5))) * Math.sqrt(i / 24);
    prop(c, 'smoke', x + r * Math.cos(w), y + r * Math.sin(w) * .8 - 60 * t, (.75 + .5 * rand(i + seed)) * pop(clamp(t * 4 - i * .02)) * spread / 300, rand(i) * 80 - 40 + 40 * t, 1 - seg(t, .45 + .3 * rand(i), .7 + .3 * rand(i)));
  }
};
const SPARKS = ['spark', 'spark2', 'spark3'];
const firework = (c, t, x, y, r, kind) => {
  if (t <= 0 || t >= 1) return;
  glow(c, x, y, r * 1.3, '255,236,170', .5 * (1 - t));
  for (let i = 0; i < 14; i++) {
    const w = i / 14 * TAU, q = r * (1 - (1 - t) ** 3) * (i % 2 ? 1 : .62);
    prop(c, SPARKS[(kind + i % 2) % 3], x + q * Math.cos(w), y + q * Math.sin(w) + 60 * t * t, .62 * (1 - t * .7), t * 200, 1 - seg(t, .6, 1));
  }
};

// ---------- words
const letters = (c, text, x, y, size, colour = '#2f2733', back = 'rgba(253,249,238,.95)', align = 'center') => {
  c.save(); c.font = `700 ${size}px ${HAND}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (back) { c.strokeStyle = back; c.lineWidth = size * .3; c.strokeText(text, x, y); }
  c.fillStyle = colour; c.fillText(text, x, y); c.restore();
};
const label = (c, text, x, y, a, size = 40) => { // a name with a little arrow pointing down
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a; c.translate(x, y + 14 * (1 - a)); letters(c, text, 0, 0, size);
  for (const [col, w] of [['rgba(253,249,238,.95)', 14], ['#2f2733', 5]]) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, size * .62); c.lineTo(2, size * 1.35); c.moveTo(-10, size * 1.08); c.lineTo(2, size * 1.38); c.lineTo(13, size * 1.06); c.stroke();
  }
  c.restore();
};
const bubble = (c, text, x, y, tipX, tipY, grow, size = 54) => {
  if (grow <= 0) return;
  c.save(); c.font = `700 ${size}px ${HAND}`; const w = c.measureText(text).width / 2 + size * .8, h = size * .95;
  c.translate(x, y); c.scale(grow, grow);
  c.fillStyle = '#fdfaf0'; c.strokeStyle = '#26222a'; c.lineWidth = 6; c.lineJoin = 'round';
  c.beginPath(); const n = 60, a0 = Math.atan2((tipY - y) / h, (tipX - x) / w);
  for (let i = 0; i <= n; i++) {
    const a = a0 + .17 + i / n * (TAU - .34), k = 1 + .018 * Math.sin(a * 5 + boil * 2);
    const px = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .75 * w * k, py = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .75 * h * k;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.lineTo(tipX - x, tipY - y); c.closePath(); c.fill(); c.stroke();
  letters(c, text, 0, 3, size, '#2f2733', null); c.restore();
};

// ---------- people. Same joints as Keaton's mage, so the same poses work on everyone.
const BLINK = (t, n) => { const q = (t + rand(n) * 3) % 3.3; return blink(q, 3); };
const CAST = { you: 'f', twin: 'f', king: 'king', evil: 'evil', sa: 'sa', sb: 'sb', sc: 'sc', sd: 'sd' };
const actor = (c, who, p) => {
  p = { ...REST, lookY: 0, eyes: 1, ...p };
  const s = CAST[who], robe = who === 'king' || who === 'evil', dn = p.down, has = n => META[s + 0][n];
  shade(c, 565 + p.x, 1088, (robe ? 300 : 250) * (1 - p.air / 700), 32 * (1 - p.air / 700), .5 * (1 - p.air / 500));
  c.save(); c.translate(565 + p.x, 1085 - p.air); c.rotate(p.lean * D); c.scale(2 - p.sq, p.sq); c.translate(-565, -1085);
  const a = p.armR * D, hand = robe ? [66, 150] : [69, 120];
  const G = [660 + hand[0] * Math.cos(a) - hand[1] * Math.sin(a), 742 + dn + hand[0] * Math.sin(a) + hand[1] * Math.cos(a)];
  const staff = () => has('staff') && !p.empty && at(c, G[0], G[1], p.staff, 1, 1, () => put(c, s, 'staff', robe ? -729 : -729, robe ? -880 : -862));
  const arms = () => { at(c, 462, 742 + dn, p.armL, 1, 1, () => put(c, s, 'slvL', -466, -742)); at(c, 660, 742 + dn, p.armR, 1, 1, () => put(c, s, 'slvR', -656, -734)); };
  staff();
  if (robe) { at(c, 565, 1085, 0, 1, (400 - dn) / 400, () => put(c, s, 'torso', -565, -1085)); arms(); }
  else {
    const k = (197 - dn) / 197;
    at(c, 530, 888 + dn, p.legL, 1, k, () => put(c, s, 'legL', -530, -888)); at(c, 617, 877 + dn, p.legR, 1, k, () => put(c, s, 'legR', -617, -877));
    arms(); put(c, who === 'twin' ? 'twin' : s, 'torso', 0, dn);
  }
  at(c, 551, 713 + dn + p.headY, p.head, 1, 1, () => {
    c.translate(-551, -713); put(c, s, 'head');
    if (who === 'evil') evilEyes(c, p); else eyes(c, p);
    at(c, 541, 560 + p.hatY, p.hat, 1, 1, () => put(c, s, 'hat', -541, -560));
  });
  c.restore();
};
const eyes = (c, p) => {
  c.fillStyle = c.strokeStyle = '#1d1a20'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
  for (const [x, y, s] of [[466, 600, 1], [621, 591, -1]]) {
    c.save(); c.translate(x + p.look * 9, y + p.lookY * 7); c.beginPath();
    if (p.happy) { c.arc(0, 5, 11, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    else if (p.shut > .5) { c.moveTo(-9 * s, -9); c.lineTo(8 * s, 0); c.lineTo(-9 * s, 9); c.stroke(); }
    else {
      c.ellipse(0, 0, p.eye > 1 ? 5.5 + (p.eye - 1) * 9 : 5.5, Math.max(1.6, 10.4 * p.eye), 0, 0, 7); c.fill();
      if (p.eye > 1.25) { c.fillStyle = '#fff'; c.beginPath(); c.arc(-2.5, -5, 3.2, 0, 7); c.fill(); }
    }
    c.restore();
  }
};
const evilEyes = (c, p) => {
  if (p.eyes <= 0) return;
  c.save(); c.shadowColor = '#d8f58a'; c.shadowBlur = 24; c.fillStyle = '#e4f79a';
  for (const [x, s] of [[488, 1], [606, -1]]) {
    c.save(); c.translate(x + p.look * 12, 606); c.scale(s, p.eyes * p.eye); c.beginPath(); c.moveTo(-32, -16); c.quadraticCurveTo(6, -4, 30, 12); c.quadraticCurveTo(-14, 24, -32, -16); c.fill(); c.restore();
  }
  if (p.grin > 0) { c.globalAlpha = p.grin; c.strokeStyle = '#e4f79a'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(496, 656); c.quadraticCurveTo(552, 692, 606, 650); c.stroke(); }
  c.restore();
};
const stand = (c, who, x, y, size, p = {}, flip = 1) => { c.save(); c.translate(x, y); c.scale(size * flip, size); c.translate(-565, -1085); actor(c, who, p); c.restore(); };
const idle = (t, n = 0) => ({ down: 5 + 5 * wave(t, 2.4, n), armL: 2 * wave(t, 2.4, n + .3), head: 1.2 * wave(t, 2.4, n + .5), eye: BLINK(t, n) });
const stroll = (t, every = .5) => ({ legL: 13 * wave(t, every * 2), legR: -13 * wave(t, every * 2), armL: 10 * wave(t, every * 2), armR: -6 * wave(t, every * 2), air: 12 * Math.abs(wave(t, every * 2)), lean: 1.5 * wave(t, every * 2) });
const shuffle = (t, every = .55) => ({ lean: 2.6 * wave(t, every * 2), air: 9 * Math.abs(wave(t, every * 2)), armL: 8 * wave(t, every * 2), head: -2 * wave(t, every * 2) });
const JUMP = t => keys([[0, { air: 0, sq: 1, down: 5, armL: 0, armR: 0, hatY: 0, hat: 0, eye: 1, staff: 0 }], [.12, { sq: .93, down: 22, air: 0 }], [.18, { eye: 1.75 }], [.35, { air: 120, sq: 1.05, down: -4, armL: 62, armR: -62, staff: 16, hatY: -62, hat: -7 }], [.48, { air: 95, hatY: -105, hat: -12 }], [.63, { air: 0, sq: .93, down: 30, hatY: -70, hat: 6 }], [.77, { sq: 1, down: 5, hatY: 0, hat: 0, armL: 42, armR: -38 }], [1.7, { eye: 1.7, armL: 34, armR: -30, staff: 10 }], [2.2, { eye: 1, armL: 8, armR: 0, staff: 0 }]], t);

// ---------- things that appear in more than one shot
const CANDLES = [[850, 470, .75], [955, 330, .6], [1260, 320, .6], [1360, 460, .75]];
const candle = (c, t, x, y, s, lit, n = 0) => {
  prop(c, 'candle', x, y, s);
  if (lit > 0) {
    prop(c, 'flame', x + 1, y - 92 * s, s * lit * (.95 + .08 * Math.sin(t * 23 + n * 5)), 4 * Math.sin(t * 9 + n));
    glow(c, x, y - 90 * s, 270 * s * (1 + .05 * Math.sin(t * 17 + n)), '255,196,110', .75 * lit);
  }
};
const grimoire = (c, t, x, y, s, turn, open, power) => {
  glow(c, x, y, 400 * s * (1 + .08 * wave(t, 1.8)), '150,90,230', power);
  prop(c, 'grimoire', x, y, s, turn);
  if (open < 1) { // eyelid over the eye on the cover
    c.save(); c.translate(x, y); c.rotate(turn * D); c.scale(s, s); c.beginPath(); c.ellipse(4, -6, 54, 33, 0, 0, 7); c.clip();
    c.fillStyle = '#c4973d'; c.fillRect(-60, -46, 130, 74 * (1 - open)); c.strokeStyle = '#2b2430'; c.lineWidth = 6;
    c.beginPath(); const y0 = lerp(20, -36, open); c.moveTo(-52, y0 - 18); c.quadraticCurveTo(4, y0 + 14, 60, y0 - 18); c.stroke(); c.restore();
  } else glow(c, x + 4 * s, y - 6 * s, 95 * s, '200,240,120', power * .8);
};
const motes = (c, t, n, x0, y0, w, h, a, size = .22) => { for (let i = 0; i < n; i++) { const q = (t / (4 + 3 * rand(i)) + rand(i + 5)) % 1; prop(c, 'spark', x0 + rand(i + 11) * w + 20 * wave(t, 4, i), y0 + h * (1 - q), size * (.6 + .6 * rand(i + 3)), q * 160, a * Math.sin(q * Math.PI)); } };
const drift = (c, t, list) => { for (const [x, y, s, v] of list) prop(c, 'cloud', x + t * v, y, s); };
const along = q => { q = clamp(q) * (ROAD.length - 1); const i = Math.min(ROAD.length - 2, Math.floor(q)), f = q - i, [a, b] = [ROAD[i], ROAD[i + 1]]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), Math.atan2(b[0] - a[0], a[1] - b[1]) / D]; };

// ---------- the shots
const SHOTS = [
  { id: 'kingdom', name: 'A friendly kingdom', T: 8, still: 5.5, says: [[.8, 'Once upon a time, the Kingdom of Whazzoldoo was a friendly little place.']],
    draw(c, t) {
      const q = ease(seg(t, 0, 9));
      camera(c, 'kingdom', lerp(900, 1330, q), lerp(560, 430, q), lerp(1, 1.24, q));
      drift(c, t, [[420, 150, 1, 14], [960, 230, .75, 9], [1960, 170, .9, 11]]);
      for (const [x, y, n] of [[307, 480, 0], [505, 470, 1], [893, 455, 2]]) for (let i = 0; i < 4; i++) { const u = (t / 3 + i / 4 + n * .13) % 1; c.save(); c.globalAlpha = .55; fx(c, 'puff', x + 30 * u + 8 * wave(t, 2, i), y - 90 * u, .1 + .3 * u, i * 70, Math.sin(u * Math.PI)); c.restore(); }
      const step = (x, y, s, who, late, dir) => stand(c, who, x + dir * 17 * t, y, s, { ...stroll(t + late), ...(who === 'sd' ? { armR: -120 + 18 * wave(t, .7) } : {}) });
      step(700, 760, .17, 'sb', 0, 1); step(800, 768, .17, 'sa', .3, 1); step(1440, 710, .15, 'sd', .2, -1); step(1330, 850, .2, 'sc', .1, -1);
      glow(c, 500, 60, 1100, '255,232,170', .38);
    } },
  { id: 'library', name: 'The sleeping grimoire', T: 7.5, still: 5.9, says: [[.7, 'Its library hid a sleeping grimoire: an ancient book of powerful, evil spells.']],
    draw(c, t) {
      const q = ease(seg(t, 0, 7.5)), open = keys([[0, { o: 0 }], [4.6, { o: 0 }], [4.95, { o: 1 }], [5.2, { o: 1 }], [5.28, { o: .1 }], [5.4, { o: 1 }]], t).o;
      camera(c, 'library', 1100, lerp(480, 520, q), lerp(1, 1.62, q));
      veil(c, '#6a70b4', .62);
      CANDLES.forEach(([x, y, s], i) => candle(c, t, x, y + 10 * wave(t, 3, i), s, 1, i));
      grimoire(c, t, 1100, 520 - (open > .5 ? 4 * Math.abs(wave(t, .5)) : 0), .62, 0, open, .35 + .4 * open);
      motes(c, t, 16, 820, 250, 560, 460, .8);
    } },
  { id: 'theft', name: 'The theft', T: 8, still: 3.9, says: [[.5, 'Then one night, an evil mage crept in...'], [4.3, '...and stole it!']],
    draw(c, t) {
      const gone = seg(t, 6.1, 7.4), k = keys([[0, { x: 1980 }], [1.7, { x: 1980 }], [3.5, { x: 1440, arm: 0, lean: 0 }], [4.2, { x: 1400, arm: 76, lean: -7 }], [4.7, { arm: 80, lean: -8 }], [5.3, { arm: 62, lean: 3, x: 1420 }]], t);
      const held = ease(seg(t, 4.4, 5.3)), laugh = during(t, 5.1, 6.4, .2);
      camera(c, 'library', lerp(1100, 1200, ease(seg(t, 1.4, 4))), 520, lerp(1.45, 1.3, ease(seg(t, 1.4, 4))));
      const dark = lerp(.62, 1, seg(t, .5, 1.7));
      veil(c, '#6a70b4', dark); veil(c, '#8f93cc', (dark - .62) * 1.6);
      CANDLES.forEach(([x, y, s], i) => { const out = .5 + i * .3; candle(c, t, x, y + 10 * wave(t, 3, i), s, 1 - seg(t, out, out + .15), i); const u = seg(t, out + .1, out + 1.3); if (u > 0 && u < 1) fx(c, 'puff', x + 10 * wave(u, .6), y - 100 * s - 90 * u, .15 + .3 * u, u * 60, .5 * (1 - u)); });
      glow(c, 1140, 260, 640, '120,150,230', .3 * seg(t, .5, 1.7));
      const bx = lerp(1100, 1262, held) + 4 * laugh * Math.sin(t * 40), by = lerp(520, 590, held) - 90 * Math.sin(held * Math.PI) - 8 * laugh * Math.abs(Math.sin(t * 13));
      if (gone < .25) {
        stand(c, 'evil', k.x, 945, .68, { ...(t < 3.5 ? shuffle(t, .7) : idle(t)), armL: k.arm, lean: k.lean + 2 * laugh * Math.sin(t * 13), headY: -10 * laugh * Math.abs(Math.sin(t * 13)), eye: 1, eyes: fadeIn(t, 1.9, .2) * BLINK(t, 4), grin: fadeIn(t, 4.5, .4), look: t < 5 ? -1 : 0 });
        grimoire(c, t, bx, by, .62, -10 * held, 1, .7);
      }
      smoke(c, gone, 1390, 640, 330);
      if (gone > .3) motes(c, t, 6, 1000, 420, 220, 200, .5 * (1 - seg(t, 7.2, 8)));
    } },
  { id: 'escape', name: 'Across the moon', T: 5.5, still: 2.55, says: [[.5, 'He vanished into the night, back to his palace.']],
    draw(c, t) {
      const pos = u => [lerp(-150, 2360, u), 560 - 250 * Math.sin(u * Math.PI) + 16 * Math.sin(u * 20)], u = seg(t, .3, 4.9), [x, y] = pos(u);
      camera(c, 'moonsky', lerp(1020, 1180, ease(seg(t, 0, 6))), 440, lerp(1.04, 1.16, ease(seg(t, 0, 6))));
      glow(c, 1100, 430, 700, '250,236,180', .3 + .04 * wave(t, 3));
      for (let i = 16; i > 0; i--) { const back = u - i * .013; if (back > 0 && u < 1.2) { const p = pos(back); prop(c, 'smoke', p[0] - 60, p[1] + 10 * Math.sin(i), (.16 + .02 * i) * 1.3, i * 40, .55 * (1 - i / 17)); } }
      if (u > 0 && u < 1) {
        const tilt = -12 * Math.cos(u * Math.PI); c.save(); c.translate(x, y); c.rotate(tilt * D); c.scale(.8, .8 + .03 * wave(t, .5));
        grimoire(c, t, 318, 104, .42, 14, 1, .9); put(c, 'wide', 'flying');
        c.fillStyle = '#e4f79a'; c.shadowColor = '#d8f58a'; c.shadowBlur = 18; c.beginPath(); c.moveTo(136, -34); c.quadraticCurveTo(160, -32, 176, -44); c.quadraticCurveTo(166, -14, 136, -34); c.fill(); c.restore();
      }
    } },
  { id: 'academy', name: 'The king inspects the students', T: 9.5, still: 6.7, says: [[.6, 'So King Whazzol visited the Whazzol Magic Academy...'], [4.8, '...and carefully inspected each student.']],
    draw(c, t) {
      const q = ease(seg(t, .5, 4)), kx = keys([[0, { x: 330 }], [1.4, { x: 330 }], [3, { x: 640 }], [3.7, { x: 640 }], [4.5, { x: 890 }], [5.4, { x: 890 }], [6.2, { x: 1150 }], [7.2, { x: 1150 }], [8.8, { x: 1560 }]], t).x;
      camera(c, 'academy', 1100, lerp(430, 620, q), lerp(1, 1.3, q));
      const moving = (t > 1.4 && t < 3) || (t > 3.7 && t < 4.5) || (t > 5.4 && t < 6.2) || t > 7.2;
      stand(c, 'king', kx, 850, .56, { ...idle(t), ...(moving ? shuffle(t) : { head: 5 * wave(t, .9) }), lookY: 1, look: moving ? 1 : wave(t, .9), eye: BLINK(t, 2) });
      [['sa', 570], ['sb', 760], ['twin', 970], ['you', 1190], ['sc', 1400], ['sd', 1600]].forEach(([who, x], i) => {
        const near = clamp(1 - Math.abs(kx - x) / 150), p = { ...idle(t, i), headY: -9 * near };
        if (who === 'you') Object.assign(p, { hat: -15 * near * Math.abs(wave(t, .5)), head: 7 * near * wave(t, .5), armL: 30 * near, eye: near > .2 ? 1.5 : p.eye });
        else if (near > .2) Object.assign(p, { down: 5 - 9 * near, eye: 1.05 });
        stand(c, who, x, 965, .43, p);
      });
    } },
  { id: 'chosen', name: 'Your twin is chosen', T: 10.5, still: 2.9, extra: 7.9, says: [[.5, 'He chose the most exceptional mage of all: your twin!'], [5.5, 'Your twin was always much better at magic than you.']],
    draw(c, t) {
      const q = ease(seg(t, 4.9, 6.1));
      camera(c, 'academy', lerp(1010, 1150, q), 620, lerp(1.4, 1.55, q));
      const cheer = during(t, 1.3, 4.9, .4), a = keys([[0, { armR: 0, armL: 0, staff: 0 }], [.7, { armR: 0, armL: 0, staff: 0 }], [1.3, { armR: -118, armL: 72, staff: -6 }], [4.6, { armR: -118, armL: 72, staff: -6 }], [5.2, { armR: 0, armL: 0, staff: 0 }]], t);
      stand(c, 'king', 690, 890, .56, { ...idle(t), armL: 100 * cheer, armR: -70 * cheer, air: 26 * cheer * Math.abs(wave(t, .7)), happy: cheer > .3, look: 1 });
      [[1.4, 830, 420, 170], [1.9, 1130, 330, 200], [2.5, 960, 270, 230], [3.1, 1260, 440, 170], [3.6, 760, 300, 190], [4.0, 1050, 400, 220]].forEach(([s, x, y, r], i) => firework(c, seg(t, s, s + 1.2), x, y, r, i));
      stand(c, 'twin', 985, 940, .5, { ...idle(t), ...a, air: 16 * cheer * Math.abs(wave(t, .8)), happy: cheer > .3 || t > 6.5 });
      if (cheer > 0) for (let i = 0; i < 8; i++) { const w = t * 4 + i * .785, r = 90 + 20 * wave(t, 1, i); prop(c, SPARKS[i % 3], 1065 + r * Math.cos(w), 620 + r * Math.sin(w), .3, w * 60, cheer); }
      // your turn: a big wind-up for one drop of water
      const m = keys([[0, { armR: 0, armL: 0, staff: 0, down: 5, lean: 0, head: 0, hat: 0 }], [5.9, { armR: 0, armL: 0, staff: 0, down: 5, lean: 0, head: 0 }], [6.6, { armR: -112, armL: 66, staff: -6, down: -4, lean: -4 }], [7.1, { armR: -116, armL: 70, lean: -6 }], [7.3, { armR: -96, armL: 40, lean: 5, down: 14, hat: 0 }], [7.5, { hat: -12 }], [8.4, { armR: 0, armL: 0, staff: 4, lean: 0, down: 30, head: 9, hat: 6 }]], t);
      stand(c, 'you', 1330, 940, .5, { ...m, eye: t > 7.2 && t < 8.1 ? 1.6 : BLINK(t, 6), lookY: t > 8.1 ? 1 : 0, look: t < 5 ? -1 : 0, shut: t > 6.4 && t < 7.2 ? 1 : 0 });
      const hx = 1410, hy = 610, w = seg(t, 6.3, 7.2);
      if (w > 0 && w < 1) for (let i = 0; i < 6; i++) { const s = (w * 2 + i / 6) % 1; prop(c, 'spark2', hx + 90 * (1 - s) * Math.cos(i + w * 6), hy + 90 * (1 - s) * Math.sin(i + w * 6), .28 * s, s * 90); }
      const puff = seg(t, 7.2, 8.3); if (puff > 0 && puff < 1) for (let i = 0; i < 4; i++) fx(c, 'puff', hx + (i - 1.5) * 34 * ease(puff) * 1.4, hy - 40 * puff - 12 * (i % 2), .32 + .3 * puff, i * 60, 1 - puff);
      const d = seg(t, 7.4, 8.05); if (d > 0) { if (d < 1) fx(c, 'drop', hx + 14, hy + 325 * d * d, .4); else { const s = seg(t, 8.05, 8.5); for (let i = 0; i < 4; i++) fx(c, 'drop', hx + 14 + (i - 1.5) * 34 * s, 935 - 44 * Math.sin(s * Math.PI) * (1 + i % 2 * .5), .16, 0, s < 1 ? 1 : 0); } }
      label(c, 'Your twin', 985, 460, during(t, .9, 5.2)); label(c, 'You', 1330, 440, fadeIn(t, 5.4) * (1 - fadeIn(t, 10.2, .3)));
    } },
  { id: 'taken', name: 'Something in the night', T: 9.5, still: 5.95, says: [[.6, 'The king gave your twin one day to prepare.'], [4.6, 'But that night, something went wrong...']],
    draw(c, t) {
      const out = 1 - seg(t, 6.0, 6.15), gone = seg(t, 6.7, 8), q = ease(seg(t, 3.8, 5.4));
      camera(c, 'bedroom', lerp(1090, 1240, q), 560, lerp(1.16, 1.08, q));
      const rise = ease(seg(t, 4.4, 5.6));
      c.save(); c.beginPath(); for (const [x, y] of [[1302, 146], [1498, 146], [1546, 300], [1586, 534], [1214, 534], [1254, 300]]) c.lineTo(x, y); c.clip();
      if (rise > 0 && gone < .3) stand(c, 'evil', 1400, lerp(1150, 822, rise), .74, { eyes: fadeIn(t, 5, .3), grin: fadeIn(t, 5.7, .3), hat: 2 * wave(t, 2) }); c.restore();
      veil(c, '#8d86c8', lerp(.42, .98, 1 - out)); veil(c, '#9a96cc', .55 * (1 - out));
      if (rise > 0 && gone < .3) glow(c, 1400, 520, 330, '190,230,110', .22 * rise);
      candle(c, t, 1910, 580, .95, out); glow(c, 1910, 480, 900, '255,190,110', .32 * out);
      const pack = [760, 860]; [['map', .9], ['coin', 1.9], ['card2', 2.9]].forEach(([n, s], i) => { const u = seg(t, s, s + .9); if (u > 0 && u < 1) prop(c, n, lerp(1010, pack[0], u), lerp(700, 800, u) - 190 * Math.sin(u * Math.PI), (n === 'coin' ? 1 : .5) * (1 - .45 * seg(u, .7, 1)), -200 * u * (i % 2 ? 1 : -1)); });
      const hop = [.9, 1.9, 2.9].reduce((s, a) => s + Math.sin(Math.PI * seg(t, a + .85, a + 1.15)), 0);
      c.save(); c.translate(pack[0], 950); c.scale(1 + .06 * hop, 1 - .08 * hop); prop(c, 'pack', 0, -100, .95); c.restore();
      if (gone < .22) { const toss = [.9, 1.9, 2.9].reduce((s, a) => s + Math.sin(Math.PI * seg(t, a - .2, a + .5)), 0); stand(c, 'twin', 1080, 945, .56, { ...idle(t), armL: 70 * toss, happy: t < 4.2, look: t > 5.4 ? 1 : -1, ...(t > 6.05 ? { ...JUMP(t - 6.05), look: 1 } : {}) }); }
      else { const u = seg(t, 7.3, 9.2); if (u > 0) prop(c, 'leaf', 1080 + 70 * Math.sin(u * 9) * (1 - u), lerp(560, 872, ease(u)), 1.15, 60 * Math.sin(u * 9) + 40 * u); }
      if (gone > .3) glow(c, 1080, 700, 420, '170,190,255', .3 * seg(gone, .3, 1));
      smoke(c, gone, 1080, 700, 300, 7);
      label(c, 'Your twin', 1080, 415, during(t, .7, 3.9));
    } },
  { id: 'missing', name: 'No sign of your twin', T: 11, still: 2.9, extra: 7.6, says: [[.6, 'At the gifting ceremony, your twin was nowhere to be found!'], [5.4, 'You asked all around the room, but no one knew.']],
    draw(c, t) {
      const q = ease(seg(t, 4.8, 6.2)), look = wave(t, 1.6);
      camera(c, 'hall', lerp(1100, 1180, q), lerp(500, 560, q), lerp(1, 1.16, q));
      stand(c, 'king', 1100, 805, .5, { ...idle(t), look, head: 5 * look, armL: 22 + 14 * fadeIn(t, 1.4) });
      veil(c, '#a89cc8', .4 * (1 - q));
      c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = .55 * (1 - q); const g = c.createLinearGradient(0, 0, 0, 940); g.addColorStop(0, 'rgba(255,240,190,.1)'); g.addColorStop(1, 'rgba(255,240,190,.85)'); c.fillStyle = g; c.beginPath(); c.moveTo(1060, 0); c.lineTo(1140, 0); c.lineTo(1300, 905); c.ellipse(1100, 905, 200, 38, 0, 0, Math.PI); c.closePath(); c.fill(); c.restore();
      const mark = (x, y, s, size = .8) => { const a = seg(t, s, s + .3), o = 1 - seg(t, s + 1.7, s + 2.1); prop(c, 'glyphq', x, y - 8 * wave(t, 1.2, s), size * pop(a), 6 * wave(t, 1.4, s), a > 0 ? o : 0); };
      const shrug = s => { const k = during(t, s, s + 1.7, .25); return { armL: 58 * k, armR: -58 * k, head: 10 * k * Math.sin((t - s) * 13) }; };
      stand(c, 'sa', 1480, 925, .44, { ...idle(t, 1), ...shrug(6.6), look: -1 }); stand(c, 'sb', 1690, 935, .44, { ...idle(t, 2), ...shrug(8.4), look: -1 });
      stand(c, 'sd', 470, 925, .44, { ...idle(t, 3), ...shrug(1.6), look: 1 });
      const hx = keys([[0, { x: 700 }], [4.9, { x: 700 }], [6.4, { x: 1310 }]], t).x, walk = t > 4.9 && t < 6.4;
      stand(c, 'you', hx, 950, .46, { ...idle(t), ...(walk ? stroll(t, .3) : { look: t < 4.9 ? wave(t, 1.8) : 1, head: t < 4.9 ? 6 * wave(t, 1.8) : 3, armL: t > 6.4 ? 26 * Math.abs(wave(t, 1.6)) : 0 }) });
      mark(1100, 380, 1.3, 1); mark(470, 480, 1.7); mark(700, 500, 2.4); mark(1480, 480, 6.7); mark(1690, 490, 8.5); mark(1310, 500, 9);
      label(c, 'You', hx, 470, during(t, .5, 2.2));
      c.save(); c.translate(lerp(1100, 1080, q), 1078 + 44 * q); c.scale(.8, .8); put(c, 'wide', 'crowd', 0, -430 + 5 * wave(t, 2)); c.restore();
    } },
  { id: 'mixup', name: 'The mix-up', T: 9.5, still: 3.75, says: [[.5, 'But you look so much like your twin...'], [4.3, '...that King Whazzol thought YOU were the chosen one!']],
    draw(c, t) {
      const q = ease(seg(t, 0, 1.6)), p = ease(seg(t, .9, 1.4)), glad = fadeIn(t, 5);
      camera(c, 'hall', 1100, 600, lerp(1.3, 1.42, q));
      stand(c, 'king', 840, 945, .66, { ...idle(t), ...(t > 5 ? { air: 20 * Math.abs(wave(t, .8)) } : {}), look: 1, armR: -58 * p, staff: 40 * p, armL: 85 * glad, eye: t > .7 && t < 1.8 ? 1.5 : BLINK(t, 1), happy: t > 1.9 });
      const s = seg(t, 2.35, 9);
      stand(c, 'you', 1400, 950, .56, { ...idle(t), ...(t < 2.35 ? { look: wave(t, 1.5), head: 5 * wave(t, 1.5) } : t < 5 ? { ...JUMP(t - 2.35), look: -1 } : { look: Math.round(wave(t, 1.6)), armL: 12, eye: 1.25, hat: 4 * wave(t, 1.3) }) });
      if (s > 0) fx(c, 'bang', 1560, 480, .62 * pop(seg(t, 2.4, 2.65)), 10 + 5 * Math.sin(t * 16) * (1 - seg(t, 2.6, 3.4)), 1 - seg(t, 4, 4.3));
      bubble(c, 'There you are!', 1030, 385, 905, 560, pop(seg(t, 1, 1.35)) * (1 - seg(t, 4.1, 4.3)));
      bubble(c, 'Who, me?', 1430, 385, 1400, 505, pop(seg(t, 5.2, 5.5)) * (1 - seg(t, 9.2, 9.5)), 50);
      if (t > 4.6) for (let i = 0; i < 46; i++) { const u = ((t - 4.6) / 3.4 + rand(i) * .5) % 1.2; prop(c, SPARKS[i % 3], 460 + rand(i + 40) * 1280 + 24 * wave(t, 1.6, i), 260 + 760 * u, .44, u * 300 + i * 30, u < 1 ? fadeIn(t, 4.6 + rand(i), .3) * .95 : 0); }
    } },
  { id: 'gifts', name: 'Gifts from the king', T: 8.5, still: 6, says: [[.5, 'He gave you 150 tokens, three new spells and a map...']],
    draw(c, t) {
      camera(c, 'hall', 1100, 575, lerp(1.0, 1.06, ease(seg(t, 0, 8.5))));
      veil(c, '#a493c6', .62); glow(c, 1100, 620, 760, '255,232,170', .7);
      c.save(); c.globalCompositeOperation = 'screen'; c.translate(1100, 640); c.rotate(t * .12); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillStyle = 'rgba(255,238,180,.13)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-95, -1200); c.lineTo(95, -1200); c.fill(); } c.restore();
      const joy = fadeIn(t, 4.6), gifts = [['bag', 690, 760, .95, '150 tokens', .7], ['card1', 770, 435, .8, 'Surprise', 1.6], ['card2', 1100, 335, .8, 'Cheer', 2.2], ['card3', 1430, 435, .8, 'Joyful', 2.8], ['map', 1510, 770, .9, 'A map', 3.6]];
      gifts.forEach(([n, x, y, s, text, at0], i) => {
        const u = seg(t, at0, at0 + .5), e = pop(u), b = 9 * wave(t, 2.6, i * .4); if (u <= 0) return;
        glow(c, x, y, 230, '255,240,190', .5 * e); prop(c, n, lerp(1100, x, e), lerp(700, y, e) + b, s * clamp(e, 0, 1.15), 5 * wave(t, 3, i * .5) + 200 * (1 - u));
        if (n === 'bag') for (let j = 0; j < 7; j++) { const v = seg(t, at0 + .4 + j * .08, at0 + 1.5 + j * .08); if (v > 0 && v < 1) prop(c, 'coin', x + (j - 3) * 46 * v, y - 70 - 190 * Math.sin(v * Math.PI) + 90 * v, .8, v * 300, 1 - seg(v, .8, 1)); }
        const f = seg(t, at0 + .1, at0 + .9); if (f > 0 && f < 1) for (let j = 0; j < 8; j++) prop(c, 'spark', x + 170 * ease(f) * Math.cos(j * .785), y + 170 * ease(f) * Math.sin(j * .785), .4 * (1 - f), f * 120);
        c.save(); c.globalAlpha = fadeIn(t, at0 + .35, .3); letters(c, text, x, y + (n[0] === 'c' ? 142 : n === 'bag' ? 140 : 122) + b, 38); c.restore();
      });
      stand(c, 'you', 1100, 965, .5, { ...idle(t), look: t < 4.4 ? (t < 1.5 ? -1 : t < 2.1 ? -1 : t < 3.4 ? 0 : 1) : 0, lookY: t > 1.5 && t < 3.5 ? -1 : 0, eye: t < 4.4 ? 1.3 : 1, happy: t > 4.8, armL: 70 * joy, armR: -80 * joy, air: 46 * joy * Math.abs(wave(t, .9)) });
    } },
  { id: 'road', name: 'The journey begins', T: 12, still: 2.3, extra: 9.3, says: [[.5, '...and off you went with your staff and supplies...'], [5.6, '...to take back the grimoire!']],
    draw(c, t) {
      const q = ease(seg(t, 3.4, 7)), far = seg(t, 0, 12) * .25 + .045, [x, y, dir] = along(far), w = t / .42 * Math.PI;
      camera(c, 'fromabove', lerp(x + 60, 1500, q), lerp(y - 20, 708, q), Math.exp(lerp(Math.log(1.45), Math.log(PW / 3000), q)));
      const line = ease(seg(t, 6.2, 9));
      if (line > 0) { c.save(); c.lineCap = 'round'; c.lineWidth = 15; c.strokeStyle = '#c63f45'; for (let u = far + .05, i = 0; u < lerp(far, .955, line); u += .021, i++) { const a = along(u), b = along(u + .009); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.restore(); }
      const doom = fadeIn(t, 8.4, .8); if (doom > 0) { glow(c, 2640, 270, 620, '70,40,110', .6 * doom, 'multiply'); glow(c, 2640, 262, 330 * (1 + .1 * wave(t, 1.3)), '160,240,110', .55 * doom); }
      c.save(); c.translate(x, y); const s = lerp(.36, .5, q); c.scale(s, s); topMage(c, 0, 0, { dir, step: Math.sin(w), swing: .8 * Math.sin(w), bob: .02 * Math.abs(Math.cos(w)), hat: 3.5 * Math.sin(w + .6), lift: 4 * Math.abs(Math.cos(w)), staff: 2.4 * Math.sin(w) }); c.restore();
      label(c, 'You', x, y - 175, fadeIn(t, 7.2), 74);
      if (doom > 0) { c.save(); c.globalAlpha = doom; letters(c, 'The evil mage lives here', 2470, 600, 74); c.restore(); }
    } },
  { id: 'title', name: 'Title screen', T: 9.5, still: 5, says: [[3, 'Press any button to start']],
    draw(c, t) {
      camera(c, 'kingdom', 1020, 520, lerp(1.1, 1.04, ease(seg(t, 0, 4))));
      drift(c, t, [[1230, 190, .7, 8], [1950, 150, .9, 10]]);
      veil(c, '#ffe2bd', .4); glow(c, 1900, 420, 1100, '255,190,120', .42);
      stand(c, 'you', 1160, 965, .53, { ...idle(t), hat: 1.4 * wave(t, 2.4, .5), happy: during(t, 3.2, 5, .1) > .5, armL: 105 * during(t, 3, 5.2, .5) + 14 * during(t, 3, 5.2, .5) * wave(t, .5) });
      for (let i = 0; i < 4; i++) { const u = (t / 2.4 + i / 4) % 1; prop(c, 'spark', 1240 + [-30, 34, 8, -10][i], 590 - 60 * u, .36 * Math.sin(u * Math.PI), u * 60); }
      const u = seg(t, 1, 1.7), e = pop(u);
      if (u > 0) { c.save(); c.translate(740, 325 + 5 * wave(t, 3.4)); c.rotate(-1.5 * D); c.scale(.68 * e, .68 * e); put(c, 'wide', 'title'); c.restore(); }
      const f = seg(t, 1.35, 2.5); if (f > 0 && f < 1) for (let j = 0; j < 20; j++) { const w = j / 20 * TAU; prop(c, SPARKS[j % 3], 770 + 680 * ease(f) * Math.cos(w), 325 + 270 * ease(f) * Math.sin(w), .6 * (1 - f), f * 160); }
      motes(c, t, 10, 220, 150, 1100, 400, .8 * fadeIn(t, 2), .3);
    } },
];
{ let at0 = 0; for (const s of SHOTS) { s.start = at0; at0 += s.T; } }
const LENGTH = SHOTS.at(-1).start + SHOTS.at(-1).T;

// ---------- the storybook page. Each new picture bleeds in like wet paint.
const BLEED = 1.1, MW = 230, MH = 109;
const layer = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k.getContext('2d', { willReadFrequently: w === MW }); };
let pic, wet, mask, spread, blot;
const setup = () => {
  pic = layer(PW, PH); wet = layer(PW, PH); mask = layer(MW, MH); blot = mask.createImageData(MW, MH); spread = new Float32Array(MW * MH);
  const lump = (x, y, n) => { const X = Math.floor(x), Y = Math.floor(y), f = ease(x - X), g = ease(y - Y), r = (a, b) => rand(a * 7.3 + b * 31.7 + n); return lerp(lerp(r(X, Y), r(X + 1, Y), f), lerp(r(X, Y + 1), r(X + 1, Y + 1), f), g); };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) spread[y * MW + x] = .42 * Math.hypot(x / MW - .5, (y / MH - .5) * .7) * 1.6 + .4 * lump(x / 30, y / 30, 1) + .18 * lump(x / 9, y / 9, 2);
};
const film = (c, t) => {
  if (!pic) setup();
  t = clamp(t, 0, LENGTH - .001); boil = Math.floor(t * 6) % 3;
  let n = SHOTS.length - 1; while (SHOTS[n].start > t) n--;
  const s = SHOTS[n], u = t - s.start;
  const paintShot = (k, shot, time) => { k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.clearRect(0, 0, PW, PH); shot.draw(k, time); k.setTransform(1, 0, 0, 1, 0, 0); };
  const soak = clamp(u / BLEED);
  if (n && soak < 1) paintShot(pic, SHOTS[n - 1], SHOTS[n - 1].T + u);
  else if (soak < 1) pic.clearRect(0, 0, PW, PH);
  if (soak < 1) {
    paintShot(wet, s, u); const edge = ease(soak) * 1.25;
    for (let i = 0; i < spread.length; i++) blot.data[i * 4 + 3] = clamp((edge - spread[i]) * 9) * 255;
    mask.putImageData(blot, 0, 0); wet.globalCompositeOperation = 'destination-in'; wet.imageSmoothingQuality = 'high'; wet.drawImage(mask.canvas, 0, 0, PW, PH); pic.drawImage(wet.canvas, 0, 0);
  } else paintShot(pic, s, u);
  pic.globalCompositeOperation = 'destination-in'; pic.drawImage(IMG.edge, 0, 0); pic.globalCompositeOperation = 'source-over';
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(IMG.page, 0, 0); c.drawImage(pic.canvas, PX, PY);
  s.says.forEach(([from, text], i) => {
    const to = s.says[i + 1]?.[0] ?? s.T + .25, words = text.split(' '); if (u < from || u > to) return;
    c.save(); c.font = `700 58px ${HAND}`; c.textBaseline = 'middle'; c.fillStyle = '#2f2733'; const fit = Math.min(1, 1700 / c.measureText(text).width);
    c.font = `700 ${58 * fit}px ${HAND}`; let x = 960 - c.measureText(text).width / 2;
    words.forEach((w, j) => { const a = fadeIn(u, from + j * .13, .35); c.globalAlpha = a * (1 - fadeIn(u, to - .3, .3)); c.fillText(w, x, 988 + 10 * (1 - a)); x += c.measureText(w + ' ').width; }); c.restore();
  });
};
