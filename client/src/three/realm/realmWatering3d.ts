// FV7 WATERING CAN in the realm (docs/PLAN-FARM-REVIVAL-4DEC.md FV7; rule shared/src/watering.ts, GameAPI realmWater / getWateringCan /
// realmRain). Nothing here decides what is allowed:
// - THE CAN (forged gear 'watering_can'; shown only while watering is on: WATERING_ENABLED or the ?water=1 trial) is a hotbar TOOL like
//   the bucket (game/inventory3d.ts tool slots, CAN_TOOL). While it is in hand a tap on a plant's host block (or the plant over it) waters
//   it; the Action button waters the young plant in front (else the nearest one in reach). 'walk' walks closer and tries once more.
// - WATERED: droplets burst over the plant, the pour voice plays, the realm view is re-read (the grow ring and the plant's wet soil patch,
//   realmPlants3d.ts, follow the saved plant). Refusals are quiet toasts ('' = say nothing).
// - RAIN (LW7): while the sky rains the realm asks realmRain at most every RAIN_POLL_MS (the API checks the weather itself).
import {
  canWater,
  feetCell,
  inRealmReach,
  parseRealmKey,
  realmKey,
  type GameAPI,
  type Plant,
  type RealmCell,
  type RealmChunkList,
  type RealmResult,
  type Weather,
} from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { RealmFx } from './realmFx.ts';
import type { RealmWalker } from './realmWalker.ts';

/** The realm tool id of the watering can (never an item id: the realm input's tool string while the can is in hand). */
export const CAN_TOOL = '@can';

/** While it rains, the realm asks the API to rain on the plants at most this often (a plant may reach its next stage meanwhile). */
export const RAIN_POLL_MS = 20_000;

/** Friendly words for every watering refusal. '' = say nothing. */
export const CAN_REFUSALS: Readonly<Record<string, string>> = {
  off: 'Watering is not open yet.',
  no_can: 'Forge a watering can at the forge first.',
  watered: 'Already watered: water it again when it grows.',
  ripe: 'It is ripe: punch it to harvest.',
  spliced: 'A spliced plant grows on its own.',
  no_plant: 'Tap a young plant to water it.',
  reach: 'There is no way to that plant.',
  cooldown: '',
  outside: '',
};

/** The words for a refusal (unknown problems get a plain line). Pure. */
export function canRefusal(problem: string): string {
  return CAN_REFUSALS[problem] ?? 'That does not work here.';
}

/** The plant host a tap on `hit` means: the hit block when a plant stands on it, else the block under the hit cell (a tap on the plant). */
export function hostOfTap(plants: Readonly<Record<string, Plant>>, hit: RealmCell): RealmCell | null {
  if (plants[realmKey(hit)]) return { x: hit.x, y: hit.y, z: hit.z };
  const below = { x: hit.x, y: hit.y - 1, z: hit.z };
  return plants[realmKey(below)] ? below : null;
}

/**
 * The Action button's plant: the host in front of the feet (the floor ahead), then under the feet, then the nearest plant in reach that
 * can take a watering now (`on` = watering switched on). Null = none. Pure.
 */
