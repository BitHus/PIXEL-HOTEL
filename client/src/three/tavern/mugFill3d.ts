import * as THREE from 'three';
import { itemColor } from '../core/itemColor.ts';

/** The mug under the spout fills with the glass: an ale column and a foam head in the empty mug (in the mug's own space). */
export class MugFill {
  readonly root = new THREE.Group();
  private readonly ale: THREE.Mesh;
  private readonly foam: THREE.Mesh;
  constructor(item: string) {
    this.ale = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 1, 10), new THREE.MeshStandardMaterial({ color: itemColor(item), roughness: 0.6 }));
    this.foam = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.05, 10), new THREE.MeshStandardMaterial({ color: '#f3ecda', roughness: 0.9 }));
    this.root.add(this.ale, this.foam);
  }
  set(level: number, over: boolean): void {
    this.root.visible = level > 0.03;
    const h = 0.2 * Math.min(1, level);
    this.ale.scale.y = h;
    this.ale.position.y = 0.025 + h / 2;
    this.foam.position.y = 0.025 + h + 0.015;
    this.foam.scale.set(over ? 1.5 : 1, over ? 1.7 : 1, over ? 1.5 : 1); // too full: it swells over the rim
  }
}
