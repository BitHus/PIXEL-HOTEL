// Pictures side by side with their names: node e2e/tools/contact.mjs <out> <cols> <width of one> <file...>
import path from 'node:path';
import sharp from 'sharp';
const [out, cols, w, ...files] = process.argv.slice(2);
const [W, n] = [Number(w), Number(cols)];
const tiles = await Promise.all(files.map(async (f) => ({ b: await sharp(f).resize(W).png().toBuffer({ resolveWithObject: true }), t: f.split(/[\\/]/).slice(-3).join('/').replace('.png', '') })));
const H = Math.max(...tiles.map((t) => t.b.info.height)) + 20;
await sharp({ create: { width: n * (W + 4), height: Math.ceil(tiles.length / n) * H, channels: 3, background: '#fff' } }).composite(tiles.flatMap((t, i) => {
  const [left, top] = [(i % n) * (W + 4), Math.floor(i / n) * H];
  return [{ input: t.b.data, left, top: top + 20 }, { input: Buffer.from(`<svg width="${W}" height="20"><text x="3" y="14" font-family="Arial" font-size="12">${t.t}</text></svg>`), left, top }];
})).png().toFile(path.resolve(out));
