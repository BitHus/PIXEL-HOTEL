// Shoots maps-mock.html: node docs/art-sheets/maps-18dec/mock/shoot.mjs (playwright from the main repo node_modules)
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const req = createRequire(process.env.PW_FROM || import.meta.url);
const { chromium } = req('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '..', 'shots');
const url = pathToFileURL(path.join(here, 'maps-mock.html')).href;
const jobs = [];
for (const [w, h] of [[412, 915], [360, 780]]) {
  for (const p of ['world', 'town']) for (const o of ['A', 'B']) jobs.push([`${o}-${p}-${w}`, `opt=${o}&page=${p}`, w, h]);
  jobs.push([`B-hud-${w}`, 'opt=B&page=hud', w, h]);
  for (const p of ['out', 'in']) jobs.push([`C-${p}-${w}`, `opt=C&page=${p}`, w, h]);
}
jobs.push(['A-pc-1280', 'opt=A&pc=1', 1280, 800]);
const b = await chromium.launch();
for (const [name, qs, w, h] of jobs) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on('pageerror', e => console.log(name, 'ERR', e.message));
  await pg.goto(url + '?' + qs); await pg.waitForSelector('body[data-ready="1"]', { timeout: 5000 }); await pg.waitForTimeout(150);
  await pg.screenshot({ path: path.join(out, name + '.png') }); await pg.close(); console.log('ok', name);
}
await b.close();
