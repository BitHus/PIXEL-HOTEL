// H3 snap guides look (phone). Usage: PW_CHROMIUM=... node e2e/_buildguides_shot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5206';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3500);
await page.evaluate(async () => {
  const p = window.__ph3d;
  await p.api.buyCatalog('crate');
  p.build.setItems(await p.api.getItems());
  await p.inventory.refresh();
});
await page.keyboard.press('b');
await page.waitForTimeout(600);
const info = await page.evaluate(async () => {
  const p = window.__ph3d;
  p.build.startPlacing('crate');
  const table = p.view.items.find((i) => i.typeId === 'table');
  p.build.placer.moveTo({ x: table.x, y: table.y + 128 });
  const lines = [];
  p.stage.scene.traverse((o) => o.name === 'align-guides' && lines.push([o.visible, o.geometry.attributes.position?.count ?? 0]));
  const T = p.view.topOf(table.uid);
  p.rig.frame([T.clone().set(192 / 32, 0, 400 / 32), T.clone().set(192 / 32, 0, 300 / 32)], { x: 0, y: 150, w: 360, h: 400 }, 1.6);
  return { lines, table: [table.x, table.y], ghost: p.build.placer.center };
});
await page.waitForTimeout(1200);
console.log(JSON.stringify(info), errors);
await page.screenshot({ path: `${out}/bg-phone-guides.png` });
await browser.close();
