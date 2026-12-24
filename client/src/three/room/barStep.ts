import * as THREE from 'three';
import { footprintRect, getFurnitureType, rectInsideFloor, rectsOverlap, type Facing, type FurnitureItem, type Rect, type PaletteName, type Room } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { mat, U } from '../kit.ts';
import { BEAM, BOARD, BOARD_LIT } from './shell/tones.ts';

export const BAR_STEP_Y = 0.38;
export type BarStep = Rect & { facing: Facing };

/** One staff cell per modular bar. The wider guest exclusion zone also includes the kitchen. */
export function barSteps(room: Room, items: readonly FurnitureItem[], hidden: ReadonlySet<number>): BarStep[] {
  if (room.kind !== 'shop') return [];
  const floor = items.filter(i => i.roomId === room.id && i.onItemUid === null && !getFurnitureType(i.typeId).wall);
  const occupied = floor.map(i => footprintRect(i));
  const steps: BarStep[] = [];
  for (const bar of floor) {
    if (bar.typeId !== 'bar' || bar.rot || hidden.has(bar.uid)) continue;
    const step = { ...footprintRect(bar), facing: bar.facing };
    if (bar.facing === 'down') step.y -= U;
    if (bar.facing === 'up') step.y += U;
    if (bar.facing === 'right') step.x -= U;
    if (bar.facing === 'left') step.x += U;
    if (!rectInsideFloor(room, step) || occupied.some(r => rectsOverlap(r, step)) || steps.some(r => rectsOverlap(r, step))) continue;
    if (!hasBlock(room, step)) steps.push(step);
  }
  return steps;
}

function hasBlock(room: Room, step: Rect): boolean {
  for (let r = Math.floor(step.y / U); r * U < step.y + step.h; r++)
    for (let c = Math.floor(step.x / U); c * U < step.x + step.w; c++) {
      const key = `${c},${r}`;
      if (room.blocks[key]?.length || room.plants[key]) return true;
    }
  return false;
}

const box = new THREE.BoxGeometry();
const face = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);

/** Floor batch only. The bar's picking model and tap bounds stay exactly one cell deep. */
export function barStepMeshes(steps: readonly BarStep[]): THREE.Mesh[] {
  const parts: THREE.Mesh[] = [];
  for (const s of steps) {
    const frame = new THREE.Group();
    frame.position.set((s.x + s.w / 2) / U, 0, (s.y + s.h / 2) / U);
    frame.rotation.y = YAW[s.facing];
    const base = new THREE.Mesh(box, BEAM);
    base.scale.set(1, BAR_STEP_Y - 0.006, 1);
    base.position.y = base.scale.y / 2;
    base.receiveShadow = true;
    frame.add(base);
    parts.push(base);
    const top = (color: PaletteName | THREE.Material, x: number, z: number, w: number, d: number, y: number) => {
      const m = new THREE.Mesh(face, typeof color === 'string' ? mat(color) : color);
      m.scale.set(w, 1, d);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      frame.add(m);
      parts.push(m);
    };
    for (let i = 0; i < 4; i++) top(i % 2 ? BOARD : BOARD_LIT, 0, i / 4 - 0.375, 0.986, 0.231, BAR_STEP_Y);
    top('gold', 0, -0.44, 1, 0.035, BAR_STEP_Y + 0.004);
    for (const x of [-0.4, 0.4]) top('butter', x, -0.44, 0.056, 0.056, BAR_STEP_Y + 0.008);
    frame.updateMatrixWorld();
  }
  return parts;
}
