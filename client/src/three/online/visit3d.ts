// ONLINE S2 CLIENT: VISIT A SUITE BY PUBLIC NAME (docs/PLAN-ONLINE-TEST-2ACC.md S2 = O5; behind the online test flags). The server's
// read-only RoomView (GET /api/visit/name/<name>: unknown, closed door and blocked all answer 'no room') becomes a data room (shared
// roomFromView) shown in the one RoomView3d, with the read-only guard on the api (hotel/publicGuard.ts: walk and sit on the room's own
// grid, every build / punch / plant / drop / door call refused). Out through the door (DOOR INTENT, game/doorIntent.ts: a tap on the doorway,
// the door button on its mat, the stick pushed out through it; walking over the mat never) or Leave opens the own suite.
// While a visit is shown, onlineTile3d.ts joins its live space room:<key>, so the host and other visitors walk in it live. No rules here.
import type * as THREE from 'three';
import { getFurnitureType, LIVE_REPORT_LEFT_MS, liveRoomKey, onMainDoor, roomArrival, roomFromView, visitShowcases, type FurnitureItem, type GameAPI, type Point, type Room } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { createDoorWatch, matMiddle, OUT_DOWN, tapsDoorway, type DoorHere } from '../game/doorIntent.ts';
import type { Place3d, VisitPlace3d } from '../game/places3d.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { visitErrorText } from './onlineSpace.ts';
import { recentVisit, type RecentVisit } from './openDoorsModel.ts';
import type { ReportableRoom } from './roomReport.ts';

export interface Visit3dDeps {
  api: GameAPI;
  cloud: Pick<CloudApi, 'visitByName'>;
  me: OwnAvatar3d;
  /** The room shown now (the door zone check). */
  shownRoom(): Room;
  /** On the land or in a run (the room is not on screen). */
  away(): boolean;
  /** The default seats place (sit / lie through the guarded api). */
  seats: Place3d;
  /** places3d.showData: fade, the view, the avatar at `at`; `swapped` runs in the dark once the old place ended. False = busy. */
  show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void, canEnter?: () => boolean): Promise<boolean>;
  /** False while a panel is open or a switch runs: no door button then. */
  playing?(): boolean;
  /** Back to the own suite (places3d.openSuite). */
  openSuite(): Promise<void>;
  /** places3d.attachVisit. */
  attach(v: VisitPlace3d): void;
  /** Own public name for this session, never the typed host name. */
  member?(): string | null;
  /** Checks the stored login even while the public name is still loading. */
  sessionCurrent(): boolean;
  /** The clock of `reportable` (tests); default performance.now. */
  now?(): number;
  toast(text: string): void;
}

export interface Visit3d {
  /** The visited host's public name key while a visit is shown, else null. */
  readonly key: string | null;
  /** The host's display name while visiting. */
  readonly owner: string;
  /** Last room actually entered in this session. Leaving the room keeps the shortcut. */
  readonly recent: RecentVisit | null;
  /** The visited room to report: this one, or the last one for LIVE_REPORT_LEFT_MS after leaving (or being put out). */
  readonly reportable: ReportableRoom | null;
  /** A sign in or out: the last room and the reportable one belong to the account of before. */
  resetRecent(): void;
  /** Opens a suite by public name. Rooms shows errors inline, other callers use the usual toast. */
  visit(name: string, error?: (text: string) => void): Promise<boolean>;
  /** Walks out: the own suite opens. */
  leave(): Promise<void>;
}

