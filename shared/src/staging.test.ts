import { describe, expect, it } from 'vitest';
import { MATERIAL_TYPES } from './materials.ts';
import { applyChange } from './ledger.ts';
import { foldLedger } from './ledgerFold.ts';
import fc from 'fast-check';
import { createNewPlayer } from './newPlayer.ts';
import { MINE_UNLOCK_LEVEL, RENOWN_BASE } from './config.ts';
import { readSave, toSaveText } from './save.ts';
import { goodsRows } from './square.ts';
import {
  ALWAYS_OPEN, PILLAR_STAGES, STAGE_IDS, STAGE_LADDER, farmPlaceShown, isUnlocked, stageStep, nextStage, parseStageSeen, allOpen, furnitureStage, goodOpen, stallGoodOpen, stageCardsDue, stageFacts, stageView, stagingOnOf, unlocked, unlockedFrom, validateStaging, type StageFacts,
} from './staging.ts';
import stagingData from '../data/staging.json';
import type { GameState } from './gameState.ts';

const fresh = (): GameState => createNewPlayer();
const withRenown = (s: GameState, renown: number, level = s.player.level): GameState => ({ ...s, player: { ...s.player, level }, tavern: { ...s.tavern, renown } });

describe('staged discovery: the data', () => {
  it('the ladder file is valid (every id once, in order, renown rising, texts present)', () => {
    expect(validateStaging(stagingData.ladder)).toEqual([]);
    expect(STAGE_LADDER.map((s) => s.id)).toEqual([...STAGE_IDS]);
  });
  it('bad data is caught', () => {
    const copy = JSON.parse(JSON.stringify(stagingData.ladder)) as Record<string, unknown>[];
    copy[1]!.renown = 1;
    copy[2]!.title = '';
    const err = validateStaging(copy);
    expect(err.some((e) => e.includes('renown'))).toBe(true);
    expect(err.some((e) => e.includes('title'))).toBe(true);
    expect(validateStaging(copy.slice(1)).length).toBeGreaterThan(0);
  });
});

