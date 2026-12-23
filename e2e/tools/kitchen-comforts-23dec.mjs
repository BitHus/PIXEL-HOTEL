// KITCHEN COMFORTS (23 Dec): the slate on the Bar panel, the empty slots of the food counter and the taps, Again on the stove and the
// barrel (enough and short), and one trip from the slate. node e2e/tools/kitchen-comforts-23dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5447', out = 'tools/out/kitchen-comforts'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const report = {};
const shot = async (n) => { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${n}-${vw}.png` }); };
/** Sets the bag, the machines and the slots, then lets the tavern read it. */
const set = (patch) => page.evaluate(async (patch) => {
  const { api, tavern } = window.__ph3d;
  const s = api.state;
  const uid = (t) => s.items.find((i) => i.typeId === t)?.uid;
  const ids = { stove: uid('stove'), barrel: uid('brewing_barrel') ?? s.items.find((i) => /barrel/.test(i.typeId))?.uid, tap: uid('tap_stand') };
  const hatch = tavern.panels && s.items.find((i) => /hatch|counter/.test(i.typeId))?.uid;
  const sub = (v) => JSON.parse(JSON.stringify(v).replaceAll('"$stove"', ids.stove).replaceAll('"$barrel"', ids.barrel).replaceAll('"$tapNum"', ids.tap).replaceAll('$tap', ids.tap).replaceAll('$hatch', hatch));
  api.commit({ ...s, player: { ...s.player, materials: patch.bag }, tavern: { ...s.tavern, taps: [], stash: [], cooks: [], brews: [], ...sub(patch.tavern ?? {}) } });
  await tavern.store.refresh();
  return { ...ids, hatch };
}, patch);
const memory = { 'tap:$tap:0': 'root_ale', 'stash:$hatch:0': 'roasted_turnip', 'stash:$hatch:1': 'potato_stew', 'stash:$hatch:2': 'carrot_soup' };
const open = (fn, arg) => page.evaluate(([fn, arg]) => window.__ph3d.tavern.panels[fn](arg), [fn, arg]);
const close = () => page.evaluate(() => window.__ph3d.tavern.panels.panels.close());
const words = (sel) => page.locator(sel).evaluateAll((n) => n.map((b) => `${b.innerText.replace(/\s+/g, ' ')} [${Math.round(b.offsetWidth)}x${Math.round(b.offsetHeight)}]`));
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const bag = { turnip: 1, turnip_seed: 3, potato: 1, roasted_turnip: 2 };
  const ids = await set({ bag, tavern: { lastLoaded: memory } });
  report.ids = ids;
  await open('openMenu');
  await shot('1-bar');
  report.slate = await words('.slate-slot');
  await close();
  await open('openStash');
  await shot('2-counter');
  report.counter = await words('.stash-panel .stash-slot');
  await close();
  await open('openTaps');
  await shot('3-taps');
  report.taps = await words('.taps-panel:not(.stash-panel) .tap-card');
  await close();
  // Again on the stove: a batch of 3 turnips, collected in the panel; then enough, then short.
  await set({ bag: { turnip: 2, potato: 4 }, tavern: { cooks: [{ stoveUid: '$stove', food: 'potato_stew', qty: 3, readyAt: Date.now() - 1000 }] } });
  await open('openCooking', ids.stove);
  await shot('4-stove-ready');
  await page.locator('.cooking-panel .collect-btn').click();
  await page.waitForTimeout(600);
  await shot('5-again-part');
  report.againPart = await words('.cooking-panel .cook-top');
  await set({ bag: { potato: 1, turnip_seed: 2 } });
  await shot('6-again-short');
  report.againShort = await words('.cooking-panel .cook-top');
  await close();
  await set({ bag: { turnip: 1 }, tavern: { brews: [{ barrelUid: '$barrel', drink: 'root_ale', readyAt: Date.now() - 1000 }] } });
  await open('openBrewing', ids.barrel);
  await page.locator('.brewing-panel .collect-btn').click();
  await page.waitForTimeout(600);
  await shot('7-barrel-short');
  report.barrel = await words('.brewing-panel .cook-top');
  await close();
  // One trip: a tap on the slate's first thing to cook walks to the stove and opens that recipe.
  await set({ bag: { turnip: 3 }, tavern: { lastLoaded: { 'stash:$hatch:0': 'roasted_turnip' } } });
  await open('openMenu');
  await page.waitForTimeout(500);
  const row = page.locator('.slate-slot', { hasText: 'Roasted turnip' });
  if (await row.count()) {
    await row.first().click();
    await page.locator('.cooking-panel:visible').waitFor({ timeout: 20000 });
    await shot('8-trip');
    report.trip = await page.evaluate(() => {
      const body = document.querySelector('.cooking-panel .panel-body').getBoundingClientRect();
      const card = document.querySelector('.cooking-panel [data-food="roasted_turnip"]').getBoundingClientRect();
      return { cardUnderTop: Math.round(card.top - body.top) }; // about 20 = the whole recipe is in view
    });
  }
  await close();
  // The limits: a full tap and a part-full one with another drink in the bag, the stepper at its top, orders waiting on the Serve tab.
  await set({ bag: { root_ale: 20, turnip: 1 }, tavern: { taps: [{ standUid: '$tapNum', slot: 0, drink: 'root_ale', mugs: 12 }] } });
  await open('openTaps');
  await shot('9-tap-limits');
  report.tapLimits = await words('.taps-panel:not(.stash-panel) .tap-card');
  await close();
  await set({ bag: { turnip: 3 } });
  await open('openCooking', ids.stove);
  await page.locator('.cooking-panel .cook-max').click();
  await shot('10-stove-max');
  report.stoveMax = await words('.cooking-panel .cook-limit, .cooking-panel .cook-missing');
  await close();
  // A guest who waits: the slate keeps one line, the order stays in view.
  await set({ bag: { turnip: 3 }, tavern: { taps: [{ standUid: '$tapNum', slot: 0, drink: 'root_ale', mugs: 6 }] } });
  report.guest = await page.waitForFunction(() => window.__ph3d.tavern.store.view.guests.some((g) => g.phase === 'order'), null, { timeout: 60000 }).then(() => true, () => false);
  await open('openMenu');
  await shot('11-bar-serve');
  report.serve = await words('.slate-slot');
  await close();
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Workshop/.test(b.title || b.getAttribute('aria-label') || ''))?.click());
  await shot('12-workshop');
  await page.evaluate(() => window.__ph3d.tavern.panels.panels.close());
  // The keg rack in the cellar: how many mugs you have and what one cask holds.
  report.rack = await page.evaluate(async () => {
    const { api } = window.__ph3d;
    api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, materials: { root_ale: 20 }, wallet: { ...api.state.player.wallet, gems: 90000 } } });
    await api.buildCellar();
    return api.state.items.find((i) => i.typeId === 'keg_rack')?.uid ?? null;
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
  await page.waitForTimeout(2500);
  const at = await page.evaluate((uid) => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(uid).clone();
    p.y -= 0.3;
    return rig.toScreen(p);
  }, report.rack);
  await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  await page.locator('.cask-panel:visible').waitFor({ timeout: 15000 });
  await shot('13-cask');
  report.cask = await words('.cask-panel .cask-card');
} catch (e) {
  report.fail = String(e);
  await shot('fail');
}
console.log(JSON.stringify({ ...report, errors }, null, 1));
await browser.close();
