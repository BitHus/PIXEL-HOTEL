// 2.26 EUI9 MONEY FEEDBACK (+ GX7 chips by size): money flies from where it came from (a paid table, a gem picked up) into the gem pill
// of the top bar; the pill kicks in the gem's colour and coin clinks play. The gems wear the ground gem of their denomination
// (fx/moneyChips.ts chipLookOf), so ground, flight and pill say the same thing. Display only (no rule, no money here).
// LF3 + RJ1-RJ3 THE GEM BEAT (owner 4 Dec: "show the gems arriving"; docs/RESEARCH-PHONE-MAP-HUD-JUICE-4DEC.md section 3; numbers in
// fx/gemBeat.ts): a payment BURSTS 3-8 gem sprites at the payer (120 ms), they fly with a 40 ms stagger on bent arcs into the pill, the
// first carries the "+N" and a small "+N" pops at the payer; the FIRST landing kicks the pill (1.18, big 1.25), buzzes once (Settings >
// Effects 'Vibration') and settles the money, so core/hud.ts counts the number up from there (pending() / onLand). Repeats stay calm:
// payments in a row join the beat in flight, one full beat per 400 ms, routine streaks get small beats (one sprite, no buzz), big beats
// (first of the session, a big sum, a perfect-pour tip via markTip) never twice in 3 s; the clink climbs a semitone per quick payment.
// GS1 GEM SIZES (owner 4 Dec, docs/RESEARCH-GEM-SIZES-4DEC.md): the burst is the payment SPLIT into sized gems (gemBeat.ts beatPieces:
// 6 = a green 5 + a blue 1), each sprite wears its own piece's look, pays its own value into the pill on landing (the pill counts up per
// piece) and clinks at its own pitch (bigger = lower). Display only: no price or value changes.
// Reduced motion: no flight and no kick: the "+N" fades in beside the pill, the number changes at once, the clink and buzz stay.
// One fixed layer, no pointer events (never eats a tap); pooled sprite nodes; one rAF loop only while something moves.
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { PALETTE, PALETTE_NAMES } from '@pixel-hotel/shared';
import {
  BEAT_FLY_MAX_MS, BEAT_SPRITES_MAX, BURST_MS, type BeatKind, type BeatMemo, beatPopAt, classifyBeat, FLY_GEM_PX, joinBeat, type Ladder, ladderStep,
  landingClink, newBeatMemo, pillKick, beatSource, planBeat, POP_IN_MS, POP_LIFT_PX, POP_MS,
} from './gemBeat.ts';
import { chipAt, chipLookOf, chipText, flyMs, PAY_POP_MS, payPopAt, tipActive, type ChipLook, type ChipPose, type ScreenPoint } from './moneyChips.ts';

