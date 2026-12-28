// DEV-ONLY: the FV2 crop rows of the model gallery (three-models.html?crops=1[&crop=<id>]). One crop = its growth stages
// (sprout, small, half, full = ripe) side by side on soil cells, through the real plantModel path (blocks/plants3d.ts), so the sheet shows
// exactly what the farm draws. Used by e2e/tools/crop-tiles.mjs for docs/art-sheets/crops-fv2.png.
import { trialSearch } from '../../api/pageQuery.ts';
import * as THREE from 'three';
import { mat } from '../kit.ts';
import { plantModel } from '../blocks/plants3d.ts';
import { GIANT_CROPS } from '@pixel-hotel/shared';
import { GIANT_SCALE } from '../realm/giantLook.ts';
import { GIANT_SHAPES, giantShape } from '../realm/giantModels3d.ts';
import { bx, modelStats } from './common.ts';

export const CROP_GALLERY_IDS = ['turnip', 'potato', 'carrot', 'beet', 'onion', 'leek', 'pepper', 'berry', 'pumpkin', 'sunmelon', 'honey_root', 'brown_cap', 'glowcap', 'barley', 'cabbage', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot', 'wheat'] as const;
const SEED: Record<string, string> = { glowcap: 'glowcap_spore' };
const STAGES = ['sprout', 'small', 'half', 'full'] as const;

type Tag = (text: string, at: THREE.Vector3) => void;

/** ?crops=1&giants=1: the giant shapes (realm/giantModels3d.ts) beside their enlarged ripe crop, on a 3 x 3 bed. */
function giantRows(scene: THREE.Scene, cx: number, cz: number, pick: string | undefined): void {
  const right = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const ids = GIANT_CROPS.filter((s) => !pick || s.startsWith(pick));
  ids.forEach((seed, i) => {
    const at = new THREE.Vector3(cx, 0, cz).addScaledVector(right, (i - (ids.length - 1) / 2) * 3.4);
    const pad = new THREE.Group();
    bx(pad, 3, 0.3, 3, mat('oak'), 0, -0.3, 0, 0.03);
    pad.position.copy(at);
    const m = giantShape(seed) ?? plantModel(seed, 'full');
    if (!GIANT_SHAPES[seed]) m.scale.multiplyScalar(GIANT_SCALE);
    m.position.copy(at);
    m.rotation.y = Number(new URLSearchParams(trialSearch()).get('gyaw') ?? 0);
    for (const g of [pad, m]) g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(pad, m);
  });
}

/** Lays one crop (or every crop, one row each) out around (cx, cz); stages run along the screen's right axis at yaw pi / 4. */
export function cropGallery(scene: THREE.Scene, cx: number, cz: number, pick: string | undefined, tag: Tag): { tris: number; calls: number } {
  if (new URLSearchParams(trialSearch()).get('giants') === '1') {
    giantRows(scene, cx, cz, pick);
    return { tris: 0, calls: 0 };
  }
  let tris = 0;
  let calls = 0;
  const ids = pick ? [pick] : [...CROP_GALLERY_IDS];
  const right = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const down = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2);
  ids.forEach((id, row) => {
    STAGES.forEach((stage, i) => {
      const at = new THREE.Vector3(cx, 0, cz).addScaledVector(right, (i - 1.5) * 1.25).addScaledVector(down, (row - (ids.length - 1) / 2) * 1.6);
      const pad = new THREE.Group();
      bx(pad, 1, 0.5, 1, mat('walnut'), 0, -0.5, 0, 0.03);
      bx(pad, 0.92, 0.04, 0.92, mat('oak'), 0, -0.03, 0, 0.02);
      pad.position.copy(at);
      pad.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
      scene.add(pad);
      const m = plantModel(SEED[id] ?? `${id}_seed`, stage);
      m.position.copy(at);
      m.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(m);
      const s = modelStats(m);
      tris += s.tris;
      calls += s.calls;
      tag(`${id} ${stage}<small>${s.tris} tris / ${s.calls} calls</small>`, at.clone().add(new THREE.Vector3(0, 0, 0.6)));
    });
  });
  return { tris, calls };
}
