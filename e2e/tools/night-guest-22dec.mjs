// R22-TAV-1: the night card opens with a guest. A night, seated guests and their mugs are STAGED (state), the hand-over is the real rule
// (the walk is skipped: the script sends the 'served' event the way the API does), then the night runs out on its own clock.
// node e2e/tools/night-guest-22dec.mjs <port> <outdir>   (VP=WxH, default 360x780)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5392';
const out = process.argv[3] ?? 'tools/out/night-guest';
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const report = { errors: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await (touch ? page.getByText('Open my tavern', { exact: true }).tap() : page.getByText('Open my tavern', { exact: true }).click());
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const night = async (name, plan) => {
    await page.evaluate(async (plan) => {
      const api = window.__ph3d.api;
      const { deliverOrder, guestLook } = await import('/@fs/' + plan.shared);
      const s = api.state;
      const guests = plan.guests.map((g, i) => ({
        id: -900 - i, kind: 'fair', look: guestLook(g.seed ?? 40 + i), x: 200 + i * 40, y: 200, facing: 'down', path: [], speed: 72, phase: 'order', groupId: -900 - i,
        seat: null, seated: false, tolerance: 1, waitMs: 0, patienceMs: 90000, warned: false, talkInMs: 60000, sipInMs: 5000, reaction: null,
        order: { item: g.item, price: 10, coins: 10 }, ...(g.regular ? { regular: g.regular } : {}),
      }));
      const left = { startedAt: Date.now(), leftMs: 9000, served: 0, gems: 0, tips: 0, extra: 0, perfect: 0, seats: {}, bestSeat: null, regulars: guests.flatMap((g) => g.regular ?? []), ...(plan.night ?? {}) };
      const { closed: _c, ...tavern } = s.tavern;
      api.commit({ ...s, tavern: { ...tavern, guests, tray: guests.slice(0, 3).map((g) => ({ item: g.order.item })), night: left } });
      api.emitTavern({ t: 'night', phase: 'start' });
      await new Promise((r) => setTimeout(r, 700));
      for (const g of guests) {
        const d = deliverOrder(api.state, Math.random, g.id, Date.now());
        if (!d) continue;
        api.commit(d.state);
        api.emitTavern({ t: 'served', guestId: d.guestId, item: d.item, spot: { x: g.x, y: g.y } });
        await new Promise((r) => setTimeout(r, 150));
      }
    }, plan);
    const card = page.locator('.night-card-panel:visible');
    await card.waitFor({ timeout: 30000 });
    await page.waitForTimeout(900);
    report[name] = { text: await card.innerText(), box: await card.locator('.night-guest').boundingBox(), face: await card.locator('.night-guest-face').count(), scroll: await card.locator('.night-card').evaluate((e) => [e.scrollWidth, e.clientWidth]) };
    await page.screenshot({ path: `${out}/${name}-${vw}.png` });
    const close = card.getByText('Close', { exact: true });
    await (touch ? close.tap() : close.click());
    await page.waitForTimeout(500);
  };
  const shared = process.cwd().replaceAll('\\', '/') + '/shared/src/index.ts';
  await night('regular', { shared, guests: [{ item: 'root_ale' }, { item: 'potato_stew' }, { item: 'root_ale', regular: 'hob_wicket' }], night: { ranOut: [{ item: 'root_ale', where: 'tap' }], leftUnhappy: { wait: 1 } } });
  await night('ordinary', { shared, guests: [{ item: 'potato_stew' }] });
  await night('quiet', { shared, guests: [] });
} catch (e) {
  report.fail = String(e);
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
