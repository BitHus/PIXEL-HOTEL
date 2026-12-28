// WEAPONS IN THE HAND: every weapon is light to draw, has its own outline, and each kind really moves its own way.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { guestLook, HAND_WEAPONS, HOTEL_WALK_SPEED, type HandWeapon } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { type HeldId, HELD_IDS, lookOf, ramp4 } from './look3d.ts';
import { ACTION_MS } from './pose3d.ts';
import { heldModel, isSword, weaponKindOf } from './held3d.ts';

const heldId = (w: HandWeapon): HeldId => `fight_${w.id}` as HeldId;
const DT = 1 / 60;
/** The way the weapon points (doll at 0 looks along +z) `k` into a blow, and where the fist is. */
function aim(id: HeldId, g: 'slash1' | 'slash2' | 'slash3', k: number): { dir: THREE.Vector3; at: THREE.Vector3 } {
  const c = new Character({ ...lookOf(guestLook(3)), skin: ramp4('skin'), topColor: ramp4('forest') }, { x: 0, y: 0 }, HOTEL_WALK_SPEED, 1);
  c.hold(id);
  let t = 5;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s / DT); i++) c.update(DT, (t += DT)); };
  run(1);
  c.gesture(g, ACTION_MS[g]);
  run((ACTION_MS[g] * k) / 1000);
  c.root.updateMatrixWorld(true);
  const m = c.heldModel!;
  const at = m.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(0, 1, 0).transformDirection(m.matrixWorld);
  c.dispose();
  return { dir, at };
}
const deg = (r: number): number => (r * 180) / Math.PI;

describe('weapons in the hand', () => {
  it('each has a model for the fist, at most 500 triangles, and is a fighting weapon of its kind', () => {
    for (const w of HAND_WEAPONS) {
      const id = heldId(w);
      expect(HELD_IDS).toContain(id);
      expect(isSword(id)).toBe(true);
      expect(weaponKindOf(id)).toBe(w.kind);
      let tris = 0;
      heldModel(id).traverse((o) => { if (o instanceof THREE.Mesh) tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; });
      expect(tris, w.id).toBeLessThanOrEqual(500);
      expect(tris, w.id).toBeGreaterThan(80);
    }
    expect(weaponKindOf('sword')).toBe('sword');
    expect(weaponKindOf('fight_sword_iron')).toBe('sword');
  });

  it('a spear stabs: at the blow the point is straight ahead of the doll, within 12 degrees', () => {
    for (const g of ['slash1', 'slash2'] as const) {
      const { dir } = aim('fight_boar_spear' as HeldId, g, 0.36);
      expect(Math.abs(deg(Math.atan2(dir.x, dir.z))), `${g} aside`).toBeLessThan(12);
      expect(Math.abs(deg(Math.asin(dir.y))), `${g} up or down`).toBeLessThan(25);
    }
    // and it is a thrust: the fist goes forward from the wind-up to the blow
    expect(aim('fight_boar_spear' as HeldId, 'slash1', 0.36).at.z - aim('fight_boar_spear' as HeldId, 'slash1', 0.13).at.z).toBeGreaterThan(0.25);
  });

  it('a mace comes down: from high over the hand to below it', () => {
    for (const g of ['slash1', 'slash3'] as const) {
      expect(aim('fight_oak_cudgel' as HeldId, g, 0.15).dir.y).toBeGreaterThan(0.5);
      expect(aim('fight_oak_cudgel' as HeldId, g, 0.36).dir.y).toBeLessThan(0.1);
    }
  });

  it('no two kinds make the same first blow', () => {
    const kinds = ['fight_tavern_sword', 'fight_woodland_axe', 'fight_oak_cudgel', 'fight_boar_spear'] as HeldId[];
    const ways = kinds.map((id) => [0.13, 0.36].map((k) => aim(id, 'slash1', k).dir));
    ways.forEach((a, i) => ways.slice(i + 1).forEach((b) => expect(Math.max(...a.map((d, n) => deg(d.angleTo(b[n]!)))) > 20, `${kinds[i]}`).toBe(true)));
  });
});

describe('switching weapons in the crypt', () => {
  it('shows the new weapon at once, also when you came in with another tool in the hand', () => {
    const c = new Character({ ...lookOf(guestLook(3)), skin: ramp4('skin'), topColor: ramp4('forest') }, { x: 0, y: 0 }, HOTEL_WALK_SPEED, 1);
    c.equipTool('axe');
    c.hold('fight_boar_spear' as HeldId); // the crypt puts your weapon in the hand
    c.equipTool('pickaxe'); // a tool that is no weapon does not push it away
    expect(c.held).toBe('fight_boar_spear');
    c.equipTool('fight_oak_cudgel' as HeldId);
    expect(c.held).toBe('fight_oak_cudgel');
    c.equipTool('sword');
    expect(c.held).toBe('sword');
  });
});
