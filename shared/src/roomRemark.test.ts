// GUESTS SEE YOUR ROOM (regularRemark.ts roomRemark): your pet, what you show and your rare furniture, once per regular per thing, one per sit.
import { describe, expect, it } from 'vitest';
import remarks from '../data/regularRemarks.json';
import { FIRST_GUESTS_PATIENT, REGULAR_REMARK_MIN_VISITS, SHOP_TICK_MS } from './config.ts';
import { EVENING_TOLD_KEY } from './eveningGuest.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { stepTavern } from './guests.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { fillPiece, furnitureNotedKey, petNotedKey, roomRemark, shownNotedKey } from './regularRemark.ts';
import { regularKey } from './regulars.ts';
import { seededRng } from './rng.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const HOB = { id: 'hob_wicket' };

function known(visits = REGULAR_REMARK_MIN_VISITS): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = { ...s.player.seen, 'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 }, [regularKey(HOB.id)]: { count: visits, firstSeenAt: 0 } };
  return { ...s, look: { ...s.look, hat: '' }, player: { ...s.player, staged: true, seen } };
}
function placed(s: GameState, typeId: string, shown?: string[], roomId = s.tavern.roomId): GameState {
  const next = applyChange(s, { reason: 'debug', addFurniture: [typeId] }, 1)!;
  return { ...next, items: next.items.map((i) => (i.typeId === typeId ? { ...i, roomId, x: 96, y: 160, ...(shown ? { shown: { ids: shown } } : {}) } : i)) };
}
const withPlayer = (s: GameState, p: Partial<GameState['player']>): GameState => ({ ...s, player: { ...s.player, ...p } });

describe('the lines', () => {
  it('fit a bubble with the longest name', () => {
    const longest = (names: readonly string[]): string => names.reduce((a, b) => (b.length > a.length ? b : a), '');
    const furniture = longest(FURNITURE_TYPES.map((f) => f.name));
    const thing = longest(MATERIAL_TYPES.filter((m) => m.group === 'material').map((m) => m.name));
    const check = (lines: readonly string[], name: string): void => {
      for (const l of lines) expect(fillPiece(l.replace(/\{pet\}/g, '{piece}').replace('{cm}', '180'), name).length, l).toBeLessThanOrEqual(85);
    };
    for (const l of Object.values(remarks.furniture)) check(l, furniture);
    for (const l of Object.values(remarks.shown)) check(l, thing);
    for (const l of Object.values(remarks.pet)) check(l, 'Sir Barksalot 16');
  });
});

describe('roomRemark', () => {
  it('a new tavern without a pet, a showpiece or rare furniture says nothing', () => {
    expect(roomRemark(known(), HOB, 5)).toBeNull();
  });

  it('rare furniture in the tavern: rarest first, each once per regular, words only', () => {
    const s = placed(placed(known(), 'fish_tank'), 'bone_throne');
    expect(roomRemark(placed(known(REGULAR_REMARK_MIN_VISITS - 1), 'bone_throne'), HOB, 5)).toBeNull();
    const a = roomRemark(s, HOB, 5)!;
    expect(a.text).toContain(getFurnitureType('bone_throne').name);
    expect(a.state.player.seen[furnitureNotedKey(HOB.id, 'bone_throne')]).toEqual({ count: 1, firstSeenAt: 5 });
    expect({ ...a.state, player: { ...a.state.player, seen: s.player.seen } }).toEqual(s);
    const b = roomRemark(a.state, HOB, 6)!;
    expect(b.text).toContain(getFurnitureType('fish_tank').name);
    expect(roomRemark(b.state, HOB, 7)).toBeNull();
  });

  it('not in another room, not a common piece, not a keepsake, not an empty showcase', () => {
    const s = known();
    for (const x of [placed(s, 'bone_throne', undefined, s.player.hotelRoomId), placed(s, 'chair'), placed(s, 'keepsake_mine_lantern'), placed(s, 'best_catch_plaque'), placed(s, 'jewel_plinth')]) expect(roomRemark(x, HOB, 5)).toBeNull();
  });

  it('what a shelf holds and the fish on the Catch Wall, with its real length', () => {
    const shelf = roomRemark(placed(known(), 'curio_shelf', ['night_pearl']), HOB, 5)!;
    expect(shelf.text).toContain('Night pearl');
    expect(shelf.state.player.seen[shownNotedKey(HOB.id, 'night_pearl')]).toBeDefined();
    const fish = withPlayer(placed(known(3), 'best_catch_plaque', ['moonscale_eel']), { fishRecords: { moonscale_eel: { cm: 71, g: 900, at: 1 } } as never });
    expect(roomRemark(fish, HOB, 5)!.text).toBe('71 cm, that Moonscale eel on the wall! Did it pull you in?');
  });

  it('your pets by name, before the furniture; each pet once', () => {
    let s = withPlayer(placed(known(), 'bone_throne'), { pet: { name: 'Pip' }, dog: { name: 'Biscuit', day: 0, digs: 0, at: 0 } });
    s = applyChange(s, { reason: 'debug', materials: { pet_ember_mouse: 1 } }, 1)!;
    s = withPlayer(s, { companion: 'pet_ember_mouse' });
    const said: string[] = [];
    for (let r = roomRemark(s, HOB, 5); r; r = roomRemark(r.state, HOB, 5)) {
      said.push(r.text);
      s = r.state;
    }
    expect(said).toHaveLength(4);
    expect(said[0]).toContain('Ember mouse');
    expect(said[1]).toContain('Biscuit');
    expect(said[2]).toContain('Pip');
    expect(said[3]).toContain(getFurnitureType('bone_throne').name);
    expect(s.player.seen[petNotedKey(HOB.id, 'cat')]).toBeDefined();
  });

  it('in the real evening: a regular sits down and says exactly one thing about it', () => {
    const s0 = known();
    // Tonight's wish is told already: that line goes first.
    let s = withPlayer(s0, { pet: { name: 'Pip' }, seen: { ...s0.player.seen, [EVENING_TOLD_KEY]: { count: 1, firstSeenAt: 0 } } });
    const rng = seededRng(7);
    const said: string[] = [];
    for (let t = SHOP_TICK_MS; t <= 240_000 && said.length === 0; t += SHOP_TICK_MS) {
      const r = stepTavern(s, { ...tavernWorld(s, true), regulars: true }, SHOP_TICK_MS, rng, t);
      s = r.state;
      for (const e of r.events) if (e.t === 'say' && e.text.includes('Pip')) said.push(e.text);
      s = tidy(serveAll(refillTaps(s, t), rng), t);
    }
    expect(said).toHaveLength(1);
    expect(Object.keys(s.player.seen).filter((k) => k.startsWith('pet_noted:'))).toHaveLength(1);
  });
});
