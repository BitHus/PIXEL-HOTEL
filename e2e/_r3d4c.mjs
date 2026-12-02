import { boot } from './_r3d4lib.mjs';
const name = process.argv[2];
const T = await boot(name);
const { page, S, input, proj } = T;
await page.getByRole('button', { name: /worlds/i }).first().click(); await page.waitForTimeout(700);
await page.locator('button[title="Go to the dungeon"]').click(); await page.waitForTimeout(900);
await page.locator('button', { hasText: /^Enter for/ }).click(); await page.waitForTimeout(2500);
await T.hook();
await S('20-crypt-enter');
const ev = (f, a) => page.evaluate(f, a);
const heal = () => ev(() => { const r = window.__ph3d.api.state.run; if (r) r.player.hp = r.player.maxHp; });
console.log('hud', await ev(() => document.querySelector('.crypt3d-top')?.textContent), 'enemies', await ev(() => window.__ph3d.crypt.run.enemies.map((e) => `${e.kind}@${Math.round(Math.hypot(e.x - window.__ph3d.crypt.run.player.x, e.y - window.__ph3d.crypt.run.player.y))}`).join(' ')));
console.log('blocks across', await ev(() => { const c = window.__ph3d.crypt.camera; return ((c.right - c.left) / c.zoom).toFixed(1) + ' x ' + ((c.top - c.bottom) / c.zoom).toFixed(1); }));
const pot = page.locator('.run3d-crypt .potion-btn');
console.log('potion buttons', await pot.evaluateAll((b) => b.map((x) => x.className + ' f=' + getComputedStyle(x).filter + ' o=' + getComputedStyle(x).opacity)));
for (let i = 0; i < await pot.count(); i++) { const bb = await pot.nth(i).boundingBox(); await input.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(350); console.log('pot toast', i, await T.toasts()); await S('21-potion0-' + i); }
await page.waitForTimeout(2500);
// walk smoothness
const dest = await ev(() => { const r = window.__ph3d.crypt.run, p = r.player, cols = r.map.cols; let best = null;
  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { let n = 0; for (let k = 1; k <= 5; k++) { if (r.map.blocks[Math.floor((p.y + dy*32*k)/32)*cols + Math.floor((p.x+dx*32*k)/32)] === 'floor') n = k; else break; } if (!best || n > best.n) best = { n, x: p.x + dx*32*n, y: p.y + dy*32*n }; } return best; });
