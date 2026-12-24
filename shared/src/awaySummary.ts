// WELCOME BACK CARD (PLAN-BUILD-ORDER 2.4, RESEARCH-DEEP-EVENTS-SOCIAL EE1). Pure: from the state, the time the game was last open and now,
// lists what happened while the player was away. Warm words, capped (AWAY_MAX_LINES), no loss text, no countdown, nothing expires and
// nothing is paid: every line only points at something that waits where it was. No save change (the last-seen time lives on the device).

import { AWAY_CARD_ENABLED, AWAY_MAX_LINES, AWAY_MIN_GAP_MS, COMMISSION_SLOTS, HOMECOMING_LONG_MS, HOMECOMING_NIGHT_MS, TREE_REGROW_MS } from './config.ts';
import { CLAW_ENABLED, CLAW_FREE_PER_DAY } from './config.ts';
import { activeCravings, cravings, weekIndexOf } from './cravings.ts';
import { commissionsOpen } from './commissions.ts';
import type { GameState } from './gameState.ts';
import { type ReadyThing, readyThings, whereYouWere } from './homecoming.ts';
import { getDrinkType, getFoodType, isDrinkId, isFoodId } from './materials.ts';
import { dayInfo } from './questBoard.ts';
import { MINE_CAVES_ENABLED, MINE_UNLOCK_LEVEL } from './config.ts';
import { seamAt, seamLine } from './dungeon/mineSeam.ts';
import { utcDay } from './realm/dailyFinds.ts';
import { askedAfterYou, askedAfterYouLine } from './regularEvenings.ts';

/** What a line is about. */
export type AwayGo = 'brewing' | 'cooking' | 'regular' | 'farm' | 'land' | 'lakeside' | 'commissions' | 'cravings' | 'claw' | 'bag' | 'mine';

export interface AwayLine {
  kind: AwayGo;
  /** Warm, plain words for the card. */
  text: string;
  /** How many things (0 when the line is a notice). */
  count: number;
  go: AwayGo;
}

export interface AwaySummary {
  /** True when the card should show: the feature is on, the gap is long enough and there is something to say (after a night: always). */
  show: boolean;
  gapMs: number;
  lines: AwayLine[];
  /** COMING HOME: what is ready now, most wanted first (homecoming.ts; the client puts gifts in front and caps it). */
  ready: ReadyThing[];
  /** The one thing the frog adds to his hello: news no picture shows (null = nothing). */
  note: string | null;
  /** Away HOMECOMING_LONG_MS or more: two lines about where you were; else empty. */
  were: string[];
}

/** The kinds that make the frog's one note, the warmest first; the other kinds are pictures on the card. */
const NOTE_KINDS: readonly AwayGo[] = ['regular', 'bag', 'cravings', 'mine', 'claw', 'lakeside'];

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function nameOf(id: string): string {
  if (isFoodId(id)) return getFoodType(id).name;
  if (isDrinkId(id)) return getDrinkType(id).name;
  return id;
}

/** True when a moment in (lastSeen, now]. */
const during = (t: number, lastSeen: number, now: number): boolean => t > lastSeen && t <= now;

/**
 * What changed while away. `lastSeenMs` <= 0 (never seen) or a clock that went back gives no card. `tzOffsetMin` is the device's
 * (Date.getTimezoneOffset) so "a new day" matches the player's day.
 */
