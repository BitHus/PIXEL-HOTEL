// Hold to repeat (step BG5b), the client side. cameraControl reports presses; this keeps the pure
// HoldState (shared/src/hold.ts holdTick) and sends ONE request per hit through `deps.hit` (which goes
// to the GameAPI). No game rules here. Not for the dungeon fight (one hit per tap) and not for fishing.

import {
  AXE_COOLDOWN_MS,
  BLOCK_HIT_COOLDOWN_MS,
  HOLD_IDLE,
  HOLD_PLACE_MS,
  DUNGEON_TICK_MS,
  WOODS_NODES,
  WOODS_ROCK_COOLDOWN_MS,
  holdCarry,
  holdStart,
  holdStop,
  holdTick,
  type HoldState,
} from '@pixel-hotel/shared';

export type HoldTarget =
  | { kind: 'block'; c: number; r: number }
  | { kind: 'plant'; c: number; r: number }
  | { kind: 'tree'; index: number }
  | { kind: 'woods'; index: number }
  | { kind: 'rock'; id: number }
  /** Placing blocks along cells (the cells come from push()). */
  | { kind: 'line'; c: number; r: number };

/**
 * What a hit answered: go on, stop the hold (it broke, nothing there), the avatar walks closer first,
 * or 'retry' = it was too early (the cooldown of the other side had not ended): nothing happened, ask again next frame.
 * 'broke' = it broke (or was harvested): like 'stop', but while the press stays down the hold carries on to deps.aim() (BREAK ROW).
 */
export type HoldResult = 'go' | 'stop' | 'walk' | 'retry' | 'broke';

export interface HoldDeps {
  now(): number;
  /** True while the avatar is walking (after a 'walk' answer the hold waits until it arrived). */
  walking(): boolean;
  /** One hit = one request. Resolves with what to do next. */
  hit(target: HoldTarget): Promise<HoldResult>;
  /** BREAK ROW: what is under the still-held pointer now (asked every frame after a 'broke' until it finds something). */
  aim?(): HoldTarget | null;
}

/** Strong fist: the block hit cooldown in play (the skill's value; set when the skills change). */
let blockHitCd = BLOCK_HIT_COOLDOWN_MS;
export function setBlockHitCooldown(ms: number): void {
  blockHitCd = ms;
}

/** The stick or the walk keys are pushed (registered by the input router): a held action waits, then aims again. */
let steeringNow: () => boolean = () => false;
export function setHoldSteering(steering: () => boolean): void {
  steeringNow = steering;
}

export function holdCooldown(target: HoldTarget): number {
  switch (target.kind) {
    case 'rock':
      // J4: the mine's beat is kept by the run's own clock (DungeonScreen.holdDig / holdRock answer 'retry' until it is due), so the
      // client only paces its requests per tick; a client-side 400 ms here drifted against the run's ticks (uneven beat).
      return DUNGEON_TICK_MS;
    case 'tree':
      return AXE_COOLDOWN_MS;
    case 'woods':
      return WOODS_NODES[target.index]?.kind === 'rock' ? WOODS_ROCK_COOLDOWN_MS : AXE_COOLDOWN_MS;
    case 'line':
      return HOLD_PLACE_MS;
    default:
      return blockHitCd;
  }
}

export class HoldControl {
  private state: HoldState = HOLD_IDLE;
  private target: HoldTarget | null = null;
  private busy = false;
  /** Counts holds, so an answer that comes after the hold ended is ignored. */
  private gen = 0;
  private approaching = false;
  private queue: { c: number; r: number }[] = [];
  private last: { c: number; r: number } | null = null;
  /** The finger is still down on a repeating hold, even after the thing broke (it can slide to the next one). */
  private pressed = false;
  /** BREAK ROW: the thing broke under a held press; the last hit time (the cooldown carries over), undefined = no carry. */
  private carry: number | null | undefined = undefined;

  constructor(private readonly deps: HoldDeps) {}

  get active(): boolean {
    return this.state.active;
  }

  /** The press went down on something to hit: the first hit comes at once. */
  start(target: HoldTarget): void {
    this.gen++;
    this.pressed = target.kind !== 'line';
    this.carry = undefined;
    this.state = holdStart();
    this.target = target;
    this.busy = false;
    this.approaching = false;
    this.queue = target.kind === 'line' ? [{ c: target.c, r: target.r }] : [];
    this.last = target.kind === 'line' ? { c: target.c, r: target.r } : null;
    this.tick();
  }

