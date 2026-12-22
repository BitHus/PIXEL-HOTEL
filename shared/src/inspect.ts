// INSPECT CARD (C1 "Lantern Glass"): the pure builder behind the small info card. Given a thing the player tapped (a piece, a block, a plant,
// a seat, a guest, a drop, a door) it returns a title, a rank and at most INSPECT_MAX_LINES label/text lines, all from the existing data
// (furniture, blocks, crops, materials, comfort). Read-only; no clock inside (the plant's time left is passed in). A guest card shows only
// what they wait for and a mood in words: never `tolerance` or any hidden number.
import { getBlockType, type ToyUse } from './blockTypes.ts';
import { COMFORT_COSY, COMFORT_LOVELY } from './config/tavernDeep.ts';
import { getFurnitureType } from './furniture.ts';
import { goldPieceValue } from './goldFurni.ts';
import { cropOfSeed, getMaterialType, isMaterialId, isSeedId } from './materials.ts';
import { rankOf } from './ranks.ts';
import { comfortLine, isWorkingPiece } from './seatComfort.ts';
import type { FurnitureType, Rank, SeedId } from './types.ts';

/** Most lines on one card (PROPOSAL). */
export const INSPECT_MAX_LINES = 6;
/** Patience cut points as a share of the wait left: above `happy` = happy, above `restless` = restless, else about to leave (PROPOSAL). */
export const INSPECT_PATIENCE_CUTS = { happy: 0.6, restless: 0.25 } as const;

export type InspectThing =
  | { kind: 'item'; id: string; copies?: number }
  | { kind: 'block'; id: string; stack?: number; stackMax?: number }
  | { kind: 'plant'; seed: string; readyInMs: number; spliced?: string }
  | { kind: 'seat'; typeId: string; comfort: number }
  | { kind: 'guest'; order?: { item: string; price: number } | null; patienceFrac?: number; craved?: boolean; wish?: string }
  | { kind: 'door'; label: string; note?: string };

export interface InspectLine {
  label: string;
  text: string;
  tone?: 'good' | 'warn';
}

export interface InspectCard {
  title: string;
  rank?: Rank;
  /** An item id the full item card (ui/itemCard.ts) can open ("More"). */
  itemId?: string;
  lines: InspectLine[];
}

/** Optional "made from / found in" names for an item id (the client passes ui/itemLinks.ts). */
export interface InspectLinks {
  madeFrom(id: string): string[];
  foundIn(id: string): string[];
}

function furnitureOrNull(id: string): FurnitureType | null {
  try {
    return getFurnitureType(id);
  } catch {
    return null;
  }
}

/** Display name of any item id, or a tidied id. */
function nameOf(id: string): string {
  if (isMaterialId(id)) return getMaterialType(id).name;
  const f = furnitureOrNull(id);
  if (f) return f.name;
  try {
    return getBlockType(id).name;
  } catch {
    return id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  }
}

/** "1 min 20 s" style time left. */
export function timeLeftText(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 === 0 ? `${m} min` : `${m} min ${s % 60} s`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}

/** The patience of a guest in words. */
export function patienceWords(frac: number): { text: string; tone?: 'good' | 'warn' } {
  if (frac > INSPECT_PATIENCE_CUTS.happy) return { text: 'Happy to wait', tone: 'good' };
  if (frac > INSPECT_PATIENCE_CUTS.restless) return { text: 'Getting restless' };
  return { text: 'About to leave', tone: 'warn' };
}

function linkLines(id: string, links: InspectLinks | undefined, out: InspectLine[]): void {
  if (!links) return;
  const made = links.madeFrom(id);
  if (made.length > 0) out.push({ label: 'Made from', text: made.slice(0, 3).join(', ') + (made.length > 3 ? ` +${made.length - 3}` : '') });
  const found = links.foundIn(id);
  if (found.length > 0) out.push({ label: 'Found in', text: found.slice(0, 2).join(', ') + (found.length > 2 ? ` +${found.length - 2}` : '') });
}

function pieceUse(t: FurnitureType): string | null {
  if (t.cooks) return 'Cooks dishes from your crops';
  if (t.brews) return 'Brews drinks from your crops';
  if (t.taps) return 'Pours drinks for guests';
  if (t.casks) return 'Ripens drinks into vintage';
  if (t.till) return 'The till: guests pay here';
  if (t.foodCounter) return 'Stands on the bar: guests are served from it first';
  if (t.stash) return 'Holds plates ready to serve';
  if (t.preps) return 'Prep table: extra dishes beside a stove';
  if (t.servedFromBehind || t.barExtension || t.autotile === 'bar') return 'Bar: you serve from behind it';
  return null;
}

