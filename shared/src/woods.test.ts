import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, BUILD_CELL, RANK_WEIGHTS } from './config.ts';
import { WOODS_FORAGE_REGROW_MS, WOODS_ROCK_COOLDOWN_MS, WOODS_ROCK_HITS, WOODS_ROCK_REGROW_MS, WOODS_TREE_REGROW_MS, WOODS_TREES, type WoodsTreeKind } from './config/woods.ts';
import { lakesideWoodPerHour } from './balanceWorld.ts';
import { createNewPlayer } from './newPlayer.ts';
import { SAVE_VERSION } from './config.ts';
import { readSave } from './save.ts';
import { giveBasicTools } from './toolNeed.ts';
import { seededRng } from './rng.ts';
import { enteredWoods, hitWoods, woodsState, woodsTreeLoot, woodsView } from './woods.ts';
import { WOODS, WOODS_NODES } from './woodsLayout.ts';

const NOW = Date.UTC(2026, 11, 22, 12);
const rng = (v = 0.99) => () => v;
const start = () => giveBasicTools(createNewPlayer(undefined, NOW), 'axe');
const first = (kind: string) => WOODS_NODES.find((n) => n.kind === kind)!;
const at = (n: { x: number; y: number }) => ({ x: n.x + BUILD_CELL, y: n.y });

describe('chopping, breaking, picking', () => {
  it('fells a tree in its own hits, pays wood once, no gems, and grows it back', () => {
    const t = first('tree');
    let s = start();
    const gems = s.player.wallet;
    const wood = s.player.materials.wood ?? 0;
    let now = NOW;
    for (let i = 1; i < WOODS_TREES[t.tree!].hits; i++) {
      const r = hitWoods(s, t.id, at(t), now, rng());
      expect(r.result).toMatchObject({ kind: 'hit', hits: i });
      expect(hitWoods(r.state, t.id, at(t), now + 1, rng()).result.kind).toBe('cooldown');
      s = r.state;
      now += AXE_COOLDOWN_MS;
    }
    const done = hitWoods(s, t.id, at(t), now, rng());
    expect(done.result.kind).toBe('done');
    expect(done.state.player.materials.wood).toBeGreaterThanOrEqual(wood + WOODS_TREES[t.tree!].wood.min);
    expect(done.state.player.wallet).toEqual(gems);
    expect(hitWoods(done.state, t.id, at(t), now + WOODS_TREE_REGROW_MS - 1, rng()).result.kind).toBe('resting');
    expect(hitWoods(done.state, t.id, at(t), now + WOODS_TREE_REGROW_MS, rng()).result).toMatchObject({ kind: 'hit', hits: 1 });
  });

  it('breaks a rock for coal and picks a patch for its crop', () => {
    const rock = first('rock');
    let s = giveBasicTools(start(), 'pickaxe');
    let now = NOW;
    for (let i = 0; i < WOODS_ROCK_HITS; i++, now += WOODS_ROCK_COOLDOWN_MS) s = hitWoods(s, rock.id, at(rock), now, rng(0.2)).state;
    expect(s.player.materials.coal ?? 0).toBeGreaterThan(0);
    expect(woodsView(s, now).find((n) => n.id === rock.id)!.leftMs).toBeGreaterThan(0);
    const berry = WOODS_NODES.find((n) => n.forage === 'berry')!;
    const before = s.player.materials.berry ?? 0;
    const p = hitWoods(s, berry.id, at(berry), now, rng());
    expect(p.state.player.materials.berry).toBe(before + 1);
    expect(hitWoods(p.state, berry.id, at(berry), now + 1000, rng()).result.kind).toBe('resting');
    expect(woodsView(p.state, now + WOODS_FORAGE_REGROW_MS).every((n) => n.leftMs === 0)).toBe(true);
  });

  it('refuses without the tool, from afar, and an unknown id; nothing changes', () => {
    const t = first('tree');
    const bare = createNewPlayer(undefined, NOW);
    for (const [s, id, p, problem] of [[bare, t.id, at(t), 'tool'], [start(), t.id, { x: t.x + 400, y: t.y }, 'reach'], [start(), t.id, { x: NaN, y: 0 }, 'reach'], [start(), 'x', at(t), 'unknown']] as const) {
      const r = hitWoods(s, id, p, NOW, rng());
      expect(r.result).toEqual({ kind: 'refused', problem });
      expect(r.state).toBe(s);
    }
  });

  it('a clock that ran back never locks a thing: far ahead = whole again, a little ahead = its own time at most', () => {
    const t = first('tree');
    const s = { ...start(), woods: { nodes: { [t.id]: { at: NOW + 9e9 } }, readyAt: NOW + 9e9 } };
    expect(woodsView(s, NOW).find((n) => n.id === t.id)!.leftMs).toBe(0);
    const near = { ...s, woods: { nodes: { [t.id]: { at: NOW + 1000 } } } };
    expect(woodsView(near, NOW).find((n) => n.id === t.id)!.leftMs).toBe(WOODS_TREE_REGROW_MS);
    const other = WOODS_NODES.filter((n) => n.kind === 'tree')[1]!;
    expect(hitWoods(s, other.id, at(other), NOW, rng()).result.kind).toBe('hit');
  });
});

