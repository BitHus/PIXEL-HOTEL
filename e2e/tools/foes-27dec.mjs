// TESTER 27 Dec: the four new crypt blows, played with a real touch stick at 360x780 against a production preview.
// node e2e/tools/foes-27dec.mjs <port> <outdir> [--pc] [--only=twin_ooze,mimic,lid_warden,bell_keeper] [--modes=stand,late,early]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const port = process.argv[2], out = process.argv[3];
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const pc = process.argv.includes('--pc');
const [W, H] = pc ? [1280, 800] : [360, 780];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
// --wav: everything the game sends to the speakers is also recorded (one wav per foe and mode), with the wall clock of its first sample.
const wav = process.argv.includes('--wav');
if (wav) await ctx.addInitScript(() => {
  const real = AudioNode.prototype.connect, rec = (window.__rec = { on: false, t0: 0, rate: 0, parts: [] });
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioDestinationNode && !(this instanceof ScriptProcessorNode)) {
      const c = this.context;
      if (!c.__tap) { c.__tap = c.createScriptProcessor(1024, 1, 1); c.__tap.onaudioprocess = (e) => { if (!rec.on) return; if (!rec.parts.length) { rec.t0 = performance.timeOrigin + performance.now(); rec.rate = c.sampleRate; } rec.parts.push(e.inputBuffer.getChannelData(0).slice()); }; real.call(c.__tap, c.destination); }
      real.call(this, c.__tap);
    }
    return real.call(this, to, ...a);
  };
});
const recStart = () => wav && page.evaluate(() => { window.__rec.parts = []; window.__rec.on = true; });
const recSave = async (name) => {
  if (!wav) return;
  const r = await page.evaluate(() => { const q = window.__rec; q.on = false; const n = q.parts.length * 1024, b = new Int16Array(n); q.parts.forEach((p, i) => p.forEach((v, k) => { b[i * 1024 + k] = Math.max(-1, Math.min(1, v)) * 32767; })); let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { t0: q.t0, rate: q.rate, d: btoa(s) }; });
  const d = Buffer.from(r.d, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  writeFileSync(`${out}/${W}-${name}.wav`, Buffer.concat([h, d]));
  console.log('wav', name, 't0', Math.round(r.t0), 'rate', r.rate, 'sec', (d.length / 2 / (r.rate || 1)).toFixed(2));
};
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('PAGE ' + e));
page.on('console', (m) => (m.type() === 'error' || /shader/i.test(m.text())) && errors.push(m.text()));
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!document.querySelector('input'), null, { timeout: 90000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess');
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate((arg0) => { const a = window.__ph3d.api; a.state = { ...a.state, player: { ...a.state.player, level: 5, xp: Number(arg0), wallet: { ...a.state.player.wallet, gems: 500 } } }; }, arg('xp', '400'));
console.log('sword', await page.evaluate(async () => { const a = window.__ph3d.api; await a.forge('basic_sword'); return !!(await a.holdTool('weapon')); }));
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => void window.__ph3d.crypt.askEnter().catch((e) => console.error('ask ' + e)));
  for (let k = 0; k < 6; k++) { await page.waitForTimeout(500); const q = await page.evaluate(() => [...document.querySelectorAll('.crypt-run, .toast')].map((x) => x.innerText).join(' / ') + ' ' + window.__ph3d.crypt.active); if (/crypt/.test(q) || q.includes('true')) break; }
  if (await page.locator('.crypt-run').count()) { await page.locator('.crypt-run').first().click(); await page.waitForTimeout(4000); }
  if (await page.evaluate(() => window.__ph3d.crypt.active)) break;
}
await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 }).catch(async (e) => { await page.screenshot({ path: out + '/enter-fail.png' }); console.log(errors, await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.className + ':' + b.innerText).join(' | '))); process.exit(1); });
await page.waitForTimeout(6000);
const floorInfo = () => page.evaluate(() => { const r = window.__ph3d.api.state.run; const n = {}; for (const e of r.enemies) n[e.kind] = (n[e.kind] ?? 0) + 1; return JSON.stringify({ floor: r.floor, foeMoves: r.foeMoves, lvl: r.player.level, hp: r.player.hp, n, mimics: r.map.chests?.filter((c) => c.mimic).length ?? r.chests?.filter((c) => c.mimic).length }); });
console.log('real floor', await floorInfo());
const cdp = await ctx.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp * 1000, d: f.data }); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85 });
await page.evaluate(() => {
  window.__log = []; window.__ev = [];
  const api = window.__ph3d.api, adv = api.dungeonAdvance.bind(api);
  api.dungeonAdvance = async (d) => { const u = await adv(d); for (const e of u?.run?.events ?? []) if (['bell', 'foe_land', 'mimic', 'room_wake', 'enemy_hit', 'opened', 'dodged'].includes(e.t)) window.__ev.push(`${Math.round(u.run.timeMs)} ${e.t}${e.move ? ' ' + e.move + (e.hit ? ' HIT' : '') : ''}`); return u; };
  const tick = () => {
    const r = window.__ph3d.api.state.run, e = r?.enemies.find((x) => x.id === window.__foe);
    if (e) window.__log.push({ t: performance.timeOrigin + performance.now(), k: e.move?.kind ?? null, ms: e.move?.ms, lock: !!e.move?.locked, w: Math.round(e.windupMs), h: e.hops ?? 0, st: Math.round(e.staggerMs ?? 0), ex: e.x, ey: e.y, mx: e.move?.x, my: e.move?.y, px: r.player.x, py: r.player.y, hp: r.player.hp });
    requestAnimationFrame(tick);
  };
  tick();
});
const stage = (kind, dist, hp = 300) => page.evaluate(({ kind, dist, hp }) => {
  const st = window.__ph3d.api.state, r = st.run;
  const m = r.map, C = m.cols, ok = new Set(['floor', m.blocks[Math.floor(m.spawn.y / 32) * C + Math.floor(m.spawn.x / 32)]]);
  let best = 0, x = 0, y = 0;
  for (let q = 0; q < m.rows; q++) for (let c = 0; c < C; c++) {
    let k = 0; const solid = window.__solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * C + d.c));
    for (; k < 5; k++) { let all = true; for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) if (solid.has((q + dy) * C + c + dx) || !ok.has(m.blocks[(q + dy) * C + c + dx])) all = false; if (!all) break; }
    if (k > best) { best = k; x = (c + 0.5) * 32; y = (q + 0.5) * 32; }
  }
  const rc = { w: best * 2 - 1, h: best * 2 - 1 };
  window.__foe = 9000 + (window.__n = (window.__n ?? 0) + 1);
  const mimic = kind === 'mimic';
  st.run = { ...r, traps: undefined, packs: [], player: { ...r.player, hp: 200, maxHp: 200, x, y, path: [], targetEnemyId: null },
    enemies: [{ id: window.__foe, kind: mimic ? 'skeleton' : kind, mimic, hp, maxHp: hp, x: x + dist, y, windupMs: 0, cooldownMs: 2500, path: [], repathMs: 0, awake: true, rang: true }] };
  window.__log.length = 0;
  return [rc.w, rc.h];
}, { kind, dist, hp });
// The stick: a real touch dragged from the lower left (PC: WASD). dir in screen: x right, y down.
let held = [];
const O = { x: 95, y: 560 };
const go = async (dx, dy) => {
  if (pc) { for (const k of held) await page.keyboard.up(k); held = []; if (dx > 0.4) held.push('d'); if (dx < -0.4) held.push('a'); if (dy > 0.4) held.push('s'); if (dy < -0.4) held.push('w'); for (const k of held) await page.keyboard.down(k); return; }
  if (!held.length) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...O, id: 1 }] }); held = [1]; }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: O.x + dx * 25, y: O.y + dy * 25, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: O.x + dx * 60, y: O.y + dy * 60, id: 1 }] });
};
const stop = async () => { if (pc) { for (const k of held) await page.keyboard.up(k); } else if (held.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); held = []; };
const now = () => page.evaluate(() => window.__log.at(-1));
const waitMove = (h) => page.waitForFunction((h) => { const l = window.__log.at(-1); return l && l.k && l.w > 0 && l.h === h; }, h, { timeout: 7000, polling: 'raf' }).then(() => true, () => false);
const blows = async () => { // sum up the log per blow: windup, distance, hp lost
  const L = await page.evaluate(() => window.__log); const res = []; let cur = null;
  for (const l of L) {
    if (l.k) { if (!cur || cur.h !== l.h || cur.k !== l.k || l.w > cur.lastW + 60) { cur = { k: l.k, h: l.h, t0: l.t, hp0: l.hp, x0: l.px, y0: l.py, maxW: l.w, res }; res.push(cur); } cur.lastW = l.w; cur.t1 = l.t; cur.moved = Math.round(Math.hypot(l.px - cur.x0, l.py - cur.y0)); cur.d = Math.round(Math.hypot(l.px - l.ex, l.py - l.ey)); if (l.lock && !cur.lockT) cur.lockT = l.t; }
    if (cur) { cur.hpEnd = l.hp; if (l.st > 0) cur.open = true; }
  }
  return res.map((b) => ({ k: b.k, hop: b.h, windup: Math.round(b.t1 - b.t0), lockedAt: b.lockT ? Math.round(b.lockT - b.t0) : undefined, moved: b.moved, dist: b.d, hp: b.hpEnd - b.hp0, open: !!b.open, t0: b.t0, t1: b.t1 }));
};
const strip = async (name, bl) => {
  if (!bl.length) { await page.screenshot({ path: `${out}/${W}-${name}-none.png` }); console.log('  none', await page.evaluate(() => { const r = window.__ph3d.api.state.run; return JSON.stringify({ st: r?.status, t: r?.timeMs, foe: window.__foe, en: r?.enemies.slice(0, 3), p: [r?.player.x, r?.player.y, r?.player.hp], n: window.__log.length, crypt: window.__ph3d.crypt.active }); })); return; }
  const pick = []; for (const b of bl.slice(0, 3)) for (const k of [0.15, 0.55, 0.93]) pick.push(b.t0 + (b.t1 - b.t0) * k); if (bl[0]) pick.push(bl[Math.min(bl.length, 3) - 1].t1 + 130);
  const cw = pc ? 480 : 360, ch = pc ? 300 : 460, imgs = [];
  for (const t of pick) { const f = frames.reduce((a, b) => (Math.abs(b.t - t - 40) < Math.abs(a.t - t - 40) ? b : a)); let im = sharp(Buffer.from(f.d, 'base64')); im = pc ? im.resize(cw, ch) : im.extract({ left: 0, top: 130, width: 360, height: 460 }); imgs.push(await im.toBuffer()); }
  const cols = 5, rows = Math.ceil(imgs.length / cols);
  await sharp({ create: { width: cols * (cw + 4), height: rows * (ch + 4), channels: 3, background: '#fff' } }).composite(imgs.map((input, i) => ({ input, left: (i % cols) * (cw + 4), top: Math.floor(i / cols) * (ch + 4) }))).png().toFile(`${out}/${W}-${name}.png`);
};
const clear = () => page.evaluate(() => { const m = window.__ph3d.api.state.run.map, C = m.cols, solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * C + d.c)); let best = 0; for (let q = 0; q < m.rows; q++) for (let c = 0; c < C; c++) { let k = 0; for (; k < 5; k++) { let all = true; for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) if (solid.has((q + dy) * C + c + dx) || m.blocks[(q + dy) * C + c + dx] !== 'floor') all = false; if (!all) break; } best = Math.max(best, k); } return best; });
for (let f = 0; f < Number(arg('deeper', 1)); f++) {
  await page.evaluate(() => { const st = window.__ph3d.api.state; st.run = { ...st.run, runes: undefined, player: { ...st.run.player, hp: 30 }, status: 'exit_choice' }; });
  const b = page.locator('.exit-buttons button', { hasText: /deeper|down/i }).first();
  await b.waitFor({ timeout: 8000 }).catch(async () => console.log(await page.locator('.exit-buttons').innerText().catch(() => 'no exit card')));
  await b.tap().catch(() => {}); await page.waitForTimeout(4500);
  console.log('real floor', await floorInfo(), 'clear', await clear());
}
// Which way does the stick go? One drag up.
await page.evaluate(() => { window.__orig = window.__ph3d.api.state.run; });
await stage('twin_ooze', 2000); await page.waitForTimeout(1500);
const cal = {};
for (const [n, dx, dy] of [['up', 0, -1], ['right', 1, 0]]) { const a = await now(); await go(dx, dy); await page.waitForTimeout(500); await stop(); await page.waitForTimeout(200); const b = await now(); cal[n] = { x: b.px - a.px, y: b.py - a.py }; }
if ((await clear()) < Number(arg('clear', 0))) { console.log('too small'); await browser.close(); process.exit(3); }
console.log('stick', JSON.stringify(cal));
/** Stick direction for a world direction. */
const toStick = (wx, wy) => { const u = cal.up, r = cal.right; const nu = Math.hypot(u.x, u.y), nr = Math.hypot(r.x, r.y); const sx = (wx * r.x + wy * r.y) / nr, sy = -(wx * u.x + wy * u.y) / nu; const n = Math.hypot(sx, sy) || 1; return [sx / n, sy / n]; };
// REAL ONES: the floor's own mimic chest (walked onto with the stick) and its own bell keeper with everyone else on the floor still there.
const film = async (name, ms) => { frames.length = 0; await page.evaluate(() => { window.__ev.length = 0; }); const t0 = Date.now(); await page.waitForTimeout(ms); const n = 10, imgs = []; for (let i = 0; i < n; i++) { const t = t0 + (ms * (i + 0.5)) / n; const f = frames.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); imgs.push(await sharp(Buffer.from(f.d, 'base64')).extract({ left: 0, top: 130, width: 360, height: 460 }).toBuffer()); } await sharp({ create: { width: 1820, height: 928, channels: 3, background: '#fff' } }).composite(imgs.map((input, i) => ({ input, left: (i % 5) * 364, top: Math.floor(i / 5) * 464 }))).png().toFile(`${out}/${W}-real-${name}.png`); console.log('real', name, (await page.evaluate(() => window.__ev)).join(' | ')); };
if (process.argv.includes('--real')) for (const what of ['mimic', 'bell_keeper']) {
  const at = await page.evaluate((what) => {
    const st = window.__ph3d.api.state, o = window.__orig, r = { ...st.run, enemies: o.enemies, packs: o.packs, chests: o.chests }, m = r.map, C = m.cols;
    if (what === 'mimic' && !r.chests.some((c) => c.mimic)) { const i = r.chests.findIndex((c) => c.kind === 'wooden' && !c.opened); r.chests = r.chests.map((c, k) => (k === i ? { ...c, mimic: true } : c)); }
    if (what === 'mimic') r.enemies = [];
    const t = what === 'mimic' ? r.chests.find((c) => c.mimic) : r.enemies.find((e) => e.kind === what);
    if (!t) return null;
    const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * C + d.c));
    const tc = Math.floor(t.x / 32), tr = Math.floor(t.y / 32), want = what === 'mimic' ? 1 : 3; let b = null, bd = 99;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.hypot(dx, dy); let free = d >= want - 0.1; for (let k = 0; k <= 8 && free; k++) { const i = Math.round(tr + (dy * k) / 8) * C + Math.round(tc + (dx * k) / 8); if (m.blocks[i] !== 'floor' || (solid.has(i) && k > 0)) free = false; } if (free && d < bd) { bd = d; b = { x: (tc + dx + 0.5) * 32, y: (tr + dy + 0.5) * 32 }; } }
    if (!b) return 'no spot';
    window.__foe = what === 'mimic' ? -1 : t.id;
    st.run = { ...r, traps: undefined, player: { ...r.player, hp: 200, maxHp: 200, ...b, path: [], targetEnemyId: null } };
    return { me: b, it: { x: t.x, y: t.y } };
  }, what);
  console.log(what, JSON.stringify(at)); if (!at || !at.me) continue;
  if (what === 'mimic') { await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${W}-real-mimic-chest.png` }); const x = at.it.x - at.me.x, y = at.it.y - at.me.y, n = Math.hypot(x, y); const [sx, sy] = toStick(x / n, y / n); await go(sx, sy); await page.waitForTimeout(350); await stop(); await film('mimic', 4000); }
  else await film('bell', 9000);
}
const DIST = { twin_ooze: 70, mimic: 55, lid_warden: 58, bell_keeper: 40 };
const away = async (kind, hop) => { // where a sensible player walks for this sign
  const l = await now(); let dx = l.px - l.ex, dy = l.py - l.ey; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
  if (kind === 'bell_keeper') return hop ? toStick(-dx, -dy) : toStick(dx, dy);
  return hop % 2 ? toStick(dy, -dx) : toStick(-dy, dx);
};
for (const kind of arg('only', 'twin_ooze,mimic,lid_warden,bell_keeper').split(',')) for (const mode of arg('modes', 'stand,late,early').split(',')) {
  const room = await stage(kind, DIST[kind]);
  await page.waitForFunction(() => window.__log.length > 5);
  frames.length = 0;
  const react = mode === 'late' ? 500 : 280;
  const hops = kind === 'mimic' ? 3 : kind === 'lid_warden' ? 1 : 2;
  await page.evaluate(() => { window.__ev.length = 0; });
  await recStart();
  if (mode === 'walk') { // one steady walk round the middle of the room, begun 350 ms after the first sign
    const c = await now(); await waitMove(0); await page.waitForTimeout(350);
    const m = { x: c.px, y: c.py + 34 }; const end = Date.now() + (kind === 'mimic' ? 2600 : 2400);
    while (Date.now() < end) { const l = await now(); const a = Math.atan2(l.py - m.y, l.px - m.x) + 0.9; const tx = m.x + Math.cos(a) * 40 - l.px, ty = m.y + Math.sin(a) * 40 - l.py; const n = Math.hypot(tx, ty) || 1; const [sx, sy] = toStick(tx / n, ty / n); await go(sx, sy); await page.waitForTimeout(40); }
    await stop();
  } else if (mode === 'turn') { // never lets go of the stick; a quarter turn after every landing
    await waitMove(0); await page.waitForTimeout(200); const l = await now(); const n = Math.hypot(l.px - l.ex, l.py - l.ey) || 1; let dx = -(l.py - l.ey) / n, dy = (l.px - l.ex) / n;
    for (let h = 0; h < hops; h++) { const [sx, sy] = toStick(dx, dy); await go(sx, sy); await page.waitForFunction((h) => (window.__log.at(-1).h > h), h, { timeout: 1500, polling: 'raf' }).catch(() => {}); [dx, dy] = [dy, -dx]; }
    await stop();
  } else if (mode === 'roll') { // stand, then one tap on the roll button just before it lands
    await waitMove(0); await page.waitForFunction(() => { const l = window.__log.at(-1); return l.k && l.w <= 190; }, null, { timeout: 4000, polling: 'raf' });
    if (pc) await page.keyboard.press('Space'); else await page.locator('.fb3d-crypt .fb3d-dodge').tap(); await page.waitForTimeout(1500);
  } else if (mode !== 'stand') for (let h = 0; h < hops; h++) {
    if (!(await waitMove(h))) { console.log(kind, mode, 'no blow', h); break; }
    await page.waitForTimeout(react);
    const [sx, sy] = await away(kind, h); await go(sx, sy);
    if (kind === 'bell_keeper' && h === 1) { await page.waitForFunction(() => { const l = window.__log.at(-1); return Math.hypot(l.px - l.ex, l.py - l.ey) < 36 || !l.k; }, null, { timeout: 3000, polling: 'raf' }).catch(() => {}); await stop(); }
    await page.waitForFunction((h) => { const l = window.__log.at(-1); return !l.k || l.h !== h; }, h, { timeout: 4000, polling: 'raf' }).catch(() => {});
    await stop();
  } else await waitMove(0).then(() => page.waitForTimeout(3200));
  await page.waitForTimeout(900);
  await recSave(`${kind}-${mode}`);
  const bl = await blows();
  if (wav) console.log('landed at', bl.map((b) => Math.round(b.t1)).join(' '));
  console.log(kind, mode, 'room', room.join('x'), JSON.stringify(bl.slice(0, 4).map(({ t0, t1, ...b }) => b)));
  console.log('   ', (await page.evaluate(() => window.__ev.slice(0, 12))).join(' | '));
  await strip(`${kind}-${mode}`, bl);
}
await page.screenshot({ path: `${out}/${W}-last.png` });
// After a miss: what the floor shows in the first half second. And the CALL: the same keeper with a sleeping pack in reach.
const cells = async (name, ts) => { const imgs = []; for (const t of ts) { const f = frames.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); imgs.push(await sharp(Buffer.from(f.d, 'base64')).extract({ left: 0, top: 130, width: 360, height: 460 }).toBuffer()); } await sharp({ create: { width: 1820, height: Math.ceil(ts.length / 5) * 464, channels: 3, background: '#fff' } }).composite(imgs.map((input, i) => ({ input, left: (i % 5) * 364, top: Math.floor(i / 5) * 464 }))).png().toFile(`${out}/${W}-${name}.png`); };
if (process.argv.includes('--after')) {
  await stage('lid_warden', 58); await page.waitForFunction(() => window.__log.length > 5); frames.length = 0;
  await waitMove(0); await page.waitForTimeout(280); await go(...(await away('lid_warden', 0))); await page.waitForTimeout(900); await stop(); await page.waitForTimeout(1200); const b = (await blows())[0];
  await cells('warden-after', [20, 80, 140, 220, 400, 550, 700, 850, 1000, 1200].map((d) => b.t1 + d));
  await stage('bell_keeper', 80);
  await page.evaluate(() => { const st = window.__ph3d.api.state, r = st.run, k = r.enemies[0], m = r.map; const c = Math.floor(k.x / 32), q = Math.floor(k.y / 32); const far = m.rooms.findIndex((o) => !(c >= o.x && c < o.x + o.w && q >= o.y && q < o.y + o.h)); st.run = { ...r, enemies: [{ ...k, rang: undefined, cooldownMs: 0 }, { ...k, id: k.id + 500, kind: 'slime', x: k.x + 64, rang: undefined, cooldownMs: 99999 }], packs: [{ room: far, ids: [k.id + 500] }] }; window.__ev.length = 0; });
  frames.length = 0; await recStart(); const t0 = Date.now(); await page.waitForTimeout(9000); await recSave('bell-call'); if (wav) console.log('call t0', t0);
  await cells('bell-call', [300, 900, 1500, 2100, 2700, 3300, 4200, 5200, 6200, 7200].map((d) => t0 + d));
  console.log('call', (await page.evaluate(() => window.__ev)).join(' | '));
}
await cdp.send('Page.stopScreencast');
console.log('errors', errors.length, [...new Set(errors)].slice(0, 8).join(' | ').slice(0, 1500));
await browser.close();
