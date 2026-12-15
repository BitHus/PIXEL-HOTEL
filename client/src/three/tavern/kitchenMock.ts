// KITCHEN 15 DEC (artist, ROADMAP 'OWNER DECIDED 14 DEC' KITCHEN = option 2): the BOX MOCK layouts of the level 1 tavern (18 x 16
// cells: the 6 back rows + the 10 hall rows, the same cells as the live room with its annex above) and a path check on them. LOOK
// ONLY: no rule reads this, nothing moves, no save. kitchenMock3d.ts draws it behind the dev / local URL word ?kitmock=apart|compact.
// docs/PLAN-KITCHEN-15DEC.md has the write-up.
//
// Two maps per layout, one char per cell, row 0 = the top (back) row:
// - zones: ' ' no floor, '.' hall (guests), 's' staff strip of the hall, 'w' brewhouse, 'k' kitchen.
// - things: ' ' free, '=' bar, 'R' register, 'T' tap, 'B' brewing barrel, 'K' cask rack, 'S' stove, 'P' prep table, 'H' serving
//   hatch, 't' table, 'o' chair, 'A' pantry sacks, 'F' fireplace, '|' low rail, 'g' staff gate (walkable, staff only), doors on the floor cell they open from:
//   'D' front door, 'U' hotel room door, 'C' cellar door, 'G' garden door.
// `groups` joins zones into rooms: a wall stands on every edge between two groups and between floor and no floor, except where
// a gate or a door marker opens it.

export type MockId = 'apart' | 'compact';

export interface MockLayout {
  id: MockId;
  title: string;
  zones: readonly string[];
  things: readonly string[];
  /** Zone char -> room group (zones of one group have no wall between them). */
  groups: Readonly<Record<string, string>>;
  /** The goods flow shown as a raised chain: station chars in order, each with the zone it stands in ('*' = any). */
  flows: readonly { kind: 'cook' | 'brew'; steps: readonly (readonly [string, string])[] }[];
}

/** The centre (in cells, x = column + 0.5 ...) of every cell holding `ch` in zone `zone` ('*' = any), or null. Pure. */
export function centreOf(m: MockLayout, ch: string, zone: string): { x: number; z: number } | null {
  let sx = 0;
  let sz = 0;
  let n = 0;
  for (const p of cellsOf(m, ch)) {
    if (zone !== '*' && zoneAt(m, p.c, p.r) !== zone) continue;
    sx += p.c + 0.5;
    sz += p.r + 0.5;
    n++;
  }
  return n ? { x: sx / n, z: sz / n } : null;
}

export const MOCK_COLS = 18;
export const MOCK_ROWS = 16;

/** OPTION 2 (owner pick 14 Dec): brewhouse nook left (cellar door), kitchen room right (garden door), the bar free in the hall. */
export const APART: MockLayout = {
  id: 'apart',
  title: 'Option 2 apart: hall, brewhouse, kitchen',
  groups: { '.': 'hall', s: 'hall', w: 'brew', k: 'kitchen' },
  zones: [
    '          kkkkkkkk',
    'wwwww     kkkkkkkk',
    'wwwww     kkkkkkkk',
    'wwwww     kkkkkkkk',
    'wwwww     kkkkkkkk',
    'wwwww     kkkkkkkk',
    '...ssssssssss.....',
    '...ssssssssss.....',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
  ],
  // Flow, read right to left in the kitchen: garden door -> pantry A -> prep P -> stove S (hearth on the back wall) -> hatch H -> taps.
  // Brewhouse, top to bottom: sacks A -> barrel B -> cask rack K -> gate -> taps. Fireplace F on the west wall warms the hall, far from the kitchen fire.
  things: [
    '               GG ',
    'ABB        SSPP AA',
    '                  ',
    'C  KK             ',
    '                  ',
    '   gg     HHg     ',
    '  |          |    ',
    '  |          g    ',
    'U  |=R=TT====     ',
    'U                 ',
    '                  ',
    'F  oto  oto  oto  ',
    'F                 ',
    '   oto  oto  oto  ',
    '                  ',
    '        DD        ',
  ],
  flows: [
    { kind: 'cook', steps: [['A', 'k'], ['P', 'k'], ['S', 'k'], ['H', 'k'], ['T', '*']] },
    { kind: 'brew', steps: [['A', 'w'], ['B', 'w'], ['K', 'w'], ['T', '*']] },
  ],
};

