// THE WAY IN WORDS (town list + guide lines, 22 Dec; vault 'De weg vinden' actions 1 and 4): where a place of the town is, said with things you
// SEE there ("Past the fountain, the green arched sign"). Only true words: they are worked out from the town's own cells (shared townMap)
// and from where the player stands, never left or right (the camera turns). A stall is named by its hanging SIGN, not its awning: in a snowy
// festival the awnings are white, and three stalls have a wooden, slate or boat roof. Pure: no DOM, no time.
import { townExits, townMap, type StallId, type TownExitView, type TownPin } from '@pixel-hotel/shared';

/** A spot in cells. */
export interface Cell {
  col: number;
  row: number;
}

/** Each stall's sign: the colour and the shape of its plain board (stallEmblems.ts `shape`; the test keeps the two together). */
export const SIGN_WORDS: Readonly<Record<StallId, string>> = {
  seed_barrow: 'green arched sign',
  plank_peg: 'red round sign',
  hoop_stave: 'orange round sign',
  chip_chisel: 'grey square sign',
  loose_thread: 'purple square sign',
  square_anvil: 'blue pointed sign',
  odd_shelf: 'light blue arched sign',
  parcel_counter: 'yellow pointed sign',
  hook_kettle: 'blue round sign',
  tinker_rack: 'orange arched sign',
  bolt_bobbin: 'pink square sign',
};

/** This near (cells) a place is in view: no landmark needed. */
export const WAY_CLOSE = 6;
/** A landmark this near a place (cells) may name it: 'By the notice board'. */
export const WAY_BY = 6;
/** The canal's water this near a stall (cells). */
const CANAL_BY = 5;
/** A straight line this near the fountain's middle leads past it (its stone ring is 3 cells wide, the plaza 7). */
const PAST = 5;

const dist = (a: Cell, b: Cell): number => Math.hypot(a.col - b.col, a.row - b.row);

/** The nearest point of the line a-b to p: its distance and how far along the line it lies (0 = a, 1 = b, not clamped). */
function onLine(a: Cell, b: Cell, p: Cell): { d: number; t: number } {
  const dx = b.col - a.col;
  const dy = b.row - a.row;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? ((p.col - a.col) * dx + (p.row - a.row) * dy) / len : 0;
  const k = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(a.col + dx * k - p.col, a.row + dy * k - p.row), t };
}

let memo: { fountain: Cell; canal: Cell[]; canalHalf: number; marks: { id: string; word: string; at: Cell }[] } | null = null;
function town(): NonNullable<typeof memo> {
  if (memo) return memo;
  const v = townMap();
  const pin = (id: string): Cell => v.pins.find((p) => p.id === id) ?? { col: Number.NaN, row: Number.NaN };
  memo = {
    fountain: pin('fountain'),
    canal: (v.canal?.pts ?? []).map(([col, row]) => ({ col, row })),
    canalHalf: (v.canal?.w ?? 0) / 2,
    marks: [
      { id: 'board', word: 'the notice board', at: pin('board') },
      { id: 'hotel', word: 'the Grand Hotel', at: pin('hotel') },
      { id: 'tavern', word: 'your tavern', at: pin('tavern') },
    ],
  };
  return memo;
}

function canalNear(p: Cell): boolean {
  const { canal, canalHalf } = town();
  for (let i = 0; i + 1 < canal.length; i++) if (onLine(canal[i]!, canal[i + 1]!, p).d - canalHalf <= CANAL_BY) return true;
  return false;
}

/** True when the way from `from` to `to` leads past the fountain: it stands between the two, and neither is at its rim. */
export function pastFountain(from: Cell, to: Cell): boolean {
  const f = town().fountain;
  const l = onLine(from, to, f);
  return l.t > 0 && l.t < 1 && l.d <= PAST && dist(from, f) > PAST && dist(to, f) > PAST;
}

