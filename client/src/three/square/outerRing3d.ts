// CS-1 OUTER RING C3 (owner OK 14 Dec on docs/art-sheets/outer-ring-13dec/option-C3.png; docs/PLAN-OUTER-RING-13DEC.md C3): what lies
// round the castle square's walls: low mountain ranges far back in blue mist, green wooded slopes, a waterfall, the park's lake, a mill,
// the mine and the crypt in the rocks, your land as terraces, a beach almost the whole width with washed-up things, a dock, the sea.
// It REPLACES the old outskirts (the backdrop's south / west / east sides with their house rows, and the old landscape: river, fairground,
// hazy far mountains); the north side (the castle's inner yard) stays. Built from ringHills3d / ringCoast3d / ringPlaces3d into BINS
// (ringPlan.ringBin): one mesh per bin with the square's one baked material (lit: it follows the hour grade, the night and the stage's
// sky like the town), each culled on its own by the square's tight box cull; small things are DETAIL bins that Low quality hides; the
// lanterns join one glow mesh; the waterfall's stripes are one small mesh that runs down (still under reduced motion). No shadows cast.
// LOOK ONLY: nothing here is walked, tapped or collected; the gates' exits are the square's own. `?ring=0` = the old outskirts (dev).
import * as THREE from 'three';
import { reducedMotion } from '../kit.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { RingBuilder } from './ringBuild.ts';
import { buildRingCoast } from './ringCoast3d.ts';
import { buildRingHills, ringTones } from './ringHills3d.ts';
import { buildRingPlaces, FALL_PERIOD, fallStripes } from './ringPlaces3d.ts';
import { MILL, millSails } from './ringHomes3d.ts';
import { bake, bakedGlow, bakedPlain, bakedSolid, freeTemplate } from './squareBake.ts';

let cached: boolean | null = null;
/** True when the outer ring stands round the square (default); `?ring=0` brings back the old outskirts (a dev comparison). */
export function ringOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('ring');
    } catch {
      q = null;
    }
    cached = q !== '0';
  }
  return cached;
}
/** Tests only: set (or forget) the flag. */
export function setRingOnForTest(on: boolean | null): void {
  cached = on;
}

export interface OuterRing {
  /** The meshes to add to the square's group (names start with 'town-ring-'). */
  meshes: THREE.Object3D[];
  /** Triangles built (report / tests). */
  tris: number;
  /** Call right after the square's box cull each frame (Low quality hides the detail bins). */
  afterCull(): void;
  animate(t: number): void;
}

/** Builds the ring round a `w` x `h` town; `snow` = the Midwinter dressing. */
export function buildOuterRing(w: number, h: number, snow: boolean): OuterRing {
  const b = new RingBuilder();
  const tones = ringTones(snow);
  buildRingCoast(b, tones, w, h);
  buildRingPlaces(b, tones);
  buildRingHills(b, tones, w, h);
  const { bins, glow } = b.finish();
  const meshes: THREE.Object3D[] = [];
  const detail: THREE.Mesh[] = [];
  for (const [key, geo] of [...bins].sort(([a], [c]) => a.localeCompare(c))) {
    const m = new THREE.Mesh(geo, bakedSolid);
    m.name = `town-ring-${key}`;
    m.castShadow = false;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    meshes.push(m);
    if (key.startsWith('d')) detail.push(m);
  }
  if (glow) {
    const m = new THREE.Mesh(glow, bakedGlow);
    m.name = 'town-ring-glow';
    m.castShadow = false;
    meshes.push(m);
  }
  const sg = fallStripes(snow);
  const stripes = sg ? new THREE.Mesh(sg, bakedPlain) : null;
  if (stripes) {
    stripes.name = 'town-ring-falls';
    stripes.castShadow = false;
    meshes.push(stripes);
  }
  // The mill's sails: one small mesh that turns on its axle (still under reduced motion). Its box is the whole round they sweep (the cull reads it).
  const st = new THREE.Group();
  millSails(st);
  const sailGeo = bake(st).solid!;
  freeTemplate(st);
  sailGeo.computeBoundingSphere();
  sailGeo.boundingBox = new THREE.Box3(new THREE.Vector3(-MILL.reach, -MILL.reach, -0.3), new THREE.Vector3(MILL.reach, MILL.reach, 0.3));
  const sails = new THREE.Mesh(sailGeo, bakedPlain);
  sails.name = 'town-ring-mill-sails';
  sails.castShadow = false;
  sails.position.set(MILL.x + Math.sin(MILL.yaw) * MILL.out, MILL.hubY, MILL.z + Math.cos(MILL.yaw) * MILL.out);
  sails.rotation.set(0, MILL.yaw, 0, 'YXZ');
  meshes.push(sails);
  return {
    meshes,
    tris: b.tris + sailGeo.getAttribute('position').count / 3,
    afterCull() {
      // LOW quality: the small things stay hidden (the tight box cull has just shown what is in view; this hides the detail bins after it).
      if (activeQuality()?.tier === 'low') for (const m of detail) m.visible = false;
    },
    animate(t: number) {
      if (!reducedMotion()) sails.rotation.z = t * 0.4;
      if (stripes) stripes.position.y = reducedMotion() ? 0 : -((t * 2.2) % FALL_PERIOD);
    },
  };
}
