import { BUILD_CELL, DEFAULT_NEW_PLAYER, getFurnitureType, seatSpots } from '@pixel-hotel/shared';
import { Box3, SkinnedMesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Character } from '../../character.ts';
import { furnitureModel } from '../../models.ts';
import { seatHeight } from '../../tavern/guestPose.ts';
import { lookOf } from '../look3d.ts';
import { BlockyBuilder } from './builder.ts';
import { buildShoes } from './clothes.ts';
import { DEFAULT_SEAT_Y } from './seatDefaults.ts';
import { SHOES } from './slots.ts';

// Actual tops of the visible cushions. The chair and high stool rise above the animation anchors.
const seats = [['chair', 0.525], ['bar_stool', 0.695], ['bench', 0.46], ['waiting_bench', 0.52]] as const;
const at = { x: 0, y: 0 };
const table = getFurnitureType('table');
const box = new Box3().setFromObject(furnitureModel(table.id, table.w, table.d), true);
const nearest = Math.min(0.5 + table.w / (2 * BUILD_CELL) + box.min.x, 0.5 + table.d / (2 * BUILD_CELL) + box.min.z);

it.each(['', ...Object.keys(SHOES)])('the seated doll clears the cushion and stands up in the same shoes (%s)', (style) => {
  const look = lookOf(DEFAULT_NEW_PLAYER.look, false);
  const f = new BlockyBuilder();
  if (style) {
    look.shoesStyle = style;
    SHOES[style]!(f, 'tan', 'oak');
  } else buildShoes(f, look);
  const { geo } = f.bake();
  const c = new Character(look, at, 60, 2);
  const p = new Vector3();
  const bounds = (checkGap = false) => {
    let front = Infinity, back = -Infinity;
    c.root.updateMatrixWorld(true);
    const box = new Box3();
    const pos = geo.getAttribute('position');
    const skin = geo.getAttribute('skinIndex');
    c.root.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const { bones, boneInverses } = o.skeleton;
      for (const bone of bones) {
        if (/^(thigh|shin)/.test(bone.name)) expect(bone.scale.toArray()).toEqual([1, 1, 1]);
      }
      for (let i = 0; i < pos.count; ++i) {
        const j = skin.getX(i);
        p.fromBufferAttribute(pos, i).applyMatrix4(boneInverses[j]!).applyMatrix4(bones[j]!.matrixWorld);
        box.expandByPoint(p);
        if (bones[j]!.name === 'shinL') front = Math.min(front, p.z);
        if (bones[j]!.name === 'shinR') back = Math.max(back, p.z);
      }
    });
    expect(box.isEmpty()).toBe(false);
    if (checkGap) {
      expect(Number.isFinite(front - back)).toBe(true);
      expect(front - back).toBeGreaterThan(0.01);
    }
    return box;
  };
  c.update(0.1, 0);
  const standing = bounds();
  for (const [seat, top] of seats) {
    c.sit(at, 0, seatHeight(seat) ?? DEFAULT_SEAT_Y);
    c.update(0.1, 0);
    const seated = bounds(style === 'gilded_slippers');
    expect(seated.min.y, seat).toBeGreaterThan(top);
    const type = getFurnitureType(seat);
    const spot = seatSpots({ x: 0, y: type.d / 2, facing: 'down' }, type)[0]!;
    expect(nearest - seated.max.z - spot.y / BUILD_CELL, seat).toBeGreaterThan(0.07);
    expect(Math.max(-seated.min.x, seated.max.x), seat).toBeLessThan(0.5);
  }
  c.seated = false;
  for (let i = 0; i < 80; ++i) c.update(1 / 60, 0);
  const back = bounds();
  expect(back.min.distanceTo(standing.min)).toBeLessThan(1e-6);
  expect(back.max.distanceTo(standing.max)).toBeLessThan(1e-6);
  geo.dispose();
  c.dispose();
});
