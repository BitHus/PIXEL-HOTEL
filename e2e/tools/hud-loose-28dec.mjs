// HUD 28 DEC (loose icons + lantern): pictures and an overlap list per place. node e2e/tools/hud-loose-28dec.mjs <port> <outDir> [places] ; VP=1280x800 for desktop, GUIDE=1 keeps the guide on
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [PORT = '5646', OUT = 'test-results/hudloose', LIST = 'tavern,land,square,park,room,hall,mine,crypt'] = process.argv.slice(2);
const [W, H] = (process.env.VP ?? '360x780').split('x').map(Number);
const phone = W < 700;
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
  await page.routeWebSocket(/ws|socket/, () => {});
  await page.addInitScript((guide) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    if (!guide) localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  }, process.env.GUIDE === '1');
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&${process.env.GUIDE === '1' ? 'story=1' : 'stage=0'}&${process.env.Q ?? 'x'}&hour=${process.env.HOUR ?? 19}`, { timeout: 180000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 180000 });
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await page.waitForTimeout(500);
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 180000 });
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png` });
  const measure = () => page.evaluate(() => {
    const vis = (e) => !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
    const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const hud = [...document.querySelectorAll('.hud3d-chip, .hud3d-gems, .hud3d-goldpill, .hud3d-place, .hud3d-sign, .hud3d-night, .hud3d-top .gm3d-btn, .hud3d-col:not(.run3d-corner) .icon-btn, .rot3d-btn')].filter(vis);
    const rest = [...document.querySelectorAll('.g2, .toast, .orders-strip, .hotbar, .ch3d-handle, .letter-env, .sb3-chip, .quest-card, .stage3d, .evp3d, .supply3d, .deed3d, .rl3d-today, .rl3d button, .rl3d-home, .place-ribbon-words, .panel, .run3d-corner button, .mine3d-top, .crypt3d-top, .hb3d > button, .world-marks > *, .regular-tags > *')].filter(vis);
    const all = [...hud, ...rest];
    const hits = [];
    hud.forEach((a, i) => all.forEach((c, j) => { if (j <= i && j < hud.length) return; if (a.contains(c) || c.contains(a)) return; const p = R(a), q = R(c); const w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); if (w > 0 && h > 0) hits.push(`${a.className} x ${c.className} ${w}x${h}`); }));
    return { hud: hud.map((e) => `${(e.getAttribute('aria-label') ?? e.className).slice(0, 22)} ${R(e)}`), rest: rest.map((e) => `${e.className.slice(0, 26)} ${R(e)}`), hits };
  });
  const note = async (n) => { console.log(n, JSON.stringify(await measure(), null, 1)); await shot(n); };
  await wait(9000);
  const P = {
    land: () => void window.__ph3d.places.goPlace('realm'),
    square: () => void window.__ph3d.places.startOnSquare(),
    park: () => void window.__ph3d.places.enterPark(),
    hall: () => void window.__ph3d.places.enterCastle(),
    room: () => void window.__ph3d.places.openKind('hotel'),
  };
  if (process.env.GUIDE === '1') {
    for (let i = 0; i < 6; i++) { await note(`guide${i}`); const n = page.locator('.g2-next:visible'); if (await n.count()) await n.dispatchEvent('click'); await wait(1500); }
    await page.evaluate(() => { document.querySelector('#ui').classList.remove('g2-focus'); document.querySelector('.hud3d-gems').classList.add('g2-hl'); }); await wait(200); await note('guide-store');
  }
  if (process.env.MW) { // an open land: the Midwinter tile and its dot
    await page.evaluate(async () => { const g = window.__ph3d; const s = g.api.state; g.api.commit({ ...s, player: { ...s.player, staged: undefined } }); await g.api.save(); });
    await page.reload(); await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 90000 }); await wait(6000);
    const dot = () => page.evaluate(() => { const t = document.querySelector('.gm3d-tile[data-tile="midwinter"]'); return [t.style.display, t.title, t.querySelector('.new-dot').hidden, document.querySelector('.gm3d-btn').getAttribute('aria-label')]; });
    console.log('midwinter', await dot()); await page.locator('.gm3d-btn').click(); await wait(700); await shot('menu-midwinter');
    await page.locator('.gm3d-tile[data-tile="midwinter"]').click(); await wait(1200); await shot('midwinter-card'); await page.keyboard.press('Escape'); await wait(500); console.log('after opening', await dot());
  }
  for (const id of LIST.split(',')) {
    if (id === 'tavern') {
      await note('tavern-open');
      if (process.env.ONLY_NOW) continue;
      await page.locator('.hud3d-sign').click({ noWaitAfter: true });
      await wait(150); await shot('tavern-swing');
      await wait(1500); await note('tavern-closed');
      await page.mouse.move(W / 2, H * 0.6);
      const s = await page.locator('.hud3d-sign').boundingBox();
      await page.mouse.move(s.x + s.width / 2, s.y + 30); await page.mouse.down(); await wait(700); await page.mouse.up(); await wait(300);
      console.log('held closed', await page.evaluate(() => [document.querySelector('.toast')?.textContent, window.__ph3d.tavern.store.view.open]));
      await page.locator('.hud3d-sign').click(); await wait(500);
      console.log('tapped', await page.evaluate(() => [document.querySelector('.toast')?.textContent, window.__ph3d.tavern.store.view.open])); await note('tavern-toast');
      await page.evaluate(() => { const n = document.querySelector('.hud3d-night'); n.hidden = false; n.firstChild.textContent = 'Last 5:59'; document.querySelector('.hud3d-gems').classList.add('long'); document.querySelector('.hud3d-gems .hud3d-pill-n').textContent = '1234567'; document.querySelector('.hud3d-lv span').textContent = 'Lv 30'; });
      await note('tavern-full');
      await page.evaluate(() => { document.querySelector('.hud3d-night').hidden = true; document.querySelector('.hud3d-gems').classList.remove('long'); document.querySelector('.hud3d-gems .hud3d-pill-n').textContent = '100'; });
      await page.locator('.gm3d-btn').click(); await wait(700); await note('menu');
      console.log('menu dots', await page.evaluate(() => [...document.querySelectorAll('.gm3d-tile')].filter((t) => t.checkVisibility()).map((t) => `${t.dataset.tile}${t.querySelector('.new-dot').hidden ? '' : ' DOT'}`).join(', ')));
      await page.locator('.gm3d-tile[data-tile="shop"]').click(); await wait(900); await shot('catalog'); await page.keyboard.press('Escape'); await wait(500);
      const mw = page.locator('.gm3d-tile[data-tile="midwinter"]');
      await page.locator('.gm3d-btn').click(); await wait(400);
      if (await mw.isVisible()) { await mw.click(); await wait(900); await page.keyboard.press('Escape'); await wait(500); console.log('midwinter dot after opening', await page.evaluate(() => !document.querySelector('.gm3d-tile[data-tile="midwinter"] .new-dot').hidden)); } else await page.keyboard.press('Escape');
      await page.locator('.hud3d-gems').click(); await wait(700); console.log('gems tap opens', await page.evaluate(() => [...document.querySelectorAll('.panel')].filter((p) => p.checkVisibility()).map((p) => p.className))); await shot('gems-panel'); await page.keyboard.press('Escape'); await wait(500);
      continue;
    }
    if (id === 'mine' || id === 'crypt') {
      await page.evaluate((p) => { const g = window.__ph3d; const s = g.api.state; g.api.commit({ ...s, player: { ...s.player, level: Math.max(5, s.player.level) } }); void g[p].askEnter(); }, id);
      for (let i = 0; i < 5; i++) { await wait(900); for (const q of ['.toast button', '.confirm-take', '.mine-lift-btn[data-depth="1"]', '.confirm-yes', 'button:has-text("New rooms every time")']) { const l = page.locator(q).first(); if (await l.isVisible().catch(() => false)) { await l.dispatchEvent('click'); break; } } }
      await wait(6000); await note(id);
      await page.reload(); await wait(12000);
      continue;
    }
    await page.evaluate(P[id]); await wait(7000); await note(id);
  }
} finally { await b.close(); }
