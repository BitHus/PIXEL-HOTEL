import { describe, expect, it } from 'vitest';
import { kitInHand } from './toolClass.ts';
import { GEAR_PIECES } from './gear.ts';
import { canForge, forgePiece, nextPiece } from './forge.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { stageFacts } from './staging.ts';
import { BASIC_TOOL, giveBasicTools, hasTool, isBasicTool, migrateEquipped, NEEDED_TOOLS, toolNeed, toolProblem, withBasicTools } from './toolNeed.ts';
import { HAND_REQUIRED } from './config/tools.ts';
import { newEquipped } from './equipped.ts';
import { startMine } from './dungeon/bank.ts';
import { chop } from './woodcut.ts';
import { MINE_UNLOCK_LEVEL } from './config.ts';
import { seededRng } from './rng.ts';
import type { GameState } from './gameState.ts';
import type { GearId } from './types.ts';

const made = (): GameState => ({ ...createNewPlayer(), playerCreated: true });
/** A save from before the tools release: it lacks the toolsInPlay mark. */
const old = (s: GameState = made()): GameState => ({ ...s, player: { ...s.player, toolsInPlay: undefined } });
const withGear = (s: GameState, gear: GearId[]): GameState => ({ ...s, player: { ...s.player, gear } });

describe('basic tool tiers (forge.json)', () => {
  it('each needed slot has exactly one first tier, it is the basic one, costs nothing, and copper needs it', () => {
    for (const slot of NEEDED_TOOLS) {
      const firsts = GEAR_PIECES.filter((g) => g.slot === slot && g.needs === null);
      expect(firsts.map((g) => g.id)).toEqual([BASIC_TOOL[slot]]);
      expect(Object.keys(firsts[0]!.bars)).toEqual([]);
      const order = GEAR_PIECES.filter((g) => g.slot === slot).map((g) => g.id);
      expect(order[0]).toBe(BASIC_TOOL[slot]);
      expect(GEAR_PIECES.find((g) => g.needs === BASIC_TOOL[slot])?.slot).toBe(slot);
    }
  });
  it('the basic tiers change no number: same swing and odds as no piece', () => {
    const pick = GEAR_PIECES.find((g) => g.id === 'basic_pickaxe') as { hitsPerSwing: number; minesMithril: boolean };
    expect(pick.hitsPerSwing).toBe(1);
    expect(pick.minesMithril).toBe(false);
    expect((GEAR_PIECES.find((g) => g.id === 'basic_axe') as { hitsPerSwing: number }).hitsPerSwing).toBe(1);
    const rod = GEAR_PIECES.find((g) => g.id === 'basic_rod') as { rankMultiplier: object; boxBonus: number; gravityScale: number };
    expect(rod).toMatchObject({ rankMultiplier: {}, boxBonus: 0, gravityScale: 1 });
    expect(isBasicTool('basic_rod')).toBe(true);
    expect(isBasicTool('copper_reel_rod')).toBe(false);
  });
});

describe('toolNeed', () => {
  it('an empty slot refuses, every tier passes, the kill switch passes everything', () => {
    expect(toolNeed([], 'rod')).toBe('rod');
    expect(hasTool(undefined, 'axe')).toBe(false);
    expect(toolNeed(['basic_rod'], 'rod')).toBeNull();
    expect(toolNeed(['mithril_rod'], 'rod')).toBeNull();
    expect(toolNeed(['steel_pickaxe'], 'pickaxe')).toBeNull();
    expect(toolNeed(['steel_pickaxe'], 'axe')).toBe('axe');
    expect(toolNeed([], 'pickaxe', false)).toBeNull();
  });
  it('withBasicTools fills only empty slots and keeps the array when nothing is missing', () => {
    expect(withBasicTools(['iron_axe'])).toEqual(['iron_axe', 'basic_rod', 'basic_pickaxe', 'basic_sword']);
    const full: GearId[] = ['basic_rod', 'copper_axe', 'steel_pickaxe', 'iron_sword'];
    expect(withBasicTools(full)).toBe(full);
  });
});

describe('the forge hands out the basic tier', () => {
  it('free, once, then copper is next', () => {
    const s = made();
    expect(nextPiece(s.player.gear, 'rod')?.id).toBe('basic_rod');
    expect(canForge(s, 'basic_rod')).toBe(true);
    const gems = s.player.wallet.gems;
    const got = forgePiece(s, 'basic_rod', 1000)!;
    expect(got.player.gear).toContain('basic_rod');
    expect(got.player.wallet.gems).toBe(gems);
    expect(got.player.materials).toEqual(s.player.materials);
    expect(canForge(got, 'basic_rod')).toBe(false);
    expect(nextPiece(got.player.gear, 'rod')?.id).toBe('copper_reel_rod');
  });
  it('a copper piece replaces the basic one', () => {
    const s = withGear(made(), ['basic_pickaxe']);
    const rich = { ...s, player: { ...s.player, materials: { ...s.player.materials, copper_bar: 3 } } };
    const got = forgePiece(rich, 'copper_pickaxe', 1000)!;
    expect(got.player.gear).toEqual(['copper_pickaxe']);
  });
});

