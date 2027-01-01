// FISHING FEEL 1 JAN: the moments where a tap got lost or the line said the wrong thing, with real touches at 360x780.
// node e2e/tools/fishfeel-01jan.mjs <port> <outdir> [only=rod,hold,twice,lock,bait,snap,miss,beach]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4917', out = 'tools/out/fishfeel', only = 'rod,hold,twice,lock,bait,snap,miss,beach'] = process.argv.slice(2);
const want = new Set(only.split(','));
mkdirSync(out, { recursive: true });
const [W, H] = [360, 780];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'en-US' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
  const cdp = await ctx.newCDPSession(page);
  const down = (p) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: p.x, y: p.y }] });
  const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const tap = async (p) => { await down(p); await wait(50); await up(); };
  const thumb = { x: W / 2, y: H * 0.3 };
  const dbg = () => page.evaluate(() => window.__ph3d.lake.fishDebug());
  const phase = (name, ms = 20000) => page.waitForFunction((n) => (window.__ph3d.lake.fishDebug()?.phase ?? 'none') === n, name, { timeout: ms, polling: 'raf' }).then(() => true, () => false);
  const texts = () => page.evaluate(() => [...document.querySelectorAll('.toast:not([hidden]), .fish-say:not(.off), .catch-show')].map((t) => t.textContent.slice(0, 200)).filter(Boolean));
  /** What is on the line now (the running session of the local API). */
  const fish = (o) => page.evaluate((o) => { const a = window.__ph3d.api; a.fish = { ...a.fish, ...o }; }, o);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=12&weather=clear`, { timeout: 120000 });
  const nameBox = page.getByLabel('Display name');
  await Promise.race([nameBox.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await nameBox.count()) {
    await nameBox.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); }
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  await page.evaluate(() => { const a = window.__ph3d.api; a.state = { ...a.state, player: { ...a.state.player, gear: [...new Set([...a.state.player.gear, 'basic_rod'])] } }; window.__ph3d.places.enterPark(); });
  await wait(4500);
  await page.evaluate(async () => { const { api, me } = window.__ph3d; const p = await api.walk({ x: 272, y: 48 }); if (p) me.follow(p, null, false); });
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
  await wait(1200);
  const waterPoint = () => page.evaluate(([W, H]) => {
    const { rig, me } = window.__ph3d;
    for (const [x, y] of [[330, 120], [300, 112], [360, 110], [300, 128]]) { const v = me.c.root.position.clone(); v.set(x / 32, -0.14, y / 32); const p = rig.toScreen(v); if (p.x > 20 && p.x < W - 20 && p.y > 90 && p.y < H - 60) return { x: p.x, y: p.y }; }
    return null;
  }, [W, H]);
  const cast = async () => { await tap(await waterPoint()); return phase('wait', 7000); };
  if (want.has('rod')) {
    // The rod is still in the bag: tap the water, then the button of the hint.
    const p = await waterPoint();
    await tap(p);
    await wait(900);
    await shot('rod-hint');
    console.log('ROD in the bag, tap on the water:', JSON.stringify(await texts()));
    await page.getByText('Hold rod').first().tap().catch(() => {});
    console.log('ROD after Hold rod: line out', await phase('wait', 4000), JSON.stringify(await texts()));
    await shot('rod-after');
    await page.evaluate(() => window.__ph3d.lake.walkedAway());
    await wait(1800);
  }
  await page.evaluate(() => window.__ph3d.inventory.holdSlot('rod'));
  await wait(500);
  const settle = async () => { await page.evaluate(() => window.__ph3d.lake.walkedAway()); await wait(1800); };

  /** Holds 0.6 s at every spot of the screen in the reel (with a thumb that slips 20 px): did the green box go right? */
  const holds = async (where) => {
    for (const [name, x, y] of [['middle', 180, 234], ['left', 70, 470], ['right', 300, 470], ['reel', 180, 690]]) {
      if (!(await dbg())) { console.log('HOLD', where, name, 'no line any more'); return; }
      await fish({ fill: 60, tension: 0, boxPos: 20, boxVel: 0 });
      await down({ x, y });
      await wait(200);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: x + 20, y: y - 12 }] });
      await wait(400);
      const s = await dbg();
      await up();
      console.log('HOLD', where, name, s ? `box 20 -> ${Math.round(s.boxPos)}` : 'THE LINE IS GONE', JSON.stringify(await texts()));
      await wait(300);
    }
  };
  if (want.has('hold')) {
    await cast();
    await wait(900);
    await fish({ waitMs: 300, rank: 'rare', catchId: 'lantern_carp', cm: 40, chest: undefined });
    await phase('bite');
    await wait(300);
    await tap(thumb);
    await phase('reel', 3000);
    await holds('park');
    await settle();
  }
  if (want.has('twice')) {
    console.log('cast', await cast());
    await wait(150); // the line is still in the air
    await tap(thumb);
    await wait(500);
    await shot('twice');
    console.log('TWICE second tap in the air: phase', (await dbg())?.phase ?? 'none', JSON.stringify(await texts()));
    await settle();
  }
  if (want.has('lock')) {
    await cast();
    await wait(1300);
    const p = await waterPoint();
    await tap(thumb);
    await wait(350);
    await tap(p ?? thumb);
    const t = Date.now();
    const ok = await phase('wait', 2500);
    console.log('LOCK early, next tap after 0.35 s: line out', ok, ok ? Date.now() - t : '', JSON.stringify(await texts()));
    await shot('lock');
    await settle();
  }
  if (want.has('miss')) {
    await cast();
    await fish({ waitMs: 300 });
    await phase('bite');
    await wait(500);
    await shot('miss-bite');
    await phase('none', 6000);
    await wait(400);
    await shot('miss');
    console.log('MISS', JSON.stringify(await texts()));
    await settle();
  }
  if (want.has('snap')) for (const id of ['lantern_carp', 'copper_trout', 'stripe_pike']) {
    await cast();
    await wait(900);
    await fish({ waitMs: 300, rank: 'rare', catchId: id, cm: 40, chest: undefined });
    await phase('bite');
    await wait(300);
    await tap(thumb);
    await phase('reel', 3000);
    // A thumb that only follows the fish and never lets go for the pull.
    const marks = new Set();
    let held = false;
    const log = [];
    for (;;) {
      const s = await dbg();
      if (!s) break;
      const on = s.boxPos + s.boxVel * 0.15 < s.fishPos + 4;
      if (on !== held) { held = on; await (on ? down(thumb) : up()); }
      log.push([s.mood, +(s.tension ?? 0).toFixed(2), Math.round(s.boxPos - s.fishPos)].join(':'));
      for (const k of [0.3, 0.6, 0.85]) if ((s.tension ?? 0) >= k && !marks.has(k)) { marks.add(k); await shot(`snap-${id}-${k}`); console.log('  at', k, JSON.stringify(await texts())); }
      await wait(50);
    }
    if (held) await up();
    await wait(400);
    console.log('SNAP', id, JSON.stringify(await texts()), log.filter((_, i) => i % 4 === 0).join(' '));
    await wait(1900);
    await shot(`snap-${id}-end`);
    await settle();
  }
  if (want.has('bait')) {
    await page.evaluate(async () => {
      const a = window.__ph3d.api;
      a.state = { ...a.state, player: { ...a.state.player, materials: { ...a.state.player.materials, roasted_turnip: 1 } } };
      const b = await import('/src/three/game/bagBait.ts');
      b.refreshBagBait(a.state.player.materials);
      b.setBagBait({ dish: 'roasted_turnip', family: 'pond' });
      window.__bait = b;
    });
    console.log('BAIT picked', await page.evaluate(() => window.__bait.bagBait()));
    await cast();
    await wait(1000);
    console.log('BAIT ledger', await page.evaluate(() => [window.__ph3d.api.fish?.bait ?? null, ...(window.__ph3d.api.state.ledger ?? []).slice(-1).map((l) => JSON.stringify(l).slice(0, 160))]));
    await shot('bait-wait');
    console.log('BAIT line out', JSON.stringify(await texts()), await page.evaluate(() => [window.__bait.bagBait(), window.__ph3d.api.state.player.materials.roasted_turnip]));
    await fish({ waitMs: 200 });
    await phase('bite');
    await phase('none', 6000);
    await wait(500);
    await shot('bait-after');
    console.log('BAIT after', JSON.stringify(await texts()), await page.evaluate(() => window.__bait.bagBait()));
    await wait(2500);
    await cast();
    await wait(900);
    await shot('bait-next');
    console.log('BAIT next cast', JSON.stringify(await texts()));
    await settle();
  }
  if (want.has('beach')) {
    await page.evaluate(() => window.__ph3d.places.enterBeach());
    await wait(7000);
    await shot('beach');
    console.log('BEACH', await page.evaluate(() => window.__ph3d.places.beach()?.inBeach));
    for (const [x, y] of [[180, 250], [90, 250], [270, 250], [180, 180], [180, 330], [300, 400], [60, 400], [180, 560], [180, 650]]) {
      await tap({ x, y });
      if (await phase('wait', 7000)) { console.log('  cast at', x, y); break; }
      console.log('  no line at', x, y, JSON.stringify(await texts()));
    }
    await wait(1200);
    await shot('beach-wait');
    await fish({ waitMs: 300, rank: 'rare', catchId: 'copper_trout', cm: 40, chest: undefined });
    await phase('bite');
    await wait(450);
    await shot('beach-bite');
    await tap(thumb);
    await phase('reel', 3000);
    await wait(900);
    await shot('beach-reel');
    await holds('beach');
    await fish({ fill: 99, boxPos: 50, fishPos: 50, fishVel: 0 });
    await phase('none', 5000);
    await wait(2200);
    await shot('beach-end');
    console.log('BEACH end', JSON.stringify(await texts()));
  }
  console.log('errors', JSON.stringify(errors));
} finally {
  await browser.close();
}
