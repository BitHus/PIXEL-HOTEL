// The browser half of plants-sheet.mjs (vite serves it): draws trees, plants, crops and street pieces, one tile per view, in the neutral light
// of the reference sheets.
import * as THREE from 'three';
import { TOWN } from '@pixel-hotel/shared';
import { cropModel } from '../../client/src/three/blocks/cropModels3d.ts';
import { treeMesh } from '../../client/src/three/models/trees.ts';
import { triGeometry, woodGeometry, woodMesh } from '../../client/src/three/outdoors/woodlandKit.ts';
import { bake, bakedGlow, bakedSolid } from '../../client/src/three/square/squareBake.ts';
import * as town from '../../client/src/three/square/squareWorld3d.ts';
import { townProp } from '../../client/src/three/square/townProps3d.ts';
import * as woods from '../../client/src/three/woods/woodsModels.ts';
import { leafTexture, soupGeo } from '../../client/src/three/nature/foliage.ts';
import * as plants from '../../client/src/three/nature/plants3d.ts';

const vc = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.88 });
const solid = (g: THREE.BufferGeometry): THREE.Object3D => new THREE.Mesh(g, vc);
/** Bakes a template the way the town does, so the picture has its paint and its flat boxes. */
function baked(fill: (g: THREE.Group) => void): THREE.Object3D {
  const g = new THREE.Group();
  fill(g);
  const b = bake(g);
  const out = new THREE.Group();
  if (b.solid) out.add(new THREE.Mesh(b.solid, bakedSolid));
  if (b.glow) out.add(new THREE.Mesh(b.glow, bakedGlow));
  return out;
}

/** `tree:oak:full:apple`, `wood:round:1`, `woods:stump`, `town:well[:snow]`, `street:lampPost`, `crop:turnip:full`,
 *  `wood:round:1:far`, `plant:oak:1[:snow|:far]` (the town's). */
export function make(spec: string): THREE.Object3D {
  const [family, id, a, b] = spec.split(':') as [string, string, string?, string?];
  if (family === 'tree') return treeMesh(id as never, (a ?? 'full') as never, b as never);
  if (family === 'wood') return solid(b ? triGeometry(woodMesh(id as never, Number(a), b as never)) : woodGeometry(id as never, Number(a ?? 0)));
  if (family === 'plant') return baked((g) => (id === 'bush' ? plants.bush(g, 0, 0, 1, Number(a ?? 1), { snow: b === 'snow' }) : plants.tree(g, id as never, 0, 0, 1, Number(a ?? 1), { snow: b === 'snow' }, b === 'far')));
  if (family === 'crop') return cropModel(id, (a ?? 'full') as never)!;
  if (family === 'town') {
    const i = TOWN.props.findIndex((p) => p.kind === id);
    const p = TOWN.props[i] ?? { kind: id, col: 0, row: 0 };
    return baked((g) => townProp(g, { ...p, col: -(p.w ?? 1) / 2, row: -(p.d ?? 1) / 2 }, i, a === 'snow'));
  }
  if (family === 'street') return baked((g) => (town as unknown as Record<string, (g: THREE.Object3D, x: number, z: number) => void>)[id]!(g, 0, 0));
  const w = woods as unknown as Record<string, (...x: unknown[]) => unknown>;
  if (id === 'reed' || id === 'flower') {
    const t = woods.emptyTri();
    if (id === 'reed') woods.addReed(t, 0, 0, 0, Number(a ?? 0.3));
    else woods.addFlower(t, 0, 0, Number(a ?? 0.3));
    const g = soupGeo(t);
    return solid(g);
  }
  const made = id === 'signpost' ? woods.signpost(0, 0, 0, new THREE.MeshBasicMaterial({ color: '#ffd76a' })) : w[id]!(a === 'true' ? true : a);
  return made instanceof THREE.BufferGeometry ? solid(made) : (made as THREE.Object3D);
}

export async function draw(specs: string[], yaws: number[], pitch: number, cell: [number, number], span: number, bg: string): Promise<{ url: string; tris: number }[]> {
  for (const t = leafTexture(); (t.image as HTMLImageElement).width < 2; ) await new Promise((r) => setTimeout(r, 50)); // the painted crowns
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(cell[0] * yaws.length, cell[1]);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  const out = specs.map((spec) => {
    const model = make(spec);
    let tris = 0;
    model.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (g) tris += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      o.castShadow = o.receiveShadow = true;
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = span || Math.max(size.y * 1.12, (Math.hypot(size.x, size.z) * 1.02 * cell[1]) / cell[0]);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bg);
    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 });
    sun.position.set(-6, 9, 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.18 }));
    floor.receiveShadow = true;
    const turn = new THREE.Group();
    turn.add(model);
    scene.add(new THREE.HemisphereLight('#ffffff', '#80848c', 1.6), sun, floor, turn);
    yaws.forEach((yaw, i) => {
      turn.rotation.y = (-yaw * Math.PI) / 180;
      const cam = new THREE.OrthographicCamera((-s / 2) * (cell[0] / cell[1]), (s / 2) * (cell[0] / cell[1]), s / 2, -s / 2, 0.1, 60);
      const p = (pitch * Math.PI) / 180;
      const cy = box.min.y + size.y / 2;
      cam.position.set(0, cy + Math.sin(p) * 20, Math.cos(p) * 20);
      cam.lookAt(0, cy, 0);
      renderer.setViewport(i * cell[0], 0, cell[0], cell[1]);
      renderer.setScissor(i * cell[0], 0, cell[0], cell[1]);
      renderer.render(scene, cam);
    });
    return { url: renderer.domElement.toDataURL('image/png'), tris: Math.round(tris) };
  });
  renderer.dispose();
  return out;
}
