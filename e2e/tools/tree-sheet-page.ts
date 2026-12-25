// The browser half of tree-sheet.mjs (vite serves it): a tree of the town (plants3d.ts) or the wood (woodlandKit.ts) beside a doll-high post,
// in the six views of the drawing. Neutral white light.
import * as THREE from 'three';
import { leafTexture } from '../../client/src/three/nature/foliage.ts';
import { bush, tree, type TreeKind } from '../../client/src/three/nature/plants3d.ts';
import { triGeometry, woodMesh, type WoodKind } from '../../client/src/three/outdoors/woodlandKit.ts';
import { TREE_SNOW, treeMesh, type TreeArtKind } from '../../client/src/three/models/trees.ts';

const VIEWS = [[0, 8, 1], [90, 8, 1], [180, 8, 1], [35, 30, 1], [35, 55, 1], [0, 8, 0]] as const;
/** `id` = town:oak, town:oak:far, wood:round, land:oak. The wood's snow is a shader of its scene: here only without snow. */
function make(id: string, snow: boolean): THREE.Object3D {
  const [set, kind, far] = id.split(':') as [string, string, string?];
  const g = new THREE.Group();
  TREE_SNOW.amount.value = snow ? 1 : 0;
  if (set === 'land') g.add(treeMesh(kind as TreeArtKind, 'full'));
  else if (set === 'wood') g.add(new THREE.Mesh(triGeometry(woodMesh(kind as WoodKind, 0, far ? 'far' : 'near')), new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.88 })));
  else if (kind === 'bush') bush(g, 0, 0, 1, 1, { snow });
  else tree(g, kind as TreeKind, 0, 0, 1, 1, { snow }, !!far);
  return g;
}

export async function draw(ids: string[], cell: [number, number], span: number, clay: boolean): Promise<{ url: string; tris: number; size: string; green: number }[]> {
  leafTexture();
  await new Promise((ok) => setTimeout(ok, 1500)); // the atlas
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(cell[0] * VIEWS.length, cell[1]);
  r.shadowMap.enabled = true;
  r.setScissorTest(true);
  const out = ids.map((id) => {
    let tris = 0;
    let size = '';
    let green = 0;
    const lift = id.includes('bush') ? 0.4 : 1.4;
    VIEWS.forEach(([yaw, pitch, snow], i) => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#ffffff');
      const model = make(id, snow === 1);
      tris = 0;
      model.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        if (clay) o.material = new THREE.MeshStandardMaterial({ color: '#b9b9b9', roughness: 0.9 });
        const g = o.geometry as THREE.BufferGeometry;
        tris += (g.index?.count ?? g.getAttribute('position').count) / 3;
      });
      const b = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      size = `${b.x.toFixed(2)} x ${b.z.toFixed(2)}, hoog ${b.y.toFixed(2)}`;
      model.children.forEach((c) => void (c.rotation.y = 0)); // the front is the front, whatever the seed turns
      const turn = new THREE.Group();
      turn.add(model);
      turn.rotation.y = (-yaw * Math.PI) / 180;
      const doll = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.3, 0.24), new THREE.MeshStandardMaterial({ color: '#c9c2ba' }));
      const p = (pitch * Math.PI) / 180;
      doll.position.set(-1.5, 0.65, 0);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.18 }));
      floor.receiveShadow = true;
      const sun = new THREE.DirectionalLight('#ffffff', 2.4);
      sun.position.set(-4, 10, 7);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.normalBias = 0.03;
      Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3, near: 1, far: 30 });
      scene.add(turn, doll, floor, sun, new THREE.HemisphereLight('#ffffff', '#9a9a9a', 1.7));
      const h = span / 2;
      const w = (h * cell[0]) / cell[1];
      const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 60);
      cam.position.set(0, lift + Math.sin(p) * 20, Math.cos(p) * 20);
      cam.lookAt(0, lift, 0);
      r.setViewport(i * cell[0], 0, cell[0], cell[1]);
      r.setScissor(i * cell[0], 0, cell[0], cell[1]);
      r.render(scene, cam);
      if (i === 4) {
        // The share of the crown that stays green from the game's own height (55 degrees).
        const px = new Uint8Array(cell[0] * cell[1] * 4);
        const gl = r.getContext();
        doll.visible = floor.visible = false;
        scene.background = new THREE.Color('#ff00ff');
        r.render(scene, cam);
        gl.readPixels(i * cell[0], 0, cell[0], cell[1], gl.RGBA, gl.UNSIGNED_BYTE, px);
        let [g, s] = [0, 0];
        for (let k = 0; k < px.length; k += 4) {
          const [R, G, B] = [px[k]!, px[k + 1]!, px[k + 2]!];
          if (G > R * 1.08 && G > B * 1.08) g++;
          else if (B >= R && G > 110) s++;
        }
        green = g / (g + s);
        doll.visible = floor.visible = true;
        scene.background = new THREE.Color('#ffffff');
        r.render(scene, cam);
      }
    });
    return { url: r.domElement.toDataURL('image/png'), tris, size, green };
  });
  r.dispose();
  return out;
}
