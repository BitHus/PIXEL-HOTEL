// NEAR CUE (26 Dec, owner: "it must be clear that you can walk to things and click them"), the pure part: which ONE usable thing is lit.
//   far   = nothing, only a small '!' over somebody with something new;
//   near  = a soft ring on the ground under the nearest thing and a small bubble over it with the picture of what a tap does;
//   tap   = the ring flashes and stays on the chosen thing until the doll is there; then it is known and stays dark until you walk off.
// ONLY WHAT MATTERS LIGHTS UP (owner 26 Dec: not everything you can click): shops, stations, somebody with something for you, things
// ready to take. Folk, decor, seats, trees, water, blocks are `quiet`: a tap on them flashes, walking past shows nothing. Doors and ways
// out have no bubble either: their mat of light on the ground says it (room/doorMats3d.ts).
// Every place lists its things with Place3d.cues(); drawing: nearCue3d.ts. No game rules, no three.js, no DOM here.
import type { FurnitureType, InteractKind } from '@pixel-hotel/shared';
import type { IconName } from '../../ui/pixelIcons.ts';

export type CueAct =
  | 'serve' | 'guess' | 'treat' | 'ring' | 'lift' | 'adopt' | 'build' | 'toggle' | 'wash' | 'use' | 'menu'
  | 'talk' | 'shop' | 'read' | 'task' | 'look' | 'book' | 'play' | 'open' | 'dig' | 'pick' | 'down' | 'light'
  | 'home' | 'rod' | 'axe' | 'pickaxe' | 'pour' | 'food' | 'cook' | 'brew' | 'age' | 'sit';

/** A bubble on the screen now (its middle and size, CSS px) and the point of the thing it belongs to. */
export interface BubbleSpot { x: number; y: number; size: number; aim: { x: number; y: number } }
/** THE BUBBLE IS A BUTTON (29 Dec): a tap on it works the thing under it, never what happens to lie behind the disc. At least a 44 px finger wide;
 *  the nearest one wins. Null = no bubble there. */
export function bubbleAim(spots: readonly BubbleSpot[], at: { x: number; y: number }): { x: number; y: number } | null {
  let best: BubbleSpot | null = null;
  let near = Infinity;
  for (const s of spots) {
    const d = Math.hypot(at.x - s.x, at.y - s.y);
    if (d <= Math.max(22, s.size / 2) && d < near) [best, near] = [s, d];
  }
  return best?.aim ?? null;
}

/** The approved picture of each action (nothing new is drawn for this). A seller shows its own wares instead (shopPicture.ts). */
export const CUE_ICON: Readonly<Record<CueAct, IconName>> = {
  serve: 'food', guess: 'quest', treat: 'food', ring: 'act_use', lift: 'act_down', adopt: 'house', build: 'shovel',
  toggle: 'lantern', wash: 'act_use', use: 'act_use', menu: 'board',
  talk: 'chat', shop: 'sign_open', read: 'board', task: 'quest', look: 'look', book: 'book', play: 'star', open: 'act_use', dig: 'shovel', pick: 'sprout',
  down: 'act_down', home: 'house', light: 'lantern', rod: 'rod', axe: 'axe', pickaxe: 'pickaxe', pour: 'potion', food: 'food', cook: 'pot', brew: 'potion', age: 'potion', sit: 'chair',
};
/** The tool an action needs (the bubble always shows it; without it the rim turns amber and the ring stays softer). */
export const CUE_TOOL: Partial<Record<CueAct, 'rod' | 'axe' | 'pickaxe'>> = { rod: 'rod', axe: 'axe', pickaxe: 'pickaxe' };

/** The word of each action on the hand button (core/handButton3d.ts). */
export const CUE_WORD: Readonly<Record<CueAct, string>> = {
  serve: 'Serve', guess: 'Guess', treat: 'Treat', ring: 'Ring', lift: 'Lift', adopt: 'Adopt', build: 'Build',
  toggle: 'Toggle', wash: 'Wash', use: 'Use', menu: 'Menu',
  talk: 'Talk', shop: 'Buy', read: 'Read', task: 'Task', look: 'Look', book: 'Book', play: 'Play', open: 'Open', dig: 'Dig', pick: 'Pick',
  down: 'Down', home: 'Go in', light: 'Light', rod: 'Fish', axe: 'Chop', pickaxe: 'Dig', pour: 'Pour', food: 'Food', cook: 'Cook', brew: 'Brew', age: 'Open', sit: 'Sit',
};

