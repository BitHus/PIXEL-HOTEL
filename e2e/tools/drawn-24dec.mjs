// The drawn close looks alone (no game): node e2e/tools/drawn-24dec.mjs <port> <out.png> tap|fish
import { chromium } from 'playwright';
const [port = '5417', out = 'tools/out/drawn.png', what = 'tap'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: what === 'tap' ? 1460 : 1010, height: what === 'tap' ? 800 : 700 }, deviceScaleFactor: 1.5 });
p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
p.on('pageerror', (e) => console.log('PAGE', String(e)));
await p.route('**/drawn-blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#7ab"></body>' }));
await p.goto(`http://127.0.0.1:${port}/drawn-blank.html`);
console.log(await p.evaluate(async (what) => {
  const ms = [];
  const put = (c, x, w, h) => { c.style.cssText = `position:absolute;left:${x}px;top:8px;width:${w}px;height:${h}px`; document.body.append(c); };
  const film = (d, l, x, w, h, ...at) => {
    for (let f = 0; f < 60; f++) { const t0 = performance.now(); d.draw(l, ...at, 1000 + f * 16); ms.push(performance.now() - t0); }
    put(d.canvas, x, w, h);
  };
  if (what === 'tap') {
    const { TapDrawing, tapPlace } = await import('/src/three/tavern/pourDraw.ts');
    const base = { slot: 0, drink: '#f0a020', band: { bottom: 72, height: 11 }, previous: null, run: false, spit: false, result: null, phase: 'idle', level: 0, guest: { skin: '#f0c8a0', shirt: '#e8dcc0' } };
    [base, { ...base, level: 0.42, run: true, phase: 'filling' }, { ...base, level: 0.775, result: 'perfect' }, { ...base, level: 1, run: true, phase: 'over', slot: 1, previous: 0.5, drink: '#8f4a2c' }]
      .forEach((l, i) => film(new TapDrawing(), l, i * 366, 360, 780, tapPlace(360, 780, 648)));
  } else {
    const { PostDrawing } = await import('/src/three/game/fishPostDraw.ts');
    const base = { phase: 'wait', nibble: false, reel: null, rank: null, chest: null, tension: 0, catching: false, held: false, end: null };
    const reel = { fishPos: 0.52, boxPos: 0.5, boxSize: 0.24, fill: 0.42 };
    [base, { ...base, phase: 'bite' }, { ...base, phase: 'reel', reel, catching: true, held: true }, { ...base, phase: 'reel', reel: { ...reel, fishPos: 0.8, fill: 0.2 }, tension: 0.9, rank: '#b55088' }, { ...base, end: 'caught' }, { ...base, end: 'away' }]
      .forEach((l, i) => film(new PostDrawing(), l, i * 168, 160, 640, 160, 640));
  }
  ms.sort((a, b) => a - b);
  return `ms per frame: median ${ms[ms.length >> 1].toFixed(2)}, worst ${ms.at(-1).toFixed(1)}`;
}, what));
await p.screenshot({ path: out });
await b.close();
