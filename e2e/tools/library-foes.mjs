// The two LIBRARY FOES and the book stack in the real crypt (28 Dec): stills at every beat, from four sides, and jpeg frames for a clip.
// node e2e/tools/library-foes.mjs <port> <outdir> [books]     (360x780, ONE GPU browser: look first whether another one runs)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('PAGE ' + e));
page.on('console', (m) => (m.type() === 'error' || /shader/i.test(m.text())) && errors.push(m.text()));
await page.routeWebSocket(/pocketbarrel|presence/, () => {});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&square=0&stage=0`);
  await page.waitForFunction(() => !!document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const a = window.__ph3d.api;
    a.state = { ...a.state, player: { ...a.state.player, level: 1, xp: 0, wallet: { ...a.state.player.wallet, gems: 500 } } };
    await a.forge('basic_sword');
    await a.holdTool('weapon');
    window.__rng = a.rng;
    a.rng = () => 72.5 / (2 ** 31 - 2); // seed 73: a first floor with a dry library (a wet room has no clutter)
  });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => void window.__ph3d.crypt.askEnter().catch((e) => console.error('ask ' + e)));
    await page.waitForTimeout(2500);
    if (await page.locator('.crypt-run').count()) { await page.locator('.crypt-run').first().click(); await page.waitForTimeout(4000); }
    if (await page.evaluate(() => window.__ph3d.crypt.active)) break;
  }
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => { window.__ph3d.api.rng = window.__rng; });
  console.log('floor', await page.evaluate(() => { const r = window.__ph3d.api.state.run; const n = {}; for (const e of r.enemies) n[e.kind] = (n[e.kind] ?? 0) + 1; return JSON.stringify({ library: r.library, n, themes: r.map.roomInfo?.map((x) => x.theme) }); }));
  const stage = (foes, near) => page.evaluate(({ foes, near }) => {
    const st = window.__ph3d.api.state, r = st.run, m = r.map, C = m.cols;
    const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * C + d.c));
    let best = -1, x = 0, y = 0;
    for (let q = 0; q < m.rows; q++) for (let c = 0; c < C; c++) {
      if (near) { const i = m.rooms.findIndex((o) => c > o.x && c < o.x + o.w - 1 && q > o.y && q < o.y + o.h - 1); if (m.roomInfo?.[i]?.theme !== near) continue; }
      let k = 0;
      for (; k < 5; k++) { let all = true; for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) if (solid.has((q + dy) * C + c + dx) || m.blocks[(q + dy) * C + c + dx] !== 'floor') all = false; if (!all) break; }
      if (k > best) { best = k; x = (c + 0.5) * 32; y = (q + 0.5) * 32; }
    }
    window.__n = (window.__n ?? 9000) + 10;
    st.run = { ...r, traps: undefined, packs: [], player: { ...r.player, hp: 200, maxHp: 200, x, y, path: [], targetEnemyId: null },
      enemies: foes.map((f, i) => ({ id: window.__n + i, kind: f.kind, hp: f.hp ?? 300, maxHp: f.hp ?? 300, x: x + f.dx, y: y + (f.dy ?? 0), windupMs: 0, cooldownMs: f.wait ?? 1500, path: [], repathMs: 0, awake: true })) };
    return best;
  }, { foes, near });
  const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
  const foe = () => page.evaluate(() => { const e = window.__ph3d.api.state.run.enemies[0]; return e && { w: e.windupMs, k: e.move?.kind, hops: e.hops }; });
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 12000, polling: 'raf' }).then(() => true, () => false);
  const only = process.argv[4]; // 'books' = only the stacks
  if (only !== 'books') {
  for (const kind of ['bite_book', 'ink_spirit']) {
    console.log(kind, 'room', await stage([{ kind, dx: kind === 'bite_book' ? 62 : 90, wait: 1500 }], 'library'));
    await page.waitForTimeout(700);
    for (const a of [0, 90, 180, 270]) { // one whole blow from every side
      await shot(`${kind}-${a}-idle`);
      for (const [n, ms] of kind === 'bite_book' ? [['wind', 420], ['late', 200]] : [['wind', 850], ['fly', 520], ['late', 200]]) {
        await until((ms) => { const e = window.__ph3d.api.state.run.enemies[0]; return e?.move && e.windupMs > 0 && e.windupMs <= ms; }, ms);
        await shot(`${kind}-${a}-${n}`);
      }
      await until(() => !(window.__ph3d.api.state.run.enemies[0]?.windupMs > 0));
      await shot(`${kind}-${a}-land`);
      await page.evaluate(() => { window.__ph3d.rig.turn(1); });
      await page.waitForTimeout(500);
    }
  }
  // the clip: both at once, the doll fights back
  await page.setViewportSize({ width: 360, height: 780 });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, d: f.data }); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
  await stage([{ kind: 'bite_book', dx: 66, hp: 14, wait: 500 }, { kind: 'ink_spirit', dx: -92, dy: -10, hp: 14, wait: 900 }]);
  await page.waitForTimeout(400);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 720, maxHeight: 1560 });
  await page.waitForTimeout(6000);
  for (let i = 0; i < 24; i++) { // then hit the nearest one until both are down
    await page.evaluate(async () => {
      const r = window.__ph3d.api.state.run, p = r.player;
      const e = r.enemies.filter((x) => x.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (e) window.__ph3d.api.state.run = { ...r, player: { ...p, targetEnemyId: e.id } };
    });
    if (await page.locator('.fb3d-crypt .fb3d-attack, .fb3d-crypt .fb3d-main').count()) await page.locator('.fb3d-crypt .fb3d-attack, .fb3d-crypt .fb3d-main').first().tap().catch(() => {});
    await page.waitForTimeout(330);
  }
  await page.waitForTimeout(1200);
  await cdp.send('Page.stopScreencast');
  frames.forEach((f, i) => writeFileSync(`${out}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(f.d, 'base64')));
  writeFileSync(`${out}/frames.txt`, frames.map((f, i) => `file 'f${String(i).padStart(4, '0')}.jpg'\nduration ${(((frames[i + 1]?.t ?? f.t + 0.05) - f.t) || 0.02).toFixed(4)}`).join('\n'));
  console.log('frames', frames.length, 'left', await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.run?.enemies.map((e) => [e.kind, e.hp]))));
  }
  for (let f = 0; f < 3; f++) { // the book stacks lie along the walls of a library: stand by the nearest one, else one floor down
    const at = await page.evaluate(async () => {
      const m = window.__ph3d.api.state.run.map;
      const q = await import('/src/three/crypt/cryptRooms.ts');
      const { moodOf } = await import('/src/three/crypt/cryptMood.ts');
      const solid = new Set((m.decor ?? []).map((d) => d.r * m.cols + d.c));
      const spots = q.clutterSpots(m, q.roomCells(m, moodOf(window.__ph3d.api.state.run).scene), solid).filter((c) => c.kind === 'books');
      for (const b of spots) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const c = Math.floor(b.x) + dx, r = Math.floor(b.z) + dy;
        if (m.blocks[r * m.cols + c] !== 'floor' || solid.has(r * m.cols + c)) continue;
        const st = window.__ph3d.api.state;
        st.run = { ...st.run, traps: undefined, packs: [], enemies: [], player: { ...st.run.player, x: (c + 0.5) * 32, y: (r + 0.5) * 32, path: [], targetEnemyId: null } };
        return { spots: spots.length, b };
      }
      return null;
    });
    console.log('books', f, JSON.stringify(at));
    await page.waitForTimeout(1000);
    console.log('drawn', await page.evaluate(() => { const top = window.__ph3d.stage.scene; const o = []; top?.traverse((m) => { if (/^crypt-clutter/.test(m.name)) o.push([m.name, m.count, m.visible, !!m.parent?.visible, m.count ? [...m.instanceMatrix.array.slice(12, 15)].map((v) => +v.toFixed(2)) : null]); }); const p = window.__ph3d.api.state.run.player; return JSON.stringify({ o, me: [p.x / 32, p.y / 32] }); }));
    if (at) { await page.waitForTimeout(1800); for (let a = 0; a < 4; a++) { await shot(`books-${a}`); await page.evaluate(() => window.__ph3d.rig.turn(1)); await page.waitForTimeout(800); } break; }
    await page.evaluate(() => { const st = window.__ph3d.api.state; st.run = { ...st.run, runes: undefined, status: 'exit_choice' }; });
    await page.locator('.exit-buttons button', { hasText: /deeper|down/i }).first().tap({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(4500);
  }
} catch (e) { console.log('STOP', e); await shot0(); }
async function shot0() { await page.screenshot({ path: `${out}/fail.png` }).catch(() => {}); }
console.log('errors', errors.length, [...new Set(errors)].slice(0, 6).join(' | ').slice(0, 1500));
await browser.close();
