// D4 L1 MINE DEPTH LOOKS, 3D side (look only; the data is shared/data/mineDepths.json via mineDepthLook): every depth tints the cave's
// sky light and the far dark in its own colours. No name board in the cave (owner 24 Dec): the depth and its name stand in the HUD.
import * as THREE from 'three';
import { mineDepthLook, type MineDepthLook, type MineShaft } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { mineBandAt, mistHex } from './mineBand.ts';
import { setMistColour } from './mineMist3d.ts';
import { shaftLook } from './shaftLook.ts';

/** M1 22 DEC: the BAND sets the light and the mist (mineBand.ts); the depth's own tint colours the sky light by this share. */
const TINT_MIX = 0.3;

export interface MineDepth3d {
  /** A new depth: the lights and the background. */
  set(depth: number, shaft?: MineShaft): MineDepthLook;
}

export function createMineDepth3d(scene: THREE.Scene, hemi: THREE.HemisphereLight): MineDepth3d {
  return {
    set(depth, shaft) {
      const s = shaft ? shaftLook(shaft) : null;
      // TWO SHAFTS: the shaft's colour round the depth's.
      const look: MineDepthLook = { ...mineDepthLook(depth), ...(s ? { tint: s.light } : {}) };
      const band = mineBandAt(depth);
      hemi.color.set(hex(band.sky)).lerp(new THREE.Color(hex(s?.lamp ?? look.tint)), s?.pull ?? TINT_MIX);
      hemi.groundColor.set(hex(band.ground));
      hemi.intensity = band.hemi;
      const far = mistHex(band);
      setMistColour(far);
      if (scene.background instanceof THREE.Color) scene.background.set(far);
      return look;
    },
  };
}
