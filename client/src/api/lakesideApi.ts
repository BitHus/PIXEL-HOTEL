// LocalGameAPI helpers: lakeside. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import { bigCatchApi } from './bigCatchApi.ts';
import {
  getCatchType,
  awardPondRenown,
  gainsSince,
  CHOP_REACH_PX,
  bankCatchResult,
  weighInCatch,
  chop,
  fishDone,
  applyChange,
  baitKept,
  baitOk,
  baitPool,
  baitPull,
  buyBait,
  fishBonusesOf,
  makeFishTrade,
  sellFish,
  type FishConfirmation, type FishLine,
  FISH_DEPTH_ENABLED,
  castPool,
  castWaterAt,
  bitesNow,
  fishSpotsAt,
  lakeCastSession,
  nextStreak,
  type MaterialId,
  type FishBait,
  fishRecastReady,
  fishStep,
  growTrees,
  isStump,
  nearestCastSpot,
  bobberPoint,
  newWaterSession,
  pondCastOk,
  bonusesOf,
  treeRegrowMsOf,
  regrowInMs,
  treeAnchor,
  findPath,
  type GainList,
  type CastPlan,
  type ChopUpdate,
  type FishInput,
  type FishSession,
  type FishUpdate,
  type LakesideView,
  type Point,
  toolProblem,
  castFishChest,
  fishChestAfter,
  landFishChest,
} from '@pixel-hotel/shared';
import { finitePoint } from './apiShared.ts';
import { chestPlace, takeLineIn } from './fishLine.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmWaterApi } from './realmWaterApi.ts';
import { NOT_PICKED_NOTICE } from './safeLoad.ts';