const ds = await proj('crypt', dest.x, dest.y, 0);
const sampler = ev(() => new Promise((done) => { const g = window.__ph3d; const out = []; let last = { ...g.me.c.pos }, lt = performance.now(); const t0 = lt; const f = () => { const n = performance.now(), q = g.me.c.pos; out.push([+(n - lt).toFixed(1), +Math.hypot(q.x - last.x, q.y - last.y).toFixed(3)]); last = { ...q }; lt = n; if (n - t0 < 1800) requestAnimationFrame(f); else done(out); }; requestAnimationFrame(f); }));
await page.waitForTimeout(100); await input.tap(Math.min(T.w - 8, Math.max(8, ds.x)), ds.y);
const w = await sampler;
const mv = w.filter((x) => x[1] > 0.01); const core = mv.slice(3, -4);
const sp = core.map(([dt, d]) => d / dt * 1000).sort((a, b) => a - b);
console.log('walk', JSON.stringify(dest), 'frames', core.length, 'px/frame', core.slice(0, 30).map((x) => x[1].toFixed(2)).join(' '), 'speed px/s p5/50/95', sp[sp.length*0.05|0]?.toFixed(0), sp[sp.length/2|0]?.toFixed(0), sp[sp.length*0.95|0]?.toFixed(0), 'dt max', Math.max(...w.map((x)=>x[0])));
await S('22-walk-after');
const near = () => ev(() => { const r = window.__ph3d.crypt.run; if (!r) return undefined; const p = r.player; return r.enemies.filter((e) => e.hp > 0).map((e) => ({ id: e.id, x: e.x, y: e.y, d: Math.hypot(e.x - p.x, e.y - p.y), hp: e.hp, kind: e.kind })).sort((a, b) => a.d - b.d)[0]; });
async function approach(lim = 90) { for (let i = 0; i < 100; i++) { await heal(); const e = await near(); if (!e) return null; if (e.d < lim) return e; await ev((e) => window.__ph3d.api.dungeonInput({ t: 'click_point', x: e.x, y: e.y }), e); await page.waitForTimeout(250); } return near(); }
let e = await approach();
console.log('approach', JSON.stringify(e));
const waitWind = (ms = 12000) => ev((ms) => new Promise((done) => { const t0 = performance.now(); const f = () => { const r = window.__ph3d.crypt.run; const w = r?.enemies.find((x) => x.windupMs > 0); if (w) return done({ id: w.id, kind: w.kind, ms: w.windupMs, x: w.x, y: w.y, px: r.player.x, py: r.player.y }); if (performance.now() - t0 > ms) return done(null); requestAnimationFrame(f); }; f(); }), ms);
let wi = await waitWind();
console.log('windup', JSON.stringify(wi));
if (wi) { await page.waitForTimeout(60); await S('23-windup-a'); await page.waitForTimeout(200); await S('23-windup-b');
  await page.waitForTimeout(900);
  console.log('windup timing', JSON.stringify(await ev(() => { const w = window.__ev.filter((x) => x.t === 'windup').at(-1); const res = window.__ev.find((x) => (x.t === 'enemy_hit' || x.t === 'enemy_miss') && x.at > w.at); return { w, res: res && { t: res.t, afterMs: Math.round(res.at - w.at), runMs: res.run - w.run } }; }))); }
