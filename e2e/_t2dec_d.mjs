// TESTER 2 DEC LATE part D (?world=one): seamless door round trips (frame probe + gaps), arrival placement, trees (chop to fall,
// plant), walking into a trunk, jump into a trunk. Usage: node e2e/_t2dec_d.mjs [p412|p360]
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
const only = process.argv[2];
for (const [key, w, h] of VIEWS.filter((v) => !only || v[0] === only)) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'w', w, h, '?e2e&world=one');
  const screen = () => page.evaluate(() => { const P = window.__ph3d; if (P.realm.active) { const f = P.realm.e2e.feet; const s = P.realm.e2e.screenOf(f.x, f.y + 0.6, f.z, [0, 0, 0], 0); return { realm: true, feet: [+f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)], screen: [Math.round(s.x), Math.round(s.y)], portal: P.realm.e2e.portal }; } const p = P.me.c.root.position; const a = P.rig.toScreen(p.clone().setY(p.y + 0.6)); return { realm: false, room: P.view.room.kind, pos: P.me.c.pos, screen: [Math.round(a.x), Math.round(a.y)] }; });
  const spot = await page.evaluate(() => window.__ph3d.places.realmDoorSpot());
  console.log(key, 'door spot', JSON.stringify(spot), JSON.stringify(await screen()));
  // real touch walk to the door: tap the door on screen
  const door = await page.evaluate((s) => { const P = window.__ph3d; const v = P.me.c.root.position.clone(); v.set(s.x / 32, 0.8, s.y / 32); return P.rig.toScreen(v); }, spot);
  console.log(key, 'door on screen', JSON.stringify(door));
  await page.touchscreen.tap(w * 0.55, h * 0.45);
  await page.waitForTimeout(3000);
  console.log(key, 'after one floor tap', JSON.stringify(await screen()));
  await page.evaluate((s) => { window.__ph3d.me.c.pos = { x: s.x, y: s.y + 96 }; }, spot);
  await page.waitForTimeout(2500);
  await shot('50-by-door');
  await page.evaluate(() => {
    window.__ph3d.doorPush.probe.on();
    window.__gaps = [];
    let last = performance.now();
    const f = (t) => { window.__gaps.push(t - last); last = t; if (window.__gaps) requestAnimationFrame(f); };
    requestAnimationFrame(f);
    window.__fadeOn = 0;
    const el = document.querySelector('.room-fade');
    if (el) new MutationObserver(() => el.classList.contains('on') && window.__fadeOn++).observe(el, { attributes: true });
  });
  const wait = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return Date.now() - t0; await page.waitForTimeout(20); } return -1; };
  for (let i = 0; i < 5; i++) {
    if (i === 0) {
      const d = await page.evaluate((s) => { const P = window.__ph3d; const v = P.me.c.root.position.clone(); v.set(s.x / 32, 0.9, s.y / 32 - 0.9); return P.rig.toScreen(v); }, spot);
      console.log(key, 'real tap on door', JSON.stringify(d));
      await page.touchscreen.tap(d.x, d.y);
    } else {
      await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
    }
    await page.waitForTimeout(i === 0 ? 120 : 90);
    if (i === 1) await shot('51-push-mid-in');
    const inMs = await wait(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
    if (inMs < 0) { console.log(key, 'trip', i, 'never entered', JSON.stringify(await screen())); await shot('51-noenter'); if (i === 0) { await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden')); await wait(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy); } }
    await page.waitForTimeout(500);
    const inside = await screen();
    if (i === 0 || i === 4) await shot(`52-land-${i}`);
    // back: walk the stick toward the realm door on trip 2 (real), hooks otherwise
    await page.evaluate(() => void window.__ph3d.places.backToTavern());
    await page.waitForTimeout(90);
    if (i === 1) await shot('53-push-mid-back');
    const backMs = await wait(() => !window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
    await page.waitForTimeout(600);
    if (i === 0 || i === 4) await shot(`54-back-${i}`);
    console.log(key, 'trip', i, 'in', inMs, 'back', backMs, 'inside', JSON.stringify(inside), 'tavern', JSON.stringify(await screen()));
  }
  const probe = await page.evaluate(() => { const g = window.__gaps; window.__gaps = null; const s = [...g].sort((a, b) => a - b); let pr; try { pr = window.__ph3d.doorPush.probe.off(); } catch (e) { pr = String(e); } const sum = Array.isArray(pr) ? pr.length : pr; return { frames: g.length, p50: s[s.length >> 1], p99: s[Math.floor(s.length * 0.99)], max: s.at(-1), over100: g.filter((x) => x > 100).map(Math.round), fadeOn: window.__fadeOn, probe: JSON.stringify(pr)?.slice(0, 600), n: sum }; });
  console.log(key, 'frames', JSON.stringify(probe));
  // after return: did the avatar bounce back into the realm?
  await page.waitForTimeout(2500);
  console.log(key, '2.5 s after return', JSON.stringify(await screen()));
  // ---- realm: walk back through the realm door with the stick ----
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await wait(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy);
  await page.waitForTimeout(2500);
  await shot('55-realm');
  console.log(key, 'realm HUD\n ' + (await hudDump(page)).join('\n '));
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