describe('staged discovery: a NEW player', () => {
  it('starts staged with nothing but the always-open places (tavern, square, hotel, online) and the cellar (SAVE 92, owner 30 Dec)', () => {
    const s = fresh();
    expect(s.player.staged).toBe(true);
    expect(unlocked(s)).toEqual(['cellar']);
    expect(stageCardsDue(true, unlocked(s), [], [], stageView(s).used ?? [])).toEqual([]); // no New card for it
    for (const id of ALWAYS_OPEN) expect(isUnlocked(unlocked(s), id)).toBe(true);
    expect(isUnlocked(unlocked(s), 'crypt')).toBe(false);
  });
  it('things arrive one at a time as renown grows (serving guests), in ladder order', () => {
    const s = fresh();
    let before: string[] = ['cellar', 'skills'];
    for (const step of STAGE_LADDER) {
      if (step.id === 'skills' || step.id === 'cellar') continue;
      const at = withRenown(s, step.renown, 30);
      const now = unlocked(at);
      expect(now.filter((id) => !before.includes(id))).toEqual([step.id]);
      expect(unlocked(withRenown(s, step.renown - 1, 30))).not.toContain(step.id);
      before = now;
    }
    expect(before).toEqual([...STAGE_IDS]);
  });
  it('opens skills with the first point, without serving anyone', () => {
    expect(unlocked(withRenown(fresh(), 0, 2))).toEqual(['cellar', 'skills']);
    expect(stageStep('skills').how).toContain('hearth');
  });
  it('spaces the first shift and the second hour around existing activities', () => {
    expect((['commissions', 'dog', 'tailor', 'mill', 'cravings', 'bench', 'showcase', 'wishGroup', 'claw'] as const).map(
      id => stageStep(id).renown,
    )).toEqual([150, 200, 230, 260, 600, 680, 840, 920, 1080]);
    expect(stageStep('mill').line).toContain('loaf');
  });
  it('keeps the wheat supply open for players who already started the bread chain', () => {
    const s = withRenown(fresh(), 180);
    expect(stallGoodOpen(s, 'seeds', 'wheat_seed')).toBe(false);
    const bought = { ...s, player: { ...s.player, seen: { wheat_seed: { count: 1, firstSeenAt: 1 } } } };
    expect(stallGoodOpen(bought, 'seeds', 'wheat_seed')).toBe(true);
  });
  it('counts ten harvest actions even when older entries have been folded', () => {
    let s = fresh();
    for (let i = 1; i <= 10; i++) {
      s = applyChange(s, { reason: 'harvest', note: 'turnip_seed@land' }, i)!;
      if (i === 9) {
        expect(unlocked(s)).not.toContain('mill');
        s = foldLedger(s, 1);
      }
    }
    expect(unlocked(s)).toContain('mill');
    expect(unlocked(foldLedger(s, 0))).toContain('mill');
  });
  it('rewards a completed mine floor, a splice and a rare find without marking the places visited', () => {
    const s = fresh();
    const rare = MATERIAL_TYPES.find(m => m.group === 'block' && m.rank === 'rare')!;
    const p = { ...s.player, mineDeepest: 2, splicesFound: ['pair'], seen: { [rare.id]: { count: 1, firstSeenAt: 1 } } };
    const v = stageView({ ...s, player: p });
    expect(v.open).toEqual(['worlds', 'workshop', 'book', 'cellar']);
    expect(v.used).toEqual(['cellar']);
  });
  it('a level gate waits for the level (the mine at level 3), never for days', () => {
    const s = withRenown(fresh(), 5000, 1);
    expect(unlocked(s)).not.toContain('mine');
    expect(unlocked(s)).not.toContain('skills');
    expect(unlocked(withRenown(s, 5000, 3))).toContain('mine');
  });
  it('a thing already used is open at once (a first walk-in counts), out of ladder order', () => {
    const s = fresh();
    expect(unlocked({ ...s, realm: { ...s.realm, spawn: { x: 1, y: 2, z: 3 } } })).toEqual(['land', 'cellar']);
    expect(unlocked({ ...s, player: { ...s.player, mineVisits: 1 } })).toEqual(['mine', 'cellar']);
    expect(unlocked({ ...s, player: { ...s.player, biggest: { trout: 30 } } })).toEqual(['lake', 'cellar']);
    expect(unlocked({ ...s, player: { ...s.player, seen: { 'enemy:slime': { count: 1, firstSeenAt: 0 } } } })).toEqual(['crypt', 'cellar']);
    expect(unlocked({ ...s, player: { ...s.player, seen: { ...s.player.seen, trophy_fish: { count: 1, firstSeenAt: 0 } } } })).toEqual(['cellar', 'trophies']);
  });
  it('renown and level only grow, so nothing once open ever closes (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3000 }), fc.integer({ min: 0, max: 3000 }), fc.integer({ min: 1, max: 30 }), fc.integer({ min: 0, max: 29 }), (r, dr, lv, dl) => {
        const f: StageFacts = { staged: true, renown: r, level: lv, used: [] };
        const g: StageFacts = { staged: true, renown: r + dr, level: Math.min(30, lv + dl), used: [] };
        const a = unlockedFrom(f);
        const b = unlockedFrom(g);
        return a.every((id) => b.includes(id));
      }),
    );
  });
  it('the New cards: open and not seen, in ladder order; none for a save that is not staged', () => {
    expect(stageCardsDue(true, ['crypt', 'land'], [])).toEqual(['land', 'crypt']);
    expect(stageCardsDue(true, ['crypt', 'land'], ['land'])).toEqual(['crypt']);
    expect(stageCardsDue(false, [...STAGE_IDS], [])).toEqual([]);
    // FH-B: a thing the guide teaches itself (the land chapter) gets no card
    expect(stageCardsDue(true, ['crypt', 'land'], [], ['land'])).toEqual(['crypt']);
    expect(stageCardsDue(false, [...STAGE_IDS], [], ['land'])).toEqual([]);
    // tester 22 Dec: a place already used gets no card; a feature opened by its own evidence (a bench find) still does
    expect(stageCardsDue(true, ['lake', 'crypt', 'bench'], [], [], ['lake', 'bench'])).toEqual(['crypt', 'bench']);
    expect(parseStageSeen('land,nope,crypt')).toEqual(['land', 'crypt']);
    expect(parseStageSeen(null)).toEqual([]);
  });
  it('introduces furniture sets once after Workshop without advertising a second lock', () => {
    const s = fresh();
    const card = stageStep('furnitureSets');
    const before = stageView(withRenown(s, card.renown - 1, 3));
    expect(before.open).toContain('workshop');
    expect(before.open).not.toContain(card.id);
    expect(before.next?.id).toBe('carnival');
    const open = unlocked(withRenown(s, card.renown, 3));
    expect(stageCardsDue(true, open, before.open)).toEqual([card.id]);
    expect(card.how).toMatch(/Menu.*Workshop.*Furniture sets.*Crafting.*Carpentry/);
    expect(stageCardsDue(true, open, parseStageSeen(open.join(',')))).toEqual([]);
  });
  it('next up names the first locked step and the renown still to earn', () => {
    expect(nextStage(stageFacts(fresh()))).toEqual({ id: 'land', renownLeft: STAGE_LADDER[0]!.renown, level: 1 });
    expect(nextStage({ staged: false, renown: 0, level: 1, used: [] })).toBeNull();
  });
  it('the kill switch opens everything', () => {
    expect(unlocked(fresh(), false)).toEqual([...STAGE_IDS]);
    expect(stageView(fresh(), false)).toEqual({ staged: false, open: [...STAGE_IDS], next: null });
  });
  it('the client view and the page switch (?stage=0 / ?stage=1)', () => {
    const v = stageView(fresh(), true);
    expect(v.staged).toBe(true);
    expect(v.open).toEqual(['cellar']);
    expect(v.next?.id).toBe('land');
    expect(v.used).toEqual(['cellar']);
    expect(stagingOnOf('0', true)).toBe(false);
    expect(stagingOnOf('1', false)).toBe(true);
    expect(stagingOnOf(null, true)).toBe(true);
    expect(stagingOnOf('x', false)).toBe(false);
  });
});

