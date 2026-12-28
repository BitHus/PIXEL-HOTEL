// SQ10 THE CASTLE GREAT HALL in 3D (docs/PLAN-SQUARE-POLISH.md SQ10b): a public data room through the castle gate (negative id, never
// saved), like the square and the carnival. This module is the hall's Place3d: you come in by the door at the bottom (the square's castle
// gate), the STEWARD opens Quests, the great NOTICE BOARD opens the square's notice board (cravings, your requests, house rules), the
// ERRAND post opens today's errand, the HERALD opens the festival card (Midwinter while it runs) or says today's festival, the stamp
// LECTERN opens the Book (once the Book is discovered); you sit on the benches at the long tables; the thrones, hearth and armour are
// looked at (SQ-Q5: decor). Every one of them opens a panel that already exists; nothing here pays (SQ-Q4). Stepping onto the door walks
// you back out onto the square. The read-only guard (hotel/publicGuard.ts) shadows the api while you are here. No rules here.
import type * as THREE from 'three';
import {
  CASTLE_FIGURES, CASTLE_LINES, castleArrival, castleExitRect, castleFigure, castleFigureAt, castleFigureDesk, castleFront, castleLookup, castleScene, castleViewItems, isFestival, onCastleExit,
  type CastleOpens, type CastleScene, type FurnitureItem, type GameAPI, type Point, type Room,
} from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { frontCue, personCue } from '../core/cueShapes.ts';
import type { Cue } from '../core/nearCue.ts';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { createDoorWatch, matMiddle, OUT_DOWN, tapsDoorway, type DoorHere } from '../game/doorIntent.ts';
import type { Place3d } from '../game/places3d.ts';
import { stageLockLine, stageViewNow } from '../game/stageStore.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { buildHallLife, type HallLife3d } from './hallLife3d.ts';
import { HALL_BENCH_SEAT } from './hallModels.ts';
import { buildHallProps, type HallProps } from './hallProps3d.ts';

export interface Castle3dHooks {
  api: GameAPI;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
  me: OwnAvatar3d;
  /** The seats place (the benches: sit through the api, the guard plans it on the hall's grid). */
  seats: Place3d;
  /** Shows a data room: fade, the view with these pieces, the avatar at `at`, the camera (places3d.ts). False = busy, nothing changed. */
  /** `swapped` runs in the dark, once the old place has ended: only then this place's rules go on (a refused switch changes nothing). */
  show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void): Promise<boolean>;
  /** Back out onto the square, in front of the castle gate. */
  goSquare(): void;
  /** The hall hides the hotbar and the Build button (nothing to place or punch here), like the square. */
  hudForPublic(on: boolean): void;
  /** The existing panels the hall opens (the square's notice board and errand live in square3d.ts). */
  openBoard(): void;
  openErrand(): void;
}

/** How often the ready marks are asked again while you are in the hall (s). */
const READY_CHECK_S = 5;
const tz = (): number => new Date().getTimezoneOffset();

