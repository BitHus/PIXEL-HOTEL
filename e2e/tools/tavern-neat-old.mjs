// OP-3 look tool (17 Dec): an OLD tavern's kitchen (open annex, and after 'Keep mine') at a phone size, from the save texts that
// e2e/tools/tavern-neat-saves.ts writes. node e2e/tools/tavern-neat-old.mjs <port> <tag> <savesDir> [w] [h]
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const port = process.argv[2] ?? '5391';
const tag = process.argv[3] ?? 'before';
const dir = process.argv[4];
const W = Number(process.argv[5] ?? 412), H = Number(process.argv[6] ?? 915);
const out = 'docs/art-sheets/tavern-neat-17dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one&square=0`;
// The save key: a fresh game writes it.
let key = null;
let all = {};
{
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(3500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 40000 });
  await page.waitForTimeout(1500);
  key = await page.evaluate(() => Object.keys(localStorage).find((k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && v.version && v.state && v.state.player; } catch { return false; } }));
  all = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  await ctx.close();
}
console.log('save key', key);
for (const name of ['annex', 'keep']) {
  const text = readFileSync(`${dir}/${name}.txt`, 'utf8');
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([k, t, all]) => { if (!sessionStorage.getItem('seeded')) { for (const [a, b] of Object.entries(all)) localStorage.setItem(a, b); localStorage.setItem(k, t.replace('"savedAt":1,', '"savedAt":' + Date.now() + ',').replace('"savedAt":2,', '"savedAt":' + Date.now() + ',')); localStorage.setItem('ph3d:pixel-hotel.world-epoch', '1'); localStorage.setItem('ph3d:updateLettersOff', '1'); sessionStorage.setItem('seeded', '1'); } }, [key, text, all]);
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/debug-${name}.png` });
  console.log(await page.evaluate(() => document.body.innerText.slice(0, 400)));
  await page.addStyleTag({ content: '.guide-card,.guide3d,.place-ribbon,.ui-panel.layout-offer{display:none!important}' });
  console.log(name, await page.evaluate(() => `${window.__ph3d?.view?.room?.kind} apart=${window.__ph3d?.view?.room?.backRooms} annex=${window.__ph3d?.view?.room?.annexAbove}`));
  await page.evaluate(() => { const r = window.__ph3d.rig; r.resetYaw(); r.pan = () => {}; r.jumpTo = () => {}; const fr = r.frame.bind(r); r.frame = () => r.camera.zoom; window.__frame = fr; });
  await page.waitForTimeout(2000);
  for (const [n, x, z, half] of [['kitchen', 9, 1.5, 4], ['hearth', 9, 1, 2.2]]) {
    await page.evaluate(([x, z, half]) => { const V = window.__ph3d.stage.scene.position.constructor; const pts = []; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0, 1.5]) pts.push(new V(x + dx * half, y, z + dz * half)); window.__frame(pts, { x: 0, y: 110, w: innerWidth, h: innerHeight - 220 }, 3); }, [x, z, half]);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}/${tag}-${W}-old-${name}-${n}.png` });
  }
  await ctx.close();
}
await browser.close();