export function awaySummary(state: GameState, lastSeenMs: number, nowMs: number, tzOffsetMin = 0): AwaySummary {
  const gapMs = nowMs - lastSeenMs;
  const none: AwaySummary = { show: false, gapMs: Math.max(0, gapMs), lines: [], ready: [], note: null, were: [] };
  if (!AWAY_CARD_ENABLED || !(lastSeenMs > 0) || !(gapMs >= AWAY_MIN_GAP_MS)) return none;
  const t = state.tavern;
  const lines: AwayLine[] = [];

  const brews = t.brews.filter((b) => during(b.readyAt, lastSeenMs, nowMs));
  if (brews.length > 0) {
    const mugs = brews.length;
    lines.push({ kind: 'brewing', go: 'brewing', count: mugs, text: mugs === 1 ? `A barrel finished brewing: ${nameOf(brews[0]!.drink)} is ready to pour.` : `${mugs} barrels finished brewing and are ready to pour.` });
  }
  const cooks = t.cooks.filter((c) => during(c.readyAt, lastSeenMs, nowMs));
  if (cooks.length > 0) {
    const dishes = cooks.reduce((a, c) => a + c.qty + (c.bonus ?? 0), 0);
    lines.push({ kind: 'cooking', go: 'cooking', count: dishes, text: `The stove kept ${plural(dishes, 'dish', 'dishes')} warm for you.` });
  }
  // IDEAS B11: a met regular whose evening passed while away asked after you (one line, a notice: nothing was missed, nothing pays).
  const asked = askedAfterYou(state.player.seen, lastSeenMs, nowMs);
  if (asked) lines.push({ kind: 'regular', go: 'regular', count: 0, text: askedAfterYouLine(asked.regular.name, asked.weekday) });
  let ripe = 0;
  for (const r of state.rooms) for (const p of Object.values(r.plants ?? {})) if (during(p.readyAt, lastSeenMs, nowMs)) ripe++;
  if (ripe > 0) lines.push({ kind: 'farm', go: 'farm', count: ripe, text: `${plural(ripe, 'plant is', 'plants are')} ripe in the garden.` });
  // FH-C1: plants on your land ripen too (the land is where the first hour farms; the farm room keeps its own line until FH-C3).
  let landRipe = 0;
  for (const p of Object.values(state.realm?.plants ?? {})) if (during(p.readyAt, lastSeenMs, nowMs)) landRipe++;
  if (landRipe > 0) lines.push({ kind: 'land', go: 'land', count: landRipe, text: `${plural(landRipe, 'plant is', 'plants are')} ripe on your land.` });
  const trees = state.lakeside.trees.filter((tr) => tr.felledAt !== null && during(tr.felledAt + TREE_REGROW_MS, lastSeenMs, nowMs)).length;
  if (trees > 0) lines.push({ kind: 'lakeside', go: 'lakeside', count: trees, text: `${plural(trees, 'tree has', 'trees have')} grown back by the lake.` });

  const day = dayInfo(nowMs, tzOffsetMin).key;
  const newDay = dayInfo(lastSeenMs, tzOffsetMin).key !== day;
  if (newDay && commissionsOpen(t.renown)) lines.push({ kind: 'commissions', go: 'commissions', count: COMMISSION_SLOTS, text: 'Fresh requests are pinned to the commission board.' });
  if (weekIndexOf(nowMs) !== weekIndexOf(lastSeenMs)) {
    const now = activeCravings(t.renown, nowMs, state.player);
    if (now.length > 0) {
      const c = cravings(weekIndexOf(nowMs), state.player);
      lines.push({ kind: 'cravings', go: 'cravings', count: 0, text: `This week the town is craving ${nameOf(c.drink)} and ${c.taste ? `something ${c.taste}` : nameOf(c.dish)}.` });
    }
  }
  if (CLAW_ENABLED && newDay && t.claw && t.claw.freeDay !== '' && t.claw.freeDay < day && t.claw.freeUsed > 0) {
    lines.push({ kind: 'claw', go: 'claw', count: CLAW_FREE_PER_DAY, text: `Your ${CLAW_FREE_PER_DAY} free tries at the claw are back.` });
  }
  // RT6 TODAY LINE (mine): a new UTC day names its seam (RT3, mineSeam.ts) once the mine is open; a notice, nothing waits or expires.
  if (MINE_CAVES_ENABLED && state.player.level >= MINE_UNLOCK_LEVEL && utcDay(nowMs) !== utcDay(lastSeenMs)) {
    const line = seamLine(seamAt(nowMs));
    if (line) lines.push({ kind: 'mine', go: 'mine', count: 0, text: `${line} in the mine.` });
  }
  let back = 0;
  for (const e of state.ledger) if (e.reason === 'pickup' && e.note?.startsWith('expired') && during(e.at, lastSeenMs, nowMs)) back++;
  if (back > 0) lines.push({ kind: 'bag', go: 'bag', count: back, text: `${plural(back, 'thing you left lying around is', 'things you left lying around are')} safe in your bag.` });

  const capped = lines.slice(0, AWAY_MAX_LINES);
  const ready = readyThings(state, lastSeenMs, nowMs, tzOffsetMin);
  const note = NOTE_KINDS.map((k) => lines.find((l) => l.kind === k)?.text).find((x) => x !== undefined) ?? null;
  const were = gapMs >= HOMECOMING_LONG_MS ? whereYouWere(state, lastSeenMs) : [];
  return { show: capped.length > 0 || ready.length > 0 || gapMs >= HOMECOMING_NIGHT_MS, gapMs, lines: capped, ready, note, were };
}
