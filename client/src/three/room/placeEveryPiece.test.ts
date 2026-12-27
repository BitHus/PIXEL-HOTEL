// CLAW 10 DEC (owner: "prizes from the claw, when I place them they just disappear"): EVERY furniture type that can be placed goes from the
// bag (ledger, as a claw win does) into each start room it fits by the shared placing rules, and then (a) is still ONE piece with its uid and
// type, in that room, and nothing else was lost; (b) the 3D room really draws it: its model has geometry with a size, stands at a finite
// point, is not hidden, and the merged batch the room draws grows by it. Claw prizes, trophies, keepsakes, renown gifts, event pieces,
// surface, wall and floor pieces all run through here, so a piece that places but cannot be seen fails this test.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  CLAW_PRIZES, FURNITURE_TYPES, applyChange, confirmPlacing, createNewPlayer, fitsRoomKind, getFurnitureType, startNewPlacing, topRect, wallBands,
  type FurnitureItem, type GameState, type Room,
} from '@pixel-hotel/shared';
import { RoomView3d } from './roomView.ts';
import { staticMeshes } from './mergeStatic.ts';

vi.mock('../world.ts', async (original) => (await import('./testWorlds.ts')).keepWorlds(await original()));

// The building paints a few canvas textures; in node a do-nothing canvas is enough (as in roomFade.test.ts).
const ctx: unknown = new Proxy({}, { get: (_t, p) => (p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 })), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });

/** Candidate centres: along the back wall bands (wall pieces), else the middles of every top in the room, then a floor grid. */
function spots(room: Room, items: readonly FurnitureItem[], typeId: string): { x: number; y: number }[] {
  const t = getFurnitureType(typeId);
  const out: { x: number; y: number }[] = [];
  if (t.wall) {
    for (const b of wallBands(room)) for (let x = b.x + 8; x < b.x + b.w; x += 8) out.push({ x, y: b.y + b.h / 2 });
    return out;
  }
  if (t.onSurface || t.freeOnSurface || t.placeFree) {
    for (const i of items) {
      if (i.roomId !== room.id) continue;
      const r = topRect(i, getFurnitureType(i.typeId));
      if (r) out.push({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    }
  }
  for (let y = 16; y < room.h; y += 16) for (let x = 16; x < room.w; x += 16) out.push({ x, y });
  return out;
}

/** Vertices the room's ITEMS draw (merged batches and loose meshes; shadow-only proxies do not count). The building is left out: it may be
 *  rebuilt round a wall item (T13C-1, the kitchen hearth gives way), which changes its own vertex count. */
function drawnVerts(view: RoomView3d): number {
  let n = 0;
  const world = view.world.group;
  view.group.traverse((o) => {
    let p: THREE.Object3D | null = o;
    while (p && p !== world) p = p.parent;
    if (p === world) return;
    if (o instanceof THREE.Mesh && !o.userData.shadowProxy && o.visible) n += (o.geometry as THREE.BufferGeometry).attributes.position!.count;
  });
  return n;
}

/** Pieces that can not stand alone in a start room by design (a bar extension joins a counter; farm pieces are checked on the farm). */
const NOT_ALONE = new Set(['counter_ext']);

describe('CLAW 10 DEC: every placeable piece is kept and drawn after a place', () => {
  it('each type places in a start room it fits, stays one piece with its uid, and the 3D room draws it', () => {
    const base = createNewPlayer(undefined, 0);
    const rooms = base.rooms.filter((r) => r.kind === 'hotel' || r.kind === 'shop' || r.kind === 'farm');
    const views = new Map(rooms.map((r) => [r.id, new RoomView3d(new THREE.Scene(), r, base.items)]));
    const baseline = new Map(rooms.map((r) => [r.id, drawnVerts(views.get(r.id)!)]));
    const problems: string[] = [];
    const placedNowhere: string[] = [];
    for (const t of FURNITURE_TYPES) {
      let placed = 0;
      for (const room of rooms) {
        if (!fitsRoomKind(t, room)) continue;
        // Into the bag the way a claw win (or any gain) does it: the ledger gives the uid.
        const s0 = applyChange({ ...base, currentRoomId: room.id }, { reason: 'claw', addFurniture: [t.id] }, 0) as GameState;
        const uid = s0.nextUid - 1;
        let next: FurnitureItem[] | null = null;
        for (const c of spots(room, s0.items, t.id)) {
          next = confirmPlacing(room, s0.items, { ...startNewPlacing(t.id, c, uid), facing: t.facings[0]! }, { ownerId: s0.player.id, newUid: () => s0.nextUid });
          if (next) break;
        }
        if (!next) continue;
        placed++;
        const mine = next.filter((i) => i.uid === uid);
        if (mine.length !== 1 || mine[0]!.typeId !== t.id || mine[0]!.roomId !== room.id || next.length !== s0.items.length) {
          problems.push(`${t.id} in ${room.kind}: lost on place (${JSON.stringify(mine)})`);
          continue;
        }
        const view = views.get(room.id)!;
        view.setItems(next);
        const model = view.model(uid);
        const box = model ? new THREE.Box3().setFromObject(model) : null;
        const size = box?.getSize(new THREE.Vector3());
        const meshes = model ? staticMeshes(model).length : 0;
        const p = model?.position;
        const gained = drawnVerts(view) - baseline.get(room.id)!;
        if (!model || meshes === 0 || !size || Math.min(size.x, size.y, size.z) <= 0.001 || !p || ![p.x, p.y, p.z].every(Number.isFinite) || p.y < -0.01 || !model.visible || gained <= 0) {
          problems.push(`${t.id} in ${room.kind}: not drawn (model ${!!model}, meshes ${meshes}, size ${size?.toArray().map((q) => q.toFixed(2))}, at ${p?.toArray().map((q) => q.toFixed(2))}, visible ${model?.visible}, batch +${gained})`);
        }
      }
      if (placed === 0 && !NOT_ALONE.has(t.id)) placedNowhere.push(t.id);
    }
    for (const v of views.values()) v.setItems(base.items);
    expect(problems).toEqual([]);
    // A type that fits a start room but finds no spot at all would hide a broken rule: name it here on purpose if that is ever right.
    expect(placedNowhere).toEqual([]);
  }, 240_000);

  it('the claw prizes are all placeable furniture with a model (the 28 of clawPrizes.json, MI-9)', () => {
    expect(CLAW_PRIZES.length).toBe(28); // MI-9: + 12 second-shelf prizes
    for (const p of CLAW_PRIZES) expect(FURNITURE_TYPES.some((t) => t.id === p.id), p.id).toBe(true);
  });
});
