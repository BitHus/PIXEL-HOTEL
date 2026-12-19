// TESTER RUN 17a: punch toggle, hat picker, tutorial card, stash, pour (touch), welcome toast, menu. Shots r17-shots/
import { test } from '@playwright/test';
import * as fs from 'fs';
import { kit } from './run6kit';
import { watchErrors, openMore } from './helpers';
test.skip(true, '2D-era spec: starts via the 2D title (New game / 2D state), the build serves the 3D game as /; use e2e/tools and the _*.mjs scripts for 3D checks');

fs.mkdirSync('r17-shots', { recursive: true });
const tagOf = (page: any) => (page.viewportSize().width < 600 ? 'phone' : 'desktop');
const S = (page: any, n: string) => page.screenshot({ path: `r17-shots/${tagOf(page)}-${n}.png` });
const tap = async (page: any, x: number, y: number) => { if (tagOf(page) === 'phone') await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
const txt = (page: any, sel: string): Promise<string[]> => page.evaluate((s: string) => [...document.querySelectorAll(s)].map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').slice(0, 220)), sel);
const rect = (page: any, sel: string) => page.evaluate((s: string) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }), sel);

test('r17a', async ({ page }) => {
  test.setTimeout(600000); page.setDefaultTimeout(6000);
  const errs = watchErrors(page); const k = kit(page, 'r17a');
  const guard = async (n: string, f: () => Promise<void>) => { try { await f(); } catch (e) { k.note(`STEP ${n} THREW ${String((e as Error).message).split('\n')[0]}`); } };
  const vp = page.viewportSize()!;
  await page.goto('/?e2e'); await page.waitForTimeout(1500);
  await page.getByText('New game').first().click(); await page.getByLabel('Display name').fill('Tester');
  await page.getByText('Begin your story').click(); await page.getByRole('button', { name: 'Open my tavern' }).click();
  await page.waitForTimeout(800); await tap(page, 210, 20);
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); const t = await txt(page, '.toast'); if (t.length) { k.note('toast ' + JSON.stringify(t) + ' rect ' + JSON.stringify(await rect(page, '.toast'))); await S(page, '01-welcome-toast'); break; } }
  await page.waitForTimeout(3000); await S(page, '02-start');
  k.note('guide card ' + JSON.stringify(await txt(page, '.guide-card, .guide')) + ' rect ' + JSON.stringify(await rect(page, '.guide-card, .guide')));
  k.note('toast later ' + JSON.stringify(await txt(page, '.toast')) + ' rect ' + JSON.stringify(await rect(page, '.toast')));
  const st0 = await k.state();
  for (const id of ['stove', 'serving_hatch', 'brewing_barrel', 'barrel']) { const it = st0.items.find((i: any) => i.typeId === id); if (it) k.note(id + ' screen ' + JSON.stringify(await k.toScreen(it.x, it.y - 14))); }
  await k.patchAndContinue((s) => { const p = s.player ?? s; p.materials = { ...(p.materials ?? {}), roasted_turnip: 12, potato_stew: 6, dirt: 5 }; p.xp = 13; });
  await page.waitForTimeout(2500); await S(page, '03-continued');
  const zoomOut = async () => { await page.mouse.move(vp.width / 2, vp.height / 3); for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(150); } await page.waitForTimeout(800); };
  { const h0 = (await k.state()).items.find((i: any) => i.typeId === 'serving_hatch'); const q = await k.toScreen(h0.x, h0.y - 14); k.note('DEFAULT ZOOM hatch screen ' + JSON.stringify(q) + ' onscreen ' + (q.x > 0 && q.y > 0 && q.x < vp.width && q.y < vp.height) + ' zoom ' + await k.ph<any>('return h.st.shown.zoom')); }
  await zoomOut(); await S(page, '04-zoomedout');
  k.note('after continue toast ' + JSON.stringify(await txt(page, '.toast')) + ' rect ' + JSON.stringify(await rect(page, '.toast')) + ' guide ' + JSON.stringify(await rect(page, '.guide-card, .guide')));
  await guard('punch', async () => {
    await page.waitForTimeout(500);
    const av = await k.ph<any>('return {x:h.st.avatar.x,y:h.st.avatar.y}');
    const c = Math.floor(av.x / 32) + 2, r = Math.floor(av.y / 32) - 1;
    const hasBlock = async () => k.ph<any>(`const rm=h.st.room; const b=rm.blocks; if(!b) return 'noblocks'; const e=b instanceof Map? b.get('${c},${r}') : (b['${c},${r}'] ?? b[${r}*rm.w/32+${c}]); return JSON.stringify(e??null)`);
    const P = () => k.toScreen(c * 32 + 16, r * 32 + 16); let pp = await P();
    await page.keyboard.press('1'); await page.waitForTimeout(200); await tap(page, pp.x, pp.y); await page.waitForTimeout(1500);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    k.note('cell ' + c + ',' + r + ' after place ' + await hasBlock() + ' toast ' + JSON.stringify(await txt(page, '.toast')));
    await S(page, '40-placed');
    const btn = page.locator('.hotbar-punch'); const state = async () => (await btn.getAttribute('aria-pressed'));
    k.note('punch aria-pressed initial ' + await state());
    if ((await btn.getAttribute('aria-pressed')) === 'true') await btn.click({ force: true });
    await page.waitForTimeout(300); k.note('now ' + await state());
    for (let i = 0; i < 4; i++) { pp = await P(); await tap(page, pp.x, pp.y); await page.waitForTimeout(900); }
    k.note('CHILL after 4 taps ' + await hasBlock()); await S(page, '41-chill');
    await btn.click({ force: true }); await page.waitForTimeout(300); k.note('now ' + await state());
    for (let i = 0; i < 10; i++) { pp = await P(); await tap(page, pp.x, pp.y); await page.waitForTimeout(900); if ((await hasBlock()) === 'null') { k.note('broke after tap ' + (i + 1)); break; } }
    k.note('PUNCH ON after taps ' + await hasBlock()); await S(page, '42-after');
  });
  await guard('hat', async () => {
    await openMore(page, 'Avatar'); await page.waitForTimeout(800); await S(page, '30-avatar');
    const lk = async () => JSON.stringify((await k.state()).player?.look);
    const before = await lk();
    const hatTab = page.locator('.ui-panel button.tab-btn[title="Hat"]').first();
    k.note('tabs ' + JSON.stringify(await rect(page, '.ui-panel:visible .tab-btn')) + ' hat count ' + await hatTab.count());
    if (await hatTab.count()) { const ok = await hatTab.click({ timeout: 1500 }).then(() => true).catch(() => false); k.note('real click on Hat tab ok ' + ok); if (!ok) await hatTab.dispatchEvent('click'); }
    await page.waitForTimeout(500); await S(page, '31-hattab');
    const cands = page.locator('.ui-panel:visible .hat-row canvas, .ui-panel:visible .hat-row button'); const n = await cands.count(); k.note('hat candidates ' + n + ' wear btn ' + await page.getByRole('button', { name: /^Wear/ }).count());
    let ch = false; for (let i = 0; i < Math.min(n, 14) && !ch; i++) { await cands.nth(i).click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(400); const now = await lk(); if (now !== before) { ch = true; k.note('LOOK CHANGED on click ' + i + ' -> ' + now); } }
    k.note('hat worn on click ' + ch); await S(page, '32-hatworn'); await page.keyboard.press('Escape');
  });
  await guard('stash', async () => {
    const hatch = (await k.state()).items.find((i: any) => i.typeId === 'serving_hatch');
    const p = await k.toScreen(hatch.x, hatch.y - 14); k.note('hatch screen ' + JSON.stringify(p) + ' vp ' + JSON.stringify(vp));
    await tap(page, p.x, p.y);
    await page.locator('.stash-panel .stash-slots').waitFor({ state: 'visible', timeout: 12000 }).catch(() => k.note('STASH PANEL NOT OPEN by hatch tap'));
    await page.waitForTimeout(500); await S(page, '10-stash');
    k.note('slots rects ' + JSON.stringify(await rect(page, '.stash-slot')) + ' panel ' + JSON.stringify(await rect(page, '.stash-panel')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const reg = (await k.state()).items.find((i: any) => i.typeId === 'register'); const rp0 = await k.toScreen(reg.x, reg.y - 14); await tap(page, rp0.x, rp0.y); await page.waitForTimeout(3000); k.note('reg tap at ' + JSON.stringify(rp0));
    await page.locator('.ui-panel:visible').first().waitFor({ state: 'visible' }).catch(() => k.note('bar panel not open'));
    await page.getByText('Menu', { exact: true }).first().click({ timeout: 2000 }).catch(() => k.note('no Menu tab'));
    await page.waitForTimeout(500); await S(page, '11-menu-empty'); k.note('MENU before stash ' + JSON.stringify(await txt(page, '.ui-panel:visible')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const hp = await k.toScreen(hatch.x, hatch.y - 14); await tap(page, hp.x, hp.y);
    await page.locator('.stash-dish').first().waitFor({ state: 'visible', timeout: 12000 });
    await page.locator('.stash-dish').first().click(); await page.waitForTimeout(500);
    k.note('after load 1 ' + JSON.stringify(await txt(page, '.stash-slot')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    { const rq = await k.toScreen(reg.x, reg.y - 14); await tap(page, rq.x, rq.y); await page.waitForTimeout(3000); }
    await page.getByText('Menu', { exact: true }).first().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(500); await S(page, '12-menu-stocked'); k.note('MENU after 1 plate ' + JSON.stringify(await txt(page, '.ui-panel:visible')));
    k.note('low-stock dot els ' + await page.locator('.ui-panel [class*=low], .ui-panel [class*=dot]').count());
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  });
  await guard('register', async () => {
    const reg = (await k.state()).items.find((i: any) => i.typeId === 'register');
    const before = await k.toScreen(reg.x, reg.y - 20);
    await page.screenshot({ path: `r17-shots/${tagOf(page)}-20-register.png`, clip: { x: Math.max(0, before.x - 60), y: Math.max(0, before.y - 60), width: 120, height: 100 } });
  });
  await guard('pour', async () => {
    let g: any = null;
    for (let i = 0; i < 60 && !g; i++) { await page.waitForTimeout(2000); g = (await k.state()).tavern.guests.find((x: any) => x.order); }
    k.note('guest with order ' + !!g); if (!g) return;
    const p = await k.toScreen(g.x, g.y - 28); await tap(page, p.x, p.y);
    await page.waitForTimeout(5000); await S(page, '50-wait');
    const hx = Math.round(vp.width * 0.2), hy = Math.round(vp.height * 0.5);
    if (tagOf(page) === 'desktop') { await page.mouse.move(hx, hy); await page.mouse.down(); await page.waitForTimeout(500); await S(page, '51-holding'); await page.waitForTimeout(550); await page.mouse.up(); }
    else { const cdp = await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: hx, y: hy }] }); await page.waitForTimeout(500); await S(page, '51-holding'); await page.waitForTimeout(550); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    await page.waitForTimeout(500); k.note('tray ' + JSON.stringify((await k.state()).tavern.tray)); await S(page, '52-after');
    for (let i = 0; i < 20; i++) { const t = await txt(page, '.toast'); if (t.length) { k.note('toast ' + JSON.stringify(t) + ' rect ' + JSON.stringify(await rect(page, '.toast'))); await S(page, '53-toast'); break; } await page.waitForTimeout(400); }
  });
  k.note('errors ' + errs.list.length + ' ' + JSON.stringify(errs.list));
});
