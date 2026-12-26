// RT4 CRYPT FLOOR MOODS: every crypt floor of a run gets ONE seeded mood (its own light, props, particles and a one-line name), so
// going deeper LOOKS deeper and day 4 does not look like day 1. The pick uses its own hash, never the floor's rng, so the layout's rolls,
// enemies and chests stay exactly as they are. Data: shared/data/floorMoods.json.
// BIG-CRYPT-1 MOOD RULES: each mood also carries a small RULE (Candle-lit, Damp, Glowing, Chilled, Echoing: speeds, notice range, wind-up
// length, kill drop chance, a spore in chests), read only in a run started with moodRules (moodRuleOf). Items only: never gold or gems.
// A daily run has one seed for everyone, so everyone sees the same moods that day. Pure.

import moodData from '../../data/floorMoods.json';

export type MoteKind = 'sparks' | 'dust' | 'drips' | 'embers' | 'spores' | 'snow';

export interface FloorMood {
  id: string;
  name: string;
  line: string;
  /** Weight on floor 1, 2, 3 (deeper floors use the last); 0 = never on that floor. */
  weights: number[];
  /** EVERY RUN DIFFERENT (26 Dec): the weights in a varied run (missing = `weights`). `since: 'varied'` = a mood only those runs have. */
  variedWeights?: number[];
  since?: 'varied';
  /** How much of its own dressing the floor shows in a varied run (look only, the client's cryptMood.ts reads it). */
  scene?: MoodSceneData;
  fog: string;
  sky: string;
  ground: string;
  hemi: number;
  fire: string;
  floorTint: [number, number, number];
  /** RGB multiplier on the wall torch flames (1, 1, 1 = as always). */
  flame: [number, number, number];
  motes: MoteKind;
  puddles: number;
  /** Prop looks drawn as another look (the prop and its rule stay: a solid one stays solid). */
  swap: Record<string, string>;
  scatter: { look: string; perMille: number } | null;
  /** BIG-CRYPT-1: the small rule of this mood (a run started with moodRules). */
  rule: MoodRuleData;
  /** BIG-CRYPT-1 19 Dec: the wall dressing of this mood (missing = the Old Crypt's, LF18 as always). Look only. */
  dressing?: MoodDressingData;
}

/** The strong look of a mood in a varied run: water over the rooms, a floor tile family taking over, big pieces along the walls, the light. */
export interface MoodSceneData {
  /** Per hundred rooms: how many stand under a hand of water. */
  flood?: number;
  /** A tile family of cryptRooms.ts and how many of a hundred floor cells take it. */
  tile?: { family: string; percent: number };
  /** Big pieces along the walls (cryptScene3d.ts names) and how many of a thousand wall-side cells hold one. */
  pieces?: { kinds: string[]; perMille: number };
  /** How dark the far floor gets, 0 to 1 (never the floor near you). */
  dim?: number;
  /** What the bottom of a gap shows. */
  pit?: 'dark' | 'water' | 'ember' | 'glow';
}

/** A mood's wall dressing as written in the data: how often chains / sconces / webs hang (1 in N spots; 0 = none) and their colours (palette names). */
export interface MoodDressingData {
  chainEvery?: number;
  sconceEvery?: number;
  webEvery?: number;
  /** Cobweb colour (frost-rimed, mossy, ...). */
  webTint?: string;
  /** The small sconce candle flames. */
  sconceFlame?: string;
  /** The two cloth colours of the wall banners (one per banner, by cell). */
  banners?: [string, string];
}

/** A mood's wall dressing with every value filled in. */
export interface MoodDressing {
  chainEvery: number;
  sconceEvery: number;
  webEvery: number;
  webTint: string;
  sconceFlame: string;
  banners: [string, string];
}

/** LF18's dressing (the Old Crypt and any mood without a dressing entry): a chain 1 in 9, a sconce 1 in 11, a web 1 in 3. */
export const DEFAULT_MOOD_DRESSING: Readonly<MoodDressing> = { chainEvery: 9, sconceEvery: 11, webEvery: 3, webTint: 'steel', sconceFlame: 'butter', banners: ['navy', 'crimson'] };

/** The filled-in wall dressing of a mood. */
export function moodDressing(mood: Pick<FloorMood, 'dressing'>): MoodDressing {
  const d = mood.dressing ?? {};
  const D = DEFAULT_MOOD_DRESSING;
  return {
    chainEvery: d.chainEvery ?? D.chainEvery,
    sconceEvery: d.sconceEvery ?? D.sconceEvery,
    webEvery: d.webEvery ?? D.webEvery,
    webTint: d.webTint ?? D.webTint,
    sconceFlame: d.sconceFlame ?? D.sconceFlame,
    banners: d.banners ?? [D.banners[0], D.banners[1]],
  };
}

