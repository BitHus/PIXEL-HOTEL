// ICON CHARMS R1 bake: renders the charm list (client/three-icons.html, fx/iconCharms3d.ts + iconBakeList.ts + iconBake.ts).
// Usage: node e2e/tools/icon-bake.mjs [--live] [--only=<substring>] [port]   (needs `npx vite --port <port>` in client/; default 5394)
//   always: art-src/ui-icons/charms-r1/<out path with / -> __>-<size>.png (the shipped size + 128)
//   --live: also the game files client/src/assets/<out> (old ones copied once to art-src/ui-icons/old/charms-r1/ first)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const live = args.includes('--live');
const only = (args.find((a) => a.startsWith('--only=')) ?? '').slice(7);
const set = (args.find((a) => a.startsWith('--set=')) ?? '').slice(6); // --set=beer: the beer variants (art-src only); --set=drink: only the drink icons
const ids = (args.find((a) => a.startsWith('--ids=')) ?? '').slice(6); // ICONS R12: --set=furnall --ids=a,b bakes only those types
const [port = '5394'] = args.filter((a) => !a.startsWith('--'));
const DIR = 'art-src/ui-icons/charms-r1';
const OLD = 'art-src/ui-icons/old/charms-r1';
const ASSETS = 'client/src/assets';
fs.mkdirSync(DIR, { recursive: true });
// PB_GPU=1: render on the GPU (lighter on a busy PC)
const browser = await chromium.launch({ args: process.env.PB_GPU ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${port}/three-icons.html?${only ? `only=${encodeURIComponent(only)}&` : ''}${set ? `set=${set}` : ''}${ids ? `&ids=${ids}` : ''}`);
await page.waitForFunction(() => globalThis.__icons, null, { timeout: 180000 });
const icons = await page.evaluate(() => globalThis.__icons);
await browser.close();
if (errors.length) console.log('page errors', errors.slice(0, 3).join(' | '));
const save = (f, url) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
let n = 0;
for (const [out, bySize] of Object.entries(icons)) {
  const flat = out.replace(/\//g, '__').replace(/\.png$/, '');
  for (const [s, url] of Object.entries(bySize)) save(`${DIR}/${flat}-${s}.png`, url);
  if (live) {
    const dest = path.join(ASSETS, out);
    const keep = path.join(OLD, out);
    // only the COMMITTED picture is the 'old' one: a file this session already baked (untracked or changed) is not backed up
    const committed = (() => { try { execFileSync('git', ['diff', '--quiet', 'HEAD', '--', dest]); execFileSync('git', ['ls-files', '--error-unmatch', dest], { stdio: 'pipe' }); return true; } catch { return false; } })();
    if (fs.existsSync(dest) && !fs.existsSync(keep) && committed) {
      fs.mkdirSync(path.dirname(keep), { recursive: true });
      fs.copyFileSync(dest, keep);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const shipped = Object.keys(bySize).map(Number).filter((s) => s !== 128)[0] ?? 128;
    save(dest, bySize[shipped]);
  }
  n++;
}
// Tools and clothes are shipped as real pixels (24 Dec): turn what was just written into pixel pictures again.
if (live) {
  const pixel = new Set(fs.readFileSync('art-src/ui-icons/gear-24dec/ids.txt', 'utf8').split(/\s+/));
  const redo = Object.keys(icons).map((o) => /^sprites\/icons\/(\w+)\.png$/.exec(o)?.[1]).filter((i) => i && pixel.has(i));
  if (redo.length) execFileSync('python', ['art-src/ui-icons/gear-24dec/build.py', ...redo]);
  // ...and every other item picture too (24 Dec, owner: the whole bag is one pixel style); pixel ones are left alone.
  const rest = Object.keys(icons).map((o) => /^sprites\/icons\/(\w+)\.png$/.exec(o)?.[1]).filter((i) => i && !pixel.has(i));
  if (rest.length) execFileSync('python', ['art-src/ui-icons/pixel-24dec/build.py', ...rest]);
  // The four tavern stations are drawn on the grid (25 Dec): put the drawing back over the bake.
  if (rest.some((i) => ['keg_rack', 'brewing_barrel', 'stove', 'bar'].includes(i))) execFileSync('python', ['art-src/ui-icons/stations-25dec/build.py']);
  if (rest.some((i) => ['straw_bale', 'stair_runner'].includes(i))) execFileSync('python', ['art-src/ui-icons/shop-25dec/build.py']);
  // Menu, button, tab and skill pictures are pixel art (26 Dec): put them back over any smooth bake.
  if (Object.keys(icons).some((o) => !o.startsWith('sprites/icons/'))) execFileSync('python', ['art-src/ui-icons/knoppen-26dec/build.py']);
}
console.log(`${n} icons baked${live ? ' and shipped' : ''} -> ${DIR}`);
