// JEWEL HEARTS 19 DEC: the six jewels on YOUR LAND (one atlas material: the heart glow + shimmer ride in the atlas alpha, realmGems.ts).
// Places the six in a row near the avatar and shoots at noon and at night, 412 x 915.
// Usage: node e2e/tools/jewel-land-19dec.mjs <port> [tag]   -> docs/art-sheets/jewel-hearts-19dec/land-<tag>-<hour>.png
import { chromium } from 'playwright';
import { boot, LEVEL } from './land19-lib.mjs';
const PORT = process.argv[2] || '5395';
const TAG = process.argv[3] || 'after';
const OUT = 'docs/art-sheets/jewel-hearts-19dec';
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const hour of ['12', '22']) {
  const { ctx, page, log } = await boot(b, 412, 915, PORT, `&hour=${hour}`, LEVEL);
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await page.waitForTimeout(1500);
  const placed = await page.evaluate(async () => {
    const ph = window.__ph3d, a = ph.api, r = ph.realm.e2e, p = a.state.player;
    const ids = ['cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost'];
    a.state = { ...a.state, player: { ...p, materials: { ...p.materials, ...Object.fromEntries(ids.map((i) => [i, 3])) } } };
    const g = r.grid, c = r.cell;
    const top = (x, z) => { for (let y = g.h - 2; y > 0; y--) { const id = g.cells[(y * g.d + z) * g.w + x]; if (id !== 0) return id === 255 ? -1 : y; } return -1; };
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const x = c.x - 3 + i, z = c.z + 2, y = top(x, z);
      if (y < 0) { out.push(null); continue; }
      const res = await a.realmPlace({ x, y, z, n: [0, 1, 0] }, ids[i]).catch((e) => ({ kind: 'err ' + e }));
      out.push(res.kind);
      if (i % 2 === 0 && res.kind === 'placed') await a.realmPlace({ x, y: y + 1, z, n: [0, 1, 0] }, ids[i]).catch(() => null);
    }
    await r.resync();
    return out;
  });
  console.log(hour, 'placed', JSON.stringify(placed));
  await page.evaluate(() => window.__ph3d.realm.zoom(1.6)); await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/land-${TAG}-${hour}.png` });
  console.log(hour, 'errors', log.slice(0, 5).join(' | ') || 'none');
  await ctx.close();
}
await b.close();
