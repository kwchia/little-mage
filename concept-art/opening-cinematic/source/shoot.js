// node shoot.js stills out.jpg t t t...   contact sheet of single moments
// node shoot.js panels dir                one picture per storyboard panel
// node shoot.js film dir from to          the frames between two moments, 30 a second
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const DIR = path.resolve(__dirname, '../live'), [mode, out, ...rest] = process.argv.slice(2);
const TYPE = { '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.ttf': 'font/ttf' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(DIR, q.url); if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!DOCTYPE html><canvas id=a width=1920 height=1080></canvas><canvas id=b></canvas>'); } if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', TYPE[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/`);
  for (const f of ['rig.js', 'frames.js', 'cinematic.js']) await p.addScriptTag({ url: f });
  const info = await p.evaluate(async () => { const f = new FontFace('Gaegu', 'url(Gaegu.ttf)', { weight: 700 }); await f.load(); document.fonts.add(f); await loadFilm(''); return { LENGTH, shots: SHOTS.map(({ id, start, T, still, extra, name, says }) => ({ id, start, T, still, extra, name, says })) }; });
  const save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  const one = (t, w) => p.evaluate(([t, w]) => { const A = a.getContext('2d', { willReadFrequently: true }); film(A, t); if (!w) return a.toDataURL('image/jpeg', .95); b.width = w; b.height = w * 9 / 16; const B = b.getContext('2d'); B.imageSmoothingQuality = 'high'; B.drawImage(a, 0, 0, b.width, b.height); return b.toDataURL('image/jpeg', .88); }, [t, w]);
  if (mode === 'stills') save(out, await p.evaluate(ts => { const W = 660, H = 371, N = 3; b.width = W * N; b.height = H * Math.ceil(ts.length / N); const B = b.getContext('2d'); B.imageSmoothingQuality = 'high'; ts.forEach((t, i) => { film(a.getContext('2d'), t); B.drawImage(a, i % N * W, Math.floor(i / N) * H, W, H); }); return b.toDataURL('image/jpeg', .9); }, rest.map(Number)));
  if (mode === 'panels') { fs.mkdirSync(out, { recursive: true }); for (const s of info.shots) for (const [k, t] of [['', s.still], ['-2', s.extra]]) if (t) save(`${out}/${s.id}${k}.jpg`, await one(s.start + t, 1280)); }
  if (mode === 'film') { fs.mkdirSync(out, { recursive: true }); const [from, to] = rest.map(Number); for (let i = Math.round(from * 30); i < Math.round(to * 30); i++) save(`${out}/${String(i).padStart(5, '0')}.jpg`, await one(i / 30)); }
  console.log(JSON.stringify(info)); await b.close(); srv.close();
})();
