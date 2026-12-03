// TWO THUMBS: the ring under the enemy the ACTION button would hit (within ACTION_RING_PX; crypt/actionAim.ts ringTarget). One flat mesh,
// one draw call, unlit.
// ICONS R11 look (artist): a ground TARGET MARK in the candle family of the HUD (the ACTION disc's candle rim): a soft ink halo so it
// reads on the light mine floor and the dark crypt alike, a gold ring with a butter top-left lip (light from the top-left, like the
// icons), and four short butter brackets outside it (diagonals); a soft pulse (reduced motion: still; no spin, so the lit lip stays top-left). Drawn once into a 128 px canvas texture.
import * as THREE from 'three';
import { hex } from '../kit.ts';

/** World units: the mark's plane (the ring itself is ~0.36-0.43, as the placeholder was). */
const SIZE = 1.1;

function markTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const mid = S / 2;
  const px = S / SIZE; // canvas px per world unit
  const ring = (r: number, w: number, style: string, from = 0, to = Math.PI * 2): void => {
    g.beginPath();
    g.arc(mid, mid, r * px, from, to);
    g.lineWidth = w * px;
    g.strokeStyle = style;
    g.stroke();
  };
  ring(0.395, 0.16, 'rgba(24, 20, 37, 0.38)'); // ink halo
  ring(0.395, 0.07, hex('gold')); // the ring
  ring(0.4, 0.03, hex('butter'), Math.PI * 0.6, Math.PI * 1.4); // lit lip: canvas left = world -x = screen top-left at the game yaw
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    ring(0.5, 0.1, 'rgba(24, 20, 37, 0.38)', a - 0.24, a + 0.24);
    ring(0.5, 0.05, hex('butter'), a - 0.22, a + 0.22);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class ActionRing3d {
  readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshBasicMaterial({ map: markTexture(), transparent: true, opacity: 0.95, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), mat);
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Units position on the ground (null hides it); t = clock s for a soft pulse (off with reduced motion). */
  show(at: { x: number; z: number } | null, t: number, reduced: boolean): void {
    this.mesh.visible = at !== null;
    if (!at) return;
    this.mesh.position.set(at.x, 0.03, at.z);
    const k = reduced ? 1 : 1 + Math.sin(t * 5) * 0.04;
    this.mesh.scale.set(k, 1, k);
  }
}