describe('rules refuse without the tool', () => {
  it('a mine visit needs a pickaxe; with the basic one it starts as before', () => {
    const s0 = made();
    const s = { ...s0, player: { ...s0.player, level: Math.max(MINE_UNLOCK_LEVEL, s0.player.level) } };
    expect(startMine(s, 7, 1, 1000)).toBeNull();
    expect(startMine(withGear(s, ['basic_pickaxe']), 7, 1, 1000)).toBeNull(); // in the bag is not enough
    const ok = startMine(giveBasicTools(s, 'pickaxe'), 7, 1, 1000);
    expect(ok).not.toBeNull();
  });
  it('a park tree needs an axe', () => {
    const s = made();
    expect(chop(s, 0, 10_000, seededRng(1))).toBeNull();
    expect(chop(withGear(s, ['basic_axe']), 0, 10_000, seededRng(1))).toBeNull(); // in the bag is not enough
    expect(chop(giveBasicTools(s, 'axe'), 0, 10_000, seededRng(1))).not.toBeNull();
  });
});

describe('the hand (toolProblem)', () => {
  const p = (gear: GearId[], hand: 'rod' | 'axe' | 'weapon' | null = null) => ({ gear, equipped: { ...newEquipped(true), hand } });
  it('is on (owner 26 Dec); with the brake pulled owning is enough and the crypt asks for nothing', () => {
    expect(HAND_REQUIRED).toBe(true);
    expect(toolProblem(p(['basic_rod']), 'rod')).toBe('not_held');
    expect(toolProblem(p(['basic_rod']), 'rod', false)).toBeNull();
    expect(toolProblem(p([]), 'rod', false)).toBe('missing');
    expect(toolProblem(p([]), 'weapon', false)).toBeNull();
  });
  it.each(NEEDED_TOOLS)('hand rule on, %s: missing, in the bag, wrong tool held, right tool held', (slot) => {
    const other = slot === 'axe' ? 'rod' : 'axe';
    const all: GearId[] = ['basic_rod', 'basic_axe', 'basic_pickaxe', 'basic_sword'];
    const held = (hand: typeof slot | null) => ({ gear: all, equipped: { ...newEquipped(true), hand } });
    expect(toolProblem(p([]), slot, true)).toBe('missing');
    expect(toolProblem(held(null), slot, true)).toBe('not_held');
    expect(toolProblem(held(other), slot, true)).toBe('not_held');
    expect(toolProblem(held(slot), slot, true)).toBeNull();
    expect(toolProblem(held(null), slot, true, false)).toBeNull(); // the older kill switch still opens everything
  });
  it('an upgraded tool stays in the hand', () => {
    expect(toolProblem(p(['mithril_rod'], 'rod'), 'rod', true)).toBeNull();
  });
  it('giveBasicTools fills every slot and can put one in the hand', () => {
    const s = giveBasicTools(made(), 'weapon');
    expect(toolProblem(s.player, 'weapon', true)).toBeNull();
    expect(toolProblem(s.player, 'rod', true)).toBe('not_held');
  });
});

/** The save text of a SAVE 71 game (no Player.equipped, no basic_sword yet). */
const at71 = (s: GameState, savedAt = 5_000): string => {
  const file = JSON.parse(toSaveText(s, savedAt)) as { version: number; state: { player: Record<string, unknown> } };
  file.version = 71;
  delete file.state.player.equipped;
  return JSON.stringify(file);
};
const load = (text: string): GameState => {
  const r = readSave(text);
  if (!r.ok) throw new Error(r.problem);
  expect(r.dropped).toBe(0);
  return r.state;
};
const NOTHING = { hand: null, armor: true, showArmor: false, keepLook: false, power: {}, kits: {} };

