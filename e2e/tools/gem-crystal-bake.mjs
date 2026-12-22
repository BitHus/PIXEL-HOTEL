// From the project root: node e2e/tools/gem-crystal-bake.mjs [--out=dir | --live]
// GEM 22 DEC: the icons and strips in the client are now drawn by e2e/tools/gem-chunky-bake.mjs (outlined vector facets). Do NOT run this
// with --live any more (it would put the outline-less glass renders back); --out still shows the real 3D drop cuts.
// G2 (21 Dec): renders the five gem cuts with the REAL in-game layer (fx/gems3d.ts GemLayer: the same geometry, the inner back-face
// layer and the shared fake-glass material as the drops on the ground), so the HUD pill, prices, catalog and the drops are ONE gem.
//   gem-crystal-<1|5|10|50|100>.png  64 px icon per cut (pill, prices: only the 1; flights and the pill moment: the rest)
//   gem-spin-<1|5|10|50|100>.png     a 12-frame turn strip, 12 x 64 px wide, for the pill's 240 ms spin (CSS steps(12); G4 wires it)
// Only --live writes to the client (icons into client/src/assets/ui/icons, strips into client/src/assets/ui/gems).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServer } from 'vite';
const { chromium } = createRequire(resolve('e2e/package.json'))('playwright');
const live = process.argv.includes('--live');
const out = live ? 'client/src/assets/ui/icons'
  : process.argv.find(a => a.startsWith('--out='))?.slice(6) || 'art-src/ui-icons/gem-crystal';
const stripOut = live ? 'client/src/assets/ui/gems' : out;

// This function runs inside the local browser. Render here only, never per HUD frame.
function bake(T, GemLayer, gemShapeGlint, cameraOffset, yaw, pitch, fitSquare) {
  const SIZE = 64, FRAMES = 12;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE * 4, SIZE * 4, false);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const off = cameraOffset(yaw, 20, pitch);
  camera.position.set(off.x, off.y, off.z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const view = camera.position.clone().normalize();
  const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const key = new T.DirectionalLight('#fff4e4', 4.6);
  key.position.copy(right).multiplyScalar(-2).addScaledVector(new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), -0.4).setY(3);
  scene.add(new T.HemisphereLight('#fff4e4', '#e2dad2', 2), key, key.target);
  const OUTLINE = '#3e2731'; // Endesga 'outline' (dark warm), 1 px round the silhouette so it holds on cream and on night
  const rad = Math.PI / 180;
  // The familiar turn / tilt / roll per cut (GS2), the 50 and 100 set for the G2 shapes: the double point upright, the crown tipped
  // toward the camera so its five points and the bowl show.
  const CUTS = [[1, 11, 4, 0], [5, 14, -8, 22], [10, 15, 4, -8], [50, 12, 2, 0], [100, 9, 16, 0]];
  const orientOf = (turn, tilt, roll, spin) => new T.Matrix4().makeRotationAxis(view, roll * rad)
    .multiply(new T.Matrix4().makeRotationAxis(right, -tilt * rad))
    .multiply(new T.Matrix4().makeRotationY(yaw + (turn + spin) * rad));

  // A 4x render halved twice (smooth), then the outline: the dilated alpha in OUTLINE under the gem.
  function finish(src) {
    let image = src;
    for (const size of [SIZE * 2, SIZE]) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, size, size);
      image = c;
    }
    const sil = document.createElement('canvas');
    sil.width = sil.height = SIZE;
    const s = sil.getContext('2d');
    s.drawImage(image, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = OUTLINE;
    s.fillRect(0, 0, SIZE, SIZE);
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const ctx = c.getContext('2d');
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(sil, dx, dy);
    ctx.drawImage(image, 0, 0);
    return c;
  }

  const icons = {}, strips = {};
  const M = new T.Matrix4();
  for (const [d, turn, tilt, roll] of CUTS) {
    const holder = new T.Group();
    holder.matrixAutoUpdate = false;
    const layer = new GemLayer(holder, 1);
    layer.forceLow = false;
    layer.begin();
    layer.gem(d, 0, 0, 0, 0);
    layer.end(0); // clock 0, phase 0: the sweep band sits off the stone
    const front = layer.group.getObjectByName('gem' + d);
    front.getMatrixAt(0, M);
    const glint = gemShapeGlint(d, undefined, 1.9);
    glint.matrixAutoUpdate = false;
    glint.matrix.copy(M);
    glint.renderOrder = 3;
    glint.material.transparent = true;
    glint.material.opacity = 0.95;
    holder.add(glint);
    scene.add(holder);
    const pointsAt = (spin) => {
      holder.matrix.copy(orientOf(turn, tilt, roll, spin));
      holder.updateMatrixWorld(true);
      const pts = [];
      const p = front.geometry.attributes.position;
      const W = new T.Matrix4().multiplyMatrices(holder.matrixWorld, M);
      for (let i = 0; i < p.count; i++) pts.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(W).applyMatrix4(camera.matrixWorldInverse));
      return pts;
    };
    const frame = (pts, pad) => {
      const { cx, cy, half } = fitSquare(pts, pad);
      Object.assign(camera, { left: cx - half, right: cx + half, top: cy + half, bottom: cy - half });
      camera.updateProjectionMatrix();
    };
    // the still icon: framed tight, with the table glint
    frame(pointsAt(0), 1 / 0.9 - 1);
    renderer.render(scene, camera);
    icons[d] = finish(renderer.domElement).toDataURL('image/png');
    // the turn strip: one square for all frames (the stone never jumps), no glint (it would not turn with the facets)
    glint.visible = false;
    const all = [];
    for (let k = 0; k < FRAMES; k++) all.push(...pointsAt((k * 360) / FRAMES));
    frame(all, 1 / 0.9 - 1);
    const strip = document.createElement('canvas');
    strip.width = SIZE * FRAMES;
    strip.height = SIZE;
    const sctx = strip.getContext('2d');
    for (let k = 0; k < FRAMES; k++) {
      holder.matrix.copy(orientOf(turn, tilt, roll, (k * 360) / FRAMES));
      holder.updateMatrixWorld(true);
      renderer.render(scene, camera);
      sctx.drawImage(finish(renderer.domElement), k * SIZE, 0);
    }
    strips[d] = strip.toDataURL('image/png');
    scene.remove(holder);
    glint.geometry.dispose();
    glint.material.dispose();
    layer.dispose();
  }
  renderer.dispose();
  return { icons, strips };
}

