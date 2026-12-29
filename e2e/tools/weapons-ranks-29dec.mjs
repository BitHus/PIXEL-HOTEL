// WEAPONS IN THE HAND, the rarity ladder in the game at 360 x 780: the Forge rows, the bag, then a common, a rare and an ultra rare weapon in the crypt.
// Usage: PORT=5960 OUT=<dir> node e2e/tools/weapons-ranks-29dec.mjs (own dev server)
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
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const p = api.state.player;
    const one = { count: 1, firstSeenAt: 1 };
    const weapons = ['tavern_sword', 'boar_spear', 'bearded_axe', 'oak_cudgel', 'harbour_cutlass', 'winged_spear', 'thorn_mace', 'gravemoon_axe'];
    const bag = Object.fromEntries(['wood', 'cloth', 'crystal', 'iron_bar', 'bone', 'mithril_bar'].map((k) => [k, 40]));
    api.state = { ...api.state, player: { ...p, xp: 5460, level: 20, gear: [...p.gear.filter((g) => g !== 'basic_sword'), 'mithril_sword', ...weapons], seen: { ...p.seen, 'surprise:crypt': one }, materials: { ...p.materials, ...bag } } };
  });
  await page.evaluate(() => window.dispatchEvent(new Event('forge-open')));
  await page.waitForTimeout(1200);
  await page.locator('.forge-tier', { hasText: 'Winged' }).evaluate((n) => n.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(500);
  await shot('r1-forge');
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  await page.keyboard.press('i');
  await page.waitForTimeout(900);
  await shot('r2-bag');
  console.log('rank', await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.inv3d-cell')].filter((n) => /Grave|Winged/.test(n.getAttribute('aria-label') ?? '')).map((n) => [n.className, getComputedStyle(n).getPropertyValue('--rank'), getComputedStyle(n).getPropertyValue('--rank-ultra_rare'), getComputedStyle(n).boxShadow]))));
  for (const n of ['Bearded axe', 'Winged spear', 'Harbour cutlass', 'Grave moon axe']) {
    await page.locator(`[aria-label^="${n}"]:visible`).first().tap({ timeout: 8000 }).catch((e) => console.log(n, e.message.slice(0, 200)));
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const bar = (id) => page.locator(`.hotbar-slot[data-tip-item="${id}"]:visible`).first();
  await bar('gravemoon_axe').tap({ timeout: 8000 });
  await page.waitForTimeout(900);
  await shot('r3-tavern');
  await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(2000);
  await page.locator('[data-run]:visible, .confirm-shade .confirm-yes:visible').first().tap({ timeout: 8000 });
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  for (const id of ['bearded_axe', 'winged_spear', 'harbour_cutlass', 'gravemoon_axe']) {
    await bar(id).tap({ timeout: 8000 }).catch((e) => console.log(id, e.message.slice(0, 200)));
    await page.waitForTimeout(900);
    console.log(id, await page.evaluate(() => window.__ph3d.me.c.held));
    await shot(`r4-${id}`);
  }
  const calls = () => page.evaluate(() => window.__ph3d.stage?.renderer?.info?.render?.calls ?? null);
  console.log('draw calls', await calls());
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const r = api.state.run;
    const e = r.enemies[0];
    const ok = (x, y) => r.map.blocks[Math.floor(y / 32) * r.map.cols + Math.floor(x / 32)] === 'floor';
    const at = [[0, 34], [34, 0], [-34, 0], [0, -34]].map(([x, y]) => ({ x: e.x + x, y: e.y + y })).find((s) => ok(s.x, s.y)) ?? { x: e.x, y: e.y + 30 };
    api.state = { ...api.state, run: { ...r, traps: undefined, enemies: r.enemies.map((m) => ({ ...m, hp: 900, maxHp: 900, cooldownMs: 60000, repathMs: 60000 })), player: { ...r.player, ...at, path: [], hp: 900, maxHp: 900 } } };
    return api.dungeonInput({ t: 'attack', id: e.id, hold: true });
  });
  await page.waitForTimeout(900);
  for (let i = 0; i < 9; i++) { await page.waitForTimeout(70); await shot(`r5-${i}`); }
} finally {
  await browser.close();
}
