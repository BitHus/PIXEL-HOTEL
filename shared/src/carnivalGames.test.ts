import { describe, expect, it } from 'vitest';
import { carnivalClock, carnivalGateSign, carnivalOnOf } from './carnival.ts';
import {
  CARNIVAL_TICKET, CARNIVAL_TOKEN, carnivalProblemLine, carnivalTickets, carnivalTokens, carnivalView, carnivalWinLine, carnivalRestart, carnivalWinScore, carnivalWon,
  drawCarnivalPrize, finishCarnivalGame, startCarnivalGame,
} from './carnivalGames.ts';
import {
  CARNIVAL, CARNIVAL_BOOTHS, CARNIVAL_GAME_IDS, CARNIVAL_PRIZE_BOOTH_ID, carnivalArrival, carnivalBoothFront, carnivalBoothRect, carnivalExitRect, carnivalGateFront,
  carnivalGrid, carnivalPath, carnivalPathCell, carnivalRoom, carnivalScene, carnivalTownArrival, carnivalTownExit, carnivalTownExitRect, carnivalViewItems,
  insideCarnival, isCarnivalRoomId, onCarnivalExit, onCarnivalTownExit,
} from './carnivalGrounds.ts';
import { CARNIVAL_ENABLED, CARNIVAL_ROOM_ID, CARNIVAL_TICKET_PER_QUEST, SQUARE_ROOM_ID } from './config.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { claimQuest, dailyQuests, dayInfo, questBoard } from './questBoard.ts';
import { seededRng } from './rng.ts';
import { squareArrival, squareGrid, squarePath, squareScene } from './square.ts';
import { townExitWalk } from './townMap.ts';
import { clothingCount } from './wardrobe.ts';

/** Calm words only: no hurry, no scarcity, no shouting. */
const PRESSURE = /\b(hurry|quick|fast|last|limited|expires?|miss|only|soon)\b|!/i;

const H = 3_600_000;
const wed = Date.UTC(2026, 11, 2);
const sat = Date.UTC(2026, 11, 5);
const OPEN = sat + 12 * H;
const SHUT = wed + 10 * H;
const withBag = (n: number, tokens = 0) =>
  applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { [CARNIVAL_TICKET]: n, [CARNIVAL_TOKEN]: tokens } }, 0)!;
const wallet = (s: ReturnType<typeof withBag>) => ({ ...s.player.wallet });

describe('carnival page flag (?carnival=1)', () => {
  it('1 turns it on, 0 turns it off, anything else keeps the config value', () => {
    expect(carnivalOnOf('1', false)).toBe(true);
    expect(carnivalOnOf('0', true)).toBe(false);
    expect(carnivalOnOf(null, false)).toBe(false);
    expect(carnivalOnOf('yes', false)).toBe(false);
    expect(carnivalOnOf(null, true)).toBe(true);
    expect(carnivalOnOf(null)).toBe(CARNIVAL_ENABLED);
  });
});

describe('the gate sign', () => {
  it('says Open while open and names the next opening on the player clock while shut', () => {
    expect(carnivalGateSign(OPEN, 0, true)).toMatchObject({ open: true, sign: 'Open' });
    expect(carnivalGateSign(SHUT, 0, true)).toMatchObject({ open: true, sign: 'Open' }); // the small version: always open
    expect(carnivalGateSign(SHUT, 0, true, false)).toMatchObject({ open: false, sign: 'Opens at 18:00' });
    // Amsterdam winter (UTC+1): getTimezoneOffset() is -60, so 18:00 UTC reads 19:00.
    expect(carnivalGateSign(SHUT, -60, true, false).sign).toBe('Opens at 19:00');
    expect(carnivalGateSign(SHUT, 300, true, false).sign).toBe('Opens at 13:00');
    expect(carnivalClock(wed + 23 * H + 30 * 60_000, -60)).toBe('00:30');
  });
  it('is shut and calm while the flag is off', () => {
    const g = carnivalGateSign(OPEN, 0, false);
    expect(g.open).toBe(false);
    expect(g.sign).toBe('Closed');
  });
  it('never uses pressure words', () => {
    const lines = [
      ...[OPEN, SHUT].flatMap((t) => [carnivalGateSign(t, 0, true), carnivalGateSign(t, 0, true, false), carnivalGateSign(t, 0, false)]).flatMap((g) => [g.sign, g.line]),
      ...(['off', 'closed', 'unknown', 'setting_up', 'ticket', 'busy', 'token'] as const).map(carnivalProblemLine),
      ...CARNIVAL_GAME_IDS.map(carnivalWinLine),
      ...CARNIVAL_BOOTHS.flatMap((b) => [b.name, b.blurb]),
    ];
    for (const l of lines) expect(l, l).not.toMatch(PRESSURE);
  });
});

