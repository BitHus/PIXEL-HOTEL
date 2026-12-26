// F1 + F2 (owner 14 Dec): hot spots, depth and the catch streak through the GameAPI (lakesideApi castAt / fishStart / fishStep).
import { describe, expect, it } from 'vitest';
import {
  FISH_PERFECT_MS,
  FISH_STREAK_N,
  FISH_STREAK_WAIT_MULT,
  FISH_TICK_MS,
  FISH_WAIT_MAX_MS,
  FISH_WAIT_MIN_MS,
  FISH_SPOT_WAIT_MULT,
  createNewPlayer, giveBasicTools,
  saveKey,
  seededRng,
  toSaveText,
  waterDepthAt,
  type FishInput,
  type FishUpdate,
  type GameState,
  applyChange,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = Date.UTC(2026, 11, 14, 12, 0, 0);
const clock = (): number => t;

async function lake(seed = 4): Promise<LocalGameAPI> {
  const state: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(giveBasicTools(state, 'rod'), 0) }), clock, seededRng(seed)).api;
  await api.enterRoom((await api.getPlayer()).lakesideRoomId);
  return api;
}

/** Plays the line to the end: taps at the dip, holds the box under the fish (a bot). `missAll` = never taps (the bite is missed). */
async function play(api: LocalGameAPI, missAll = false): Promise<FishUpdate> {
  let held = false;
  for (let k = 0; k < 3000; k++) {
    const cur = (await api.fishStep([], 0))!.session;
    const inputs: FishInput[] = [];
    if (cur.phase === 'bite' && !missAll) inputs.push({ t: 'tap' });
    if (cur.phase === 'reel') {
      const want = cur.boxPos + cur.boxVel * 0.15 < cur.fishPos;
      if (want !== held) {
        held = want;
        inputs.push({ t: want ? 'press' : 'release' });
      }
    }
    const u = (await api.fishStep(inputs, FISH_TICK_MS))!;
    if (u.session.phase === 'done') return u;
  }
  throw new Error('never ended');
}

describe('F1 hot spots through the GameAPI', () => {
  it('the lakeside view lists two spots and when they move', async () => {
    const api = await lake();
    const v = await api.getLakeside();
    expect(v.fishSpots?.spots).toHaveLength(2);
    expect(v.fishSpots!.endsInMs).toBeGreaterThan(0);
  });

  it('the view says what bites now: the spots\' fish and one this player never caught', async () => {
    const v = await (await lake()).getLakeside();
    for (const x of v.fishSpots!.spots) expect(v.bites!.some((b) => b.id === x.featured)).toBe(true);
    expect(v.bites!.length).toBeLessThanOrEqual(3);
    expect(v.bites!.some((b) => b.fresh)).toBe(true);
  });

  it('a cast into a hot spot is hot (shorter wait), a cast elsewhere is not; both know their depth', async () => {
    const api = await lake();
    const spot = (await api.getLakeside()).fishSpots!.spots[1]!;
    const plan = await api.castAt({ x: spot.x, y: spot.y });
    expect(plan).not.toBeNull();
    t += 30_000;
    const hot = (await api.fishStart())!;
    expect(hot.hot).toBe(true);
    expect(hot.depth).toBe(waterDepthAt(plan!.bobber));
    expect(hot.waitMs).toBeLessThanOrEqual(Math.round(FISH_WAIT_MAX_MS * FISH_SPOT_WAIT_MULT) + 1);
    expect(hot.perfectMs).toBe(FISH_PERFECT_MS);
    await api.fishStop();
    // Far from both spots.
    const spots = (await api.getLakeside()).fishSpots!.spots;
    const far = [{ x: 300, y: 120 }, { x: 520, y: 260 }, { x: 260, y: 230 }, { x: 540, y: 90 }].find((p) => spots.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 120))!;
    expect(await api.castAt(far)).not.toBeNull();
    t += 30_000;
    const plain = (await api.fishStart())!;
    expect(plain.hot).toBe(false);
    expect(plain.waitMs).toBeGreaterThanOrEqual(FISH_WAIT_MIN_MS);
  });
});

describe('F2 streak through the GameAPI', () => {
  it('three catches in a row make the next wait short; a missed bite starts again', async () => {
    const api = await lake(21);
    let streak = 0;
    let quickSeen = false;
    for (let k = 0; k < 12 && !quickSeen; k++) {
      const s = (await api.fishStart())!;
      if (streak >= FISH_STREAK_N) {
        expect(s.quick).toBe(true);
        expect(s.waitMs).toBeLessThanOrEqual(Math.round(FISH_WAIT_MAX_MS * FISH_STREAK_WAIT_MULT) + 1);
        quickSeen = true;
      } else expect(s.quick).toBeUndefined();
      const u = await play(api);
      expect(u.streak).toBeDefined();
      streak = u.streak!;
      if (u.session.outcome === 'caught') expect(streak).toBe(quickSeen ? 0 : Math.min(streak, FISH_STREAK_N));
      t += 2000;
    }
    expect(quickSeen).toBe(true);
    // A missed bite: the streak starts again.
    await api.fishStart();
    const miss = await play(api, true);
    expect(miss.session.outcome).toBe('missed');
    expect(miss.streak).toBe(0);
  });
});

describe('BAIT KEPT through the GameAPI', () => {
  async function baited(seed: number): Promise<LocalGameAPI> {
    const state: GameState = { ...applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { roasted_turnip: 1 } }, 0)!, playerCreated: true };
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(giveBasicTools(state, 'rod'), 0) }), clock, seededRng(seed)).api;
    await api.enterRoom((await api.getPlayer()).lakesideRoomId);
    return api;
  }
  /** Taps the moment the bobber dips (a perfect hook), then never holds: the fish gets away. */
  async function hookAndLetGo(api: LocalGameAPI): Promise<FishUpdate> {
    for (let k = 0; k < 3000; k++) {
      const cur = (await api.fishStep([], 0))!.session;
      const u = (await api.fishStep(cur.phase === 'bite' ? [{ t: 'tap' }] : [], FISH_TICK_MS))!;
      if (u.session.phase === 'done') return u;
    }
    throw new Error('never ended');
  }

  it('a perfect hook that got away gives the dish back (ledger fish, note bait back); a missed bite does not', async () => {
    const api = await baited(5);
    const s = await api.fishStart({ dish: 'roasted_turnip', family: 'pond' });
    expect(s?.bait).toBe('roasted_turnip');
    expect((await api.getPlayer()).materials.roasted_turnip).toBeUndefined();
    const u = await hookAndLetGo(api);
    expect(u.session.outcome).toBe('escaped');
    expect(u.session.perfect).toBe(true);
    expect(u.baitBack).toBe('roasted_turnip');
    const p = await api.getPlayer();
    expect(p.materials.roasted_turnip).toBe(1);
    t += 5000;
    await api.fishStart({ dish: 'roasted_turnip', family: 'pond' });
    const miss = await play(api, true);
    expect(miss.session.outcome).toBe('missed');
    expect(miss.baitBack).toBeUndefined();
    expect((await api.getPlayer()).materials.roasted_turnip).toBeUndefined();
  });

  it('a cast without bait has nothing to give back', async () => {
    const api = await baited(5);
    expect((await api.fishStart())?.bait).toBeUndefined();
    expect((await hookAndLetGo(api)).baitBack).toBeUndefined();
    expect((await api.getPlayer()).materials.roasted_turnip).toBe(1);
  });
});
