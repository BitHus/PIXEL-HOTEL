// SURPRISE LADDER V2: the PLACEHOLDER carriers (pouch, chest, geode in four tiers), code-drawn until the V0 models come. The tier reads
// without colour: bronze = one band, silver = two bands with rivets, gold = corner plates and a shield, diamond = facets and a star on
// top; each tier 12% bigger (TIER_LOOK.scale). Same parts for every carrier: 'lid' (opens round its back edge), 'slit' (diamond light),
// 'glint', 'glow', 'star'. V0 HOOK: replace build() per carrier and keep those five names; feet at y 0, front to +z. Draws only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { type PaletteName, rarityStyle, SURPRISE_TIER_RANK, type SurpriseCarrier, type SurpriseTier } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, matLook } from '../kit.ts';
import { disposeGeometry } from '../core/disposeTree.ts';
import { starGeometry } from './starGlint.ts';
import { glintAt, hopHeight, TIER_LOOK, wiggleAngle } from './surpriseOpen.ts';

const BODY: Record<SurpriseTier, PaletteName> = { bronze: 'oak', silver: 'walnut', gold: 'crimson', diamond: 'white' };
const TRIM: Record<SurpriseTier, PaletteName> = { bronze: 'clay', silver: 'silver', gold: 'gold', diamond: 'silver' };

const trimMat = (t: SurpriseTier): THREE.Material => matLook(TRIM[t], { rough: 0.35, metal: 0.4, glow: 0.12 });
const bodyMat = (t: SurpriseTier): THREE.Material => (t === 'diamond' ? matLook('white', { rough: 0.15, metal: 0.1, glow: 0.18 }) : matLook(BODY[t], { rough: 0.8 }));
const lightMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, fog: false });

function rounded(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, y: number, z = 0): void {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.05), m);
  mesh.position.set(0, y + h / 2, z);
  mesh.castShadow = true;
  p.add(mesh);
}

/** Front marks: the count and the shape say the tier. */
function marks(p: THREE.Object3D, t: SurpriseTier, w: number, h: number, z: number): void {
  const m = trimMat(t);
  if (t === 'bronze') box(p, 0.07, h, 0.03, m, 0, 0, z, 0);
  if (t === 'silver') {
    for (const s of [-1, 1]) {
      box(p, 0.06, h, 0.03, m, s * w * 0.28, 0, z, 0);
      ball(p, 0.03, m, s * w * 0.28, h * 0.5, z + 0.02, 0);
    }
  }
  if (t === 'gold') {
    for (const s of [-1, 1]) for (const y of [0, h - 0.1]) box(p, 0.11, 0.1, 0.03, m, s * (w / 2 - 0.05), y, z, 0);
    const shield = cyl(p, 0.1, 0.03, 0.16, m, 0, h - 0.16, z, 5);
    shield.scale.z = 0.35;
  }
  if (t === 'diamond') for (const s of [-1, 0, 1]) ball(p, 0.09, m, s * w * 0.3, h * 0.5, z - 0.03, 0);
}

function build(carrier: SurpriseCarrier, t: SurpriseTier, body: THREE.Group, lid: THREE.Group): { top: number; hinge: number } {
  const m = bodyMat(t);
  const trim = trimMat(t);
  if (carrier === 'chest') {
    rounded(body, 0.62, 0.3, 0.42, m, 0);
    marks(body, t, 0.62, 0.3, 0.215);
    rounded(lid, 0.64, 0.16, 0.44, m, 0, 0.22);
    box(lid, t === 'bronze' ? 0.07 : 0.5, 0.03, 0.46, trim, 0, 0.15, 0.22, 0);
    return { top: 0.3, hinge: -0.22 };
  }
  if (carrier === 'pouch') {
    const sack = cyl(body, 0.13, 0.24, 0.34, m, 0, 0, 0, 8);
    sack.scale.z = 0.85;
    marks(body, t, 0.3, 0.22, 0.19);
    cyl(lid, 0.14, 0.14, 0.05, trim, 0, 0, 0.12, 8);
    cyl(lid, 0.19, 0.1, 0.12, m, 0, 0.05, 0.12, 8);
    return { top: 0.34, hinge: -0.12 };
  }
  const shell = ball(body, 0.28, m, 0, 0.16, 0, 1);
  shell.scale.y = 0.6;
  marks(body, t, 0.3, 0.2, 0.25);
  const cap = ball(lid, 0.26, trim, 0, 0.05, 0.26, 1);
  cap.scale.y = 0.5;
  return { top: 0.26, hinge: -0.26 };
}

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
  const { top, hinge } = build(carrier, tier, body, lid);
  lid.position.set(0, top, hinge);

  const light = (name: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh => {
    const m = new THREE.Mesh(geo, lightMat);
    m.name = name;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const glint = L.glintEveryMs > 0 ? light('glint', starGeometry(0.13, 0.03), 0.18, top + 0.06, 0.28, body) : null;
  if (glint) glint.visible = false;
  const slit = L.lightSlit ? light('slit', new THREE.BoxGeometry(0.5, 0.035, 0.36), 0, top, 0, body) : null;
  if (slit) slit.visible = false;
  let star: THREE.Group | null = null;
  if (L.star) {
    star = new THREE.Group();
    star.name = 'star';
    for (const r of [0, Math.PI / 2]) light('star-face', starGeometry(0.15, 0.05), 0, 0, 0, star).rotation.y = r;
    star.position.y = top + 0.4;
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
      disposeGeometry(root); // the wood and metal are shared kit materials
      glow?.material.dispose();
    },
  };
}
