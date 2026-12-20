// FIRST MINUTES 20 DEC (owner: new players do not know where to start; the screen is too busy): plays the guided first minutes as a
// new player at 412 x 915 and shoots each guide step with what the guide says (pill + card), the toasts and chatter on screen and what
// the guide marks. The serve is played by real taps; later steps are reached by setting the guide save and the game state.
// node e2e/tools/first-minutes-20dec.mjs <port> <outdir> <tag>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5493', out = 'docs/art-sheets/first-minutes-20dec', tag = 'after'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const log = [];
const dismiss = async () => {
  for (const t of ['Thanks', 'Continue', 'Got it', 'Keep mine', 'Not now']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) await l.dispatchEvent('click').catch(() => {});
  }
  await wait(300);
};
/** What the screen says now: the guide pill / card, toasts, chatter lines, banners and the guide's marks. */
const look = () =>
  page.evaluate(() => {
    const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.05;
    const txt = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => e.textContent?.trim()).filter(Boolean);
    return {
      pill: txt('#ui .g2.pinned .g2-short')[0] ?? null,
      card: txt('#ui .g2 .g2-text')[0] ?? null,
      toasts: txt('#ui .toast:not([hidden])'),
      lines: txt('.regular-line'),
      bubbles: txt('.guest-bubble, .talk-bubble, .npc-bubble, .bubble3d'),
      banners: txt('.event-banner, .season-banner, .mw-banner, .banner3d'),
      marked: [...document.querySelectorAll('.g2-hl, .g2-glow, .g2-point')].filter(vis).map((e) => e.getAttribute('aria-label') || e.className.split(' ').slice(0, 2).join('.') + ':' + (e.textContent ?? '').trim().slice(0, 24)),
      action: txt('.rl3d-label').join('/') || null,
    };
  });
const shot = async (n) => {
  await page.screenshot({ path: `${out}/${tag}-${n}.png` });
  const l = await look();
  log.push({ n, ...l });
  console.log(n, JSON.stringify(l));
};
const GUIDE_KEY = 'ph3d:pixel-hotel.guide-v2';
const setGuide = async (done) => {
  await page.evaluate(() => { const a = window.__ph3d.api; a.commit({ ...a.state, tavern: { ...a.state.tavern, guests: [], serveQueue: [], tray: [], nextGuestInMs: 600000 } }); });
  await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ active: true, legacyDone: false, done: d, skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true })), [GUIDE_KEY, done]);
};
const toTavern = async () => {
  await page.evaluate(() => window.__ph3d.places.openKind('shop', true));
  await wait(4500);
  await dismiss();
};
const toLand = async () => {
  await toTavern();
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await wait(7000);
  await dismiss();
};
const reload = async () => {
  await page.reload();
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await wait(7000);
  await dismiss();
};

// 1. A new player: name, Open my tavern, the first walk.
await page.goto(url);
await page.locator('button:has-text("Open my tavern")').first().waitFor({ timeout: 90000 });
await wait(800);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await page.locator('button:has-text("Open my tavern")').first().dispatchEvent('click').catch(() => {});
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(7000);
await dismiss();
await shot('01-walk');
await page.touchscreen.tap(206, 560);
await wait(2500);
await shot('02-after-walk');
// The turn step lapses once a guest waits; wait for the first order.
for (let i = 0; i < 60; i++) {
  if (await page.locator('.orders-strip:not([hidden]) .orders-chip').count()) break;
  await wait(500);
}
await wait(1200);
await shot('03-first-order');
// 2. The serve: tap the order card, hold to pour, tap the card again to carry.
const chip = page.locator('.orders-strip:not([hidden]) .orders-chip').first();
if (await chip.count()) {
  await chip.tap().catch(() => {});
  await wait(3500);
  await shot('04-at-tap');
  await page.mouse.move(206, 420);
  await page.mouse.down();
  await wait(500);
  await shot('05-pouring');
  await wait(500);
  await page.mouse.up();
  await wait(700);
  await shot('06-poured');
  const ready = page.locator('.orders-strip:not([hidden]) .orders-chip').first();
  if (await ready.count()) await ready.tap().catch(() => {});
  await wait(2500);
  await shot('07-served');
  await wait(3500);
  await shot('08-next');
}
// 3. Later steps: the guide save set to each step in turn.
const before = (id) => {
  const order = ['walk', 'turn', 'enter_tavern', 'pour', 'brew', 'land_walk', 'plant_turnip', 'punch', 'harvest_land', 'collect_brew', 'load_tap', 'cook', 'decorate', 'square'];
  const extra = ['pickup_place', 'first_seed', 'plant_dirt', 'stone_seed', 'splice_first', 'harvest_clay', 'splice_rich_soil', 'splice_turnip', 'splice_sapling', 'splice_planks', 'fishing', 'home', 'spend_gems'];
  return [...order.slice(0, order.indexOf(id)), ...extra];
};
await setGuide(before('brew'));
await reload();
await toTavern();
await shot('10-brew');
await setGuide(before('land_walk'));
await reload();
await toTavern();
await shot('11-land-walk');
await setGuide(before('plant_turnip'));
await page.evaluate(() => { const a = window.__ph3d.api; const p = a.state.player; a.commit({ ...a.state, player: { ...p, materials: { ...p.materials, turnip_seed: 3 } } }); });
await reload();
await toLand();
await shot('12-plant-turnip');
await setGuide([...before('punch'), 'harvest_land']);
await reload();
await toLand();
await shot('13-punch');
// A ripe turnip on the land for the harvest step, seeds still in hand.
await setGuide(before('harvest_land'));
await reload();
await toLand();
const host = await page.evaluate(() => {
  const e = window.__ph3d.realm.e2e;
  const c = e.cell;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [2, 0], [0, 2]]) {
    if (/grass|dirt/.test(e.kindAt(c.x + dx, c.y - 1, c.z + dz)) && e.kindAt(c.x + dx, c.y, c.z + dz) === 'air') return { x: c.x + dx, y: c.y - 1, z: c.z + dz };
  }
  return null;
});
if (host) {
  await page.evaluate((h) => window.__ph3d.api.realmPlant(h, 'turnip_seed'), host);
  await page.evaluate(() => { const a = window.__ph3d.api; for (const p of Object.values(a.state.realm.plants)) p.readyAt = a.now() - 1; a.commit({ ...a.state }); });
  await toLand();
  await page.evaluate(() => window.__ph3d.inventory.pickMaterial('turnip_seed'));
  await wait(1500);
}
await shot('14-harvest');
await setGuide(before('collect_brew'));
await page.evaluate(() => { const a = window.__ph3d.api; const t = a.state.tavern; a.commit({ ...a.state, tavern: { ...t, brews: (t.brews ?? []).map((b) => ({ ...b, readyAt: a.now() - 1 })) } }); });
await reload();
await toTavern();
await shot('15-collect-brew');
await setGuide(before('cook'));
await reload();
await toTavern();
await shot('16-cook');
await setGuide(before('decorate'));
await reload();
await toTavern();
await shot('17-decorate');
await setGuide(before('square'));
await reload();
await toTavern();
await shot('18-square');
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
