// F1 + F2 look: casts in the town park at four camera angles, played with REAL presses (hold = the reel), shots of the wait, bite, reel, the
// held-up catch and after. node e2e/tools/fishf1-22dec.mjs <port> <outdir> [w] [h] [casts] [still]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4791', out = 'tools/out/fishf1', w = '360', h = '780', casts = '4', still] = process.argv.slice(2);
const W = Number(w);
const H = Number(h);
const touch = W < 700;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', reducedMotion: still ? 'reduce' : 'no-preference' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) {
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) {
      await page.getByText(t).first().click().catch(() => {});
      await wait(900);
    }
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  await page.evaluate(() => {
    window.__ph3d.places.enterPark();
    const a = window.__ph3d.api;
    if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
  });
  await wait(4500);
  const S = (n) => page.screenshot({ path: `${out}/${W}${still ? 's' : ''}-${n}.png` });
  const info = () =>
    page.evaluate(() => {
      const { lake, rig, me } = window.__ph3d;
      const d = lake.fishDebug();
      const V = me.c.root.position.constructor;
      const px = (x, y, z) => { const p = rig.toScreen(new V(x, y, z)); return [Math.round(p.x), Math.round(p.y)]; };
      const bar = document.querySelector('.fish-bar:not([hidden])')?.getBoundingClientRect();
      const r = me.c.root.position;
      return { phase: d?.phase, zoom: +rig.camera.zoom.toFixed(2), me: px(r.x, 0, r.z), bob: d && px(d.x, d.y, d.z), bobPx: d && Math.round((window.innerHeight * rig.camera.zoom / 14) * 0.24 * 2.4), bar: bar && [Math.round(bar.top), Math.round(bar.height)] };
    });
  const vis = () =>
    page.evaluate(() => [...document.querySelectorAll('#ui > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.left < innerWidth && r.top < innerHeight && r.right > 0 && r.bottom > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).map((e) => e.className.toString().slice(0, 60)).join(' | '));
  // One press loop: hold while the box is left of the fish.
  await page.evaluate(() => {
    window.__reel = () => {
      const { lake, api } = window.__ph3d;
      const s = api.fishing ?? api.state?.fishing;
      let down = false;
      const id = setInterval(() => {
        const d = lake.fishDebug();
        const b = document.querySelector('.fish-box');
        const f = document.querySelector('.fish-fish');
        if (!d || d.phase !== 'reel') { if (down) lake.release(); if (!d) clearInterval(id); down = false; return; }
        const want = parseFloat(b.style.left) + parseFloat(b.style.width) / 2 < parseFloat(f.style.left) && (d.tension ?? 0) < 0.5;
        if (want !== down) { if (want) lake.press(null, null, null); else lake.release(); down = want; }
      }, 30);
    };
  });
  for (let i = 0; i < Number(casts); i++) {
    if (i > 0) {
      await page.keyboard.down('c');
      await wait(900);
      await page.keyboard.up('c');
      await wait(700);
    }
    const again = page.locator('.catch-again');
    if (i % 2 === 1 && (await again.count())) {
      await again.click();
      console.log('cast again');
    } else
      await page.evaluate(async (n) => {
        const { lake, api } = window.__ph3d;
        const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
        const spots = [];
        for (let y = 176; y < 384; y += 32) for (let x = 304; x < 576; x += 32) if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) spots.push({ x, y });
        lake.tap(ray, spots[(n * 7) % spots.length]);
      }, i);
    await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase, null, { timeout: 20000 });
    await wait(1300);
    await S(`y${i}-1-wait`);
    console.log(i, JSON.stringify(await info()), '\n  hud:', await vis());
    await page.waitForFunction(() => { const p = window.__ph3d.lake.fishDebug()?.phase; return p === 'bite' || !p; }, null, { timeout: 30000, polling: 'raf' });
    if (await page.evaluate(() => window.__ph3d.lake.fishDebug()?.phase === 'bite')) await S(`y${i}-1b-bite`);
    await page.evaluate(() => { window.__ph3d.lake.press(null, null, null); window.__ph3d.lake.release(); window.__reel(); });
    await wait(1300);
    await S(`y${i}-2-reel`);
    console.log('  ', JSON.stringify(await info()));
    await wait(2200);
    await S(`y${i}-3-reel`);
    await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 60000, polling: 'raf' });
    await wait(120);
    await S(`y${i}-3b-end`);
    await wait(1500);
    await S(`y${i}-4-catch`);
    console.log('  after', JSON.stringify(await info()), '\n  hud:', await vis(), '\n  card:', await page.evaluate(() => document.querySelector('.catch-show')?.innerText.replace(/\n/g, ' / ')));
  }
  if (process.argv.includes('mouse')) {
    // The real pointer: press anywhere pushes the box, a finger still down never works the card's buttons, and the setting off = no zoom.
    const cast = () => page.evaluate(async () => {
      const { lake, api } = window.__ph3d;
      const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
      for (let y = 176; y < 384; y += 32) for (let x = 304; x < 576; x += 32) if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) return lake.tap(ray, { x, y });
    });
    await wait(1500);
    await cast();
    await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'bite', null, { timeout: 30000, polling: 'raf' });
    await page.mouse.move(W / 2, H * 0.35);
    await page.mouse.down();
    const box = () => page.evaluate(() => document.querySelector('.fish-box').style.left);
    await wait(300);
    const b0 = await box();
    await wait(500);
    console.log('press anywhere: box', b0, '->', await box());
    await page.mouse.up();
    await page.evaluate(() => window.__reel());
    await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { timeout: 60000, polling: 'raf' });
    await page.locator('.catch-again').waitFor({ timeout: 3000 }).catch(() => console.log('no card (a chest or a lost fish)'));
    if (await page.locator('.catch-again').count()) {
      const r = await page.locator('.catch-again').boundingBox();
      const early = () => page.evaluate(() => [document.querySelector('.catch-again')?.className, window.__ph3d.lake.fishDebug()?.phase ?? null]);
      await page.mouse.click(r.x + 40, r.y + 20);
      console.log('click at once', JSON.stringify(await early()));
      await wait(700);
      await page.evaluate(() => window.__ph3d.toast('A line that waits'));
      await wait(200);
      console.log('toast while the card is up:', await page.evaluate(() => document.querySelector('.toast')?.checkVisibility() ?? false));
      await page.mouse.click(r.x + 40, r.y + 20);
      await wait(900);
      console.log('click later', JSON.stringify(await early()), 'toast:', await page.evaluate(() => document.querySelector('.toast:not([hidden])')?.innerText));
      await page.keyboard.press('Escape');
    }
    await wait(1500);
    // The Settings row itself (Menu > Settings > Controls).
    console.log(await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Fishing close-up'));
      b?.click();
      return b?.textContent ?? 'no settings row';
    }));
    const z = (await info()).zoom;
    await cast();
    await page.waitForFunction(() => window.__ph3d.lake.fishDebug(), null, { timeout: 20000 });
    await wait(1200);
    console.log('setting off: zoom', z, '->', (await info()).zoom);
    await page.keyboard.press('Escape');
  }
  await page.waitForFunction(() => !document.querySelector('.catch-show'), null, { timeout: 20000 });
  await wait(1500);
  await S('end');
  console.log('end', JSON.stringify(await info()), await vis(), '\nerrors', errors.slice(0, 5));
} finally {
  await browser.close();
}
