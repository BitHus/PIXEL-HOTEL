// IDEAS B5 second half (regularRemark.ts blockRemark: a regular notices a rare block in the tavern) and IDEAS B8 (regularHint.ts busyHint:
// on a busy night a served regular names the order that waited most). Words only: no money, no rng.
import { describe, expect, it } from 'vitest';
import remarks from '../data/regularRemarks.json';
import { BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { FIRST_GUESTS_PATIENT, REGULAR_HINT_MIN_VISITS, REGULAR_HINT_MIN_WAITING, REGULAR_REMARK_MIN_VISITS, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { JEWEL_IDS, SEVENFOLD } from './jewels.ts';
import { applyChange } from './ledger.ts';
import { busyHint, busyLine } from './regularHint.ts';
import { blockNotedKey, blockRemark, fillPiece, plinthRemark, remarkableBlocks } from './regularRemark.ts';
import { regularKey } from './regulars.ts';
import { pendingAsk, worldAskStep } from './regularWorldAsk.ts';
import { seededRng } from './rng.ts';
import { STAGE_IDS } from './staging.ts';
import type { Guest } from './tavern.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const cell = (id: string) => ({ id, hits: 0, hitAt: 0 }) as never;
const longestBlockName = BLOCK_TYPES.reduce((a, b) => (b.name.length > a.length ? b.name : a), '');

describe('B5 block remark data', () => {
  it('three lines per rank, each with {piece}, short enough for a bubble with the longest block name', () => {
    const lines = (remarks as unknown as { block: Record<string, string[]> }).block;
    expect(Object.keys(lines).sort()).toEqual(['legendary', 'rare', 'ultra_rare']);
    for (const list of Object.values(lines)) {
      expect(list).toHaveLength(3);
      for (const l of list) {
        expect(l).toContain('{piece}');
        expect(fillPiece(l, longestBlockName).length, `${l} / ${longestBlockName}`).toBeLessThanOrEqual(80);
      }
    }
  });
});

describe('B5 blockRemark rule', () => {
  const rare = BLOCK_TYPES.find((b) => b.rank === 'rare')!;
  const ultra = BLOCK_TYPES.find((b) => b.rank === 'ultra_rare')!;
  const common = BLOCK_TYPES.find((b) => b.rank === 'common')!;

  it('never a common block; any level of a stack counts; rarest first', () => {
    expect(remarkableBlocks('hob_wicket', { blocks: { '1,1': [cell(common.id)] } }, {})).toEqual([]);
    const p = remarkableBlocks('hob_wicket', { blocks: { '1,1': [cell(common.id), cell(rare.id)], '2,1': [cell(ultra.id)] } }, {});
    expect(p.map((x) => x.id)).toEqual([ultra.id, rare.id]);
  });

  it('only from REGULAR_REMARK_MIN_VISITS visits, once per regular per block type, marked in seen', () => {
    const room = { blocks: { '1,1': [cell(rare.id)], '3,1': [cell(rare.id)] } };
    expect(blockRemark({ id: 'hob_wicket' }, room, {}, REGULAR_REMARK_MIN_VISITS - 1, 5)).toBeNull();
    const first = blockRemark({ id: 'hob_wicket' }, room, {}, REGULAR_REMARK_MIN_VISITS, 5)!;
    expect(first.text).toContain(rare.name);
    expect(first.seen[blockNotedKey('hob_wicket', rare.id)]).toEqual({ count: 1, firstSeenAt: 5 });
    expect(blockRemark({ id: 'hob_wicket' }, room, first.seen, 9, 6)).toBeNull();
    expect(blockRemark({ id: 'tam_rook' }, room, first.seen, 9, 6)?.text).toContain(rare.name);
  });
});

/** A save past the teaching serves, Hob met before, root ale on the taps, a long table. */
function knownSave(): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = { ...s.player.seen, 'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 }, [regularKey('hob_wicket')]: { count: 3, firstSeenAt: 0 } };
  return { ...s, look: { ...s.look, hat: '' }, player: { ...s.player, staged: true, seen } };
}

function withBlock(s: GameState, id: string): GameState {
  return { ...s, rooms: s.rooms.map((r) => (r.id === s.tavern.roomId ? { ...r, blocks: { ...r.blocks, '0,0': [cell(id)] } } : r)) };
}

function regularSits(s: GameState, ms = 240_000): { state: GameState; said: string[]; sat: boolean } {
  const rng = seededRng(11);
  const said: string[] = [];
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    const r = stepTavern(s, { ...tavernWorld(s, true), regulars: true }, SHOP_TICK_MS, rng, t);
    s = r.state;
    const regIds = new Set(s.tavern.guests.filter((g) => g.regular).map((g) => g.id));
    for (const e of r.events as TavernEvent[]) if (e.t === 'say' && regIds.has(e.guestId)) said.push(e.text);
    if (s.tavern.guests.some((g) => g.regular && g.seated)) return { state: s, said, sat: true };
    s = tidy(serveAll(refillTaps(s, t), rng), t);
  }
  return { state: s, said, sat: false };
}

describe('RB4 jewel remarks', () => {
  function display(id: string | null, kind = 'jewel_plinth', hotel = false): GameState {
    const s = applyChange(knownSave(), { reason: 'debug', addFurniture: [kind] }, 1)!;
    const roomId = hotel ? s.player.hotelRoomId : s.tavern.roomId;
    return { ...s, items: s.items.map(i => i.typeId === kind ? { ...i, roomId, x: 96, y: 160, shown: { ids: [id] } } : i) };
  }

  it('names each jewel once per regular, without taking it or repeating a block remark', () => {
    for (const id of [...JEWEL_IDS, SEVENFOLD]) {
      const s = display(id);
      const r = plinthRemark(s, 'hob_wicket', REGULAR_REMARK_MIN_VISITS, 3)!;
      expect(r.text).toContain(getBlockType(id).name);
      expect(r.text.length).toBeLessThanOrEqual(80);
      expect(r.state.items).toBe(s.items);
      expect(r.state.player.wallet).toBe(s.player.wallet);
      expect(plinthRemark(r.state, 'hob_wicket', 6, 4)).toBeNull();
      expect(plinthRemark(r.state, 'tam_rook', 6, 4)?.text).toBe(r.text);
      expect(blockRemark({ id: 'hob_wicket' }, { blocks: { '0,0': [cell(id)] } }, r.state.player.seen, 6, 4)).toBeNull();
    }
  });

  it('skips first visits, hotel displays, empty plinths, shelves and invalid jewels', () => {
    expect(plinthRemark(display('sunvault'), 'hob_wicket', REGULAR_REMARK_MIN_VISITS - 1, 2)).toBeNull();
    for (const s of [display('sunvault', 'jewel_plinth', true), display(null), display('sunvault', 'curio_shelf'), display('crystal')]) {
      expect(plinthRemark(s, 'hob_wicket', 5, 2)).toBeNull();
    }
  });

  it('lets requests and thanks go first, then notices the jewel on the next visit', () => {
    const s = display('sunvault');
    const reg = { id: 'nell_brackwater' };
    const seen = { ...s.player.seen, [regularKey(reg.id)]: { count: 6, firstSeenAt: 1 } };
    const ask = worldAskStep({ ...s, player: { ...s.player, seen } }, reg, 2, STAGE_IDS)!;
    const item = pendingAsk(ask.state.player.seen, reg.id)!.item;
    const given = applyChange(ask.state, { reason: 'debug', materials: { [item]: 1 } }, 3)!;
    const thanks = worldAskStep(given, reg, 4, STAGE_IDS)!;
    expect(pendingAsk(thanks.state.player.seen, reg.id)).toBeNull();
    expect(thanks.state.player.seen[blockNotedKey(reg.id, 'sunvault')]).toBeUndefined();
    expect(plinthRemark(thanks.state, reg.id, 6, 5)?.text).toContain('Sunvault');
  });

  it('speaks when Hob sits unless a rare placed block already got his attention', () => {
    const s = display('sunvault');
    const first = regularSits(s);
    expect(first.said.filter(line => line.includes('Sunvault'))).toHaveLength(1);
    const key = blockNotedKey('hob_wicket', 'sunvault');
    expect(first.state.player.seen[key]?.count).toBe(1);
    // Replay the same seating with Hob's memory carried over.
    const repeat = regularSits({ ...s, player: { ...s.player, seen: first.state.player.seen } });
    expect(repeat.state.tavern.guests.some(g => g.regular === 'hob_wicket' && g.seated)).toBe(true);
    expect(repeat.said.some(line => line.includes('Sunvault'))).toBe(false);
    const rare = BLOCK_TYPES.find(b => b.rank === 'rare')!;
    const busy = regularSits(withBlock(s, rare.id));
    expect(busy.said.some(line => line.includes(rare.name))).toBe(true);
    expect(busy.state.player.seen[key]).toBeUndefined();
  });
});

describe('B5 block remark in the live tavern', () => {
  it('a regular who knows you notices a rare block placed in the tavern when sitting down; the wallet is the same', () => {
    const rare = BLOCK_TYPES.find((b) => b.rank === 'rare')!;
    const plain = regularSits(knownSave());
    const r = regularSits(withBlock(knownSave(), rare.id));
    expect(plain.sat && r.sat).toBe(true);
    expect(r.said.some((t) => t.includes(rare.name))).toBe(true);
    expect(r.state.player.seen[blockNotedKey('hob_wicket', rare.id)]).toBeDefined();
    expect(plain.said.some((t) => t.includes(rare.name))).toBe(false);
    expect(r.state.player.wallet.gems).toBe(plain.state.player.wallet.gems);
    expect(r.state.player.wallet.gold).toBe(plain.state.player.wallet.gold);
  });
});

const g = (p: Partial<Guest> & { id: number }): Guest =>
  ({
    kind: 'browser',
    look: {} as Guest['look'],
    x: 200,
    y: 200,
    facing: 'down',
    path: [],
    speed: 72,
    phase: 'order',
    groupId: p.id,
    seat: null,
    seated: true,
    tolerance: 1,
    waitMs: 60_000,
    order: { item: 'root_ale', price: 5, coins: 5 },
    patienceMs: 30_000,
    warned: true,
    talkInMs: 600_000,
    sipInMs: 600_000,
    reaction: null,
    ...p,
  }) as Guest;
const hob = (p: Partial<Guest> = {}) => g({ id: -1, regular: 'hob_wicket', phase: 'eat', order: { item: 'root_ale', price: 5, coins: 5 }, ...p });
const visits = (n: number) => () => n;

describe('B8 busyHint rule', () => {
  it('needs REGULAR_HINT_MIN_WAITING waiting table guests, a served (eating) regular who knows you, and a guest that called out', () => {
    const two = [g({ id: -2, patienceMs: 20_000 }), g({ id: -3, patienceMs: 10_000 })];
    expect(REGULAR_HINT_MIN_WAITING).toBe(2);
    expect(busyHint([hob(), two[0]!], visits(5))).toBeNull(); // only one waiting
    expect(busyHint([hob(), ...two], visits(REGULAR_HINT_MIN_VISITS - 1))).toBeNull(); // does not know you yet
    expect(busyHint([hob({ phase: 'order' }), ...two], visits(5))).toBeNull(); // still waiting themselves
    expect(busyHint([hob({ hinted: true }), ...two], visits(5))).toBeNull(); // once per visit
    expect(busyHint([hob(), ...two.map((x) => ({ ...x, warned: false }))], visits(5))).toBeNull(); // nobody called out yet
    const h = busyHint([hob(), ...two], visits(5))!;
    expect(h).toEqual({ fromId: -1, targetId: -3, text: busyLine('Root ale', 5) });
    expect(h.text).toContain('Root ale');
  });

  it('never names the same guest twice, never a bar guest, never an unguessed riddle', () => {
    const a = g({ id: -2, patienceMs: 20_000 });
    const b = g({ id: -3, patienceMs: 10_000, pointedAt: true });
    expect(busyHint([hob(), a, b], visits(5))?.targetId).toBe(-2);
    const riddle = g({ id: -4, patienceMs: 1_000, order: { item: 'root_ale', price: 5, coins: 5, riddle: { clues: [], text: '?', answer: 'root_ale' } as never } });
    expect(busyHint([hob(), a, riddle], visits(5))?.targetId).toBe(-2);
    const bar = g({ id: -5, patienceMs: 500, kind2: 'bar' });
    expect(busyHint([hob(), a, bar], visits(5))).toBeNull(); // the bar guest does not count as a table waiting
  });

  it('every line fits a bubble with a long drink name', () => {
    for (let v = 0; v < 3; v++) expect(busyLine("Brewer's Midwinter spiced cider", v).length).toBeLessThanOrEqual(80);
  });
});

describe('B8 in the live tavern', () => {
  it('a served regular says the hint once, marks both guests, and nothing else changes', () => {
    const s0 = knownSave();
    const guests = [hob(), g({ id: -2, patienceMs: 40_000 }), g({ id: -3, patienceMs: 30_000 })];
    const s: GameState = { ...s0, tavern: { ...s0.tavern, guests, nextGuestInMs: 600_000 } };
    const run = (st: GameState, regulars: boolean) => stepTavern(st, { ...tavernWorld(st, true), regulars }, SHOP_TICK_MS, seededRng(3), SHOP_TICK_MS);
    const r = run(s, true);
    const said = (r.events as TavernEvent[]).filter((e) => e.t === 'say' && e.guestId === -1);
    expect(said).toHaveLength(1);
    expect(said[0]!.t === 'say' && said[0]!.text).toContain('Root ale');
    expect(r.state.tavern.guests.find((x) => x.id === -1)?.hinted).toBe(true);
    expect(r.state.tavern.guests.find((x) => x.id === -3)?.pointedAt).toBe(true);
    // The next step says nothing more (once per regular per visit).
    const r2 = stepTavern(r.state, { ...tavernWorld(r.state, true), regulars: true }, SHOP_TICK_MS, seededRng(3), 2 * SHOP_TICK_MS);
    expect((r2.events as TavernEvent[]).some((e) => e.t === 'say' && e.guestId === -1)).toBe(false);
    // Words only: same wallet as with regulars off; not while the player is away.
    expect(r.state.player.wallet).toEqual(run(s, false).state.player.wallet);
    const away = stepTavern(s, { ...tavernWorld(s, false), regulars: true }, SHOP_TICK_MS, seededRng(3), SHOP_TICK_MS);
    expect((away.events as TavernEvent[]).some((e) => e.t === 'say' && e.guestId === -1)).toBe(false);
  });
});
