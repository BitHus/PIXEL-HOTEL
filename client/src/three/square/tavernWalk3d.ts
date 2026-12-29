// TW-NPC TOWNSFOLK TO YOUR TAVERN in 3D (the plan: tavernWalk.ts). Looks only: a small pool of town dolls (made once, hidden while
// unused, so the square's merged contact shadows count them) walks the guests the tavern timer is about to let in from a way into town
// to your tavern's door, where they go in; while they are dark (closed) a passer-by now and then walks up, looks at the dark lanterns, shrugs and walks
// on. No rule, no money, no GameAPI call here: the tavern reading comes in through `tavern()`.
import * as THREE from 'three';
import { guestLook, type Point } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { guestLook3d, guestWinter } from '../people/guestDress3d.ts';
import type { RoadTavern } from '../realm/roadFolkPlan.ts';
import { townLook3d } from './townDress3d.ts';
import { cullDolls } from './squareQuadrants.ts';
import { guestWalkNow, leaversOf, outsideMaxFor, pathMs, pathSlice, peekGapMs, peekWho, TW_LEAVE_MAX_MS, TW_OUTSIDE_MAX, TW_PEEK_HEAR_PX, TW_PEEK_READ_MS, TW_WALK_PX_S, wayIndex } from './tavernWalk.ts';

export interface TavernWalkHooks {
  group: THREE.Object3D;
  /** The ways into town a walker comes from (px, free cells). */
  ways: readonly Point[];
  /** The free cell in front of your tavern's door, and the door strip's middle (px). */
  front: Point;
  inside: Point;
  path(a: Point, b: Point): Point[] | null;
  /** The tavern now (sign, live guest timer, places free), or null while unknown. */
  tavern(): RoadTavern | null;
  me(): Point | null;
  say(who: THREE.Object3D, text: string): void;
  reduced(): boolean;
  /** The visit's seed (the day). */
  seed: number;
  /** GUEST RAMP D: how many tavern figures may be out at once (default: 4, 3 on a phone-wide screen). */
  outsideMax?(): number;
  /** W1c BIG WORLD (?world=big): whole ways in along the street (px, way in first, the point in front of the door last), used instead of
   *  `ways` + `path`; a leaver walks its way back out (squareLife3d.ts: town ways down the Tapstraat, one through the Tappoort). */
  streetRoutes?: readonly (readonly Point[])[];
}

export interface TavernWalk3d {
  /** The pool's dolls (for the merged contact shadows; hidden ones leave none). */
  readonly dolls: Character[];
  /** e2e / debug: what the pool does now. */
  state(): { walking: number[]; leaving: number[]; peeking: boolean };
  update(dt: number, t: number): void;
  dispose(): void;
}

/** How often the plan is asked (ms): cheap, but not every frame. */
const DECIDE_MS = 400;

interface Slot {
  c: Character;
  /** 'idle' = hidden; 'wait' = about to set out (ms in `t`); 'walk' = on the way; 'read' = at the closed door (ms left in `t`); 'out' = walking off. */
  mode: 'idle' | 'wait' | 'walk' | 'read' | 'out';
  t: number;
  id: number;
  way: number;
  line: string;
  /** ms of the way in already behind a guest walker (GUEST RAMP D: the clock restarted short). */
  skip: number;
  /** A guest walking away from your tavern (GUEST RAMP D). */
  leaver: boolean;
}

