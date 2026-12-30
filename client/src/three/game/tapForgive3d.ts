// 3D TAP FORGIVENESS + MISCLICK-PROOF PRIORITY (gap 3, PLAN-3D-BUILD; CLAUDE.md INPUT). A 3D tap used to need an exact ray hit on a model: a near
// miss walked away instead of serving or using. This module looks at every usable thing in the room (furniture with a use: bar pieces, register,
// tap stands, stove, barrel, keg racks, hatch, seats, usable decor; and in the tavern the guests who want something), projects each bounding box
// to a screen rectangle and lets the shared rules choose (tapForgivePick.ts -> shared tapPick + interact): a real hit stays, an urgent thing whose
// box holds the tap beats the exact model under it, else the nearest usable thing within 20 px (mouse) / 28 px (finger) / 40 px (Big tap targets),
// every box at least 28 / 44 / 56 px. It decides nothing else: aim(at) returns a SCREEN POINT whose ray hits the chosen thing, so every existing
// tap handler (cat, usables, the tavern, seats, doors) works unchanged on that point. Blocks, plants, trees and the water keep their exact cells
// (the caller skips aim while a block or seed is selected); build mode stays exact (build.tap runs first).

import * as THREE from 'three';
import { AQUARIUM_PIECES, bigTapsOn, distanceToRect, doorTapAt, getFurnitureType, GUIDE_DOOR_TAP_PX, guestsTrayCanServe, interactPriority, machineStates, onMainDoor, pointOnFloor, tapOptions, type FurnitureItem, type Point, type TavernView } from '@pixel-hotel/shared';
import { loadPrefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { U } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { HEIGHTS } from '../people/blocky/heights.ts';
import { guestPose } from '../tavern/guestPose.ts';
import { larderUse } from '../tavern/larderPlan.ts';
import { guideTarget, placedMarkOf } from '../core/worldMarkStore.ts';
import { MARK, markThing, withTouchBox } from '../core/worldMarks.ts';
import { aimSamples, boxScreenRect, candPriority, chooseTap3d, forgivePick, itemTapState, type ForgivePick, type TapCandidate, type Vec3 } from './tapForgivePick.ts';

/** What a forgiving tap can pick: a placed piece or a guest. */
export type Tap3dRef = { kind: 'item'; item: FurnitureItem } | { kind: 'guest'; id: number; at: Point };

/** A guest's body for the pick box: half width and height, world units (a seated or standing figure; the order marker floats above). */
const GUEST_HALF_W = 0.3;
const GUEST_TOP = HEIGHTS.pickTop;
/** Heights (world units) tried when aiming at a guest (DOLL HEIGHTS: from the figure's proportions): head seated / standing, chest, marker. */
const GUEST_AIM_Y = HEIGHTS.aim;

export interface TapForgive3dHooks {
  view: Pick<RoomView3d, 'items' | 'model' | 'pick' | 'pickDoor' | 'room' | 'groundPoint'>;
  rayAt(s: Point): THREE.Raycaster;
  toScreen(p: THREE.Vector3): Point;
  /** The tavern's last view while the player is in the tavern (guests, machines), else null. */
  tavern?: () => TavernView | null;
  /** True while the avatar waits at the taps for a pour (the stand is then urgent). */
  pourWaiting?: () => boolean;
  /** THE KITCHEN CHAIN: is this piece a work place now (mill, prep table, bread oven); null = does the ray hit the oven in the wall? */
  station?: (item: FurnitureItem | null, ray: THREE.Ray) => boolean;
  /** True = a finger (coarse pointer). Default: matchMedia('(pointer: coarse)'). */
  touch?: () => boolean;
  /** 'Big tap targets' on. Default: the shared prefs (prefs.bigTaps, null = on for touch). */
  bigTaps?: () => boolean;
  /** The clock for ready machines. Default Date.now. */
  now?: () => number;
}

/** TAVERN VIEW 22 DEC: on the plain counter the stand's touch box counts this much bigger (the counter's front under the stand is the stand's). */
const STAND_BOX_GROW = 1.3;

const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function setupTapForgive3d(h: TapForgive3dHooks) {
  const touch = h.touch ?? coarse;
  const bigTaps =
    h.bigTaps ??
    (() => {
      try {
        return bigTapsOn(loadPrefs(browserStorage()).bigTaps, touch());
      } catch {
        return touch();
      }
    });
  const opts = () => tapOptions(touch(), bigTaps());
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const project = (p: Vec3): Point => h.toScreen(v.set(p.x, p.y, p.z));

  const noRay = new THREE.Ray();
  /** The state of a piece (null = a tap has no use for it). */
  const stateOf = (item: FurnitureItem, tv: TavernView | null, ready: Map<number, string> | null) =>
    tv && item.roomId === tv.roomId && item.typeId === 'prep_table' && placedMarkOf(markThing('item', item.uid))
      ? { kind: 'stove' as const }
      : tv && h.station?.(item, noRay) ? { kind: 'stove' as const, ready: ready?.get(item.uid) === 'ready' }
      : larderUse(item, h.view.room) ? { kind: 'use' as const } // R22-KITCHEN-2: pantry, sink, crate
      : itemTapState(getFurnitureType(item.typeId), {
      ready: ready?.get(item.uid) === 'ready',
      pourWaiting: h.pourWaiting?.() ?? false,
      needsLoad: !!tv?.lowStock?.some((m) => m.kind === 'tap' && m.uid === item.uid),
    });

  /** Every usable thing on screen with its projected box and state. */
  function candidates(): TapCandidate<Tap3dRef>[] {
    const out: TapCandidate<Tap3dRef>[] = [];
    const tv = h.tavern?.() ?? null;
    const ready = tv ? machineStates(tv, (h.now ?? Date.now)()) : null;
    const guideUid = guideTarget()?.uid;
    for (const item of h.view.items) {
      const state = stateOf(item, tv, ready);
      if (!state) continue;
      // MISCLICK 21 DEC: the register is never pulled toward by forgiveness; it answers only an exact hit (the tap stand beside it stays safe).
      if (getFurnitureType(item.typeId).till) continue;
      const m = h.view.model(item.uid);
      if (!m || !m.visible) continue;
      box.setFromObject(m);
      if (box.isEmpty()) continue;
      // WORLD MARKS: a piece's floating mark (timer ring, tick, tap dot, guide pointer) has a 44 px touch box; a tap in it counts as a tap on the piece.
      const bounds = boxScreenRect(box.min, box.max, project);
      if (bounds) out.push({ ref: { kind: 'item', item }, bounds: withTouchBox(bounds, placedMarkOf(markThing('item', item.uid))), depth: item.y, state, ...(item.uid === guideUid ? { guide: true } : {}) });
    }
    if (tv) {
      const can = new Set(guestsTrayCanServe(tv));
      for (const g of tv.guests) {
        const ordering = g.phase === 'order' && g.order !== null;
        if (!ordering && !can.has(g.id)) continue;
        const pose = guestPose(g);
        if (pose.kind === 'walk') continue;
        const x = pose.at.x / U;
        const z = pose.at.y / U;
        const bounds = boxScreenRect({ x: x - GUEST_HALF_W, y: 0, z: z - GUEST_HALF_W }, { x: x + GUEST_HALF_W, y: GUEST_TOP, z: z + GUEST_HALF_W }, project);
        if (bounds) out.push({ ref: { kind: 'guest', id: g.id, at: pose.at }, bounds: withTouchBox(bounds, placedMarkOf(markThing('guest', g.id))), depth: pose.at.y, state: { kind: 'guest', ready: true } });
      }
    }
    return out;
  }

  /** True when a ray from this screen point reaches the picked thing first (so the existing tap handlers use it). */
  function aims(s: Point, ref: Tap3dRef): boolean {
    const item = h.view.pick(h.rayAt(s));
    if (ref.kind === 'item') return item?.uid === ref.item.uid;
    // A guest: the tavern takes a machine or keg rack under the ray before a guest, so such a ray would miss.
    const t = item ? getFurnitureType(item.typeId) : null;
    return !(t?.cooks || t?.brews || t?.casks);
  }

  /** A screen point whose ray picks `pick` (nearest to the tap first), or null when none of the samples does. */
  function aimAt(at: Point, pick: ForgivePick<Tap3dRef>): Point | null {
    const ref = pick.cand.ref;
    if (ref.kind === 'guest') {
      for (const y of GUEST_AIM_Y) {
        const s = h.toScreen(v.set(ref.at.x / U, y, ref.at.y / U));
        if (aims(s, ref)) return s;
      }
      return null;
    }
    for (const s of aimSamples(pick.cand.bounds, at)) if (aims(s, ref)) return s;
    return null;
  }

  function guideDoorAt(at: Point): Point | null {
    const g = guideTarget();
    if (!g?.door) return null;
    const s = h.toScreen(v.set(g.x, g.y, g.z));
    const r = touch() ? GUIDE_DOOR_TAP_PX.touch : GUIDE_DOOR_TAP_PX.mouse;
    return Math.hypot(s.x - at.x, s.y - at.y) <= r ? { x: s.x, y: s.y } : null;
  }

  return {
    /** The pick options now (touch or mouse, Big tap targets). */
    options: opts,
    /** What a tap on this piece would use (null = nothing): the near cue reads it (game/roomCues3d.ts). */
    state(item: FurnitureItem) {
      return stateOf(item, h.tavern?.() ?? null, null);
    },
    /** Every usable thing on screen (for a later hover tag, E key or Tab cycle: gap 5). */
    candidates,
    /**
     * What a play-mode tap at `at` should use: 'exact' (the ray already hits a usable thing that wins), a forgiving pick (aim at it), or null
     * (nothing near: the tap goes on as before, usually a walk).
     */
    choose(at: Point, walking = false): 'exact' | ForgivePick<Tap3dRef> | null {
      // SERVE 17 DEC: a tap on the guide's doorstep ring is no tap on the stove beside it (the caller walks through the door: guideDoorAt).
      if (guideDoorAt(at)) return null;
      const ray = h.rayAt(at);
      const hit = h.view.pick(ray);
      // The brewing barrel's enlarged touch box can cover the cellar door and its threshold.
      // Keep the original ray for places.tapDoor, including when the wall is cut away.
      const door = hit ? null : h.view.pickDoor(ray);
      if (door === 'tavern_to_cellar') return null;
      if (!hit && !door && h.view.room.kind === 'shop') {
        const ground = h.view.groundPoint(ray);
        if (ground && doorTapAt(h.view.room, ground)?.id === 'tavern_to_cellar') return null;
      }
      // SERVE 17 DEC (tester 17 Dec: the tap stand / barrel behind the bar opened the Bar panel): the piece the guide marks wins a tap
      // inside its (touch-sized) box over whatever the ray hits first.
      const gUid = guideTarget()?.uid;
      if (gUid !== undefined) {
        if (hit?.uid === gUid) return 'exact';
        const g = candidates().find((c) => c.guide);
        const p = g ? forgivePick(at, [g], opts()) : null;
        if (p?.hit) return p;
      }      // These local interactions have no standard use tag. Keep direct hits.
      if (hit?.typeId === 'fish_tank' || AQUARIUM_PIECES.includes(hit?.typeId ?? '') || hit?.typeId === 'song_stand' || hit?.typeId === 'skull_trophy' || hit?.typeId === 'pick_rack') return 'exact';
      // A tiny lamp on a table shares the chair's touch radius. Respect a direct hit on the lamp.
      if (hit) {
        const piece = getFurnitureType(hit.typeId);
        if (piece.show || (piece.onSurface && piece.use === 'toggle')) return 'exact';
      }
      const tv = h.tavern?.() ?? null;
      // The same for every work place, also the oven in the wall.
      if (tv && h.station?.(hit, ray.ray)) return 'exact';
      // A direct prep table tap must not snap to a neighbouring machine.
      if (tv && hit?.typeId === 'prep_table' && hit.roomId === tv.roomId) return 'exact';
      const state = hit ? stateOf(hit, tv, tv ? machineStates(tv, (h.now ?? Date.now)()) : null) : null;
      const exact = state ? { priority: candPriority({ state }) } : null;
      const onDoor = door !== null;
      const all = candidates();
      // TAVERN VIEW 22 DEC (owner: refilling a tap kept opening the register's panel): the counter right under and round a tap stand opens the
      // same Bar panel as the register. A tap on the counter inside the stand's own touch box is meant for the stand.
      if (state && (state.kind === 'bar' || state.kind === 'register')) {
        const o = opts();
        const wide = state.kind === 'bar' ? { ...o, minSize: o.minSize * STAND_BOX_GROW } : o;
        const stand = forgivePick(at, all.filter((c) => c.state.kind === 'taps' || c.state.kind === 'pour'), wide);
        const urgent = forgivePick(at, all, o);
        if (stand?.hit && !(urgent?.hit && urgent.priority > stand.priority)) return stand;
      }
      const choice = chooseTap3d(exact, forgivePick(at, all, opts()), onDoor);
      // On a narrow phone the enlarged chair target reaches across the front mat.
      // Leave clear mat taps to the existing walk / second-tap exit handler.
      if (!hit && choice && choice !== 'exact' && (choice.cand.state.kind === 'seat' || choice.cand.state.kind === 'bar') && h.view.room.kind === 'shop') {
        const { kind } = choice.cand.state;
        const p = h.view.groundPoint(ray);
        if (kind === 'seat' && p && onMainDoor(h.view.room, p)) return null;
        // A finger can land in the aisle between the bar and tables, outside both
        // enlarged targets. Don't pull it more than half a touch box off clear floor.
        if (!walking && touch() && !choice.hit && !choice.cand.guide
          && distanceToRect(at, choice.cand.bounds) > MARK.touch / 2 && p && pointOnFloor(h.view.room, p)) return null;
      }
      // T15B-6: during a walk the camera can carry the stand off the finger. A missed ray may
      // select a neighbouring bar section. Only redirect a direct hit on the stand's own counter.
      if (!walking || !tv || !touch() || onDoor) return choice;
      const ref = choice === 'exact' ? null : choice?.cand.ref;
      const bar = choice === 'exact' ? hit : ref?.kind === 'item' ? ref.item : null;
      if (bar?.typeId !== 'bar') return choice;
      if (hit?.typeId === 'tap_stand') return 'exact';
      if (hit && hit.typeId !== 'bar') return choice;
      for (const cand of all) {
        if (cand.state.kind !== 'taps' || cand.ref.kind !== 'item') continue;
        const stand = cand.ref.item;
        if (!stand.onItemUid || (hit && stand.onItemUid !== hit.uid)) continue;
        const model = h.view.model(stand.uid);
        if (!model) continue;
        // Use the physical centre for the 44px target. The floating mark enlarges cand.bounds.
        const p = h.toScreen(box.setFromObject(model).getCenter(v));
        if (Math.abs(p.x - at.x) <= 22 && Math.abs(p.y - at.y) <= 22) {
          return { cand, priority: interactPriority(cand.state), hit: true };
        }
      }
      return choice;
    },
    /**
     * SERVE 17 DEC: the screen point of the guide's doorstep ring (the garden door) when a tap at `at` is on it (GUIDE_DOOR_TAP_PX), else
     * null. The input router then walks through that door instead of using the piece beside it.
     */
    guideDoorAt,
    /** The screen point a play-mode tap should use: `at` itself, or a point on the forgiven / higher-priority thing. */
    aim(at: Point, walking = false): Point {
      const c = this.choose(at, walking);
      if (c === null || c === 'exact') return at;
      return aimAt(at, c) ?? at;
    },
  };
}

export type TapForgive3d = ReturnType<typeof setupTapForgive3d>;
