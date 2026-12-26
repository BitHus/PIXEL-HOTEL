// THE START PICTURE (26 Dec): photographs the live title scene for the picture inside three.html (client/startPicture.ts). Run it again whenever
// the title's scene, logo or camera changes: node tools/title-poster.mjs <address of a dev server>   (npm run dev; default http://localhost:5173)
// Writes client/src/assets/title: poster_stage.webp (phone: logo, dolls and stage on a clear ground; the sky is title_night.webp),
// poster_wide*.webp (wide screens, by month; _small = inside the page, the sharp one is a file that takes over), poster.json (their places in the title's world units).
import { statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.argv[2] ?? 'http://localhost:5173';
const OUT = resolve('client/src/assets/title');
const round = (n) => Math.round(n * 1e4) / 1e4;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });

/** One photo: the screen it is framed for, and the frame round it in CSS px of that screen (it may reach outside it). */
async function shoot({ w, h, month, frame, scale }) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.addInitScript((m) => {
    Date.prototype.getMonth = () => m;
    // The loop stops after its first frame: the pose the title fades in with.
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.titlePoster ? 0 : raf(f));
  }, month);
  await page.goto(`${BASE}/three.html?poster`);
  await page.waitForFunction(() => window.titlePoster, null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  const url = await page.evaluate(({ w, h, frame, scale }) => {
    const { scene, camera, renderer, logo } = window.titlePoster;
    logo.update(0);
    // Falling snow and embers move: not in the picture (their points are the only see-through ones).
    scene.traverse((o) => { if (o.isPoints && o.material.transparent) o.visible = false; });
    renderer.setPixelRatio(1);
    renderer.setSize(frame.w * scale, frame.h * scale);
    camera.setViewOffset(w, h, frame.x, frame.y, frame.w, frame.h);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }, { w, h, frame, scale });
  await page.close();
  return Buffer.from(url.split(',')[1], 'base64');
}

const SCALE = 3;
// Phone: 360 x 780, 75 px a unit; the anchor is the content's middle (50%, 45%).
{
  const frame = { x: -30, y: 0, w: 420, h: 780 };
  const png = await shoot({ w: 360, h: 780, month: 6, frame, scale: SCALE });
  const { data, info } = await sharp(png).trim({ background: '#00000000', threshold: 2 }).png().toBuffer({ resolveWithObject: true });
  const u = 75;
  const left = frame.x - info.trimOffsetLeft / SCALE;
  const top = frame.y - info.trimOffsetTop / SCALE;
  const stage = { x: round((left - 180) / u), y: round((top - 351) / u), w: round(info.width / SCALE / u), h: round(info.height / SCALE / u) };
  await sharp(data).resize({ width: Math.round(stage.w * 118) }).webp({ quality: 42, alphaQuality: 40, effort: 6, smartSubsample: true }).toFile(resolve(OUT, 'poster_stage.webp'));
  // Wide: 1280 x 720, 720 / 5.6 px a unit; the anchor is the middle. Wider and taller than any normal window.
  const U = 720 / 5.6;
  const f = { x: -210, y: -135, w: 1700, h: 990 };
  for (const [name, month] of [['poster_wide', 6], ['poster_wide_snow', 0]]) {
    const wide = await shoot({ w: 1280, h: 720, month, frame: f, scale: 1 });
    const flat = await sharp(wide).flatten({ background: '#141a33' }).png().toBuffer();
    await sharp(flat).webp({ quality: 60, effort: 6, smartSubsample: true }).toFile(resolve(OUT, `${name}.webp`)); // a file of its own
    await sharp(flat).resize({ width: 480 }).webp({ quality: 30, effort: 6, smartSubsample: true }).toFile(resolve(OUT, `${name}_small.webp`)); // inside the page
  }
  const wide = { x: round((f.x - 640) / U), y: round((f.y - 360) / U), w: round(f.w / U), h: round(f.h / U) };
  // The logo's foot (title3d.ts placeButtons): WIDE.logoX / logoY less half the logo, from the middle of the picture.
  writeFileSync(resolve(OUT, 'poster.json'), `${JSON.stringify({ stage, wide, wideLogo: { x: -2.3, y: -0.36 } })}\n`);
}
await browser.close();
for (const n of ['poster_stage', 'poster_wide', 'poster_wide_small', 'poster_wide_snow', 'poster_wide_snow_small']) console.log(n, await sharp(resolve(OUT, `${n}.webp`)).metadata().then((m) => `${m.width}x${m.height}`), statSync(resolve(OUT, `${n}.webp`)).size);