/** A mood's rule as written in the data (missing numbers = no change). */
export interface MoodRuleData {
  /** The HUD word ('Damp') and its one line on the floor card. */
  label: string;
  note: string;
  playerSpeed?: number;
  enemySpeed?: number;
  /** Multiplier on the range an enemy notices (and starts to chase) the player. */
  chaseRange?: number;
  /** Extra ms on a melee enemy's wind-up (a longer, easier tell). */
  windupPlusMs?: number;
  /** Added to the kill drop chance (items only). */
  dropChancePlus?: number;
  /** Every chest (and the carved stash) also holds a glowcap spore. */
  sporeChests?: boolean;
}

/** A mood rule with every number filled in. */
export interface MoodRule {
  id: string;
  label: string;
  note: string;
  playerSpeed: number;
  enemySpeed: number;
  chaseRange: number;
  windupPlusMs: number;
  dropChancePlus: number;
  sporeChests: boolean;
}

export const FLOOR_MOODS: readonly FloorMood[] = moodData.moods as FloorMood[];
/** The most extra walk-through decor pieces a mood scatters on one floor. */
export const MOOD_SCATTER_MAX = 18;

export function getFloorMood(id: string): FloorMood | null {
  return FLOOR_MOODS.find((m) => m.id === id) ?? null;
}

function weightOn(m: FloorMood, floor: number): number {
  const i = Math.min(m.weights.length, Math.max(1, Math.floor(floor))) - 1;
  return m.weights[i] ?? 0;
}
function variedWeight(m: FloorMood, floor: number): number {
  const w = m.variedWeights ?? m.weights;
  return w[Math.min(w.length, Math.max(1, Math.floor(floor))) - 1] ?? 0;
}

/** A 32-bit hash of the run seed and the floor (its own salt: never the layout's rng). */
export function moodHash(seed: number, floor: number): number {
  let h = Math.imul((seed ^ 0x4d00d5) >>> 0, 0x85ebca6b) ^ Math.imul(floor + 7, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The mood of floor `floor` of the run with this seed: by weight among the moods allowed on that floor. `varied` = a run started so: all
 *  moods, and no mood twice in one run. */
export function floorMoodOf(seed: number, floor: number, varied = false): FloorMood {
  if (varied) {
    const used: FloorMood[] = [];
    for (let f = 1; ; f++) {
      const open = FLOOR_MOODS.filter((m) => variedWeight(m, f) > 0 && !used.includes(m));
      const fit = open.length > 0 ? open : FLOOR_MOODS;
      let roll = (moodHash(seed, f) / 4294967296) * fit.reduce((a, m) => a + (variedWeight(m, f) || 1), 0);
      const m = fit.find((x) => (roll -= variedWeight(x, f) || 1) < 0) ?? fit[fit.length - 1]!;
      if (f >= floor) return m;
      used.push(m);
    }
  }
  const fit = FLOOR_MOODS.filter((m) => !m.since && weightOn(m, floor) > 0);
  const total = fit.reduce((a, m) => a + weightOn(m, floor), 0);
  let roll = (moodHash(seed, floor) / 4294967296) * total;
  for (const m of fit) {
    roll -= weightOn(m, floor);
    if (roll < 0) return m;
  }
  return fit[fit.length - 1] ?? FLOOR_MOODS[0]!;
}

/** The one line shown when a floor starts: "Floor 2: The Drowned Ossuary. Water drips through the bones." */
export function moodLine(mood: Pick<FloorMood, 'name' | 'line'>, floor: number): string {
  return `Floor ${floor}: ${mood.name}. ${mood.line}`;
}

/** The look a prop is drawn with on this mood's floor (the swap table, else its own). */
export function moodPropLook(mood: Pick<FloorMood, 'swap'>, look: string): string {
  return mood.swap[look] ?? look;
}

/** The filled-in rule of a mood. */
export function moodRule(mood: Pick<FloorMood, 'id' | 'rule'>): MoodRule {
  const d = mood.rule;
  return {
    id: mood.id,
    label: d.label,
    note: d.note,
    playerSpeed: d.playerSpeed ?? 1,
    enemySpeed: d.enemySpeed ?? 1,
    chaseRange: d.chaseRange ?? 1,
    windupPlusMs: d.windupPlusMs ?? 0,
    dropChancePlus: d.dropChancePlus ?? 0,
    sporeChests: d.sporeChests === true,
  };
}

/** The rule in force on the run's current floor, or null (a run without moodRules, or not the crypt: as before). */
export function moodRuleOf(r: { moodRules?: true; varied?: true; place: string; seed: number; floor: number }): MoodRule | null {
  if (!r.moodRules || r.place !== 'crypt') return null;
  return moodRule(floorMoodOf(r.seed, r.floor, r.varied === true));
}

/** The floor card's rule line: "Damp: You wade slower, but more finds wash up." */
export function moodRuleLine(mood: Pick<FloorMood, 'rule'>): string {
  return `${mood.rule.label}: ${mood.rule.note}`;
}
