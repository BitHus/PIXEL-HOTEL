// RUN 3D-3 #8: a pressed mine block the rule cannot reach (a diagonal block with solid sides, or one with no open side on a path):
// the client digs TOWARD it instead, one block next to the avatar on the way there (the larger axis first). Pure, tested.
import { ATTACK_AUTO_REACH, DIG_REACH_PX, DUNGEON_BLOCK, digHoldReady, getMineBlock, heartGuarded, isFoe, oreSizeAt, type DungeonRun } from '@pixel-hotel/shared';
import { diggableCell } from './mineLayout.ts';

/** A steering click would erase the timed tap. Wait through its ready tick, never through an approach walk. */
export function timedDigWaits({ player, timeMs }: Pick<DungeonRun, 'player' | 'timeMs'>): boolean {
  return !!player.pendingDig && !!player.pendingTimed && timeMs < player.pickReadyAt;
}

/** The diggable block beside the avatar (px position) on the way to `target`, or null (none: say it cannot be reached). */
export function stepToward(run: DungeonRun, seen: ReadonlySet<number>, from: { x: number; y: number }, target: number): number | null {
  const cols = run.map.cols;
  const ac = Math.floor(from.x / DUNGEON_BLOCK);
  const ar = Math.floor(from.y / DUNGEON_BLOCK);
  const tc = target % cols;
  const tr = Math.floor(target / cols);
  const dc = Math.sign(tc - ac);
  const dr = Math.sign(tr - ar);
  const across: [number, number] = [ac + dc, ar];
  const down: [number, number] = [ac, ar + dr];
  const order = Math.abs(tc - ac) >= Math.abs(tr - ar) ? [across, down] : [down, across];
  for (const [c, r] of order) {
    if ((c === ac && r === ar) || c < 0 || r < 0 || c >= cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * cols + c, seen);
    if (cell !== null && cell !== target && !heartGuarded(run.dig, cell)) return cell; // VEIN HEARTS: never by the way
  }
  return null;
}

/** MINE M2: a living enemy the action button would hit (then it shows the sword; else the pickaxe). */
export function enemyInReach(run: Pick<DungeonRun, 'player' | 'enemies'>): boolean {
  return run.enemies.some((e) => isFoe(e) && Math.hypot(e.x - run.player.x, e.y - run.player.y) <= ATTACK_AUTO_REACH);
}

/** How far (px, to the block's middle) the Dig button still walks up to a block by itself. */
export const DIG_STEP_PX = 3 * DUNGEON_BLOCK;

/** A held button can break this block: not a lantern, the locked chest, mithril without a steel pickaxe or the ladder a warden guards. */
export function canBreak(run: DungeonRun, cell: number): boolean {
  const dig = run.dig!;
  const kind = dig.kinds[cell]!;
  if (kind === '' || kind === 'lantern_dark' || kind === 'lantern_lit' || (kind === 'hollow_chest' && !dig.hollow?.open)) return false;
  if (getMineBlock(kind).hard && !run.player?.minesMithril) return false;
  return !(dig.cave && cell === dig.ladder && dig.guardian && run.enemies.some((e) => e.id === dig.guardian!.id && e.hp > 0));
}

/** WHAT CAN I HIT (1 Jan): the mark under the rock the Dig button takes. `shut` = it will not give way (mithril without a steel pickaxe, the
 *  locked chest, the guarded ladder). A lantern of the ring answers a tap, so it is not shut. */
export function digMark(run: DungeonRun, cell: number): { x: number; z: number; size: number; shut: boolean } {
  const kind = run.dig!.kinds[cell];
  const big = run.dig!.hearts?.some((h) => h.cell === cell) ? 1.5 : oreSizeAt(run.dig, cell) === 'big' ? 1.2 : 1;
  const lamp = kind === 'lantern_dark' || kind === 'lantern_lit';
  return { x: (cell % run.map.cols) + 0.5, z: Math.floor(cell / run.map.cols) + 0.5, size: lamp ? 1 : DIG_MARK_SIZE * big, shut: !lamp && !canBreak(run, cell) };
}
/** The ring runs round the foot of a rock (it fills most of its cell). */
const DIG_MARK_SIZE = 1.4;

