// HUD 28 DEC (666): the chat grip, gold, hotel button, Store sign and night clock never cover each other. node e2e/tools/knop53-look.mjs <port> <outDir>
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [PORT, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const [W, H] of [[360, 780], [1280, 800]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
    await page.routeWebSocket(/ws|socket/, () => {});
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    });
    await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&chat&stage=0&hour=19`, { timeout: 180000 });
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 180000 });
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    await page.waitForTimeout(500);
    await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 180000 });
    await page.waitForTimeout(8000);
    // Every case sets the parts by hand; hits = two parts whose boxes cross, taps = what a tap on the middle of each part finds.
    const look = async (name, set) => {
      await page.evaluate((o) => {
        const q = (s) => document.querySelector(s);
        const gold = q('.hud3d-goldpill');
        gold.hidden = !o.gold;
        if (o.gold) gold.querySelector('.hud3d-pill-n').textContent = o.gold;
        q('.hud3d-gems .hud3d-pill-n').textContent = o.gems ?? '1240';
        q('.hud3d-place').hidden = !o.hotel;
        q('.hud3d-signwrap').hidden = q('.hud3d-sign').hidden = !o.sign;
        q('#ui').classList.toggle('sign-on', !!o.sign);
        const n = q('.hud3d-night');
        n.hidden = !o.night;
        if (o.night) n.firstChild.textContent = o.night;
        q('.hud3d-gems').classList.toggle('g2-hl', !!o.store);
      }, set);
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const parts = [...document.querySelectorAll('.hud3d-chip, .hud3d-gems, .hud3d-shop-sign, .hud3d-goldpill, .hud3d-place, .hud3d-sign, .hud3d-night, .hud3d-top .gm3d-btn, .hud3d-col:not(.run3d-corner) .icon-btn, .ch3d-handle')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0);
        const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
        const nm = (e) => e.className.replace(/hud3d-pill |ui-panel /g, '').slice(0, 24);
        const hits = [];
        parts.forEach((a, i) => parts.slice(i + 1).forEach((c) => { if (a.contains(c) || c.contains(a)) return; const p = R(a), q = R(c); const w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); if (w > 0 && h > 0) hits.push(`${nm(a)} x ${nm(c)} ${w}x${h}`); }));
        const wrong = parts.filter((e) => e.matches('button')).filter((e) => { const p = R(e); const t = document.elementFromPoint((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); return !(t && e.contains(t)); }).map(nm);
        return { boxes: parts.map((e) => `${nm(e)} ${R(e)}`), hits, wrong };
      });
      console.log(W, name, JSON.stringify(r));
      await page.screenshot({ path: `${OUT}/${W}-${name}.png`, clip: { x: 0, y: 0, width: Math.min(W, 800), height: 260 } });
    };
    await look('tavern-night', { sign: true, night: 'Last 5:59' });
    await look('tavern-gold-night', { sign: true, night: '5:59', gold: '12' });
    await look('store', { sign: true, store: true, night: '5:59' });
    await look('square-gold', { gold: '250' });
    await look('square-gold-rich', { gold: '12500', gems: '123456' });
    await look('hotel-gold', { hotel: true, gold: '12500' });
    await look('hotel', { hotel: true });
    await ctx.close();
  }
} finally { await b.close(); }
