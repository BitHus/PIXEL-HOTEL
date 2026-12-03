// REALM WATER SHOT (artist 3 Dec): a new game, Worlds -> the realm, walk to the nearest water, zoom in, screenshot at a phone size.
// Usage: a dev server on BASE (default http://localhost:5391/three.html), then `node e2e/tools/realm-water-shot.mjs out-prefix [W H] [query]`.
// Writes <out-prefix>-far.png (first realm view) and <out-prefix>-near.png (at the bank, zoomed). CALM=1 emulates reduced motion.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [, , out = 'realm-water', W = '412', H = '915', q = '?notitle&e2e&world=one'] = process.argv;
const BASE = process.env.BASE ?? 'http://localhost:5391/three.html';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const log = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
// LOAD=<file>: the same game as a SAVE=<file> run (same realm seed), for a before / after pair.
if (process.env.LOAD) await page.addInitScript((d) => { if (!sessionStorage.getItem('ws:loaded')) { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem('ws:loaded', '1'); } }, JSON.parse(readFileSync(process.env.LOAD, 'utf8')));
await page.goto(BASE + q);
await page.waitForTimeout(3000);
const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
const nm = page.locator('input[type="text"], input:not([type])').first();
if (!process.env.LOAD && (await nm.count())) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3000);
await click('button:has-text("Thanks")');
if (process.env.SAVE) writeFileSync(process.env.SAVE, JSON.stringify(await page.evaluate(() => ({ ...localStorage }))));
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(9000);
// Hide the HUD for a clean art look (the shot is about the water).
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
await page.screenshot({ path: `${out}-far.png`, scale: 'css' });
const tops = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e, g = r.grid, f = r.feet, o = [];
  for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = g.h - 2; y > 0; y--) if (g.cells[(y * g.d + z) * g.w + x] === 255) { if (g.cells[((y + 1) * g.d + z) * g.w + x] !== 255) o.push({ x, y, z, d: Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) }); break; }
  return o.sort((a, c) => a.d - c.d);
});
console.log('water columns', tops.length);
if (tops.length) {
  // The nearest bank spot that looks over a wide water (most water columns within 3 of it, among the 60 nearest).
  const set = new Set(tops.map((c) => c.x + ',' + c.z));
  const score = (c) => { let n = 0; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (set.has(c.x + dx + ',' + (c.z + dz))) n++; return n; };
  const t0 = tops.slice(0, 60).filter((c) => score(c) < 40).sort((a, c) => score(c) - score(a))[0] ?? tops[0];
  await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x, c.y + 1, c.z), new Promise((ok) => setTimeout(() => ok('timeout'), 9000))]), t0);
  await page.waitForTimeout(3000);
  await page.evaluate((z) => window.__ph3d.realm.zoom(z), +(process.env.ZOOM ?? 1.1));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}-near.png`, scale: 'css' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}-near2.png`, scale: 'css' });
}
console.log(log.filter((l) => !/ReadPixels|GPU stall/.test(l)).slice(0, 30).join('\n'));
await b.close();