describe('staged discovery: the carnival (L2c small version)', () => {
  it('opens at its renown, or at once when a round or a prize token is already in the save; a ticket alone does not', () => {
    const s = fresh();
    expect(unlocked(s)).not.toContain('carnival');
    expect(unlocked(withRenown(s, stageStep('carnival').renown))).toContain('carnival');
    const ticket = { ...s, player: { ...s.player, materials: { ...s.player.materials, carnival_ticket: 3 } } } as GameState;
    expect(unlocked(ticket)).not.toContain('carnival');
    const token = { ...s, player: { ...s.player, materials: { ...s.player.materials, carnival_token: 1 } } } as GameState;
    expect(unlocked(token)).toContain('carnival');
    const played = { ...s, ledger: [...s.ledger, { at: 1, reason: 'carnival', note: 'play:darts' }] } as GameState;
    expect(stageFacts(played).used).toContain('carnival');
  });
});

describe('staged discovery: EXISTING saves keep everything', () => {
  it('a save without Player.staged (every save made before 8 Dec) has every place and feature open, and gets no New cards', () => {
    const old = fresh();
    delete old.player.staged;
    expect(unlocked(old)).toEqual([...STAGE_IDS]);
    for (const id of [...STAGE_IDS, ...ALWAYS_OPEN]) expect(isUnlocked(unlocked(old), id)).toBe(true);
    expect(stageCardsDue(stageFacts(old).staged, unlocked(old), [])).toEqual([]);
  });
  it('an old save survives the save round trip with everything open; a new one stays staged', () => {
    const old = fresh();
    delete old.player.staged;
    const back = readSave(toSaveText(old, 1));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.state.player.staged).toBeUndefined();
    expect(unlocked(back.state)).toEqual([...STAGE_IDS]);
    const neu = readSave(toSaveText(fresh(), 1));
    expect(neu.ok && neu.state.player.staged).toBe(true);
  });
});

describe('staged discovery: claw and showcase goods', () => {
  it('a new player sees no claw cabinet or showcase piece at the stalls; an older save does', () => {
    const neu = fresh();
    const rows = (s: GameState) => goodsRows([{ kind: 'furniture', id: 'claw_cabinet' }, { kind: 'furniture', id: 'curio_shelf' }, { kind: 'furniture', id: 'bar' }], s).map((r) => r.id);
    expect(rows(neu)).toEqual(['bar']);
    expect(rows(allOpen(neu))).toEqual(['claw_cabinet', 'curio_shelf', 'bar']);
    expect(rows(withRenown(neu, stageStep('claw').renown))).toContain('claw_cabinet');
  });
  it('owning a claw cabinet or a showcase piece opens that thing at once', () => {
    const s = fresh();
    const item = { ...s.items[0]!, uid: 999, typeId: 'claw_cabinet', roomId: null };
    expect(unlocked({ ...s, items: [...s.items, item] })).toContain('claw');
    expect(unlocked({ ...s, items: [...s.items, { ...item, typeId: 'best_catch_plaque' }] })).toContain('showcase');
    expect(furnitureStage('bar')).toBeNull();
    expect(goodOpen('seeds', 'turnip_seed', [])).toBe(true);
  });
});

describe('staged discovery: the tailor gate on a stall BUY (EI-R2)', () => {
  it('a new player cannot buy clothes or a locked claw cabinet; hats and plain goods sell', () => {
    const s = fresh();
    expect(stallGoodOpen(s, 'clothes', 'spectacles')).toBe(false);
    expect(stallGoodOpen(s, 'furniture', 'claw_cabinet')).toBe(false);
    expect(stallGoodOpen(s, 'hats', 'straw_hat')).toBe(true);
    expect(stallGoodOpen(s, 'seeds', 'turnip_seed')).toBe(true);
  });
  it('the tailor opens at its renown, an older save has it open, and the switch off opens everything', () => {
    const s = fresh();
    expect(stallGoodOpen(withRenown(s, stageStep('tailor').renown), 'clothes', 'spectacles')).toBe(true);
    expect(stallGoodOpen(allOpen(s), 'clothes', 'spectacles')).toBe(true);
    expect(stallGoodOpen(s, 'clothes', 'spectacles', false)).toBe(true);
  });
});