describe('game booths: one ticket a round, no gems, no gold', () => {
  it('is inert while the flag is off (the kill switch)', () => {
    const s = withBag(3, 2);
    expect(startCarnivalGame(s, 'darts', OPEN, null, false)).toEqual({ ok: false, problem: 'off' });
    expect(drawCarnivalPrize(s, seededRng(1), OPEN, false)).toEqual({ ok: false, problem: 'off' });
    const v = carnivalView(s, OPEN, 0, false);
    expect(v.on).toBe(false);
    expect(v.gate.open).toBe(false);
    expect(v.booths.every((b) => !b.canPlay)).toBe(true);
    expect(v.prizeBooth.canDraw).toBe(false);
  });
  it('takes exactly one ticket through the ledger and leaves the wallet alone', () => {
    const s = withBag(2);
    const r = startCarnivalGame(s, 'mug_tower', OPEN, null, true);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(carnivalTickets(r.state)).toBe(1);
    expect(wallet(r.state)).toEqual(wallet(s));
    expect(r.play).toEqual({ booth: 'mug_tower', game: 'mug_tower', startedAt: OPEN });
    const last = r.state.ledger[r.state.ledger.length - 1]!;
    expect(last.reason).toBe('carnival');
    expect(last.note).toBe('play:mug_tower');
  });
  it('refuses without a ticket, while closed, at an unknown booth and while a round runs', () => {
    expect(startCarnivalGame(withBag(0), 'darts', OPEN, null, true)).toEqual({ ok: false, problem: 'ticket' });
    expect(startCarnivalGame(withBag(1), 'darts', SHUT, null, true, false)).toEqual({ ok: false, problem: 'closed' });
    expect(startCarnivalGame(withBag(1), 'darts', SHUT, null, true).ok).toBe(true); // the small version: open at every hour
    expect(startCarnivalGame(withBag(1), 'nope', OPEN, null, true)).toEqual({ ok: false, problem: 'unknown' });
    expect(startCarnivalGame(withBag(1), CARNIVAL_PRIZE_BOOTH_ID, OPEN, null, true)).toEqual({ ok: false, problem: 'unknown' });
    expect(startCarnivalGame(withBag(1), 'darts', OPEN, { booth: 'bowling', game: 'bowling', startedAt: OPEN }, true)).toEqual({ ok: false, problem: 'busy' });
  });
  it('a win pays one token, a loss nothing, and a score without a paid round nothing', () => {
    const s = withBag(1);
    const r = startCarnivalGame(s, 'bowling', OPEN, null, true);
    if (!r.ok) throw new Error('start');
    const lost = finishCarnivalGame(r.state, r.play, 'bowling', carnivalWinScore('bowling') - 1, OPEN + 1);
    expect(lost).toMatchObject({ won: false, counted: true });
    expect(lost.state).toBe(r.state);
    const won = finishCarnivalGame(r.state, r.play, 'bowling', carnivalWinScore('bowling'), OPEN + 1);
    expect(won.won).toBe(true);
    expect(carnivalTokens(won.state)).toBe(1);
    expect(wallet(won.state)).toEqual(wallet(s));
    // No round, or the round of another game: the score counts for nothing.
    expect(finishCarnivalGame(s, null, 'bowling', 9999, OPEN)).toEqual({ state: s, won: false, counted: false });
    expect(finishCarnivalGame(r.state, r.play, 'darts', 9999, OPEN).counted).toBe(false);
    // A round that began while open may end after closing time.
    expect(finishCarnivalGame(r.state, r.play, 'bowling', 99, SHUT).won).toBe(true);
  });
  it('every game has a win score and a line; junk scores never win', () => {
    for (const g of CARNIVAL_GAME_IDS) {
      expect(carnivalWinScore(g)).toBeGreaterThan(0);
      expect(carnivalWinLine(g)).toContain('prize token');
      expect(carnivalWon(g, Number.NaN)).toBe(false);
      expect(carnivalWon(g, carnivalWinScore(g))).toBe(true);
      expect(carnivalWon(g, carnivalWinScore(g) - 1)).toBe(false);
    }
    expect(CARNIVAL_BOOTHS.map((b) => b.game).sort()).toEqual([...CARNIVAL_GAME_IDS].sort());
  });
});

