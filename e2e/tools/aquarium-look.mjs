// DEV: the five aquariums on a bare stage with fish of the fish book in them: from four sides, from above and at night, in one picture.
// Usage: PORT=5963 OUT=<file.png> [ONE=long_tank] [T=<seconds>] node e2e/tools/aquarium-look.mjs
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963';
const [W, H] = [1800, 1500];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await page.route('**/tank-stage', (r) => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><canvas width=${W} height=${H}></canvas><script type="module" src="/src/three/models/aquariums.ts"></script>` }));
  await page.goto(`http://localhost:${PORT}/tank-stage`);
  const info = await page.evaluate(async ({ W, H, one, t }) => {
    const src = await (await fetch('/src/three/models/aquariums.ts')).text();
    const THREE = await import(src.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
    const { furnitureModel } = await import('/src/three/models.ts');
    const { loadShowpiece } = await import('/src/three/models/showpieces.ts');
    const { setupFishShowTank3d } = await import('/src/three/outdoors/fishShowTank3d.ts');
    const { AQUARIUM_IDS } = await import('/src/three/models/aquariums.ts');
    await loadShowpiece('fish_tank');
    const r = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true });
    r.setScissorTest(true);
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 2.4), sky = new THREE.HemisphereLight('#fff', '#8a8a92', 1.5);
    sun.position.set(-2, 4, 3); scene.add(sun, sky);
    const ids = one ? [one] : AQUARIUM_IDS, at = { fish_bowl: -2.35, fish_tank: -1.35, long_tank: 0.35, column_tank: 1.75, porthole_tank: 2.65 };
    const models = new Map(), items = ids.map((typeId, uid) => ({ uid, typeId }));
    for (const { uid, typeId } of items) { const m = furnitureModel(typeId, typeId === 'long_tank' ? 64 : 32, 32); m.position.x = one ? 0 : at[typeId]; scene.add(m); models.set(uid, m); }
    if (!one) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.32, 0.3), new THREE.MeshStandardMaterial({ color: '#c9a48c' })); d.position.set(-3.05, 0.66, 0); scene.add(d); }
    const rec = {}; for (const [i, id] of ['lantern_carp', 'stripe_pike', 'copper_trout', 'mudfin', 'silver_dace', 'pebble_perch', 'reed_minnow', 'moonscale_eel'].entries()) rec[id] = { cm: 20 + i, count: 1 };
    const show = setupFishShowTank3d({ scene, view: { items, model: (u) => models.get(u) }, api: { getPlayer: async () => ({ fishRecords: rec }) } });
    show.update(0); await new Promise((d) => setTimeout(d, 5000)); show.update(t * 1000);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
    const shot = (x, y, w, h, yaw, tilt, night, span, cy) => {
      for (const m of models.values()) m.rotation.y = -yaw * Math.PI / 180;
      show.update(t * 1000);
      cam.left = -span; cam.right = span; cam.top = span * h / w; cam.bottom = -cam.top; cam.updateProjectionMatrix();
      cam.position.set(0, cy + Math.sin(tilt) * 9, Math.cos(tilt) * 9); cam.lookAt(0, cy, 0);
      sun.intensity = night ? 0.12 : 2.4; sky.intensity = night ? 0.4 : 1.5; scene.background = new THREE.Color(night ? '#16161f' : '#c4c7cc');
      r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.render(scene, cam);
    };
    if (one) [0, 45, 90, 180, 315, 20].forEach((yaw, i) => shot((i % 2) * 900, Math.floor(i / 2) * 500, 900, 500, yaw, i === 5 ? 1.0 : 0.6, false, one === 'long_tank' ? 1.3 : 1.05, one === 'column_tank' ? 0.9 : 0.5));
    else { shot(0, 0, 1800, 600, 0, 0.25, false, 3.35, 0.85); shot(0, 600, 1800, 500, -35, 0.68, false, 3.35, 0.8); shot(0, 1100, 900, 400, 180, 0.6, false, 3.35, 0.8); shot(900, 1100, 900, 400, 25, 0.6, true, 3.35, 0.8); }
    return r.info.render;
  }, { W, H, one: process.env.ONE, t: Number(process.env.T ?? 5) });
  console.log(JSON.stringify(info));
  await page.screenshot({ path: process.env.OUT ?? 'aquariums.png' });
} finally { await browser.close(); }
