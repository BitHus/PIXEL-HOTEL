// REALM S3 (3D realm coder, 2 Dec): the block realm in the real 3D game, headless. Worlds -> My realm, punch a grass block (the drop flies
// into the bag), place a dirt block on a SIDE face, plant a seed, reload the page and enter again: the changes are still there.
// Prints draw calls, chunk rebuild times and console errors; shots go to <outdir> (look at them, do not commit them).
// Usage: PW_CHROME=<chrome> node e2e/tools/realmshot.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5213';
const out = process.argv[3] ?? 'test-results/realm';
const url = `http://localhost:${port}/three.html?notitle&e2e&stats`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);

  // Worlds -> My realm.
  await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Worlds"]')?.click());
  await page.waitForTimeout(600);
  await S('00-worlds');
  const card = page.locator('.world-card.place-realm').first();
  check(`${name} realm card on top`, (await page.locator('.world-card').first().getAttribute('class'))?.includes('place-realm') ?? false);
  await card.dispatchEvent('click');
  await page.waitForTimeout(2500);
  check(`${name} realm active`, await page.evaluate(() => window.__ph3d.realm.active));
  await S('01-realm');
  const stats = await page.evaluate(() => window.__ph3d.realm.stats());
  console.log(name, 'stats', JSON.stringify(stats));

  /** Presses a world point (a block face) like a finger or the mouse: down, up. */
  const tapFace = async (f) => {
    const p = await page.evaluate((f) => window.__ph3d.realm.e2e.screenOf(f.x, f.y, f.z, f.n, f.up ?? 0.5), f);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    await page.waitForTimeout(700);
    return p;
  };
  /** A face near the feet that the screen pick sees as itself (not hidden behind another block). */
  const findFace = (want) =>
    page.evaluate((want) => {
      const r = window.__ph3d.realm.e2e;
      const f = r.cell;
      const out = [];
      for (let dy = -2; dy <= 1; dy++)
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const c = { x: f.x + dx, y: f.y + dy, z: f.z + dz };
            const k = r.kindAt(c.x, c.y, c.z);
            if (k === 'air' || k === 'lava' || k === 'bedrock') continue;
            for (const n of want === 'top' ? [[0, 1, 0]] : [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
              const into = { x: c.x + n[0], y: c.y + n[1], z: c.z + n[2] };
              if (r.kindAt(into.x, into.y, into.z) !== 'air') continue;
              if (want === 'top' && Math.max(Math.abs(dx), Math.abs(dz)) !== 1) continue;
              if (want === 'side' && (into.x === f.x && into.z === f.z)) continue;
              // A side face of a hole shows only its upper part: try a few heights.
              for (const up of n[1] === 0 ? [0.5, 0.75, 0.9] : [0.5]) {
                const p = r.screenOf(c.x, c.y, c.z, n, up);
                const hit = r.pick(p.x, p.y);
                if (hit && hit.x === c.x && hit.y === c.y && hit.z === c.z && hit.n.join() === n.join()) {
                  out.push({ ...c, n, up, d: Math.abs(dx) + Math.abs(dz) + Math.abs(dy) });
                  break;
                }
              }
            }
          }
      out.sort((a, b) => a.d - b.d);
      return out[0] ?? null;
    }, want);
  const bag = (id) => page.evaluate((id) => window.__ph3d.api.getInventory().then((i) => i.materials[id] ?? 0), id);

  // 1. Punch the grass next to the feet (fist): it breaks (hardness 1); a break drops dirt by chance (BLOCK_DROPS), so punch until one
  //    pops out, then it flies into the bag.
  const dirt0 = await bag('dirt');
  let grass = null;
  for (let i = 0; i < 8; i++) {
    const g = await findFace('top');
    if (!g) break;
    const before = await page.evaluate((g) => window.__ph3d.realm.e2e.kindAt(g.x, g.y, g.z), g);
    await tapFace(g);
    const after = await page.evaluate((g) => window.__ph3d.realm.e2e.kindAt(g.x, g.y, g.z), g);
    if (i === 0) {
      grass = g;
      check(`${name} punch breaks ${before}`, after === 'air', after);
      await S('02-punched');
    }
    await page.waitForTimeout(500);
    if ((await page.evaluate(() => window.__ph3d.realm.e2e.drops().length + window.__ph3d.realm.e2e.picked())) > 0) break;
  }
  check(`${name} a grass top in reach`, grass !== null);
  await page.waitForTimeout(150);
  await S('02b-drop');
  await page.waitForTimeout(2500);
  const dirt1 = await bag('dirt');
  const picked = await page.evaluate(() => window.__ph3d.realm.e2e.picked());
  check(`${name} the drop flew into the bag`, picked > 0 && dirt1 + (await bag('dirt_seed')) > dirt0, `dirt ${dirt0} -> ${dirt1}, picked ${picked}`);
  await S('03-picked');
  if (dirt1 === 0) await page.evaluate(() => (window.__ph3d.api.state.player.materials.dirt = 3));

  // 2. Place dirt on a SIDE face (the tool = dirt; the ghost shows first).
  await page.evaluate(() => window.__ph3d.realm.select('dirt'));
  await page.waitForTimeout(400);
  const side = await findFace('side');
  check(`${name} a side face in reach`, side !== null, JSON.stringify(side));
  let placedAt = null;
  if (side) {
    const p = await page.evaluate((f) => window.__ph3d.realm.e2e.screenOf(f.x, f.y, f.z, f.n, f.up), side);
    await page.mouse.move(p.x, p.y); // PC hover: the ghost on that face
    await page.waitForTimeout(300);
    await S('04-ghost');
    await tapFace(side);
    placedAt = { x: side.x + side.n[0], y: side.y + side.n[1], z: side.z + side.n[2] };
    const k = await page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), placedAt);
    check(`${name} placed on the side face`, k === 'dirt', `${JSON.stringify(placedAt)} = ${k}`);
    await S('05-placed');
  }

  // 3. Plant a seed (a test grant of 3 turnip seeds) on a grass top.
  await page.evaluate(() => {
    const m = window.__ph3d.api.state.player.materials;
    m.turnip_seed = (m.turnip_seed ?? 0) + 3;
    window.__ph3d.realm.select('turnip_seed');
  });
  await page.waitForTimeout(300);
  const top = await findFace('top');
  let host = null;
  if (top) {
    await tapFace(top);
    host = `${top.x},${top.y},${top.z}`;
    const planted = await page.evaluate((k) => !!window.__ph3d.realm.e2e.realm.plants[k], host);
    check(`${name} planted a seed on ${host}`, planted);
    await S('06-planted');
  } else check(`${name} a top to plant on`, false);

  // 4. Move (desk: W held; the phone's stick needs a real thumb) and the Action button / E with the fist on the target in front.
  await page.evaluate(() => window.__ph3d.realm.select(null));
  if (name === 'desk') {
    const a = await page.evaluate(() => window.__ph3d.realm.e2e.feet);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(300);
    const b = await page.evaluate(() => window.__ph3d.realm.e2e.feet);
    check(`${name} W walks`, Math.hypot(b.x - a.x, b.z - a.z) > 0.5, `${a.x.toFixed(2)},${a.z.toFixed(2)} -> ${b.x.toFixed(2)},${b.z.toFixed(2)}`);
  }
  const ledger0 = await page.evaluate(() => window.__ph3d.api.state.ledger.length);
  if (name === 'desk') {
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyE');
  } else {
    const btn = page.locator('.rl3d-act').first();
    await btn.dispatchEvent('pointerdown', { pointerId: 9, button: 0 });
    await page.waitForTimeout(700);
    await btn.dispatchEvent('pointerup', { pointerId: 9, button: 0 });
  }
  await page.waitForTimeout(400);
  const acted = await page.evaluate(() => Object.keys(window.__ph3d.realm.e2e.realm.cracks).length > 0);
  const ledger1 = await page.evaluate(() => window.__ph3d.api.state.ledger.length);
  // The target in front may be the block that carries the new plant: then the punch shakes it ("Not ripe yet").
  const unripe = await page.evaluate(() => document.body.textContent.includes('Not ripe yet'));
  check(`${name} the Action button punches the target in front`, acted || ledger1 > ledger0 || unripe, `cracks ${acted}, ledger ${ledger0} -> ${ledger1}, unripe ${unripe}`);
  await S('06c-action');
  // Chunk rebuilds: three rounds over every live chunk (the first round warms the JIT up).
  const rounds = [];
  for (let i = 0; i < 3; i++) rounds.push(await page.evaluate(() => window.__ph3d.realm.e2e.rebuildAll()));
  const warm = rounds.slice(1).flat().sort((a, b) => a - b);
  console.log(name, 'chunk rebuild ms', rounds.map((r) => r.map((v) => v.toFixed(1)).join(' ')).join(' | '), `median ${warm[Math.floor(warm.length / 2)].toFixed(2)} max ${warm[warm.length - 1].toFixed(2)}`);

  // 5. Reload, enter again: the changes are still there.
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForTimeout(3500);
  for (let i = 0; i < 5 && !(await page.locator('.world-card.place-realm').count()); i++) {
    await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Worlds"]')?.click());
    await page.waitForTimeout(1000);
  }
  await S('06b-worlds-again');
  await page.locator('.world-card.place-realm').first().dispatchEvent('click');
  await page.waitForTimeout(2500);
  if (grass) {
    const k = await page.evaluate((g) => window.__ph3d.realm.e2e.kindAt(g.x, g.y, g.z), grass);
    const filled = placedAt && placedAt.x === grass.x && placedAt.y === grass.y && placedAt.z === grass.z;
    check(`${name} reload: the punched grass is still gone`, k === (filled ? 'dirt' : 'air'), k);
  }
  if (placedAt) check(`${name} reload: the placed dirt is still there`, (await page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), placedAt)) === 'dirt');
  if (host) check(`${name} reload: the plant is still there`, await page.evaluate((k) => !!window.__ph3d.realm.e2e.realm.plants[k], host));
  await S('07-reloaded');
  console.log(name, 'stats after reload', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.stats())));

  // 6. Worlds -> Tavern: back in the room.
  await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Worlds"]')?.click());
  await page.waitForTimeout(500);
  await page.locator('.world-card.place-shop').first().dispatchEvent('click');
  await page.waitForTimeout(1500);
  check(`${name} back in the tavern`, !(await page.evaluate(() => window.__ph3d.realm.active)));
  await S('08-back');
  console.log(name, 'errors', errors.length, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
console.log(failed === 0 ? 'ALL OK' : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
