// UI round 2 (24 Dec): every big panel in the real game, one picture each. A dev server must run on <port>.
// node e2e/tools/panels-24dec.mjs <port> <outdir> [name,name]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5877', out = 'tools/out/panels', onlyArg = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const only = onlyArg ? onlyArg.split(',') : null;
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
/** Open buttons under 44 px and texts that stick out of the open panel or are cut inside a button. */
const audit = () => page.evaluate(() => {
  const out = [];
  const root = [...document.querySelectorAll('.confirm-panel, .panel:not([hidden]) .panel-frame, .gm3d, .inv3d')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight - 40).at(0);
  if (!root) return ['no panel'];
  const b = root.getBoundingClientRect();
  if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) out.push(`panel off screen ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
  for (const k of root.querySelectorAll('button')) {
    const r = k.getBoundingClientRect();
    if (!r.width || k.closest('[hidden]')) continue;
    if (r.height < 43.5 || r.width < 43.5) out.push(`small ${k.className.slice(0, 40)} "${k.textContent.slice(0, 18)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (k.scrollWidth > k.clientWidth + 2) out.push(`cut ${k.className.slice(0, 40)} "${k.textContent.slice(0, 24)}"`);
  }
  return [...new Set(out)].slice(0, 8);
});
const shot = async (n) => {
  if (only && !only.includes(n)) return;
  await page.waitForTimeout(650);
  await page.screenshot({ path: `${out}/${n}-${vw}.png` });
  if (process.env.DUMP) console.log(await page.evaluate(() => {
    const root = [...document.querySelectorAll('.confirm-panel, .panel:not([hidden]) .panel-frame, .gm3d, .inv3d')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight - 40).at(0);
    const w = (e, d) => { if (d > 7 || !(e instanceof HTMLElement)) return ''; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return `${' '.repeat(d)}${e.tagName.toLowerCase()}.${e.className} y${Math.round(r.top)} h${Math.round(r.height)} w${Math.round(r.width)} p:${c.padding} m:${c.margin} "${e.childElementCount ? '' : e.textContent.slice(0, 20)}"\n` + [...e.children].slice(0, 5).map((k) => w(k, d + 1)).join(''); };
    return root ? w(root, 0) : '';
  }));
  const a = await audit();
  console.log(n, a.length ? JSON.stringify(a) : 'ok');
};
const want = (...n) => !only || n.some((x) => only.includes(x));
const js = (f, a) => page.evaluate(f, a);
const closeAll = async () => {
  for (let i = 0; i < 4; i++) {
    const open = await js(() => { const x = [...document.querySelectorAll('.confirm-panel .panel-close, .panel:not([hidden]) .panel-close, .gm3d-x')].find((e) => e.getClientRects().length); x?.click(); return !!x; });
    if (!open) break;
    await page.waitForTimeout(350);
  }
};
try {
  await page.goto(`http://${process.env.HOST ?? "localhost"}:${port}/three.html?e2e&stage=0${process.env.Q ?? ""}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await js(async () => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, gems: 640, xp: 4000, materials: { ...s.player.materials, wood: 20, stone: 14, hop_cone: 3, wild_honey: 2, honey_cakes: 2, copper_ore: 6, copper_bar: 1, turnip: 9, potato: 6 } } });
    await tavern.store.refresh();
  });
  await page.waitForTimeout(500);
  await js(() => { window.__names = Object.keys(window.__ph3d.panels); });
  if (process.env.PROBE) console.log(await js(() => JSON.stringify([window.__names, [...(window.__ph3d.panels.map?.keys?.() ?? window.__ph3d.panels.panels?.keys?.() ?? [])]])));
  const panel = async (name, id, after) => {
    if (!want(name)) return;
    await js((i) => window.__ph3d.panels.show(i), id);
    if (after) { await page.waitForTimeout(500); await js(after); }
    await shot(name);
    await closeAll();
  };
  for (const [name, id] of (process.env.PANELS ?? 'quests:quests,book:book,skills:skills,workshop:workshop,room:room,catalog:catalog,wardrobe:wardrobe,recipes:recipes,avatar:avatar').split(',').map((x) => x.split(':'))) await panel(name, id);
  if (want('catalog-cards', 'catalog-buy')) {
    await js(() => window.__ph3d.panels.show('catalog'));
    await page.waitForTimeout(500);
    await js(() => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'home' })));
    await page.waitForTimeout(500);
    await js(() => { if (!document.querySelector('.catalog-panel .hub-card')) document.querySelector('.catalog-panel .hub-tile')?.click(); });
    await page.waitForTimeout(500);
    await js(() => document.querySelector('.catalog-panel .hub-card:not(.owned)')?.click());
    await shot('catalog-cards');
    await js(() => document.querySelector('.catalog-panel .hub-info-act')?.click());
    await shot('catalog-buy');
    await closeAll();
  }
  if (want('cook', 'brew')) {
    // The tavern's own way in: tap the station, once the walk is done.
    for (const [n, type] of [['cook', 'stove'], ['brew', 'brewing_barrel']]) {
      await js((t) => { const { tavern, api } = window.__ph3d; const uid = api.state.items.find((i) => i.typeId === t).uid; tavern.panels[t === 'stove' ? 'openCooking' : 'openBrewing'](uid); }, type);
      await shot(n);
      await closeAll();
    }
  }
  if (want('quest-states')) {
    await js(() => window.__ph3d.panels.show('quests'));
    await page.waitForTimeout(600);
    // The three states of a note, on the panel's own rows.
    await js(() => { const [, b, c] = document.querySelectorAll('.quest-panel .quest-row'); b.className = 'quest-row ready'; b.querySelector('.quest-row-side').innerHTML = '<button class="btn primary quest-take">Claim</button>'; c.className = 'quest-row done'; c.querySelector('.quest-row-side').innerHTML = '<span class="quest-stamp">Done</span>'; });
    await shot('quest-states');
    await closeAll();
  }
  // The recipe book (Q='&recipes=1'): the list, a page you can make, what is left to find.
  if (want('rb-list', 'rb-page', 'rb-find')) {
    await js(() => window.__ph3d.panels.show('recipes'));
    await page.waitForTimeout(700);
    await shot('rb-list');
    await js(() => (document.querySelector('.rb-tile.ready') ?? document.querySelector('.rb-tile'))?.click());
    await shot('rb-page');
    await js(() => document.querySelector('.recipe-book .tab-btn[aria-label="To find"]')?.click());
    await shot('rb-find');
    await closeAll();
  }
  // UI round 3: the stations at work, ready, and the forge.
  if (want('forge')) {
    await js(() => { window.__ph3d.panels.show('workshop'); });
    await page.waitForTimeout(400);
await js(() => [...document.querySelectorAll('.tab-btn[aria-label="Forge"]')].filter((b) => b.getClientRects().length).forEach((b) => b.click()));
    await shot('forge');
    await page.evaluate(() => {
      const { api } = window.__ph3d;
      const s = api.state;
      api.commit({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 500 }, materials: { ...s.player.materials, copper_ore: 12, iron_ore: 9 } } });
    });
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Smelt', exact: true }).first().click();
    for (const [n, ms] of [['forge-heat', 350], ['forge-strike', 450], ['forge-made', 1500]]) {
      await page.waitForTimeout(ms);
      await shot(n);
    }
    await closeAll();
  }
  if (want('stove-idle', 'barrel-idle', 'stove-work', 'stove-ready', 'barrel-work', 'barrel-ready')) {
    for (const [n, type] of [['barrel', 'brewing_barrel'], ['stove', 'stove']]) {
      await js((t) => { const { tavern, api } = window.__ph3d; const uid = api.state.items.find((i) => i.typeId === t).uid; tavern.panels[t === 'stove' ? 'openCooking' : 'openBrewing'](uid); }, type);
      await page.waitForTimeout(500);
      await shot(`${n}-idle`);
      await js(() => [...document.querySelectorAll('.panel:not([hidden]) .recipe-card .btn.primary')][0]?.click());
      await page.waitForTimeout(n === 'stove' ? 9000 : 3000);
      if (await js((k) => !document.querySelector(k)?.checkVisibility(), n === 'stove' ? '.cooking-panel' : '.brewing-panel')) await js((t) => { const { tavern, api } = window.__ph3d; const uid = api.state.items.find((i) => i.typeId === t).uid; tavern.panels[t === 'stove' ? 'openCooking' : 'openBrewing'](uid); }, type);
      await shot(`${n}-work`);
      if (want(`${n}-ready`)) { await page.waitForFunction(() => document.querySelector('.panel:not([hidden]) .station-work.ready'), null, { timeout: 90000 }).catch(() => console.log('not ready')); await shot(`${n}-ready`); }
      await closeAll();
    }
  }
  for (const [n, f] of [['bar', 'openMenu'], ['counter', 'openStash'], ['taps', 'openTaps']]) {
    if (!want(n)) continue;
    await js((k) => window.__ph3d.tavern.panels[k](), f);
    await shot(n);
    await closeAll();
  }
  if (want('menu')) { await js(() => [...document.querySelectorAll('button')].find((b) => /^menu/i.test(b.getAttribute('aria-label') ?? ''))?.click()); await shot('menu'); await closeAll(); }
  if (want('toast')) { await js(() => window.__ph3d.toast('You found 2 x Honey cakes.')); await shot('toast'); }
  if (want('bag', 'bag-pick', 'item')) {
    await page.keyboard.press('KeyI');
    await shot('bag');
    const box = await js(() => { const s = [...document.querySelectorAll('.inv3d .slot, .inv3d button')].filter((e) => e.querySelector('img') && e.getClientRects().length && !e.closest('.inv3d-tools'))[1]; const r = s?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; });
    if (box) { await page.mouse.click(...box); await shot('bag-pick'); await page.mouse.click(...box, { button: 'right' }); await shot('item'); }
    await closeAll();
    await page.keyboard.press('Escape');
  }
  if (want('stall-seeds', 'stall-buy', 'stall-wood', 'stall-packs')) {
    await js(() => window.__ph3d.places.square().enter());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    for (const [n, id] of [['stall-seeds', 'seed_barrow'], ['stall-wood', 'plank_peg'], ['stall-packs', 'parcel_counter']]) {
      await js((s) => window.__ph3d.places.square().talk(s), id);
      await page.waitForFunction(() => document.querySelector('.stall-panel')?.offsetParent, null, { timeout: 40000 }).catch(() => {});
      await shot(n);
      if (n === 'stall-seeds') { await js(() => document.querySelector('.stall-panel .shop-card:not(.stall-pack):not(:disabled)')?.click()); await shot('stall-buy'); }
      await closeAll();
    }
  }
} finally {
  console.log('errors', JSON.stringify(errors.slice(0, 5)));
  await browser.close();
}
