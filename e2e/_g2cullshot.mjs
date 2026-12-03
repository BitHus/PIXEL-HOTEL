// G2-1 A/B look: the same gen 2 island (LOAD=<save.json> from e2e/_g2cull.mjs SAVE=) with ?cull=off and with culling on, reduced motion,
// at the doorstep and the densest grove, default and wide zoom, at 3 yaws; pixelmatch per pair (cull off vs off = the noise floor).
// Usage: LOAD=save.json node e2e/_g2cullshot.mjs <port> <outdir>
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [, , port = '5612', out = '.'] = process.argv;
const save = JSON.parse(readFileSync(process.env.LOAD, 'utf8'));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function shots(query) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.addInitScript((d) => { if (!sessionStorage.getItem('ws:loaded')) { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem('ws:loaded', '1'); } }, save);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one${query}`);
  await page.waitForTimeout(3000);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(600); };
  await click('button:has-text("Thanks")');
  await click('button:has-text("Continue")');
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(7000);
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  const res = {};
  const take = async (name) => {
    for (const [i, yaw] of [0, 1.3, 3.6].entries()) {
      await page.evaluate((y) => { const r = window.__ph3d.realm; r.resetYaw(); r.rotate(y); r.rotateEnd?.(); }, yaw);
      await page.waitForTimeout(1500);
      res[`${name}-${i}`] = await page.screenshot();
    }
  };
  await take('door');
  await page.evaluate(() => window.__ph3d.realm.zoom(0.1));
  await page.waitForTimeout(800);
  await take('doorwide');
  await page.evaluate(() => window.__ph3d.realm.zoom(1 / 0.35 * 1.15));
  const g = await page.evaluate(() => {
    const list = window.__ph3d.realm.e2e.trees().list;
    let best = null;
    for (const t of list) { const n = list.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) <= 5).length; if (!best || n > best.n) best = { x: t.x, y: t.y, z: t.z, n }; }
    return best;
  });
  await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x + 1, c.y + 1, c.z), new Promise((r) => setTimeout(r, 15000))]), g);
  await page.waitForTimeout(1500);
  await take('grove');
  await page.evaluate(() => window.__ph3d.realm.zoom(0.1));
  await page.waitForTimeout(800);
  await take('grovewide');
  await ctx.close();
  return res;
}

const off1 = await shots('&cull=off');
const off2 = await shots('&cull=off');
const on = await shots('');
const diff = (a, c, name) => {
  const A = PNG.sync.read(a), C = PNG.sync.read(c);
  const d = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, C.data, d.data, A.width, A.height, { threshold: 0.05 });
  if (name) writeFileSync(`${out}/${name}`, PNG.sync.write(d));
  return n;
};
for (const k of Object.keys(on)) {
  const noise = diff(off1[k], off2[k]);
  const ab = diff(off1[k], on[k], `diff-${k}.png`);
  writeFileSync(`${out}/on-${k}.png`, on[k]);
  writeFileSync(`${out}/off-${k}.png`, off1[k]);
  console.log(`${k.padEnd(14)} off/off ${noise} px   off/on ${ab} px`);
}
await b.close();
