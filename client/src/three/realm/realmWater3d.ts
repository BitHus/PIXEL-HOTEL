// REALM WATER PLAY (STATUS NEXT 4; rules shared/src/realm/water.ts + waterFish.ts, GameAPI realmFill / realmBucket / getRealmBucket /
// realmFish): what a tap on the realm does with water, and the bucket as the held tool. Nothing here decides what is allowed:
// - THE BUCKET (forged gear, carries 1): while it is the hotbar tool (the BUCKET SLOT: the hotbar's last empty slot shows it in the realm,
//   game/inventory3d.ts; no new button), an EMPTY bucket scoops at the tapped water (realmFill), a FULL one pours into the cell the
//   tapped face looks into (realmBucket; on water: on top of it). 'walk' answers walk closer and try once more; refusals are toasts.
//   The Action button scoops the water in front / pours in front.
// - FISHING ANY WATER: a tap on water with the fishing rod in the hand casts (realmFish walks to the bank first, then the lake's fishing flow and
//   catch card run as at the lakeside: lakePlay3d pond.castAt). Bodies under REALM_FISH_MIN_SURFACE columns say so.
// The water mesh (water3d.ts) is told which cells changed; the client grid gets the API's answer (poured = water, scooped = air).
import * as THREE from 'three';
import {
  baitFitsRanks,
  feetCell,
  getCell,
  isSolid,
  R_AIR,
  R_WATER,
  REALM_FISH_MIN_SURFACE,
  setCell,
  type Face,
  type GameAPI,
  type RealmCell,
  type RealmGrid,
  type RealmWaterResult,
  WATER_TIERS,
} from '@pixel-hotel/shared';
import { pondBaitHint } from './pondBaitHint.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import type { RealmFx } from './realmFx.ts';
import type { RealmWalker } from './realmWalker.ts';
import { WATER_TOP, type Water3d } from './water3d.ts';
import { offerTool } from '../game/toolTake3d.ts';
import { BUCKET_TOOL } from './realmTools.ts';

export { BUCKET_TOOL };

/** Friendly words for every water refusal (and the realm ones a bucket can meet). '' = say nothing. */
export const WATER_REFUSALS: Readonly<Record<string, string>> = {
  leaks: 'The water would run away: close the hole around it first.',
  holds_water: 'This block holds water in: scoop the water first.',
  scoop_top: 'Scoop the top water first.',
  too_deep: 'Water is never deeper than 3 here.',
  water_cap: 'Your land holds no more poured water.',
  body_cap: 'This pond is as big as a made pond gets.',
  no_water: 'There is no water there.',
  running_water: 'That water is running: scoop it where it comes from.',
  no_bucket: 'Forge a bucket at the forge first.',
  bucket_empty: 'The bucket is empty: fill it at any water.',
  bucket_full: 'The bucket is full: pour it out first.',
  too_small: `Too small to hold fish: ${REALM_FISH_MIN_SURFACE} water squares or more.`,
  taken: 'Something is there already.',
  avatar: 'You are standing there.',
  tree: 'A tree stands there.',
  protected: 'Not behind the gate or in the pond.',
  outside: 'That is the edge of your land.',
  too_high: 'That is too high for water.',
  reach: 'There is no way to the water there.',
  cooldown: '',
  outside_realm: '',
};

export interface RealmWater3dHooks {
  /** SWIM 26 DEC: the fishing rod is in the hand: only then a tap on water casts (anything else swims there). */
  rodHeld(): boolean;
  /** A held rod at a gauge can point to one open fishing cell or explain why it cannot. */
  gaugeCast?(post: RealmCell): RealmCell | string | null;
  api: GameAPI;
  toast: Toast;
  scene: THREE.Scene;
  grid(): RealmGrid | null;
  walker(): RealmWalker | null;
  water(): Water3d | null;
  fx(): RealmFx | null;
  /** The lake's fishing (lakePlay3d place.pond); absent = no fishing. */
  pond?: Lake3d['pond'];
  /** The bucket's water changed (the hotbar slot's marker). */
  bagChanged(): void;
  /** BUCKET 18 DEC: re-read the realm after a pour or scoop (saved water keys, chunk diffs); the gen 2 runoff is synced from it, so a
   *  scooped source drains its stream and a pour starts one. */
  refresh(changed: readonly { cx: number; cz: number }[]): Promise<void>;
  /** A splash / pour voice. */
  sound(kind: 'scoop' | 'pour'): void;
  /** The realm is still on screen. */
  active(): boolean;
}

/** The water colour of the fx bursts (linear rgb). */
const SPLASH: [number, number, number] = [0.45, 0.72, 0.95];