/** OPTION 1 for comparison (compact): one wide back room, brewing left and cooking right, the bar along its mouth. */
export const COMPACT: MockLayout = {
  id: 'compact',
  title: 'Option 1 compact: one wide back room',
  // One room as today: the bar line is the only thing between hall and back (no wall).
  groups: { '.': 'hall', s: 'hall', w: 'hall', k: 'hall' },
  zones: [
    '   wwwwwkkkkkkk   ',
    '   wwwwwkkkkkkk   ',
    '   wwwwwkkkkkkk   ',
    '   wwwwwkkkkkkk   ',
    '   wwwwwkkkkkkk   ',
    '   wwwwwkkkkkkk   ',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
  ],
  things: [
    '        CC        ',
    '   ABB     SSPP   ',
    '    K         A   ',
    '             HH   ',
    '                  ',
    '   |=R=TT====g|   ',
    ' UU            GG ',
    '                  ',
    '                  ',
    '   oto  oto  oto  ',
    '                  ',
    '   oto  oto  oto  ',
    '                  ',
    '                  ',
    '                  ',
    '        DD        ',
  ],
  flows: [
    { kind: 'cook', steps: [['A', 'k'], ['P', 'k'], ['S', 'k'], ['H', 'k'], ['T', '*']] },
    { kind: 'brew', steps: [['A', 'w'], ['B', 'w'], ['K', 'w'], ['T', '*']] },
  ],
};

export const MOCKS: Record<MockId, MockLayout> = { apart: APART, compact: COMPACT };

/** The layout a URL word asks for: 'compact' -> option 1, any other present value -> option 2, null (no word) -> none. Pure. */
export function mockOf(word: string | null): MockLayout | null {
  if (word === null) return null;
  return word === 'compact' ? COMPACT : APART;
}

export interface Cell {
  c: number;
  r: number;
}

const DOORS = 'DUCG';
const BLOCKS = '=RTBKSPHto|AF';

export const zoneAt = (m: MockLayout, c: number, r: number): string => m.zones[r]?.[c] ?? ' ';
export const thingAt = (m: MockLayout, c: number, r: number): string => m.things[r]?.[c] ?? ' ';
const groupAt = (m: MockLayout, c: number, r: number): string | null => {
  const z = zoneAt(m, c, r);
  return z === ' ' ? null : (m.groups[z] ?? null);
};

/** True if a wall stands on the edge between cell (c, r) and its neighbour (c + dc, r + dr) (one of them a floor cell). Pure. */
export function wallBetween(m: MockLayout, c: number, r: number, dc: number, dr: number): boolean {
  const a = groupAt(m, c, r);
  const b = groupAt(m, c + dc, r + dr);
  if (a === b) return false;
  // A gate (and the serving hatch, a counter in the wall) opens the wall to the neighbouring group; a door opens the outer wall of its cell.
  if (a !== null && b !== null) return !(OPENERS.includes(thingAt(m, c, r)) || OPENERS.includes(thingAt(m, c + dc, r + dr)));
  return !DOORS.includes(a !== null ? thingAt(m, c, r) : thingAt(m, c + dc, r + dr));
}

/** The thing chars that open a wall between two groups. */
const OPENERS = 'gH';

/** Who walks: the player as staff (everywhere there is floor and nothing stands) or a guest (the hall only, never a gate). */
export type Walker = 'staff' | 'guest';

export function walkable(m: MockLayout, who: Walker, c: number, r: number): boolean {
  const z = zoneAt(m, c, r);
  const t = thingAt(m, c, r);
  if (z === ' ' || BLOCKS.includes(t)) return false;
  if (who === 'guest') return z === '.' && t !== 'g';
  return true;
}

const STEPS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Shortest 4-way walk from `from` to any of `to` (walls on edges count), as the list of cells, or null. Pure. */
export function mockPath(m: MockLayout, who: Walker, from: Cell, to: readonly Cell[]): Cell[] | null {
  const key = (c: number, r: number): number => r * MOCK_COLS + c;
  const goal = new Set(to.map((p) => key(p.c, p.r)));
  if (!walkable(m, who, from.c, from.r)) return null;
  const prev = new Map<number, number>([[key(from.c, from.r), -1]]);
  const queue: number[] = [key(from.c, from.r)];
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i]!;
    const c = k % MOCK_COLS;
    const r = (k - c) / MOCK_COLS;
    if (goal.has(k)) {
      const out: Cell[] = [];
      for (let p = k; p !== -1; p = prev.get(p)!) out.unshift({ c: p % MOCK_COLS, r: Math.floor(p / MOCK_COLS) });
      return out;
    }
    for (const [dc, dr] of STEPS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= MOCK_COLS || nr >= MOCK_ROWS || prev.has(key(nc, nr))) continue;
      if (!walkable(m, who, nc, nr) || wallBetween(m, c, r, dc, dr)) continue;
      prev.set(key(nc, nr), k);
      queue.push(key(nc, nr));
    }
  }
  return null;
}

