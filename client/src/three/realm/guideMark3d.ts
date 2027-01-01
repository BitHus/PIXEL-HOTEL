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
  // FIRST HOUR 18 DEC (tester at night: 'no block is marked'; the thin box read like the aim box): a gold arrow bobs over an active mark
  // (+1 draw call while shown). Not over a calm mark (a plant still growing).
  const arrowGeo = new THREE.ConeGeometry(0.3, 0.55, 4);
  arrowGeo.rotateX(Math.PI); // the tip points down at the mark
  const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0xfeae34, depthTest: false }));
  arrow.name = 'landMarkArrow';
  arrow.renderOrder = 7;
  arrow.visible = false;
  parent.add(arrow);
  let arrowY = 0;
  /** The aim box shows instead (guideMarkPlan.ts aimLeads). */
  let away = false;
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
      group.visible = next !== null && !away;
      arrow.visible = group.visible && !next!.calm;
      if (!next) return;
      const s = LAND_MARK_SIZE[next.flat ? 'top' : next.shape];
      const y = next.flat ? next.cell.y + 1 : next.at.y;
      group.position.set(next.at.x, y, next.at.z);
      arrowY = y + s.y / 2 + 1.1; // above the avatar's head height, so the body never hides it
      arrow.position.set(next.at.x, arrowY, next.at.z);
      group.scale.set(s.x, s.y, s.z);
      line.opacity = next.calm ? 0.45 : 0.9;
    },
    /** ONE HIGHLIGHT: steps away while the aim box shows; what is marked stays the same. */
    yield(on: boolean): void {
      away = on;
      group.visible = mark !== null && !away;
      arrow.visible = group.visible && !mark!.calm;
    },
    /** Once a frame: the pulse (`still` = reduced motion). */
    update(t: number, still: boolean): void {
      if (mark) fill.opacity = landMarkGlow(t, mark.calm, still);
      if (arrow.visible) {
        arrow.position.y = arrowY + (still ? 0 : 0.12 * Math.sin(t * 4));
        arrow.rotation.y = still ? 0 : t * 1.5;
      }
    },
  };
}

export type LandMark3d = ReturnType<typeof createLandMark3d>;