export function createRealmWater3d(h: RealmWater3dHooks) {
  let bucket = { owned: false, water: 0 };
  let busy = false;
  /** WA4: the last cast hint shown (a hint toasts once until the water, the weather or the hour changes it). */
  let lastHint: string | null = null;

  async function sync(): Promise<void> {
    bucket = await h.api.getRealmBucket();
  }

  function say(problem: string): void {
    if (problem === 'no_rod') return offerTool({ api: h.api, toast: h.toast, afterTake: () => h.bagChanged() }, 'rod'); // TOOLS 21 DEC
    const text = WATER_REFUSALS[problem];
    if (text === undefined) h.toast('That does not work here.');
    else if (text) h.toast(text);
  }

  /** The API's answer on the client grid and the water mesh; then the realm is re-read so the runoff follows (BUCKET 18 DEC). */
  async function apply(res: RealmWaterResult): Promise<void> {
    const g = h.grid();
    if (!g || (res.kind !== 'filled' && res.kind !== 'poured')) return;
    const c = res.cell;
    if (res.kind === 'poured') setCell(g, c.x, c.y, c.z, R_WATER);
    else if (!res.natural) setCell(g, c.x, c.y, c.z, R_AIR);
    h.water()?.changed(c.x, c.z);
    bucket = { owned: true, water: res.bucket };
    h.fx()?.burst(c.x, c.y, c.z, SPLASH, res.kind === 'poured' ? 8 : 5);
    h.walker()?.faceTo(c.x + 0.5, c.z + 0.5);
    h.sound(res.kind === 'poured' ? 'pour' : 'scoop');
    h.bagChanged();
    if (res.changed.length === 0) return;
    const before = h.water()?.flowCount() ?? 0;
    await h.refresh(res.changed);
    if (!h.active()) return;
    const after = h.water()?.flowCount() ?? 0;
    if (res.kind === 'filled' && res.puddle) h.toast(after < before ? 'You scooped up the puddle, and its trickle dries up.' : 'You scooped up the puddle.');
    else if (res.kind === 'filled' && after < before) h.toast('The stream it fed dries up.');
  }

  /** One bucket use: scoop at `hit` (empty bucket) or pour through the face `hit` (full). A 'walk' walks closer and tries once more. */
  async function useBucket(hit: Face, retry = true): Promise<void> {
    if (busy) return;
    busy = true;
    let res: RealmWaterResult;
    try {
      res = bucket.water >= 1 ? await h.api.realmBucket(hit) : await h.api.realmFill({ x: hit.x, y: hit.y, z: hit.z });
    } finally {
      busy = false;
    }
    if (!h.active()) return;
    if (res.kind === 'walk') {
      if (retry) h.walker()?.follow(res.path, () => void useBucket(hit, false));
      return;
    }
    if (res.kind === 'refused') return say(res.problem);
    await apply(res);
    if (res.kind === 'poured' && res.body.surface.length === REALM_FISH_MIN_SURFACE && res.body.home) h.toast(res.renown ? `Big enough for fish now: cast a line! ${res.renown.text}` : 'Big enough for fish now: cast a line!');
    else if (res.kind === 'poured' && res.renown) h.toast(res.renown.text); // WG8b: the first made pond that fishes
  }

  /** A tap on water with a non-bucket tool: realmFish walks to the bank (then asks again), then the lake's fishing flow runs. */
  async function fish(cell: RealmCell, retry = true, post?: RealmCell): Promise<void> {
    const pond = h.pond;
    if (!pond || busy) return;
    if (post) {
      // The API already knows the destination while the visible walk is still underway.
      if (!h.active() || pond.fishing || (retry && h.walker()?.walking)) return;
      if (!retry) {
        // A tool swap, a closed channel or a newly covered cell cancels the queued cast.
        const target = h.gaugeCast?.(post);
        if (!target || typeof target === 'string' || target.x !== cell.x || target.y !== cell.y || target.z !== cell.z) return;
      }
    }
    if (!pond.ready(() => void (h.active() && !pond.fishing && !h.walker()?.walking && fish(cell, retry, post)))) return;
    if (retry && pond.fishing) pond.stop(); // a new cast brings the old line in first (before the API starts the new session)
    busy = true;
    let res;
    const bait = pond.bait();
    try {
      res = await h.api.realmFish(cell, bait);
    } finally {
      busy = false;
    }
    // A successful realmFish already started the session. Refresh even if the player left during the request.
    const tier = res.kind === 'cast' ? res.water.tier : null;
    const baited = !!bait && tier !== null && baitFitsRanks(bait.family, WATER_TIERS.find(t => t.id === tier)?.ranks ?? []);
    if (baited) h.bagChanged();
    if (!h.active()) return;
    if (res.kind === 'walk') {
      if (retry) h.walker()?.follow(res.path, () => void fish(cell, false, post));
      else say('reach');
      return;
    }
    if (res.kind === 'refused') return say(res.problem);
    const b = res.bobber;
    const hint = res.water.hint ?? null;
    if (hint && hint !== lastHint) h.toast(hint);
    lastHint = hint;
    h.walker()?.faceTo(b.x + 0.5, b.z + 0.5);
    // BAIT 4 DEC: water whose tier bites commons only takes no bait (the API keeps the dish in the bag): say so once per cast.
    if (bait && !baited) h.toast(pondBaitHint(bait.family, res.water.surface.length));
    pond.castAt({ scene: h.scene, at: { x: b.x + 0.5, y: b.y + WATER_TOP, z: b.z + 0.5 }, baited, stocked: res.water.stocked, again: () => void fish(cell, true, post) });
  }

  /** The water cell in front of / under the avatar the Action button scoops at (the top of a column), or null. */
  function waterInFront(): RealmCell | null {
    const g = h.grid();
    const w = h.walker();
    if (!g || !w) return null;
    const b = w.body;
    const f = feetCell(b);
    const ahead = { x: Math.floor(b.x + w.facing.x * 0.9), z: Math.floor(b.z + w.facing.z * 0.9) };
    for (const col of [ahead, { x: f.x + 1, z: f.z }, { x: f.x - 1, z: f.z }, { x: f.x, z: f.z + 1 }, { x: f.x, z: f.z - 1 }])
      for (let y = f.y + 1; y >= Math.max(1, f.y - 3); y--) if (getCell(g, col.x, y, col.z) === R_WATER) return { x: col.x, y, z: col.z };
    return null;
  }


  /** BUCKET 18 DEC: runoff (mesh only) in front of / beside the avatar: the Action button then says to scoop the source instead. */
  function runoffInFront(): boolean {
    const w = h.walker();
    const flows = h.water()?.flowsAt;
    if (!w || !flows) return false;
    const f = feetCell(w.body);
    const ahead = { x: Math.floor(w.body.x + w.facing.x * 0.9), z: Math.floor(w.body.z + w.facing.z * 0.9) };
    for (const col of [ahead, { x: f.x + 1, z: f.z }, { x: f.x - 1, z: f.z }, { x: f.x, z: f.z + 1 }, { x: f.x, z: f.z - 1 }])
      for (let y = f.y + 1; y >= Math.max(1, f.y - 3); y--) if (flows(col.x, y, col.z)) return true;
    return false;
  }

  /** The face the Action button pours through: the open cell in front (on the ground there), seen from above. */
  function pourInFront(): Face | null {
    const g = h.grid();
    const w = h.walker();
    if (!g || !w) return null;
    const b = w.body;
    const f = feetCell(b);
    const x = Math.floor(b.x + w.facing.x * 0.9);
    const z = Math.floor(b.z + w.facing.z * 0.9);
    if (x === f.x && z === f.z) return null;
    for (let y = f.y + 1; y >= Math.max(1, f.y - 3); y--) {
      const id = getCell(g, x, y, z);
      if (id === R_WATER || isSolid(g, x, y, z)) return { x, y, z, n: [0, 1, 0] };
    }
    return null;
  }

  return {
    get bucket(): { owned: boolean; water: number } {
      return bucket;
    },
    get busy(): boolean {
      return busy;
    },
    sync,
    /** A tap / press on `hit` (the input asks before it punches or places). True = water play took it. */
    tap(hit: Face, tool: string | null, stickTap: boolean): boolean {
      const g = h.grid();
      if (!g) return false;
      if (tool === BUCKET_TOOL) {
        // A quick tap is a normal tap also in the stick zone (owner 2 Dec): the bucket acts wherever the tap lands.
        void stickTap;
        void useBucket(hit);
        return true;
      }
      if (!tool && h.pond && h.gaugeCast) {
        const target = h.gaugeCast(hit);
        if (target !== null) {
          if (typeof target === 'string') h.toast(target);
          else void fish(target, true, hit);
          return true;
        }
      }
      if (getCell(g, hit.x, hit.y, hit.z) !== R_WATER || !h.pond || !h.rodHeld()) return false;
      void fish({ x: hit.x, y: hit.y, z: hit.z });
      return true;
    },
    /** The Action button with the bucket in hand. */
    action(): void {
      if (bucket.water >= 1) {
        const f = pourInFront();
        if (f) void useBucket(f);
        else h.toast('Face a hole or a pond to pour.');
      } else {
        const c = waterInFront();
        if (c) void useBucket({ ...c, n: [0, 1, 0] });
        else if (runoffInFront()) say('running_water');
        else h.toast('Face some water to fill the bucket.');
      }
    },
    /** The Action button's word with the bucket. */
    label(): string {
      return bucket.water >= 1 ? 'Pour' : 'Scoop';
    },
    /** The hotbar's bucket slot (null = no bucket forged). */
    slot(): { full: boolean } | null {
      return bucket.owned ? { full: bucket.water >= 1 } : null;
    },
  };
}

export type RealmWater3d = ReturnType<typeof createRealmWater3d>;
