// DEV: THE STONE WATCHER on his own floor in the real crypt, 360 x 780: stills of every beat from four sides, then a whole fight as a film.
// node e2e/tools/watcher-28dec.mjs <port> <outdir> [stills|film]     (ONE GPU browser: look first whether another one runs)
// The film is played with the real keys (WASD, F, Space) by a small bot that reads the run, as a careful player would.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const files = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('PAGE ' + e));
page.on('console', (m) => (m.type() === 'error' || /shader|Watcher/i.test(m.text())) && errors.push(m.text()));
page.on('request', (r) => /stone-watcher/.test(r.url()) && files.push(r.url().split('/').pop()));
await page.routeWebSocket(/pocketbarrel|presence/, () => {});
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForFunction(() => !!document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  console.log('file before a trip', files.length);
  const seed = await page.evaluate(async () => {
    const a = window.__ph3d.api;
    a.state = { ...a.state, player: { ...a.state.player, level: 8, xp: 2000, wallet: { ...a.state.player.wallet, gems: 500 } } };
    await a.forge('basic_sword');
    await a.holdTool('weapon');
    const { watcherSeed } = await import('/@fs/C:/Users/ajren/pb-agent-baas52/shared/src/dungeon/bossPhases.ts');
    let s = 100;
    while (!watcherSeed(s)) s++;
    window.__rng = a.rng;
    a.rng = () => (s - 0.5) / (2 ** 31 - 2);
    return s;
  });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => void window.__ph3d.crypt.askEnter().catch((e) => console.error('ask ' + e)));
    await page.waitForTimeout(2500);
    if (await page.locator('.crypt-run').count()) { await page.locator('.crypt-run').first().click(); await page.waitForTimeout(4000); }
    if (await page.evaluate(() => window.__ph3d.crypt.active)) break;
  }
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
  await page.waitForTimeout(5000);
  console.log('seed', seed, await page.evaluate(() => { window.__ph3d.api.rng = window.__rng; const r = window.__ph3d.api.state.run; return JSON.stringify({ seed: r.seed, watcher: r.watcher, floor: r.floor, max: r.maxFloors }); }), 'file', files.length);
  // Down to his floor through the real stairs card.
  await page.evaluate(() => { const st = window.__ph3d.api.state; st.run = { ...st.run, floor: st.run.maxFloors - 1, enemies: [], packs: undefined, runes: undefined, status: 'exit_choice' }; });
  await page.waitForSelector('.exit-buttons', { timeout: 20000 });
  await page.waitForTimeout(500);
  await shot('stairs');
  await page.locator('.run-deeper').first().tap();
  await page.waitForFunction(() => { const r = window.__ph3d.api.state.run; return r?.floor === r?.maxFloors && r.status === 'active'; }, null, { timeout: 15000 });
  await page.waitForTimeout(3500);
  // The player stands `dx, dy` from him (px); the others of the floor are put away, his room stays as it is made.
  const put = (o) => page.evaluate((o) => {
    const st = window.__ph3d.api.state, r = st.run;
    const e = r.enemies.find((x) => x.kind === 'bone_king') ?? window.__boss;
    window.__boss ??= { ...e };
    const id = o.fresh ? (window.__id = (window.__id ?? 5000) + 1) : e.id;
    const at = window.__boss;
    st.run = { ...r, traps: undefined, packs: undefined, player: { ...r.player, hp: o.hp ?? 400, maxHp: o.hp ?? 400, x: at.x + o.dx, y: at.y + o.dy, path: [], targetEnemyId: null },
      enemies: [{ ...at, id, path: [], windupMs: 0, cooldownMs: o.wait ?? 0, move: undefined, staggerMs: undefined, hp: o.left ?? 60, maxHp: 60, boss: o.boss }] };
  }, o);
  const boss = () => page.evaluate(() => { const r = window.__ph3d.api.state.run, e = r.enemies.find((x) => x.kind === 'bone_king'); return e ? { x: e.x, y: e.y, hp: e.hp, w: e.windupMs, move: e.boss?.move, dir: e.move && [e.move.dx, e.move.dy, !!e.move.locked], stuck: Math.max(e.staggerMs ?? 0, e.boss?.staggerMs ?? 0), phase: e.boss?.phase ?? 1, p: { x: r.player.x, y: r.player.y, hp: r.player.hp } } : { gone: true, p: { hp: r?.player.hp } }; });
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 12000, polling: 'raf' }).then(() => true, () => false);
  const windTo = (ms) => until((ms) => { const e = window.__ph3d.api.state.run.enemies[0]; return e?.windupMs > 0 && e.windupMs <= ms; }, ms);
  if (only !== 'film') {
    await put({ dx: 46, dy: 40, wait: 60000 });
    await page.waitForTimeout(4500);
    for (const a of [0, 90, 180, 270]) {
      await shot(`stand-${a}`);
      await page.evaluate(() => window.__ph3d.rig.turn(1));
      await page.waitForTimeout(900);
    }
    for (const [n, k] of [['slam', 0], ['sweep', 1]]) for (const a of [0, 90]) {
      await put({ dx: 34, dy: 12, wait: 300, boss: { phase: 1, n: k, staggerMs: 0, off: [] } });
      await windTo(700); await shot(`${n}-${a}-early`);
      await windTo(200); await shot(`${n}-${a}-late`);
      // Out of it in one jump: it misses and he is stuck.
      await page.evaluate(() => { const st = window.__ph3d.api.state, r = st.run, e = r.enemies[0]; st.run = { ...r, player: { ...r.player, x: e.x - 78, y: e.y + 10 } }; });
      await until(() => !(window.__ph3d.api.state.run.enemies[0]?.windupMs > 0));
      await page.waitForTimeout(40); await shot(`${n}-${a}-land`);
      await page.waitForTimeout(700); await shot(`${n}-${a}-stuck`);
      await page.waitForTimeout(1500);
      await page.evaluate((a) => window.__ph3d.rig.turn(a ? 3 : 1), a);
      await page.waitForTimeout(700);
    }
    await put({ dx: 34, dy: 20, wait: 60000, boss: { phase: 3, n: 0, staggerMs: 0, off: ['pauldron_l', 'pauldron_r', 'breastplate', 'belt'] } });
    await page.waitForTimeout(900); await shot('phase3');
  }
  if (only !== 'stills') {
    const cdp = await ctx.newCDPSession(page);
    const frames = [];
    cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, d: f.data }); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
    await put({ dx: 0, dy: 110, wait: 1800, hp: 60 });
    await page.waitForTimeout(900);
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 720, maxHeight: 1560 });
    const held = new Set();
    const keys = async (want) => {
      for (const k of [...held]) if (!want.has(k)) { held.delete(k); await page.keyboard.up(k); }
      for (const k of want) if (!held.has(k)) { held.add(k); await page.keyboard.down(k); }
    };
    const way = (x, y) => new Set([...(x > 0.38 ? ['d'] : x < -0.38 ? ['a'] : []), ...(y > 0.38 ? ['s'] : y < -0.38 ? ['w'] : [])]);
    const log = [];
    const t0 = Date.now();
    let lastHp = 60, side = 1, was = '', struck = 0, hpWas = 60;
    while (Date.now() - t0 < 70000) {
      const b = await boss();
      if (b.gone) break;
      const dx = b.p.x - b.x, dy = b.p.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (b.p.hp < lastHp) log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s hit for ${lastHp - b.p.hp} by ${b.move ?? was}`);
      lastHp = b.p.hp;
      if (b.w > 0 && b.move !== was) { log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${b.move} (phase ${b.phase})`); side = -side; struck = 0; }
      was = b.w > 0 ? b.move : '';
      if (b.w > 0 && b.move === 'slam') {
        if (d < 80) { await keys(way(dx / d, dy / d)); if (b.w <= 200 && d < 72) await page.keyboard.press(' '); } else await keys(new Set());
      } else if (b.w > 0 && b.move === 'sweep') {
        const [fx, fy, locked] = b.dir ?? [0, 1, false];
        const inside = d < 70 && (dx * fx + dy * fy) / d > 0.55;
        if (locked && inside) { await keys(way(-fy * side + (dx / d) * 0.4, fx * side + (dy / d) * 0.4)); if (b.w <= 200) await page.keyboard.press(' '); } else await keys(new Set());
      } else if (b.stuck > 250 && struck < 1) {
        // A careful player: one blow per opening, so the film shows all he can do.
        if (d > 38) await keys(way(-dx / d, -dy / d)); else { await keys(new Set()); await page.keyboard.press('f'); if (b.hp < hpWas) struck++; }
      } else if (d > 60) await keys(way(-dx / d, -dy / d));
      else await keys(new Set());
      hpWas = b.hp;
      await page.waitForTimeout(25);
    }
    await keys(new Set());
    log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${(await boss()).gone ? 'he fell' : 'he still stands'}, ${lastHp} hp left`);
    await page.waitForTimeout(3200);
    await cdp.send('Page.stopScreencast');
    console.log(log.join('\n'));
    frames.forEach((f, i) => writeFileSync(`${out}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(f.d, 'base64')));
    writeFileSync(`${out}/frames.txt`, frames.map((f, i) => `file 'f${String(i).padStart(4, '0')}.jpg'\nduration ${(((frames[i + 1]?.t ?? f.t + 0.05) - f.t) || 0.02).toFixed(4)}`).join('\n'));
    const gaps = frames.slice(1).map((f, i) => (f.t - frames[i].t) * 1000).sort((a, b) => a - b);
    console.log('frames', frames.length, 'median gap', gaps[gaps.length >> 1]?.toFixed(0), 'ms, longest', gaps.at(-1)?.toFixed(0));
  }
} finally {
  console.log('file fetched', files.length, 'errors', JSON.stringify([...new Set(errors)].slice(0, 8)));
  await browser.close();
}