  /** Cells the pointer passed over during a line hold (already without the one it came from). */
  push(cells: { c: number; r: number }[]): void {
    if (this.target?.kind !== 'line') return;
    this.queue.push(...cells);
    const end = cells[cells.length - 1];
    if (end) this.last = end;
  }

  /** True while a repeating hit (not a line of blocks) is running. */
  get repeating(): boolean {
    return this.pressed;
  }

  /**
   * The finger slid onto another thing while holding: aim the hold at it without a new press. The hit
   * timing carries over (the cooldown is kept), the avatar walks closer first if it is out of reach.
   */
  retarget(target: HoldTarget): void {
    const t = this.target;
    if (!this.pressed || target.kind === 'line') return;
    if (!t) {
      // The last thing broke while the finger stayed down: the next one gets its first hit when the cooldown allows (BREAK ROW).
      const carry = this.carry;
      if (carry === undefined) return this.start(target);
      this.gen++;
      this.carry = undefined;
      this.state = holdCarry(carry);
      this.target = target;
      this.busy = false;
      this.approaching = false;
      this.tick();
      return;
    }
    const same =
      t.kind === target.kind &&
      ('index' in t && 'index' in target
        ? t.index === target.index
        : t.kind === 'rock' && target.kind === 'rock'
          ? t.id === target.id
          : (t.kind === 'block' || t.kind === 'plant') && (target.kind === 'block' || target.kind === 'plant') && t.c === target.c && t.r === target.r);
    if (same) return;
    this.target = target;
    this.approaching = false;
  }

  get lastCell(): { c: number; r: number } | null {
    return this.last;
  }

  stop(): void {
    this.pressed = false;
    this.carry = undefined;
    this.softStop();
  }

  /** The thing broke or is gone: no more hits, but a finger still down may slide onto the next one. */
  private softStop(): void {
    this.gen++;
    this.state = holdStop();
    this.target = null;
    this.queue = [];
    this.last = null;
    this.approaching = false;
  }

  /** Every frame. At most one request in flight; holdTick decides when the next hit is due. */
  tick(): void {
    if (this.pressed && steeringNow()) {
      // You walk away yourself: the old target is let go (never walked back to); what is under the pointer is next (aim / retarget).
      if (this.target) {
        const last = this.state.lastHitAt;
        this.softStop();
        this.carry = last;
        this.busy = false;
      } else this.carry ??= null;
      return;
    }
    if (!this.target && this.pressed && this.carry !== undefined && !this.busy) {
      // BREAK ROW: the pointer did not move, so no retarget comes from a move: look under it ourselves.
      const next = this.deps.aim?.() ?? null;
      if (next && next.kind !== 'line') {
        this.gen++;
        this.state = holdCarry(this.carry);
        this.carry = undefined;
        this.target = next;
        this.approaching = false;
      }
    }
    const target = this.target;
    if (!this.state.active || !target || this.busy) return;
    if (this.approaching) {
      if (this.deps.walking()) return;
      this.approaching = false;
    }
    let hitTarget: HoldTarget = target;
    if (target.kind === 'line') {
      if (this.queue.length === 0) return; // nothing to place: do not use up the cooldown
      const cell = this.queue[0]!;
      hitTarget = { kind: 'line', c: cell.c, r: cell.r };
    }
    const before = this.state;
    const r = holdTick(this.state, this.deps.now(), holdCooldown(hitTarget));
    this.state = r.state;
    if (!r.hit) return;
    if (target.kind === 'line') this.queue.shift();
    this.busy = true;
    const gen = this.gen;
    void this.deps.hit(hitTarget).then(
      (res) => {
        if (gen !== this.gen) return; // the hold ended (or a new one began) meanwhile
        this.busy = false;
        // The finger slid on while this hit was out: its answer says nothing about the new target.
        if (hitTarget.kind !== 'line' && hitTarget !== this.target) return;
        if (res === 'retry') {
          this.state = before; // too early: the next frame asks again, the cooldown was not used
          if (hitTarget.kind === 'line') this.queue.unshift({ c: hitTarget.c, r: hitTarget.r });
        } else if (res === 'broke') {
          const last = this.state.lastHitAt;
          this.softStop();
          if (this.pressed) this.carry = last;
        } else if (res === 'stop') this.softStop();
        else if (res === 'walk') this.approaching = true;
      },
      () => {
        if (gen !== this.gen) return;
        this.busy = false;
        this.softStop();
      },
    );
  }
}
