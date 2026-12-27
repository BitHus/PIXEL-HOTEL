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
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png`, timeout: 120000 }); console.log(n); };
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
  // Tiers I to IV are cleared here: the scene must hold the blue arc (its band 0x2ce8f5) and not the plain one (0xfee761).
  console.log(await page.evaluate(() => {
    const has = (r, g, b) => { let hit = false; window.__ph3d.crypt.scene.traverse((m) => { const c = m.renderOrder === 21 && m.geometry?.attributes.color?.array; if (!c) return; const C = m.material.color.clone().setHex((r << 16) | (g << 8) | b); for (let i = 0; i < c.length; i += 3) if (Math.abs(c[i] - C.r) + Math.abs(c[i + 1] - C.g) + Math.abs(c[i + 2] - C.b) < 0.01) hit = true; }); return hit; };
    return `slash blue ${has(0x2c, 0xe8, 0xf5)}, plain ${has(0xfe, 0xe7, 0x61)}`;
  }));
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
  await page.locator('.confirm-yes').first().tap();
  // The four slashes side by side: the real module on the crypt's floor colour, plain step above, finisher below.
  await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js').catch(() => import('/@id/three'));
    const { createSlashFx3d, SLASH_LOOKS } = await import('/src/three/crypt/slashFx3d.ts');
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(720, 360);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#4a4550');
    const cam = new THREE.OrthographicCamera(-8, 8, 4, -4, 0.1, 50);
    cam.position.set(0, 14, 10);
    cam.lookAt(0, 0, 0);
    Object.values(SLASH_LOOKS).forEach(({ bands, echo }, i) => [1, 3].forEach((step, row) => {
      const fx = createSlashFx3d(scene, 1.25, 1.5, bands, echo);
      const x = -6 + i * 4, z = -3 + row * 4.4;
      fx.play(step, x, z, 0, 1, 1);
      fx.update(1.095, x, z);
    }));
    r.render(scene, cam);
    r.domElement.style.cssText = 'position:fixed;inset:0 auto auto 0;width:360px;height:180px;z-index:99999';
    r.domElement.id = 'slashes';
    document.body.append(r.domElement);
  });
  await page.locator('#slashes').screenshot({ path: `${OUT}/7-slashes.png` });
  console.log('7-slashes');
} catch (e) {
  console.error('FAILED', e.message.slice(0, 600));
  await shot('failed');
} finally {
  await browser.close();
}
