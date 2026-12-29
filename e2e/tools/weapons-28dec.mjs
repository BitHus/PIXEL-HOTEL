// WEAPONS IN THE HAND, one short look at 360 x 780: the Forge tab with the weapons, a crypt fight with an axe, the swap on the bar.
// Usage: PORT=5960 OUT=<dir> node e2e/tools/weapons-28dec.mjs (own dev server)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5960';
const OUT = process.env.OUT ?? 'test-results/weapons';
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
const state = () => page.evaluate(() => { const p = window.__ph3d.api.state.player; return JSON.stringify({ gear: p.gear, equipped: p.equipped, iron: p.materials.iron_bar, coal: p.materials.coal }); });
try {
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&square=0&stage=0`, { timeout: 150000 });
  await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.getByLabel('Display name').fill('Tess', { timeout: 150000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const p = api.state.player;
    const one = { count: 1, firstSeenAt: 1 };
    const bag = Object.fromEntries(['wood', 'stone', 'coal', 'copper_bar', 'iron_bar', 'bone', 'echo_fang', 'mithril_bar', 'crypt_shard'].map((k) => [k, 40]));
    api.state = { ...api.state, player: { ...p, xp: 5460, level: 20, gear: [...p.gear.filter((g) => g !== 'basic_sword'), 'iron_sword', 'boar_spear'], seen: { ...p.seen, 'surprise:crypt': one }, materials: { ...p.materials, ...bag } } };
  });
  console.log('hooks', await page.evaluate(() => Object.keys(window.__ph3d).join(' ')));
  // The real route to the Forge tab where the page has one, else its panel hook.
  await page.evaluate(() => window.dispatchEvent(new Event('forge-open')));
  await page.waitForTimeout(900);
  const tab = page.getByRole('tab', { name: /forge/i }).or(page.getByRole('button', { name: /^forge$/i })).first();
  if (await tab.count()) await tab.tap().catch(() => {});
  await page.waitForTimeout(500);
  const row = page.locator('.forge-tier', { hasText: 'Bearded' });
  if (await row.count()) {
    await page.locator('.forge-tree', { hasText: 'Pick the one you like' }).evaluate((n) => n.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(400);
    await shot('1-forge');
    await row.scrollIntoViewIfNeeded();
    await row.locator('button').tap();
    await page.waitForTimeout(500);
    await shot('2-confirm');
    await page.locator('.confirm-yes').first().tap();
    await page.waitForTimeout(1500);
    await shot('3-forged');
  } else console.log('NO weapon rows');
  console.log(await state());
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  // Out of the bag onto the bar, the way a player does it.
  await page.keyboard.press('i');
  await page.waitForTimeout(900);
  await shot('3b-bag');
  for (const n of ['Boar spear', 'Bearded axe']) {
    await page.locator(`[aria-label^="${n}"]:visible`).first().tap({ timeout: 8000 }).catch((e) => console.log(n, e.message.slice(0, 200)));
    await page.waitForTimeout(700);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.locator('.hotbar-slot[data-tip-item="bearded_axe"]:visible').first().tap({ timeout: 8000 });
  await page.waitForTimeout(700);
  await shot('3c-bar');
  console.log('in the tavern', await page.evaluate(() => window.__ph3d.me.c.held), await state());
  await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(2000);
  await shot('3d-door');
  await page.locator('[data-run]:visible, .confirm-shade .confirm-yes:visible').first().tap({ timeout: 8000 });
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 30000 });
  await page.waitForTimeout(4000);
  await shot('4-crypt-axe');
  console.log('entered with', await page.evaluate(() => window.__ph3d.me.c.held));
  const fight = async (n) => {
    await page.evaluate(() => {
      const { api } = window.__ph3d;
      const r = api.state.run;
      const e = r.enemies[0];
      const ok = (x, y) => r.map.blocks[Math.floor(y / 32) * r.map.cols + Math.floor(x / 32)] === 'floor';
      const at = [[0, 34], [34, 0], [-34, 0], [0, -34]].map(([x, y]) => ({ x: e.x + x, y: e.y + y })).find((s) => ok(s.x, s.y)) ?? { x: e.x, y: e.y + 30 };
      api.state = { ...api.state, run: { ...r, traps: undefined, enemies: r.enemies.map((m) => ({ ...m, hp: 900, maxHp: 900, cooldownMs: 60000, repathMs: 60000 })), player: { ...r.player, ...at, path: [], hp: 900, maxHp: 900 } } };
      return api.dungeonInput({ t: 'attack', id: e.id, hold: true });
    });
    for (let i = 0; i < 5; i++) { await page.waitForTimeout(130); await shot(`${n}-${i}`); }
  };
  // The real way: the axe on the bar, then the spear out of the bag, in the middle of the run.
  const held = () => page.evaluate(() => window.__ph3d.me.c.held);
  const bar = (name) => page.locator(`.hotbar-slot[data-tip-item="${name}"]:visible`).first();
  await bar('bearded_axe').tap({ timeout: 8000 });
  await page.waitForTimeout(500);
  console.log('bar tap', await held(), await state());
  await fight('5-axe');
  await bar('boar_spear').tap({ timeout: 8000 }).catch((e) => console.log('bar spear', e.message.slice(0, 200)));
  await page.waitForTimeout(500);
  console.log('spear', await held(), await state());
  await fight('6-spear');
} finally {
  await browser.close();
}
