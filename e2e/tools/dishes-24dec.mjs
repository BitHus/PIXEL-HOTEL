// Every dish in the pan and finished (three/drawn/dishDraw.ts), without the game. node e2e/tools/dishes-24dec.mjs <port> <out.png>
import { chromium } from 'playwright';
const [port = '5417', out = 'tools/out/dishes.png'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1720, height: 1500 } });
p.on('pageerror', (e) => console.log(String(e)));
await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
await p.goto(`http://${process.env.HOST ?? '127.0.0.1'}:${port}/blank.html`);
await p.evaluate(async () => {
  const { StoveDrawing } = await import('/src/three/drawn/stoveDraw.ts');
  const { panelView } = await import('/src/three/drawn/place.ts');
  const { dishArt, DISHES, servedDish } = await import('/src/three/drawn/dishDraw.ts');
  for (let i = 0; i < 2; i++) { // the pictures load once
    for (const id of [...Object.keys(DISHES), 'root_pot_leek', 'root_roast_beet', 'fruit_glaze_pepper', 'fish_pie_mudfin']) servedDish(document.createElement('canvas').getContext('2d'), id, 0, 0, 64);
    await new Promise((r) => setTimeout(r, 1500));
  }
  const v = panelView({ mid: 560, wide: 520, top: 262, foot: 620 }, 168, 116);
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:4px;display:flex;flex-wrap:wrap;gap:3px;align-content:flex-start;background:#444;font:10px sans-serif;color:#fff';
  for (const id of [...Object.keys(DISHES), 'root_pot_leek', 'root_roast_beet', 'fruit_glaze_pepper', 'fish_pie_mudfin']) for (const ready of [0, 1]) {
    const d = new StoveDrawing();
    const box = document.createElement('div');
    d.canvas.style.cssText = 'display:block;width:168px;height:116px';
    box.append(d.canvas, id);
    document.body.append(box);
    d.draw({ dish: dishArt(id), mode: ready ? 'ready' : 'work', done: 0.4, turn: 0, green: [207, 288], tone: 'plain', cook: { skin: '#f0c8a0', shirt: '#b0474c' } }, v, 1000, true);
  }
});
await p.screenshot({ path: out, fullPage: true });
await b.close();