export function createTavernWalk(h: TavernWalkHooks): TavernWalk3d {
  // The way in per start point: the path to the door front plus the step through the door (null = no way: dropped).
  const routes = (h.streetRoutes ? h.streetRoutes.map((r) => r[0]!) : h.ways)
    .map((w, k) => {
      const p = h.streetRoutes ? h.streetRoutes[k]!.map((q) => ({ ...q })) : h.path(w, h.front);
      if (!p || p.length < 2) return null;
      const pts = [{ ...w }, ...p.slice(1), { ...h.inside }];
      return { from: w, pts, ms: pathMs(pts) };
    })
    .filter((r): r is { from: Point; pts: Point[]; ms: number } => r !== null);
  const winter = guestWinter(); // the same clothes outside as at the table inside
  const slots: Slot[] = [];
  for (let k = 0; k < TW_OUTSIDE_MAX; k++) {
    const c = new Character(guestLook3d(guestLook(1 + k), winter), { ...h.front }, TW_WALK_PX_S, 950 + k, true);
    c.root.traverse((o) => void (o.castShadow = false));
    c.root.visible = false;
    h.group.add(c.root);
    cullDolls(c.root);
    slots.push({ c, mode: 'idle', t: 0, id: 0, way: 0, line: '', skip: 0, leaver: false });
  }
  /** A free doll, only while fewer than the cap are out (full = the walker is skipped; the guest is simply inside). */
  const free = (): Slot | undefined => {
    const max = h.outsideMax?.() ?? outsideMaxFor(typeof innerWidth === 'number' ? innerWidth : 1024);
    return slots.filter((x) => x.mode !== 'idle').length < max ? slots.find((x) => x.mode === 'idle') : undefined;
  };
  let leavingBefore: number[] | null = null;
  let sentId: number | null = null;
  let decideT = 0;
  let peekN = 0;
  let peekIn = peekGapMs(h.seed, 0);

  const hide = (s: Slot): void => {
    s.c.stop();
    s.c.root.visible = false;
    s.mode = 'idle';
    s.leaver = false;
  };
  const setOut = (s: Slot): void => {
    const r = routes[s.way];
    if (!r) return hide(s);
    const pts = pathSlice(r.pts, s.skip);
    if (pts.length < 2) return hide(s);
    s.c.pos = { ...pts[0]! };
    s.c.root.visible = true;
    s.mode = 'walk';
    // A guest: in through the door, then gone (the guest is inside the tavern now).
    s.c.walk(pts, () => hide(s));
  };
  /** GUEST RAMP D: a guest who just left your tavern steps out of the door and walks off towards a way out of town (at most TW_LEAVE_MAX_MS). */
  const walkOff = (id: number): void => {
    const s = free();
    if (!s) return;
    const r = routes[(wayIndex(id, routes.length) + 1) % routes.length]!;
    // W1c: on the street a leaver walks its way back out (down the Tapstraat, or out through the Tappoort).
    const p = h.streetRoutes ? r.pts.slice(0, -1).reverse() : h.path(h.front, r.from);
    if (!p || p.length < 2) return;
    const pts = pathSlice([{ ...h.inside }, ...p], 0, TW_LEAVE_MAX_MS);
    if (pts.length < 2) return;
    s.id = id;
    s.line = '';
    s.leaver = true;
    s.c.setLook(guestLook3d(guestLook(id), winter));
    s.c.pos = { ...pts[0]! };
    s.c.root.visible = true;
    s.mode = 'out';
    s.c.walk(pts, () => hide(s));
  };
  /** A passer-by at the closed door: looks at the dark lanterns, shrugs, says its line when you are near. */
  const readSign = (s: Slot): void => {
    s.mode = 'read';
    s.t = TW_PEEK_READ_MS;
    s.c.face(YAW.up);
    if (!h.reduced()) s.c.gesture('shrug', 1400);
    const me = h.me();
    if (me && Math.hypot(me.x - s.c.pos.x, me.y - s.c.pos.y) <= TW_PEEK_HEAR_PX) h.say(s.c.root, s.line);
  };
  // A passer-by stops in front of the door, not on the strip: its route ends at the front.
  const peekRoute = (way: number): Point[] | null => {
    const r = routes[way];
    return r ? r.pts.slice(0, -1) : null;
  };

  function decide(): void {
    if (routes.length === 0) return;
    const t = h.tavern();
    if (!t) return;
    // GUEST RAMP D: guests gone from the 'on their way out' list since the last reading walk off on the square.
    if (t.leaving) {
      if (leavingBefore) for (const id of leaversOf(leavingBefore, t.leaving)) walkOff(id);
      leavingBefore = t.leaving;
    }
    if (t.open && t.arrival) {
      const way = wayIndex(t.arrival.nextId, routes.length);
      const go = guestWalkNow(h.seed, t, routes[way]!.ms, sentId);
      if (!go) return;
      sentId = t.arrival.nextId;
      go.ids.forEach((id, k) => {
        const s = free();
        if (!s) return;
        s.id = id;
        s.way = way;
        s.line = '';
        s.leaver = false;
        s.skip = go.skipMs;
        s.c.setLook(guestLook3d(guestLook(id), winter));
        s.mode = 'wait';
        s.t = go.delays[k]!;
      });
      return;
    }
    if (t.open) return;
    // CLOSED: a passer-by now and then (one at a time).
    if (peekIn > 0 || slots.some((x) => x.line !== '' && x.mode !== 'idle')) return;
    const s = free();
    if (!s) return;
    const who = peekWho(h.seed, peekN);
    s.id = who.look;
    s.way = wayIndex(who.look, routes.length);
    s.line = who.line;
    s.c.setLook(townLook3d(guestLook(who.look), who.look, winter));
    peekN++;
    peekIn = peekGapMs(h.seed, peekN);
    const pts = peekRoute(s.way);
    if (!pts) return;
    s.c.pos = { ...pts[0]! };
    s.c.root.visible = true;
    s.mode = 'walk';
    s.c.walk(
      pts.map((p) => ({ ...p })),
      () => readSign(s),
    );
  }

  return {
    dolls: slots.map((s) => s.c),
    state: () => ({ walking: slots.filter((s) => s.line === '' && s.mode === 'walk').map((s) => s.id), leaving: slots.filter((s) => s.leaver).map((s) => s.id), peeking: slots.some((s) => s.line !== '' && s.mode !== 'idle') }),
    update(dt, t) {
      const ms = dt * 1000;
      peekIn -= ms;
      decideT += ms;
      if (decideT >= DECIDE_MS) {
        decideT = 0;
        decide();
      }
      for (const s of slots) {
        if (s.mode === 'wait') {
          s.t -= ms;
          if (s.t <= 0) setOut(s);
        } else if (s.mode === 'read') {
          s.t -= ms;
          if (s.t <= 0) {
            // On along the other way out (or back the way it came).
            const back = routes[(s.way + 1) % routes.length]!;
            const p = h.path(s.c.pos, back.from);
            s.mode = 'out';
            if (!p || p.length < 2) hide(s);
            else s.c.walk([{ ...s.c.pos }, ...p.slice(1)], () => hide(s));
          }
        }
        if (s.mode !== 'idle') s.c.update(dt, t);
      }
    },
    dispose() {
      for (const s of slots) {
        s.c.root.removeFromParent();
        s.c.dispose();
      }
    },
  };
}
