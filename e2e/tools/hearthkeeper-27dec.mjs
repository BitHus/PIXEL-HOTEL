// THE HEARTHKEEPER SET (gifts of levels 30, 55, 80 and 100) in the game, 360 x 780: four sides, walking, seated, lying light in the crypt, and the level card.
// node e2e/tools/hearthkeeper-27dec.mjs <port> <outdir> [--only=turn,walk,sit,dark,card]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5488', out = 'tools/out/hearthkeeper'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ['turn', 'walk', 'sit', 'dark', 'card'];
mkdirSync(out, { recursive: true });
const WEAR = { shoesStyle: 'hearthkeeper_boots', top: 'hearthkeeper_shirt', hat: 'hearthkeeper_hat', back: 'hearthkeeper_mantle' };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
// a slow PC: never hold the browser longer than this
const stopAt = setTimeout(() => { console.log('time is up'); void browser.close().finally(() => process.exit(3)); }, 85_000);
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && /shader|webgl/i.test(m.text()) && errors.push(m.text().slice(0, 600)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
/** A square round the doll, cut out of the screen. */
const near = async (name) => {
  const p = await page.evaluate(() => {
    const { me, rig } = window.__ph3d;
    const v = me.c.root.position.clone();
    v.y += 0.62;
    v.project(rig.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  });
  const s = 100;
  await page.screenshot({ path: `${out}/${name}.png`, clip: { x: Math.max(0, Math.min(360 - s, p.x - s / 2)), y: Math.max(0, Math.min(780 - s, p.y - s / 2)), width: s, height: s } });
};
const dress = () => page.evaluate((w) => { const c = window.__ph3d.me.c; c.setLook({ ...c.look, outer: undefined, face: undefined, hand: undefined, apron: false, ...w }); }, WEAR);
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13&notitle`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 100000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  await dress();
  await page.evaluate(() => { const { me } = window.__ph3d; me.c.pos = { x: 9 * 32, y: 13 * 32 }; });
  await wait(700);
  const yaw = await page.evaluate(() => window.__ph3d.rig.yaw);
  if (only.includes('turn')) for (const [i, n] of ['front', 'q45', 'side', 'q135', 'back', 'q225', 'side2', 'q315'].entries()) {
    await page.evaluate((a) => window.__ph3d.me.c.face(a), yaw + (i * Math.PI) / 4);
    await wait(900);
    await near(n);
    if (i === 0) await shot('whole');
  }
  if (only.includes('walk')) for (const [n, dx, dy] of [['walk-r', 4, 0], ['walk-l', -4, 0], ['walk-up', 0, -4]]) {
    await page.evaluate(() => { window.__ph3d.me.c.pos = { x: 9 * 32, y: 13.5 * 32 }; });
    await wait(1200);
    await page.evaluate(([x, y]) => { const c = window.__ph3d.me.c; c.walk([{ ...c.pos }, { x: c.pos.x + x * 32, y: c.pos.y + y * 32 }]); }, [dx, dy]);
    await wait(650);
    await near(n);
    await wait(1800);
  }
  if (only.includes('sit')) {
    // four chairs in a row, one per side of the seated doll
    await page.evaluate(() => {
      const { api, view } = window.__ph3d;
      const s = api.state;
      const room = s.rooms.find((r) => r.kind === 'shop');
      const add = ['down', 'right', 'up', 'left'].map((facing, i) => ({ uid: s.nextUid + i, typeId: 'chair', ownerId: s.player.id, roomId: room.id, x: (6 + i * 2) * 32, y: 14 * 32, facing, onItemUid: null }));
      api.commit({ ...s, items: [...s.items, ...add], nextUid: s.nextUid + 4 });
      view.setItems(api.state.items);
    });
    for (let i = 0; i < 4; i++) {
      await page.evaluate(async ({ i, root }) => {
        const { seatHeight } = await import('/src/three/tavern/guestPose.ts');
        const { seatSpots, getFurnitureType } = await import(`/@fs/${root}/shared/src/index.ts`);
        const c = window.__ph3d.me.c;
        const at = { x: (6 + i * 2) * 32, y: 14 * 32 - 16 };
        c.sit(seatSpots({ typeId: 'chair', x: at.x, y: at.y + 16, facing: ['down', 'right', 'up', 'left'][i] }, getFurnitureType('chair'))[0], [0, Math.PI / 2, Math.PI, -Math.PI / 2][i], seatHeight('chair') ?? 0.52);
      }, { i, root: process.cwd().replaceAll('\\', '/') });
      await wait(2500);
      await near(`sit-${i}`);
    }
    await page.evaluate(() => { window.__ph3d.me.c.stop(); window.__ph3d.me.c.pos = { x: 9 * 32, y: 13 * 32 }; });
  }
  if (only.includes('card')) {
    await page.evaluate(() => {
      const { api } = window.__ph3d;
      const s = api.state;
      const claimed = Array.from({ length: 99 }, (_, i) => `level:${i + 2}`).filter((c) => !['level:30', 'level:55', 'level:80', 'level:100'].includes(c));
      api.commit({ ...s, player: { ...s.player, staged: false, level: 100, xp: 9e9 }, quests: { ...s.quests, claimed: [...s.quests.claimed, ...claimed] } });
    });
    await page.locator('.hud3d-lv').first().click();
    await wait(1200);
    await shot('card');
  }
  if (only.includes('dark')) {
    await page.evaluate(async (wear) => {
      const { api, crypt } = window.__ph3d;
      const s = api.state;
      api.commit({ ...s, player: { ...s.player, wardrobe: { ...s.player.wardrobe, ...Object.fromEntries(Object.values(wear).map((id) => [id, 1])) } } });
      await api.setLook({ ...s.player.look, ...wear });
      await api.forge('basic_sword');
      await api.holdTool('weapon');
      void crypt.askEnter();
    }, WEAR);
    for (let i = 0; i < 2; i++) {
      await wait(900);
      const y = page.locator('[data-run="random"], .confirm-yes').first();
      if (await y.count()) await y.dispatchEvent('click');
    }
    await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
    await wait(3000);
    await page.evaluate((w) => { const { me, api } = window.__ph3d; me.setLook({ ...api.state.player.look, ...w }); }, WEAR);
    await wait(1500);
    await near('dark');
    await shot('crypt');
  }
  console.log('errors', errors);
} finally {
  clearTimeout(stopAt);
  await browser.close();
}
