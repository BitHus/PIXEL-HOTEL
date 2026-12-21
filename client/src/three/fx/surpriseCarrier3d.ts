// SURPRISE LADDER: one container (pouch, chest, geode in four tiers) with its opening clock. The models are V0's (surpriseModels3d.ts: the tier
// reads by shape, colour second); each tier is 12% bigger (TIER_LOOK.scale). Named parts for every carrier: 'lid' (opens round its back
// edge), 'slit' (diamond light), 'glint', 'glow', 'star'. Feet at y 0, front to +z. Draws only.
import * as THREE from 'three';
import { rarityStyle, SURPRISE_TIER_RANK, type SurpriseCarrier, type SurpriseTier } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { disposeGeometry } from '../core/disposeTree.ts';
import { starGeometry } from './starGlint.ts';
import { buildCarrier, starMaterial, starModel } from './surpriseModels3d.ts';
import { glintAt, hopHeight, TIER_LOOK, wiggleAngle } from './surpriseOpen.ts';

const lightMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, fog: false });

export interface Carrier3d {
  root: THREE.Group;
  tier: SurpriseTier;
  /** Where the loot jumps out (local y). */
  mouth: number;
  /** Phase 1: lying there; `ms` since it appeared. */
  lie(ms: number, reduced: boolean): void;
  /** Phase 2: `ms` since the tap. */
  wiggle(ms: number): void;
  /** Phase 3: the lid, 0 closed .. 1 open. */
  open(k: number): void;
  dispose(): void;
}

export function createCarrier3d(carrier: SurpriseCarrier, tier: SurpriseTier): Carrier3d {
  const L = TIER_LOOK[tier];
  const root = new THREE.Group();
  root.name = `surprise-${carrier}-${tier}`;
  const body = new THREE.Group();
  const lid = new THREE.Group();
  lid.name = 'lid';
  body.add(lid);
  root.add(body);
  root.scale.setScalar(L.scale);
  const { top, hinge, slit: gap, crown, glint: gl } = buildCarrier(carrier, tier, body, lid);
  lid.position.set(0, top, hinge);

  const light = (name: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh => {
    const m = new THREE.Mesh(geo, lightMat);
    m.name = name;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const glint = L.glintEveryMs > 0 ? light('glint', starGeometry(0.13, 0.03), gl[0], gl[1], gl[2], body) : null;
  if (glint) glint.visible = false;
  const slit = L.lightSlit ? light('slit', new THREE.BoxGeometry(gap[0], 0.035, gap[1]), 0, top, 0, body) : null;
  if (slit) slit.visible = false;
  let star: THREE.Group | null = null;
  if (L.star) {
    star = new THREE.Group();
    star.name = 'star';
    star.add(new THREE.Mesh(starModel(0.13), starMaterial));
    star.position.y = top + crown + 0.15;
    root.add(star);
  }
  let glow: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> | null = null;
  if (L.glow) {
    glow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: tier === 'diamond' ? hex('white') : rarityStyle(SURPRISE_TIER_RANK[tier]).color, transparent: true, opacity: 0.28, depthWrite: false }));
    glow.name = 'glow';
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.02;
    root.add(glow);
  }

  return {
    root,
    tier,
    mouth: top * L.scale,
    lie(ms, reduced): void {
      const g = reduced ? 0 : glintAt(tier, ms);
      if (glint) {
        glint.visible = g > 0.02;
        glint.scale.setScalar(Math.max(0.02, g));
      }
      if (star && !reduced) star.rotation.y = ms * 0.0009;
    },
    wiggle(ms): void {
      if (glint) glint.visible = false;
      body.rotation.z = wiggleAngle(tier, ms);
      body.position.y = hopHeight(tier, ms);
      if (slit) {
        slit.visible = ms > 0;
        slit.scale.y = Math.min(1, ms / L.wiggleMs) * 1.6 + 0.05;
      }
      if (star) star.rotation.y += 0.05;
    },
    open(k): void {
      if (glint) glint.visible = false;
      body.rotation.z = 0;
      body.position.y = 0;
      const e = 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
      lid.rotation.x = -1.9 * e;
      if (star) star.visible = e < 0.3;
      if (slit) {
        slit.visible = true;
        slit.scale.y = 1.6;
      }
    },
    dispose(): void {
      root.removeFromParent();
      disposeGeometry(root); // the materials are shared by all carriers
      glow?.material.dispose();
    },
  };
}