describe('SAVE 71 -> 72: nobody loses or is locked out of anything', () => {
  it('a bare older character gets all four basic tools, whenever it was saved', () => {
    for (const savedAt of [0, 5_000, Date.UTC(2027, 5, 1)]) {
      const s = load(at71(old(), savedAt));
      expect(s.player.gear).toEqual(['basic_rod', 'basic_axe', 'basic_pickaxe', 'basic_sword']);
      expect(s.player.equipped).toEqual(NOTHING);
      for (const slot of NEEDED_TOOLS) expect(toolProblem(s.player, slot, true)).toBe('not_held'); // never 'missing'
    }
  });
  it('a fully forged character keeps every piece and fitting, in order, with nothing added', () => {
    const gear: GearId[] = ['mithril_sword', 'mithril_armor', 'steel_pickaxe', 'steel_axe', 'steel_shovel', 'mithril_rod', 'bucket', 'watering_can', 'rodup_mithril_keen', 'pickup_pry_wedge'];
    const s = load(at71(withGear(old(), gear)));
    expect(s.player.gear).toEqual(gear);
    expect(s.player.equipped).toEqual(NOTHING);
  });
  it('a character that started with the tools gets the sword and takes the other tools in play', () => {
    expect(load(at71(made())).player.gear).toEqual(['basic_sword']);
    expect(load(at71(withGear(made(), ['basic_rod', 'iron_sword']))).player.gear).toEqual(['basic_rod', 'iron_sword']);
  });
  it('a character not made yet gets nothing', () => {
    expect(load(at71({ ...old(), playerCreated: false })).player.gear).toEqual([]);
  });
  it('everything else in the save is the same: gems, bag, hotbar, clothes, look, rooms and a mine visit under way', () => {
    const s0 = withGear({ ...old(), hotbar: ['turnip_seed', null, null, null, null, null] }, ['steel_pickaxe', 'iron_armor']);
    const rich = { ...s0, player: { ...s0.player, level: 8, materials: { ...s0.player.materials, turnip_seed: 4, copper_ore: 9 } } };
    const going = startMine({ ...rich, player: { ...rich.player, equipped: { ...rich.player.equipped, hand: 'pickaxe' } } }, 7, 1, 1000)!;
    const busy: GameState = { ...going.state, run: going.run };
    const s = load(at71(busy));
    const { gear, equipped, ...player } = s.player;
    const { gear: _g, equipped: _e, ...before } = busy.player;
    expect(gear).toEqual(['steel_pickaxe', 'iron_armor', 'basic_rod', 'basic_axe', 'basic_sword', 'basic_net']); // SAVE 86: who dug here has the net
    expect(equipped).toEqual(NOTHING);
    expect(player).toEqual(before);
    expect({ ...s, player: null }).toEqual({ ...JSON.parse(JSON.stringify(busy)), player: null });
  });
  it('an odd hotbar and an odd equipped field never block the load', () => {
    const s = load(at71({ ...old(), hotbar: ['tool:rod', 'no_such_thing', null, 'tool:', null, 'tool:armor'] }));
    expect(s.hotbar).toHaveLength(6);
    for (const bad of [null, 7, 'x', [], { hand: 'laser', armor: 'no', keepLook: true, power: { hat: 4, nose: 'x' }, kits: { fishing: 3 } }]) {
      const file = JSON.parse(toSaveText(made(), 1)) as { state: { player: Record<string, unknown> } };
      file.state.player.equipped = bad;
      const r = load(JSON.stringify(file));
      expect(r.player.equipped).toMatchObject({ hand: null, armor: true, power: {}, kits: {} });
    }
  });
  it('twice is the same as once, and a SAVE 72 game loads as it was saved', () => {
    const once = migrateEquipped(old());
    expect(migrateEquipped(once)).toEqual(once);
    const s = giveBasicTools(made(), 'axe');
    expect(load(toSaveText(s, 9)).player).toEqual(s.player);
  });
  it('a brand-new player is not given the tools by a reload', () => {
    expect(load(toSaveText(made(), 9)).player.gear).toEqual([]);
  });
});

describe('staging', () => {
  it('basic tools alone do not open the workshop', () => {
    const s = withGear(made(), ['basic_rod', 'basic_axe', 'basic_pickaxe', 'basic_sword']);
    expect(stageFacts(s).used).not.toContain('workshop');
    expect(stageFacts(withGear(s, ['copper_axe'])).used).toContain('workshop');
  });
});

describe('blocks and the hand (kitInHand)', () => {
  const kit = { pickaxe: 'iron', axe: 'steel', shovel: 'copper' } as const;
  it('only the tool in the hand helps a block hit; the fist and other things help none', () => {
    expect(kitInHand(kit, 'axe')).toEqual({ pickaxe: 'hand', axe: 'steel', shovel: 'hand' });
    for (const h of [null, 'rod', 'weapon', 'dirt']) expect(kitInHand(kit, h)).toEqual({ pickaxe: 'hand', axe: 'hand', shovel: 'hand' });
    expect(kitInHand(kit, null, false)).toBe(kit);
  });
});
