// DEV: the market stalls alone, as the game bakes them (client/three-stalls.html), beside their drawing.
//   node e2e/tools/stall-alone.mjs <port> <outDir> <tag> [--only=id,id] [--yaws=35,145,215,325] [--ref=<folder with kraam-<id>.png>] [--snow] [--size=420]
//   node e2e/tools/stall-alone.mjs <port> --hidden     measures which triangles no camera sees and writes client/src/three/square/stallHidden.json
// Start your own dev server first (npx vite --port <port> in client/). One headless browser, GPU (d3d11); it closes itself.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/')('playwright');
const rest = process.argv.slice(2);
const [port, out, tag] = rest.filter((a) => !a.startsWith('--'));
const flag = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 500, height: 500 } });
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.goto(`http://localhost:${port}/three-stalls.html`);
  await page.waitForFunction(() => document.title === 'stalls-ready', null, { timeout: 120_000 });
  const only = flag('only', '').split(',').filter(Boolean);
  const ids = (await page.evaluate(() => window.__stalls.ids)).filter((i) => !only.length || only.includes(i));
  if (rest.includes('--hidden')) {
    const file = `${root}/client/src/three/square/stallHidden.json`;
    const all = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const id of ids) {
      all[id] = await page.evaluate((i) => window.__stalls.seen(i), id);
      console.log(id, all[id].n, '->', [...all[id].bits].reduce((n, c) => n + [...parseInt(c, 16).toString(2)].filter((b) => b === '1').length, 0));
    }
    fs.writeFileSync(file, `{\n${Object.entries(all).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  } else {
    const size = Number(flag('size', '420'));
    const yaws = flag('yaws', '35,145,215,325').split(',').map(Number);
    const ref = flag('ref', '');
    const rows = [];
    for (const id of ids) {
      const pics = [];
      if (ref) pics.push(`data:image/png;base64,${fs.readFileSync(`${ref}/kraam-${id}.png`).toString('base64')}`);
      for (const y of yaws) pics.push(await page.evaluate((o) => window.__stalls.shot(...o), [id, y, size, size, 2.45, rest.includes('--snow')]));
      rows.push(pics.map((p, i) => `<img src="${p}" style="height:${size}px;${ref && i === 0 ? '' : `width:${size}px`}">`).join(''));
    }
    const sheet = await browser.newPage({ viewport: { width: size * yaws.length + (ref ? size * 1.5 : 0), height: 100 } });
    await sheet.setContent(`<body style="margin:0;background:#222">${rows.map((r) => `<div style="display:flex;height:${size}px">${r}</div>`).join('')}</body>`);
    await sheet.waitForTimeout(400);
    fs.mkdirSync(out, { recursive: true });
    await sheet.screenshot({ path: `${out}/alone-${tag}.png`, fullPage: true });
  }
} finally {
  await browser.close();
}
