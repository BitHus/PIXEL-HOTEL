// SURPRISE LADDER V5 THE CHEST ON THE LINE: one look on a phone. A remembered chest of the given tier is put in the lake (the API's
// fishChestMemo, the same road a chest that got away takes), then: the square shadow, the bite, the reel with the chest and the bar,
// one that slips off (the toast), and one landed (the shared opening and its card, Odds). One browser, closed at the end.
// node e2e/tools/fish-chest-21dec.mjs <port> <outdir> [w] [h] [still] [tier]   (npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4741';
const out = process.argv[3] ?? 'tools/out/fish-chest-21dec';
const W = Number(process.argv[4] ?? 360);
const H = Number(process.argv[5] ?? 780);
const still = process.argv[6] === 'still';
const tier = process.argv[7] ?? 'gold';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: still ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForTimeout(6000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
  await page.waitForTimeout(4000);
  // Fishing needs the rod (the free basic one).
  await page.evaluate(() => {
    const a = window.__ph3d.api;
    if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
  });
  // Every frame that shows something new: the state and the ms left of the rule's bite window.
  await page.evaluate(() => {
    const log = (window.__bite = []);
    let last = '';
    const loop = () => {
      const d = window.__ph3d.lake.fishDebug();
      const k = d ? (d.phase === 'wait' && d.nibbleMs > 0 ? 'nibble' : d.phase) + (d.markOn ? '!' : '') : 'none';
      if (k !== last) log.push({ k, at: Math.round(performance.now()), biteMs: d?.biteMs, text: document.querySelector('.fish-text')?.textContent });
      last = k;
      requestAnimationFrame(loop);
    };
    loop();
  });
  const cast = () =>
    page.evaluate(async () => {
      const { lake, api } = window.__ph3d;
      const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
      for (let y = 176; y < 384; y += 32)
        for (let x = 304; x < 576; x += 32)
          if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) {
            lake.tap(ray, { x, y });
            return { x, y };
          }
      return null;
    });
  const until = (want) =>
    page.waitForFunction((w) => {
      const d = window.__ph3d.lake.fishDebug();
      return d && (w === 'nibble' ? d.phase === 'wait' && d.nibbleMs > 0 : d.phase === w);
    }, want, { timeout: 45000, polling: 'raf' });
  const S = (n) => page.screenshot({ path: `${out}/${W}${still ? '-still' : ''}-${n}.png` });
  const press = () => page.evaluate(() => window.__ph3d.lake.press(null, { intersectObjects: () => [] }, null));

  const memo = (left) => page.evaluate(([t, n]) => void (window.__ph3d.api.fishChestMemo = { tier: t, left: n, place: 'lake' }), [tier, left]);
  const dbg = () => page.evaluate(() => window.__ph3d.lake.fishDebug());

  // 1: the chest gets away once (never held in the reel).
  await memo(3);
  console.log('cast', JSON.stringify(await cast()), JSON.stringify(await dbg()));
  await until('wait');
  await page.waitForTimeout(1500);
  await S('1-wait-square-shadow');
  await until('bite');
  await S('2-bite');
  await press();
  await until('reel');
  await page.waitForTimeout(700);
  await S('3-reel-chest');
  await page.evaluate(() => window.__ph3d.lake.release());
  await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 30000 });
  await page.waitForTimeout(400);
  await S('4-got-away');
  console.log('memo after escape', JSON.stringify(await page.evaluate(() => window.__ph3d.api.fishChestMemo)), '| toast:', await page.locator('.toast').first().textContent().catch(() => null));

  // 2: the remembered chest comes back and is landed (the fill is set full: the look is what is checked here).
  await page.waitForTimeout(2500);
  console.log('cast 2', JSON.stringify(await cast()), JSON.stringify(await dbg()));
  await until('bite');
  await press();
  await until('reel');
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => ({ gems: window.__ph3d.api.state.player.wallet.gems, gold: window.__ph3d.api.state.player.wallet.gold }));
  await page.evaluate(() => void (window.__ph3d.api.fish.fill = 99.9));
  await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 30000 });
  await page.waitForTimeout(350);
  await S('5-landed-opening');
  await page.waitForTimeout(1600);
  await S('6-card');
  const odds = page.locator('.sc-btn', { hasText: 'Odds' }).first();
  if (await odds.count()) await odds.click().catch(() => {});
  await page.waitForTimeout(500);
  await S('7-odds');
  const after = await page.evaluate(() => {
    const a = window.__ph3d.api;
    const last = a.state.ledger[a.state.ledger.length - 1];
    return { gems: a.state.player.wallet.gems, gold: a.state.player.wallet.gold, memo: a.fishChestMemo, ledger: last && { reason: last.reason, note: last.note }, card: document.querySelector('.surprise-card, .sc')?.textContent?.slice(0, 300) ?? null };
  });
  console.log('before', JSON.stringify(before), 'after', JSON.stringify(after));
  console.log('errors', errors.slice(0, 5));
} finally {
  await browser.close();
}
