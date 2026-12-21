// Set pieces art pass (22 Dec): the 15 wearable set pieces on the doll (front + back, the play camera) with their baked icons.
//   node e2e/tools/set-art-22dec.mjs <port> [out.png] [--sil] [--ids=a,b] [--dturn=rad] [--zoom=n]
// Needs `npx vite --port <port>` in client/ (three-avatars.html) and, for the icon rows, a bake first:
//   node e2e/tools/icon-bake.mjs --live --set=clothes --ids=<ids> <port>
// ONE headless browser with the GPU (--use-angle=d3d11); it closes itself.
import fs from 'fs';
import sharp from 'sharp';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) ?? '').slice(k.length + 3);
const [port = '5461', out = 'docs/art-sheets/set-art-22dec/set-pieces-on-doll.png'] = args.filter((a) => !a.startsWith('--'));
const sil = args.includes('--sil');
const ROWS = opt('ids')
  ? [opt('ids').split(',')]
  : [
      ['mooring_net', 'oilskin_slicker', 'wader_boots', 'lanternfish_hood', 'pearlscale_mantle'],
      ['grit_kerchief', 'candle_brim_helm', 'ore_sling_pack', 'geode_pauldrons', 'starseam_lantern'],
      ['tallow_lantern', 'wardens_cowl', 'ashcloth_wraps', 'hollow_mask', 'vigil_cloak'],
    ];
const zoom = Number(opt('zoom') || 150);
const W = 2150;
const H = 400;
const ICON = 76;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const parts = [];
let y = 0;
for (const ids of ROWS) {
  // the row runs along the camera's right vector (yaw 45): centre the view on the middle of the pieces, the plain doll off to the left
  const mid = ((ids.length * 84 + 38 + 84) / 2 / 32) * Math.SQRT1_2;
  const q = `rows=ids&ids=${ids.join(',')}&cx=${mid.toFixed(2)}&cz=${(-mid + 0.35).toFixed(2)}&zoom=${zoom}${sil ? '&sil=1' : ''}${opt('dturn') ? `&dturn=${opt('dturn')}` : ''}`;
  await page.goto(`http://localhost:${port}/three-avatars.html?${q}`, { timeout: 240000 });
  await page.waitForTimeout(4500);
  parts.push({ input: await page.screenshot(), left: 0, top: y });
  y += H;
  if (sil) continue;
  // the icon strip: the 128 px bake on the dark bag slot and on the cream card
  const step = (84 / 32) * zoom;
  const x0 = W / 2 - ((ids.length * 84 + 38 + 84) / 2 / 32) * zoom + step;
  for (const [i, id] of ids.entries()) {
    const f = `art-src/ui-icons/charms-r1/sprites__icons__${id}-128.png`;
    if (!fs.existsSync(f)) continue;
    const icon = await sharp(f).resize(ICON - 8, ICON - 8).toBuffer();
    for (const [k, bg] of ['#181425', '#ead4aa'].entries()) {
      const left = Math.round(x0 + i * step - 40 + k * (ICON + 8));
      parts.push({ input: { create: { width: ICON, height: ICON, channels: 4, background: bg } }, left, top: y + 7 });
      parts.push({ input: icon, left: left + 4, top: y + 11 });
    }
  }
  y += ICON + 14;
}
await browser.close();
fs.mkdirSync(out.replace(/[\\/][^\\/]*$/, ''), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 4, background: '#3a2a3a' } }).composite(parts).png().toFile(out);
console.log('sheet', out, errors.length ? `page errors: ${errors.slice(0, 3).join(' | ')}` : 'no page errors');
