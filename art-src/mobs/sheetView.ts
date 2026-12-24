// Dev only: draws one mob in three.js from the exact flat angles of a reference sheet (used by sheetCompare.mjs through the dev server).
import * as THREE from 'three';
import { createMob, type MobKind, type MobPose, type MiteStone } from '../../client/src/three/mobs/createMob.ts';

export type SheetSide = 'front' | 'side' | 'back' | 'top' | 'game';
/** Where the camera stands. The sheet's side view shows the face to the left. */
const FROM: Record<SheetSide, readonly [number, number, number]> = { front: [0, 0, 1], side: [1, 0, 0], back: [0, 0, -1], top: [0, 1, 0], game: [0.61, 0.5, 0.61] };
let gl: THREE.WebGLRenderer | null = null;

/** A PNG data url, see-through behind the mob (then without its halo and floor shadow: only the body is measured), or on `bg`. (ax, ay) = the pixel where the mob's origin (floor, centre) lands. */
export function shoot(o: { kind: MobKind; side: SheetSide; w: number; h: number; ax: number; ay: number; perUnit: number; pose?: Partial<MobPose>; turn?: number; elite?: boolean; bg?: string; stone?: MiteStone; clay?: boolean; from?: readonly [number, number, number] }): { url: string; tris: number; calls: number } {
  gl ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(o.w, o.h, false);
  gl.setClearColor(o.bg ?? 0, o.bg ? 1 : 0);
  const scene = new THREE.Scene();
  const mob = createMob(o.kind, { elite: o.elite, stone: o.stone });
  mob.update({ t: 0, ...o.pose });
  mob.root.rotation.y = o.turn ?? 0;
  if (!o.bg) mob.root.traverse((m) => { if (m.name === 'halo' || m.name === 'shade') m.visible = false; });
  scene.add(mob.root);
  // Grey clay: the shape without its colours.
  if (o.clay) mob.root.traverse((m) => { if (m instanceof THREE.Mesh && m.name.includes(':')) m.material = new THREE.MeshStandardMaterial({ color: '#b0b0b0', roughness: 0.9 }); });
  const cam = new THREE.OrthographicCamera(-o.ax / o.perUnit, (o.w - o.ax) / o.perUnit, o.ay / o.perUnit, -(o.h - o.ay) / o.perUnit, 0.1, 40);
  const from = new THREE.Vector3(...(o.from ?? FROM[o.side])).setLength(15);
  if (o.side === 'top') cam.up.set(0, 0, -1);
  cam.position.copy(from);
  cam.lookAt(0, 0, 0);
  // Soft light from above and a little from the viewer's left, as on the sheet: it turns with the camera.
  scene.add(new THREE.HemisphereLight('#ffffff', '#c0b2ae', 2.8));
  const sun = new THREE.DirectionalLight('#ffffff', 1);
  sun.position.copy(from).add(new THREE.Vector3(-6, 14, 0).applyQuaternion(cam.quaternion));
  scene.add(sun);
  gl.render(scene, cam);
  let tris = 0;
  let calls = 0;
  mob.root.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh) return;
    const g = m.geometry as THREE.BufferGeometry;
    tris += (g.index?.count ?? g.attributes.position!.count) / 3;
    calls++;
  });
  const url = gl.domElement.toDataURL('image/png');
  mob.dispose();
  return { url, tris, calls };
}
