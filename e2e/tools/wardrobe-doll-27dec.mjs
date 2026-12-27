// The Wardrobe with owned sets and saved outfits (R21-LOOK-W7), phone and PC, local save only.
//   node e2e/tools/wardrobe-doll-27dec.mjs <port> <outDir> <tag>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, tag] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const own = ['tavern_keeper_hat', 'apron', 'tankard', 'clogs', 'knight_helm', 'tabard', 'short_cape', 'pointed_hat', 'moonweave', 'orb_staff', 'moth_wings', 'miner_lamp_cap', 'overalls', 'straw_hat', 'smock'];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const [w, h, touch] of [[360, 780, true], [1280, 800, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    await ctx.routeWebSocket(/.*/, (ws) => ws.close());
    await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
    const shot = (n) => page.screenshot({ path: `${out}/${tag}-${w}-${n}.png`, scale: 'css' });
    await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13`, { timeout: 120000 });
    const name = page.getByLabel('Display name');
    await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
    if (await name.count()) {
      await name.fill('Robin');
      for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) {
        await page.getByText(t).first().click().catch(() => {});
        await page.waitForTimeout(900);
      }
    }
    await page.waitForFunction(() => window.__ph3d?.me, null, { timeout: 90000 });
    await page.waitForTimeout(4000);
    await page.evaluate((ids) => {
      const { api, panels } = window.__ph3d;
      const p = api.state.player;
      api.state = { ...api.state, player: { ...p, wardrobe: { ...p.wardrobe, ...Object.fromEntries(ids.map((id, i) => [id, i % 4 ? 1 : 2])) } } };
      const l = api.state.look;
      const o = (pieces) => ({ pieces: { top: l.top, bottoms: l.bottoms, ...pieces }, shirt: l.shirt, legs: l.legs, shoes: l.shoes });
      localStorage.setItem('ph3d:outfits', JSON.stringify([o({ hat: 'tavern_keeper_hat', top: 'apron', hand: 'tankard' }), o({ hat: 'pointed_hat', bottoms: 'moonweave', back: 'moth_wings', hand: 'orb_staff' }), null, null]));
      panels.toggle('wardrobe');
    }, own);
    await page.waitForTimeout(3500);
    await shot('1-open');
    const box = await page.locator('.wd3d-figure').boundingBox();
    const m = await page.evaluate(() => {
      const r = (s) => [...document.querySelectorAll(s)].map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; });
      const body = document.querySelector('.wd3d .panel-body');
      return { figure: r('.wd3d-figure'), head: r('.wd3d-head'), body: r('.wd3d .panel-body'), overflowX: body.scrollWidth - body.clientWidth, buttons: r('.wd3d-head button') };
    });
    console.log(w, JSON.stringify(m));
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    await shot('2-swiped');
    const second = page.locator('.wd3d-round, .wd3d-wear').nth(1);
    await second.click();
    await page.waitForTimeout(1500);
    await shot('3-outfit');
    if (await page.locator('.wd3d-round').count()) {
      const info = () => page.locator('.wd3d-head .wd3d-info').innerText();
      const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('ph3d:outfits')).map((o) => o?.pieces.hat ?? null));
      console.log('after wear', await info());
      await page.locator('.wd3d-round').nth(2).click();
      console.log('free round', await info(), await kept());
      await page.locator('.wd3d-save').click();
      console.log('save on', await info());
      await shot('3b-saving');
      await page.locator('.wd3d-round').nth(0).click();
      console.log('replaced', await info(), await kept());
    }
    await page.locator('.wd3d-set').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => { document.querySelector('.wd3d-sets').scrollIntoView(); });
    await page.waitForTimeout(1500);
    await shot('4-sets');
    await ctx.close();
  }
} finally {
  await browser.close();
}