describe('the prize booth: one token = one roll, odds shown first, duplicates are spares', () => {
  it('refuses without a token and while closed', () => {
    expect(drawCarnivalPrize(withBag(5, 0), seededRng(1), OPEN, true)).toEqual({ ok: false, problem: 'token' });
    expect(drawCarnivalPrize(withBag(0, 1), seededRng(1), SHUT, true, false)).toEqual({ ok: false, problem: 'closed' });
  });
  it('the view carries the odds (rank chances sum to 1) before any token is spent', () => {
    const v = carnivalView(withBag(1, 0), OPEN, 0, true);
    expect(v.odds.reduce((a, r) => a + r.chance, 0)).toBeCloseTo(1, 9);
    for (const r of v.odds) expect(r.kinds.reduce((a, k) => a + k.chance, 0)).toBeCloseTo(1, 9);
    expect(v.prizeBooth.canDraw).toBe(false);
    expect(v.booths.filter((b) => b.open).every((b) => b.canPlay)).toBe(true);
    expect(carnivalView(withBag(0, 1), OPEN, 0, true).prizeBooth.canDraw).toBe(true);
    expect(carnivalView(withBag(1, 1), SHUT, 0, true, false).booths.some((b) => b.canPlay)).toBe(false);
  });
  it('every roll takes one token and gives exactly its prize in one ledger entry; gold never moves', () => {
    let s = withBag(0, 400);
    const rng = seededRng(7);
    const kinds = new Set<string>();
    let spares = 0;
    for (let i = 0; i < 400; i++) {
      const before = s;
      const r = drawCarnivalPrize(s, rng, OPEN, true);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
      kinds.add(r.prize.kind);
      expect(carnivalTokens(s)).toBe(carnivalTokens(before) - 1);
      expect(s.player.wallet.gold).toBe(before.player.wallet.gold);
      expect(s.ledger.length - before.ledger.length).toBe(1);
      const gems = s.player.wallet.gems - before.player.wallet.gems;
      if (r.prize.kind === 'gems') expect(gems).toBe(r.prize.qty);
      else expect(gems).toBe(0);
      if (r.prize.kind === 'furniture') expect(s.items.length).toBe(before.items.length + 1);
      if (r.prize.kind === 'clothing') {
        expect(r.spare).toBe(clothingCount(before.player, r.prize.id) > 0);
        if (r.spare) spares++;
        // EI-R1: every prize is one more wardrobe copy.
        expect(clothingCount(s.player, r.prize.id)).toBe(clothingCount(before.player, r.prize.id) + 1);
      }
      if (r.prize.kind === 'pet') expect(s.player.materials[r.prize.id as never]).toBe((before.player.materials[r.prize.id as never] ?? 0) + 1);
    }
    expect(kinds.has('gems') && kinds.has('furniture') && kinds.has('clothing')).toBe(true);
    expect(spares).toBeGreaterThan(0);
    expect(carnivalTokens(s)).toBe(0);
  });
  it('a legendary roll puts the tiny pet in the bag', () => {
    // rng: rank roll at the very top (legendary), then kind, then the first pet.
    const seq = [0.9999, 0, 0];
    const r = drawCarnivalPrize(withBag(0, 1), () => seq.shift() ?? 0, OPEN, true);
    if (!r.ok) throw new Error(r.problem);
    expect(r.prize).toMatchObject({ kind: 'pet', rank: 'legendary', qty: 1 });
    expect(r.state.player.materials[r.prize.id as never]).toBe(1);
  });
});

describe('tickets from quests (L14b)', () => {
  const day = dayInfo(Date.UTC(2026, 10, 18, 0, 30), 0);
  const ready = () => {
    let st = createNewPlayer(undefined, 0);
    for (const q of dailyQuests(day.key, 1)) {
      for (let i = 0; i < q.target; i++) st = applyChange(st, { reason: q.reasons[0] as never, gold: q.reasons[0] === 'tavern' ? 1 : 0, materials: q.measure === 'made' ? { wood: 1 } : {} }, day.startMs + 1000 + i)!;
    }
    return st;
  };
  it('off (the kill switch): a claim pays its gems and no ticket', () => {
    const s = ready();
    const row = questBoard(s, day).daily.find((r) => r.ready)!;
    const next = claimQuest(s, row.claimId, day, day.startMs + 5000, {}, false)!;
    expect(carnivalTickets(next)).toBe(0);
    expect(next.player.wallet.gems - s.player.wallet.gems).toBe(row.gems);
  });
  it('on: every claim adds the tickets in the SAME quest ledger entry, the gems are unchanged, and a row never pays twice', () => {
    let s = ready();
    const rows = questBoard(s, day).daily.filter((r) => r.ready);
    expect(rows.length).toBeGreaterThan(0);
    let gems = 0;
    for (const row of rows) {
      const before = s;
      const off = claimQuest(s, row.claimId, day, day.startMs + 5000, {}, false)!;
      s = claimQuest(s, row.claimId, day, day.startMs + 5000, {}, true)!;
      gems += row.gems;
      expect(s.player.wallet).toEqual(off.player.wallet);
      expect(s.ledger.length - before.ledger.length).toBe(1);
      const e = s.ledger[s.ledger.length - 1]!;
      expect(e.reason).toBe('quest');
      expect(claimQuest(s, row.claimId, day, day.startMs + 6000, {}, true)).toBeNull();
    }
    expect(carnivalTickets(s)).toBe(rows.length * CARNIVAL_TICKET_PER_QUEST);
    expect(gems).toBeGreaterThan(0);
  });
});

