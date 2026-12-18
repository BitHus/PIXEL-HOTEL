// LAND 19 DEC check (coder): T19B-6 poured water in front of the avatar fades (shot before / after a pour on flat ground in front of
// the avatar) and PK1 the course mug in the hand while a run goes. Usage: node e2e/tools/land19-check.mjs <port>  (SHOTS=dir for the shots)
import { chromium } from 'playwright';
import { boot, LEVEL } from './land19-lib.mjs';
const PORT = process.argv[2] || '5641';
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const [W, H] of [[412, 915], [360, 780]]) {
  const { ctx, page, log, shot } = await boot(b, W, H, PORT, '', LEVEL);
  await page.evaluate(() => { const api = window.__ph3d.api; if (!api.state.player.gear.includes('bucket')) api.state.player.gear.push('bucket'); api.state.realm.bucket = 1; });
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__ph3d.realm.zoom(1.4)); await page.waitForTimeout(1200);
  // Pour on flat ground one or two cells toward the camera (south-ish: +z and +x both tried) from the avatar.
  await page.evaluate(() => window.__ph3d.realm.select('@bucket')); await page.waitForTimeout(300);
  // Fill the bucket at the nearest natural water first (the tester's way).
  await page.evaluate(async () => {
    const r = window.__ph3d.realm.e2e, g = r.grid, c = r.cell; let best = null;
    for (let z = c.z - 14; z <= c.z + 14; z++) for (let x = c.x - 14; x <= c.x + 14; x++) for (let y = g.h - 2; y > 0; y--) { const id = g.cells[(y * g.d + z) * g.w + x]; if (id === 0) continue; if (id === 255) { const d = Math.hypot(x - c.x, z - c.z); if (!best || d < best.d) best = { x, y, z, d }; } break; }
    if (!best) return; r.waterTap(best.x, best.y, best.z); await new Promise((ok) => setTimeout(ok, 6000));
  });
  console.log(W, 'bucket', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.water().bucket)));
  const at = await page.evaluate(async () => {
    const r = window.__ph3d.realm.e2e, g = r.grid, c = r.cell;
    const top = (x, z) => { for (let y = g.h - 2; y > 0; y--) { const id = g.cells[(y * g.d + z) * g.w + x]; if (id !== 0) return id === 255 ? -1 : y; } return -1; };
    const here = top(c.x, c.z);
    for (const [dx, dz] of [[1, 1], [0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1], [2, 2]]) {
      const x = c.x + dx, z = c.z + dz, y = top(x, z); if (y !== here) continue;
      const before = (window.__ph3d.api.state.realm.water ?? []).length;
      r.waterTap(x, y, z); await new Promise((ok) => setTimeout(ok, 2500));
      if ((window.__ph3d.api.state.realm.water ?? []).length > before) return { x, y, z, here, cell: c };
    }
    return null;
  });
  console.log(W, 'pour', JSON.stringify(at));
  await page.waitForTimeout(1500);
  await shot('poured-front');
  // PK1 course: a banner one step away and a bell further, walk onto the banner, look at the hand.
  const mug = await page.evaluate(async () => {
    const ph = window.__ph3d, a = ph.api, r = ph.realm.e2e, p = a.state.player;
    a.state = { ...a.state, player: { ...p, materials: { ...p.materials, banner_block: 2, call_bell: 2 } } };
    const g = r.grid, c = r.cell;
    const top = (x, z) => { for (let y = g.h - 2; y > 0; y--) { const id = g.cells[(y * g.d + z) * g.w + x]; if (id !== 0) return id === 255 ? -1 : y; } return -1; };
    const put = async (kind, dx, dz) => { for (let k = 0; k < 6; k++) { const x = c.x + dx - k, z = c.z + dz, y = top(x, z); if (y < 0) continue; const res = await a.realmPlace({ x, y, z, n: [0, 1, 0] }, kind); if (res.kind === 'placed') return { x, y: y + 1, z }; } return null; };
    ph.realm.select(null);
    const ban = await put('banner_block', -2, -1);
    const bell = await put('call_bell', -2, -6);
    if (!ban || !bell) return { ban, bell };
    await r.resync();
    await new Promise((ok) => setTimeout(ok, 1200));
    await r.walkNear(ban.x, ban.y + 1, ban.z);
    await new Promise((ok) => setTimeout(ok, 1500));
    return { ban, bell, held: r.water().held, cell: r.cell, course: r.course() };
  });
  console.log(W, 'course', JSON.stringify(mug));
  await shot('course-mug');
  const after = await page.evaluate(async (m) => {
    const r = window.__ph3d.realm.e2e; if (!m.bell) return null;
    await r.walkNear(m.bell.x, m.bell.y + 1, m.bell.z); await new Promise((ok) => setTimeout(ok, 1500));
    return { held: r.water().held, course: r.course() };
  }, mug);
  console.log(W, 'at the bell', JSON.stringify(after));
  console.log(W, 'errors', log.slice(0, 5).join(' | ') || 'none');
  await ctx.close();
}
await b.close();
