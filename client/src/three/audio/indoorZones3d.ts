// PURE (indoorZones3d.test.ts): D19 INDOOR ZONE BEDS (research 15 Dec item 9). The tavern is heard per ZONE: the hall (today's bed:
// murmur, hearth, chatter), the kitchen (sizzle + pot burble while cooking, ember ticks when idle; the hall murmur half as loud) and the
// brewhouse (bubble while brewing, drips and slow wood creaks; the murmur further away). Same pattern as the land's area sound
// (soundZone3d.ts): a zone is DATA (INDOOR_BEDS), the zone under the avatar is held by ZoneHold before it changes, the bed crossfades
// 0.8 s (audio/ambienceBed.ts) because only the murmur's crowd level and the one-shot set change. No new audio nodes.
// HOOK for the kitchen build: audio3d.setIndoorSource(() => indoorZoneAt(rects, cellX, cellY)) with the zone rectangles of the room;
// no source (today) = null = the hall, exactly as before.
import type { AmbientCue } from './ambience3d.ts';

export type IndoorZone = 'hall' | 'kitchen' | 'brewhouse';

export interface IndoorBed {
  /** The hall murmur's crowd level is multiplied by this here (1 = the hall). */
  crowdScale: number;
  /** One-shots while the zone's station works (kitchen: a stove cooks; brewhouse: a barrel brews). */
  busy: readonly AmbientCue[];
  /** One-shots while it is idle. */
  idle: readonly AmbientCue[];
}

/** The hall keeps today's cue set (ambience3d cuesFor); its lists here are not read. */
export const INDOOR_BEDS: Record<IndoorZone, IndoorBed> = {
  hall: { crowdScale: 1, busy: [], idle: [] },
  kitchen: { crowdScale: 0.5, busy: ['sizzle', 'pot', 'crackle'], idle: ['embers'] },
  brewhouse: { crowdScale: 0.4, busy: ['bubble', 'drip', 'woodcreak'], idle: ['drip', 'woodcreak'] },
};

/** A zone rectangle in room cells, x0 / y0 inclusive, x1 / y1 exclusive. */
export interface IndoorRect {
  zone: IndoorZone;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The zone at cell (x, y): the first rectangle that holds it, else null (= the hall). Fractional cells count by their cell. */
export function indoorZoneAt(rects: readonly IndoorRect[], x: number, y: number): IndoorZone | null {
  for (const r of rects) if (x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) return r.zone;
  return null;
}

/** The one-shots of a kitchen or brewhouse zone now. */
export function indoorCues(zone: Exclude<IndoorZone, 'hall'>, kitchen: { cooking: boolean; brewing: boolean } | undefined): AmbientCue[] {
  const bed = INDOOR_BEDS[zone];
  const busy = zone === 'kitchen' ? !!kitchen?.cooking : !!kitchen?.brewing;
  return [...(busy ? bed.busy : bed.idle)];
}

/** The murmur's crowd level in a zone (null = the hall). */
export function zoneCrowd(zone: IndoorZone | null, crowd: number): number {
  return crowd * (zone ? INDOOR_BEDS[zone].crowdScale : 1);
}
