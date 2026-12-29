// DEV: the guide frog on a bare stage: eight sides, his looks (rest, blink, wide, wave, glance) and at night, in one picture.
// Usage: PORT=5963 OUT=<file.png> [OLD=1] node e2e/tools/guide-frog-look.mjs
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1230 } });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.route('**/frog-stage', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas width=1600 height=1230></canvas><script type="module" src="/src/three/game/frogModel3d.ts"></script>' }));
  await page.goto(`http://localhost:${PORT}/frog-stage`);
  await page.evaluate(async (old) => {
    const { createFrogModel } = await import('/src/three/game/frogModel3d.ts');
    const src = await (await fetch('/src/three/game/frogModel3d.ts')).text();
    const THREE = await import(src.match(/from "([^"]*\/three\.js[^"]*)"/)[1]);
    const r = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true });
    r.setScissorTest(true);
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 2.4), sky = new THREE.HemisphereLight('#fff', '#8a8a92', 1.5);
    sun.position.set(-2, 4, 3); scene.add(sun, sky);
    const f = createFrogModel(); scene.add(f.root);
    await new Promise((d) => setTimeout(d, 3000));
    const cam = new THREE.OrthographicCamera(-0.46, 0.46, 0.46, -0.46, 0.1, 20);
    const face = (look, up, blink, wide) => old ? f.face(0, look, up, blink) : f.face(look, up, blink, wide);
    const cell = (i, yaw, tilt, night, act) => {
      face(0, 0, false, 0); f.wave?.(0); f.sac.scale.setScalar(0.35); act?.();
      f.tick(1000);
      f.root.rotation.y = -yaw * Math.PI / 180;
      cam.position.set(0, 0.36 + Math.sin(tilt) * 6, Math.cos(tilt) * 6); cam.lookAt(0, 0.36, 0);
      sun.intensity = night ? 0.12 : 2.4; sky.intensity = night ? 0.35 : 1.5;
      scene.background = new THREE.Color(night ? '#12131c' : '#b9bcc2');
      const x = (i % 4) * 400, y = 1230 - 410 * (Math.floor(i / 4) + 1);
      r.setViewport(x, y, 400, 400); r.setScissor(x, y, 400, 400); r.render(scene, cam);
    };
    cell(0, 0, 0.3); cell(1, 45, 0.3); cell(2, 90, 0.3); cell(3, 180, 0.3);
    cell(4, 315, 0.3); cell(5, 270, 0.3); cell(6, 0, 0.3, false, () => face(0, 0, true, 0)); cell(7, 0, 0.3, false, () => face(0, 0, false, 1));
    cell(8, 0, 0.3, false, () => f.wave?.(0.42)); cell(9, 0, 0.3, false, () => { face(1, 0.5, false, 0); f.sac.scale.setScalar(1.5); }); cell(10, 20, 0.3, true); cell(11, 0, 0.75);
  }, !!process.env.OLD);
  await page.screenshot({ path: process.env.OUT ?? 'guide-frog.png' });
} finally { await browser.close(); }
