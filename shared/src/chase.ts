// RB10 CHASE ONE THING (docs/RESEARCH-COLLECT-20DEC.md step 1, a small form of the old PW11 pinned wish): from a Book card the player
// picks ONE thing to chase (anything a recipe makes: a jewel, the Sevenfold, a setting, a crafted piece). The Book card then shows
// have / need for each part, and when a part comes in ONE short line says so ("Crystal 14 of 24"), at most once a CHASE_LINE_GAP_MS.
// No reward, no timer, no HUD element: the choice is device data (client), these are the pure rules. Pure: time comes in as `now`.
import { CHASE_LINE_GAP_MS } from './config/jewels.ts';
import { RECIPES, type Recipe } from './crafting.ts';
import { SEVENFOLD_SETTINGS } from './jewels.ts';
import { getFurnitureType } from './furniture.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import type { MaterialId } from './types.ts';

/** One part of a chase: what the bag has (capped at nothing) and what the thing takes. `or` = another item that counts for it too. */
export interface ChasePart {
  id: string;
  have: number;
  need: number;
  or?: string;
}

/** What the chase line remembers: the counts last said (or first seen) and when a line was last said. */
export interface ChaseMemo {
  id: string;
  at: number;
  have: Record<string, number>;
}

type Bag = Readonly<Partial<Record<MaterialId, number>>>;

/** The recipes that make `id`, in data order (the Sevenfold has two: Hearthstar first, Moonwell second). */
function recipesFor(id: string): Recipe[] {
  return RECIPES.filter((r) => r.makes === id);
}

/** True when the Book may offer "Chase this" for `id`: a recipe makes it. */
export function isChaseable(id: string): boolean {
  return recipesFor(id).length > 0;
}

/** The name of a part or a chased thing (material, block or furniture), '???' for an unknown id. */
export function chaseName(id: string): string {
  if (isMaterialId(id)) return getMaterialType(id).name;
  try {
    return getFurnitureType(id).name;
  } catch {
    return '???';
  }
}

/**
 * The parts of `id` against the bag, or null when nothing makes it. Two recipes that differ in ONE input (the Sevenfold's Hearthstar or
 * Moonwell) become one part with `or` (both count). A Sevenfold setting the bag does not hold yet is opened up into its own inputs, so the
 * player sees the jewels and the mine part it takes; inputs that appear twice are added together.
 */
export function chaseParts(id: string, bag: Bag): ChasePart[] | null {
  const [first, second] = recipesFor(id);
  if (!first) return null;
  const inputs = first.inputs as Record<string, number>;
  const or: Record<string, string> = {};
  if (second) {
    const b = second.inputs as Record<string, number>;
    const onlyA = Object.keys(inputs).filter((k) => !(k in b));
    const onlyB = Object.keys(b).filter((k) => !(k in inputs));
    if (onlyA.length === 1 && onlyB.length === 1 && inputs[onlyA[0]!] === b[onlyB[0]!]) or[onlyA[0]!] = onlyB[0]!;
  }
  const count = (k: string): number => Math.max(0, Math.floor(bag[k as MaterialId] ?? 0));
  const need: Record<string, number> = {};
  const order: string[] = [];
  const add = (k: string, n: number): void => {
    if (!(k in need)) order.push(k);
    need[k] = (need[k] ?? 0) + n;
  };
  for (const [k, n] of Object.entries(inputs)) {
    const setting = (SEVENFOLD_SETTINGS as readonly string[]).includes(k) ? recipesFor(k)[0] : undefined;
    const missing = n - count(k);
    if (setting && missing > 0) {
      // Part held, part opened up: the held settings stay a part of their own, the missing ones show what they take.
      if (count(k) > 0) add(k, count(k));
      for (const [kk, nn] of Object.entries(setting.inputs as Record<string, number>)) add(kk, nn * missing);
    } else add(k, n);
  }
  return order.map((k) => {
    const alt = or[k];
    const have = Math.min(need[k]!, count(k) + (alt ? count(alt) : 0));
    return { id: k, have, need: need[k]!, ...(alt ? { or: alt } : {}) };
  });
}

/** True when every part is in (the bench can set it now). */
export function chaseDone(parts: readonly ChasePart[]): boolean {
  return parts.every((p) => p.have >= p.need);
}

/** "3 of 5 parts in": the Book card's one status line for the chased thing. */
export function chaseStatus(parts: readonly ChasePart[]): string {
  return chaseDone(parts) ? 'Chasing: all parts in' : `Chasing: ${parts.filter((p) => p.have >= p.need).length} of ${parts.length} parts in`;
}

/** One have / need row ("Crystal 14 / 24", "Hearthstar or Moonwell 0 / 1"). */
export function chasePartLine(p: ChasePart): string {
  return `${chaseName(p.id)}${p.or ? ` or ${chaseName(p.or)}` : ''} ${p.have} / ${p.need}`;
}

/**
 * The chase line after a bag change, and the memo to keep. The first look only remembers (no line). A part that went UP since the last
 * line is said when CHASE_LINE_GAP_MS has passed since the last one ("Crystal 14 of 24", the first part that rose, at its newest count;
 * all parts in = "<Thing>: every part is in. Off to the bench!"); inside the gap nothing is said and the memo stays, so the gain waits
 * (`waitMs` = when to look again). A part that went down (spent) is remembered lower, so earning it back counts again.
 */
export function chaseLine(memo: ChaseMemo | null, id: string, parts: readonly ChasePart[], now: number): { line: string | null; memo: ChaseMemo; waitMs: number } {
  const have = Object.fromEntries(parts.map((p) => [p.id, p.have]));
  if (!memo || memo.id !== id) return { line: null, memo: { id, at: -Infinity, have }, waitMs: 0 };
  const rose = parts.filter((p) => p.have > (memo.have[p.id] ?? 0) && (memo.have[p.id] ?? 0) < p.need);
  if (rose.length === 0) {
    const low: Record<string, number> = {};
    for (const p of parts) low[p.id] = Math.min(p.have, memo.have[p.id] ?? p.have);
    return { line: null, memo: { ...memo, have: low }, waitMs: 0 };
  }
  const wait = memo.at + CHASE_LINE_GAP_MS - now;
  if (wait > 0) return { line: null, memo, waitMs: wait };
  // A part rose from below its need, so the memo was not done: all in now = the moment the last part came in.
  const p = rose[0]!;
  const line = chaseDone(parts) ? `${chaseName(id)}: every part is in. Off to the bench!` : `${chaseName(p.id)} ${p.have} of ${p.need}`;
  return { line, memo: { id, at: now, have }, waitMs: 0 };
}