export const lakesideApi = {
  async getLakeside(h: LocalGameAPI): Promise<LakesideView> {
    return h.lakesideView();
  },

  async chopTree(h: LocalGameAPI, index: number): Promise<ChopUpdate | null> {
    if (h.room().kind !== 'lakeside') return null;
    const tree = (() => {
      try {
        return treeAnchor(index);
      } catch {
        return null;
      }
    })();
    if (!tree) return null;
    // The avatar must stand next to the tree.
    const me = h.avatarNow();
    if (Math.hypot(me.x - tree.x, me.y - tree.y) > CHOP_REACH_PX) return null;
    const r = chop(h.state, index, h.now(), h.rng);
    if (!r) return null;
    const gains = gainsSince(h.state, r.state);
    if (r.state !== h.state) h.commit(r.state);
    return { kind: r.result.kind, hits: r.result.hits, ...(r.result.loot ? { loot: r.result.loot } : {}), gains, lakeside: h.lakesideView() };
  },

  async castAt(h: LocalGameAPI, target: Point): Promise<CastPlan | null> {
    if (h.room().kind !== 'lakeside' || !finitePoint(target)) return null;
    if (toolProblem(h.state.player, 'rod')) return null; // TOOLS 21 DEC: no rod, no cast (toolNeed.ts; the client shows the hint first)
    const avatar = h.standingAvatar(target);
    const spot = nearestCastSpot(h.grid, avatar, target);
    if (!spot) return null;
    const path = findPath(h.grid, avatar, spot);
    if (!path) return null;
    takeLineIn(h);
    const bobber = bobberPoint(spot, target);
    h.fishCastAt = bobber; // F1: the depth and the hot spot of this cast
    h.walkState = { avatar: { ...avatar, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null };
    return { path, spot, bobber };
  },

  async fishStart(h: LocalGameAPI, bait?: FishBait): Promise<FishSession | null> {
    // WG5 (was W6 pond only): in the realm the body must stand on the bank of a fishable water body (realmWaterApi.sessionHere: the
    // body's tier, region and wait); the lakeside fishes the lake.
    if (h.wildLine || h.inBeach) return h.fish && !fishDone(h.fish) ? structuredClone(h.fish) : null; // R22-PLACE: the river's line went in with woodsFish
    if (!h.inRealm && h.room().kind !== 'lakeside') return null;
    if (toolProblem(h.state.player, 'rod')) return null; // TOOLS 21 DEC (park and land)
    if (h.fish && !fishDone(h.fish)) return structuredClone(h.fish);
    if (!fishRecastReady(h.fishEarlyAt, h.now())) return null; // J10: an early pull-up locks the next cast for a moment
    if (h.inRealm) {
      const s = realmWaterApi.sessionHere(h, bait);
      if (!s) return null;
      h.fish = s;
    } else {
      if (bait) {
        // GP3-9: the lake only (realm water: hook not wired). The dish is used up when the line goes in.
        if (!baitOk(bait.dish, bait.family)) return null;
        const paid = applyChange(h.state, { reason: 'fish', materials: { [bait.dish]: -1 } as Partial<Record<MaterialId, number>>, note: `bait ${bait.dish}` }, h.now());
        if (!paid) return null;
        h.commit(paid);
      }
      const pool = bait ? baitPool(bait.family) : undefined;
      // F1 + F2 (FISH_DEPTH_ENABLED): where the bobber lands tilts the catch within its rank (depth, hot spot), a hot spot and a full
      // streak shorten the wait, and the perfect strike window is set (fishSpots.ts).
      const cast = FISH_DEPTH_ENABLED && h.fishCastAt ? castWaterAt(h.fishCastAt, h.now()) : null;
      const s = newWaterSession('lake', h.rng, h.state.player.gear, fishBonusesOf(h.state), cast ? castPool(cast, pool) : pool, baitPull(bait?.dish));
      const lake = FISH_DEPTH_ENABLED ? lakeCastSession(s, cast, h.fishStreak) : s;
      // SURPRISE LADDER V5: about one cast in 30 a chest is on the line instead of the catch (a remembered one comes back first; the
      // land's water: realmWaterApi.bodySession).
      const line = castFishChest(lake, h.fishChestMemo.lake, 'lake', h.state.player, h.rng);
      h.fish = bait ? { ...line, bait: bait.dish } : line; // BAIT KEPT (fishEscape.ts): remembered for a perfect escape
    }
    return structuredClone(h.fish);
  },

  async sellFish(h: LocalGameAPI, lines: readonly FishLine[], confirmation?: FishConfirmation): Promise<{ gems: number } | null> {
    const r = sellFish(h.state, lines, h.now(), confirmation);
    if (!r) return null;
    h.commit(r.state);
    return { gems: r.gems };
  },

  async fishTrade(h: LocalGameAPI, id: string, sure = false): Promise<GainList | null> {
    const next = makeFishTrade(h.state, id, h.now(), sure);
    if (!next) return null;
    const gains = gainsSince(h.state, next);
    h.commit(next);
    return gains;
  },

  async buyBait(h: LocalGameAPI, id: string, qty: number): Promise<GainList | null> {
    const next = buyBait(h.state, id, qty, h.now());
    if (!next) return null;
    const gains = gainsSince(h.state, next);
    h.commit(next);
    return gains;
  },

  async fishStep(h: LocalGameAPI, inputs: readonly FishInput[], dtMs: number): Promise<FishUpdate | null> {
    if (!h.fish) return null;
    let next = fishStep(h.fish, inputs, dtMs, h.rng);
    h.fish = next;
    let caught: FishUpdate['caught'] = null;
    let gains: GainList = [];
    let pondRenown: FishUpdate['pondRenown'];
    let streak: number | undefined;
    let baitBack: string | undefined;
    let weighIn: FishUpdate['weighIn'];
    let chestFound: FishUpdate['chestFound'];
    let chestLeft: number | undefined;
    let find: FishUpdate['find'];
    if (next.phase === 'done') {
      h.fish = null;
      // SURPRISE LADDER V5: a landed chest goes closed into the bag (through the ledger); one that got away waits for the next casts.
      const place = chestPlace(h);
      const chest = landFishChest(h.state, next, h.rng, h.now());
      // Only landed when the save that has it is on the device; else it got away, none of its casts used up, and it bites again.
      const kept = !chest || h.commitPaid(chest.state, NOT_PICKED_NOTICE);
      if (chest && kept) chestFound = chest.find;
      const memo = fishChestAfter(kept ? next : { ...next, outcome: 'early' }, h.fishChestMemo[place], place);
      h.fishChestMemo[place] = memo;
      if (!kept) next = { ...next, outcome: 'escaped' };
      if (next.chest && (next.outcome === 'missed' || next.outcome === 'escaped')) chestLeft = memo?.left ?? 0;
      if (next.outcome === 'early') h.fishEarlyAt = h.now();
      // BAIT KEPT (fishEscape.ts): a perfect hook that got away gives the dish back (only what the cast used).
      const keep = baitKept(next);
      if (keep) {
        const back = applyChange(h.state, { reason: 'fish', materials: { [keep]: 1 } as Partial<Record<MaterialId, number>>, note: `bait back ${keep}` }, h.now());
        if (back) {
          h.commit(back);
          baitBack = keep;
        }
      }
      // F2: the lake's catch streak (realm water keeps none).
      if (FISH_DEPTH_ENABLED && !h.inRealm && !h.wildLine && next.outcome) {
        h.fishStreak = nextStreak(h.fishStreak, next.outcome, next.quick === true);
        streak = h.fishStreak;
      }
      if (next.outcome === 'caught' && !next.chest) {
        const res = bankCatchResult(h.state, next, h.now(), h.rng, { noGems: h.inRealm || h.wildLine, realm: h.inRealm }); // WG5: realm water pays no gems; LW2: the note marks a land catch
        if (res) {
          gains = gainsSince(h.state, res.state);
          find = res.find;
          h.commit(res.state);
          if (!h.inRealm && !h.wildLine && getCatchType(next.catchId).kind === 'fish') bigCatchApi.onFish(h); // L2e S3: a park pond fish fills the big catch meter
          // F-C WEEKLY WEIGH-IN: this week's fish is weighed in as it lands (lake, park and realm water alike); marks pay items only.
          const weighed = weighInCatch(h.state, next.catchId, next.cm, h.now());
          if (weighed) {
            if (weighed.marks.length > 0) gains = gains.concat(gainsSince(h.state, weighed.state));
            h.commit(weighed.state);
            weighIn = { best: weighed.best, bestG: weighed.view.bestG, marks: weighed.marks };
          }
          caught = { id: next.catchId, rank: next.rank, cm: next.cm, record: res.record !== null, ...(res.record ? { recordKind: res.record } : {}), ...(h.inRealm && realmWaterApi.castHome(h) ? { home: true } : {}), ...(res.trophy ? { trophy: res.trophy } : {}) };
          // WG8b: a record (or a first) out of your own pond earns its renown once.
          if (caught.home && caught.record) {
            const won = awardPondRenown(h.state, { homeRecord: true }, h.now());
            if (won.gain) {
              h.commit(won.state);
              pondRenown = won.gain;
            }
          }
        }
      }
      h.wildLine = false;
    }
    return { session: structuredClone(next), caught, gains, ...(pondRenown ? { pondRenown } : {}), ...(streak !== undefined ? { streak } : {}), ...(baitBack ? { baitBack } : {}), ...(weighIn ? { weighIn } : {}), ...(chestFound ? { chestFound } : {}), ...(chestLeft !== undefined ? { chestLeft } : {}), ...(find ? { find } : {}) };
  },

  async fishStop(h: LocalGameAPI): Promise<void> {
    takeLineIn(h); // F2: a line taken in (walked away, Escape) keeps the streak, V5: and a chest on it
  },

  lakesideView(h: LocalGameAPI): LakesideView {
    const now = h.now();
    const regrow = treeRegrowMsOf(bonusesOf(h.state.player)); // Wanderer
    const lake = growTrees(h.state.lakeside, now, regrow);
    return {
      roomId: lake.roomId,
      trees: lake.trees.map((t) => ({ hits: t.hits, regrowInMs: isStump(t, now, regrow) ? regrowInMs(t, now, regrow) : null })),
      at: now,
      ...(FISH_DEPTH_ENABLED ? (() => {
        const f = fishSpotsAt(now);
        return { fishSpots: { spots: f.spots, endsInMs: f.endsAt - now }, bites: bitesNow(now, new Date(now).getHours(), h.state.player.seen) };
      })() : {}),
    };
  },
};