describe('each tree its own nature', () => {
  const swings = (kind: WoodsTreeKind, gear: string[] = []) => {
    const t = WOODS_NODES.find((n) => n.tree === kind)!;
    let s = start();
    if (gear.length) s = { ...s, player: { ...s.player, gear: gear as typeof s.player.gear } };
    for (let i = 1, now = NOW; i < 20; i++, now += AXE_COOLDOWN_MS) {
      const r = hitWoods(s, t.id, at(t), now, rng());
      if (r.result.kind === 'done') return i;
      s = r.state;
    }
    return 99;
  };
  it('birch falls fast and oak is a big job, with every axe', () => {
    expect((['birch', 'fir', 'elm', 'oak'] as const).map((k) => swings(k))).toEqual([3, 5, 5, 7]);
    expect((['birch', 'fir', 'oak'] as const).map((k) => swings(k, ['steel_axe']))).toEqual([2, 3, 4]);
  });
  it('gives its own wood and at most one extra; fir often resin, only an oak a golden acorn', () => {
    const r = seededRng(26);
    const N = 20_000;
    const got = (kind: WoodsTreeKind) => {
      const n: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const loot = woodsTreeLoot(kind, r);
        expect(loot.wood).toBeGreaterThanOrEqual(WOODS_TREES[kind].wood.min);
        expect(loot.wood).toBeLessThanOrEqual(WOODS_TREES[kind].wood.max);
        expect(Object.keys(loot).length).toBeLessThanOrEqual(2);
        for (const id of Object.keys(loot)) n[id] = (n[id] ?? 0) + 1 / N;
      }
      return n;
    };
    expect(got('fir').resin).toBeCloseTo(0.5, 1);
    expect(got('birch').brown_cap).toBeCloseTo(0.15, 1);
    expect(got('oak').golden_acorn).toBeGreaterThan(0.02);
    for (const k of ['birch', 'fir', 'elm'] as const) expect(got(k).golden_acorn).toBeUndefined();
  });
  it('a tree half chopped before the kinds existed simply goes on', () => {
    const t = WOODS_NODES.find((n) => n.tree === 'birch')!;
    expect(hitWoods({ ...start(), woods: { nodes: { [t.id]: { hits: 4 } } } }, t.id, at(t), NOW, rng()).result.kind).toBe('done');
  });
});

it('picks bank mint, shakes hops from birch and harvests honey only on a hollow tree falling', () => {
  const mint = WOODS_NODES.find(n => n.forage === 'mint')!;
  const picked = hitWoods(start(), mint.id, at(mint), NOW, rng());
  expect(picked.state.player.materials.river_mint).toBe(1);
  expect(hitWoods(picked.state, mint.id, at(mint), NOW + 1, rng()).result.kind).toBe('resting');
  for (const tree of WOODS_NODES.filter(n => n.tree)) {
    const s = { ...start(), woods: { nodes: { [tree.id]: { hits: WOODS_TREES[tree.tree!].hits - 1 } } } };
    const done = hitWoods(s, tree.id, at(tree), NOW, rng(0.5));
    expect(done.result.kind).toBe('done');
    expect(done.state.player.materials.hop_cone ?? 0).toBe(tree.tree === 'birch' ? 1 : 0);
    expect(done.state.player.materials.wild_honey ?? 0).toBe(tree.hollow ? 1 : 0);
    if (tree.hollow) {
      expect(hitWoods(done.state, tree.id, at(tree), NOW + 5000, rng()).result.kind).toBe('resting');
      expect(hitWoods(done.state, tree.id, at(tree), NOW + WOODS_TREE_REGROW_MS, rng()).result.kind).toBe('hit');
    }
  }
});

describe('the save', () => {
  it('needs no bump: an older save without the field and one with it both read back whole', () => {
    const s = enteredWoods(start());
    const t = first('tree');
    const used = hitWoods(s, t.id, at(t), NOW, rng()).state;
    for (const state of [start(), used]) {
      const back = readSave(JSON.stringify({ version: SAVE_VERSION, savedAt: NOW, state }));
      expect(back.ok && back.state.woods).toEqual(state.woods);
    }
  });
  it('reads a broken field as a whole wood', () => {
    for (const bad of [null, 3, 'x', { nodes: 4 }, { nodes: { t1: null, t2: { hits: 'a' } }, readyAt: 'z' }]) expect(woodsState({ woods: bad as never })).toEqual({ nodes: {} });
  });
});

describe('balance: a place to go to, not a faster lake', () => {
  it('gives less wood in an hour than the lake', () => {
    const perRound = WOODS.trees.reduce((a, t) => a + (WOODS_TREES[t.kind].wood.min + WOODS_TREES[t.kind].wood.max) / 2, 0);
    expect(perRound).toBeLessThanOrEqual(WOODS.trees.length * 2.5); // not more than when every tree was the same
    expect(perRound * (3_600_000 / WOODS_TREE_REGROW_MS)).toBeLessThan(lakesideWoodPerHour() * 0.6);
  });
  it('gives no more resin, amber or golden acorns than when every tree rolled the lake\'s ranks', () => {
    const per = (id: 'resin' | 'amber' | 'golden_acorn') => WOODS.trees.reduce((a, t) => a + (WOODS_TREES[t.kind].extras[id] ?? 0), 0) / WOODS.trees.length;
    expect(per('resin')).toBeLessThanOrEqual(RANK_WEIGHTS.rare / 100);
    expect(per('amber')).toBeLessThanOrEqual(RANK_WEIGHTS.ultra_rare / 100);
    expect(per('golden_acorn')).toBeLessThanOrEqual(RANK_WEIGHTS.legendary / 100);
  });
  it('gives little ore: under 20 coal and 6 ore an hour', () => {
    const rocks = WOODS.rocks.length * (3_600_000 / WOODS_ROCK_REGROW_MS);
    expect(rocks * 1.5).toBeLessThan(20);
    expect(rocks * 0.52).toBeLessThan(6);
  });
});