describe('BIG-ALL-0 the six pillars first (owner 18 Dec)', () => {
  it('opens one pillar per ordinary serving, keeping level 3 for the mine', () => {
    const start = fresh();
    expect(unlocked(withRenown(start, 0, 3))).toEqual(['cellar', 'skills']);
    expect(unlocked(withRenown(start, RENOWN_BASE, 1))).toEqual(['land', 'cellar']);
    expect(unlocked(withRenown(start, 2 * RENOWN_BASE, 1))).toEqual(['land', 'lake', 'cellar']);
    expect(unlocked(withRenown(start, 3 * RENOWN_BASE, 1))).toEqual(['land', 'lake', 'crypt', 'cellar']);
    expect(stageStep('mine').level).toBe(MINE_UNLOCK_LEVEL);
    expect(stageView(withRenown(start, 4 * RENOWN_BASE, 2)).next).toEqual({id:'mine', renownLeft:0, level:3});
    for (const renown of [4 * RENOWN_BASE, 84, 89]) {
      const { open } = stageView(withRenown(start, renown, 3));
      expect(open).toEqual([...PILLAR_STAGES, 'cellar', 'skills']);
      expect(stageCardsDue(true, open, ['lake', 'skills'], ['land'], ['cellar'])).toEqual(['crypt', 'mine']);
    }
  });
  it('the four pillar places (land, lake, crypt, mine) are the first four ladder steps; every side feature comes after them (the cellar and the skills have no renown step)', () => {
    expect(STAGE_LADDER.slice(0, PILLAR_STAGES.length).map((s) => s.id)).toEqual([...PILLAR_STAGES]);
    const lastPillar = Math.max(...PILLAR_STAGES.map((id) => stageStep(id).renown));
    for (const s of STAGE_LADDER.slice(PILLAR_STAGES.length).filter(s => s.id !== 'skills' && s.id !== 'cellar')) expect(s.renown, s.id).toBeGreaterThan(lastPillar);
  });
  it('a new player at the last pillar\'s renown (level 3) has the pillars open and only the level reward', () => {
    const at = withRenown(fresh(), stageStep('mine').renown, 3);
    expect(unlocked(at)).toEqual([...PILLAR_STAGES, 'cellar', 'skills']);
  });
  it('side features wait: a new save has no quests, photo, tailor (wardrobe), board, claw, carnival or trophies; an older save has them', () => {
    const open = unlocked(fresh());
    for (const id of ['quests', 'photo', 'tailor', 'commissions', 'claw', 'carnival', 'trophies'] as const) expect(open).not.toContain(id);
    expect(unlocked(allOpen(fresh()))).toEqual(expect.arrayContaining(['quests', 'photo']));
  });
});

describe('BIG-LAND-6 step 1: the separate farm place is hidden', () => {
  it('a farm room with nothing growing (every new save) has no pin; an old farm with plants keeps its pin until they are harvested', () => {
    expect(farmPlaceShown(null)).toBe(false);
    expect(farmPlaceShown(undefined)).toBe(false);
    expect(farmPlaceShown({ ripe: 0, growing: 0 })).toBe(false);
    expect(farmPlaceShown({ ripe: 0, growing: 2 })).toBe(true);
    expect(farmPlaceShown({ ripe: 1, growing: 0 })).toBe(true);
  });
});

describe('OWN WORLDS: the wild worlds step', () => {
  it('comes after the pillars; the lock is for sale from then on, or once a world was sought', () => {
    const s = fresh();
    expect(STAGE_IDS.indexOf('worlds')).toBeGreaterThan(STAGE_IDS.indexOf('mine'));
    expect(unlocked(s)).not.toContain('worlds');
    expect(stallGoodOpen(s, 'blocks', 'world_lock')).toBe(false);
    expect(stallGoodOpen(withRenown(s, stageStep('worlds').renown), 'blocks', 'world_lock')).toBe(true);
    const sought: GameState = { ...s, worlds: { ...s.worlds, sought: 1 } };
    expect(unlocked(sought)).toEqual(['worlds', 'cellar']);
    expect(stallGoodOpen(sought, 'blocks', 'world_lock')).toBe(true);
    expect(stallGoodOpen(s, 'blocks', 'dirt')).toBe(true);
  });
});
