// CLOTHES BEFORE AND AFTER: a row per piece on a plain doll: old | new (four sides) | a close-up | phone size, all with the same camera and light.
//   node tools/cloth-sheet.mjs <slot>:<id>[@shirt[@legs]] ... [--old=<commit>|none] [--views=25,115,205,295] [--pose=stand|walk|sit] [--out=<png>]
//   slot = top bottoms hat outer back hand face shoesStyle; more pieces on one doll: hat:jester_cap+top:motley_doublet
import sharp from 'sharp';
import { oldTree, outFile, png, readArgs, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['old', 'views', 'pose', 'out', 'size']);
const views = String(flags.views ?? '25,115,205,295').split(',').map(Number);
/** What the camera looks at close by, per slot: span and middle in units. */
const CLOSE = { top: [0.85, 0.62], bottoms: [0.75, 0.36], hat: [1.15, 1.15], outer: [1.1, 0.7], back: [1.7, 0.9], hand: [1.35, 0.6], face: [0.72, 1.1], shoesStyle: [0.6, 0.2] };
const S = Number(flags.size ?? 300);
const jobs = names.map((n) => {
  const [ids, shirt, legs] = n.split('@');
  const wear = Object.fromEntries(ids.split('+').map((q) => q.split(':')));
  return { n: ids, slot: ids.split(':')[0], o: { wear, shirt: shirt || 'slate', legs: legs || 'dusk', skin: 'skin', pose: flags.pose ?? 'stand' } };
});
await run(async () => {
  const shots = async (page) => {
    const out = [];
    for (const { o, slot } of jobs) {
      const wide = slot === 'back' ? 2.3 : slot === 'hat' ? 2.1 : 1.75;
      const mid = slot === 'hat' ? 0.88 : 0.72;
      const row = [];
      for (const yaw of views) row.push(await page.call('dollShot', { ...o, yaw, w: S, h: S, span: wide, mid }));
      const [span, m] = CLOSE[slot];
      row.push(await page.call('dollShot', { ...o, yaw: slot === 'back' ? 160 : 25, w: S, h: S, span, mid: m }));
      // a doll on a phone: 57 css px a unit, a screen of 2 px per css px
      row.push(await page.call('dollShot', { ...o, yaw: 25, pitch: 30, w: 200, h: 200, span: 200 / 114, mid: 0.72 }));
      out.push(row.map(png));
    }
    return out;
  };
  const now = await shotsPage();
  const fresh = await shots(now);
  if (now.errors.length) console.log('page errors:', now.errors.slice(0, 3));
  const old = flags.old === 'none' ? null : await shots(await shotsPage(oldTree(flags.old ?? '9162181a1')));
  const bits = [];
  const N = views.length;
  const row = (r, x0, y0) => r.forEach((b, i) => bits.push({ input: b, left: x0 + i * S, top: y0 + (i > N ? (S - 200) / 2 : 0) }));
  const w = (N + 1) * S + 200;
  jobs.forEach(({ n }, k) => {
    const y = k * (S * (old ? 2 : 1) + 4);
    if (old) row(old[k], 0, y);
    row(fresh[k], 0, y + (old ? S : 0));
    bits.push({ input: Buffer.from(`<svg width="${w}" height="20"><text x="6" y="15" font-family="Arial" font-size="14" fill="#333">${n.replaceAll('&', '')}</text></svg>`), left: 0, top: y });
  });
  const f = outFile(flags, 'cloth-sheet.png');
  await sharp({ create: { width: w, height: jobs.length * (S * (old ? 2 : 1) + 4), channels: 3, background: '#dedede' } }).composite(bits).png().toFile(f);
  console.log(f);
});
