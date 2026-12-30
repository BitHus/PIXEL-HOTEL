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
/** `spot`: where on the castle square the doll, the cask and the lantern of the title stand. `K`: one unit of the town in units of the title (the
 *  dolls stand a good deal nearer than the houses); on the tall phone farther off, so that the castle stands under the logo. */
/** The title's own cameras (title3d.ts fit(): WIDE, TALL_TILT) at 360 x 780 and 1280 x 720, so the cobbles run on under the feet: x, y = what it
 *  looks at, d = how far off, tilt = how much higher it stands. hz = where the sky ends; width, max = of the file, pixels and bytes. */
const FOV = 38;
const SHOTS = [
  { name: 'town_tall', spot: [25, 23], K: 0.65, w: 720, h: 1560, x: 0, y: 1.78, d: 15.1, tilt: 0.09, hz: 0.4, width: 250, max: 7000 },
  { name: 'town_wide', spot: [25, 13], K: 0.9, w: 1600, h: 900, x: -2.25, y: 1.74, d: 8.14, tilt: 0.075, hz: 0.4, width: 1200, max: 31500 },
];
/** Left out: the fountain above its basin (middle and radius on the square; the statue stood on their heads) and all that stands between the
 *  camera and the dolls; the paving stays. */
const FOUNTAIN = [25, 18, 3.9];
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
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {}); // the castle and the stalls come in as files
  await page.waitForFunction(() => { let n = 0; window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'castle-small') n++; }); return n > 0; }, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(12_000);
  for (const s of SHOTS) {
    const url = await page.evaluate(async ({ s, fov, fountain: [fx, fz, fr] }) => {
      const T = await import('/@id/three');
      const { scene, renderer } = window.__ph3d.stage;
      const { spot, K } = s;
      const front = spot[1] + 1.6 / K;
      const cam = new T.PerspectiveCamera(fov, s.w / s.h, 1, 200);
      cam.position.set(spot[0] + s.x / K, (s.y + s.d * s.tilt) / K, spot[1] + s.d / K);
      cam.lookAt(spot[0] + s.x / K, s.y / K, spot[1]);
      cam.updateMatrixWorld(true);
      // The game hides what its own camera does not see; the player and the marks do not belong in the picture.
      scene.traverse((o) => { if (/castle|quad|town|north|hotel|house/i.test(o.name) && !/twin|foot|stand-in|far-off|low|ver/i.test(o.name)) o.visible = true; });
      scene.traverse((o) => { if (/near-cue|gemRings|gemSpots|particles|contactShadow|town-doll-shadows|-small$|-foot$/.test(o.name)) o.visible = false; });
      window.__ph3d.me.c.root.visible = false;
      // The deep blue of the game's summer night swallows the colours behind the bright title: its lights go halfway to white.
      const white = new T.Color('#ffffff');
      const lights = [];
      scene.traverse((o) => { if (o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight) { lights.push([o.color, o.color.clone()]); o.color.lerp(white, 0.5); } });
      const v = new T.Vector3();
      const was = []; // each picture leaves out its own part
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        if (!o.geometry.attributes.position) return;
        if (o.isInstancedMesh || o.isSkinnedMesh) {
          if (o.isSkinnedMesh && (o.getWorldPosition(v).z > front || Math.hypot(v.x - spot[0], v.z - spot[1]) < 7)) { // nobody else beside the dolls
            was.push([o, o.geometry]); o.visible = false; }
          return;
        }
        const pos = o.geometry.attributes.position;
        const index = o.geometry.index;
        const n = index ? index.count : pos.count;
        const keep = [];
        let cut = false;
        const glow = [o.material].flat().some((m) => m.isMeshBasicMaterial && m.transparent); // the light of a lantern that is left out goes too, although it lies flat
        for (let i = 0; i < n; i += 3) {
          const tri = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
          v.set(0, 0, 0);
          let top = -Infinity;
          for (const k of tri) {
            const q = new T.Vector3().fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld);
            v.addScaledVector(q, 1 / 3);
            top = Math.max(top, q.y);
          }
          if ((v.z > front && (glow || top > 0.05)) || (top > 0.55 && Math.hypot(v.x - fx, v.z - fz) < fr)) cut = true;
          else keep.push(...tri);
        }
        if (cut) {
          was.push([o, o.geometry]);
          o.geometry = o.geometry.clone();
          o.geometry.setIndex(keep);
        }
      });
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
      const png = renderer.domElement.toDataURL('image/png');
      for (const [c, old] of lights) c.copy(old);
      for (const [o, g] of was) { o.geometry = g; o.visible = true; }
      return png;
    }, { s, fov: FOV, fountain: FOUNTAIN });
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
