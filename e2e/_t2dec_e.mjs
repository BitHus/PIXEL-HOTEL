// TESTER 2 DEC LATE part E (?world=one): REAL input door trip. Walk to the tavern's land door by floor taps, tap the door, then walk
// back through the realm door with the thumb stick. Reports where the avatar is on screen at every step and black frames.
import { launch, newPlayer, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
const only = process.argv[2];
for (const [key, w, h] of VIEWS.filter((v) => !only || v[0] === only)) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'e', w, h, '?e2e&world=one');
  const screen = () => page.evaluate(() => { const P = window.__ph3d; if (P.realm.active) { const f = P.realm.e2e.feet; const s = P.realm.e2e.screenOf(f.x, f.y + 0.6, f.z, [0, 0, 0], 0); return { realm: true, feet: [+f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)], screen: [Math.round(s.x), Math.round(s.y)] }; } const p = P.me.c.root.position; const a = P.rig.toScreen(p.clone().setY(p.y + 0.6)); return { realm: false, pos: [Math.round(P.me.c.pos.x), Math.round(P.me.c.pos.y)], pose: P.me.c.pos.pose, screen: [Math.round(a.x), Math.round(a.y)] }; });
  const spot = await page.evaluate(() => window.__ph3d.places.realmDoorSpot());
  const proj = (x, y, up = 0) => page.evaluate(([x, y, up]) => { const v = window.__ph3d.me.c.root.position.clone(); v.set(x / 32, up, y / 32); const s = window.__ph3d.rig.toScreen(v); return [s.x, s.y]; }, [x, y, up]);
  console.log(key, 'start', JSON.stringify(await screen()), 'door spot', JSON.stringify(spot));
  for (let i = 0; i < 8; i++) {
    const s = await screen();
    if (s.realm) break;
    if (Math.hypot(s.pos[0] - spot.x, s.pos[1] - (spot.y + 40)) < 50 && i > 0) break;
    let [x, y] = await proj(spot.x, spot.y + 40);
    x = Math.max(70, Math.min(w - 80, x)); y = Math.max(140, Math.min(h - 280, y));
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(2800);
    console.log(key, 'walk tap', i, Math.round(x), Math.round(y), JSON.stringify(await screen()));
  }
  await shot('60-near-door');
  await page.evaluate(() => window.__ph3d.doorPush.probe.on());
  const [dx, dy] = await proj(spot.x, spot.y - 24, 1.0);
  console.log(key, 'tap door at', Math.round(dx), Math.round(dy));
  if (!(await screen()).realm) await page.touchscreen.tap(dx, dy);
  await page.waitForTimeout(110);
  await shot('61-push');
  await page.waitForTimeout(3500);
  console.log(key, 'after door tap', JSON.stringify(await screen()));
  await shot('62-after-door-tap');
  if (!(await screen()).realm) { await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden')); await page.waitForTimeout(2500); console.log(key, 'forced by hook', JSON.stringify(await screen())); }
  const t0 = await screen();
  // back through the realm door with the stick: push toward it on screen
  for (let i = 0; i < 6; i++) {
    const s = await screen();
    if (!s.realm) break;
    const d = await page.evaluate(() => { const e = window.__ph3d.realm.e2e; const p = e.portal; const a = e.screenOf(p.x + 0.5, p.y, p.z + 0.5, [0, 0, 0], 0); const f = e.feet; const b = e.screenOf(f.x, f.y, f.z, [0, 0, 0], 0); return [a.x - b.x, a.y - b.y]; });
    const len = Math.hypot(...d) || 1;
    const o = { x: 100, y: h - 220 };
    await touch(page, [o, { x: o.x + (d[0] / len) * 60, y: o.y + (d[1] / len) * 60 }], { steps: 4, holdMs: 450 });
    await page.waitForTimeout(500);
    console.log(key, 'stick', i, 'dir', JSON.stringify(d.map(Math.round)), JSON.stringify(await screen()));
  }
  await page.waitForTimeout(1500);
  const back = await screen();
  console.log(key, 'back state', JSON.stringify(back), 'start in land was', JSON.stringify(t0));
  await shot('63-back');
  const pr = await page.evaluate(() => { const a = window.__ph3d.doorPush.probe.off(); const arr = Array.isArray(a) ? a : (a.frames ?? []); return { frames: arr.length, black: arr.filter((f) => f.sceneBlack && !(f.overlay > 0.5 && !f.copyBlack)).length, copyBlack: arr.filter((f) => f.overlay > 0 && f.copyBlack).length, underCopy: arr.filter((f) => f.overlay > 0).length }; });
  console.log(key, 'probe', JSON.stringify(pr));
  // walk one tap in the tavern: does the camera find the avatar again?
  await page.waitForTimeout(3000);
  console.log(key, '3 s later', JSON.stringify(await screen()));
  await page.touchscreen.tap(w * 0.4, h * 0.5);
  await page.waitForTimeout(2500);
  console.log(key, 'after a walk tap', JSON.stringify(await screen()));
  await shot('64-after-walk');
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
