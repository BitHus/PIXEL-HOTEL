// NOTHING HIDES YOU, the last line (TESTER 4 DEC DAY 2 #1: on the castle square the new player's avatar stood behind a house roof and
// only the walk ring showed). The town blocks fade (square/townFade3d.ts), but the baked outskirts row and the town wall do not, so the
// player's own doll gets an X-RAY SILHOUETTE: a second skinned mesh on the SAME geometry and skeleton (no new triangles in memory, one
// extra draw call; drawn only where something stands in front of the doll) in a soft warm cream. Order of the opaque pass: the world
// (renderOrder 0), then the silhouette (1: depth test GREATER, no depth write: it paints only where a nearer surface hides the doll),
// then the doll itself (2), so the doll's own arms never put a silhouette on its own body. Match the silhouette to the destination. No rules here.
import * as THREE from 'three';

/** The silhouette's colour (Endesga cream) and strength. */
export const XRAY_COLOR = 0xead4aa;
export const XRAY_OPACITY = 0.55;
// A cream silhouette vanishes against lantern glass and snow. Use a stronger cool colour on the island.
const LAND_COLOR = 0x37cef5;

/** A material for the occluded parts: blended in the OPAQUE pass (CustomBlending keeps it out of the transparent list, so it draws
 *  before the doll), depth test greater, pulled a hair toward the camera so the soles on the ground never count as hidden. */
export function xrayMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: XRAY_COLOR,
    opacity: XRAY_OPACITY,
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    fog: false,
  });
}

/** TESTER 19 DEC L3 (only the head showed in a one-block pit, a "floating head"): in a shallow pit the hidden body is drawn in its OWN
 *  colours, darkened as if in the pit's shade (PIT_SHADE), not as the cool silhouette (that read as a cyan ghost, 19 Dec D #1). */
export const PIT_SHADE = 0.6;

/** The doll's own materials for the hidden part: same look, darkened, depth test greater, no depth write, pulled toward the camera. */
export function pitMaterials(src: THREE.Material | THREE.Material[]): THREE.Material[] {
  return (Array.isArray(src) ? src : [src]).map((m) => {
    const c = m.clone();
    c.depthFunc = THREE.GreaterDepth;
    c.depthWrite = false;
    c.polygonOffset = true;
    c.polygonOffsetFactor = -2;
    c.polygonOffsetUnits = -4;
    const col = (c as THREE.MeshStandardMaterial).color;
    if (col) col.multiplyScalar(PIT_SHADE);
    return c;
  });
}

/** SOUTH BEACH: how strongly the doll shows through a tower or a hull, in its own colours (a bright one-colour shape read as a ghost). */
export const THROUGH_OPACITY = 0.72;
/** The doll drawn once more over everything, a little see-through: over itself that changes nothing, so only what a wall hides is seen.
 *  Its depth is squeezed into the very front of the range, so its own arms and body still cover each other in the right order;
 *  `depthOnly` = the first of the two draws, that settles that order without colour. */
export function throughMaterials(src: THREE.Material | THREE.Material[], depthOnly: boolean): THREE.Material[] {
  return (Array.isArray(src) ? src : [src]).map((own) => {
    const c = own.clone();
    c.transparent = false; // CustomBlending: stays in the opaque pass, right after the doll
    c.blending = THREE.CustomBlending;
    c.blendSrc = THREE.SrcAlphaFactor;
    c.blendDst = THREE.OneMinusSrcAlphaFactor;
    c.colorWrite = !depthOnly;
    c.depthWrite = depthOnly;
    c.polygonOffset = !depthOnly;
    c.polygonOffsetFactor = -1;
    c.polygonOffsetUnits = -1;
    c.onBeforeCompile = (s, r) => {
      own.onBeforeCompile(s, r);
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.01 - 0.985 * gl_Position.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = ${THROUGH_OPACITY.toFixed(2)};`);
    };
    c.customProgramCacheKey = () => `${own.customProgramCacheKey()}:through`;
    return c;
  });
}

export interface AvatarXray {
  /** Every frame: `root` = the doll's root, `on` = the silhouette is wanted here, `pit` = a shallow pit (own colours, darkened),
   *  'through' = own colours, see-through (the beach). */
  update(root: THREE.Object3D, on: boolean, land?: boolean, pit?: boolean | 'through'): void;
}

export function createAvatarXray(): AvatarXray {
  const material = xrayMaterial();
  let onLand = false;
  let body: THREE.SkinnedMesh | null = null;
  let ghost: THREE.SkinnedMesh | null = null;
  let pitMats: THREE.Material[] | null = null;
  let first: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]> | null = null;
  let pitOn: boolean | 'through' = false;
  const dropPit = (): void => {
    if (pitMats) for (const m of pitMats) m.dispose();
    pitMats = null;
    if (first) {
      first.removeFromParent();
      for (const m of [first.material].flat()) m.dispose();
    }
    first = null;
  };
  const findBody = (root: THREE.Object3D): THREE.SkinnedMesh | null => {
    for (const c of root.children) if ((c as THREE.SkinnedMesh).isSkinnedMesh && !c.userData.xray) return c as THREE.SkinnedMesh;
    return null;
  };
  const drop = (): void => {
    if (ghost) ghost.removeFromParent();
    if (body) body.renderOrder = 0;
    ghost = null;
    body = null;
    dropPit();
  };
  return {
    update(root, on, land = false, pit = false) {
      if (land !== onLand) {
        onLand = land;
        material.color.setHex(land ? LAND_COLOR : XRAY_COLOR);
        material.opacity = land ? 0.84 : XRAY_OPACITY;
      }
      const b = on ? findBody(root) : null;
      if (b !== body) {
        drop(); // a new look built a new mesh (setLook): follow it
        if (!b) return;
        body = b;
        // Same geometry and skeleton: it bends with every pose. A child of the body with no offset = the same world matrix.
        const g = new THREE.SkinnedMesh(b.geometry, material);
        g.userData.xray = true;
        g.bindMode = b.bindMode;
        g.bind(b.skeleton, b.bindMatrix);
        g.frustumCulled = false;
        g.castShadow = false;
        g.receiveShadow = false;
        g.renderOrder = 1;
        g.raycast = () => {}; // never picked
        b.add(g);
        b.renderOrder = 2;
        ghost = g;
        pitOn = false;
      }
      if (ghost && body && pit !== pitOn) {
        pitOn = pit;
        dropPit();
        const through = pit === 'through';
        if (pit) pitMats = through ? throughMaterials(body.material, false) : pitMaterials(body.material);
        // The silhouette goes before the doll, the see-through doll after it.
        body.renderOrder = through ? 0 : 2;
        ghost.renderOrder = through ? 4 : 1;
        ghost.receiveShadow = through && body.receiveShadow;
        if (through) {
          const mats = throughMaterials(body.material, true);
          const f = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(body.geometry, mats.length === 1 ? mats[0]! : mats);
          f.userData.xray = true;
          f.bindMode = body.bindMode;
          f.bind(body.skeleton, body.bindMatrix);
          f.frustumCulled = false;
          f.renderOrder = 3;
          f.raycast = () => {};
          body.add(f);
          first = f;
        }
        ghost.material = pit && pitMats ? (pitMats.length === 1 ? pitMats[0]! : pitMats) : material;
      }
    },
  };
}
