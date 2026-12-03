// HUD CENTRE R1 (owner 3 Dec): measures every round HUD disc's glyph against its disc by PIXELS. For each disc: a shot with the glyph
// hidden vs shown gives the glyph's visible box; a shot with the disc hidden vs shown gives the disc's box. Prints dx/dy (CSS px,
// glyph centre minus disc centre) and writes crops. Usage: node e2e/tools/hudcentre.mjs <port> <outdir> [label]
// (dev server: npx vite --port <port> in client/). The 3D canvas is hidden while measuring so only the HUD differs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const port = process.argv[2] ?? '5397';
const out = process.argv[3] ?? 'test-results/hudcentre';
const label = process.argv[4] ?? 'now';
mkdirSync(out, { recursive: true });

// [name, selector of the disc element, selector (inside it) of the glyph]
const TARGETS = [
  ['menu', '#ui .hud3d-top .gm3d-btn', 'svg, img'],
  ['worlds', '#ui .hud3d-col button[aria-label^="Worlds"]', 'svg, img'],
  ['catalog', '#ui .hud3d-col button[aria-label^="Catalog"]', 'svg, img'],
  ['build', '#ui .hud3d-col button[aria-label^="Build"]', 'svg, img'],
  ['compass', '#ui .rot3d-btn', '.rot3d-needle'],
  ['guide', '#ui .g2-btn', 'svg, img'],
  ['punch', '#ui .punch-toggle3d', 'svg, img'],
  ['bag', '#ui .hotbar-bag', 'svg, img'],
  ['order', '#ui .orders-strip .orders-chip', 'img'],
];

function decode(buf) {
  return PNG.sync.read(buf);
}
function diffBox(a, b) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * 4;
      const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      if (d < 24) continue;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  return x1 < 0 ? null : { x0, y0, x1, y1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
}

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const [w, h] of [
  [360, 780],
  [412, 915],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(4000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // One open order chip (owner shot 6: the beer mug in its patience ring) built like ordersStrip.ts builds it (dev server: import the icon URL).
  await page.evaluate(async () => {
    const { materialIconUrl } = await import('/src/ui/itemIcon.ts');
    const strip = document.querySelector('#ui .orders-strip');
    const chips = strip?.querySelector('.orders-chips');
    if (!strip || !chips || chips.children.length) return;
    const b = document.createElement('button');
    b.className = 'orders-chip';
    b.dataset.state = 'waiting';
    b.style.setProperty('--p', '62');
    const img = document.createElement('img');
    img.src = materialIconUrl('root_ale');
    const track = document.createElement('span');
    track.className = 'orders-patience';
    const badge = document.createElement('span');
    badge.className = 'orders-where';
    badge.textContent = 'B';
    b.append(img, track, badge);
    chips.append(b);
    strip.hidden = false;
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${label}-${w}-hud.png` });
  // Freeze: hide the 3D canvas, flat backdrop, no animations.
  await page.addStyleTag({
    content: 'canvas{visibility:hidden!important} html,body{background:#808080!important} *{animation:none!important;transition:none!important} #ui .orders-strip[hidden]{display:flex!important} #ui .orders-where,#ui .g2-dot,#ui .btn-badge{visibility:hidden!important}',
  });
  await page.waitForTimeout(300);
  for (const [name, discSel, glyphSel] of TARGETS) {
    const handle = await page.$(discSel);
    if (!handle) {
      rows.push(`${w} ${name}: not found`);
      continue;
    }
    if (name === 'order') {
      // materialIconUrl gives a code-drawn mug until the sprite PNG has loaded: ask again now that it has (the real root ale mug).
      await page.evaluate(async () => {
        const { materialIconUrl } = await import('/src/ui/itemIcon.ts');
        const img = document.querySelector('#ui .orders-strip .orders-chip img');
        if (img) img.src = materialIconUrl('root_ale');
      });
      await page.waitForTimeout(600);
    }
    const box = await handle.boundingBox();
    if (!box || box.width === 0) {
      rows.push(`${w} ${name}: hidden`);
      continue;
    }
    const pad = 6;
    const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 };
    const shot = async () => decode(await page.screenshot({ clip }));
    const full = await shot();
    const glyphs = await handle.$$(glyphSel);
    const setVis = (els, v) => Promise.all(els.map((e) => e.evaluate((n, vv) => (n.style.visibility = vv), v)));
    // The glyph painted pure white (outline included), so a glyph colour close to its plate still counts as glyph.
    const setLit = (els, on) => Promise.all(els.map((e) => e.evaluate((n, o) => (n.style.filter = o ? 'brightness(0) invert(1)' : ''), on)));
    await setLit(glyphs, true);
    const lit = await shot();
    await setLit(glyphs, false);
    await setVis(glyphs, 'hidden');
    const noGlyph = await shot();
    await setVis(glyphs, '');
    await handle.evaluate((n) => (n.style.visibility = 'hidden'));
    const none = await shot();
    await handle.evaluate((n) => (n.style.visibility = ''));
    const g = diffBox(lit, noGlyph);
    const d = diffBox(noGlyph, none);
    writeFileSync(`${out}/${label}-${w}-${name}.png`, PNG.sync.write(full));
    if (!g || !d) {
      rows.push(`${w} ${name}: glyph ${g ? 'ok' : 'none'} disc ${d ? 'ok' : 'none'}`);
      continue;
    }
    const dx = (g.cx - d.cx) / 2;
    const dy = (g.cy - d.cy) / 2;
    rows.push(
      `${w} ${name}: dx ${dx.toFixed(1)} dy ${dy.toFixed(1)} px  (glyph ${((g.x1 - g.x0 + 1) / 2).toFixed(0)}x${((g.y1 - g.y0 + 1) / 2).toFixed(0)}, disc ${((d.x1 - d.x0 + 1) / 2).toFixed(0)}x${((d.y1 - d.y0 + 1) / 2).toFixed(0)}, el ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)})`,
    );
  }
  await ctx.close();
}
await browser.close();
console.log(rows.join('\n'));