/** A refusal or confirmed lantern flip ends this hold on that cell. An ignored cooldown press has no event. */
export function finishedDigCell(events: DungeonRun['events']): number | null {
  for (const e of events) if (e.t === 'dig_too_hard' || e.t === 'hollow_locked' || e.t === 'guardian_blocks' || e.t === 'hollow_lantern') return e.cell;
  return null;
}

/** CONTROLS BY PLACE: the action button's dig target = the first diggable block ahead of the avatar (px position) along `dir` (world px, any length; none = down), within about 1.7 blocks; else the block nearest at hand: what a tap could reach (DIG_REACH_PX, diagonals too), then one the avatar walks a
 *  last step or two to (DIG_STEP_PX; the dig rule walks). Null = nothing near.
 *  `held` = the button is kept down: only what can break (a fresh press may hit the rest once, to hear why not). */
export function aheadDig(run: DungeonRun, seen: ReadonlySet<number>, from: { x: number; y: number }, dir: { x: number; y: number }, held = false): number | null {
  const l = Math.hypot(dir.x, dir.y);
  const d = l > 0 ? { x: dir.x / l, y: dir.y / l } : { x: 0, y: 1 };
  for (const k of [0.7, 1.7]) {
    const c = Math.floor((from.x + d.x * k * DUNGEON_BLOCK) / DUNGEON_BLOCK);
    const r = Math.floor((from.y + d.y * k * DUNGEON_BLOCK) / DUNGEON_BLOCK);
    if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * run.map.cols + c, seen);
    if (cell !== null && (!held || (!heartGuarded(run.dig, cell) && canBreak(run, cell)))) return cell;
  }
  // Nothing straight ahead: the neighbour block (4 sides) that points most the way of the stick.
  const ac = Math.floor(from.x / DUNGEON_BLOCK);
  const ar = Math.floor(from.y / DUNGEON_BLOCK);
  const sides: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  sides.sort((a, b) => b[0] * d.x + b[1] * d.y - (a[0] * d.x + a[1] * d.y));
  for (const [dc, dr] of sides) {
    const c = ac + dc;
    const r = ar + dr;
    if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) continue;
    const cell = diggableCell(run, r * run.map.cols + c, seen);
    if (cell !== null && !heartGuarded(run.dig, cell) && (!held || canBreak(run, cell))) return cell;
  }
  // 23 Dec (playtest: a tap cracked the rock, Dig said 'Nothing to dig ahead'): the same reach as a tap, the way you face first; then the
  // nearest rock a step or two away. Never a lantern or a rock the pickaxe cannot break (those take a tap of your own).
  let best: number | null = null;
  let bestKey = Infinity;
  const span = Math.ceil(DIG_STEP_PX / DUNGEON_BLOCK);
  for (let r = Math.max(0, ar - span); r <= Math.min(run.map.rows - 1, ar + span); r++) {
    for (let c = Math.max(0, ac - span); c <= Math.min(run.map.cols - 1, ac + span); c++) {
      const cell = diggableCell(run, r * run.map.cols + c, seen);
      if (cell === null) continue;
      if (!canBreak(run, cell)) continue;
      const x = (c + 0.5) * DUNGEON_BLOCK - from.x;
      const y = (r + 0.5) * DUNGEON_BLOCK - from.y;
      const far = Math.hypot(x, y);
      if (far > DIG_STEP_PX) continue;
      const turn = 1 - (x * d.x + y * d.y) / (far || 1); // 0 = straight ahead, 2 = behind
      // VEIN HEARTS: taking the heart first is the player's own choice (face it or tap it): Dig picks anything else before it.
      const guarded = heartGuarded(run.dig, cell);
      if (held && guarded) continue;
      const key = (guarded ? 100 : 0) + (far <= DIG_REACH_PX ? turn : 10 + far / DUNGEON_BLOCK + turn * 0.5);
      if (key < bestKey) {
        bestKey = key;
        best = cell;
      }
    }
  }
  return best;
}

