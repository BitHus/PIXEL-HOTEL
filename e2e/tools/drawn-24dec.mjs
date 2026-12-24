// The drawn close looks alone (no game): node e2e/tools/drawn-24dec.mjs <port> <out.png> tap|fish|kitchen
import { chromium } from 'playwright';
const [port = '5417', out = 'tools/out/drawn.png', what = 'tap'] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: { tap: 1460, kitchen: 2190 }[what] ?? 3290, height: what === 'kitchen' ? 410 : 800 }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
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
    const { TapDoll } = await import('/src/three/tavern/tapDoll3d.ts');
    const { lookOf } = await import('/src/three/people/look3d.ts');
    const plain = { skin: 30, hair: 5, hairStyle: 'short', shirt: 7, legs: 23, shoes: 6, top: 'tunic', bottoms: 'trousers' };
    const looks = [plain, { ...plain, skin: 4, top: 'striped_shirt', shirt: 14, hat: 'straw_hat', outer: 'belt' }, { ...plain, top: 'ember_robe', hat: 'gold_crown', back: 'moth_wings' }, { ...plain, top: 'doublet', hat: 'pointed_hat', shirt: 16, face: 'spectacles', hand: 'tankard' }];
    const dolls = looks.map((l) => { const d = new TapDoll(); d.ready(lookOf(l, true)); return d.draw; });
    const base = { slot: 0, drink: '#f0a020', band: { bottom: 72, height: 11 }, previous: null, run: false, spit: false, result: null, phase: 'idle', level: 0 };
    [base, { ...base, level: 0.42, run: true, phase: 'filling' }, { ...base, level: 0.775, result: 'perfect' }, { ...base, level: 1, run: true, phase: 'over', slot: 1, previous: 0.5, drink: '#8f4a2c' }]
      .forEach((l, i) => film(new TapDrawing(), { ...l, doll: dolls[i] }, i * 366, 360, 780, tapPlace(360, 780, 648)));
  } else if (what === 'kitchen') {
    const { StoveDrawing, STOVE_VIEW } = await import('/src/three/drawn/stoveDraw.ts');
    const { panelView } = await import('/src/three/drawn/place.ts');
    const { BrewDrawing, BREW_VIEW } = await import('/src/three/drawn/brewDraw.ts');
    const v = panelView(STOVE_VIEW, 360, 394);
    const { dishArt } = await import('/src/three/drawn/dishDraw.ts');
    const base = { dish: dishArt('potato_stew'), mode: 'work', done: 0.35, turn: 0, green: [207, 288], tone: 'plain', cook: { skin: '#f0c8a0', shirt: '#b0474c' } };
    [base, { ...base, mode: 'stir', turn: 150 }, { ...base, mode: 'stir', turn: 262, tone: 'good' }, { ...base, mode: 'ready', done: 1 }].forEach((l, i) => film(new StoveDrawing(), l, i * 366, v.w, v.h, v));
    [{ mode: 'work', done: 0.4 }, { mode: 'ready', done: 1 }].map((l) => ({ drink: '#c8702c', brewer: base.cook, ...l })).forEach((l, i) => film(new BrewDrawing(), l, (i + 4) * 366, v.w, v.h, panelView(BREW_VIEW, 360, 394)));
  } else {
    throw new Error('the drawn fishing box is gone: fishing is in the world, see fishworld-24dec.mjs');
  }
  ms.sort((a, b) => a - b);
  return `ms per frame: median ${ms[ms.length >> 1].toFixed(2)}, worst ${ms.at(-1).toFixed(1)}`;
}, what));
await p.screenshot({ path: out });
await b.close();