/** Where a spot of the town is, seen from `from`: 'Past the fountain', 'By the canal', ... `self` = a landmark never names itself. */
export function whereWords(from: Cell, to: Cell, self = ''): string {
  if (dist(from, to) <= WAY_CLOSE) return 'Close by';
  if (pastFountain(from, to)) return 'Past the fountain';
  const by = self === '' ? town().marks.map((m) => ({ m, d: dist(m.at, to) })).filter((x) => x.d <= WAY_BY).sort((a, b) => a.d - b.d)[0] : undefined;
  if (by) return `By ${by.m.word}`;
  if (self === '' && canalNear(to)) return 'By the canal';
  const f = town().fountain;
  const same = (from.col - f.col) * (to.col - f.col) + (from.row - f.row) * (to.row - f.row) > 0;
  return same ? 'On this side of the fountain' : 'Around the fountain';
}

/** The way to a pin in words, a landmark first and then what to look for. */
export function pinWay(from: Cell, p: Pick<TownPin, 'id' | 'kind' | 'col' | 'row' | 'stall'>): string {
  if (p.kind === 'fountain') return 'In the middle of town';
  const where = whereWords(from, p, p.kind === 'stall' || p.kind === 'event' ? '' : p.id);
  if (p.kind === 'stall' && p.stall) return `${where}, the ${SIGN_WORDS[p.stall]}`;
  if (p.kind === 'tavern') return `${where}, the lit door`;
  if (p.kind === 'hotel' || p.kind === 'board') return `${where}, beside the castle gate`;
  return where;
}

/** The way to an open exit in words: the west road crosses the stone bridge (from the town's side of the canal). */
export function exitWay(from: Cell, e: Pick<TownExitView, 'id' | 'col' | 'row'>): string {
  if (e.id === 'west' && from.col > WAY_CLOSE + 2) return 'Over the stone bridge';
  if (e.id === 'south') return `${whereWords(from, e, e.id)}, the arch in the wall`;
  return whereWords(from, e, e.id);
}

/** A row of the town list: a pin or an open way out. */
export type TownRow = { kind: 'pin'; pin: TownPin; way: string } | { kind: 'exit'; exit: TownExitView; way: string };

/** Every place the board can walk you to, in reading order: the doors, the festival's stall, the stalls, the other pins, the open ways out
 *  (one named like a pin is that pin's row already; a road for later cannot be walked, so it has no row). */
export function townRows(from: Cell, pins: readonly TownPin[], exits: readonly TownExitView[] = townExits()): TownRow[] {
  const rank: Record<TownPin['kind'], number> = { tavern: 0, hotel: 1, chest: 2, event: 3, stall: 4, board: 5, fountain: 6 };
  const names = new Set(pins.map((p) => p.name));
  return [
    ...pins.map((p, i) => ({ p, i })).sort((a, b) => rank[a.p.kind] - rank[b.p.kind] || a.i - b.i).map(({ p }): TownRow => ({ kind: 'pin', pin: p, way: pinWay(from, p) })),
    ...exits.filter((e) => e.open && !names.has(e.label)).map((e): TownRow => ({ kind: 'exit', exit: e, way: exitWay(from, e) })),
  ];
}

// ---- The guide card on the square ----

export interface WayLine {
  text: string;
  hint: string;
}

/** The guide's travel line with its landmark, while it is true. It starts true or not as you step onto the square and once you are past the
 *  fountain the plain line stays (no flicker at the rim). The same input gives the same object, so the card redraws only on a real change. */
export function createGuideWay(): (line: WayLine | null, pin: string | null, onSquare: boolean, me: Cell) => WayLine | null {
  let past = true;
  let base: WayLine | null = null;
  let told: WayLine | null = null;
  return (line, pin, onSquare, me) => {
    if (!onSquare) past = true;
    if (!onSquare || !line || pin !== 'tavern') return line;
    if (past) past = pastFountain(me, town().marks.find((m) => m.id === 'tavern')!.at);
    if (!past) return line;
    if (base !== line || !told) {
      base = line;
      told = { ...line, text: "Past the fountain: your tavern's lit door" };
    }
    return told;
  };
}