/** The events that answer a dig on their cell: a hit, or why nothing broke (too hard, a locked chest, a lantern, the guardian's ladder). */
const DIG_ANSWERS: ReadonlySet<string> = new Set(['dig', 'dig_broken', 'dig_too_hard', 'hollow_lantern', 'hollow_locked', 'guardian_blocks']);

/** The one button: the tool in the hand goes first, but when it has nothing to do here the other one takes over (owner 30 Dec: the tools
 *  switch by themselves). Null = nothing near for either. */
export function buttonDoes(net: boolean, bugNear: boolean, rockNear: () => boolean): 'catch' | 'dig' | null {
  if (net && bugNear) return 'catch';
  if (rockNear()) return 'dig';
  return bugNear ? 'catch' : null;
}

/** A tap that came too early for the pickaxe (the rule drops it): the block it meant, on run time `at`. */
export interface EarlyTap {
  cell: number;
  at: number;
}

/** 30 DEC: a tap in the first part of the pickaxe's cooldown did nothing (and on a rock further off you walked there without a swing). It is
 *  kept and swings on the next beat: never faster, never a timed tap. Null = the tap was in time. */
export const earlyTap = (cell: number, now: number, pickReadyAt: number): EarlyTap | null => (digHoldReady(now, pickReadyAt) ? null : { cell, at: now });

/** What a kept tap does now: 'swing' = send it, 'wait' = the pickaxe is not ready, 'drop' = the block is gone or you walk away from it. */
export function earlyTapNow(run: Pick<DungeonRun, 'dig' | 'player'>, tap: EarlyTap, now: number, leaving: boolean): 'swing' | 'wait' | 'drop' {
  if (!run.dig?.kinds[tap.cell] || leaving) return 'drop';
  return digHoldReady(now, run.player.pickReadyAt) ? 'swing' : 'wait';
}

/** What became of a dig sent at run time `at`: 'swung' = the block answered (also in the very update that took the tap: S27-3, the locked
 *  chest beside you said "dig a way to it"), 'coming' = no tick yet, or still walking there, 'dropped' = the rule found no way. */
export function digFate(run: Pick<DungeonRun, 'events' | 'timeMs' | 'player'>, want: { cell: number; at: number }): 'swung' | 'coming' | 'dropped' {
  if (run.events.some((e) => DIG_ANSWERS.has(e.t) && 'cell' in e && e.cell === want.cell)) return 'swung';
  return run.timeMs <= want.at || run.player.targetDig === want.cell ? 'coming' : 'dropped';
}

/** 28 DEC: every dig request empties the walk path, also one too early to swing (that one has no event). True once a dig sent at run time
 *  `at` is over: no swing waits and nobody walks to the rock, so a stick that never moved may send its goal again. */
export function digOver(run: Pick<DungeonRun, 'timeMs' | 'player'>, at: number): boolean {
  return run.timeMs > at && !run.player.pendingDig && run.player.path.length === 0;
}

/** The longest a fresh tap on Dig holds back the stick: the last steps to a rock DIG_STEP_PX away. */
export const DIG_TAP_WAIT_MS = 600;
/** The answer to the tap itself has not been read yet. */
const ANSWER_MS = 20;

/** 28 DEC: a Dig tap `since` ms ago still has to swing: the stick waits, or its next goal (every 100 ms) wipes the last steps to the rock and
 *  the tap does nothing. Only a fresh tap: a held Dig never pulls you back to a rock you walk away from. */
export const digTapComing = (run: Pick<DungeonRun, 'player'>, since: number): boolean =>
  since < ANSWER_MS || (!!run.player.pendingDig && since < DIG_TAP_WAIT_MS);
