// COMING BACK (23 Dec): the first seconds after a night or a week away, and the taps that bring you to what is ready.
// node e2e/tools/coming-back-23dec.mjs <port> <outdir> [--before]   (VP=WxH; --before = only the pictures, for the build without the frog)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5397', out = 'tools/out/coming-back'] = process.argv.slice(2);
const before = process.argv.includes('--before');
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.length < 6 && errors.push(m.text().slice(0, 500)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  const v = sessionStorage.getItem('away');
  if (v) { sessionStorage.removeItem('away'); localStorage.setItem('ph3d:lastSeenAt', v); }
});
const report = {};
const H = 3600e3;
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
const tap = (l) => (touch ? l.tap() : l.click());
const up = () => page.waitForFunction(() => window.__ph3d?.places && window.__ph3d.view, null, { timeout: 45000 });
const card = page.locator('.home-card');
/** What of the other voices is on screen now. */
const voices = () => page.evaluate(() => ['.home-card', '.letter-env', '.letter-bird', '.letter-card', '.evp3d', '.toast', '.g2', '.welcome-back', '.stage-card', '.orders-strip'].filter((s) => [...document.querySelectorAll(`#ui ${s}`)].some((e) => {
  const r = e.getBoundingClientRect();
  return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && r.width > 0 && r.height > 0;
})));
/** Puts things in the save, says the game was last open `hours` ago and loads again. */
async function away(hours, ready) {
  await page.evaluate(({ hours, ready, H }) => {
    const { api } = window.__ph3d;
    const s = api.state;
    const now = Date.now();
    const at = now - hours * H;
    const shop = s.rooms.find((r) => r.kind === 'shop');
    const of = (t) => s.items.find((i) => i.typeId === t && i.roomId === shop.id);
    const plants = Object.fromEntries(Object.entries(s.realm.plants ?? {}));
    if (ready) {
      const { plan } = window.__pbSoil ?? {};
      for (const k of plan ?? []) plants[k] = { seed: 'turnip_seed', plantedAt: at, readyAt: at + H };
    }
    api.commit({ ...s, player: { ...s.player, staged: false, level: 8, name: 'Tess', wallet: { ...s.player.wallet, gems: 900 } },
      realm: { ...s.realm, plants },
      ledger: [...s.ledger.map((e) => ({ ...e, at: Math.min(e.at, at - H) })), { id: 99999, at: at - 60e3, playerId: s.player.id, reason: 'fish', goldDelta: 0 }],
      tavern: { ...s.tavern, renown: 700, renownClaimed: [1, 2],
        brews: ready ? [{ barrelUid: of('brewing_barrel').uid, drink: 'root_ale', readyAt: at + H }] : [],
        cooks: ready ? [{ stoveUid: of('stove').uid, food: 'potato_stew', qty: 3, readyAt: at + H }] : [] } });
    api.save?.();
    api.flushSave();
    window.__ph3dAway = String(at);
  }, { hours, ready, H });
  const at = await page.evaluate(() => window.__ph3dAway);
  // The page stamps its last-seen time as it goes: the init script below writes ours before anything of the next load runs.
  await page.evaluate((v) => sessionStorage.setItem('away', v), at);
  await page.reload();
  await up();
}
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&notitle`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  // three soil spots on the land near the door: plants stand one above a grass top
  report.plants = await page.evaluate(async () => {
    const { places, realm, api } = window.__ph3d;
    places.goPlace('realm');
    for (let i = 0; i < 100 && !realm.active; i++) await new Promise((r) => setTimeout(r, 200));
    await new Promise((r) => setTimeout(r, 2500));
    const v = await api.enterRealm();
    const b = { x: Math.floor(v.body.x), y: Math.round(v.body.y), z: Math.floor(v.body.z) };
    window.__pbSoil = { plan: [[-3, 3], [-2, 3], [-1, 3]].map(([x, z]) => `${b.x + x},${b.y - 1},${b.z + z}`) };
    return window.__pbSoil.plan;
  });
  await away(20, true);
  for (const [i, ms] of [1200, 1800, 3000].entries()) {
    await page.waitForTimeout(ms);
    await shot(`1-night-${i}`);
    report[`voices${i}`] = await voices();
  }
  if (!before) {
    await card.waitFor({ timeout: 15000 });
    report.card = await card.innerText();
    report.tiles = await card.locator('.home-tile').evaluateAll((n) => n.map((b) => `${b.getAttribute('aria-label')} [${Math.round(b.offsetWidth)}x${Math.round(b.offsetHeight)}]`));
    const mugs = () => page.evaluate(() => window.__ph3d.api.state.player.materials.root_ale ?? 0);
    const had = await mugs();
    await tap(card.locator('.home-tile[data-kind="brewing"]'));
    await page.waitForFunction(() => window.__ph3d.api.state.tavern.brews.length === 0, null, { timeout: 25000 });
    report.brew = `${had} -> ${await mugs()} root ale after one tap`;
    await page.waitForTimeout(700);
    await shot('2-at-the-barrel');
    await page.waitForTimeout(5000);
    report.letterAfter = await voices();
    await shot('3-letter-after');

    await away(20, true);
    await card.waitFor({ timeout: 15000 });
    await tap(card.locator('.home-tile[data-kind="land"]'));
    await page.waitForFunction(() => window.__ph3d.realm.active, null, { timeout: 25000 });
    await page.waitForTimeout(5000);
    await shot('4-on-the-land');
    report.land = await page.evaluate(() => ({ body: window.__ph3d.realm.walker?.cell ?? null, plants: Object.keys(window.__ph3d.api.state.realm.plants) }));

    await away(24 * 9, false);
    await card.waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    await shot('5-week');
    report.week = await card.innerText();
    await page.setViewportSize({ width: 780, height: 360 });
    await page.waitForTimeout(900);
    await shot('5b-week-side');
    await page.setViewportSize({ width: vw, height: vh });
    await page.waitForTimeout(600);
    await tap(card.locator('.home-tavern'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'shop', null, { timeout: 25000 });
    await page.waitForTimeout(1500);
    await shot('6-home');
    // the same evening again: nothing
    await page.reload();
    await up();
    await page.waitForTimeout(5000);
    report.again = await voices();
  }
} catch (e) {
  report.failed = String(e).slice(0, 600);
  await shot('9-failed');
} finally {
  report.errors = errors;
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
