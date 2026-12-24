// RELEASE FIXES 24 DEC at 360x780: the doll behind a keg rack and the great casks, floor taps in build mode, the third rack, the door mat line,
// the mine beam, a run's result card on the square, the stall signs, 'Your room'. node e2e/tools/relfix-24dec.mjs <port> <outdir> [part,part]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5731', out = 'tools/out/relfix', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const turn = async () => { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(900); };
const part = async (name, f) => { if (only && !only.split(',').includes(name)) return; try { await f(); console.log('ok', name); } catch (e) { console.log('ERR', name, String(e).slice(0, 300)); await shot(`ERR-${name}`); } };
const inTavern = () => page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
const open = async () => { await page.reload(); await inTavern(); await wait(3000); };
const cellar = async () => {
  if (await page.evaluate(() => window.__ph3d.view.room.kind) === 'cellar') return;
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 30000 });
  await wait(2500);
};
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
await page.getByText('Open my tavern', { exact: true }).click();
await inTavern();
await page.evaluate(async () => {
  const { api } = window.__ph3d;
  api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, materials: { root_ale: 20 }, wallet: { ...api.state.player.wallet, gems: 90000 } } });
  await api.buildCellar();
  const s = api.state;
  let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
  const add = ['keg_rack', 'keg_rack', 'bookshelf'].map((typeId) => ({ uid: uid++, ownerId: s.items[0].ownerId, roomId: null, typeId, facing: 'down', onItemUid: null, x: 0, y: 0 }));
  api.commit({ ...s, items: [...s.items, ...add], nextUid: Math.max(s.nextUid ?? 0, uid + 1) });
});
await open();
const placing = () => page.evaluate(() => { const { build } = window.__ph3d; return JSON.stringify({ active: build.placer.active, ok: build.placer.valid, at: build.placer.center, line: document.querySelector('.prep-preview:not([hidden])')?.textContent ?? null }); });
const start = (typeId) => page.evaluate(async (typeId) => { const { build, api } = window.__ph3d; build.placer.cancel(); build.setItems(await api.getItems()); return build.startPlacing(typeId); }, typeId);
const tapFloor = async (x, z) => {
  const p = await page.evaluate(([x, z]) => { const { rig } = window.__ph3d; return rig.toScreen(rig.camera.position.clone().set(x, 0, z)); }, [x, z]);
  await page.touchscreen.tap(p.x, p.y);
  await wait(300);
  return `${Math.round(p.x)},${Math.round(p.y)}`;
};

await part('tavern', async () => {
  for (const [dx, dy] of [[0, 0], [90, -55], [35, 0]]) {
    await page.evaluate(([dx, dy]) => window.__ph3d.rig.pan(dx, dy, true), [dx, dy]);
    await wait(120);
    await shot(`tavern-pan${dx}`);
  }
});
await part('cellar', async () => {
  await cellar();
  const rack = await page.evaluate(() => window.__ph3d.api.state.items.find((i) => i.typeId === 'keg_rack' && i.roomId !== null).uid);
  const vats = await page.evaluate(() => [-1, -2, -3, -4].filter((u) => window.__ph3d.view.model(u)));
  for (const yaw of [0, 90, 180, 270]) {
    for (const [name, uid] of [['rack', rack], ['casks', vats.at(-1)]]) {
      if (uid === undefined) continue;
      await page.evaluate((uid) => {
        const { view, me, rig } = window.__ph3d;
        const g = rig.ground();
        const b = view.boundsOf(uid);
        me.pos.x = ((b.min.x + b.max.x) / 2 - g.x * 1.2) * 32;
        me.pos.y = ((b.min.z + b.max.z) / 2 - g.z * 1.2) * 32;
      }, uid);
      await wait(1300);
      console.log(yaw, name, 'through', await page.evaluate(() => window.__ph3d.view.avatarBehind));
      await shot(`cellar-${name}-${yaw}`);
    }
    await turn();
  }
});
await part('build', async () => {
  await cellar();
  const [w, h] = await page.evaluate(() => { const { me, view } = window.__ph3d; me.pos.x = view.room.w / 2; me.pos.y = view.room.h / 2; return [view.room.w / 32, view.room.h / 32]; });
  await wait(1500);
  console.log('start', await start('keg_rack'));
  await wait(900);
  for (const [fx, fz] of [[0.35, 0.6], [0.6, 0.45], [0.4, 0.4], [0.6, 0.65]]) console.log('tap', await tapFloor(w * fx, h * fz), await placing());
  await tapFloor(w * 0.5, h * 0.6);
  console.log('second rack', await placing());
  await page.evaluate(() => window.__ph3d.build.placer.place());
  await wait(900);
  await start('keg_rack');
  await wait(900);
  console.log('third rack', await placing());
  await shot('build-third-rack');
  const second = await page.evaluate(() => { const { build, api } = window.__ph3d; build.placer.cancel(); return build.placer.startMove(api.state.items.find((i) => i.typeId === 'keg_rack' && i.roomId !== null).uid); });
  console.log('moving a rack', second);
  const mat = await page.evaluate(() => {
    const { build, view } = window.__ph3d;
    for (let y = 0; y <= view.room.h; y += 16) for (let x = 0; x <= view.room.w; x += 16) {
      build.placer.moveTo({ x, y });
      if (/door mat/.test(document.querySelector('.prep-preview:not([hidden])')?.textContent ?? '')) return [x, y];
    }
    return null;
  });
  await wait(700);
  console.log('door mat', mat, await placing());
  await shot('build-door-mat');
});
await part('mine', async () => {
  await open();
  await page.evaluate(() => void window.__ph3d.mine.askEnter());
  await wait(900);
  for (const sel of ['.confirm-take, button:has-text("Take it")', '.mine-lift-btn[data-depth="1"]', '.confirm-yes']) { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await wait(800); }
  await wait(5000);
  await shot('mine-title');
  await page.locator('.run-leave:not(.run-abandon)').first().dispatchEvent('click');
  await wait(1300);
  await shot('mine-climb');
  await wait(4000);
  const back = page.locator('.run-shade .confirm-yes').first();
  if (await back.count()) await back.dispatchEvent('click');
  await wait(1500);
});
await part('square', async () => {
  await open();
  await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern'));
  await wait(5000);
  const stalls = await page.evaluate(async () => (await import('/@fs/C:/Users/ajren/pb-agent-relfix/shared/src/index.ts')).STALLS.map((s) => [s.id, s.cell.c, s.cell.r]));
  for (const [id, c, r] of stalls) {
    if (!['square_anvil', 'hook_kettle', 'seed_barrow', 'loose_thread'].includes(id)) continue;
    await page.evaluate(([c, r]) => { const { me } = window.__ph3d; me.pos.x = (c + 1) * 32; me.pos.y = (r + 3.4) * 32; }, [c, r]);
    await wait(1800);
    await shot(`stall-${id}`);
  }
  // The rule behind the crypt's result card: any card of this kind hides the Snow button.
  console.log('snow button', await page.evaluate(() => {
    const at = () => getComputedStyle(document.querySelector('.sn3d')).display;
    const before = at();
    const card = document.createElement('div');
    card.className = 'confirm-shade run-shade';
    document.querySelector('#ui').append(card);
    const during = at();
    card.remove();
    return [before, during, at()];
  }));
});
console.log('page errors', errors);
await browser.close();
