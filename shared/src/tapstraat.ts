// W1b TAPSTRAAT + TAPPOORT (vault 02 Spelwereld 'Grote wereld' 1, 'De Tapstraat, de doorgaande weg'; dev word ?world=big only): Tap lane
// runs on past your tavern's door to the east wall, under the TAPPOORT (the Watch house turned gatehouse: the road passes under its south
// rows) and out along road 'tap' (stalls.json town.roads, townRoads.ts) to the land bridge with its closed gate. Data: stalls.json
// square.town.tapstraat. Nothing changes for a normal visit: every helper here is only called with the big world on.
// W1c: the street line the tavern's walkers follow (looks only, client square/tavernWalk3d.ts): town walkers come down the street from
// the fountain ring, gate walkers in from the road's end through the Tappoort. Pure: no time, no rng.
import stallData from '../data/stalls.json';
import { BUILD_CELL } from './config.ts';
import type { TownBuilding, TownProp } from './square.ts';
import { townRoad } from './townRoads.ts';
import type { Point } from './types.ts';

export interface TapstraatData {
  /** The outside road (townRoads.ts id). */
  road: string;
  /** The house the road passes under (TOWN.buildings name). */
  gateHouse: string;
  /** The rows of that house the road takes (first, last): the house keeps the rows above them. */
  gateRows: [number, number];
  /** The town part of the street, fountain ring first, east wall last (cells, x east, z south). */
  street: [number, number][];
  /** Index into street: the point in front of your tavern's door. */
  doorAt: number;
  /** Street props in the way that move aside (big world only). */
  moveProps: { col: number; row: number; toCol: number; toRow: number }[];
}

const raw = (stallData as unknown as { square: { town: { tapstraat?: TapstraatData } } }).square.town.tapstraat;
if (!raw) throw new Error('stalls.json square.town.tapstraat is missing');
export const TAPSTRAAT: Readonly<TapstraatData> = raw;

const houseId = (w: number, d: number): string => `town_h_${w}x${d}`;

/** The cells under the Tappoort the road passes through: cols of the gate house, rows gateRows. Null = no such house. */
export function tapGatePassage(buildings: readonly TownBuilding[]): { c0: number; c1: number; r0: number; r1: number } | null {
  const b = buildings.find((x) => x.name === TAPSTRAAT.gateHouse);
  if (!b) return null;
  return { c0: b.col, c1: b.col + b.w - 1, r0: TAPSTRAAT.gateRows[0], r1: TAPSTRAAT.gateRows[1] };
}

/** The big world's houses: the gate house keeps only the rows north of the passage (its type follows the new size). */
export function tapBuildings(buildings: readonly TownBuilding[]): TownBuilding[] {
  return buildings.map((b) => {
    if (b.name !== TAPSTRAAT.gateHouse) return b;
    const d = Math.max(1, TAPSTRAAT.gateRows[0] - b.row);
    return { ...b, d, typeId: houseId(b.w, d) };
  });
}

/** The big world's street props: the ones on the street moved aside. */
export function tapProps(props: readonly TownProp[]): TownProp[] {
  return props.map((p) => {
    const m = TAPSTRAAT.moveProps.find((x) => x.col === p.col && x.row === p.row);
    return m ? { ...p, col: m.toCol, row: m.toRow } : p;
  });
}

const px = ([x, z]: readonly [number, number]): Point => ({ x: x * BUILD_CELL, y: z * BUILD_CELL });

/** W1c: the street from the fountain ring down to the point in front of your door (px). */
export function tapStreetToDoor(): Point[] {
  return TAPSTRAAT.street.slice(0, TAPSTRAAT.doorAt + 1).map(px);
}

/** W1c: from the end of the outside road (the land bridge) in, under the Tappoort and up the street to the point in front of your door (px). */
export function tapGateToDoor(): Point[] {
  const road = townRoad(TAPSTRAAT.road);
  const out = road ? [...road.pts].reverse().map(px) : [];
  const inner = TAPSTRAAT.street.slice(TAPSTRAAT.doorAt).reverse().map(px);
  return [...out, ...inner];
}
