// FIRST HARVEST + ONE STEP AT A TIME 23 DEC: shoots the growing crop, the harvest beside a grown crop, the kept cook step and the door signs.
// node e2e/tools/first-harvest-23dec.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5391', out = 'out'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Thanks', 'Continue', 'Got it', 'Not now']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) await l.dispatchEvent('click').catch(() => {});
  }
  await wait(300);
};
const shot = async (n) => {
  await page.screenshot({ path: `${out}/${n}.png` });
  console.log(n, JSON.stringify(await page.evaluate(() => {
    const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const txt = (s) => [...document.querySelectorAll(s)].filter(vis).map((e) => e.innerText.trim()).filter(Boolean);
    return { pill: txt('#ui .g2-short'), toast: txt('#ui .toast:not([hidden])'), card: txt('.field-card:not([hidden])'), action: txt('.rl3d-label') };
  })));
};
const DONE = ['walk', 'turn', 'light_hearth', 'enter_tavern', 'pour', 'brew', 'land_walk', 'plant_turnip', 'punch'];
const setGuide = (done) => page.evaluate((d) => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: true, legacyDone: false, done: d, skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true, story: true })), done);
const reload = async () => { await page.reload(); await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 }); await wait(6000); await dismiss(); };
const calm = () => page.evaluate(() => { const a = window.__ph3d.api; a.commit({ ...a.state, tavern: { ...a.state.tavern, guests: [], serveQueue: [], tray: [], nextGuestInMs: 600000 } }); });
const toTavern = async () => { await page.evaluate(() => window.__ph3d.places.openKind('shop', true)); await wait(4500); await dismiss(); };
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e`);
await page.locator('button:has-text("Open my tavern")').first().waitFor({ timeout: 90000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await page.locator('button:has-text("Open my tavern")').first().dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(6000);
await dismiss();
await calm();
await setGuide(DONE);
await reload();
await toTavern();
await shot('1-tavern-signs');
for (const n of ['b', 'c', 'd']) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); await shot(`1${n}-turned`); }
await reload();
await toTavern();
await page.evaluate(() => { const a = window.__ph3d.api; const p = a.state.player; a.commit({ ...a.state, player: { ...p, materials: { ...p.materials, turnip: 0, turnip_seed: 3 } } }); });
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await wait(6500);
await dismiss();
const host = await page.evaluate(() => {
  const e = window.__ph3d.realm.e2e;
  const c = e.cell;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (/grass|dirt/.test(e.kindAt(c.x + dx, c.y - 1, c.z + dz)) && e.kindAt(c.x + dx, c.y, c.z + dz) === 'air') return { x: c.x + dx, y: c.y - 1, z: c.z + dz };
  return null;
});
console.log('host', JSON.stringify(host));
await page.evaluate(() => window.__ph3d.inventory.pickMaterial('turnip_seed'));
await wait(6000); // the deed card goes
const sow = await page.evaluate((h) => window.__ph3d.realm.e2e.screenOf(h.x, h.y, h.z, [0, 1, 0]), host);
await page.touchscreen.tap(sow.x, sow.y);
await wait(1800);
await shot('2-growing');
// a tap on the own young plant with the same seed in hand
const at = await page.evaluate((h) => window.__ph3d.realm.e2e.screenOf(h.x, h.y, h.z, [0, 1, 0]), host);
if (at) { await page.touchscreen.tap(at.x, at.y); await wait(900); await shot('3-tap-own-plant'); } else console.log('no screenOf', await page.evaluate(() => Object.keys(window.__ph3d.realm.e2e).join()));
await page.evaluate(() => { const a = window.__ph3d.api; const s = a.state; for (const p of Object.values(window.__ph3d.realm.e2e.realm.plants)) p.readyAt = a.now() - 1; a.commit({ ...s, realm: { ...s.realm, plants: Object.fromEntries(Object.entries(s.realm.plants).map(([k, p]) => [k, { ...p, readyAt: a.now() - 1 }])) } }); });
await wait(4500);
await shot('4-grown-seed-in-hand');
await page.evaluate(() => window.__ph3d.inventory.pickMaterial?.(null)).catch(() => {});
await wait(700);
await shot('5-grown-fist');
await page.locator('.rl3d-act').first().tap().catch((e) => console.log('punch tap', String(e).slice(0, 90)));
await wait(1800);
await shot('5b-harvested');
console.log('plants left', await page.evaluate(() => Object.keys(window.__ph3d.api.state.realm.plants).length));
// cook leads while the ale brews; the ale turning ready must not take the card
await setGuide([...DONE, 'harvest_land']);
const brew = (left) => page.evaluate((ms) => { const a = window.__ph3d.api; const s = a.state; const b = s.items.find((i) => i.typeId === 'brewing_barrel'); const old = s.tavern.brews[0]; a.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, turnip: 4 } }, tavern: { ...s.tavern, guests: [], nextGuestInMs: 600000, brews: [{ ...(old ?? { barrelUid: b.uid, drink: 'root_ale', mugs: 8, startedAt: a.now() }), readyAt: a.now() + ms }] } }); }, left);
await brew(35000);
await reload();
await toTavern();
await shot('6-cook-ale-brewing');
await wait(32000); // the ale turns ready by itself
await shot('7-cook-ale-ready');
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
