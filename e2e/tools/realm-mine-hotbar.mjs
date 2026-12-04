// Hold-punch stone in the realm for N seconds and watch the hotbar + bag.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const url = process.argv[2];
const out = process.argv[3];
const secs = Number(process.argv[4] ?? 60);
const touch = process.argv[5] === 'touch';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack ?? e}`));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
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
await page.waitForTimeout(4000);
const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
const hb = () =>
  page.evaluate(() => {
    const els = [...document.querySelectorAll('.hotbar')];
    return els.map((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const slots = [...el.querySelectorAll('.hotbar-slot')].filter((s) => getComputedStyle(s).display !== 'none').length;
      let p = el, chain = [];
      while (p && p !== document.body) {
        const c = getComputedStyle(p);
        if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.05 || p.hidden) chain.push(`${p.tagName}.${p.className}[d=${c.display} v=${c.visibility} o=${c.opacity} h=${p.hidden}]`);
        p = p.parentElement;
      }
      return { inDom: el.isConnected, hidden: el.hidden, cls: el.className, d: cs.display, v: cs.visibility, o: cs.opacity, tr: cs.transform, r: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], slots, chain, body: document.body.className };
    });
  });
console.log('tavern hotbar', JSON.stringify(await hb()));
if (process.argv[6] === 'door') {
  await page.evaluate(() => window.__ph3d.places.openKind('shop'));
  await page.waitForTimeout(2500);
  console.log('tavern hotbar (door route)', JSON.stringify(await hb()));
  await page.evaluate(() => window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(3000);
} else await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Worlds"]')?.click());
await page.waitForTimeout(800);
console.log('pins', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.tm-pin')].map((b) => b.className))));
const card = page.locator('.tm-pin.pin-realm').first();
if (process.argv[6] === 'door') {} else if (await card.count()) await card.dispatchEvent('click');
else {
  console.log('no realm pin: enter by the api hook');
  await page.evaluate(() => window.__ph3d.realm.enter?.());
}
await page.waitForTimeout(4000);
console.log('realm active', await page.evaluate(() => window.__ph3d?.realm?.active));
await S('01-realm');
console.log('realm hotbar', JSON.stringify(await hb()));

const findFace = () =>
  page.evaluate(() => {
    const r = window.__ph3d.realm.e2e;
    const f = r.cell;
    const out = [];
    for (let dy = -2; dy <= 1; dy++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const c = { x: f.x + dx, y: f.y + dy, z: f.z + dz };
          const k = r.kindAt(c.x, c.y, c.z);
          if (k === 'air' || k === 'lava' || k === 'bedrock' || k === 'water') continue;
          for (const n of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
            if (r.kindAt(c.x + n[0], c.y + n[1], c.z + n[2]) !== 'air') continue;
            if (n[1] === 1 && dx === 0 && dz === 0) continue;
            for (const up of n[1] === 0 ? [0.5, 0.75, 0.9] : [0.5]) {
              const p = r.screenOf(c.x, c.y, c.z, n, up);
              const hit = r.pick(p.x, p.y);
              if (hit && hit.x === c.x && hit.y === c.y && hit.z === c.z && hit.n.join() === n.join()) {
                out.push({ ...c, k, p, d: Math.abs(dx) + Math.abs(dz) + Math.abs(dy) + (k === 'stone' ? -3 : 0) });
                break;
              }
            }
          }
        }
    out.sort((a, b) => a.d - b.d);
    return out[0] ?? null;
  });
await page.evaluate(() => window.__ph3d.realm.select?.(null));
console.log('tool', await page.evaluate(() => window.__ph3d.realm.e2e.tool));
const cdp = touch ? await ctx.newCDPSession(page) : null;
const t0 = Date.now();
let n = 0;
let lastBad = '';
while (Date.now() - t0 < secs * 1000) {
  const f = await findFace();
  if (!f) {
    console.log('no face');
    break;
  }
  if (cdp) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: f.p.x, y: f.p.y }] });
    await page.waitForTimeout(1600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(f.p.x, f.p.y);
    await page.mouse.down();
    await page.waitForTimeout(1600);
    await page.mouse.up();
  }
  await page.waitForTimeout(300);
  n++;
  const h = await hb();
  const inv = await page.evaluate(() => window.__ph3d.api.getInventory().then((i) => ({ hotbar: i.hotbar, mats: Object.fromEntries(Object.entries(i.materials).filter(([, v]) => v > 0)) })));
  const bad = h.length !== 1 || h[0].hidden || h[0].d === 'none' || h[0].v === 'hidden' || Number(h[0].o) < 0.1 || h[0].chain.length || h[0].r[1] > 915 || h[0].r[3] < 10;
  const line = `#${n} ${f.k}@${f.x},${f.y},${f.z} hb=${JSON.stringify(h)} inv=${JSON.stringify(inv)}`;
  if (bad || n % 5 === 0) console.log(bad ? 'BAD ' : 'ok  ', line);
  if (bad && !lastBad) await S(`bad-${n}`);
  lastBad = bad ? line : '';
}
await S('99-end');
const saved = await page.evaluate(() => Object.keys(localStorage).filter((k) => /save/i.test(k)).map((k) => [k, localStorage.getItem(k)?.length]));
console.log('saves', JSON.stringify(saved));
console.log('errors', errors.length, JSON.stringify(errors.slice(0, 20), null, 1));
await browser.close();
