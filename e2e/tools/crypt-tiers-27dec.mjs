// CRYPT TIERS short look at 360 x 780: the door card (first tier open, a closed tier looked at, all cleared), a tier V run with the king's
// guards, the slashes, the result card. Usage: PORT=5931 OUT=<dir> node e2e/tools/crypt-tiers-27dec.mjs (own dev server)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5931';
const OUT = process.env.OUT ?? 'test-results/crypt-tiers';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); console.log(n); };
try {
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&square=0&stage=0`, { timeout: 150000 });
  await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.getByLabel('Display name').fill('Tess', { timeout: 150000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const door = async (cleared) => {
    await page.evaluate(async (n) => {
      const { api, crypt } = window.__ph3d;
      await api.forge('basic_sword');
      await api.holdTool('weapon');
      const one = { count: 1, firstSeenAt: 1 };
      const p = api.state.player;
      const seen = { ...p.seen, 'surprise:crypt': one, 'enemy:bone_king': one, knight_helm: one };
      for (let i = 1; i <= n; i++) seen[`crypttier:${i}`] = one;
      api.state = { ...api.state, player: { ...p, xp: 5460, level: 20, seen, wallet: { ...p.wallet, gems: 500 }, materials: { ...p.materials, carrot_soup: 2 } } };
      void crypt.askEnter();
    }, cleared);
    await page.waitForSelector('.crypt-tier-strip', { timeout: 20000 });
    await page.waitForTimeout(700);
  };
  const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(500); };
  await door(1);
  await shot('1-door-tier2');
  console.log(await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.crypt-tier, .crypt-run')].map((n) => { const b = n.getBoundingClientRect(); return [n.textContent.slice(0, 18), Math.round(b.width), Math.round(b.height), n.scrollWidth > n.clientWidth]; }))));
  await page.locator('[data-tier="5"]').tap();
  await page.waitForTimeout(300);
  await shot('2-door-closed-tier5');
  await close();
  await door(4);
  await shot('3-door-tier5');
  await page.locator('[data-run="tier"]').tap();
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 30000 });
  await page.waitForTimeout(5000);
  await shot('4-run-tier5');
  console.log(await page.evaluate(() => JSON.stringify({ tier: window.__ph3d.api.state.run.tier, traps: window.__ph3d.api.state.run.traps?.items.length })));
  // Down to the king: the real stairs, twice.
  for (let f = 2; f <= 3; f++) {
    await page.evaluate(() => { const { api } = window.__ph3d; const r = { ...api.state.run, status: 'exit_choice' }; delete r.runes; api.state = { ...api.state, run: r }; });
    await page.locator('.exit-buttons button').filter({ hasText: /deeper/i }).first().tap({ timeout: 20000 });
    await page.waitForFunction((n) => window.__ph3d.api.state.run.floor === n, f, { timeout: 20000 });
    await page.waitForTimeout(2500);
  }
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const r = api.state.run;
    const k = r.enemies.find((e) => e.kind === 'bone_king');
    const ok = (x, y) => r.map.blocks[Math.floor(y / 32) * r.map.cols + Math.floor(x / 32)] === 'floor';
    const at = [[0, 100], [0, -100], [100, 0], [-100, 0]].map(([x, y]) => ({ x: k.x + x, y: k.y + y })).find((s) => ok(s.x, s.y)) ?? { x: k.x, y: k.y + 60 };
    api.state = { ...api.state, run: { ...r, traps: undefined, enemies: r.enemies.map((e) => ({ ...e, cooldownMs: 60000, repathMs: 60000 })), player: { ...r.player, ...at, path: [], hp: 900, maxHp: 900 } } };
  });
  await page.waitForTimeout(1800);
  await shot('5-king-and-guards');
  // The king one blow from falling: the real fall, then the way out and the card.
  await page.evaluate(() => { const { api } = window.__ph3d; const r = api.state.run; api.state = { ...api.state, run: { ...r, enemies: r.enemies.filter((e) => e.kind === 'bone_king').map((e) => ({ ...e, hp: 1 })) } }; });
  await page.evaluate(() => { const { api } = window.__ph3d; const k = api.state.run.enemies[0]; return api.dungeonInput({ t: 'attack', id: k.id, hold: true }); });
  await page.waitForFunction(() => window.__ph3d.api.state.run.bossDefeated, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const { api } = window.__ph3d; api.state = { ...api.state, run: { ...api.state.run, status: 'exit_choice' } }; });
  await page.locator('.exit-buttons .confirm-yes').first().tap({ timeout: 20000 });
  await page.waitForSelector('.run-tier-won', { timeout: 20000 });
  await page.waitForTimeout(700);
  await shot('6-result');
  console.log(await page.evaluate(() => JSON.stringify([window.__ph3d.api.state.player.wardrobe.vigil_cloak, window.__ph3d.api.state.player.seen['crypttier:5']])));
  // The earned slashes, held still for the picture.
  await page.locator('.confirm-yes').first().tap();
  await page.waitForTimeout(3000);
  for (const [n, look] of [[2, 'silver'], [4, 'moon'], [5, 'ghost']]) {
    await page.evaluate(() => { const { api } = window.__ph3d; const seen = { ...api.state.player.seen }; for (let i = 1; i <= 5; i++) delete seen[`crypttier:${i}`]; api.state = { ...api.state, run: null, player: { ...api.state.player, seen } }; });
    for (let k = 0; k < 6 && (await page.locator('.confirm-panel, .panel-close').count()); k++) await close();
    await door(n);
    await page.locator('[data-run="tier"]').tap();
    await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 30000 });
    await page.waitForTimeout(4500);
    await page.evaluate(async () => {
      const { api, crypt } = window.__ph3d;
      const r = api.state.run, p = r.player;
      const foe = { id: 9001, kind: 'skeleton', mimic: false, hp: 90, maxHp: 90, x: p.x + 26, y: p.y + 20, windupMs: 0, cooldownMs: 99999, path: [], repathMs: 99999, awake: true, elder: true };
      api.state = { ...api.state, run: { ...r, packs: [], enemies: [foe] } };
      crypt.scene.traverse((m) => {
        if (!m.isMesh || !(m.renderOrder === 21 || m.renderOrder === 20) || !m.material.vertexColors || m.geometry.index?.count > 400) return;
        let vis = false;
        Object.defineProperty(m, 'visible', { get: () => vis, set: (v) => { if (v) vis = true; } });
        Object.defineProperty(m.material, 'opacity', { get: () => (m.renderOrder === 20 ? 0.45 : 1), set: () => {} });
      });
      await api.dungeonInput({ t: 'attack', id: 9001, hold: false });
    });
    await page.waitForTimeout(600);
    await shot(`7-slash-${look}`);
    await page.reload();
    await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
  }
} catch (e) {
  console.error('FAILED', e.message.slice(0, 600));
  await shot('failed');
} finally {
  await browser.close();
}
