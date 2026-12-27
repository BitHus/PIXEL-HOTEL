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

/** ON YOUR LAND (and TESTER 19 DEC L3): what a block or a tree hides of the doll is drawn in its OWN colours, darkened as in its shade, not
 *  as the cool silhouette (that read as a cyan ghost, 19 Dec D #1). */
export const PIT_SHADE = 0.85;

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
export function throughMaterials(src: THREE.Material | THREE.Material[], depthOnly: boolean, strength = THROUGH_OPACITY): THREE.Material[] {
  return (Array.isArray(src) ? src : [src]).map((own) => {
    const c = own.clone();
    // light (glints, motes, the mantle's floor glow) adds to what is there: painted as a see-through colour it became dark blots
    if (own.blending === THREE.AdditiveBlending) c.visible = false;
    c.transparent = false; // CustomBlending: stays in the opaque pass, right after the doll
    c.blending = THREE.CustomBlending;
    c.blendSrc = THREE.SrcAlphaFactor;
    c.blendDst = THREE.OneMinusSrcAlphaFactor;
    // 27 DEC: the picture's own alpha stays whole; it went down to 0.8 here and the page shone through: a doll with a white glowing head.
    c.blendSrcAlpha = THREE.ZeroFactor;
    c.blendDstAlpha = THREE.OneFactor;
    c.colorWrite = !depthOnly;
    c.depthWrite = depthOnly;
    c.polygonOffset = !depthOnly;
    c.polygonOffsetFactor = -1;
    c.polygonOffsetUnits = -1;
    c.onBeforeCompile = (s, r) => {
      own.onBeforeCompile(s, r);
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.01 - 0.985 * gl_Position.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = ${strength.toFixed(2)};`);
    };
    c.customProgramCacheKey = () => `${own.customProgramCacheKey()}:through${strength}`;
    return c;
  });
}

export interface AvatarXray {
  /** Every frame: `root` = the doll's root, `on` = the silhouette is wanted here, `pit` = own colours, darkened (your land),
   *  'through' = own colours, see-through (the beach, the park). */
  update(root: THREE.Object3D, on: boolean, pit?: boolean | 'through'): void;
}

/** 27 DEC: what is in the hands goes along with the see-through doll. Without it the doll was painted over its own tool: a hammer or a sword before
 *  the body was a pale smudge. Same two draws, same squeezed depth, so tool and body cover each other as they really do. */
function createHeldThrough(): { follow(body: THREE.SkinnedMesh | null): void } {
  const mats = new Map<THREE.Material, readonly [THREE.Material, THREE.Material]>(); // held things share their materials: a handful for the whole game
  const matOf = (m: THREE.Material): readonly [THREE.Material, THREE.Material] => {
    let two = mats.get(m);
    if (!two) mats.set(m, (two = [throughMaterials(m, true)[0]!, throughMaterials(m, false)[0]!]));
    return two;
  };
  const on = new Map<THREE.Object3D, THREE.Mesh[]>();
  const add = (thing: THREE.Object3D): THREE.Mesh[] => {
    const found: THREE.Mesh[] = [];
    let own = false;
    thing.traverse((o) => {
      if (o.userData.xray) own = true; // the angler's rod has its own way (showThrough)
      else if (o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh)) found.push(o);
    });
    if (own) return [];
    return found.flatMap((m) => [0, 1].map((k) => {
      const c = new THREE.Mesh(m.geometry, Array.isArray(m.material) ? m.material.map((x: THREE.Material) => matOf(x)[k]!) : matOf(m.material)[k]!);
      c.userData.xray = c.userData.held = true;
      c.renderOrder = 3 + k; // with the doll's own two draws
      c.receiveShadow = m.receiveShadow;
      c.raycast = () => {};
      m.add(c);
      return c;
    }));
  };
  return {
    follow(body) {
      const now = body ? body.skeleton.bones.filter((b) => b.name === 'handR' || b.name === 'handL').flatMap((b) => b.children) : [];
      for (const [thing, copies] of on) {
        if (now.includes(thing)) continue;
        for (const c of copies) c.removeFromParent();
        on.delete(thing);
      }
      for (const thing of now) if (!on.has(thing)) on.set(thing, add(thing));
    },
  };
}

export function createAvatarXray(): AvatarXray {
  const held = createHeldThrough();
  const material = xrayMaterial();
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
    update(root, on, pit = false) {
      const b = on ? findBody(root) : null;
      if (b !== body) {
        drop(); // a new look built a new mesh (setLook): follow it
        if (!b) return held.follow(null);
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
        ghost.renderOrder = through ? THROUGH_COLOUR_ORDER : 1;
        ghost.receiveShadow = through && body.receiveShadow;
        if (through) {
          const mats = throughMaterials(body.material, true);
          const f = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(body.geometry, mats.length === 1 ? mats[0]! : mats);
          f.userData.xray = true;
          f.bindMode = body.bindMode;
          f.bind(body.skeleton, body.bindMatrix);
          f.frustumCulled = false;
          f.renderOrder = THROUGH_DEPTH_ORDER;
          f.raycast = () => {};
          body.add(f);
          first = f;
        }
        ghost.material = pit && pitMats ? (pitMats.length === 1 ? pitMats[0]! : pitMats) : material;
      }
      held.follow(pitOn === 'through' ? body : null);
    },
  };
}

/** The see-through doll: first its depth (all of it), then its colours. What it holds goes in the same two draws (showHeld). */
const THROUGH_DEPTH_ORDER = 3;
const THROUGH_COLOUR_ORDER = 4;

/** Hangs a copy of `m` with these materials under it: it hides, moves and bends along, and is never picked. */
function copyUnder(m: THREE.Mesh, mats: THREE.Material[], order: number): void {
  const mat = mats.length === 1 ? mats[0]! : mats;
  let g: THREE.Mesh;
  if (m instanceof THREE.SkinnedMesh) {
    const skinned = new THREE.SkinnedMesh(m.geometry, mat);
    skinned.bindMode = m.bindMode;
    skinned.bind(m.skeleton, m.bindMatrix);
    g = skinned;
  } else g = new THREE.Mesh(m.geometry, mat);
  g.userData.xray = true;
  g.frustumCulled = false;
  g.renderOrder = order;
  g.raycast = () => {};
  m.add(g);
}

/** The meshes under `root` that have no copy yet. */
function uncopied(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.userData.xray && !o.children.some((c) => c.userData.xray && !c.userData.held)) found.push(o);
  });
  return found;
}

/** 25 DEC (owner: no dots): the bobber on the water keeps its shape where the scenery stands in front of it, a little see-through, instead
 *  of the scenery being cut open. A second mesh on the same geometry, hung under the first (it hides and moves with it), painted only where
 *  something nearer covers it. Calling it again adds nothing. For what the doll holds: showHeld. */
export function showThrough(root: THREE.Object3D): void {
  for (const m of uncopied(root)) {
    const mats = throughMaterials(m.material, false).map((c) => {
      c.depthFunc = THREE.GreaterDepth;
      c.polygonOffsetFactor = -2;
      c.polygonOffsetUnits = -4;
      // Not the doll's squeezed depth: the plain one, so only what really lies behind something is painted.
      const own = [m.material].flat()[0]!;
      c.onBeforeCompile = (s, r) => {
        own.onBeforeCompile(s, r);
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = ${THROUGH_OPACITY.toFixed(2)};`);
      };
      c.customProgramCacheKey = () => `${own.customProgramCacheKey()}:shows`;
      return c;
    });
    copyUnder(m, mats, 1); // after the scenery, before the doll draws over it
  }
}

/** Frees the copies' own materials when the thing under them goes for good (their shapes are the thing's own, its materials may be shared). */
export function freeHeldCopies(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o.userData.xray && o instanceof THREE.Mesh) for (const m of [o.material].flat()) (m as THREE.Material).dispose();
  });
}

/** S27-2 (tester 27 Dec): what the doll HOLDS (rod, line, the fish held up) joins the see-through doll's own two draws. As a separate copy it
 *  only asked "is something nearer?", and the doll's own hand or the rod itself counted too: hands and rod rings looked like glass. In one
 *  shared depth, hands cover the rod and the rod covers the belly as they should, and only scenery is shown through. The doll must be drawn
 *  'through' while this shows. Calling it again adds nothing. */
export function showHeld(root: THREE.Object3D, strength = THROUGH_OPACITY): void {
  for (const m of uncopied(root)) {
    copyUnder(m, throughMaterials(m.material, true, strength), THROUGH_DEPTH_ORDER);
    copyUnder(m, throughMaterials(m.material, false, strength), THROUGH_COLOUR_ORDER);
  }
}
