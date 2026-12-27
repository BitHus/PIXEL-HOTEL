// THE READ-ONLY GUARD of a public room (GH2, docs/PLAN-GRAND-HOTEL.md 1.5 'inPublicRoom'). While the player stands in the Grand Hotel lobby or a
// landing (data rooms, negative ids, never saved), the GameAPI's own current room is still the saved room the player came from. So every
// room-bound call is shadowed on the api object for the visit: the walk and the sit plan on the PUBLIC grid (shared grandHotel.ts publicGrid +
// the same A* and seat rule), the items read back are the scene's, and every call that would change a room, the bag or the wallet from where
// the avatar stands (PUBLIC_REFUSED_CALLS) is refused. Leaving the public room takes the shadows off (the prototype methods come back).
// STAND-IN: the plan's GameAPI enterPublic / leavePublic + an inPublicRoom guard inside LocalGameAPI replace this (HOOKS NEEDED in NOTES).
import {
  HOTEL_LOBBY_ID, lobbyZone, PUBLIC_REFUSED_CALLS, buildNavGrid, doorZoneRect, hotelLookup, safeStandSpot, walkPathSafe, isHotelType, planSit, roomBlockers, type BlockResult, type DropItemReply, type FurnitureItem,
  type FurnitureLookup, type GameAPI, type NavGrid, type Point, type PublicScene, type Room, type RoomDropsView, type ShowcaseView, type SitResult,
} from '@pixel-hotel/shared';

/** Refusal replies by call (the shape each caller expects; null where the API answers null). */
const BLOCK_NO: BlockResult = { kind: 'refused', problem: 'not_buildable' };
const DROP_NO: DropItemReply = { ok: false, problem: 'no_room' };
const REFUSAL: Record<(typeof PUBLIC_REFUSED_CALLS)[number], unknown> = {
  useDoor: null, placeItem: null, moveItem: null, rotateItem: null, pickUpItem: null, serve: null, applyStyle: null, paintFloor: null,
  placeBlock: BLOCK_NO, rotateBlock: BLOCK_NO, hitBlock: BLOCK_NO, plantSeed: BLOCK_NO, hitPlant: BLOCK_NO, spliceSeed: BLOCK_NO,
  upgradeRoom: null, dropItem: DROP_NO, useItem: null, castAt: null, chopTree: null, setShown: null,
};

/** The scene's pieces the room view may draw (registered furniture types only; hotel-only types are drawn by hotel/lobby3d.ts). */
export function viewItemsOf(scene: Pick<PublicScene, 'room' | 'items'>): FurnitureItem[] {
  // The story nook uses one woven carpet in hotelScene3d. Keep the public grid and seat IDs intact.
  const story = scene.room.id === HOTEL_LOBBY_ID ? lobbyZone('story') : null;
  return scene.items.filter(i => {
    if (isHotelType(i.typeId)) return false;
    if (!story || (i.typeId !== 'rug' && i.typeId !== 'thatch_rug')) return true;
    return i.x < story.x || i.x >= story.x + story.w || i.y < story.y || i.y > story.y + story.h;
  });
}

/** The middle of a room's door zone (O18 anchor); a room without a known shape falls back to its middle. */
function doorAnchor(room: Room): Point {
  try {
    const z = doorZoneRect(room);
    return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
  } catch {
    return { x: room.w / 2, y: room.h / 2 };
  }
}

export interface PublicGuard {
  readonly on: boolean;
  /**
   * Shadows the api for this scene; `from` is where the avatar stands now (px). Any data room works (the castle square, CS1): `lookup`
   * resolves its local types (default: the hotel's), `viewItems` are the pieces the room view draws (default: the registered ones).
   */
  enter(
    scene: { room: Room; items: FurnitureItem[] },
    from: () => Point,
    opts?: { lookup?: FurnitureLookup; viewItems?: FurnitureItem[]; anchor?: Point; showcases?: ReadonlyMap<number, ShowcaseView> },
  ): void;
  /** Another answer to one call for the rest of this visit (the beach's own way of walking). */
  replace(name: keyof GameAPI, fn: (...a: never[]) => unknown): void;
  /** Takes every shadow of THIS guard off (one that another place has put its own over stays). */
  exit(): void;
}

export function createPublicGuard(api: GameAPI): PublicGuard {
  const target = api as unknown as Record<string, unknown>;
  const shadowed = new Map<string, unknown>();
  const shadow = (name: string, fn: (...a: never[]) => unknown): void => {
    Object.defineProperty(target, name, { value: fn, configurable: true, writable: true, enumerable: false });
    shadowed.set(name, fn);
  };
  const exit = (): void => {
    for (const [n, fn] of shadowed) if (target[n] === fn) delete target[n];
    shadowed.clear();
  };
  return {
    get on() {
      return shadowed.size > 0;
    },
    enter(scene, from, opts) {
      exit();
      const lookup = opts?.lookup ?? hotelLookup;
      let grid: NavGrid | null = null;
      // The same grid as grandHotel.ts publicGrid (its furniture, local types included, blocks) and the same A*.
      const g = (): NavGrid => (grid ??= buildNavGrid(scene.room, roomBlockers(scene.room, scene.items, lookup)));
      const viewItems = opts?.viewItems ?? viewItemsOf(scene);
      // O18: the anchor is the arrival spot (always reachable from the door) or the door zone: a seat, bed or shut pocket is left by a cell
      // the anchor reaches. Never from() here: enter runs before the avatar is moved into the scene.
      const anchor = opts?.anchor ? { ...opts.anchor } : doorAnchor(scene.room);
      shadow('walk', async (to: Point): Promise<Point[] | null> => (Number.isFinite(to.x) && Number.isFinite(to.y) ? walkPathSafe(g(), from(), to, anchor) : null));
      shadow('stopWalk', async (): Promise<void> => {});
      shadow('sit', async (uid: number, tap?: Point): Promise<SitResult | null> => {
        const item = scene.items.find((i) => i.uid === uid);
        if (!item) return null;
        const at = from();
        const stand = safeStandSpot(g(), at, anchor);
        const plan = planSit(g(), stand, item, lookup(item.typeId), tap ?? null, []);
        if (!plan || (stand.x === at.x && stand.y === at.y)) return plan;
        return { ...plan, path: [{ ...at }, ...plan.path] };
      });
      shadow('getItems', async (): Promise<FurnitureItem[]> => viewItems.map((i) => ({ ...i })));
      // SHOWCASES FOR VISITORS (19 Dec): a showcase here is the scene's (a visited host's shelf / plaque, read only), never one of the
      // player's own saved pieces that happens to share its uid; a room without showcases answers null.
      const showcases = opts?.showcases ?? new Map<number, ShowcaseView>();
      shadow('getShowcase', async (uid: number): Promise<ShowcaseView | null> => {
        const v = showcases.get(uid);
        return v ? { ...v, slots: [...v.slots], choices: [] } : null;
      });
      shadow('stepRoomDrops', async (): Promise<RoomDropsView> => ({ roomId: scene.room.id, drops: [], picked: [], gains: [], bagFull: false, banked: [] }));
      for (const n of PUBLIC_REFUSED_CALLS) {
        const reply = REFUSAL[n];
        shadow(n, async () => (reply && typeof reply === 'object' ? { ...reply } : reply));
      }
    },
    replace: shadow,
    exit,
  };
}
