// Large see-through renders of furniture models, to compare icon treatments (art-src/ui-icons/stijlproef-27dec/build.py turns them into pixels).
//   node e2e/tools/icon-styles.mjs <port> <outdir> id:turn:pitch[,id:turn:pitch]     pitch in radians; writes <id>-tex.png and <id>-plain.png
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const [port, out, list] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const asks = list.split(',').flatMap((s) => {
  const [id, turn = '-0.12', pitch = '0.5236'] = s.split(':');
  return [false, true].map((plain) => ({ id, turn: +turn, pitch: +pitch, plain, light: 1.12 }));
});
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=none`);
  const urls = await page.evaluate(async ([mod, a]) => (await import(mod)).draw(a), [`/@fs/${here}/icon-styles-page.ts`, asks]);
  urls.forEach((u, i) => fs.writeFileSync(`${out}/${asks[i].id}-${asks[i].plain ? 'plain' : 'tex'}.png`, Buffer.from(u.split(',')[1], 'base64')));
  console.log(urls.length, 'renders');
} finally {
  await browser.close();
}
