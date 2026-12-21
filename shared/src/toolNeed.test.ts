import { describe, expect, it } from 'vitest';
import { GEAR_PIECES } from './gear.ts';
import { canForge, forgePiece, nextPiece } from './forge.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { stageFacts } from './staging.ts';
import { BASIC_TOOL, grantLegacyTools, hasTool, isBasicTool, NEEDED_TOOLS, toolNeed, withBasicTools } from './toolNeed.ts';
import { TOOLS_RELEASE_AT } from './config/tools.ts';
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
    expect(withBasicTools(['iron_axe'])).toEqual(['iron_axe', 'basic_rod', 'basic_pickaxe']);
    const full: GearId[] = ['basic_rod', 'copper_axe', 'steel_pickaxe'];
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
    const ok = startMine(withGear(s, ['basic_pickaxe']), 7, 1, 1000);
    expect(ok).not.toBeNull();
  });
  it('a park tree needs an axe', () => {
    const s = made();
    expect(chop(s, 0, 10_000, seededRng(1))).toBeNull();
    expect(chop(withGear(s, ['basic_axe']), 0, 10_000, seededRng(1))).not.toBeNull();
  });
});

describe('old saves keep their tools (grantLegacyTools)', () => {
  it('a save from before the release gets the three basic tiers; a better piece stays; twice = the same', () => {
    const s = withGear(old(), ['steel_pickaxe']);
    const once = grantLegacyTools(s, TOOLS_RELEASE_AT - 1);
    expect(once.player.gear).toEqual(['steel_pickaxe', 'basic_rod', 'basic_axe']);
    expect(grantLegacyTools(once, TOOLS_RELEASE_AT - 1)).toBe(once);
    expect(grantLegacyTools(s, undefined).player.gear).toEqual(['steel_pickaxe', 'basic_rod', 'basic_axe']);
  });
  it('a save written after the release and a character not made yet get nothing', () => {
    const s = old();
    expect(grantLegacyTools(s, TOOLS_RELEASE_AT)).toBe(s);
    const fresh = { ...s, playerCreated: false };
    expect(grantLegacyTools(fresh, 0)).toBe(fresh);
  });
  it('readSave applies it by the file savedAt', () => {
    const s = old();
    const before = readSave(toSaveText(s, TOOLS_RELEASE_AT - 60_000));
    const now = readSave(toSaveText(s, TOOLS_RELEASE_AT + 60_000));
    expect(before.ok && before.state.player.gear).toEqual(['basic_rod', 'basic_axe', 'basic_pickaxe']);
    expect(now.ok && now.state.player.gear).toEqual([]);
  });
  it('a brand-new player gets nothing after a reload inside the window, and the mark survives it (tester 21 Dec)', () => {
    const r = readSave(toSaveText(made(), TOOLS_RELEASE_AT - 60_000));
    expect(r.ok && r.state.player.gear).toEqual([]);
    const again = r.ok ? readSave(toSaveText(r.state, TOOLS_RELEASE_AT - 30_000)) : r;
    expect(again.ok && again.state.player.gear).toEqual([]);
  });
});

describe('staging', () => {
  it('basic tools alone do not open the workshop', () => {
    const s = withGear(made(), ['basic_rod', 'basic_axe', 'basic_pickaxe']);
    expect(stageFacts(s).used).not.toContain('workshop');
    expect(stageFacts(withGear(s, ['copper_axe'])).used).toContain('workshop');
  });
});