// GEM R3: the gems wear the SMALL baked gem of their denomination (ui/icons/gem-small.png = 1, gem-small-<5|25|100|500>.png; GS2 one
// cut per size; fx/gemIconBake.ts). GB1: the PNG fills its 48 px box, so the box is the gem's size (gemBeat.ts FLY_GEM_PX, 22-28 px).
const SMALL_GEMS = import.meta.glob('../../assets/ui/icons/gem-small*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const smallGemUrl = (denom: number): string | undefined =>
  Object.entries(SMALL_GEMS).find(([p]) => p.endsWith(denom === 1 ? '/gem-small.png' : `/gem-small-${denom}.png`))?.[1];
// T13B-14 (tester 13 Dec B: "the flying money (a 5) is a green bar, not the blue gem of the pill"): the gems of the pay beat fly as the
// pill's OWN gem (ui/icons/gem.png, core/hudIcons HUD_ICON.gems), so what lands is what the pill shows; the sprite size still grows with
// the piece (FLY_GEM_PX) and the clink keeps its pitch. Run pickups (no juice) keep their denomination gem.
const PILL_GEM = import.meta.glob('../../assets/ui/icons/gem.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const pillGemUrl = (): string | undefined => Object.values(PILL_GEM)[0];
/** The look of the pill's gem (the blue 1): the pill's glow on a landing of the pay beat. */
const PILL_LOOK = chipLookOf(1);

export interface FlyOpts {
  /** This money carries a perfect-pour tip (else the last markTip() within TIP_MARK_MS counts): a big, rich beat. */
  tipped?: boolean;
  /** GB1: a short line under the "+N" pop (the pay split, e.g. "(+2 menu)"). */
  note?: string;
  /** GB1: the payer's screen point NOW (the camera moves): the burst and the "+N" pop stay on the payer, not on the old screen spot. */
  track?: () => ScreenPoint | null;
}

export interface MoneyFly {
  /** Money `amount` came from screen point `from` (CSS px, page coordinates); after `delayMs` the gems fly into the gem pill. */
  fly(from: ScreenPoint, amount: number, delayMs?: number, opts?: FlyOpts): void;
  /** No source point (a quest reward, a panel): just kick the pill and clink. */
  pulse(amount: number): void;
  /** LF3: a perfect pour happened; the next payment (within TIP_MARK_MS) lands as a big, rich beat. */
  markTip(): void;
  /** LF3: gems announced by fly() that have not landed in the pill yet (the pill shows its number minus this). */
  pending(): number;
  /** LF3: called when money landed (or was settled without a flight): the pill counts up. */
  onLand(cb: () => void): void;
  /** Beats in the air now (tests, e2e). */
  inAir(): number;
  /** Gem sprites in the air now (tests, e2e). */
  spritesInAir(): number;
  /** GB1: true while the target pill is on screen (a fly() then shows the beat). */
  canFly(): boolean;
}

/** The gem pill of the 3D top bar (core/hud.ts), or null when it is hidden or not built. */
function findPill(): HTMLElement | null {
  const p = document.querySelector<HTMLElement>('.hud3d-gems');
  return p && !p.hidden && p.offsetParent !== null ? p : null;
}

interface Beat {
  amount: number;
  /** Money of this beat not yet given to the pill (settled on the first landing, joined money on the next one). */
  unsettled: number;
  kind: BeatKind;
  rich: boolean;
  born: number;
  ladder: number;
  landings: number;
  live: number;
  label: Sprite | null;
  /** GB1: the beat's ONE "+N" pop (joined money updates its number). */
  pop: Pop | null;
  track: (() => ScreenPoint | null) | null;
}

/** A pooled gem sprite (the first of a beat carries the "+N"). */
interface Sprite {
  node: HTMLElement;
  gem: HTMLElement;
  text: HTMLElement;
  beat: Beat | null;
  /** GS1: the gems this sprite carries into the pill, and their look (its denomination). */
  value: number;
  look: ChipLook | null;
  from: ScreenPoint;
  /** Burst offset from the source (px). */
  sx: number;
  sy: number;
  launchAt: number;
  dur: number;
  bend: number;
  live: boolean;
  pose: ChipPose;
  start: ScreenPoint;
}

/** A pooled "+N" at the payer (or beside the pill under reduced motion). */
interface Pop {
  node: HTMLElement;
  num: HTMLElement;
  note: HTMLElement;
  at: ScreenPoint;
  born: number;
  live: boolean;
  still: boolean;
  /** GB1: follows the payer (screen point now) while it lives; null = stays where it popped. */
  track: (() => ScreenPoint | null) | null;
}

const POP_POOL = 6;
const SPRITE_POOL = BEAT_SPRITES_MAX * 2;
/** pending() forgets money that has not landed this long after the last fly() (a lost timer never freezes the pill). */
const PENDING_STALE_MS = 4000;

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const onScreen = (p: ScreenPoint): boolean => p.x >= 0 && p.y >= 0 && p.x <= innerWidth && p.y <= innerHeight;

/** GEM R1 fallback silhouette (no baked PNG): flat table, round shoulders, blunt tip. */
const CHIP_CLIP = 'polygon(25% 0, 75% 0, 92% 12%, 100% 28%, 100% 34%, 62% 100%, 38% 100%, 0 34%, 0 28%, 8% 12%)';
const OUTLINE_TEXT = '-1px 0 #181425, 1px 0 #181425, 0 -1px #181425, 0 1px #181425, 0 2px #181425';
/** GB1: the pop is soft gold text with a dark outline and a faint cyan glow (the gem pill's colour). */
const hex = (n: (typeof PALETTE_NAMES)[number]): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
const POP_COLOR = hex('gold');
const POP_SHADOW = `${OUTLINE_TEXT}, 0 0 8px ${hex('cyan')}99`;

/** Paints a gem box in a look at `px` CSS px (default: the look's own fly size). */
function paintGem(gem: HTMLElement, look: ChipLook, px = FLY_GEM_PX[look.denom], pill = false): void {
  const g = gem.style;
  const url = pill ? (pillGemUrl() ?? smallGemUrl(1)) : smallGemUrl(look.denom);
  g.width = g.height = `${Math.round(px)}px`;
  // the baked gem; without the PNG (tests) the R1 fallback: lit table on top, then the pavilion lit left / shaded right
  g.background = url
    ? `url(${url}) center / contain no-repeat`
    : `linear-gradient(to bottom, ${look.light} 0 30%, transparent 30%), linear-gradient(90deg, ${look.mid} 0 55%, ${look.dark} 55%)`;
  g.clipPath = url ? 'none' : CHIP_CLIP;
}

const place = (node: HTMLElement, x: number, y: number, scale: number, opacity: number): void => {
  node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
  node.style.opacity = opacity.toFixed(3);
};

let shared: MoneyFly | null = null;
/** The page's one money feedback (tavern pay; the full gem beat). */
export function moneyFly(): MoneyFly {
  shared ??= createMoneyFly(findPill, { payJuice: true });
  return shared;
}

/**
 * A money feedback into `target`. payJuice = the full gem beat (burst, several sprites, "+N" pop, buzz, anti-fatigue, pitch ladder);
 * without it (run gem pickups into the run's own pill) one labelled gem flies per payment, as before.
 */
export function createMoneyFly(target: () => HTMLElement | null = findPill, opts: { payJuice?: boolean } = {}): MoneyFly {
  const juice = opts.payJuice === true;
  let layer: HTMLElement | null = null;
  const beats: Beat[] = [];
  const sprites: Sprite[] = [];
  const pops: Pop[] = [];
  const landCbs: (() => void)[] = [];
  const memo: BeatMemo = newBeatMemo();
  const ladder: Ladder = { step: 0, lastAt: null };
  let raf = 0;
  let pendingGems = 0;
  let lastFlyAt = 0;
  let tipAt: number | null = null;

  const ensureLayer = (): HTMLElement => {
    if (layer?.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'money-fly-layer';
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '60', overflow: 'hidden' });
    document.body.appendChild(layer);
    // a fresh layer (the old one went with the page): the pooled nodes go into it again
    for (const s of sprites) layer.appendChild(s.node);
    for (const p of pops) layer.appendChild(p.node);
    return layer;
  };

  const settle = (amount: number): void => {
    if (amount <= 0) return;
    pendingGems = Math.max(0, pendingGems - amount);
    for (const cb of landCbs) cb();
  };

  /** The pill's kick (no scale under reduced motion: a brightening only, colour is not motion). */
  const kickPill = (kind: BeatKind, first: boolean, look: ChipLook): void => {
    const pill = target();
    if (!pill || typeof pill.animate !== 'function') return;
    const k = pillKick(kind, first);
    const still = reducedMotion();
    const peak = still ? 'none' : `scale(${k.scale})`;
    const glow = first ? `0 0 ${kind === 'big' ? 16 : 12}px 3px ${look.mid}` : `0 0 6px 1px ${look.mid}`;
    pill.animate(
      [
        { transform: 'none', filter: 'brightness(1)', boxShadow: '0 0 0 0 transparent' },
        { transform: peak, filter: 'brightness(1.35)', boxShadow: glow, offset: k.upMs / (k.upMs + k.downMs) },
        { transform: 'none', filter: 'brightness(1)', boxShadow: '0 0 0 0 transparent' },
      ],
      { duration: still ? 300 : k.upMs + k.downMs, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    );
  };

  const pillPoint = (): ScreenPoint | null => {
    const pill = target();
    if (!pill) return null;
    const r = pill.getBoundingClientRect();
    // The gem icon sits at the pill's left end.
    return { x: r.left + Math.min(22, r.width / 2), y: r.top + r.height / 2 };
  };

  /** A "+N" (pooled): rising at the payer, or still beside the pill (reduced motion: fade in 150 ms, out 400 ms). */
  const popAt = (at: ScreenPoint, amount: number, look: ChipLook, still: boolean, note = ''): Pop => {
    let p = pops.find((x) => !x.live);
    if (!p && pops.length < POP_POOL) {
      const node = document.createElement('div');
      node.className = 'money-pop';
      Object.assign(node.style, {
        position: 'absolute', left: '0', top: '0', opacity: '0', display: 'flex', flexDirection: 'column', alignItems: 'center',
        fontFamily: 'var(--font)', fontWeight: 'normal', lineHeight: '1', whiteSpace: 'nowrap', textShadow: POP_SHADOW, color: POP_COLOR,
        willChange: 'transform, opacity',
      });
      const num = document.createElement('b');
      Object.assign(num.style, { fontWeight: 'normal' });
      const small = document.createElement('small');
      Object.assign(small.style, { fontSize: '11px', marginTop: '2px', color: hex('cream'), textShadow: OUTLINE_TEXT });
      node.append(num, small);
      p = { node, num, note: small, at: { x: 0, y: 0 }, born: 0, live: false, still: false, track: null };
      pops.push(p);
      ensureLayer().appendChild(node);
    }
    if (!p) p = pops.reduce((a, b) => (a.born <= b.born ? a : b));
    p.at.x = at.x;
    p.at.y = at.y;
    p.born = performance.now();
    p.live = true;
    p.still = still;
    p.track = null;
    p.num.textContent = chipText(amount);
    p.num.style.fontSize = `${Math.max(22, look.fontPx + 6)}px`;
    p.note.textContent = note;
    p.note.hidden = note === '';
    kick();
    return p;
  };

  const takeSprite = (): Sprite | null => {
    let s = sprites.find((x) => !x.live);
    if (!s && sprites.length < SPRITE_POOL) {
      const node = document.createElement('div');
      node.className = 'money-chip';
      Object.assign(node.style, { position: 'absolute', left: '0', top: '0', display: 'flex', alignItems: 'center', gap: '3px', opacity: '0', willChange: 'transform, opacity', whiteSpace: 'nowrap' });
      const gem = document.createElement('i');
      Object.assign(gem.style, { display: 'block', filter: 'drop-shadow(0 1px 0 #181425) drop-shadow(0 0 3px rgba(255, 255, 255, 0.45))' });
      const text = document.createElement('b');
      Object.assign(text.style, { fontFamily: 'var(--font)', fontWeight: 'normal', lineHeight: '1', textShadow: OUTLINE_TEXT });
      node.append(gem, text);
      s = {
        node, gem, text, beat: null, value: 0, look: null, from: { x: 0, y: 0 }, sx: 0, sy: 0, launchAt: 0, dur: 0, bend: 0, live: false,
        pose: { x: 0, y: 0, scale: 1, opacity: 1 }, start: { x: 0, y: 0 },
      };
      sprites.push(s);
      ensureLayer().appendChild(node);
    }
    return s ?? null;
  };

  const labelBeat = (b: Beat): void => {
    const s = b.label;
    if (!s || !s.live) return;
    const look = chipLookOf(b.amount);
    paintGem(s.gem, s.look ?? look);
    s.text.textContent = chipText(b.amount);
    s.text.style.fontSize = `${look.fontPx}px`;
    s.text.style.color = look.text;
  };

  /**
   * Sends a sprite of beat `b` carrying `value` gems, scattering by `sc` in the burst. GB1: in the gem beat (juice) no sprite carries a
   * "+N" (the beat's one pop does); run pickups (no juice) keep the labelled gem. No free sprite = the value waits on the beat.
   */
  const sendSprite = (b: Beat, value: number, from: ScreenPoint, to: ScreenPoint, sc: { x: number; y: number }, bend: number, launchAt: number, burst: boolean): void => {
    const s = takeSprite();
    if (!s) {
      b.unsettled += value;
      return;
    }
    s.beat = b;
    s.value = value;
    s.look = chipLookOf(value);
    s.from.x = from.x;
    s.from.y = from.y;
    s.sx = sc.x;
    s.sy = sc.y;
    s.start.x = from.x + sc.x;
    s.start.y = from.y + sc.y;
    s.launchAt = launchAt;
    s.dur = Math.min(BEAT_FLY_MAX_MS, flyMs(Math.hypot(to.x - s.start.x, to.y - s.start.y)));
    s.bend = bend;
    s.live = true;
    b.live++;
    if (!juice && b.label === null) {
      b.label = s;
      s.text.hidden = false;
      labelBeat(b);
    } else {
      s.text.hidden = true;
      paintGem(s.gem, s.look, undefined, juice);
    }
    place(s.node, from.x, from.y, 0.6, burst ? 0 : 1);
  };

  const landSprite = (s: Sprite): void => {
    s.live = false;
    s.node.style.opacity = '0';
    const b = s.beat;
    const carried = s.value;
    s.beat = null;
    s.value = 0;
    if (!b) return;
    if (b.label === s) b.label = null;
    b.live--;
    const first = b.landings === 0;
    // GS1: the clink and the pill glow follow THIS piece (a 5 clinks lower than a 1); run pickups (no juice) keep the beat's look
    const look = juice && s.look ? s.look : chipLookOf(b.amount);
    if (juice) {
      const c = landingClink(b.ladder, b.landings);
      if (c) audio3d.moneyIn(1, look.pitch, first && b.rich, c.semis, c.gain);
      if (first && b.kind !== 'small') haptic(b.kind === 'big' ? 'payRich' : 'pay');
    } else if (first) audio3d.moneyIn(look.clinks, look.pitch);
    b.landings++;
    kickPill(b.kind, first, juice ? PILL_LOOK : look);
    // GS1: this piece pays its own value (the pill counts up piece by piece) plus any money that found no sprite
    const owed = carried + b.unsettled;
    b.unsettled = 0;
    if (b.live === 0) beats.splice(beats.indexOf(b), 1);
    settle(owed);
  };

  const frame = (): void => {
    raf = 0;
    const now = performance.now();
    const to = pillPoint();
    let busy = false;
    for (const s of sprites) {
      if (!s.live) continue;
      if (!to) {
        landSprite(s);
        continue;
      }
      busy = true;
      if (now < s.launchAt) {
        // the burst: scatter from the payer (ease-out; GB1: the payer as it is on screen now), then wait for its launch
        const b = s.beat!;
        const c = b.track?.();
        if (c) {
          s.from.x = c.x;
          s.from.y = c.y;
          s.start.x = c.x + s.sx;
          s.start.y = c.y + s.sy;
        }
        const k = Math.min(1, Math.max(0, (now - b.born) / BURST_MS));
        const e = 1 - (1 - k) ** 3;
        place(s.node, s.from.x + s.sx * e, s.from.y + s.sy * e, 0.6 + 0.4 * e, k > 0 ? 1 : 0);
        continue;
      }
      const k = (now - s.launchAt) / s.dur;
      if (k >= 1) {
        landSprite(s);
        continue;
      }
      chipAt(s.start, to, k, s.pose, s.bend);
      place(s.node, s.pose.x, s.pose.y, s.pose.scale, s.pose.opacity);
    }
    for (const p of pops) {
      if (!p.live) continue;
      const c = p.track?.();
      if (c) {
        p.at.x = c.x;
        p.at.y = c.y - POP_LIFT_PX;
      }
      const k = (now - p.born) / (p.still ? 550 : juice ? POP_MS : PAY_POP_MS);
      if (k >= 1) {
        p.live = false;
        p.node.style.opacity = '0';
        continue;
      }
      busy = true;
      if (p.still) {
        // reduced motion: a fade only (in 150 ms, hold, out 400 ms)
        const ms = k * 550;
        const o = ms < 150 ? ms / 150 : Math.max(0, 1 - (ms - 150) / 400);
        place(p.node, p.at.x, p.at.y, 1, o);
      } else if (juice) {
        const s = beatPopAt(k * POP_MS);
        place(p.node, p.at.x, p.at.y + s.dy, s.scale, s.opacity);
      } else {
        const s = payPopAt(k);
        place(p.node, p.at.x, p.at.y + s.dy, s.scale, s.opacity);
      }
    }
    if (busy) raf = requestAnimationFrame(frame);
  };
  function kick(): void {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /** No flight (reduced motion, off-screen source, no pill): clink, buzz, kick (or brighten), the number changes at once. */
  const instant = (amount: number, kind: BeatKind, rich: boolean, step: number): void => {
    const look = chipLookOf(amount);
    if (juice) {
      const c = landingClink(step, 0)!;
      audio3d.moneyIn(1, look.pitch, rich, c.semis, c.gain);
      if (kind !== 'small') haptic(kind === 'big' ? 'payRich' : 'pay');
    } else audio3d.moneyIn(look.clinks, look.pitch);
    kickPill(kind, true, look);
    if (juice && reducedMotion()) {
      const to = pillPoint();
      if (to) popAt({ x: to.x - 8, y: to.y + 26 }, amount, look, true);
    }
    settle(amount);
  };

  /** GB1: the source as the beat uses it: the juice beat pulls a payer just off screen in to the edge; null = no flight. */
  const sourceOf = (p: ScreenPoint): ScreenPoint | null => (juice ? beatSource(p, innerWidth, innerHeight) : onScreen(p) ? p : null);

  const launch = (from: ScreenPoint | null, amount: number, tipped: boolean, note: string, track: (() => ScreenPoint | null) | null): void => {
    const now = performance.now();
    if (document.hidden) return settle(amount);
    const to = pillPoint();
    // money in a row joins the beat in flight: its count grows, one more sprite, no new burst
    const ji = juice ? joinBeat(beats.map((b) => b.born), now) : -1;
    if (ji >= 0 && to && !reducedMotion()) {
      const b = beats[ji]!;
      b.amount += amount;
      b.rich ||= tipped;
      labelBeat(b);
      // GB1: ONE pop per beat: the beat's pop shows the new total (and lives on from here), never a second "+N"
      if (b.pop?.live) {
        b.pop.num.textContent = chipText(b.amount);
        b.pop.born = Math.max(b.pop.born, now - 2 * POP_IN_MS);
        if (note) {
          b.pop.note.textContent = note;
          b.pop.note.hidden = false;
        }
      }
      if (from) sendSprite(b, amount, from, to, { x: 0, y: 0 }, 0, now, false);
      else b.unsettled += amount;
      kick();
      return;
    }
    const kind: BeatKind = juice ? classifyBeat(memo, amount, now, tipped) : 'full';
    const rich = tipped || kind === 'big';
    const step = juice ? ladderStep(ladder, now) : 0;
    // GS1: the payment split into sized gems (largest first, sums exactly); run pickups (no juice) fly one gem with the whole amount
    const plan = !from
      ? null
      : juice
        ? planBeat(kind, amount, sprites.filter((s) => s.live).length, from)
        : { sprites: [{ value: amount, sx: 0, sy: 0, launchMs: 0, bend: 0 }], pop: null };
    if (!to || !from || reducedMotion() || !plan) return instant(amount, kind, rich, step);
    const b: Beat = { amount, unsettled: 0, kind, rich, born: now, ladder: step, landings: 0, live: 0, label: null, pop: null, track };
    beats.push(b);
    const burst = juice && kind !== 'small';
    for (const p of plan.sprites) sendSprite(b, p.value, from, to, { x: p.sx, y: p.sy }, p.bend, now + p.launchMs, burst);
    if (b.live === 0) {
      beats.pop();
      return instant(amount, kind, rich, step);
    }
    if (plan.pop) {
      b.pop = popAt(plan.pop, amount, chipLookOf(amount), false, note);
      b.pop.track = track;
    }
    kick();
  };

  return {
    fly(from, amount, delayMs = 0, o) {
      if (!(amount >= 1)) return;
      const n = Math.floor(amount);
      const now = performance.now();
      // the tip mark is taken by this payment (one perfect pour = one rich landing)
      const tipped = o?.tipped === true || tipActive(tipAt, now);
      if (tipped) tipAt = null;
      pendingGems += n;
      lastFlyAt = now;
      const at = { x: from.x, y: from.y };
      const note = o?.note ?? '';
      const raw = o?.track;
      const track = raw
        ? (): ScreenPoint | null => {
            const c = raw();
            return c ? sourceOf(c) : null;
          }
        : null;
      const go = (): void => launch(sourceOf(raw?.() ?? at), n, tipped, note, track);
      if (delayMs > 0) window.setTimeout(go, delayMs);
      else go();
      // safety: a lost flight never keeps the pill low (pending() forgets it after PENDING_STALE_MS; the pill then catches up)
      window.setTimeout(() => {
        for (const cb of landCbs) cb();
      }, delayMs + PENDING_STALE_MS + 50);
    },
    pulse(amount) {
      if (amount >= 1 && !document.hidden) {
        const look = chipLookOf(amount);
        audio3d.moneyIn(look.clinks, look.pitch);
        kickPill('full', true, look);
      }
    },
    markTip() {
      tipAt = performance.now();
    },
    pending() {
      if (pendingGems > 0 && performance.now() - lastFlyAt > PENDING_STALE_MS) pendingGems = 0;
      return pendingGems;
    },
    onLand(cb) {
      landCbs.push(cb);
    },
    inAir: () => beats.length,
    spritesInAir: () => sprites.filter((s) => s.live).length,
    canFly: () => target() !== null,
  };
}
