// The browser half of crop-sheet.mjs (vite serves it): one crop on a soil tile in the seven views of the drawing (four stages from the
// corner, ripe from the front, side and back), at the size the land draws it.
import * as THREE from 'three';
import { PLANT_SCALE, STAGE_BOOST } from '../../client/src/three/blocks/plants3d.ts';

export type Shot = { stage: 'sprout' | 'small' | 'half' | 'full'; yaw: number; pitch: number };

export async function draw(mod: string, ids: string[], shots: Shot[], cell: [number, number], span: number, up: number, clay: boolean): Promise<{ url: string; tris: number[] }[]> {
  const { cropModel } = (await import(/* @vite-ignore */ mod)) as { cropModel: (id: string, stage: string) => THREE.Group | null };
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(cell[0] * shots.length, cell[1]);
  r.shadowMap.enabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.setScissorTest(true);
  const out = ids.map((id) => {
    const tris: number[] = [];
    shots.forEach(({ stage, yaw, pitch }, i) => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#f4f2f0');
      const model = cropModel(id, stage) ?? cropModel(id, 'small')!;
      model.scale.setScalar(PLANT_SCALE * STAGE_BOOST[stage]);
      model.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        if (clay) o.material = new THREE.MeshStandardMaterial({ color: '#b9b9b9', roughness: 0.9, side: THREE.DoubleSide });
        tris.push((o.geometry as THREE.BufferGeometry).getAttribute('position').count / 3);
      });
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1, 0.24, 1), new THREE.MeshStandardMaterial({ color: '#7a4a36', roughness: 0.95 }));
      soil.position.y = -0.12;
      soil.receiveShadow = true;
      const turn = new THREE.Group();
      turn.add(model, soil);
      turn.rotation.y = (-yaw * Math.PI) / 180;
      const sun = new THREE.DirectionalLight('#ffffff', 2.6);
      sun.position.set(-4, 9, 7);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 30 });
      scene.add(turn, sun, new THREE.HemisphereLight('#ffffff', '#8a8078', 1.7));
      const h = span / 2;
      const w = (h * cell[0]) / cell[1];
      const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 40);
      const p = (pitch * Math.PI) / 180;
      cam.position.set(0, up + Math.sin(p) * 15, Math.cos(p) * 15);
      cam.lookAt(0, up, 0);
      r.setViewport(i * cell[0], 0, cell[0], cell[1]);
      r.setScissor(i * cell[0], 0, cell[0], cell[1]);
      r.render(scene, cam);
    });
    return { url: r.domElement.toDataURL('image/png'), tris };
  });
  r.dispose();
  return out;
}
