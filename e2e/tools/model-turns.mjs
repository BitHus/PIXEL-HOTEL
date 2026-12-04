// Artist: model gallery tiles at the 4 camera turns (FIXLIST S-17 / S-20). node e2e/tools/model-turns.mjs <outdir> <id,id> <zoom> <port>
import { chromium } from 'playwright';
const [out, ids, zoom, port] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 420, height: 420 } })).newPage();
for (const id of ids.split(',')) for (const t of [0, 1, 2, 3]) {
  await p.goto(`http://localhost:${port}/three-models.html?only=${id}&zoom=${zoom}&turn=${t}&night=${process.env.NIGHT ?? 0}`);
  await p.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 15000 });
  await p.waitForTimeout(500);
  if (t === 0) console.log(id, await p.locator('#count').textContent());
  await p.screenshot({ path: `${out}/${id}-t${t}.png` });
}
await b.close();