export function createVisit3d(d: Visit3dDeps): Visit3d {
  const guard = createPublicGuard(d.api);
  let key: string | null = null;
  let owner = '';
  let recent: RecentVisit | null = null;
  let generation = 0;
  let seen: { code: string; owner: string; leftAt: number | null } | null = null;
  const now = (): number => d.now?.() ?? performance.now();
  const left = (): void => {
    if (key !== null && seen) seen.leftAt = now();
    key = null;
  };
  /** The door (DOOR INTENT): only when meant. */
  const doorWatch = createDoorWatch();
  const DOOR: DoorHere = { key: 'visit-door', out: OUT_DOWN, label: 'Leave the room', go: () => void leave() };
  let going = false;
  /** The visit that waits for the server's answer (a newer step makes it void); null = none. */
  let asking: symbol | null = null;

  function walkTo(to: Point, then: (() => void) | null = null): void {
    void d.api.walk(to).then((path) => {
      if (!path) return d.toast('There is no way there.');
      if (path.length > 1) d.me.follow(path, then, true);
      else then?.();
    });
  }

  const place: Place3d = {
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (d.seats.tap(ray, ground)) return true;
      if (!ground) return true;
      const room = d.shownRoom();
      const standing = onMainDoor(room, d.me.pos) && !d.me.c.walking;
      if (standing && (onMainDoor(room, ground) || tapsDoorway(room, ground))) void leave();
      else if (tapsDoorway(room, ground)) walkTo(matMiddle(room), () => onMainDoor(d.shownRoom(), d.me.pos) && void leave());
      else walkTo(ground);
      return true;
    },
    update(dt) {
      if (!key) return;
      doorWatch.frame(onMainDoor(d.shownRoom(), d.me.pos) ? DOOR : null, d.me.c.walking, dt, d.playing?.() ?? true);
    },
    leave() {
      // Another data room took the screen (its own guard is on now): only the visit state goes.
      left();
      doorWatch.reset();
    },
  };

  const exit = (): void => {
    guard.exit();
    left();
  };

  async function visit(name: string, error?: (text: string) => void): Promise<boolean> {
    if (going || asking) return false;
    const typed = name.trim();
    if (!typed) return false;
    const started = generation;
    const sameSession = () => started === generation && d.sessionCurrent();
    if (!sameSession()) {
      (error ?? d.toast)(visitErrorText('unauthorized'));
      return false;
    }
    const from = { room: d.shownRoom().id, away: d.away() };
    const mine = Symbol('visit');
    asking = mine;
    try {
      const r = await d.cloud.visitByName(typed);
      // Left the room, or walked on to the land or into a run, while the answer was under way: it no longer counts.
      if (asking !== mine || !sameSession() || d.shownRoom().id !== from.room || d.away() !== from.away) return false;
      asking = null;
      going = true;
      if (!r.ok) {
        (error ?? d.toast)(visitErrorText(r.error));
        return false;
      }
      const made = roomFromView(r.value.view);
      if (!made) {
        (error ?? d.toast)('That room cannot be shown in this version');
        return false;
      }
      const at = roomArrival(made.room);
      // The guard changes only once the old place ended: a visit that cannot open leaves the one of the visited room you are still in.
      const rules = (): void => guard.enter(made, () => d.me.pos, { lookup: getFurnitureType, viewItems: made.items, anchor: at, showcases: visitShowcases(r.value.view, made.items) });
      if (!(await d.show(made.room, made.items, at, rules, sameSession))) {
        if (!sameSession()) return false;
        error?.('Could not enter the room. Try again.');
        return false;
      }
      key = liveRoomKey(typed);
      // The room may already have swapped when the account changes during fade-in.
      if (!sameSession()) {
        await d.openSuite();
        return false;
      }
      owner = r.value.view.owner.name;
      seen = { code: r.value.code, owner, leftAt: null };
      const member = d.member?.();
      recent = member ? recentVisit(member, key) : null;
      doorWatch.reset();
      d.toast(`${owner}'s room. To leave: door mat, Leave the room.`);
      return true;
    } finally {
      if (asking === mine) asking = null;
      going = false;
    }
  }

  async function leave(): Promise<void> {
    if (!key || going) return;
    asking = null; // a visit still waiting for its answer never holds the door
    going = true;
    try {
      await d.openSuite();
    } finally {
      going = false;
    }
  }

  d.attach({
    get inside() {
      return key !== null;
    },
    place,
    exit,
  });

  return {
    get key() {
      return key;
    },
    get owner() {
      return owner;
    },
    get recent() {
      return recent;
    },
    get reportable() {
      if (!seen || (seen.leftAt !== null && now() - seen.leftAt > LIVE_REPORT_LEFT_MS)) return null;
      return { code: seen.code, owner: seen.owner, inside: seen.leftAt === null };
    },
    resetRecent() {
      generation++;
      recent = null;
      seen = null;
    },
    visit,
    leave,
  };
}