function itemCard(thing: Extract<InspectThing, { kind: 'item' }>, links?: InspectLinks): InspectCard {
  const { id } = thing;
  const lines: InspectLine[] = [];
  const t = furnitureOrNull(id);
  if (t) {
    const worth = goldPieceValue(id);
    if (worth > 0) lines.push({ label: 'Worth', text: `${worth} gold` });
    const use = pieceUse(t);
    if (use) lines.push({ label: 'Does', text: use });
    if (t.appeal > 0) lines.push({ label: 'Appeal', text: (thing.copies ?? 1) > 1 ? `${t.appeal} (more copies count less)` : `${t.appeal} for the tavern` });
    if (t.sittable && t.seats.length > 0) lines.push({ label: 'Seats', text: `${t.seats.length}` });
    if (isWorkingPiece(t)) lines.push({ label: 'Comfort', text: 'A working piece adds no seat comfort' });
    else if (t.appeal > 0) lines.push({ label: 'Comfort', text: 'Decor near a seat adds comfort' });
  } else if (isMaterialId(id)) {
    const m = getMaterialType(id);
    const kind: Record<string, string> = {
      material: 'A material', block: 'A block to place and punch out again', seed: 'A seed you plant', crop: 'A crop from the farm',
      food: 'A dish: serve it or eat it', drink: 'A drink for the taps', fish: 'A fish from the lake', thing: 'Something fished up',
    };
    lines.push({ label: 'It is', text: kind[m.group] ?? 'An item' });
    if (isSeedId(id)) {
      try {
        const c = cropOfSeed(id as SeedId);
        lines.push({ label: 'Grows', text: `${c.name} in ${c.growMinutes} min` });
      } catch {
        /* a block seed: no crop */
      }
    }
  }
  linkLines(id, links, lines);
  return { title: nameOf(id), rank: rankOf(id), itemId: id, lines: lines.slice(0, INSPECT_MAX_LINES) };
}

/** C3 TOY BLOCKS: the one line a toy block's card says. */
const TOY_LINES: Readonly<Record<ToyUse, string>> = {
  song: 'Plays a note when stepped on or punched; height and the block under it set the pitch',
  spring: 'Bounces you high; jump on it to go higher',
  bell: 'Rings; in the tavern the guest who waited longest feels seen',
  lantern: 'Glows and counts as decor',
  door: 'Tap to open or shut it; you walk through when it is open',
  ball: 'Tap to kick it; it rolls a few cells',
  campfire: 'Tap to sit by the fire',
};

/** The card for a tapped thing, or null when it is unknown. */
export function inspectCard(thing: InspectThing, links?: InspectLinks): InspectCard | null {
  switch (thing.kind) {
    case 'item': {
      if (!isMaterialId(thing.id) && !furnitureOrNull(thing.id)) return null;
      return itemCard(thing, links);
    }
    case 'block': {
      let b;
      try {
        b = getBlockType(thing.id);
      } catch {
        return null;
      }
      const lines: InspectLine[] = [{ label: 'Hits', text: `${b.hardness} to break` }];
      if (b.use) lines.push({ label: 'Toy', text: TOY_LINES[b.use] }); // C3: what the block does, one line
      if (thing.stack && thing.stack > 0) lines.push({ label: 'Stack', text: `${thing.stack} of ${thing.stackMax ?? 3}` });
      if (b.seedId) lines.push({ label: 'Seed', text: nameOf(b.seedId) });
      if (b.soilHost) lines.push({ label: 'Soil', text: 'Grows food crops' });
      linkLines(thing.id, links, lines);
      return { title: b.name, rank: b.rank, itemId: thing.id, lines: lines.slice(0, INSPECT_MAX_LINES) };
    }
    case 'plant': {
      if (!isMaterialId(thing.seed)) return null;
      const ripe = thing.readyInMs <= 0;
      const lines: InspectLine[] = [{ label: 'Status', text: ripe ? 'Ripe: punch to harvest' : `Ripe in ${timeLeftText(thing.readyInMs)}`, ...(ripe ? { tone: 'good' as const } : {}) }];
      if (thing.spliced) lines.push({ label: 'Spliced', text: `${nameOf(thing.seed)} + ${nameOf(thing.spliced)}` });
      linkLines(thing.seed, links, lines);
      return { title: `${nameOf(thing.seed)} plant`, rank: rankOf(thing.seed), itemId: thing.seed, lines: lines.slice(0, INSPECT_MAX_LINES) };
    }
    case 'seat': {
      const t = furnitureOrNull(thing.typeId);
      if (!t) return null;
      const lines: InspectLine[] = [
        { label: 'Comfort', text: comfortLine(thing.comfort), ...(thing.comfort >= COMFORT_COSY ? { tone: 'good' as const } : {}) },
        { label: 'Tiers', text: `Cosy at ${COMFORT_COSY}, Lovely at ${COMFORT_LOVELY}` },
      ];
      return { title: t.name, rank: t.rank, itemId: t.id, lines };
    }
    case 'guest': {
      const lines: InspectLine[] = [];
      lines.push({ label: 'Wants', text: thing.order ? `${nameOf(thing.order.item)} (${thing.order.price})` : 'Nothing right now' });
      if (thing.patienceFrac !== undefined && thing.order) {
        const w = patienceWords(thing.patienceFrac);
        lines.push({ label: 'Mood', text: w.text, ...(w.tone ? { tone: w.tone } : {}) });
      }
      if (thing.craved) lines.push({ label: 'Craving', text: "This week's craving: pays extra", tone: 'good' });
      if (thing.wish) lines.push({ label: 'Wish', text: thing.wish });
      return { title: 'Guest', lines };
    }
    case 'door':
      return { title: thing.label, lines: [{ label: 'Door', text: thing.note ?? 'Walk through to go there' }] };
  }
}
