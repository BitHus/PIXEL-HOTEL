// LAND MARKS in the realm (3D): the guide's mark on a block, a block top, a drop or a plant while a "Your land" step is open
// (NOTES GUIDE V2 YOUR LAND). The I2a punch glow's look (realmArrival3d.ts: one translucent amber box + its edges, drawn over the
// terrain, pulsing), sized by what it marks; a CALM mark (a plant still growing) is dimmer and still, reduced motion = a still mark.
// 2 draw calls while shown, none when hidden. Draw only: guideMarkPlan.ts picks the target, realm3d.ts feeds it.
import * as THREE from 'three';
import { LAND_MARK_SIZE, type LandMark, landMarkGlow, sameLandMark } from './guideMarkPlan.ts';

export function createLandMark3d(parent: THREE.Object3D) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const fill = new THREE.MeshBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false });
  const line = new THREE.LineBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.9, depthTest: false });
  const group = new THREE.Group();
  group.name = 'landMark';
  group.add(new THREE.Mesh(geo, fill), new THREE.LineSegments(new THREE.EdgesGeometry(geo), line));
  group.renderOrder = 6;
  group.visible = false;
  parent.add(group);
  let mark: LandMark | null = null;

  return {
    group,
    /** The mark now (null = none). */
    get mark(): LandMark | null {
      return mark;
    },
    /** Sets what is marked (null hides it). The same mark again changes nothing. */
    set(next: LandMark | null): void {
      if (sameLandMark(mark, next)) return;
      mark = next;
      group.visible = next !== null;
      if (!next) return;
      const s = LAND_MARK_SIZE[next.shape];
      group.position.set(next.at.x, next.at.y, next.at.z);
      group.scale.set(s.x, s.y, s.z);
      line.opacity = next.calm ? 0.45 : 0.9;
    },
    /** Once a frame: the pulse (`still` = reduced motion). */
    update(t: number, still: boolean): void {
      if (mark) fill.opacity = landMarkGlow(t, mark.calm, still);
    },
  };
}

export type LandMark3d = ReturnType<typeof createLandMark3d>;
