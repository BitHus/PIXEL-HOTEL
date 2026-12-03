// CARRY MODELS look (3D): a fresh tavern at phone size, the own avatar holds trays of mugs / dishes (set straight on OwnAvatar3d),
// shots at the settled phone zoom and zoomed in, cropped around the avatar. Usage: node e2e/tools/carry-shot.mjs <port> <outdir> <prefix>
// (dev server: cd client && npx vite --port <port> --strictPort)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5393';
const out = process.argv[3] ?? 'test-results/carry';
const prefix = process.argv[4] ?? 'shot';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(5000);
// Walk to open floor (away from the bar and the guests) and hold the camera on the avatar.
await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const room = a.snapshot().rooms.find((r) => r.kind === 'shop');
  const path = room ? await a.walk({ x: Math.round(room.w / 2) + 48, y: room.h - 96 }) : null;
  if (path) window.__ph3d.me.follow(path, null, false);
  // The tavern loop calls setTray with the real (empty) tray: keep the shot's tray instead.
  const me = window.__ph3d.me;
  me.__setTray = me.setTray.bind(me);
  me.setTray = () => {};
});
await page.waitForTimeout(2500);
// One short step toward the camera so the avatar faces it.
await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const me = a.avatarNow();
  const path = await a.walk({ x: me.x, y: me.y + 40 });
  if (path) window.__ph3d.me.follow(path, null, false);
});
await page.waitForTimeout(1500);
const centre = async () => page.evaluate(() => {
  const p = window.__ph3d.me.c.root.position;
  window.__ph3d.rig.jumpTo({ x: p.x, z: p.z });
});
await centre();
await page.waitForTimeout(400);
const trays = [
  ['drinks', ['root_ale', 'carrot_cider', 'glowcap_tonic']],
  ['wine', ['nettle_wine', 'sweetmead_vintage', 'ember_stout']],
  ['dishes', ['potato_stew', 'pumpkin_pie', 'grilled_perch']],
  ['mixed', ['roasted_turnip', 'root_ale', 'cap_skewers']],
];
const crop = async (name, half) => {
  const s = await page.evaluate(() => {
    const p = window.__ph3d.me.c.root.position;
    return window.__ph3d.rig.toScreen(p.clone ? p.clone() : p);
  });
  console.log(name, JSON.stringify(s));
  const w = half * 2;
  const x = Math.max(0, Math.min(412 - w, s.x - half));
  const y = Math.max(0, Math.min(915 - w, s.y - half * 1.3));
  await page.screenshot({ path: `${out}/${prefix}-${name}.png`, clip: { x, y, width: w, height: w } });
};
await page.evaluate(() => {
  const me = window.__ph3d.me.c;
  const cam = window.__ph3d.rig.camera.position;
  // Turn to face the camera, a little to the left (the usual 3/4 view of a waiter walking toward you).
  me.face(Math.atan2(cam.x - me.root.position.x, cam.z - me.root.position.z) - 0.5);
});
await page.waitForTimeout(800);
for (const [name, items] of trays) {
  await page.evaluate((it) => window.__ph3d.me.__setTray(it), items);
  await page.waitForTimeout(600);
  await crop(`${name}-phone`, 70);
}
// Hide the HUD (order chips, hotbar) for the close shots: only the canvas shows.
await page.addStyleTag({ content: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
// Close-up: zoom in around the screen middle (the avatar stands a bit below it, so it stays on screen at 1.8x).
await page.evaluate(() => window.__ph3d.rig.zoomBy(1.8));
await page.waitForTimeout(300);
for (const [name, items] of trays) {
  await page.evaluate((it) => window.__ph3d.me.__setTray(it), items);
  await page.waitForTimeout(80);
  await crop(`${name}-close`, 110);
}
// LINEUP: every vessel and dish shape in a row on the floor in front of the avatar (same lights), shot close.
await page.evaluate(async () => {
  const mod = await import('/src/three/tavern/carryModels3d.ts');
  const scene = window.__ph3d.stage.scene;
  const p = window.__ph3d.me.c.root.position;
  const ids = ['root_ale', 'pumpkin_stout', 'carrot_cider', 'nettle_wine', 'glowcap_tonic', 'moonmilk_porter', 'root_ale_vintage',
    'potato_stew', 'pumpkin_pie', 'cap_skewers', 'grilled_perch', 'roasted_turnip', 'onion_tart', 'carrot_soup'];
  ids.forEach((id, i) => {
    const m = mod.carryModel(id);
    const row = i < 7 ? 0 : 1;
    const col = i < 7 ? i : i - 7;
    m.position.set(p.x - 0.7 + col * 0.52, p.y, p.z - 1.9 + row * 0.65);
    m.scale.setScalar(1.6);
    scene.add(m);
  });
  window.__ph3d.me.__setTray([]);
});
await page.waitForTimeout(400);
{
  const s = await page.evaluate(() => {
    const p = window.__ph3d.me.c.root.position.clone();
    p.z -= 1.6;
    p.x += 0.9;
    return window.__ph3d.rig.toScreen(p);
  });
  const w = 240, h = 160;
  await page.screenshot({ path: `${out}/${prefix}-lineup.png`, clip: { x: Math.max(0, Math.min(412 - w, s.x - w / 2)), y: Math.max(0, Math.min(915 - h, s.y - h / 2)), width: w, height: h } });
}
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
