// TM3 TOWN CULL (docs/PLAN-TOWN-MAP.md 3): the town's static geometry is baked into FOUR quadrant meshes (north-west, north-east,
// south-west, south-east of the town's middle) plus one small OUTSKIRTS mesh (the keep behind the castle wall, the island's rim and
// underside, the road out of the arch), so the renderer's frustum culling and the sun's shadow pass skip the quadrants that are out of
// view. Each baked PART (one box, one plate) goes whole to the bin its middle lies in: no triangle is cut. Pure picks; no rules.
import * as THREE from 'three';
import { cameraOffset, ISO_DISTANCE, ISO_VIEW_H } from '../core/isoCamera.ts';
import { joinBaked, type BakedPart } from './squareBake.ts';

/** The town is cut in TOWN_COLS x TOWN_ROWS parts (4 Dec critic pass: 3 x 3, it was 2 x 2 quadrants: a phone window is a narrow strip,
 * so with nine parts it draws about two thirds of the town's static geometry instead of all of it). SQ3 BUDGET ROOM: 4 x 4 (with the
 * tight box cull, squareCull.ts, smaller parts are skipped more often: phone worst window -2.0k triangles, +7 meshes in the whole town).
 * Bins 0..15 run west to east, north to south; the last bin = the outskirts (never culled as a part, no shadow caster). */
export const TOWN_COLS = 4;
export const TOWN_ROWS = 4;
export const OUTSKIRTS = TOWN_COLS * TOWN_ROWS;
/** LONG pieces (walls, the canal bed, quay edges: longer than LONG_SPAN cells) get a bin of their own that is always drawn, so the nine
 * parts keep tight bounds and a window really skips the parts it does not see. */
export const LONG = OUTSKIRTS + 1;
export const LONG_SPAN = 8;
export const TOWN_BINS = LONG + 1;
/** A part whose middle lies farther than this (cells) outside the town's rectangle is outskirts. */
export const OUTSKIRTS_MARGIN = 2.2;

/** The bin of a part with ground middle (cx, cz) in a town of w x h cells. */
export function townBin(cx: number, cz: number, w: number, h: number, margin = OUTSKIRTS_MARGIN): number {
  if (cx < -margin || cz < -margin || cx > w + margin || cz > h + margin) return OUTSKIRTS;
  const col = Math.max(0, Math.min(TOWN_COLS - 1, Math.floor((cx / w) * TOWN_COLS)));
  const row = Math.max(0, Math.min(TOWN_ROWS - 1, Math.floor((cz / h) * TOWN_ROWS)));
  return col + row * TOWN_COLS;
}

/** Sorts baked parts into the town geometries (TOWN_BINS) (null = an empty bin). The parts' geometries are merged and freed. */
export function splitTown(parts: readonly BakedPart[], w: number, h: number): (THREE.BufferGeometry | null)[] {
  const bins: THREE.BufferGeometry[][] = Array.from({ length: TOWN_BINS }, () => []);
  for (const p of parts) {
    const bin = townBin(p.cx, p.cz, w, h);
    bins[bin !== OUTSKIRTS && (p.span ?? 0) > LONG_SPAN ? LONG : bin]!.push(p.geo);
  }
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
