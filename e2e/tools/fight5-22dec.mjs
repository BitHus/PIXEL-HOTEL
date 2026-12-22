// C5 packs + C4 short look (22 Dec): a pack asleep seen from its doorway, the wake, the fight and 'Room clear' at 360x780; then a roll
// through a blow ('open!', the gold Attack disc). ONE headless browser (GPU d3d11).
// node e2e/tools/fight5-22dec.mjs <port> [outdir]      (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5493';
const out = process.argv[3] ?? 'test-results/fight5-22dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
const go = page.locator('button:has-text("Open my tavern")').first();
if (await go.count()) await go.click().catch(() => {});
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(2500);
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(1200);
for (let i = 0; i < 2; i++) {
  const yes = page.locator('.confirm-yes').first();
  if (await yes.count()) await yes.dispatchEvent('click');
  await page.waitForTimeout(900);
}
await page.waitForTimeout(2500);
const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
const facts = () => page.evaluate(() => {
  const r = window.__ph3d.api.state.run;
  return r ? { fight2: r.fight2, packs: (r.packs ?? []).map((p) => ({ room: p.room, ids: p.ids, woke: !!p.woke, cleared: !!p.cleared, held: p.held ? p.held.pickups.length + p.held.drops.length : 0 })), foes: r.enemies.length, open: r.player.openUntil ?? 0 } : null;
});
console.log('start', JSON.stringify(await facts()));
// Stand one block outside the first pack's room (its members weakened, the player cannot die), looking in.
const where = await page.evaluate(() => {
  const st = window.__ph3d.api.state;
  const r = st.run;
  const pk = r.packs?.[0];
  if (!pk) return null;
  const rc = r.map.rooms[pk.room];
  const ms = r.enemies.filter((e) => pk.ids.includes(e.id));
  const cx = ms.reduce((a, e) => a + e.x, 0) / ms.length;
  const cy = ms.reduce((a, e) => a + e.y, 0) / ms.length;
  st.run = { ...r, player: { ...r.player, hp: 400, maxHp: 400, x: cx - 80, y: cy, path: [] }, enemies: r.enemies.map((e) => (pk.ids.includes(e.id) ? { ...e, hp: Math.min(e.hp, 9), maxHp: Math.max(9, e.maxHp) } : e)) };
  return { rc, at: { x: cx - 80, y: cy }, kinds: ms.map((e) => e.kind) };
});
console.log('pack', JSON.stringify(where));
await page.waitForTimeout(500);
await S('01-pack-wake');
console.log('after step in', JSON.stringify(await facts()));
const atk = page.locator('.fb3d-crypt .fb3d-attack');
for (let i = 0; i < 40; i++) {
  const f = await facts();
  if (!f || f.packs[0]?.cleared) break;
  await atk.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(350);
  if (i === 2) await S('02-pack-fight');
  await atk.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
}
await page.waitForTimeout(150);
await S('03-room-clear');
console.log('after fight', JSON.stringify(await facts()));
await page.waitForTimeout(1200);
await S('04-loot');

// C4: a skeleton about to strike; roll through the blow.
await page.evaluate(() => {
  const st = window.__ph3d.api.state;
  const r = st.run;
  const p = r.player;
  st.run = { ...r, enemies: [...r.enemies, { id: 9001, kind: 'skeleton', mimic: false, hp: 300, maxHp: 300, x: p.x + 32, y: p.y, windupMs: 200, cooldownMs: 0, path: [], repathMs: 0, awake: true }] };
});
await page.waitForTimeout(60);
await page.locator('.fb3d-crypt .fb3d-dodge').dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', isPrimary: true });
await page.waitForTimeout(330);
await S('05-opened');
console.log('after roll', JSON.stringify(await facts()));
console.log('errors', errors.length, errors.slice(0, 6).join(' | ').slice(0, 800));
await ctx.close();
await browser.close();
