// WG2 TREES IN GAME (coder, 2 Dec): ?world=one, tavern back door -> the realm; the wild trees drawn instanced (looks in view =
// draw calls), one real tap on a tree chops it (walks closer, swings), shots at 412 x 915 and 360 x 780 joined into one sheet.
// Usage: node e2e/tools/trees-ingame.mjs <port> <out.png>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';
import sharp from 'sharp';

const port = process.argv[2] ?? '5287';
const outPng = process.argv[3] ?? 'trees-in-game.png';
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};

async function run(w, hgt) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);
  await click('button:has-text("Thanks")');
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(3000);
  check(`${w}x${hgt} realm active`, await page.evaluate(() => window.__ph3d.realm.active));
  // Zoom out a little so the home grove is in the picture.
  await page.evaluate(() => window.__ph3d.realm.zoom(0.8));
  await page.waitForTimeout(1200);
  const st = await page.evaluate(() => {
    const t = window.__ph3d.realm.e2e.trees();
    return { trees: t.trees, looks: t.looks, instances: t.instances, stats: window.__ph3d.realm.stats() };
  });
  check(`${w}x${hgt} trees listed`, st.trees > 0, JSON.stringify({ trees: st.trees, looks: st.looks, instances: st.instances, calls: st.stats.calls }));
  check(`${w}x${hgt} trees drawn (looks <= 10)`, st.instances > 0 && st.looks <= 10);
  const shot = `${outPng}.${w}.png`;
  await page.screenshot({ path: shot });
  // One real tap on the nearest grown tree's crown: the avatar walks closer and swings (hits > 0) or fells it.
  const target = await page.evaluate(() => {
    const r = window.__ph3d.realm;
    const f = r.e2e.feet;
    const list = r.e2e.trees().list.filter((t) => t.stage === 'grown');
    list.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z));
    const t = list[0];
    if (!t) return null;
    const p = r.e2e.screenOf(t.x, t.y + 1, t.z, [0, 0, 0], 0.6);
    return { key: t.key, x: p.x, y: p.y };
  });
  if (target) {
    await page.mouse.move(target.x, target.y);
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    await page.waitForTimeout(3500);
    const after = await page.evaluate(async (k) => {
      const t = (await window.__ph3d.api.getRealmTrees()).find((v) => v.key === k);
      return { tree: t ? `${t.stage} hits ${t.hits}` : 'none', feet: window.__ph3d.realm.e2e.feet };
    }, target.key);
    check(`${w}x${hgt} a tap on a tree chops it`, after.tree !== 'none' && !after.tree.endsWith('hits 0'), `${target.key} ${JSON.stringify(after)}`);
    await page.screenshot({ path: `${outPng}.${w}.chop.png` });
  } else check(`${w}x${hgt} a grown tree to tap`, false);
  check(`${w}x${hgt} 0 console errors`, errors.length === 0, errors.join(' | ').slice(0, 400));
  await ctx.close();
  return shot;
}

const a = await run(412, 915);
const b = await run(360, 780);
await browser.close();
const gap = 16;
const W = 412 + 360 + gap * 3;
const H = 915 + gap * 2;
await sharp({ create: { width: W, height: H, channels: 4, background: '#1a1420' } })
  .composite([
    { input: a, left: gap, top: gap },
    { input: b, left: 412 + gap * 2, top: gap },
  ])
  .png()
  .toFile(outPng);
console.log(`sheet ${outPng}; FAILS ${failed}`);
process.exit(failed ? 1 : 0);
