// WORLD MARK FAMILY sheet (4 Dec): every look of the family drawn by the REAL layer (core/worldMarks3d.ts + worldMarks.css) on a plain page,
// no game boot: 1x on a dark and a bright ground, and 3x. node e2e/tools/markers-4dec-sheet.mjs (vite dev on :5199).
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_EXE || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const page = await (await b.newContext({ viewport: { width: 412, height: 420 }, deviceScaleFactor: 3 })).newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
await page.goto('http://localhost:5199/privacy.html');
const draw = () => page.evaluate(async () => {
  await import('/src/ui/ui.css');
  const W = await import('/src/three/core/worldMarks.ts');
  const { WorldMarks3d } = await import('/src/three/core/worldMarks3d.ts');
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#262b44;font-family:var(--font);color:#ead4aa;font-size:11px';
  const ui = document.createElement('div');
  ui.id = 'ui';
  ui.style.cssText = 'position:relative;width:412px;height:420px;overflow:hidden';
  const bright = document.createElement('div');
  bright.style.cssText = 'position:absolute;left:0;top:140px;width:412px;height:140px;background:#e4a672';
  const wood = document.createElement('div');
  wood.style.cssText = 'position:absolute;left:0;top:280px;width:412px;height:140px;background:#733e39';
  ui.append(bright, wood);
  document.body.appendChild(ui);
  const layer = new WorldMarks3d(ui, (p) => ({ x: p.x, y: p.y }));
  const list = [
    ['busy 10%', W.stationMark(1, 'working', 0.1)],
    ['busy 60%', W.stationMark(2, 'working', 0.6)],
    ['ready', W.stationMark(3, 'ready', 1)],
    ['low', W.stockMark({ uid: 4, level: 'low', count: 2, near: false, name: 'Tap' })],
    ['empty', W.stockMark({ uid: 5, level: 'empty', count: 0, near: false, name: 'Tap' })],
    ['at taps', W.stockMark({ uid: 6, level: 'ok', count: 7, near: true, name: 'Tap' })],
    ['order', W.orderMark(7, 'root_ale', false)],
    ['on tray', W.orderMark(8, 'root_ale', true)],
    ['guide', W.guideMark(9)],
  ];
  const spots = [];
  list.forEach(([name, mark], i) => {
    const x = 28 + i * 44.5;
    for (const [row, y] of [[0, 70], [1, 210], [2, 350]]) {
      spots.push({ mark: { ...mark, thing: `${mark.thing}:${row}` }, top: { x, y }, distPx: null });
      const t = document.createElement('div');
      t.textContent = name;
      t.style.cssText = `position:absolute;left:${x - 22}px;top:${y + 8}px;width:44px;text-align:center;font-size:8px;color:${row === 1 ? '#262b44' : '#ead4aa'}`;
      ui.appendChild(t);
      // the invisible 44 px touch box, drawn here as a faint dashed square in the last row only
      if (row === 2) {
        const q = document.createElement('div');
        q.style.cssText = `position:absolute;left:${x - 22}px;top:${y - W.MARK.gap - 10 - 22}px;width:44px;height:44px;box-sizing:border-box;border:1px dashed rgba(234,212,170,0.25)`;
        ui.appendChild(q);
      }
    }
  });
  layer.frame(spots, 412, 420);
  await new Promise((r) => setTimeout(r, 1200));
  layer.frame(spots, 412, 420);
});
// vite may reload the page once while it prepares a module: try again.
for (let i = 0; i < 3; i++) {
  try {
    await draw();
    break;
  } catch {
    await page.waitForTimeout(3000);
  }
}
await page.waitForTimeout(800);
await page.screenshot({ path: 'docs/art-sheets/markers-4dec-family-sheet.png' });
await b.close();
