// Puts frames of e2e/tools/fishfilm-25dec.mjs in one picture. node e2e/tools/fishsheet-25dec.mjs <out.png> <cellWidth> <columns> <file|label=file> ...
import sharp from 'sharp';
const [out, cw, cols, ...files] = process.argv.slice(2);
const w = Number(cw), n = Number(cols);
const cells = await Promise.all(files.map(async (a) => {
  const [label, file] = a.includes('=') ? a.split('=') : ['', a];
  const { data, info } = await sharp(file).resize({ width: w }).png().toBuffer({ resolveWithObject: true });
  return { label, data, h: info.height };
}));
const h = Math.max(...cells.map((c) => c.h)), top = cells.some((c) => c.label) ? 26 : 0;
const rows = Math.ceil(cells.length / n);
await sharp({ create: { width: n * (w + 6), height: rows * (h + top + 6), channels: 3, background: '#ffffff' } })
  .composite(cells.flatMap((c, i) => {
    const left = (i % n) * (w + 6), y = Math.floor(i / n) * (h + top + 6);
    return [{ input: c.data, left, top: y + top }, ...(c.label ? [{ input: Buffer.from(`<svg width="${w}" height="${top}"><text x="4" y="18" font-family="Arial" font-size="15" font-weight="700" fill="#181425">${c.label}</text></svg>`), left, top: y }] : [])];
  })).png().toFile(out);
