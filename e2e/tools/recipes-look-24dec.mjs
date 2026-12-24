// LEARNING RECIPES R4 (24 Dec): the new drinks, dishes and ingredients in the real game: the bag, the tray in the hands and a row on the
// tavern floor. node e2e/tools/recipes-look-24dec.mjs <port> <outdir>   (VP=WxH; ?recipes=1 is set here)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5447', out = 'tools/out/recipes-look'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const DRINKS = ['hedgerow_ale', 'riverbank_cordial', 'tidewater_sour', 'lampblack_ale', 'golden_hive_ale', 'bramble_hop', 'gravelight_stout', 'kings_mead'];
const DISHES = ['salt_crust_potatoes', 'kelp_barley_broth', 'minted_mash', 'bone_broth', 'salt_baked_dace', 'miners_pasty', 'honey_cakes', 'smoked_trout', 'puddocks_stew', 'full_garden_pie', 'lantern_feast', 'long_table_roast'];
const GATHERED = ['hop_cone', 'river_mint', 'sea_kelp', 'cave_salt', 'wild_honey'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${n}-${vw}.png` }); };
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&recipes=1`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(async (ids) => {
    const { api, tavern } = window.__ph3d;
    api.commit({ ...api.state, player: { ...api.state.player, materials: Object.fromEntries(ids.map((id) => [id, 3])) } });
    await tavern.store.refresh();
    const me = window.__ph3d.me;
    me.__setTray = me.setTray.bind(me); // the tavern loop calls setTray with the real tray: keep the shot's one
    me.setTray = () => {};
    const cam = window.__ph3d.rig.camera.position;
    me.c.face(Math.atan2(cam.x - me.c.root.position.x, cam.z - me.c.root.position.z) - 0.5);
  }, [...GATHERED, ...DRINKS, ...DISHES]);
  for (const [n, items] of [['tray1', ['gravelight_stout', 'puddocks_stew', 'kings_mead']], ['tray2', ['lantern_feast', 'golden_hive_ale', 'honey_cakes']]]) {
    await page.evaluate((it) => window.__ph3d.me.__setTray(it), items);
    await shot(n);
  }
  await page.evaluate(async ([drinks, dishes]) => {
    window.__ph3d.me.__setTray([]);
    const { carryModel } = await import('/src/three/tavern/carryModels3d.ts');
    const p = window.__ph3d.me.c.root.position;
    [drinks, dishes.slice(0, 6), dishes.slice(6)].forEach((row, j) => row.forEach((id, i) => {
      const m = carryModel(id);
      const u = (i - (row.length - 1) / 2) * (j ? 0.5 : 0.4); // along the screen, on the open floor
      m.position.set(p.x + 4.9 + u * 0.7 + j * 0.4, p.y, p.z - 1.5 - u * 0.7 + j * 0.4);
      window.__ph3d.stage.scene.add(m);
    }));
    window.__ph3d.rig.jumpTo({ x: p.x + 4.4, z: p.z - 0.2 });
    window.__ph3d.rig.zoomBy(1.7);
  }, [DRINKS, DISHES]);
  await shot('row');
  await page.keyboard.press('KeyI');
  await shot('bag');
} finally {
  console.log('errors', JSON.stringify(errors.slice(0, 5)));
  await browser.close();
}
