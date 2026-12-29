// DEV: the five aquariums in the own hotel room, with fish you caught: how you play it, each tank close by, and the whole row from four sides.
// Usage: PORT=5963 OUT=<dir> [Q=&hour=21] [VP=360x780] [WORKSHOP=1] [CLOSE=0] node e2e/tools/aquarium-room-look.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963';
const OUT = process.env.OUT ?? 'test-results/aquarium';
const [w, h] = (process.env.VP ?? '1000x800').split('x').map(Number);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${PORT}`)) ws.connectToServer(); });
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0${process.env.Q ?? ''}`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const shot = (n) => page.screenshot({ path: `${OUT}/${w}-${n}.png` });
  if (process.env.WORKSHOP) {
    await page.evaluate(() => { const { api } = window.__ph3d, s = api.state; api.commit({ ...s, player: { ...s.player, staged: false, materials: { ...s.player.materials, glass_bottle: 4, wood: 30, planks: 9, sea_kelp: 5, driftwood: 8, copper_bar: 3, iron_bar: 1, stone: 20 } } }); });
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^Workshop/.test(x.getAttribute('aria-label') ?? x.title ?? '') || x.textContent.trim() === 'Workshop')?.click());
    await page.waitForTimeout(900);
    await page.evaluate(() => [...document.querySelectorAll('.workshop-panel button')].find((x) => /carpentry/i.test(x.textContent + (x.getAttribute('aria-label') ?? '')))?.click());
    await page.waitForTimeout(700);
    await page.locator('.workshop-browse').click({ timeout: 5000 }).catch((e) => console.log('sets', String(e).slice(0, 120)));
    await page.waitForTimeout(500);
    await page.locator('.workshop-orders-head').last().click({ timeout: 5000 }).catch((e) => console.log('orders head', String(e).slice(0, 120)));
    await page.waitForTimeout(700);
    await shot('werkplaats');
    await page.reload();
    await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
  }
  const log = await page.evaluate(async () => {
    const { api, places } = window.__ph3d;
    const room = api.state.rooms.find((r) => r.kind === 'hotel');
    await places.open(room.id);
    await new Promise((r) => setTimeout(r, 4000));
    let s = api.state;
    const kinds = ['porthole_tank', 'long_tank', 'column_tank', 'fish_tank', 'fish_bowl'].map((typeId, i) => ({ uid: s.nextUid + i, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    const fishRecords = Object.fromEntries(['lantern_carp', 'copper_trout', 'stripe_pike', 'pebble_perch', 'silver_dace', 'mudfin', 'reed_minnow', 'moonscale_eel'].map((id, i) => [id, { cm: 30 + i, g: 0, at: 2 }]));
    api.commit({ ...s, nextUid: s.nextUid + 5, items: [...s.items.filter((i) => i.roomId !== room.id), ...kinds], player: { ...s.player, staged: false, fishRecords } });
    const out = [['room', room.w, room.h]];
    const spots = { porthole_tank: [112, -34], long_tank: [150, 44], column_tank: [208, 44], fish_tank: [92, 76], fish_bowl: [176, 92] };
    for (const it of kinds) {
      const [x0, y0] = spots[it.typeId]; let ok = null;
      for (const dy of [0, 8, 16, -8, 24]) for (const dx of [0, 8, -8, 16, -16, 32]) if (!ok) ok = await api.placeItem(it.uid, { center: { x: x0 + dx, y: y0 + dy }, facing: 'down', snap: true }).catch(() => null);
      const n = api.state.items.find((q) => q.uid === it.uid);
      out.push([n.typeId, n.x, n.y, n.roomId]);
    }
    window.__ph3d.view.setItems(api.state.items);
    return out;
  });
  console.log(JSON.stringify(log));
  await page.waitForTimeout(6000);
  await shot('spelen');
  console.log(JSON.stringify(await page.evaluate(() => window.__ph3d.stage.renderer?.info?.render ?? null)));
  if (process.env.CLOSE !== '0') {
    await page.addStyleTag({ content: '#ui, .hud, body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
    const frame = async (tag, ids, deg) => {
      await page.evaluate(({ ids, deg, w, h }) => {
        const { rig, view, api } = window.__ph3d, V = rig.camera.position.constructor;
        rig.faceYaw((deg * Math.PI) / 180);
        const pts = ids.flatMap((t) => {
          const it = api.state.items.find((n) => n.typeId === t && n.roomId), p = view.model(it.uid).getWorldPosition(new V());
          const [a, b, c] = { long_tank: [1.05, 0, 1.1], column_tank: [0.5, 0, 1.85], porthole_tank: [0.65, 0.2, 1.4], fish_bowl: [0.45, 0, 1.05] }[t] ?? [0.6, 0, 0.9];
          return [-a, a].flatMap((x) => [b, c].map((y) => new V(p.x + x, p.y + y, p.z)));
        });
        window.__hold = setInterval(() => rig.frame(pts, { x: 20, y: 20, w: w - 40, h: h - 40 }, 9), 16);
      }, { ids, deg, w, h });
      await page.waitForTimeout(1500);
      await shot(tag);
      await page.evaluate(() => clearInterval(window.__hold));
    };
    const all = ['porthole_tank', 'long_tank', 'column_tank', 'fish_tank', 'fish_bowl'];
    for (const id of all) await frame(id, [id], 20);
    for (const d of [0, 45, 180, 315]) await frame(`alle-${d}`, all, d);
  }
} finally {
  await browser.close();
}
