// FIXLIST S-17 / S-20 (4 Dec eve): the Grand Hotel stair runners and the crypt props (crates, gate arches, glowcaps in the dark).
// node e2e/tools/props-4dec.mjs <port> <outdir> [tag]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5861';
const out = process.argv[3] ?? 'test-results/props-4dec';
const tag = process.argv[4] ?? 'shot';
const only = process.env.ONLY ?? 'all';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript((seed) => {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}, Number(process.env.SEED ?? 7));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForTimeout(3000);
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
const S = async (n, wait = 700) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${tag}-${n}.png` });
  console.log('shot', n);
};

if (only === 'all' || only === 'hotel') {
  // The Grand Hotel lobby: the two stair runners lie side by side at the back wall (hotelRooms.json cols 16-17, row 0).
  // Shown in the own hotel room as data (view.setRoom), the same pair as the lobby: side by side, head against the back wall.
  await page.evaluate(() => window.__ph3d.places.openKind('hotel'));
  await page.waitForTimeout(3500);
  await page.evaluate(() => {
    const v = window.__ph3d.view;
    const room = v.room;
    const p = window.__ph3d.me.c.root?.position ?? window.__ph3d.me.c.group?.position;
    const pc = p ? Math.floor(p.x) : 3, pr = p ? Math.floor(p.z) : 4;
    const items = [0, 1].map((i) => ({ uid: 90001 + i, typeId: 'stair_runner', ownerId: 1, roomId: room.id, x: (pc - 1 + i) * 32 + 16, y: (pr - 2) * 32 + 32, facing: 'down', onItemUid: null }));
    v.setRoom(room, items);
  });
  await page.evaluate(() => window.__ph3d.rig.zoomBy?.(1.6));
  await S('h1-lobby', 2500);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); });
  await S('h2-lobby-turn', 1500);
}

if (only === 'all' || only === 'crypt') {
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(900);
  const yes = page.locator('.confirm-yes').first();
  if (await yes.count()) await yes.dispatchEvent('click');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    run.enemies.length = 0;
    run.player.hp = run.player.maxHp = 999;
    const m = run.map;
    const fl = (c, r) => c >= 0 && r >= 0 && c < m.cols && r < m.rows && m.blocks[r * m.cols + c] === 'floor';
    const has = (c, r) => (m.decor ?? []).some((d) => d.c === c && d.r === r);
    const pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
    m.decor = m.decor ?? [];
    // A gate: the nearest passage block (wall west + east, floor north + south) or (wall north + south, floor west + east).
    let gate = null;
    for (let d = 1; d < 14 && !gate; d++) for (let r = pr - d; r <= pr + d && !gate; r++) for (let c = pc - d; c <= pc + d && !gate; c++) {
      if (!fl(c, r) || has(c, r)) continue;
      if ((!fl(c - 1, r) && !fl(c + 1, r) && fl(c, r - 1) && fl(c, r + 1)) || (!fl(c, r - 1) && !fl(c, r + 1) && fl(c - 1, r) && fl(c + 1, r))) gate = { c, r };
    }
    if (gate) m.decor.push({ kind: 'gate_arch', c: gate.c, r: gate.r, solid: false });
    // Two crates and a glowcap patch next to the player, glowcaps far off in the dark too.
    const near = [];
    for (let d = 1; d < 5 && near.length < 4; d++) for (let r = pr - d; r <= pr + d && near.length < 4; r++) for (let c = pc - d; c <= pc + d && near.length < 4; c++) {
      if (Math.max(Math.abs(c - pc), Math.abs(r - pr)) !== d || !fl(c, r) || has(c, r)) continue;
      if (c === pc || r === pr) continue;
      near.push({ c, r });
      m.decor.push({ kind: ['crate', 'supply_crate', 'glowcap', 'crate'][near.length - 1], c, r, solid: false });
    }
    let far = 0;
    for (let r = pr - 9; r <= pr + 9; r++) for (let c = pc - 9; c <= pc + 9; c++) {
      if (far >= 12 || Math.max(Math.abs(c - pc), Math.abs(r - pr)) < 6 || !fl(c, r) || has(c, r) || (c * 7 + r * 3) % 5) continue;
      m.decor.push({ kind: 'glowcap', c, r, solid: false });
      far++;
    }
    return { gate, near, far, player: { c: pc, r: pr } };
  });
  console.log(JSON.stringify(info));
  await page.evaluate(() => window.__ph3d.crypt.enter(window.__ph3d.api.state.run, false));
  await page.waitForTimeout(800);
  const put = (c, r) => page.evaluate(([c, r]) => {
    const p = window.__ph3d.api.state.run.player;
    p.x = c * 32 + 16;
    p.y = r * 32 + 16;
  }, [c, r]);
  await S('c1-start', 1500);
  await page.evaluate((z) => window.__ph3d.rig.zoomBy?.(z), 1.5);
  await S('c2-props-near', 1200);
  await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
  await S('c3-props-turn', 1200);
  if (info.gate) {
    await page.evaluate(() => window.__ph3d.rig.zoomBy?.(1 / 1.5));
    await put(info.gate.c + 1, info.gate.r + 2);
    await S('c4-gate-a', 1800);
    await put(info.gate.c, info.gate.r - 1);
    await S('c5-gate-behind', 1800);
    await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
    await put(info.gate.c, info.gate.r + 1);
    await S('c6-gate-c', 1800);
    // Orbit: the avatar two blocks off the gate along its passage, 8 eighth turns (the gate full where its walls stand, low elsewhere).
    const along = await page.evaluate(([c, r]) => {
      const m = window.__ph3d.api.state.run.map;
      const fl = (c, r) => m.blocks[r * m.cols + c] === 'floor';
      return !fl(c - 1, r) && !fl(c + 1, r) ? [0, 1] : [1, 0];
    }, [info.gate.c, info.gate.r]);
    for (let i = 0; i < 8; i++) {
      await put(info.gate.c + along[0] * (i < 4 ? 2 : -2), info.gate.r + along[1] * (i < 4 ? 2 : -2));
      await page.evaluate(() => window.__ph3d.rig.turn(1));
      await S(`c7-orbit-${i}`, 1300);
    }
  }
}
console.log('errors', errors.slice(0, 4).join(' | ').slice(0, 400));
await browser.close();