describe('the grounds (a data room)', () => {
  it('is its own public room beside the square', () => {
    const room = carnivalRoom();
    expect(room.id).toBe(CARNIVAL_ROOM_ID);
    expect(room.id).not.toBe(SQUARE_ROOM_ID);
    expect(isCarnivalRoomId(room.id)).toBe(true);
    expect(room.w).toBe(CARNIVAL.w * 32);
    expect(carnivalViewItems(carnivalScene(true))).toEqual([]);
  });
  it('open: from the arrival you reach the road back, the gate and the front of every booth', () => {
    const scene = carnivalScene(true);
    const grid = carnivalGrid(scene);
    const from = carnivalArrival();
    const exit = carnivalExitRect();
    expect(carnivalPath(scene, from, { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 }, grid)).not.toBeNull();
    for (const id of [...CARNIVAL_BOOTHS.map((b) => b.id), CARNIVAL_PRIZE_BOOTH_ID]) {
      const front = carnivalBoothFront(id)!;
      expect(insideCarnival(front), id).toBe(true);
      expect(carnivalPath(scene, from, front, grid), id).not.toBeNull();
    }
  });
  it('closed: the gate stays shut (no booth can be reached), the forecourt and the road back still work', () => {
    const scene = carnivalScene(false);
    const grid = carnivalGrid(scene);
    const from = carnivalArrival();
    expect(insideCarnival(from)).toBe(false);
    expect(carnivalPath(scene, from, carnivalGateFront(), grid)).not.toBeNull();
    for (const id of [...CARNIVAL_BOOTHS.map((b) => b.id), CARNIVAL_PRIZE_BOOTH_ID]) expect(carnivalPath(scene, from, carnivalBoothFront(id)!, grid), id).toBeNull();
    expect(scene.items.length).toBe(carnivalScene(true).items.length + 1);
  });
  it('booths do not overlap each other, the fence or the road, and stand inside the field', () => {
    const rects = [...CARNIVAL_BOOTHS.map((b) => b.id), CARNIVAL_PRIZE_BOOTH_ID].map((id) => carnivalBoothRect(id)!);
    const room = carnivalRoom();
    rects.forEach((a, i) => {
      expect(a.x >= 6 * 32 && a.x + a.w <= room.w && a.y >= 0 && a.y + a.h <= room.h).toBe(true);
      rects.forEach((b, j) => {
        if (i < j) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
      });
      for (let c = a.x / 32; c < (a.x + a.w) / 32; c++) expect(carnivalPathCell(c, CARNIVAL.gate.row)).toBe(true);
      expect(a.y / 32 > CARNIVAL.gate.row + 1 || (a.y + a.h) / 32 <= CARNIVAL.gate.row).toBe(true);
    });
    expect(onCarnivalExit(carnivalArrival())).toBe(false);
  });
});

describe('the town exit that leads to the carnival (data: stalls.json town.exits to)', () => {
  it('is the east road for now, and its cells and the way back are walkable in town', () => {
    const e = carnivalTownExit()!;
    expect(e.id).toBe('east');
    const scene = squareScene();
    const grid = squareGrid(scene);
    const r = carnivalTownExitRect()!;
    const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    expect(onCarnivalTownExit(mid)).toBe(true);
    expect(squarePath(scene, squareArrival(), mid, grid)).not.toBeNull();
    const back = carnivalTownArrival()!;
    expect(onCarnivalTownExit(back)).toBe(false);
    expect(squarePath(scene, back, squareArrival(), grid)).not.toBeNull();
    // The town map's own exit rule follows the flag: a road for later while off, the walk to the grounds while on.
    expect(townExitWalk('east', false)).toBeNull();
    expect(townExitWalk('east', true)).not.toBeNull();
  });
});

describe('one ticket is one round (SPEELTEST 25 DEC: Play again restarted a paid round for free)', () => {
  it('a paid round that has begun never starts over', () => {
    expect(carnivalRestart({ paid: true, offered: false, begun: true })).toBe('none');
    expect(carnivalRestart({ paid: true, offered: false, begun: false })).toBe('free'); // the first start of the round
  });
  it('after it the next round takes a ticket, begun or not', () => {
    expect(carnivalRestart({ paid: false, offered: true, begun: true })).toBe('ticket');
    expect(carnivalRestart({ paid: false, offered: true, begun: false })).toBe('ticket');
  });
  it('in the tavern every restart is free', () => {
    for (const begun of [true, false]) expect(carnivalRestart({ paid: false, offered: false, begun })).toBe('free');
  });
});
