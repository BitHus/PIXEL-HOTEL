// GH2 public-room guard + the lobby BALANCE GATE (docs/PLAN-GRAND-HOTEL.md 11): while the player is in the lobby or on a landing, no call writes
// a ledger entry, the wallet and the items stay as they were, the walk and the sit run on the public grid, and leaving restores the real api.
import { describe, expect, it } from 'vitest';
import { applyChange, createNewPlayer, lobbyScene, landingScene, publicArrival, saveKey, seededRng, toSaveText, visitShowcaseView, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { createPublicGuard, viewItemsOf } from './publicGuard.ts';

const t = 1000;
function open() {
  const s0 = createNewPlayer(undefined, 0);
  const s: GameState = { ...applyChange(s0, { reason: 'debug', materials: { dirt: 10 } }, 0)!, playerCreated: true };
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => t, seededRng(3)).api;
  return { api, s };
}

describe('public room guard', () => {
  it('only replaces the story rug, leaving the lounge and welcome rugs and public seats in place', () => {
    const scene = lobbyScene();
    const shown = viewItemsOf(scene);
    expect(shown.filter(i => i.typeId === 'rug')).toHaveLength(1);
    const welcome = scene.items.find(i => i.typeId === 'thatch_rug')!;
    expect(shown).toContain(welcome);
    // Moving that rug into the story nook must still hide it under the woven carpet.
    const story = scene.items.find(i => i.typeId === 'rug' && !shown.includes(i))!;
    const moved = { ...welcome, x: story.x, y: story.y };
    expect(viewItemsOf({ room: scene.room, items: [moved] })).not.toContain(moved);
    for (const item of scene.items.filter(i => ['lord_chair', 'gilded_chair', 'cushion_bench', 'cask_table'].includes(i.typeId))) {
      expect(shown).toContain(item);
    }
  });

  it('refuses every room-changing call in the lobby: no ledger entry, the same wallet, the same items (balance gate)', async () => {
    const { api, s } = open();
    await api.enterRoom(s.player.hotelRoomId);
    const before = api.snapshot();
    const guard = createPublicGuard(api);
    const scene = lobbyScene();
    guard.enter(scene, () => publicArrival('lobby', 'door'));
    expect(guard.on).toBe(true);
    expect((await api.placeBlock(3, 3, 'dirt')).kind).toBe('refused');
    expect((await api.hitBlock(3, 3)).kind).toBe('refused');
    expect((await api.plantSeed(3, 3, 'turnip_seed')).kind).toBe('refused');
    expect((await api.hitPlant(3, 3)).kind).toBe('refused');
    expect(await api.dropItem('dirt', 1)).toEqual({ ok: false, problem: 'no_room' });
    expect(await api.useDoor('suite_to_tavern')).toBeNull();
    expect(await api.placeItem(1, { x: 48, y: 48, facing: 'down' } as never)).toBeNull();
    expect(await api.pickUpItem(scene.items[0]!.uid)).toBeNull();
    expect(await api.useItem(scene.items[0]!.uid)).toBeNull();
    expect(await api.upgradeRoom(scene.room.id)).toBeNull();
    expect(await api.paintFloor(scene.room.id, { c: 0, r: 0 }, { c: 1, r: 1 }, 'wood_planks')).toBeNull();
    const after = api.snapshot();
    expect(after.ledger.length).toBe(before.ledger.length);
    expect(after.player.wallet).toEqual(before.player.wallet);
    expect(after.items).toEqual(before.items);
    expect(after.rooms).toEqual(before.rooms);
    guard.exit();
  });

  it('walks and sits on the public grid; items are the scene pieces the view can draw', async () => {
    const { api } = open();
    const guard = createPublicGuard(api);
    const scene = lobbyScene();
    const from = publicArrival('lobby', 'door');
    guard.enter(scene, () => from);
    const path = await api.walk({ x: 17 * 32 + 16, y: 2 * 32 + 16 });
    expect(path?.[0]).toEqual(from);
    expect(path?.length).toBeGreaterThan(1);
    const sofa = scene.items.find((i) => i.typeId === 'sofa')!;
    const sit = await api.sit(sofa.uid);
    expect(sit?.seat).toBeDefined();
    const items = await api.getItems();
    expect(items).toEqual(viewItemsOf(scene));
    expect(items.some((i) => i.typeId === 'fire_bowl')).toBe(false);
    expect((await api.stepRoomDrops()).drops).toEqual([]);
    guard.exit();
  });

  it('a landing works the same; exit restores the real methods', async () => {
    const { api, s } = open();
    const guard = createPublicGuard(api);
    guard.enter(landingScene(1), () => publicArrival({ landing: 1 }, 'lift'));
    expect(await api.getItems()).toEqual(viewItemsOf(landingScene(1)));
    guard.exit();
    expect(guard.on).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(api, 'walk')).toBe(false);
    await api.enterRoom(s.player.hotelRoomId);
    expect((await api.getItems()).every((i) => i.uid >= 0)).toBe(true);
  });
  it('SHOWCASES FOR VISITORS: a showcase uid of the scene never reaches the own saved piece with the same uid; setShown is refused', async () => {
    const s0 = createNewPlayer(undefined, 0);
    let s: GameState = { ...applyChange(s0, { reason: 'debug', addFurniture: ['curio_shelf'], materials: { pearl: 2 } }, 0)!, playerCreated: true };
    const own = s.items.find((i) => i.typeId === 'curio_shelf')!;
    s = { ...s, items: s.items.map((i) => (i.uid === own.uid ? { ...i, roomId: s.player.hotelRoomId, x: 96, y: 0, shown: { ids: ['pearl', null, null] } } : i)) };
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => t, seededRng(3)).api;
    expect((await api.getShowcase(own.uid))?.visit).toBeUndefined();
    const host = { uid: own.uid, typeId: 'best_catch_plaque', shown: { ids: ['mudfin'] } };
    const guard = createPublicGuard(api);
    const scene = lobbyScene();
    guard.enter(scene, () => publicArrival('lobby', 'door'), { showcases: new Map([[own.uid, visitShowcaseView(host, { cm: 15, g: 0 })!]]) });
    const v = await api.getShowcase(own.uid);
    expect(v).toMatchObject({ visit: true, kind: 'fish', typeId: 'best_catch_plaque', choices: [] });
    expect(v!.plaque!.cm).toBe(15);
    expect(await api.getShowcase(own.uid + 1)).toBeNull();
    expect(await api.setShown(own.uid, 1, 'pearl')).toBeNull();
    expect(api.snapshot().player.materials.pearl).toBe(2); // untouched: the refused call moved nothing
    guard.exit();
    // A public room without showcases: the own piece is not reachable from there either.
    guard.enter(scene, () => publicArrival('lobby', 'door'));
    expect(await api.getShowcase(own.uid)).toBeNull();
    guard.exit();
    expect((await api.getShowcase(own.uid))?.kind).toBe('items');
  });

  it('the end of one guard leaves the rules of another place alone; its own later changes do go', async () => {
    const { api } = open();
    const old = createPublicGuard(api);
    const next = createPublicGuard(api);
    old.enter(lobbyScene(), () => publicArrival('lobby', 'door'));
    next.enter(landingScene(1), () => publicArrival({ landing: 1 }, 'lift'));
    old.exit();
    expect(old.on).toBe(false);
    expect(await api.getItems()).toEqual(viewItemsOf(landingScene(1)));
    expect(await api.useDoor('suite_to_tavern')).toBeNull();
    next.replace('walk', async () => null);
    expect(await api.walk({ x: 40, y: 40 })).toBeNull();
    next.exit();
    for (const n of ['walk', 'getItems', 'useDoor']) expect(Object.prototype.hasOwnProperty.call(api, n)).toBe(false);
  });
});