export function plantInFront(
  plants: Readonly<Record<string, Plant>>,
  body: { x: number; y: number; z: number },
  facing: { x: number; z: number },
  at: number,
  on: boolean,
  bonus = 0,
): RealmCell | null {
  const f = feetCell(body);
  const ahead = { x: Math.floor(body.x + facing.x * 0.9), y: f.y - 1, z: Math.floor(body.z + facing.z * 0.9) };
  for (const c of [ahead, { x: f.x, y: f.y - 1, z: f.z }]) if (canWater(plants[realmKey(c)], at, on)) return c;
  let best: RealmCell | null = null;
  let bestD = Infinity;
  for (const [k, p] of Object.entries(plants)) {
    const c = parseRealmKey(k);
    if (!c || !canWater(p, at, on) || !inRealmReach(f, c, bonus)) continue;
    const d = Math.hypot(c.x + 0.5 - body.x, c.z + 0.5 - body.z);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** RAIN: ask the API now? Only while it rains, and RAIN_POLL_MS after the last ask (a new rain asks at once). Pure. */
export function rainDue(weather: Weather | null, lastAskMs: number | null, nowMs: number): boolean {
  if (weather !== 'rain') return false;
  return lastAskMs === null || nowMs - lastAskMs >= RAIN_POLL_MS;
}

export interface RealmWatering3dHooks {
  api: GameAPI;
  toast: Toast;
  walker(): RealmWalker | null;
  fx(): RealmFx | null;
  /** The saved realm's plants now (the client's copy). */
  plants(): Readonly<Record<string, Plant>>;
  /** The API clock (ms). */
  now(): number;
  /** The side-reach bonus (Long arms). */
  bonus(): number;
  /** The pour voice (audio3d.sfx 'pourWater'). */
  sound(): void;
  /** Re-read the realm (plants, the grow ring) after a watering. */
  refresh(changed: RealmChunkList): Promise<void>;
  /** The can went into / out of the avatar's hand (the held model). */
  hold(on: boolean): void;
  /** The realm is still on screen. */
  active(): boolean;
}

/** The droplet colour (linear rgb), the bucket's splash blue. */
const DROPS: [number, number, number] = [0.45, 0.72, 0.95];

export function createRealmWatering3d(h: RealmWatering3dHooks) {
  let can = { on: false, owned: false };
  let busy = false;
  let rainAskedAt: number | null = null;
  let lastWeather: Weather | null = null;

  async function sync(): Promise<void> {
    can = await h.api.getWateringCan();
  }

  function say(problem: string, quiet: boolean): void {
    const text = canRefusal(problem);
    if (text && !quiet) h.toast(text);
  }

  /** One watering of the plant on `host`; a 'walk' walks closer and tries once more. */
  async function water(host: RealmCell, retry = true, quiet = false): Promise<RealmResult | null> {
    if (busy) return null;
    busy = true;
    let res: RealmResult;
    try {
      res = await h.api.realmWater(host);
    } finally {
      busy = false;
    }
    if (!h.active()) return res;
    if (res.kind === 'walk') {
      if (retry) h.walker()?.follow(res.path, () => void water(host, false, quiet));
      return res;
    }
    if (res.kind === 'refused') {
      if (res.problem === 'no_can' || res.problem === 'off') void sync();
      say(res.problem, quiet);
      return res;
    }
    if (res.kind !== 'watered') return res;
    h.walker()?.faceTo(host.x + 0.5, host.z + 0.5);
    h.fx()?.burst(host.x, host.y + 1, host.z, DROPS, 9);
    h.sound();
    await h.refresh(res.changed);
    return res;
  }

  return {
    sync,
    get busy(): boolean {
      return busy;
    },
    /** The hotbar's can slot: true while watering is on and the can is forged. */
    slot(): boolean {
      return can.on && can.owned;
    },
    /** A tap / press on `hit` with the can in hand: always taken (the can never punches or places). */
    tap(hit: RealmCell): boolean {
      const host = hostOfTap(h.plants(), hit);
      if (host) void water(host);
      else h.toast(canRefusal('no_plant'));
      return true;
    },
    /** The Action button with the can: the young plant in front, else the nearest one in reach. */
    action(): void {
      const w = h.walker();
      if (!w) return;
      const host = plantInFront(h.plants(), w.body, w.facing, h.now(), can.on, h.bonus());
      if (host) void water(host);
      else h.toast('No young plant in front to water.');
    },
    label(): string {
      return 'Water';
    },
    /** The can in / out of the hand (the realm's tool changed). */
    held(on: boolean): void {
      h.hold(on);
    },
    /** Per frame: RAIN. While the sky rains (LW7) ask the API to water every open plant (a new rain at once, then every RAIN_POLL_MS). */
    rain(weather: Weather | null, nowMs: number): void {
      if (weather !== lastWeather && weather === 'rain') rainAskedAt = null;
      lastWeather = weather;
      if (!can.on || busy || !rainDue(weather, rainAskedAt, nowMs)) return;
      rainAskedAt = nowMs;
      void h.api.realmRain().then((r) => {
        if (r && h.active()) void h.refresh(r.changed);
      });
    },
  };
}

export type RealmWatering3d = ReturnType<typeof createRealmWatering3d>;