/** A gift also has a picture, but only finished products can be taken. */
export function cueWord(c: Pick<Cue, 'act' | 'ready'>): string {
  return c.ready && c.act !== 'open' ? 'Take' : CUE_WORD[c.act];
}

/** A box on the ground (cells): middle, half sizes, height. */
export interface CueBox { x: number; z: number; hw: number; hd: number; h: number }

/** One usable thing. Units = cells of the scene, x / z on the ground. */
export interface Cue {
  id: string;
  /** The middle of its ring; hw / hd = the ring's half sizes. */
  x: number;
  z: number;
  y?: number;
  hw: number;
  hd: number;
  /** Where the bubble's tail points: the height over the ring, or a spot of its own (the seller behind the counter). */
  top: number;
  over?: { x: number; z: number };
  act: CueAct;
  /** An item's own picture instead of the action's (a tap stand shows a mug). */
  icon?: string;
  /** Something to take here: the product's picture. Its bubble shows from afar too (a few at most), a tap takes it. */
  ready?: string;
  /** How long still, on a small tag over its bubble when it is lit ('27 min'). */
  note?: string;
  /** What a tap may hit, when that is more than the ring (a whole stall). */
  body?: CueBox;
  /** Has something new: a small '!' from afar. */
  news?: boolean;
  /** Not important enough to light up: only a tap flashes it. */
  quiet?: boolean;
  /** A name plate hangs over this head (people/nameplateWire3d.ts): the bubble sits on top of it. */
  named?: boolean;
  /** Words hang over it now: only the ring shows. */
  mute?: boolean;
  /** How far off it lights up (cells from its ring's edge). */
  reach?: number;
}

export const CUE = {
  /** Lit within this many cells of the ring's edge; let go a little later, so a step to and fro never flickers. */
  reach: 1.5,
  letGo: 0.45,
  /** Another thing takes over only when this much nearer (cells). */
  swap: 0.3,
  /** A thing you only walk past stays dark (ms it has to be the nearest). */
  dwellMs: 180,
  flashMs: 420,
  /** At most this many '!' at once, within this many cells. */
  newsMax: 2,
  newsReach: 14,
  /** At most this many finished products at once from afar. */
  readyMax: 3,
  /** The guide's own mark this near = that is the one lit thing. */
  guideNear: 3.5,
  /** So far a bubble steps aside for a HUD button (CSS px); more and it hides. */
  asidePx: 26,
  /** A tap this close to a thing's box on screen (CSS px) is on it. */
  tapPx: 6,
  /** A chosen thing is let go after this long, even when the doll never got there (ms). */
  chosenMs: 9000,
} as const;

/** From a point to the edge of the ring (cells, 0 = inside). */
export const cueDistance = (c: Pick<Cue, 'x' | 'z' | 'hw' | 'hd'>, me: { x: number; z: number }): number =>
  Math.hypot(Math.max(0, Math.abs(me.x - c.x) - c.hw), Math.max(0, Math.abs(me.z - c.z) - c.hd));

/** The one thing to light: the nearest in reach, the one lit before unless another is clearly nearer. */
export function pickCue(cues: readonly Cue[], me: { x: number; z: number }, lit: string | null, dark: ReadonlySet<string> = new Set()): Cue | null {
  let best: Cue | null = null;
  let near = Infinity;
  for (const c of cues) {
    if (c.quiet || dark.has(c.id)) continue;
    const d = cueDistance(c, me);
    if (d > (c.reach ?? CUE.reach) + (c.id === lit ? CUE.letGo : 0)) continue;
    // Beside two things: the one whose middle is nearer.
    const score = d + 0.1 * Math.hypot(me.x - c.x, me.z - c.z) - (c.id === lit ? CUE.swap : 0);
    if (score < near) [best, near] = [c, score];
  }
  return best;
}

