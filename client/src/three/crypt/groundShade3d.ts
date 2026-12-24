// SEE WHERE THEY STAND (24 Dec): a soft dark spot on the floor under every foe in sight (your doll has its own). Nothing in the crypt throws a
// shadow, so they hung in front of the stones; now each has its own foot on the floor, and a bat's spot shows where it flies.
// One instanced quad, one draw call; dark over the floor, never light.
import * as THREE from 'three';

const MAX = 32;

function spotTexture(): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.min(1, Math.hypot(x - 15.5, y - 15.5) / 15.5);
    data[(y * n + x) * 4 + 3] = Math.round(255 * Math.min(1, (1 - r) * 1.9));
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class GroundShade3d {
  private readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private n = 0;

  constructor(parent: THREE.Object3D) {
    const mat = new THREE.MeshBasicMaterial({ map: spotTexture(), color: '#0b0a12', transparent: true, opacity: 0.62, depthWrite: false, fog: false });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, MAX);
    this.mesh.name = 'ground-shade';
    this.mesh.renderOrder = 2; // over the floor and its light pools, under the danger shapes
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.mesh.count = 0;
    parent.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  /** A body at (x, z) with this radius; `up` = how high it flies: the spot gets smaller. */
  spot(x: number, z: number, radius: number, up = 0): void {
    if (this.n >= MAX) return;
    const r = radius * 1.35 * (1 - Math.min(0.5, up * 0.35));
    this.mesh.setMatrixAt(this.n++, this.m.makeScale(r, 1, r).setPosition(x, 0.085, z));
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