const entry = resolve('client/crystals.js').replaceAll('\\', '/');
const server = await createServer({
  cacheDir:resolve(process.env.VITE_GEM_CACHE || 'node_modules/.vite-gem-crystal'), root:resolve('client'), configFile:false, publicDir:false,
  server:{host:'127.0.0.1', port:5395}, plugins:[{
    name:'gem-crystals', enforce:'pre',
    resolveId(id) { if (id === '/crystals.js') return entry; },
    load(id) {
      if (id !== entry) return;
      return `
        import * as T from 'three';
        import { GemLayer } from './src/three/fx/gems3d.ts';
        import { gemShapeGlint } from './src/three/fx/gemShapes.ts';
        import { cameraOffset, ISO_YAW0, ISO_PITCH } from './src/three/core/isoCamera.ts';
        import { fitSquare } from './src/three/thumbs/thumbCache.ts';
        export default (${bake})(T, GemLayer, gemShapeGlint, cameraOffset, ISO_YAW0, ISO_PITCH, fitSquare);
      `;
    }
  }]
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage();
  page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
  const url = server.resolvedUrls.local[0];
  await page.route(url, route => route.fulfill({ contentType:'text/html', body:'<!doctype html>' }));
  await page.goto(url);
  const { icons, strips } = await page.evaluate(async () => (await import('/crystals.js')).default);
  mkdirSync(out, { recursive:true });
  mkdirSync(stripOut, { recursive:true });
  const png = data => Buffer.from(data.split(',')[1], 'base64');
  for (const [d, data] of Object.entries(icons)) writeFileSync(resolve(out, 'gem-crystal-' + d + '.png'), png(data));
  for (const [d, data] of Object.entries(strips)) writeFileSync(resolve(stripOut, 'gem-spin-' + d + '.png'), png(data));
  console.log(Object.keys(icons).length, 'gem icons into', out, '+', Object.keys(strips).length, 'turn strips into', stripOut);
} finally {
  await browser?.close();
  await server.close();
}