/** Finished products to show from afar: not the lit thing (its own bubble shows it), nearest first. */
export function readyCues(cues: readonly Cue[], me: { x: number; z: number }, lit: string | null): Cue[] {
  return cues
    .filter((c) => c.ready !== undefined && c.id !== lit && cueDistance(c, me) <= CUE.newsReach)
    .sort((a, b) => cueDistance(a, me) - cueDistance(b, me))
    .slice(0, CUE.readyMax);
}

/** Who gets a '!' from afar: something new, not lit now, nearest first. */
export function newsCues(cues: readonly Cue[], me: { x: number; z: number }, lit: string | null): Cue[] {
  return cues
    .filter((c) => c.news && c.ready === undefined && c.id !== lit && cueDistance(c, me) <= CUE.newsReach)
    .sort((a, b) => cueDistance(a, me) - cueDistance(b, me))
    .slice(0, CUE.newsMax);
}

export interface CueStep {
  /** Lit now. */
  lit: Cue | null;
  /** Chosen by a tap (stays lit on the way). */
  chosen: boolean;
}

/** Remembers what is lit: dwell, the chosen thing, and what you already used and still stand beside. */
export function createCueState() {
  let lit: string | null = null;
  let next: string | null = null;
  let since = 0;
  let chosen: { id: string; at: number; walked: boolean } | null = null;
  const dark = new Set<string>();
  return {
    choose(id: string, now: number): void {
      chosen = { id, at: now, walked: false };
      dark.delete(id);
    },
    step(cues: readonly Cue[], me: { x: number; z: number }, walking: boolean, now: number): CueStep {
      for (const id of dark) {
        const c = cues.find((x) => x.id === id);
        if (!c || cueDistance(c, me) > (c.reach ?? CUE.reach) + CUE.letGo) dark.delete(id);
      }
      if (chosen) {
        const c = cues.find((x) => x.id === chosen!.id);
        chosen.walked ||= walking;
        const age = now - chosen.at;
        // The walk starts a moment after the tap (the path is asked for); arrived = it walked and stands still.
        const over = !c || age > CUE.chosenMs || (chosen.walked ? !walking : age > CUE.flashMs * 1.6);
        if (!over) return { lit: c, chosen: true };
        if (c && cueDistance(c, me) <= (c.reach ?? CUE.reach) + CUE.letGo) dark.add(c.id);
        chosen = null;
        lit = null;
      }
      const c = pickCue(cues, me, lit, dark);
      if (!c) {
        lit = next = null;
        return { lit: null, chosen: false };
      }
      if (c.id !== lit) {
        if (next !== c.id) [next, since] = [c.id, now];
        if (now - since < CUE.dwellMs) {
          const old = lit === null ? null : (cues.find((x) => x.id === lit && cueDistance(x, me) <= (x.reach ?? CUE.reach) + CUE.letGo) ?? null);
          return { lit: old, chosen: false };
        }
        lit = c.id;
      }
      return { lit: c, chosen: false };
    },
    reset(): void {
      lit = next = null;
      chosen = null;
      dark.clear();
    },
  };
}

/** What a tap on a placed piece does, as a cue (null = no cue of its own: the till beside the taps, a plain use without a story). */
export function furnitureAct(kind: InteractKind, seats: boolean, use?: FurnitureType['use'], id?: string): CueAct | null {
  switch (kind) {
    case 'stove': return 'cook';
    case 'barrel': return 'brew';
    case 'cask': return 'age';
    case 'taps':
    case 'pour': return 'pour';
    case 'stash': return 'food';
    case 'bar':
    case 'register': return 'menu';
    case 'seat': return 'sit';
    case 'use':
      if (id === 'sink') return 'wash';
      if (use === 'toggle' || use === 'fire') return 'toggle';
      if (use === 'music' || use === 'dice' || use === 'darts') return 'play';
      if (use === 'clock') return 'read';
      if (use === 'pet') return 'use';
      return seats ? 'sit' : 'open';
    default: return null;
  }
}
