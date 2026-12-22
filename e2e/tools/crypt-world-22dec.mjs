// MOBS + WORLD look (22 Dec): every room kind of a crypt floor, every enemy in it (still, wind-up, strike, death), the king. Same day = same
// crypt, so two runs compare. ONE headless browser. node e2e/tools/crypt-world-22dec.mjs <port> <outdir> [--pc] [--rooms] [--mobs]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5631';
const out = process.argv[3] ?? 'test-results/crypt-world';
const pc = process.argv.includes('--pc');
const all = !process.argv.includes('--rooms') && !process.argv.includes('--mobs');
const [W, H] = pc ? [1280, 800] : [360, 780];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: pc ? 1 : 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const day = Number(process.env.DAY ?? 0);
if (day) await ctx.addInitScript((ms) => { const R = Date; const now = R.now.bind(R); window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [now() + ms])); } static now() { return now() + ms; } }; }, day * 86400000);
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /THREE|shader/i.test(m.text())) && errors.push(m.text()));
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
await page.waitForTimeout(1500);
const S = (n) => page.screenshot({ path: `${out}/${W}-${n}.png` });
const info = async (n) => console.log(n, JSON.stringify(await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return { calls: i.calls, tris: i.triangles }; })));
await S('00-arrive');
await info('arrive');
// Keep the player alive and the floor empty; `at` = a room index (its floor cell nearest the middle).
const put = (room, foes = [], o = {}) => page.evaluate(({ room, foes, o }) => {
  const st = window.__ph3d.api.state, r = st.run, m = r.map, q = m.rooms[room];
  let best = null, bd = 1e9;
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => `${d.c},${d.r}`));
  for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) {
    if (m.blocks[y * m.cols + x] !== 'floor' || solid.has(`${x},${y}`)) continue;
    const d = Math.hypot(x - q.x - q.w / 2 + 0.5, y - q.y - q.h / 2 + 0.5);
    if (d < bd) { bd = d; best = { x: (x + 0.5) * 32, y: (y + 0.5) * 32 }; }
  }
  const p = { ...r.player, hp: 400, maxHp: 400, ...best, path: [] };
  const base = (window.__n = (window.__n ?? 9000) + 20);
  const enemies = foes.map(([kind, dx, dy, hp], i) => ({ id: base + i, kind, mimic: kind === 'mimic', ...(kind === 'mimic' ? { kind: 'skeleton' } : {}), hp, maxHp: hp, x: p.x + dx, y: p.y + dy, windupMs: 0, cooldownMs: o.cd ?? 99999, path: [], repathMs: 0, awake: true }));
  st.run = { ...r, player: p, enemies, packs: [], traps: undefined };
}, { room, foes, o });
// --seed=N --floor=F: another generated floor under the same run (its look only), to see the other kinds of room.
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
if (arg('seed')) {
  const got = await page.evaluate(async ({ seed, n, root, dark }) => {
    const { generateFloor } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/generate.ts`);
    const st = window.__ph3d.api.state, r = st.run, plan = generateFloor(seed, n, r.round);
    const s = plan.map.rooms[0];
    st.run = { ...r, ...(dark ? { daily: { day: 1, twist: 'dark_floor' } } : { daily: undefined }), seed, floor: n, map: plan.map, chests: plan.chests, enemies: [], drops: [], packs: [], smash: undefined, traps: undefined, landmark: undefined, shrine: undefined, player: { ...r.player, hp: 400, maxHp: 400, path: [], x: (s.x + s.w / 2) * 32, y: (s.y + s.h / 2) * 32 } };
    window.__ph3d.crypt.refloor?.();
    return plan.map.roomInfo.map((q) => q.theme);
  }, { seed: Number(arg('seed')), n: Number(arg('floor') ?? 2), dark: process.argv.includes('--dark'), root: process.cwd().replaceAll('\\', '/') });
  console.log('floor', got.join(' '));
  await page.waitForTimeout(1500);
}
const rooms = await page.evaluate(() => { const m = window.__ph3d.api.state.run.map; return m.rooms.map((q, i) => [i, m.roomInfo?.[i]?.theme, q.w, q.h]); });
console.log('twist', await page.evaluate(() => window.__ph3d.api.state.run.daily?.twist));
console.log('rooms', JSON.stringify(rooms));
if (all || process.argv.includes('--rooms')) {
  const done = new Set();
  for (const [i, theme] of rooms) {
    if (done.has(theme)) continue;
    done.add(theme);
    await put(i);
    await page.waitForTimeout(1700);
    // A shrine near the middle offers its card: look at the room behind it.
    await page.addStyleTag({ content: '.shrine-card, .crypt-shrine, [class*="shrine"] { display: none !important }' });
    await S(`r-${theme}`);
    await info(theme);
    if (process.argv.includes('--count')) console.log(await page.evaluate(() => {
      const m = {};
      window.__ph3d.crypt.scene.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry, n = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); const k = o.name || (o.isInstancedMesh ? 'inst' + g.attributes.position.count + '#' + o.count : (o.parent?.name || o.parent?.parent?.name || g.type) + (n > 500 ? Math.round(n) : '')); m[k] = (m[k] ?? 0) + n; });
      return JSON.stringify(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 16));
    }));
    if (process.argv.includes('--yaws')) for (const yaw of [90, 180, 270]) {
      await page.evaluate(() => window.__ph3d.crypt.turn(1));
      await page.waitForTimeout(1100);
      await S(`r-${theme}-${yaw}`);
    }
    if (process.argv.includes('--yaws')) { await page.evaluate(() => window.__ph3d.crypt.turn(1)); await page.waitForTimeout(900); }
  }
}
if (all || process.argv.includes('--mobs')) {
  const big = rooms.slice(1).filter((r) => r[1] !== 'crypt_garden').sort((a, b) => b[2] * b[3] - a[2] * a[3])[0][0];
  const sets = { a: [['slime', 30, 26], ['skeleton', -46, 12], ['bat', 6, -46]], b: [['twin_ooze', 44, 14], ['ash_bowman', -40, 30], ['wickling', 0, 56]], c: [['tomb_ram', 48, 6], ['mimic', -40, 20], ['ooze_bit', 6, 44]], king: [['bone_king', 58, 10]] };
  for (const [n, foes] of Object.entries(sets)) {
    await put(big, foes.map((f) => [...f, 60]));
    await page.waitForTimeout(1500);
    await S(`m-${n}-still`);
    await info(`m-${n}`);
    await put(big, foes.map((f) => [...f, 60]), { cd: 500 });
    await page.waitForTimeout(1180);
    await S(`m-${n}-windup`);
    await page.waitForTimeout(330);
    await S(`m-${n}-strike`);
    await put(big, foes.map((f) => [...f, 60]));
    await page.waitForTimeout(400);
    await page.evaluate(() => { const st = window.__ph3d.api.state; st.run = { ...st.run, enemies: [] }; });
    await page.waitForTimeout(330);
    await S(`m-${n}-death`);
  }
}
// The scenery breaks: walk into the first pot that is drawn.
if (process.argv.includes('--break')) {
  await put(Number(arg('room') ?? 0));
  await page.waitForTimeout(1200);
  const count = (n) => page.evaluate((n) => { let k = 0; window.__ph3d.crypt.scene.traverse((o) => { if (o.name === n) k = o.count; }); return k; }, n);
  const before = await count('crypt-clutter-shards');
  await page.evaluate(() => {
    const st = window.__ph3d.api.state, p = st.run.player;
    let at = null, best = 1e9;
    window.__ph3d.crypt.scene.traverse((o) => {
      if (!/^crypt-clutter-(pot|stool|skull|bottle)/.test(o.name)) return;
      for (let i = 0; i < o.count; i++) {
        const [x, z] = [o.instanceMatrix.array[i * 16 + 12] * 32, o.instanceMatrix.array[i * 16 + 14] * 32], d = Math.hypot(x - p.x, z - p.y);
        if (d < best) { best = d; at = [x, z]; }
      }
    });
    st.run = { ...st.run, player: { ...p, x: at[0], y: at[1] } };
  });
  await page.waitForTimeout(260);
  await S('break');
  await page.waitForTimeout(900);
  console.log('shards', before, '->', await count('crypt-clutter-shards'));
}
console.log('errors', errors.length, [...new Set(errors)].slice(0, 6).join(' | ').slice(0, 1500));
await browser.close();
