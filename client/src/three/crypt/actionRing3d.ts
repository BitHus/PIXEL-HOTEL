// TWO THUMBS: the ring under the enemy the ACTION button would hit (within ACTION_RING_PX; crypt/actionAim.ts ringTarget). One flat mesh,
// one draw call, unlit.
// ICONS R11 look (artist): a ground TARGET MARK in the candle family of the HUD (the ACTION disc's candle rim): a soft ink halo so it
// reads on the light mine floor and the dark crypt alike, a gold ring with a butter top-left lip (light from the top-left, like the
// icons), and four short butter brackets outside it (diagonals); a soft pulse (reduced motion: still; no spin, so the lit lip stays top-left). Drawn once into a 128 px canvas texture.
import * as THREE from 'three';
import { hex } from '../kit.ts';

/** World units: the mark's plane (the ring itself is ~0.36-0.43, as the placeholder was). */
const SIZE = 1.1;

/** `shut` = what will not give way (1 Jan): a broken grey ring without brackets, so the shape tells it too, not only the colour. */
function markTexture(shut = false): THREE.CanvasTexture {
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
  ring(0.395, 0.16, `rgba(24, 20, 37, ${shut ? 0.8 : 0.38})`); // ink halo
  if (shut) for (let i = 0; i < 8; i++) ring(0.395, 0.08, hex('white'), (i * Math.PI) / 4, (i * Math.PI) / 4 + 0.42);
  else {
    ring(0.395, 0.07, hex('gold')); // the ring
    ring(0.4, 0.03, hex('butter'), Math.PI * 0.6, Math.PI * 1.4); // lit lip: canvas left = world -x = screen top-left at the game yaw
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      ring(0.5, 0.1, 'rgba(24, 20, 37, 0.38)', a - 0.24, a + 0.24);
      ring(0.5, 0.05, hex('butter'), a - 0.22, a + 0.22);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class ActionRing3d {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;
  /** The same mark, faint, through what stands in front of it. */
  private readonly ghost: THREE.MeshBasicMaterial | null = null;
  private readonly open = markTexture();
  private shut: THREE.CanvasTexture | null = null;

  /** `through` = in the mine the rocks stand so close that they hide the mark of the one behind: it shines through them a little. */
  constructor(scene: THREE.Scene, through = false) {
    this.mat = new THREE.MeshBasicMaterial({ map: this.open, transparent: true, opacity: 0.95, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), this.mat);
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    if (through) {
      this.ghost = new THREE.MeshBasicMaterial({ map: this.open, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false });
      const g = new THREE.Mesh(this.mesh.geometry, this.ghost);
      g.renderOrder = 3;
      this.mesh.add(g);
    }
    scene.add(this.mesh);
  }

  /** Units position on the ground (null hides it); t = clock s for a soft pulse (off with reduced motion). size = wider round a rock. */
  show(at: { x: number; z: number; size?: number; shut?: boolean } | null, t: number, reduced: boolean): void {
    this.mesh.visible = at !== null;
    if (!at) return;
    this.mesh.position.set(at.x, 0.03, at.z);
    this.mat.map = at.shut ? (this.shut ??= markTexture(true)) : this.open;
    if (this.ghost) this.ghost.map = this.mat.map;
    const k = (at.size ?? 1) * (reduced ? 1 : 1 + Math.sin(t * 5) * 0.04);
    this.mesh.scale.set(k, 1, k);
  }
}