export function setupCastle3d(h: Castle3dHooks) {
  const { api, toast, view, me, panels } = h;
  const guard = createPublicGuard(api);
  let scene: CastleScene | null = null;
  let props: HallProps | null = null;
  let life: HallLife3d | null = null;
  /** The door back (DOOR INTENT, game/doorIntent.ts): a tap on the doorway, the door button on its mat, or the stick pushed out through it. */
  const exitWatch = createDoorWatch();
  const EXIT: DoorHere = { key: 'hall-exit', out: OUT_DOWN, label: 'Out to the square', go: () => h.goSquare() };
  let sinceCheck = 0;
  let clock = 0;

  function walkThen(to: Point, then: (() => void) | null): void {
    void api.walk(to).then((path) => {
      if (!path) return toast('There is no way there.');
      if (path.length <= 1) return then?.();
      me.follow(path, then, true);
    });
  }

  async function refreshReady(): Promise<void> {
    if (!scene) return;
    const v = await api.getCastle(tz());
    props?.setReady(v);
  }

  /** Opens what a hall thing opens (an existing panel), or says why not. */
  async function act(o: CastleOpens): Promise<void> {
    if (o === 'quests') return panels.show('quests');
    if (o === 'board') return h.openBoard();
    if (o === 'errand') {
      if (!(await api.getErrand())) return toast(CASTLE_LINES.noErrand);
      return h.openErrand();
    }
    if (o === 'book') {
      const shut = stageLockLine('book');
      return shut ? toast(shut) : panels.show('book');
    }
    // The herald: the seasonal event card while it runs (or waits to be taken), else today's festival line, else a calm word.
    const m = await api.getMidwinter();
    if (m.enabled && (m.open || m.canClaim)) return panels.show('midwinter');
    const sq = await api.getSquare();
    toast(sq.festival && isFestival(sq.festival) ? sq.festival.line : CASTLE_LINES.noEvent);
  }

  /** Walk to the front of a piece, face it, then open what it opens. */
  function useAt(typeId: string, o: CastleOpens): void {
    const front = castleFront(typeId);
    if (!front) return void act(o);
    walkThen(front, () => {
      me.c.face(YAW.up);
      void act(o);
    });
  }

  const decor = (typeId: string): string =>
    typeId === 'hall_dais' ? CASTLE_LINES.throne : typeId === 'hall_hearth' ? CASTLE_LINES.hearth : typeId === 'hall_armor' ? CASTLE_LINES.armor : '';

  const place: Place3d = {
    claims: (ray) => !!scene && ((props?.pick(ray) ?? null) !== null || (life?.pick(ray) ?? null) !== null),
    cues() {
      if (!scene) return [];
      const out: Cue[] = [];
      // The two who open something stand at their desks: one thing, the ring in front of the desk, the bubble over the person.
      for (const f of CASTLE_FIGURES) {
        const at = castleFigureAt(f);
        const desk = castleFigureDesk(f.id);
        const front = desk ? castleFront(desk) : null;
        if (f.opens && front) out.push(frontCue(`hall:${f.id}`, front, at, 1.75, f.opens === 'quests' ? 'task' : 'talk', { x: at.x - U, y: at.y - U / 2, w: 2 * U, h: 2 * U }, { news: props?.ready(f.opens) ?? false }));
        else out.push(personCue(`hall:${f.id}`, at, 'talk', { quiet: true }));
      }
      for (const [id, o, act] of [['hall_board', 'board', 'read'], ['hall_errand_post', 'errand', 'task'], ['hall_lectern', 'book', 'book']] as const) {
        const front = castleFront(id);
        if (!front || !scene.items.some((i) => i.typeId === id)) continue; // the lectern is not there before the Book opens
        const over = { x: front.x, y: front.y - U };
        out.push(frontCue(`hall:${id}`, front, over, id === 'hall_board' ? 1.9 : 1.6, act, { x: over.x - U / 2, y: over.y - U / 2, w: U, h: U }, { news: props?.ready(o) ?? false, quiet: !(props?.ready(o) ?? false) }));
      }
      return out;
    },
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (!scene) return false;
      const who = life?.pick(ray) ?? null;
      if (who) {
        life?.talk(who, me.pos);
        const fig = castleFigure(who);
        const desk = castleFigureDesk(who);
        if (fig?.opens && desk) useAt(desk, fig.opens);
        return true;
      }
      const hit = props?.pick(ray) ?? null;
      if (hit?.typeId === 'hall_bench') {
        // The long tables: sit on the bench you tapped (the side you tapped; the guard plans it on the hall's grid with the hall's types).
        void api.sit(hit.uid, ground ?? undefined).then((r) => {
          if (!r) return toast('That seat cannot be reached.');
          me.follow(r.path, () => me.sit(r.seat, YAW[r.seat.facing], HALL_BENCH_SEAT));
        });
        return true;
      }
      if (hit) {
        if (hit.opens) useAt(hit.typeId, hit.opens);
        else {
          const line = decor(hit.typeId);
          if (line) toast(line);
        }
        return true;
      }
      if (h.seats.tap(ray, ground)) return true;
      if (!ground) return true;
      if (onCastleExit(ground) && onCastleExit(me.pos) && !me.c.walking) {
        h.goSquare();
        return true;
      }
      if (tapsDoorway(view.room, ground)) {
        if (onCastleExit(me.pos) && !me.c.walking) h.goSquare();
        else walkThen(matMiddle(view.room), () => onCastleExit(me.pos) && h.goSquare());
        return true;
      }
      walkThen(ground, null);
      return true;
    },
    update(dt, t) {
      if (!scene) return;
      clock += dt;
      props?.update(view.backWallsShow);
      life?.update(dt, t, me.pos);
      exitWatch.frame(onCastleExit(me.pos) ? EXIT : null, me.c.walking, dt, panels.open === null);
      sinceCheck += dt;
      if (sinceCheck >= READY_CHECK_S) {
        sinceCheck = 0;
        void refreshReady();
      }
    },
    leave() {
      exitWatch.reset();
      props?.dispose();
      props = null;
      life?.dispose();
      life = null;
      scene = null;
      h.hudForPublic(false);
    },
  };

  /** Into the hall by its door (from the square's castle gate). */
  async function enter(): Promise<boolean> {
    const v = stageViewNow();
    const next = castleScene(v && v.staged ? v.open : null);
    const items = castleViewItems(next);
    const at = castleArrival();
    // MW7: dressed for Midwinter while the season look is on (the tavern's garland and the square's festival read the same switch).
    const winter = (await api.getSeason().catch(() => null))?.festive === true;
    if (!(await h.show(next.room, items, at, () => guard.enter(next, () => me.pos, { lookup: castleLookup, viewItems: items, anchor: at })))) return false;
    scene = next;
    exitWatch.reset();
    sinceCheck = 0;
    const parent = view.group.parent ?? view.group;
    props?.dispose();
    props = buildHallProps(parent, next, winter);
    life?.dispose();
    life = buildHallLife(parent);
    me.c.face(YAW.up);
    h.hudForPublic(true);
    void refreshReady();
    return true;
  }

  return {
    place,
    get inHall(): boolean {
      return scene !== null;
    },
    enter,
    /** Out of the hall (another room opens): props gone, the api is the real one again. */
    exit(): void {
      if (!scene && !guard.on) return;
      place.leave?.();
      guard.exit();
    },
    /** e2e: open what a hall thing opens (as a tap on it would, without the walk), and the middle of the door. */
    act: (o: CastleOpens): Promise<void> => act(o),
    exitMid: (): Point => {
      const r = castleExitRect();
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    },
    status: (): string => (scene ? 'You are in the great hall' : 'The castle: quests, the notice board and the herald'),
  };
}

export type Castle3d = ReturnType<typeof setupCastle3d>;
