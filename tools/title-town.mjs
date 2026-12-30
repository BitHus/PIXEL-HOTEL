// THE TOWN BEHIND THE TITLE (30 Dec): photographs the castle square in the running game, on an evening in summer and in snow, for the title and the
// start picture (client/three.html #boot-splash, .title3d). Run it again whenever the square or the castle changes, then look at the title:
//   node tools/title-town.mjs <address of a dev server>   (npm run dev; default http://localhost:5173)
// Writes client/src/assets/title: town_tall*.webp (phone, inside the page, so tiny) and town_wide*.webp (wide screens, a file); _snow = December to February.
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.argv[2] ?? 'http://localhost:5173';
const OUT = resolve('client/src/assets/title');
/** p = the camera, t = what it looks at, f = its angle, hz = where the sky ends; max = the heaviest file, bytes; width = of the file. */
const SHOTS = [
  { name: 'town_tall', w: 720, h: 1560, p: [25, 7.6, 34], t: [25, 4.6, 0], f: 50, hz: 0.45, width: 250, max: 5650 },
  { name: 'town_wide', w: 1600, h: 900, p: [24, 6.6, 30.5], t: [21.6, 3.6, 0], f: 42, hz: 0.4, width: 1200, max: 31500 },
];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const [season, date] of [['', '2027-06-20T10:00:00Z'], ['_snow', '2027-01-20T10:00:00Z']]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await page.addInitScript((d) => {
    const Real = Date;
    const shift = Real.parse(d) - Real.now();
    window.Date = class extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); }
      static now() { return Real.now() + shift; }
    };
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  }, date);
  await page.goto(`${BASE}/three.html?e2e&notitle&stage=0&hour=21&weather=clear&quality=high`);
  await page.getByLabel('Display name').fill('Robin', { timeout: 120_000 }); // the character maker of a new player
  for (const t of ['Next: your room', 'Open my tavern']) {
    await page.waitForTimeout(900);
    if (await page.getByText(t).count()) await page.getByText(t).first().click();
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern'));
  await page.waitForTimeout(11_000); // the castle and the stalls come in as files
  for (const s of SHOTS) {
    const url = await page.evaluate(async (s) => {
      const T = await import('/@id/three');
      const { scene, renderer } = window.__ph3d.stage;
      const cam = new T.PerspectiveCamera(s.f, s.w / s.h, 0.1, 200);
      cam.position.set(...s.p);
      cam.lookAt(...s.t);
      cam.updateMatrixWorld(true);
      // The game hides what its own camera does not see; the player and the marks do not belong in the picture.
      scene.traverse((o) => { if (/castle|quad|town|north|hotel|house/i.test(o.name) && !/twin|foot|stand-in|far-off|low|ver/i.test(o.name)) o.visible = true; });
      scene.traverse((o) => { if (/near-cue|gemRings|gemSpots|particles/.test(o.name)) o.visible = false; });
      window.__ph3d.me.c.root.visible = false;
      const sky = Object.assign(document.createElement('canvas'), { width: 8, height: s.h });
      const g = sky.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, s.h * s.hz);
      grad.addColorStop(0, '#0d1230');
      grad.addColorStop(0.6, '#25306a');
      grad.addColorStop(1, '#5a4a86');
      g.fillStyle = grad;
      g.fillRect(0, 0, 8, s.h);
      const tex = new T.CanvasTexture(sky);
      tex.colorSpace = T.SRGBColorSpace;
      scene.background = tex;
      renderer.setPixelRatio(1);
      renderer.setSize(s.w, s.h, false);
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
      return renderer.domElement.toDataURL('image/png');
    }, s);
    // A little darker and softer than the game: the logo, the dolls and Play stand in front of it.
    const png = await sharp(Buffer.from(url.split(',')[1], 'base64')).resize({ width: s.width }).modulate({ brightness: 0.8 }).blur(s.width > 1000 ? 1 : 0.5).png().toBuffer();
    const file = resolve(OUT, `${s.name}${season}.webp`);
    for (let quality = 70; quality >= 10; quality -= 4) {
      await sharp(png).webp({ quality, effort: 6, smartSubsample: true }).toFile(file);
      if (statSync(file).size <= s.max) { console.log(s.name + season, 'quality', quality, statSync(file).size); break; }
    }
  }
  await page.close();
}
await browser.close();
