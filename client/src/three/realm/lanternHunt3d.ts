// DC15 LANTERN HUNT (3D, draws only): the hidden glimmers of the realm island. Spots and found flags come with realmDropsStep
// (view.lanterns; the rule is shared/src/realm/lanternHunt.ts). A glimmer you have not found shows only within SEE blocks of the avatar: a
// small warm diamond that bobs and pulses. A found one becomes a tiny lamp (post + glowing box). Cosmetic.
import * as THREE from 'three';
import { paletteColor, type RealmDropsView } from '@pixel-hotel/shared';
import { prefersReducedMotion } from '../core/drawer3d.ts';

const SEE = 9;
type Lanterns = NonNullable<RealmDropsView['lanterns']>;

interface Spot {
  g: THREE.Group;
  glimmer: THREE.Mesh;
  lamp: THREE.Group;
  x: number;
  z: number;
  found: boolean;
}

export function createLanternHunt3d(parent: THREE.Object3D, avatar: () => { x: number; y: number; z: number }) {
  const root = new THREE.Group();
  root.name = 'lanternHunt';
  parent.add(root);
  const warm = new THREE.MeshBasicMaterial({ color: paletteColor('gold'), transparent: true, opacity: 0.85 });
  const post = new THREE.MeshStandardMaterial({ color: paletteColor('oak') });
  const spots = new Map<number, Spot>();
  const glimmerGeo = new THREE.OctahedronGeometry(0.16, 0);

  function build(p: Lanterns['spots'][number]): Spot {
    const g = new THREE.Group();
    g.position.set(p.x + 0.5, p.y + 1, p.z + 0.5);
    const glimmer = new THREE.Mesh(glimmerGeo, warm);
    glimmer.position.y = 0.6;
    const lamp = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), post);
    stick.position.y = 0.35;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), warm);
    box.position.y = 0.8;
    lamp.add(stick, box);
    g.add(glimmer, lamp);
    root.add(g);
    return { g, glimmer, lamp, x: p.x + 0.5, z: p.z + 0.5, found: p.found };
  }

  return {
    /** Takes the spots of a drops step (builds a spot once, then only flips its found flag). */
    take(v: Lanterns | undefined): void {
      if (!v) return;
      for (const p of v.spots) {
        const s = spots.get(p.i) ?? build(p);
        spots.set(p.i, s);
        s.found = p.found;
      }
    },
    update(t: number): void {
      const me = avatar();
      const calm = prefersReducedMotion();
      for (const s of spots.values()) {
        s.g.visible = s.found || Math.hypot(s.x - me.x, s.z - me.z) <= SEE;
        s.glimmer.visible = !s.found;
        s.lamp.visible = s.found;
        if (!s.g.visible || s.found) continue;
        s.glimmer.rotation.y = t * 1.6;
        s.glimmer.position.y = 0.6 + (calm ? 0 : Math.sin(t * 2 + s.x) * 0.08);
        s.glimmer.scale.setScalar(calm ? 1 : 0.8 + 0.3 * Math.sin(t * 3 + s.z));
      }
    },
    dispose(): void {
      parent.remove(root);
      warm.dispose();
      post.dispose();
      glimmerGeo.dispose();
    },
  };
}
