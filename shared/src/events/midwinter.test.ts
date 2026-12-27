import { describe, expect, it } from 'vitest';
import { brewCards, startBrew } from '../brewing.ts';
import { sourceOf } from '../book.ts';
import { MIDWINTER_END_MS, MIDWINTER_LANTERNS, MIDWINTER_SERVE_GOAL, MIDWINTER_START_MS } from '../config.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { getMaterialType } from '../materials.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { inPlot, tavernPlot } from '../realm/plots.ts';
import { newRealm } from '../realm/state.ts';
import { readSave, toSaveText } from '../save.ts';
import {
  claimMidwinter,
  isWarmServe,
  lightMidwinterLantern,
  midwinterBoughs,
  midwinterEndsSoon,
  midwinterServeLine,
  midwinterLanternSpots,
  midwinterOf,
  midwinterOpen,
  midwinterView,
  MIDWINTER,
  noteMidwinterServe,
  recipeOpen,
} from './midwinter.ts';

const IN = MIDWINTER_START_MS + 3_600_000;
const BEFORE = MIDWINTER_START_MS - 1;
const fresh = (): GameState => createNewPlayer(undefined, 0);

/** A state with every task done (the lanterns lit without a reach check). */
function finished(): GameState {
  let s = fresh();
  for (let i = 0; i < MIDWINTER_SERVE_GOAL; i++) s = noteMidwinterServe(s, 'roasted_turnip', IN);
  for (let i = 0; i < MIDWINTER_LANTERNS; i++) {
    const r = lightMidwinterLantern(s, i, IN, false, null);
    if (!r.ok) throw new Error(r.problem);
    s = r.state;
  }
  return midwinterBoughs(s, IN).state;
}

describe('EV3-1 Midwinter Lights: the window and the kill switch', () => {
  it('runs 15 Dec 2026 00:00 UTC up to (not including) 6 Jan 2027 00:00 UTC', () => {
    expect(MIDWINTER_START_MS).toBe(Date.UTC(2026, 11, 15));
    expect(MIDWINTER_END_MS).toBe(Date.UTC(2027, 0, 6));
    expect(midwinterOpen(BEFORE)).toBe(false);
    expect(midwinterOpen(MIDWINTER_START_MS)).toBe(true);
    expect(midwinterOpen(Date.UTC(2027, 0, 5, 23, 59))).toBe(true);
    expect(midwinterOpen(MIDWINTER_END_MS)).toBe(false);
  });

  it('a debug override opens it before the dates', () => {
    expect(midwinterOpen(BEFORE, true)).toBe(true);
  });
});

describe('task 1: warm serves', () => {
  it('counts warm drinks and hot dishes, not cold drinks, and only while it runs', () => {
    expect(isWarmServe('roasted_turnip')).toBe(true);
    expect(isWarmServe('sweetmead')).toBe(true);
    expect(isWarmServe('pinewarm_cider')).toBe(true);
    expect(isWarmServe('root_ale')).toBe(false);
    let s = fresh();
    s = noteMidwinterServe(s, 'root_ale', IN);
    expect(midwinterOf(s, IN).served).toBe(0);
    s = noteMidwinterServe(s, 'roasted_turnip', BEFORE);
    expect(midwinterOf(s, IN).served).toBe(0);
    s = noteMidwinterServe(s, 'roasted_turnip', BEFORE, true);
    expect(midwinterOf(s, IN).served).toBe(1);
    for (let i = 0; i < 10; i++) s = noteMidwinterServe(s, 'sweetmead', IN);
    expect(midwinterOf(s, IN).served).toBe(MIDWINTER_SERVE_GOAL);
  });
});

