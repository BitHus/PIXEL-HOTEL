// BIG-ALL-6 EVENT PRIZES ON TOP (owner 18 Dec): while an event runs, what you can win and what the tickets buy come FIRST where you look
// (the event card, the Catalog hub's event tile, the Menu). One calm line per event: days left (no clock, nothing expires), tickets in the
// bag and how many stall pieces they reach now. Pure words + a tiny cache the event card fills and the Catalog hub reads (no import cycle:
// game/midwinter3d.ts writes, game/catalog3d.ts reads).

const DAY_MS = 86_400_000;

/** Whole days left in an event window that ends at endMs (first ms after it); 1 on the last day, 0 once ended. */
export function eventDaysLeft(endMs: number, nowMs: number): number {
  if (nowMs >= endMs) return 0;
  return Math.max(1, Math.ceil((endMs - nowMs) / DAY_MS));
}

export interface EventTopInput {
  open: boolean;
  endMs: number;
  /** Tickets in the bag now. */
  tickets: number;
  /** Stall rows: price and copies left. */
  rows: readonly { price: number; left: number }[];
  /** False = the event is over and only its stall still trades (endMs = the stall's end). */
  earning?: boolean;
}

/** Stall pieces the tickets in the bag can buy right now (each row once, rows still in stock). */
export function eventPiecesInReach(tickets: number, rows: EventTopInput['rows']): number {
  return rows.filter((r) => r.left > 0 && r.price <= tickets).length;
}

/** The one top line ('' when the event is not running): "12 days left. 34 tickets: 2 pieces in reach." */
export function eventTopLine(v: EventTopInput, nowMs: number): string {
  if (!v.open) return '';
  const days = eventDaysLeft(v.endMs, nowMs);
  if (days === 0) return '';
  const over = v.earning === false;
  const dayWord = over ? (days === 1 ? 'Last day of the stall.' : `Stall open ${days} more days.`) : days === 1 ? 'Last day.' : `${days} days left.`;
  const t = `${v.tickets} ${v.tickets === 1 ? 'ticket' : 'tickets'}`;
  const inStock = v.rows.some((r) => r.left > 0);
  if (!inStock) return `${dayWord} ${t}: you have every stall piece.`;
  const n = eventPiecesInReach(v.tickets, v.rows);
  const reach = n === 0 ? (over ? 'not enough for a piece' : 'serve guests to earn more') : `${n} ${n === 1 ? 'piece' : 'pieces'} in reach`;
  return `${dayWord} ${t}: ${reach}.`;
}

const lines = new Map<string, string>();
/** The event card stores its latest top line (event id -> line; '' clears it). */
export function setEventTopLine(id: string, line: string): void {
  if (line) lines.set(id, line);
  else lines.delete(id);
}
/** The latest top line of an event, or undefined before the card has looked. */
export function eventTopLineFor(id: string): string | undefined {
  return lines.get(id);
}
