// D4 L1 MINE DEPTH LOOKS, 3D side (look only; the data is shared/data/mineDepths.json via mineDepthLook): every depth tints the cave's
// sky light and the far dark in its own colours, and a small wooden NAME SIGN stands by the spot where you come down ("Depth 3 / Mossy
// Seep", its board edged in the depth's tint). One sign mesh, its canvas redrawn per depth.
import * as THREE from 'three';
import { mineDepthLook, shaftName, type MineDepthLook, type MineShaft } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { mineBandAt, mistHex } from './mineBand.ts';
import { setMistColour } from './mineMist3d.ts';
import { shaftLook } from './shaftLook.ts';

/** M1 22 DEC: the BAND sets the light and the mist (mineBand.ts); the depth's own tint colours the sky light by this share. */
const TINT_MIX = 0.3;

export interface MineDepth3d {
  /** A new depth: the lights, the background and the sign (at the spawn, world units). */
  set(depth: number, spawn: { x: number; z: number }, shaft?: MineShaft): MineDepthLook;
  /** Every frame: the board turns its face to the camera (about the post only); on the first frame of a depth it steps aside of the
   *  spawn, to the camera's left and a little back, so it never stands between the camera and the avatar. */
  face(camera: THREE.Camera): void;
}

function drawSign(c: HTMLCanvasElement, look: MineDepthLook): void {
  const g = c.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.fillStyle = hex('walnut');
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = hex('sand');
  g.fillRect(6, 6, c.width - 12, c.height - 12);
  g.strokeStyle = hex(look.tint);
  g.lineWidth = 4;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // 23 Dec: only the name, as large as the board takes (the depth stands in the HUD): a word a line, so it reads on a phone.
  g.fillStyle = hex('ink');
  const words = look.name.replace(/^The /, '').split(' ');
  const lines = words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]!] : words;
  const step = 54;
  g.font = "bold 54px 'Pixelify Sans', monospace";
  lines.forEach((w, i) => g.fillText(w, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * step, c.width - 28));
}

export function createMineDepth3d(scene: THREE.Scene, hemi: THREE.HemisphereLight): MineDepth3d {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 }));
  post.position.y = 0.39;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.06), [
    ...Array.from({ length: 4 }, () => new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 })),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }),
    new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 }),
  ]);
  board.position.y = 1.1;
  sign.add(post, board);
  scene.add(sign);
  let at = { x: 0, z: 0 };
  let placed = true;
  return {
    set(depth, spawn, shaft) {
      const s = shaft ? shaftLook(shaft) : null;
      // TWO SHAFTS: the shaft's own name on the sign and its colour round it.
      const look: MineDepthLook = { ...mineDepthLook(depth), ...(shaft && s ? { name: shaftName(shaft), tint: s.light } : {}) };
      const band = mineBandAt(depth);
      hemi.color.set(hex(band.sky)).lerp(new THREE.Color(hex(s?.lamp ?? look.tint)), s?.pull ?? TINT_MIX);
      hemi.groundColor.set(hex(band.ground));
      hemi.intensity = band.hemi;
      const far = mistHex(band);
      setMistColour(far);
      if (scene.background instanceof THREE.Color) scene.background.set(far);
      drawSign(canvas, look);
      tex.needsUpdate = true;
      at = { ...spawn };
      placed = false;
      sign.position.set(spawn.x, 0, spawn.z);
      return look;
    },
    face(camera) {
      const dx = camera.position.x - at.x;
      const dz = camera.position.z - at.z;
      const len = Math.hypot(dx, dz) || 1;
      if (!placed) {
        placed = true;
        // Left of the view line (seen from the camera) and half a block further away.
        sign.position.set(at.x - (dz / len) * 1.4 - (dx / len) * 0.6, 0, at.z + (dx / len) * 1.4 - (dz / len) * 0.6);
      }
      sign.rotation.y = Math.atan2(camera.position.x - sign.position.x, camera.position.z - sign.position.z);
    },
  };
}
