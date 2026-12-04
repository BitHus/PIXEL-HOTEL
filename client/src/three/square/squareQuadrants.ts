// TM3 TOWN CULL (docs/PLAN-TOWN-MAP.md 3): the town's static geometry is baked into FOUR quadrant meshes (north-west, north-east,
// south-west, south-east of the town's middle) plus one small OUTSKIRTS mesh (the keep behind the castle wall, the island's rim and
// underside, the road out of the arch), so the renderer's frustum culling and the sun's shadow pass skip the quadrants that are out of
// view. Each baked PART (one box, one plate) goes whole to the bin its middle lies in: no triangle is cut. Pure picks; no rules.
import * as THREE from 'three';
import { cameraOffset, ISO_DISTANCE, ISO_VIEW_H } from '../core/isoCamera.ts';
import { joinBaked, type BakedPart } from './squareBake.ts';

/** Bins 0..3 = the quadrants (0 NW, 1 NE, 2 SW, 3 SE); 4 = the outskirts (never culled as a quadrant, no shadow caster). */
export const TOWN_BINS = 5;
export const OUTSKIRTS = 4;
/** A part whose middle lies farther than this (cells) outside the town's rectangle is outskirts. */
export const OUTSKIRTS_MARGIN = 2.2;

/** The bin of a part with ground middle (cx, cz) in a town of w x h cells. */
export function townBin(cx: number, cz: number, w: number, h: number, margin = OUTSKIRTS_MARGIN): number {
  if (cx < -margin || cz < -margin || cx > w + margin || cz > h + margin) return OUTSKIRTS;
  return (cx < w / 2 ? 0 : 1) + (cz < h / 2 ? 0 : 2);
}

/** Sorts baked parts into the five town geometries (null = an empty bin). The parts' geometries are merged and freed. */
export function splitTown(parts: readonly BakedPart[], w: number, h: number): (THREE.BufferGeometry | null)[] {
  const bins: THREE.BufferGeometry[][] = Array.from({ length: TOWN_BINS }, () => []);
  for (const p of parts) bins[townBin(p.cx, p.cz, w, h)]!.push(p.geo);
  return bins.map((list) => {
    const g = joinBaked(list);
    g?.computeBoundingSphere();
    return g;
  });
}

/** The game's camera (core/cameraRig.ts: orthographic, 30 degrees down) looking at ground point `at` with this yaw, zoom and screen
 * aspect (width / height). For the triangle test's camera windows; the rig builds its own the same way. */
export function windowCamera(at: { x: number; z: number }, yaw: number, zoom: number, aspect: number): THREE.OrthographicCamera {
  const hh = ISO_VIEW_H / 2;
  const cam = new THREE.OrthographicCamera(-hh * aspect, hh * aspect, hh, -hh, 0.1, ISO_DISTANCE * 2.5);
  cam.zoom = zoom;
  cam.updateProjectionMatrix();
  const o = cameraOffset(yaw);
  cam.position.set(at.x + o.x, o.y, at.z + o.z);
  cam.lookAt(at.x, 0, at.z);
  cam.updateMatrixWorld(true);
  return cam;
}

/** The view frustum of a camera (what the renderer culls against). */
export function frustumOf(cam: THREE.Camera): THREE.Frustum {
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}

/** TM3: the dolls of the town (sellers, townsfolk) are skinned meshes, which the people kit never frustum-culls (a pose can leave the
 * bind-pose bounds). On the square they only stand, wave and walk by moving their ROOT, so a padded bounding sphere round the doll is
 * safe: the renderer then skips the dolls out of view (about 1.3k triangles each, 17 of them). Call once the doll stands in the scene. */
export function cullDolls(root: THREE.Object3D, pad = DOLL_CULL_PAD): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    // The doll's contact shadow (a flat blob under its feet, a plain mesh that moves with the root): culled by its own bounds too
    // (it was one draw call per doll in EVERY window, seen or not).
    if (o.name === 'contactShadow' && (o as THREE.Mesh).isMesh) {
      (o as THREE.Mesh).geometry.computeBoundingSphere();
      (o as THREE.Mesh).frustumCulled = true;
      return;
    }
    if (!m.isSkinnedMesh) return;
    m.computeBoundingSphere();
    if (!m.boundingSphere || !Number.isFinite(m.boundingSphere.radius)) return;
    m.boundingSphere.radius += pad;
    m.frustumCulled = true;
  });
}
/** Extra radius (cells) round a doll's bind pose: a raised arm, a nod, a walking stride. */
export const DOLL_CULL_PAD = 0.7;