const dodge = [];
for (let k = 0; k < 10 && dodge.length < 6; k++) {
  e = await approach(); if (!e) break;
  await ev((e) => window.__ph3d.api.dungeonInput({ t: 'click_point', x: e.x, y: e.y }), e);
  const wi = await waitWind(8000); if (!wi) continue;
  const mark = await ev(() => window.__ev.length);
  await page.waitForTimeout(300);
  const to = await ev((wi) => { const r = window.__ph3d.crypt.run, p = r.player, cols = r.map.cols; const base = Math.atan2(p.y - wi.y, p.x - wi.x); for (const off of [0, .5, -.5, 1, -1, 1.57, -1.57, 2.2, -2.2]) { const a = base + off; let ok = true; for (let d = 16; d <= 80; d += 16) if (r.map.blocks[Math.floor((p.y + Math.sin(a)*d)/32)*cols + Math.floor((p.x+Math.cos(a)*d)/32)] !== 'floor') ok = false; if (ok) return { x: p.x + Math.cos(a)*80, y: p.y + Math.sin(a)*80, dist: Math.round(Math.hypot(p.x - wi.x, p.y - wi.y)) }; } return null; }, wi);
  if (!to) continue;
  const s = await proj('crypt', to.x, to.y, 0);
  await input.tap(Math.min(T.w - 8, Math.max(8, s.x)), s.y);
  await page.waitForTimeout(900);
  const res = await ev((m) => window.__ev.slice(m).find((x) => x.t === 'enemy_hit' || x.t === 'enemy_miss')?.t, mark);
  dodge.push(`${wi.kind}:d${to.dist}:${res}`);
  await page.waitForTimeout(500);
}
console.log('dodge (react 300ms + real tap)', dodge.join(' '));
let shotSet = 0;
for (let k = 0; k < 7; k++) {
  e = await approach(60); if (!e) break;
  await heal();
  const s = await proj('crypt', e.x, e.y, 0.3);
  const mark = await ev(() => window.__ev.length);
  const rec = ev((id) => new Promise((done) => { const g = window.__ph3d; const out = []; const t0 = performance.now(); const f = () => { const m = g.crypt.run?.enemies.find((x) => x.id === id); out.push({ t: Math.round(performance.now() - t0), arm: +g.me.c.cur.rot.armR.x.toFixed(2), gest: g.me.c.gest, ehp: m?.hp }); if (performance.now() - t0 < 700) requestAnimationFrame(f); else done(out); }; requestAnimationFrame(f); }), e.id);
  await input.tap(s.x, s.y);
  if (shotSet < 2 && k % 2 === 0) { shotSet++; await page.waitForTimeout(20); await S(`24-hit-${k}a`); await S(`24-hit-${k}b`); await S(`24-hit-${k}c`); }
  const r = await rec;
  const hit = await ev((m) => window.__ev.slice(m).filter((x) => ['hit', 'kill'].includes(x.t)).map((x) => x.t + (x.damage ?? '')), mark);
  const sw = r.filter((x) => x.gest === 'swing');
  console.log('tap', k, 'd', Math.round(e.d), 'events', hit.join(','), 'swing frames', sw.length, 'from', sw[0]?.t, 'to', sw.at(-1)?.t, 'armR min/max', Math.min(...r.map((x) => x.arm)), Math.max(...r.map((x) => x.arm)));
  await page.waitForTimeout(150);
}
e = await approach(); if (e) { await ev((e) => window.__ph3d.api.dungeonInput({ t: 'click_point', x: e.x, y: e.y }), e); await page.waitForTimeout(2000); await heal(); await S('26-close'); await page.waitForTimeout(900); await heal(); await S('26-close2'); }
console.log('frame ms', JSON.stringify(await ev(() => { const a = [...window.__fr].sort((x, y) => x - y); return { n: a.length, med: a[a.length/2|0], p99: a[a.length*0.99|0], max: a.at(-1), over33: a.filter((x) => x > 34).length }; })), 'calls', await ev(() => window.__ph3d.crypt.calls()));
const ch = await ev(() => { const r = window.__ph3d.crypt.run, p = r.player; return r.chests.filter((c) => !c.opened).sort((a, b) => Math.hypot(a.x-p.x,a.y-p.y) - Math.hypot(b.x-p.x,b.y-p.y))[0]; });
const tele = (x, y, clear = true) => ev(([x, y, clear]) => { const r = window.__ph3d.api.state.run; if (clear) r.enemies.length = 0; r.player.x = x; r.player.y = y; r.player.path = []; r.player.targetEnemy = null; }, [x, y, clear]);
const beside = (c, ds) => ev(([c, ds]) => { const r = window.__ph3d.api.state.run, cols = r.map.cols; for (const d of ds) for (const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]) { let ok = true; for (let k = 1; k <= d; k++) if (r.map.blocks[Math.floor((c.y+dy*32*k)/32)*cols+Math.floor((c.x+dx*32*k)/32)] !== 'floor') ok = false; if (ok) return { x: c.x+dx*32*d, y: c.y+dy*32*d }; } return null; }, [c, ds]);
if (ch) { const sp0 = await beside(ch, [2, 1]);
  await tele(sp0.x, sp0.y); await page.waitForTimeout(1500); await S('27-chest-before');
  const s = await proj('crypt', ch.x, ch.y, 0.3); await input.tap(s.x, s.y);
  await page.waitForTimeout(1200); await S('27-chest-open'); await page.waitForTimeout(1500); await S('27-chest-after');
  console.log('chest after', await ev((id) => { const r = window.__ph3d.crypt.run; const c = r.chests.find((x) => x.id === id); return c ? [c.opened, 'dist px', Math.round(Math.hypot(c.x - r.player.x, c.y - r.player.y))] : 'mimic'; }, ch.id)); }
