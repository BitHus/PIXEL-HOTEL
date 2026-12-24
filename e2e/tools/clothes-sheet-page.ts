// The browser half of clothes-sheet.mjs (vite serves it): draws clothing ids on the doll, one tile per view, with the gallery's light.
import * as THREE from 'three';
import { getClothing, type PaletteName } from '@pixel-hotel/shared';
import { Character } from '../../client/src/three/character.ts';
import { ramp4, type Look } from '../../client/src/three/people/look3d.ts';

export interface View {
  yaw: number;
  pitch: number;
  pose?: 'idle' | 'walk' | 'sit' | 'chop' | 'carry' | 'cheer';
}
const FIELD: Record<string, keyof Look> = { top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back', hand: 'hand', face: 'face', shoes: 'shoesStyle' };
/** `a+b+c` wears several ids at once; a colour goes with `id:colour` (tops and bottoms). */
export function lookFor(spec: string): Look {
  const L: Look = { skin: ramp4('skin'), hair: ramp4('walnut'), hairStyle: '', top: 't_shirt', topColor: ramp4('cream'), bottoms: 'trousers', legsColor: ramp4('walnut'), shoes: ramp4('walnut') };
  for (const part of spec.split('+')) {
    const [id, colour] = part.split(':') as [string, PaletteName | undefined];
    if (id === 'linen') L.top = L.bottoms = 'linen'; // the bare doll in its underclothes
    const c = getClothing(id);
    if (!c) continue;
    (L as unknown as Record<string, unknown>)[FIELD[c.slot]!] = id;
    const main = colour ?? (c.icon?.colors as PaletteName[] | undefined)?.[0] ?? 'oak';
    if (c.slot === 'top') L.topColor = ramp4(main);
    if (c.slot === 'bottoms') L.legsColor = ramp4(main);
  }
  return L;
}

export function draw(specs: string[], views: View[], cell: [number, number], span: number, bg: string, cy: number): string[] {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(cell[0] * views.length, cell[1]);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  const out: string[] = [];
  for (const spec of specs) {
    views.forEach((v, i) => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(bg);
      const sun = new THREE.DirectionalLight('#ffffff', 2.4);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 40 });
      sun.position.set(-6, 9, 8);
      scene.add(new THREE.HemisphereLight('#ffffff', '#80848c', 1.6), sun);
      const L = lookFor(spec);
      if (v.pose === 'chop') L.held = 'axe' as Look['held'];
      const c = new Character(L, { x: 0, y: 0 }, 40, 1);
      const yaw = (v.yaw * Math.PI) / 180;
      if (v.pose === 'sit') c.sit({ x: 0, y: 0 }, yaw, 0.52);
      if (v.pose === 'walk') c.walk([c.pos, { x: Math.sin(yaw) * 9000, y: Math.cos(yaw) * 9000 }]);
      if (v.pose === 'carry') c.carry(true);
      if (v.pose === 'cheer') c.gesture('cheer');
      c.face(yaw);
      c.root.rotation.y = yaw;
      for (let k = 0; k < 14; k++) c.update(0.05, 1 + k * 0.05);
      if (v.pose === 'chop') {
        c.strike(400);
        c.update(0.05, 1.9);
      }
      const at = c.root.position.clone();
      scene.add(c.root);
      // only the doll: the contact shadow blob hides the shoes on a pale card
      for (const o of c.root.children) if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) o.visible = false;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: bg, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
      const p = (v.pitch * Math.PI) / 180;
      const h = span / 2;
      const w = (h * cell[0]) / cell[1];
      const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 60);
      const target = new THREE.Vector3(at.x, cy + (v.pose === 'sit' ? 0.25 : 0), at.z);
      cam.position.copy(target).add(new THREE.Vector3(0, Math.sin(p) * 20, Math.cos(p) * 20));
      cam.lookAt(target);
      sun.position.copy(target).add(new THREE.Vector3(-6, 9, 8));
      sun.target.position.copy(target);
      scene.add(sun.target);
      renderer.setViewport(i * cell[0], 0, cell[0], cell[1]);
      renderer.setScissor(i * cell[0], 0, cell[0], cell[1]);
      renderer.render(scene, cam);
      c.dispose();
    });
    out.push(renderer.domElement.toDataURL('image/png'));
  }
  renderer.dispose();
  return out;
}
