// From the project root: node e2e/tools/gem-crystal-bake.mjs [--out=dir | --live]
// Render the five pickup cuts as 64px RGBA images. Only --live writes to the client.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServer } from 'vite';
const { chromium } = createRequire(resolve('e2e/package.json'))('playwright');
const out = process.argv.includes('--live') ? 'client/src/assets/ui/icons'
  : process.argv.find(a => a.startsWith('--out='))?.slice(6) || 'art-src/ui-icons/gem-crystal';

// This function runs inside the local browser. Render both sides here only, never per HUD frame.
function bake(T, GemLayer, gemShapeGlint, GEM_LOOKS, hex, cameraOffset, yaw, pitch, fitSquare) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 256, false);
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const off = cameraOffset(yaw, 20, pitch);
  camera.position.set(off.x, off.y, off.z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const view = camera.position.clone().normalize();
  const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const key = new T.DirectionalLight('#fff9f9', 4.8);
  key.position.copy(right).multiplyScalar(-2).addScaledVector(new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), -0.4).setY(3);
  const light = key.position.clone().normalize();
  scene.add(new T.HemisphereLight('#fff4e4', '#e2dad2', 2), key, key.target);
  const layer = new GemLayer(new T.Group(), 1);
  const white = new T.Color(0xffffff);
  const result = {};
  // Keep the familiar turn, tilt and roll of the five GS2 icon cuts.
  for (const [d, turn, tilt, roll] of [[1,11,4,0], [5,14,-8,22], [25,15,4,-8], [100,9,8,0], [500,-16,0,0]]) {
    const rad = Math.PI / 180;
    const orient = new T.Matrix4().makeRotationAxis(view, roll * rad)
      .multiply(new T.Matrix4().makeRotationAxis(right, -tilt * rad))
      .multiply(new T.Matrix4().makeRotationY(yaw + turn * rad));
    const original = layer.group.getObjectByName('gem' + d);
    const mat = original.material.clone();
    Object.assign(mat, { transparent:true, opacity:0.62, depthWrite:false, side:T.FrontSide, emissiveIntensity:0.18, roughness:0.21 });
    const front = original.geometry.clone().applyMatrix4(orient);
    const back = front.clone();
    const pos = front.attributes.position;
    const at = i => new T.Vector3().fromBufferAttribute(pos, i);
    const tint = new T.Color(hex(GEM_LOOKS[d].ramp[2]));
    const deep = new T.Color(hex(GEM_LOOKS[d].deep));
    const rgba = [];
    // The light strikes the left rim. Broad front facets let more of the rear cut through.
    for (let i = 0; i < pos.count; i += 3) {
      const n = at(i+1).sub(at(i)).cross(at(i+2).sub(at(i))).normalize();
      const l = n.dot(light), v = n.dot(view);
      const rear = Math.abs(l) > 0.63 ? tint.clone().lerp(white, 0.28) : l < -0.33 ? tint : deep;
      const rim = l > 0.12 && v < 0.32 && n.dot(right) < 0.28;
      for (let j = i; j < i + 3; j++) {
        back.attributes.color.setXYZ(j, rear.r, rear.g, rear.b);
        const c = new T.Color().fromBufferAttribute(front.attributes.color, j);
        if (rim) c.lerp(white, 0.8);
        rgba.push(c.r, c.g, c.b, rim ? 1.54 : v > 0.90 ? 0.77 : 1.02);
      }
    }
    front.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
    const group = new T.Group();
    const inner = new T.Mesh(back, new T.MeshBasicMaterial({ side:T.BackSide, vertexColors:true, transparent:true, opacity:0.55, depthWrite:false }));
    inner.renderOrder = -1;
    group.add(inner, new T.Mesh(front, mat));
    if (d === 5) { // White reflection along the short edge of the baguette's table.
      const vertices = [-1.1,.582,-.32, -1.1,.582,.32, -1.036,.582,.32, -1.036,.582,.32, -1.036,.582,-.32, -1.1,.582,-.32];
      const edge = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(vertices, 3)).applyMatrix4(orient);
      const line = new T.Mesh(edge, new T.MeshBasicMaterial({side:T.DoubleSide, color:0xffffff, transparent:true, opacity:0.94}));
      line.renderOrder = 2;
      group.add(line);
    }
    const flash = gemShapeGlint(d, orient, d === 500 ? 1.55 : 2.05);
    flash.renderOrder = 2;
    flash.material.transparent = true;
    group.add(flash);
    scene.add(group);
    const points = [];
    for (const mesh of group.children) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(camera.matrixWorldInverse));
    }
    const {cx, cy, half} = fitSquare(points, 1 / 0.94 - 1);
    Object.assign(camera, {left:cx-half, right:cx+half, top:cy+half, bottom:cy-half});
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    let image = renderer.domElement;
    for (const size of [128, 64]) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, size, size);
      image = canvas;
    }
    result[d] = image.toDataURL('image/png');
    scene.remove(group);
    for (const mesh of group.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
  layer.dispose();
  renderer.dispose();
  return result;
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
        import { GEM_LOOKS } from './src/three/fx/gemLook.ts';
        import { hex } from './src/three/kit.ts';
        import { cameraOffset, ISO_YAW0, ISO_PITCH } from './src/three/core/isoCamera.ts';
        import { fitSquare } from './src/three/thumbs/thumbCache.ts';
        export default (${bake})(T, GemLayer, gemShapeGlint, GEM_LOOKS, hex, cameraOffset, ISO_YAW0, ISO_PITCH, fitSquare);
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
  const images = await page.evaluate(async () => (await import('/crystals.js')).default);
  mkdirSync(out, { recursive:true });
  for (const [d, data] of Object.entries(images)) writeFileSync(resolve(out, 'gem-crystal-' + d + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(Object.keys(images).length, 'gem icons baked into', out);
} finally {
  await browser?.close();
  await server.close();
}