const ex = await ev(() => { const r = window.__ph3d.api.state.run; const m = r.map; return { x: (m.exit.c + 0.5) * 32, y: (m.exit.r + 0.5) * 32, px: r.player.x, py: r.player.y }; });
const spot = await beside(ex, [3, 2, 1]);
const arrowState = () => ev(() => { const a = document.querySelector('.crypt3d-arrow'); if (!a || a.hidden) return 'hidden'; const r = a.getBoundingClientRect(); return `shown at ${r.x|0},${r.y|0} ${r.width|0}x${r.height|0} op ${getComputedStyle(a).opacity}`; });
console.log('arrow before exit seen', await arrowState(), 'exit seen', await ev(() => { const r = window.__ph3d.crypt.run; return window.__ph3d.crypt.seen().has(r.map.exit.r * r.map.cols + r.map.exit.c); }));
await tele(spot.x, spot.y); await page.waitForTimeout(1500); await S('28-exit-near');
console.log('arrow near exit', await arrowState());
await tele(ex.px, ex.py); await page.waitForTimeout(1800); await S('29-exit-far');
console.log('arrow away', await arrowState(), 'dist px', Math.round(Math.hypot(ex.px - ex.x, ex.py - ex.y)));
await tele(spot.x, spot.y); await page.waitForTimeout(600);
await ev((ex) => window.__ph3d.api.dungeonInput({ t: 'click_point', x: ex.x, y: ex.y }), ex); await page.waitForTimeout(3000);
await S('30-exit-choice');
const panel = () => ev(() => { const p = document.querySelector('.run-panel'); if (!p) return null; const pr = p.getBoundingClientRect(); const cs = getComputedStyle(p); return { text: p.textContent, l: pr.left|0, r: pr.right|0, pad: cs.paddingLeft + '/' + cs.paddingRight, btns: [...p.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent}[${r.left|0}-${r.right|0} h${r.height|0}] sw${b.scrollWidth}/${b.clientWidth}`; }), hud: document.querySelector('.run-bar')?.textContent }; });
console.log('exit panel', JSON.stringify(await panel()));
const lv = page.locator('.run-panel button', { hasText: /leave/i }).first(); if (await lv.count()) await lv.click(); await page.waitForTimeout(1500);
await S('31-result'); console.log('result panel', JSON.stringify(await panel()), 'toasts', await T.toasts());
const back = page.locator('.run-panel button', { hasText: /back to/i }).first(); if (await back.count()) await back.click(); await page.waitForTimeout(2200);
await S('32-tavern-after');
await ev(async () => { const g = window.__ph3d; const r = await g.api.dungeonStart([]); await g.crypt.enter(r, false); }); await page.waitForTimeout(2000);
await ev(() => { window.__ev.length = 0; });
e = await approach(60);
await ev(() => { window.__ph3d.api.state.run.player.hp = 1; });
const died = await ev(() => new Promise((done) => { const t0 = performance.now(); const f = () => { if (window.__ev.some((x) => x.t === 'died')) { const out = []; const d0 = performance.now(); const g = () => { out.push({ t: Math.round(performance.now() - d0), g: window.__ph3d.me.c.gest, panel: !!document.querySelector('.run-panel'), hipY: +window.__ph3d.me.c.cur.hip.y.toFixed(2) }); if (performance.now() - d0 < 150) requestAnimationFrame(g); else done(out.at(-1)); }; return g(); } if (performance.now() - t0 < 25000) requestAnimationFrame(f); else done(null); }; f(); }));
console.log('death +150ms', JSON.stringify(died));
if (died) { await S('33-death-150'); await page.waitForTimeout(250); await S('33-death-400');
  console.log('death +400ms', JSON.stringify(await ev(() => ({ g: window.__ph3d.me.c.gest, panel: !!document.querySelector('.run-panel'), hipY: +window.__ph3d.me.c.cur.hip.y.toFixed(2) }))));
  await page.waitForTimeout(1000); await S('34-death-panel'); console.log('death panel', JSON.stringify(await panel()));
  const b2 = page.locator('.run-panel button', { hasText: /back to/i }).first(); if (await b2.count()) await b2.click(); await page.waitForTimeout(2200); await S('35-tavern-after-death');
}
console.log('errors', T.errors.length, T.errors.slice(0, 8));
await T.browser.close();
