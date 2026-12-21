import {
  BUILD_CELL, CROP_TYPES, DROP_POP_HEIGHT_PX, DROP_POP_MS, GEMS_GAIN_ID, SHOP_TICK_MS,
  type GainList, type Plant, type RealmCell,
} from '@pixel-hotel/shared';
import { FLY_IN_S, flyCurve } from './gemLook.ts';

type Position = { x: number; y: number; z: number };
type Chip = { at: RealmCell; amount: number; born: number; timeout: ReturnType<typeof setTimeout> };

// The harvest already paid. This short visual hop has no drop id, pickup call, persistence or wallet writes.
export const CATCH_MS = DROP_POP_MS + SHOP_TICK_MS + FLY_IN_S * 1000;
export function createHarvestGems() {
  const chips = new Set<Chip>();
  let sync = () => {};
  // There is at most one realmHit request (actNow's busy guard). Never guess an amount from the seed or chances.
  let checking: { held: number; inAir: number; timer: ReturnType<typeof setTimeout> } | undefined;
  const crop = (p?: Plant) => p && !p.with && CROP_TYPES.some(c => c.seed === p.seed);
  function clear() {
    const held = checking?.held;
    if (checking) clearTimeout(checking.timer);
    checking = undefined;
    if (!chips.size && !held) return;
    for (const chip of chips) clearTimeout(chip.timeout);
    chips.clear();
    sync();
  }
  return {
    onSkip(update: () => void) { sync = update; },
    // A wallet snapshot can precede the harvest reply. Only hold the unaccounted rise during that request.
    beforeHit(plant: Plant | undefined, inAir: number) {
      if (!crop(plant)) return;
      const check = { held: 0, inAir, timer: setTimeout(() => {
        if (checking !== check) return;
        checking = undefined;
        if (check.held) sync();
      }, 1200) };
      checking = check;
      return () => {
        clearTimeout(check.timer);
        if (checking !== check) return !check.held;
        checking = undefined;
        // The switch registers the exact confirmed reward synchronously, before this deferred reconciliation.
        if (check.held) queueMicrotask(() => { if (!chips.size) sync(); });
        return true;
      };
    },
    observe(rise: number, inAir: number) {
      if (!checking || rise <= 0) return;
      const known = Math.max(0, inAir - checking.inAir);
      checking.held += Math.max(0, rise - known);
      checking.inAir = inAir;
    },
    pending: () => {
      let n = checking?.held ?? 0;
      for (const chip of chips) n += chip.amount;
      return n;
    },
    clear,
    // A timed-out confirmation is already represented by the real wallet total. Keep non-money popups.
    withoutGems(gains: GainList) { return gains.filter(g => g.itemId !== GEMS_GAIN_ID); },
    start(at: RealmCell, plant: Plant | undefined, gains: GainList, now: number): GainList {
      if (!crop(plant)) return gains;
      const amount = gains.reduce((n, g) => n + (g.itemId === GEMS_GAIN_ID ? g.count : 0), 0);
      if (amount <= 0) return gains;
      // If rendering stops, release the display even without another frame. Never replay a pickup after loading.
      const timeout = setTimeout(clear, CATCH_MS + 250);
      chips.add({ at, amount, born: now, timeout });
      return gains.filter(g => g.itemId !== GEMS_GAIN_ID);
    },
    draw(now: number, me: Position, gem: (amount: number, x: number, y: number, z: number, spin: number, scale: number, sparkle: number) => void,
      fly: (amount: number) => void, spot?: (amount: number, x: number, groundY: number, z: number, scale: number) => void) {
      for (const chip of chips) {
        const age = Math.max(0, now - chip.born);
        if (age >= CATCH_MS) {
          clearTimeout(chip.timeout);
          chips.delete(chip);
          if (age > CATCH_MS + 250) sync();
          else fly(chip.amount);
          continue;
        }
        // Match the material pop, settle beside it for one tick, then follow the moving avatar.
        const k = Math.min(1, age / DROP_POP_MS);
        const x = chip.at.x + 0.5 + 0.52 * k, z = chip.at.z + 0.5;
        const y = chip.at.y + 1 + 4 * k * (1 - k) * DROP_POP_HEIGHT_PX / BUILD_CELL;
        const c = flyCurve((age - DROP_POP_MS - SHOP_TICK_MS) / (1000 * FLY_IN_S));
        // Give the small crop gem room and one glint on the ground, fade both before it crosses the face.
        const ground = k * Math.max(0, 1 - c.p * 2);
        gem(chip.amount, x + (me.x - x) * c.p, y + (me.y + 0.9 - y) * c.p + c.lift,
          z + (me.z - z) * c.p, age / 115, (1.55 + 0.5 * ground) * c.scale, 0.9 * ground);
        // G3: its coloured light spot on the block top while it sits there (gone as it leaves for the avatar)
        if (ground > 0.3) spot?.(chip.amount, x, chip.at.y + 1, z, 1.6);
      }
    },
  };
}

export const harvestGems = createHarvestGems();
