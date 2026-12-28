/** Run node tools/bake-tree-skins.mjs after changing block faces or seed looks.
 * Downsample the icon bake layers to one 16-colour tile per block seed. */
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({
  root: resolve('client'), configFile: false, cacheDir: resolve('tools/out/tree-skins'),
  server: { host: '127.0.0.1', port: 5297 },
  resolve: { alias: { '@pixel-hotel/shared': resolve('shared/src/index.ts') } },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
  const page = await browser.newPage();
  await page.route('**/tree-bake.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(server.resolvedUrls.local[0] + 'tree-bake.html');
  const tiles = await page.evaluate(async root => {
    const { BLOCK_TYPES, allSeedIds, seedProduct } = await import('/@fs/' + root);
    const { onFaceSheet, faceSheet } = await import('/src/three/blocks/faceAtlas.ts');
    const { treeLayers, loadBlockTones, cueEdge } = await import('/src/three/fx/seedSkin3d.ts');
    await new Promise(onFaceSheet);
    if (!faceSheet()) throw new Error('Block face sheet unavailable');
    await loadBlockTones(BLOCK_TYPES.map(b => b.id));
    const products = new Set(allSeedIds().map(seedProduct));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const sample = layer => {
      g.drawImage(layer, 0, 0, 16, 16);
      return g.getImageData(0, 0, 16, 16).data;
    };
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const tiles = {};
    for (const { id } of BLOCK_TYPES) {
      if (!products.has(id)) continue;
      const { skin, face, cape, cue, mean, hoop } = treeLayers(id);
      const side = sample(face), top = cape && sample(cape);
      const bands = skin.hoops?.n === 1 ? [-0.2] : [-0.3, 0.12];
      tiles[id] = Array.from({ length: 256 }, (_, i) => {
        const x = (i % 16 + 0.5) / 16 - 0.5, y = 0.5 - (Math.floor(i / 16) + 0.5) / 16;
        const cap = top && y > 0.16 + 0.055 * Math.cos(15 * x);
        if (!cap && hoop && bands.some(h => Math.abs(y - h) <= (skin.hoops.w ?? 0.045) * 1.25)) return rgb(hoop);
        // round it the plain colour in light shade: half as dark (the bag seed's) made the whole crown look like coal from above
        if (cue && !cue(x, y)) return mean.map(c => Math.round(c * 0.75));
        if (skin.heart) {
          const r = Math.min(2, 4 * Math.hypot(x, y + 0.12));
          const [edge, mid, hot] = skin.heart.map(rgb);
          return mid.map((m, j) => Math.round(m + Math.abs(r - 1) * ((r < 1 ? hot : edge)[j] - m)));
        }
        const tint = rgb((cap ? skin.capeTint : skin.tint) ?? '#ffffff');
        // the raised step, plate or post: a light upper edge and a dark lower edge
        const edge = cue ? cueEdge(cue, x, y) : 0;
        return tint.map((t, j) => {
          const v = (cap ? top : side)[i * 4 + j] * t / 255;
          return Math.round(edge > 0 ? v + (255 - v) * 0.4 : edge < 0 ? v * 0.6 : v);
        });
      });
    }
    return tiles;
  }, resolve('shared/src/index.ts').replaceAll('\\', '/'));

  // Median cut, one nibble per pixel. Palettes remain local so rare colours survive.
  function pack(pixels) {
    const indices = new Uint8Array(128), palette = [];
    function split(group, depth) {
      if (!depth) {
        const index = palette.length / 3;
        for (const i of group) indices[i >> 1] |= index << ((i % 2) * 4);
        for (let k = 0; k < 3; k++) palette.push(Math.round(group.reduce((sum, i) => sum + pixels[i][k], 0) / group.length));
        return;
      }
      const spans = [0, 1, 2].map(k => {
        const values = group.map(i => pixels[i][k]);
        return Math.max(...values) - Math.min(...values);
      });
      const k = spans.indexOf(Math.max(...spans));
      group.sort((a, b) => pixels[a][k] - pixels[b][k]);
      split(group.slice(0, group.length / 2), depth - 1);
      split(group.slice(group.length / 2), depth - 1);
    }
    split([...pixels.keys()], 4);
    return Buffer.from([...palette, ...indices]).toString('base64');
  }
  const data = Object.fromEntries(Object.entries(tiles).map(([id, pixels]) => [id, pack(pixels)]));
  await writeFile('client/src/three/blocks/treeSkins.json', JSON.stringify(data, null, 2) + '\n');
  console.log(Object.keys(data).length + ' tree skins');
} finally {
  await browser?.close();
  await server.close();
}
