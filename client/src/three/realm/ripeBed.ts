import { feetCell, inRealmReach, isFoodSeed, isRipe, realmKey, type GameAPI, type Plant, type RealmBody, type RealmCell, type SeedId } from '@pixel-hotel/shared';

type Plants = Readonly<Record<string, Plant>>;
const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Freeze a connected patch at the first pick. Never cross an immature crop, splice, change of level or empty cell. */
export function ripeBed(plants: Plants, start: RealmCell, body: RealmBody, at: number, bonus: number) {
  const feet = feetCell(body);
  const seed = plants[realmKey(start)]?.seed;
  if (!seed || !isFoodSeed(seed)) return null;
  const matches = (plant: Plant | undefined, now: number): plant is Plant =>
    !!plant && plant.seed === seed && !plant.with && isRipe(plant, now);
  const todo: RealmCell[] = [start];
  const seen = new Set<string>();
  const row: { cell: RealmCell; plantedAt: number }[] = [];
  for (const cell of todo) {
    const key = realmKey(cell);
    if (seen.has(key)) continue;
    seen.add(key);
    const plant = plants[key];
    if (!matches(plant, at) || !inRealmReach(feet, cell, bonus)) continue;
    row.push({ cell, plantedAt: plant.plantedAt });
    for (const [dx, dz] of neighbours) todo.push({ x: cell.x + dx, y: cell.y, z: cell.z + dz });
  }
  if (!row.length) return null;
  return {
    x: body.x, z: body.z,
    seed,
    cells: row.map(r => r.cell),
    matchesPick: (cell: RealmCell, p: Plant) =>
      p.seed === seed && !p.with && row.some(r => realmKey(r.cell) === realmKey(cell) && r.plantedAt === p.plantedAt),
    contains: (cell: RealmCell) => row.some(r => realmKey(r.cell) === realmKey(cell)),
    next(current: Plants, from: RealmBody, now: number, reach: number): RealmCell | null {
      const f = feetCell(from);
      for (const { cell, plantedAt } of row) {
        const p = current[realmKey(cell)];
        if (matches(p, now) && p.plantedAt === plantedAt && inRealmReach(f, cell, reach)) return cell;
      }
      return null;
    },
  };
}

export type Replant = { seed: SeedId; cells: readonly RealmCell[] };

/** Match harvest order. A blocked spot does not use up a seed. */
export function replantTargets(plan: Replant, stock: number, empty: (cell: RealmCell) => boolean) {
  const cells: RealmCell[] = [];
  for (const cell of plan.cells) {
    if (cells.length >= stock) break;
    if (empty(cell)) cells.push(cell);
  }
  return cells;
}

/** Leave time to walk over loose seeds. A new task or leaving the patch ends the offer. */
export function nearBed(plan: Replant, body: RealmBody, bonus: number): boolean {
  const feet = feetCell(body);
  return plan.cells.some(cell => inRealmReach(feet, cell, bonus));
}

/** Only offer the original bed when every host was actually harvested. */
export function trackBed() {
  let bed: ReturnType<typeof ripeBed> = null;
  const picked = new Set<string>();
  return (plants: Plants, cell: RealmCell, body: RealmBody, at: number, bonus: number): Replant | null => {
    const key = realmKey(cell);
    const plant = plants[key];
    if (!plant || !bed?.matchesPick(cell, plant) || picked.has(key)) {
      bed = ripeBed(plants, cell, body, at, bonus);
      picked.clear();
    }
    if (!bed) return null;
    picked.add(key);
    if (picked.size !== bed.cells.length) return null;
    const { seed, cells } = bed;
    bed = null;
    return { seed, cells };
  };
}

/** Count successful plants, so a blocked host leaves its seed for the next one.
 * Recheck on arrival because realmPlant splices an occupied host. */
export async function replantBed(plan: Replant & { count: number }, h: {
  api: Pick<GameAPI, 'realmPlant'>;
  current(): boolean;
  walk(to: RealmCell): Promise<boolean>;
  empty(cell: RealmCell): boolean;
  planted(cell: RealmCell): Promise<void>;
  refused(problem: string): void;
  partial(done: number): void;
}) {
  let done = 0;
  for (const cell of plan.cells) {
    if (!h.current() || done >= plan.count) return;
    if (!h.empty(cell)) continue;
    if (!(await h.walk({ ...cell, y: cell.y + 1 }))) continue;
    if (!h.current()) return;
    if (!h.empty(cell)) continue;
    const result = await h.api.realmPlant(cell, plan.seed, false);
    if (result.kind === 'refused') return h.refused(result.problem);
    if (result.kind !== 'planted') return;
    done++;
    await h.planted(cell);
  }
  if (done < plan.count && h.current()) h.partial(done);
}
