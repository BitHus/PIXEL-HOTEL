// Dev only (`node tools/drop-sheet.mjs`): one picture of a ground drop, in any light and from any side, as it lies there (on its rank ring), at any size.
import * as THREE from 'three';
import { getMaterialType, isMaterialId, type Rank } from '@pixel-hotel/shared';
import { dropModel } from '../fx/dropShapes.ts';
import { ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { cost, SPOT, tile, type LightId } from './shotKit.ts';

export interface DropShot { items: string[]; yaw: number; size: number; half: number; light: LightId; grey?: boolean; clay?: boolean; gap?: number; scale?: number }

/** The items beside each other, seen from `yaw` degrees past the game's own view; grey = without colour. */
export function dropShot(o: DropShot): { png: string; tris: number; calls: number } {
  const root = new THREE.Group();
  root.position.copy(SPOT);
  const yaw = ISO_YAW0 + (o.yaw * Math.PI) / 180;
  o.items.forEach((id, i) => {
    const rank: Rank = isMaterialId(id) ? ((getMaterialType(id) as { rank?: Rank; rarity?: Rank }).rank ?? (getMaterialType(id) as { rarity?: Rank }).rarity ?? 'common') : 'common';
    const g = dropModel(id, rank);
    const x = (i - (o.items.length - 1) / 2) * (o.gap ?? 0);
    g.position.set(Math.cos(yaw) * x, 0, -Math.sin(yaw) * x);
    g.scale.setScalar(o.scale ?? 1);
    root.add(g);
  });
  const v = { yaw, pitch: ISO_PITCH, half: o.half, centre: SPOT.clone().setY(0.15 * (o.scale ?? 1)) };
  const c = tile(root, v, Math.round(o.size * (o.gap ? (o.items.length * o.gap) / (o.half * 2) + 0.1 : 1)), o.size, { light: o.light, supersample: o.size < 120 ? 1 : 2, ...(o.clay && { clay: true }) });
  if (o.grey) {
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = '#808080';
    g.fillRect(0, 0, c.width, c.height);
  }
  return { png: c.toDataURL(), ...cost(root, v) };
}
