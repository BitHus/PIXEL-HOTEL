// DEV: rare finds of the water (29 Dec): the fishmonger's Gear tab, the two questions for the Drowned Star, the star's own catch moment with a
// real cast and reel, the new rods in the hand from four sides. Usage: PORT=5951 OUT=<dir> [ONLY=360] node e2e/tools/fishgear-29dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5951';
const OUT = process.env.OUT ?? 'test-results/fishgear';
const SIZES = [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }].filter((s) => !process.env.ONLY || String(s.w) === process.env.ONLY);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const size of SIZES) {
    const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, deviceScaleFactor: size.touch ? 2 : 1 })).newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&hour=12&weather=clear`, { timeout: 120000 });
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 120000 });
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    const wait = (ms) => page.waitForTimeout(ms);
    const shot = (n) => page.screenshot({ path: `${OUT}/${size.w}-${n}.png` });
    const press = async (sel, ms = 600) => {
      const l = page.locator(sel).first();
      if (size.touch) await l.tap({ timeout: 8000 }); else await l.click({ timeout: 8000 });
      await wait(ms);
    };
    const give = (materials, gems, gear) => page.evaluate(([m, g, r]) => {
      const { api } = window.__ph3d;
      const s = api.state, p = s.player;
      api.state = { ...s, player: { ...p, materials: { ...p.materials, ...m }, wallet: { ...p.wallet, gems: g }, ...(r ? { gear: r } : {}) } };
    }, [materials, gems, gear]);
    const mine = () => page.evaluate(() => { const p = window.__ph3d.api.state.player; return JSON.stringify({ gems: p.wallet.gems, gear: p.gear, scales: p.materials.merrow_scale, star: p.materials.drowned_star, wardrobe: ['reedbrim_hat', 'pocket_vest', 'eelskin_waders'].map((i) => p.wardrobe[i] ?? 0) }); });
    const shop = async () => {
      await page.evaluate(() => window.__ph3d.fishmonger.open());
      await page.waitForSelector('.fishmonger:not([hidden])', { timeout: 30000 });
      await wait(600);
      await press('.fishmonger .tab-btn[title="Gear"]');
    };
    await give({ merrow_scale: 0 }, 100, ['mithril_rod']);
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await wait(6000);
    if (!process.env.CATCH) { await shop(); await shot('1-gear-empty');
    await page.keyboard.press('Escape'); await wait(500);
    await give({ merrow_scale: 60, drowned_star: 2 }, 1200);
    await shop(); await shot('2-gear');
    await page.evaluate(() => { document.querySelector('.fishmonger [data-trade="merrow_rod"]')?.scrollIntoView({ block: 'end' }); }); await wait(300); await shot('2-gear-low');
    for (const id of ['reedbrim_hat', 'pocket_vest', 'eelskin_waders', 'merrow_rod']) { await press(`[data-trade="${id}"] .fm-trade`); if (id !== 'pocket_vest') await shot(`3-ask-${id}`); await press('.confirm-yes', 900); }
    await shot('4-traded'); console.log(size.w, await mine());
    await press('.fm-star-sell'); await shot('5-sell-1'); await press('.confirm-yes'); await shot('5-sell-2'); await press('.confirm-buttons .btn:has-text("Keep it")'); console.log(size.w, 'kept', await mine());
    await press('.fm-star-sell'); await press('.confirm-yes'); await press('.confirm-yes', 900); console.log(size.w, 'sold', await mine());
    await press('.fm-star-rod'); await shot('6-rod-1'); await press('.confirm-yes'); await shot('6-rod-2'); await press('.confirm-yes', 900); await shot('7-rod'); console.log(size.w, 'rod', await mine());
    console.log(size.w, 'small targets', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.fishmonger button')].map((b) => [b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 44 || r.height < 44)).map(([t, r]) => [t, r.width, r.height]))));
    await page.keyboard.press('Escape'); await wait(500);
    }
    // The catch: a real cast, strike and reel; the game's dice say "star" only from the reel on.
    await page.evaluate(async () => { const { api, me } = window.__ph3d; const s = api.state; api.state = { ...s, look: { ...s.look, hat: 'reedbrim_hat', outer: 'pocket_vest', shoesStyle: 'eelskin_waders' } }; me.setLook(api.state.look); const p = await api.walk({ x: 272, y: 48 }); if (p) me.follow(p, null, false); });
    await wait(400);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 });
    for (const gear of process.env.CATCH ? ['merrow_rod'] : ['star_rod']) {
      if (process.env.CATCH) await give({}, 100, [gear]); // else: the rod just traded for
      await wait(600);
      const at = await page.evaluate(([W, H]) => { const { rig, me } = window.__ph3d; for (const [x, y] of [[330, 120], [300, 112], [300, 128], [360, 110]]) { const v = me.c.root.position.clone().set(x / 32, -0.14, y / 32); const p = rig.toScreen(v); if (p.x > 40 && p.x < W - 40 && p.y > 90 && p.y < H - 150) return { x: p.x, y: p.y }; } return null; }, [size.w, size.h]);
      if (size.touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      await wait(700);
      const hold = page.getByText('Hold rod').first();
      if (await hold.isVisible().catch(() => false)) { if (size.touch) await hold.tap(); else await hold.click(); await wait(900); if (!(await page.evaluate(() => window.__ph3d.lake.fishDebug()?.phase))) { if (size.touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y); } }
      await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase, null, { timeout: 20000 }).catch(async (e) => { await shot('no-cast'); console.log('no cast', at, await page.evaluate(() => [JSON.stringify(window.__ph3d.me.pos), ...[...document.querySelectorAll('.toast')].map((t) => t.textContent)])); throw e; });
      await wait(1300); await shot(`8-${gear}-cast`);
      await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'bite', null, { timeout: 30000, polling: 'raf' });
      await wait(250);
      await page.evaluate(() => { window.__rng = window.__ph3d.api.rng; });
      const r = await page.locator('.fish-go').first().boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      const key = (d) => (d ? page.mouse.down() : page.mouse.up());
      await key(true); await key(false);
      let held = false;
      let frames = 0;
      for (;;) {
        const s = await page.evaluate(() => { const { api, lake } = window.__ph3d; const d = lake.fishDebug(); if (d?.phase === 'reel') api.rng = () => 0.9995; const f = api.fish; return d ? { phase: d.phase, box: f?.boxPos, vel: f?.boxVel ?? 0, fish: f?.fishPos, tension: f?.tension ?? 0 } : null; });
        if (!s || s.phase === 'done') break;
        if (s.phase === 'reel') { if (++frames === 12) await shot(`8-${gear}-reel`); const want = s.box + s.vel * 0.15 < s.fish && s.tension < 0.6; if (want !== held) { await key(want); held = want; } }
        await wait(40);
      }
      if (held) await key(false);
      await page.waitForSelector('.catch-show', { timeout: 12000 }).catch(() => console.log(size.w, gear, 'no card'));
      await wait(900); await shot(`9-${gear}-star`); await wait(2500); await shot(`9-${gear}-star-b`);
      console.log(size.w, gear, await page.evaluate(() => document.querySelector('.catch-show')?.textContent ?? document.querySelector('.toast')?.textContent), await mine());
      await page.evaluate(() => { window.__ph3d.api.rng = window.__rng; });
      await page.waitForSelector('.catch-show', { state: 'detached', timeout: 25000 }).catch(() => {});
      await wait(1200); await shot(`9-${gear}-after`);
    }
    for (let i = 0; i < 4; i++) { await page.keyboard.press('z'); await wait(900); await shot(`10-side${i}`); }
    await page.context().close();
  }
} finally {
  await browser.close();
}