describe('task 2: lanterns', () => {
  it('three spots near the doorstep, outside every plot, the same for the same land', () => {
    const lands = [...Array.from({ length: 60 }, (_, i) => newRealm((i + 1) * 7919)), ...[3, 11, 29].map((sd) => newRealm(sd, undefined, 2))];
    for (const land of lands) {
      const spots = midwinterLanternSpots(land);
      expect(spots).toHaveLength(MIDWINTER_LANTERNS);
      expect(midwinterLanternSpots(land)).toEqual(spots);
      const p = tavernPlot(land);
      for (const s of spots) {
        expect(inPlot(p.tavern, s.x, s.z) || inPlot(p.shaft, s.x, s.z) || inPlot(p.pond, s.x, s.z)).toBe(false);
        expect(Math.max(Math.abs(s.x - p.door.x), Math.abs(s.z - p.door.z))).toBeLessThanOrEqual(9);
      }
      expect(new Set(spots.map((s) => `${s.x},${s.z}`)).size).toBe(spots.length);
    }
  });

  it('lights one at a time, within reach, once each, only while it runs', () => {
    const s = fresh();
    const spot = midwinterLanternSpots(s.realm)[0]!;
    expect(lightMidwinterLantern(s, 0, BEFORE, false, null)).toEqual({ ok: false, problem: 'closed' });
    expect(lightMidwinterLantern(s, 9, IN, false, null)).toEqual({ ok: false, problem: 'unknown' });
    expect(lightMidwinterLantern(s, 0, IN, false, { x: spot.x + 5, z: spot.z })).toEqual({ ok: false, problem: 'reach' });
    const r = lightMidwinterLantern(s, 0, IN, false, { x: spot.x + 1, z: spot.z - 1 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lit).toBe(1);
    expect(lightMidwinterLantern(r.state, 0, IN, false, null)).toEqual({ ok: false, problem: 'lit' });
    expect(midwinterView(r.state, IN).lanterns.map((l) => l.lit)).toEqual([true, false, false]);
  });
});

describe('task 3: pine boughs', () => {
  it('a felled tree gives a bough into the bag during the event (ledger event), nothing before', () => {
    const s = fresh();
    expect(midwinterBoughs(s, BEFORE).boughs).toBe(0);
    const r = midwinterBoughs(s, IN);
    expect(r.boughs).toBe(1);
    expect(r.state.player.materials.pine_bough).toBe(1);
    expect(r.state.ledger.at(-1)?.reason).toBe('event');
    expect(midwinterOf(r.state, IN).boughs).toBe(1);
  });
});

describe('the reward (limited, earned in play only)', () => {
  it('needs every task; gives the lantern string and the dated stamp once; never gems or gold', () => {
    expect(claimMidwinter(fresh(), IN)).toBeNull();
    const s = finished();
    const v = midwinterView(s, IN);
    expect(v.done).toBe(true);
    expect(v.canClaim).toBe(true);
    const gems = s.player.wallet.gems;
    const gold = s.player.wallet.gold;
    const c = claimMidwinter(s, IN)!;
    expect(c).not.toBeNull();
    expect(c.items.some((i) => i.typeId === 'midwinter_lantern_string' && i.roomId === null)).toBe(true);
    expect(c.player.materials.midwinter_stamp_2026).toBe(1);
    expect(c.player.wallet.gems).toBe(gems);
    expect(c.player.wallet.gold).toBe(gold);
    expect(midwinterOf(c, IN).claimed).toBe(true);
    expect(claimMidwinter(c, IN)).toBeNull();
    // A finished card never expires: the reward can be taken after the window too.
    expect(claimMidwinter(s, MIDWINTER_END_MS + 86_400_000)).not.toBeNull();
  });

  it('the limited pieces are never in the catalog and the Book names the event and year', () => {
    const lantern = getFurnitureType('midwinter_lantern_string');
    expect(lantern.inCatalog).toBe(false);
    for (const id of ['midwinter_lantern_string', 'midwinter_stamp_2026', 'pine_bough', 'pinewarm_cider']) expect(sourceOf(id)).toContain('Midwinter Lights 2026');
    expect(getMaterialType('midwinter_stamp_2026').name).toContain('2026');
  });
});

describe('the festive recipe', () => {
  it('Pinewarm cider brews only while the event runs', () => {
    expect(MIDWINTER.recipes).toEqual(['pinewarm_cider']);
    expect(recipeOpen('pinewarm_cider', BEFORE)).toBe(false);
    expect(recipeOpen('pinewarm_cider', IN)).toBe(true);
    expect(recipeOpen('root_ale', BEFORE)).toBe(true);
    expect(brewCards({}).some((c) => c.id === 'pinewarm_cider')).toBe(false);
    expect(brewCards({}, true).some((c) => c.id === 'pinewarm_cider')).toBe(true);
    let s = applyChange(fresh(), { reason: 'debug', materials: { carrot: 4, pine_bough: 2 } }, 0)!;
    s = { ...s, tavern: { ...s.tavern, brews: [] } };
    const barrel = s.items.find((i) => i.roomId !== null && getFurnitureType(i.typeId).brews === true)!;
    expect(barrel).toBeDefined();
    expect(startBrew(s, barrel.uid, 'pinewarm_cider', IN)).toBeNull();
    const ok = startBrew(s, barrel.uid, 'pinewarm_cider', IN, undefined, true);
    expect(ok?.tavern.brews.some((b) => b.drink === 'pinewarm_cider')).toBe(true);
  });
});

describe('save', () => {
  it('the optional progress survives a save round trip; an old save without it reads as nothing done', () => {
    const s = finished();
    const back = readSave(toSaveText(s, 0));
    expect(back.ok ? midwinterOf(back.state, IN) : null).toEqual(midwinterOf(s, IN));
    const old = { ...fresh() };
    delete old.events;
    expect(midwinterOf(old, IN)).toEqual({ served: 0, lit: [], boughs: 0, claimed: false });
  });
});

describe('MW2/MW3/MW4/MW8 card and toast facts', () => {
  const staged = (renown: number): GameState => {
    const s = fresh();
    return { ...s, player: { ...s.player, staged: true }, tavern: { ...s.tavern, renown } };
  };

  it('MW2: the serve line says tickets and the warm count', () => {
    expect(midwinterServeLine({ tickets: 2, warm: 3, need: 5 })).toBe('+2 Midwinter tickets, warm serves 3 of 5.');
    expect(midwinterServeLine({ tickets: 1, warm: null, need: 5 })).toBe('+1 Midwinter ticket.');
    expect(midwinterServeLine({ tickets: 2, warm: 5, need: 5 })).toBe('+2 Midwinter tickets, warm serves 5 of 5, done!');
    expect(midwinterServeLine({ tickets: 0, warm: null, need: 5 })).toBe('');
  });

  it('MW3: a staged save before the land waits; at the land renown or an old save nothing waits', () => {
    expect(midwinterView(staged(0), IN).landWaits).toEqual({ renown: 0, need: 10 });
    expect(midwinterView(staged(10), IN).landWaits).toBeNull();
    const old = fresh();
    expect(midwinterView({ ...old, player: { ...old.player, staged: undefined } }, IN).landWaits).toBeNull();
  });

  it('MW4 + MW8: ended after the window, ends soon only in its last day, never by a forced look', () => {
    expect(midwinterView(fresh(), MIDWINTER_END_MS).ended).toBe(true);
    expect(midwinterView(fresh(), IN).ended).toBe(false);
    expect(midwinterEndsSoon(MIDWINTER_END_MS - 3_600_000)).toBe(true);
    expect(midwinterEndsSoon(MIDWINTER_END_MS - 2 * 86_400_000)).toBe(false);
    expect(midwinterEndsSoon(MIDWINTER_END_MS)).toBe(false);
    expect(midwinterView(fresh(), BEFORE, true).endsSoon).toBe(false);
  });
});
