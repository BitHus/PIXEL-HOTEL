// D4 L1 MINE DEPTH LOOKS, 3D side (look only; the data is shared/data/mineDepths.json via mineDepthLook): every depth tints the cave's
// sky light and the far dark in its own colours, and a small wooden NAME SIGN stands by the spot where you come down ("Depth 3 / Mossy
// Seep", its board edged in the depth's tint). One sign mesh, its canvas redrawn per depth.
import * as THREE from 'three';
import { mineDepthLook, type MineDepthLook } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** How strongly the depth's tint colours the sky light (0 = the old blue-grey, 1 = all tint). */
const TINT_MIX = 0.7; // LOOK 21 DEC point 10: each depth reads as its own place (was 0.45)
/** How bright the far dark is (share of the depth's deep colour; the rest is black). */
const DEEP_BRIGHT = 0.16;
const BASE_SKY = new THREE.Color('#5a5f8a');

export interface MineDepth3d {
  /** A new depth: the lights, the background and the sign (at the spawn, world units). */
  set(depth: number, spawn: { x: number; z: number }): MineDepthLook;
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
  g.fillStyle = hex('oak');
  g.fillRect(6, 6, c.width - 12, c.height - 12);
  g.strokeStyle = hex(look.tint);
  g.lineWidth = 4;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = hex('outline');
  g.font = "bold 22px 'Pixelify Sans', monospace";
  g.fillText(`Depth ${look.depth}`, c.width / 2, 34);
  g.font = "bold 26px 'Pixelify Sans', monospace";
  g.fillText(look.name, c.width / 2, 70, c.width - 28);
}

export function createMineDepth3d(scene: THREE.Scene, hemi: THREE.HemisphereLight): MineDepth3d {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 100;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 }));
  post.position.y = 0.5;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.43, 0.06), [
    ...Array.from({ length: 4 }, () => new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 })),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }),
    new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 }),
  ]);
  board.position.y = 0.95;
  sign.add(post, board);
  scene.add(sign);
  let at = { x: 0, z: 0 };
  let placed = true;
  return {
    set(depth, spawn) {
      const look = mineDepthLook(depth);
      hemi.color.copy(BASE_SKY).lerp(new THREE.Color(hex(look.tint)), TINT_MIX);
      hemi.groundColor.set(hex(look.deep)).multiplyScalar(0.35);
      if (scene.background instanceof THREE.Color) scene.background.set(hex(look.deep)).multiplyScalar(DEEP_BRIGHT);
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