/** Every cell holding one of these thing chars. Pure. */
export function cellsOf(m: MockLayout, chars: string): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < MOCK_ROWS; r++) for (let c = 0; c < MOCK_COLS; c++) if (chars.includes(thingAt(m, c, r))) out.push({ c, r });
  return out;
}

/** The walkable cells beside (4-way, no wall between) any cell holding one of `chars`: where a walker stands to use it. Pure. */
export function besideOf(m: MockLayout, who: Walker, chars: string): Cell[] {
  const out: Cell[] = [];
  const seen = new Set<number>();
  for (const p of cellsOf(m, chars)) for (const [dc, dr] of STEPS) {
    const c = p.c + dc;
    const r = p.r + dr;
    if (!walkable(m, who, c, r) || wallBetween(m, p.c, p.r, dc, dr) || seen.has(r * MOCK_COLS + c)) continue;
    seen.add(r * MOCK_COLS + c);
    out.push({ c, r });
  }
  return out;
}

export type RouteKind = 'guest' | 'serve' | 'brew' | 'cook' | 'doors';

export interface MockRoute {
  kind: RouteKind;
  label: string;
  /** null = no way (a bug in the layout). */
  cells: Cell[] | null;
}

/** The routes the mock proves: a guest to a table, the player in and behind the bar, and every working trip from the taps. Pure. */
export function mockRoutes(m: MockLayout): MockRoute[] {
  const door = cellsOf(m, 'D');
  // The staff side of the taps: the row behind (above) them.
  const tap = besideOf(m, 'staff', 'T').filter((p) => p.r < (cellsOf(m, 'T')[0]?.r ?? 0));
  const from = (cells: Cell[]): Cell => cells[0] ?? { c: -1, r: -1 };
  const tapSpot = from(tap);
  const tables = cellsOf(m, 't');
  const farTable = tables.reduce((a, b) => (Math.abs(b.c - tapSpot.c) + Math.abs(b.r - tapSpot.r) > Math.abs(a.c - tapSpot.c) + Math.abs(a.r - tapSpot.r) ? b : a), tables[0]!);
  const tableSide = (t: Cell): Cell[] => [{ c: t.c, r: t.r - 1 }, { c: t.c, r: t.r + 1 }].filter((p) => walkable(m, 'guest', p.c, p.r));
  return [
    { kind: 'guest', label: 'guest: front door -> far table', cells: mockPath(m, 'guest', from(door), tableSide(farTable)) },
    { kind: 'serve', label: 'you: front door -> behind the taps', cells: mockPath(m, 'staff', from(door), tap) },
    { kind: 'serve', label: 'you: taps -> far table (serve)', cells: mockPath(m, 'staff', tapSpot, tableSide(farTable)) },
    { kind: 'brew', label: 'you: taps -> brewing barrel', cells: mockPath(m, 'staff', tapSpot, besideOf(m, 'staff', 'B')) },
    { kind: 'cook', label: 'you: taps -> serving hatch', cells: mockPath(m, 'staff', tapSpot, besideOf(m, 'staff', 'H').filter((p) => zoneAt(m, p.c, p.r) !== 'k' || m.groups.k === m.groups['.'])) },
    { kind: 'cook', label: 'you: taps -> stove', cells: mockPath(m, 'staff', tapSpot, besideOf(m, 'staff', 'S')) },
    { kind: 'cook', label: 'you: stove -> serving hatch', cells: mockPath(m, 'staff', from(besideOf(m, 'staff', 'S')), besideOf(m, 'staff', 'H')) },
    { kind: 'brew', label: 'you: brewing barrel -> taps', cells: mockPath(m, 'staff', from(besideOf(m, 'staff', 'B')), tap) },
    { kind: 'doors', label: 'you: taps -> cellar door', cells: mockPath(m, 'staff', tapSpot, cellsOf(m, 'C')) },
    { kind: 'doors', label: 'you: taps -> garden door', cells: mockPath(m, 'staff', tapSpot, cellsOf(m, 'G')) },
  ];
}

/** True if a guest can reach none of the staff stations (stove, barrel, taps from behind). Pure. */
export function guestsKeptOut(m: MockLayout): boolean {
  const door = cellsOf(m, 'D')[0];
  if (!door) return false;
  return ['S', 'B', 'H'].every((ch) => mockPath(m, 'guest', door, besideOf(m, 'staff', ch)) === null);
}
