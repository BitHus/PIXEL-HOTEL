// REALM INPUT (B1 S3; the /voxel.html prototype's controls on the game's input, core/input.ts + core/stick3d.ts). MOVING IS SEPARATE
// FROM ACTING (Q84: the realm uses the stick + the Action button):
// - the floating stick (left thumb) or WASD / arrows move freely (shared stepMotion over moveStep: wall slide, auto hop, LEDGE STOP at a
//   soft push, no hop for REALM_HOP_PAUSE_MS after a place made standing still); the Jump button / Space JUMPS for real (W-B3 / DC11:
//   apex 1.3 blocks, gravity, coyote, buffer; walking off a ledge falls); in the air with a block tool and the stick idle, Action places
//   under the feet once they clear the cell (the tower move, one per jump);
// - the HOTBAR TOOL acts: the empty hand punches, a block places on the tapped FACE (the exact ghost: its shape and facing, red with a
//   refusal tag, dim when out of reach), a seed plants on the tapped block. A fist press on a block in reach acts at once and holding repeats
//   at the punch beat (sliding moves on to the block under the finger; a placing finger draws a line, one block per new cell; FV5: a
//   seed finger plants a row, one seed per new free top it slides over);
// - HOLD TO BREAK (owner 1 Jan; replaces the 23 Dec touch aim): with a block in the hand a press on a block shows the ghost (at once);
//   a short tap places it, sliding early draws a line. Holding past the tap limit breaks that block like the fist (same beat, drops, sweep)
//   and that press never places. Finger and mouse alike;
// - the ACTION button (or E / F) acts on THE ONE yellow target in front (shared pickTarget), holding repeats;
// - LOOK AROUND (24 Dec): a drag that starts where a press does nothing (out of reach, the sky) moves the view; it eases back on a walk;
// - a tap on the floor walks there (Tap / Both), a tap on a block out of reach asks the API, which walks closer first.
// Nothing here decides what is allowed: the problems only pick the ghost's look and tag; the GameAPI answers.
import { firstHint } from '../core/hintOnce.ts';
import * as THREE from 'three';
import {
  baseCell,
  BLOCK_HIT_COOLDOWN_MS,
  HIT_QUEUE_MAX,
  breakable,
  feetCell,
  getBlockType,
  getCell,
  inRealmReach,
  intentOf,
  isBlockId,
  isFoodSeed,
  isRoofBlock,
  isPreciousBlock,
  PRECIOUS_HOLD_MS,
  isRipe,
  recipeFor,
  kindOf,
  realmBlockId,
  isSaplingId,
  isSeedId,
  isSolid,
  airPlaceTarget,
  restMotion,
  bodyOfMotion,
  motionIdle,
  motionOf,
  stepMotion,
  pickTarget,
  placeCellOf,
  bankWaterY,
  WORLD_LOCK_ID,
  R_AIR,
  R_LAVA,
  R_WATER,
  REALM_MOVE_SPEED,
  realmKey,
  realmPlaceProblem,
  islandGen,
  realmPlantProblem,
  realmSaplingProblem,
  settle,
  standCell,
  standOn,
  swimming,
  swimOn,
  REALM_SWIM_SPEED,
  stairFacingFrom,
  stillValid,
  BUILD_CELL,
  type BlockId,
  type Face,
  type RealmBody,
  type RealmCell,
  type RealmGrid,
  type RealmMotion,
  type RealmProblem,
  type RealmResult,
  type RealmState,
  type RealmTarget,
  type ToolKit,
  type SeedId,
} from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { aimLeads } from './guideMarkPlan.ts';
import { ripeBed } from './ripeBed.ts';
import { seedHints } from './seedHints.ts';
import { ripeBeside, ripeInReach } from './ripeBeside.ts';
import { nextBedCell } from './cropBed.ts';
import { bedHighlights } from './cropBed3d.ts';
import { blockLook } from '../blocks/blockLooks.ts';
import { Ghost3d, GhostTag, REFUSAL_TAGS } from '../blocks/ghost3d.ts';
import type { Screen } from '../core/input.ts';
import { DEFAULT_TAP } from '../core/mouseFeel.ts';
import { tapLimits } from '../core/calmControls.ts';
import { PRECIOUS_LINE_TOAST } from '../game/preciousAsk3d.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { groundDir, isMoveKey, keysDir, type MoveMode, type StickVec, tapWalkOn } from '../core/moveMode.ts';
import { hex } from '../kit.ts';
import type { VoxelCamera } from './realmCamera.ts';
import { CUT_ABOVE, CUT_RADIUS, CUT_START } from './realmChunks.ts';
import type { RealmFx } from './realmFx.ts';
import { rayBlock } from './realmMesher.ts';
import type { RealmWalker } from './realmWalker.ts';
import { BUCKET_TOOL } from './realmWater3d.ts';
import { StairMatch, stairSample, stairTool } from './stairMatch.ts';
import { CAN_TOOL } from './realmWatering3d.ts';
import { redirectSweep, startSweep, sweepOver, sweepTarget, type SweepLook, type SweepQueue } from './sweepQueue.ts';

/** A held punch (finger or Action) repeats at this beat; the rule's cooldown (BLOCK_HIT_COOLDOWN_MS + skills) refuses anything faster. */
export const REPEAT_MS = BLOCK_HIT_COOLDOWN_MS + 10;
/** A placing finger draws at most one block per this long. */
const PLACE_MS = 130;
/** A held target changes only after the finger itself moved this far (CSS px): a resting thumb jitters, and the camera moves. */
const SLIDE_PX = 12;
/** A tree can be in front of a block or against the sky. Only a miss gets the 22 px zones. */
export function pressTreeOrNear(hit: Face | null, tree: () => boolean, lantern: () => boolean, ring: () => boolean): boolean {
  return tree() || (hit === null && (lantern() || ring()));
}

/** A kept target (tapped, or while Action is held) is let go once the avatar walked this far (blocks). */
const KEEP_MOVE = 0.5;
/** After the last crop of a row the button waits this long (s) without a press, then it is the hand's again: tapping Punch on never digs up
 *  the bed. The same rest turns Punch into Plant with seeds in hand. 28 DEC: 0.6 -> 1, an easy tapper still dug and sowed. */
export const PICK_REST_S = 1;
/** The rod's button looks this far around the feet for water (cells). */
const ROD_REACH = 3;

export type RealmToolKind = 'fist' | 'block' | 'seed' | 'bucket' | 'can';
export const toolKind = (tool: string | null): RealmToolKind => (tool === null ? 'fist' : tool === BUCKET_TOOL ? 'bucket' : tool === CAN_TOOL ? 'can' : isSeedId(tool) ? 'seed' : 'block');
/** The bucket and the watering can act through the water hook (realmWater3d / realmWatering3d): they never punch, place or show a ghost. */
export const handTool = (kind: RealmToolKind): boolean => kind === 'bucket' || kind === 'can';

export interface RealmInputHooks {
  slideTree?(at: Screen, hit: Face | null): boolean;
  releaseTree?(): void;
  stairStock(id: BlockId): Promise<boolean>;
  canvas: HTMLCanvasElement;
  toast: Toast;
  grid(): RealmGrid | null;
  realm(): RealmState | null;
  walker(): RealmWalker | null;
  camera: VoxelCamera;
  /** The plant a ray goes through (its drawn shape stands above its host block). */
  plantAt?(ray: THREE.Ray): { x: number; y: number; z: number; dist: number } | null;
  fx(): RealmFx | null;
  stick(): StickVec;
  moveMode(): MoveMode;
  /** The side-reach bonus (Long arms). */
  bonus(): number;
  /** OWN WORLDS: food crops on the player's other lands (one shared cap). */
  otherCrops?(): number;
  /** BIG GARDEN: the skill's extra crops. */
  cropPlus?(): number;
  foundPairs?(): readonly string[];
  /** OWN WORLDS: why a world lock has no use in this world (shared lockHereProblem), null = it may go down. */
  lockProblem?(): RealmProblem | null;
  /** The frame clock (s). */
  clock(): number;
  /** True during the auto-hop pause after a place (clock s). */
  hopPaused(now: number): boolean;
  act(kind: 'punch' | 'place' | 'plant', cell: RealmCell, face: Face | null, quiet: boolean): Promise<RealmResult | null>;
  /** HOLD AND SWEEP: one quiet punch at `cell`; out of reach the avatar walks closer (no hit on arrival: the hold's beat goes on). */
  sweepHit?(cell: RealmCell): Promise<RealmResult | null>;
  /** LAND HOLD: a quiet place or plant along a held drag; out of reach the avatar walks closer (the hold's beat acts on arrival). */
  reachFor?(kind: 'place' | 'plant', cell: RealmCell, face: Face | null): Promise<RealmResult | null>;
  /** GP3-5 TOOL SWEEPS: the cells behind a punch target that the same swing also hits (shared realmSweepPreview); absent = none. */
  sweepCells?(hit: RealmCell, body: RealmBody): RealmCell[];
  harvest?: { now(): number | null; ready?(): boolean; pick(cell: RealmCell): Promise<unknown> };
  shovel?(): ToolKit['shovel'];
  flowsAt?(x: number, y: number, z: number): boolean;
  /** GP3-5: the side hosts a wide-hoe seed tap would try (the dotted ghost). */
  rowCells?(host: RealmCell, body: RealmBody): RealmCell[];
  busy(): boolean;
  /** The guide's mark on the land now (guideMarkPlan.ts), or null: it and the aim box never show together (aimLeads). */
  landMark?(): { calm: boolean } | null;
  /** FIRST HOUR 18 DEC: the block the guide marks for a punch step (guideMarkPlan.ts), or null. */
  guideBlock?(): RealmCell | null;
  /** TESTER 19 DEC H1: the marked block while the guide asks for a PUNCH (not a plant step), or null; seeds in hand punch it too. */
  guidePunch?(): RealmCell | null;
  /** The fishing rod is in the hand. */
  rod?(): boolean;
  /** The stick moved the body (report it, throttled) / stopped (report it now). */
  moved(): void;
  stopped(): void;
  walkTo(goal: RealmCell): void;
  /** T15D-2: the distance along the tap ray to the nearest way in or out (the garden gate), null = missed; a hit walks to its stand cell (wayTap). */
  wayHit?(ray: THREE.Ray): number | null;
  /** 28 DEC: the way lantern under the tap: how far, and the ground cell at its foot (landLamp3d.ts). A walk goes there, not behind it. */
  lampHit?(ray: THREE.Ray): { dist: number; cell: RealmCell } | null;
  wayTap?(): void;
  /** W6 POND: the lake's pond hook (lakePlay3d place.pond); absent = no pond fishing. */
  pond?: Lake3d['pond'];
  /** REALM WATER 3D (realmWater3d.ts): a tap on water fishes, the bucket scoops / pours; true = taken. The Action button and its word with the bucket. */
  water?: { tap(hit: Face, tool: string | null, stickTap: boolean): boolean; action(): void; label(): string };
  /** W6 POND: walk to a stand cell; resolves true on arrival (false: no way there). */
  walkArrive?(goal: RealmCell): Promise<boolean>;
  scene: THREE.Scene;
  ui: HTMLElement;
  /** The Action button's label and whether it has a target. */
  /** `fist` = the button punches though the hand holds seeds: it shows the fist, not the seed bag. */
  label(text: string, has: boolean, roofFacing?: number, fist?: boolean): void;
  /** C3: a spring cushion threw the avatar up (its cell and the apex in blocks). */
  bounced?(b: { x: number; y: number; z: number; apex: number }): void;
}

interface Held {
  kind: 'pending' | 'punch' | 'place' | 'plant';
  cell: RealmCell;
  face: Face;
  anchor: Screen;
  at: number;
  placed: Set<string>;
  row?: FarTarget[];
  /** HOLD AND SWEEP (punch presses on the land): the cells the finger passed over, broken one after the other (sweepQueue.ts). */
  sweep?: SweepQueue;
  /** LAND HOLD (place / plant presses): the out-of-reach cell the finger slid to; the avatar walks closer, the beat acts on arrival. */
  far?: FarTarget;

  /** The stick or keys walked while this punch was held: it aims again once they let go. */
  walked?: boolean;
}

interface FarTarget {
  kind: 'place' | 'plant';
  cell: RealmCell;
  face: Face | null;
  key: string;
}

const typing = (e: KeyboardEvent): boolean => e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);

export function createRealmInput3d(h: RealmInputHooks) {
  let tool: string | null = null;
  const match = new StairMatch();
  let preciousHinted = false;
  // Only free tops already crossed in reach may finish after release.
  const seedRow: RealmCell[] = [];
  let lastSown = -Infinity;
  let roofFacing: number | undefined;
  let previewFacing: number | undefined;
  let held: Held | { kind: 'tree'; anchor: Screen; walked?: boolean; sweep?: SweepQueue } | null = null;
  /** The press: where it went down and whether it acted (a press that did not act may still be a tap-walk). */
  let press: { at: Screen; acted: boolean; look?: Screen } | null = null;
  let actionHeld = false;
  let actionDownAt = 0;
  let lastAction = -Infinity;
  let lastRepeat = -Infinity;
  let steering = false;
  let kept: { t: RealmTarget; x: number; z: number } | null = null;
  let bed: { centre: RealmCell; x: number; z: number; seed: SeedId } | null = null;
  /** W-B3: the stick body's motion (shared stepMotion) while it moves, jumps or falls; null = standing (the walker holds the body). */
  let motion: RealmMotion | null = null;
  /** The Jump went down since the last frame. */
  let jumpPressed = false;
  /** An Action press in the air waits for the feet to clear the cell under them (one place per jump). */
  let armed = false;
  let hover: Screen | null = null;
  const keys = new Set<string>();
  const ghost = new Ghost3d(h.scene);
  /** GP3-5: one dotted punch outline per extra cell of a sweep (pooled). */
  const sweepGhosts: Ghost3d[] = [];
  const showSweep = (cells: readonly RealmCell[]): void => {
    cells.forEach((c, i) => {
      const g = (sweepGhosts[i] ??= new Ghost3d(h.scene));
      g.show({ kind: 'box', x: c.x + 0.5, y: c.y + 0.5, z: c.z + 0.5, sx: 1.02, sy: 1.02, mode: 'punch', color: '#ffffff', near: false });
    });
    for (let i = cells.length; i < sweepGhosts.length; i++) sweepGhosts[i]!.hide();
  };
  const tag = new GhostTag(h.ui);
  const hints = seedHints(h.scene, h.ui);
  const markNext = bedHighlights(h.scene);
  const ray = new THREE.Raycaster();
  let on = false;

  addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !isMoveKey(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  h.canvas.addEventListener('pointermove', (e) => {
    if (on && e.pointerType === 'mouse') hover = { x: e.clientX, y: e.clientY };
  });
  h.canvas.addEventListener('pointerleave', () => (hover = null));
  // Match core/input's snapshot even when press() is deferred or settings change mid-gesture.
  let limits = DEFAULT_TAP;
  let pointer: { id: number; down: number; elapsed: number } | undefined;
  h.canvas.addEventListener('pointerdown', (e) => {
    if (held?.kind === 'pending') endHold();
    limits = tapLimits(e.pointerType);
    pointer = { id: e.pointerId, down: e.timeStamp, elapsed: 0 };
  }, { capture: true });
  // The router can defer press until pointerup. Classify moves and lifts by event time, even after a stalled frame.
  function recordDuration(e: PointerEvent): void {
    if (pointer && pointer.id === e.pointerId) pointer.elapsed = e.timeStamp - pointer.down;
  }
  h.canvas.addEventListener('pointermove', recordDuration, { capture: true });
  h.canvas.addEventListener('pointerup', recordDuration, { capture: true });
  function cancelHold(): void {
    seedRow.length = 0;
    endHold();
  }
  h.canvas.addEventListener('pointercancel', cancelHold, { capture: true });

  const body = (): RealmBody | null => h.walker()?.body ?? null;
  const feet = (): RealmCell | null => {
    const b = body();
    return b ? feetCell(b) : null;
  };

  /** True when block (x, y, z) is cut away (see-through) right now: taps go through it, like the eye does. */
  function cutAway(x: number, y: number, z: number): boolean {
    const w = h.walker();
    if (!w) return false;
    const f = w.feet;
    const c = new THREE.Vector3(f.x, f.y + 0.9, f.z);
    const toCam = h.camera.toCamera();
    const v = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5).sub(c);
    const t = v.dot(toCam);
    if (t <= CUT_START || y + 0.5 <= f.y + CUT_ABOVE) return false;
    return v.sub(toCam.multiplyScalar(t)).length() < CUT_RADIUS - 0.25;
  }

  /** The block face under a screen point. `through` = cells the eye may look past (the blocks this drag just laid). */
  function pick(at: Screen, through?: ReadonlySet<string>): Face | null {
    const g = h.grid();
    if (!g) return null;
    ray.setFromCamera(new THREE.Vector2((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1), h.camera.camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    const hit = rayBlock(g, [o.x, o.y, o.z], [d.x, d.y, d.z], 400, through ? (x, y, z) => through.has(realmKey({ x, y, z })) || cutAway(x, y, z) : cutAway);
    // A tap on a plant's crown or trunk means that plant, not the ground behind it (fist and seeds only).
    const kind = toolKind(tool);
    const plant = (kind === 'fist' || kind === 'seed') && h.plantAt?.(ray.ray);
    if (plant && (!hit || plant.dist <= hit.dist)) return { x: plant.x, y: plant.y, z: plant.z, n: [0, 1, 0] };
    return hit && { x: hit.x, y: hit.y, z: hit.z, n: hit.n };
  }

  /** Slopes rise away from the avatar until a roof is turned or a nearby direction is copied. */
  function facingFor(cell: RealmCell): number | undefined {
    const b = body();
    if (!stairTool(tool) || !b) return undefined;
    return match.facing ?? roofFacing ?? stairFacingFrom({ x: b.x * BUILD_CELL, y: b.z * BUILD_CELL }, cell.x, cell.z);
  }

  /** The face a block tapped onto `hit` goes through: a tap on lava fills the lava cell itself. */
  function placeFace(g: RealmGrid, hit: Face): Face {
    if (getCell(g, hit.x, hit.y, hit.z) !== R_LAVA) return hit;
    return { x: hit.x - hit.n[0], y: hit.y - hit.n[1], z: hit.z - hit.n[2], n: hit.n };
  }

  /** The seed's host for the Action button: the block in front whose top is open (the floor ahead first). */
  function seedHost(g: RealmGrid, b: RealmBody, facing: { x: number; z: number }): RealmTarget | null {
    const f = feetCell(b);
    const ahead = { x: Math.floor(b.x + facing.x * 0.9), y: f.y - 1, z: Math.floor(b.z + facing.z * 0.9) };
    for (const c of [ahead, { x: f.x, y: f.y - 1, z: f.z }]) if (isSolid(g, c.x, c.y, c.z) && getCell(g, c.x, c.y + 1, c.z) === R_AIR) return { ...c, kind: 'punch', n: [0, 1, 0] };
    const t = pickTarget(g, b, facing, 'fist', h.bonus());
    return t && getCell(g, t.x, t.y + 1, t.z) === R_AIR ? { ...t, n: [0, 1, 0] } : null;
  }

  /** THE ONE TARGET for the Action button: the one in front, except that a tapped or held one stays while valid and you stand still. */
  function aim(repeated = false): RealmTarget | null {
    const g = h.grid();
    const w = h.walker();
    const b = body();
    if (!g || !w || !b) return null;
    const kind = toolKind(tool);
    if (handTool(kind)) return null; // the bucket and the can aim by themselves (realmWater3d / realmWatering3d action)
    if (kind === 'block' && motion && !motion.grounded && !steering) return airTarget();
    if (picking) {
      if (kind === 'fist' && Math.hypot(b.x - picking.x, b.z - picking.z) < KEEP_MOVE) {
        const realm = h.realm(), at = h.harvest?.now();
        const c = realm && at != null ? picking.next(realm.plants, b, at, h.bonus()) : null;
        return c ? { ...c, kind: 'punch', n: [0, 1, 0] } : null;
      }
      picking = null;
    }
    // TESTER 20 DEC C: before the bed below: the crop just planted, ripe beside you, is harvested (the next bed cell kept saying Plant).
    const sp = kind === 'seed' ? seedPunch() : null;
    if (sp) return sp;
    if (bed) {
      const realm = h.realm();
      const side = realm && tool === bed.seed && Math.hypot(b.x - bed.x, b.z - bed.z) < KEEP_MOVE
        ? nextBedCell(realm, g, b, bed.centre, bed.seed, h.bonus(), h.shovel?.(), h.flowsAt, h.otherCrops?.(), h.cropPlus?.()) : null;
      if (side) return { ...side, kind: 'punch', n: [0, 1, 0] };
      bed = null;
    }
    const beside = kind === 'fist' && !repeated ? fistRipe(g, w) : null;
    if (beside) return beside;
    const t = kept?.t;
    if (t && kept && Math.hypot(b.x - kept.x, b.z - kept.z) < KEEP_MOVE && (kind === 'seed' ? breakable(g, t.x, t.y, t.z) : (t.kind === 'punch') === (kind === 'fist') && stillValid(g, b, t, h.bonus()))) return t;
    kept = null;
    if (kind === 'seed') return seedHost(g, b, w.facing);
    const front = pickTarget(g, b, w.facing, kind === 'fist' ? 'fist' : (tool as string), h.bonus());
    return kind === 'fist' ? guideFist(g, front) ?? front : front;
  }

  /**
   * TESTER 19 DEC H1 (live: on 'Punch the marked dirt block' with turnip seeds still in hand the button read Plant and a hold on the
   * mark tried a splice): while the guide asks for a punch, seeds in hand punch the marked block in reach (Action, tap, hold).
   */
  function seedPunch(): RealmTarget | null {
    if (toolKind(tool) !== 'seed') return null;
    const c = h.guidePunch?.();
    const g = h.grid();
    const f = feet();
    if (c && g && f && breakable(g, c.x, c.y, c.z) && inRealmReach(f, c, h.bonus())) return { x: c.x, y: c.y, z: c.z, kind: 'punch', n: [0, 1, 0] };
    // TESTER 20 DEC CLARITY 3: a RIPE plant in front is harvested with seeds in hand too (a splice only takes a young plant: the button read
    // Plant and the press said 'Nothing happens' on the first harvest). The fist's own front pick decides which plant is in front.
    const b = body();
    const w = h.walker();
    if (!g || !b || !w) return null;
    const front = pickTarget(g, b, w.facing, 'fist', h.bonus());
    const host = front ? ripeHost(front) : null;
    if (host) return { ...front!, ...host, kind: 'punch' };
    // TESTER 20 DEC B (HIGH): a ripe crop right BESIDE the player (not in front) is harvested too: the button read Plant and planted again.
    const plants = h.realm()?.plants;
    const at = h.harvest?.now();
    const side = plants && f && at != null ? ripeBeside(plants, f, at, g) : null;
    return side ? { ...side, kind: 'punch', n: [0, 1, 0] } : null;
  }
  /**
   * FIRST HARVEST 23 DEC (blind playtest: Punch beside a grown turnip dug a pit): with the fist a grown crop right beside the player goes
   * before the floor (a pit), a growing plant or nothing in front. A block that stands in front or a grown plant there keeps its place, so does the guide's
   * marked block; a hold that digs is not pulled away, and a tap on the ground itself still digs.
   */
  function fistRipe(g: RealmGrid, w: RealmWalker): RealmTarget | null {
    const plants = h.realm()?.plants;
    const at = h.harvest?.now();
    const f = feet();
    const b = body();
    if (!plants || at == null || !f || !b) return null;
    const mark = h.guidePunch?.();
    if (mark && inRealmReach(f, mark, h.bonus())) return null;
    const near = ripeBeside(plants, f, at, g);
    const front = pickTarget(g, b, w.facing, 'fist', h.bonus());
    if (front && (ripeHost(front) || front.y >= f.y)) return null;
    // FARM 1 JAN: a ripe crop a step or two further still goes before digging a pit in the land's own ground (never before a built block).
    const side = near ?? (!front || sweepLook(front) !== 'block' && sweepLook(front) !== 'precious' ? ripeInReach(plants, f, at, h.bonus(), g) : null);
    return side ? { ...side, kind: 'punch', n: [0, 1, 0] } : null;
  }
  /** CLARITY 3: the host block of the grown plant `c` is (its host or its own cell), else null. */
  function ripeHost(c: RealmCell): RealmCell | null {
    const plants = h.realm()?.plants;
    const at = h.harvest?.now();
    if (!plants || at == null) return null;
    for (const host of [{ x: c.x, y: c.y, z: c.z }, { x: c.x, y: c.y - 1, z: c.z }]) {
      const plant = plants[realmKey(host)];
      if (plant) return isRipe(plant, at) ? host : null;
    }
    return null;
  }
  const ripePlantOn = (c: RealmCell): boolean => ripeHost(c) !== null;
  /** H1: `c` is the guide's punch mark while seeds are in hand; CLARITY 3: or a grown plant (harvest, never a splice). */
  function seedPunchOn(c: RealmCell): boolean {
    if (toolKind(tool) !== 'seed') return false;
    const m = h.guidePunch?.();
    return (!!m && m.x === c.x && m.y === c.y && m.z === c.z) || ripePlantOn(c);
  }

  /**
   * FIRST HOUR 18 DEC (tester: on 'Punch the marked dirt block' the Punch button only opened the young turnip's card, the marked block
   * was beside it): with the fist and NOTHING or a growing plant in front, the guide's marked block in reach is the target (the yellow
   * box moves onto it, Punch breaks it). A ripe plant or a block in front keeps its place.
   */
  function guideFist(g: RealmGrid, front: RealmTarget | null): RealmTarget | null {
    const c = h.guideBlock?.();
    const f = feet();
    if (!c || !f || !breakable(g, c.x, c.y, c.z) || !inRealmReach(f, c, h.bonus())) return null;
    if (front) {
      // the target may be the plant's host or the plant's own cell above it
      const plants = h.realm()?.plants;
      const plant = plants?.[realmKey(front)] ?? plants?.[realmKey({ x: front.x, y: front.y - 1, z: front.z })];
      const at = h.harvest?.now();
      if (!plant || at == null || isRipe(plant, at)) return null;
    }
    return { x: c.x, y: c.y, z: c.z, kind: 'punch', n: [0, 1, 0] };
  }

  function tooFar(c: RealmCell): void {
    h.fx()?.tooFar(c, h.clock());
    h.toast('Too far');
  }

  /** The action a press or tap on `hit` does with the tool now. */
  function doesOn(hit: Face): 'punch' | 'place' | 'plant' | 'walk' | 'far' {
    const g = h.grid();
    const f = feet();
    if (!g || !f) return 'far';
    const kind = toolKind(tool);
    if (handTool(kind)) return 'far'; // only without the water hook: the bucket and the can never punch or place
    if (swimOn(g, hit) && !deckTap(hit)) return 'walk'; // SWIM 26 DEC: a block still builds on the water; the rod and the bucket had their turn
    const near = inRealmReach(f, hit, h.bonus());
    const walk = tapWalkOn(h.moveMode());
    const plantHere = h.realm()?.plants[realmKey(hit)] !== undefined;
    if (seedPunchOn(hit)) return near || walk ? 'punch' : 'far'; // H1: seeds in hand punch the guide's punch mark
    if (near) {
      if (kind === 'seed') return plantHere || hit.n[1] === 1 ? 'plant' : 'place';
      if (kind === 'block') return 'place';
      // The fist: intentOf (the floor further than the next cell walks, with tap-to-walk on); a plant is punched (harvest).
      const intent = walk ? intentOf(f, hit, 'fist', h.bonus()) : 'punch';
      return plantHere ? 'punch' : intent === 'walk' ? 'walk' : 'punch';
    }
    // NB2: a plant out of reach is harvested (fist) or spliced (seed) after the API walks closer, never walked ONTO.
    if (walk && plantHere && (kind === 'fist' || kind === 'seed')) return kind === 'fist' ? 'punch' : 'plant';
    return walk && hit.n[1] === 1 && standOn(g, hit) ? 'walk' : walk ? (kind === 'fist' ? 'punch' : kind === 'seed' ? 'plant' : 'place') : 'far';
  }

  function sow(cell: RealmCell, quiet: boolean, start: boolean): void {
    const b = body();
    const seed = tool;
    if (start) bed = null;
    const grid = h.grid();
    void h.act('plant', cell, null, quiet).then(result => {
      if (start && result?.kind === 'planted' && on && b && grid === h.grid() && seed === tool && seed && isSeedId(seed) && isFoodSeed(seed)) {
        bed = { centre: cell, x: b.x, z: b.z, seed };
      }
    });
  }

  // A deliberate press on ripe food starts a pass. At its end keep the ground protected until the player steps
  // away, changes tool or chooses a different target. A held press cannot advance the pass.
  let picking: ReturnType<typeof ripeBed> = null;
  let pickingBusy = false;
  const pendingPicks: { host: RealmCell | null; patch: NonNullable<ReturnType<typeof ripeBed>> }[] = [];
  /** The button's last press with seeds in hand was a punch (the guide's block, a ripe crop). */
  let seedPunched = false;
  let pickedAt = 0;
  // A held mining gesture ends at a plant. Even an unripe or spliced crop can disappear
  // before the next beat, when a second punch would hit its supporting block.
  function stopAtPlant(cell: RealmCell): boolean {
    if (!h.realm()?.plants[realmKey(cell)]) return false;
    held = kept = null;
    actionHeld = false;
    return true;
  }
  /** The row is picked and the finger rests: the round ends by itself, the button is the hand's again (it stayed 'Done' until a step). */
  function endPicking(): void {
    if (!picking || pickingBusy || actionHeld || held || h.clock() - Math.max(pickedAt, lastAction) < PICK_REST_S) return;
    const realm = h.realm(), b = body(), at = h.harvest?.now();
    if (!realm || !b || at == null || !picking.next(realm.plants, b, at, h.bonus())) picking = null;
  }
  function pickCrop(cell: RealmCell, direct: boolean): boolean {
    stopAtPlant(cell);
    const b = body(), realm = h.realm(), at = h.harvest?.now();
    if (!b || !realm || at == null || !h.harvest) return false;
    const host = { x: cell.x, y: cell.y, z: cell.z };
    if (direct && picking?.contains(host) && !realm.plants[realmKey(host)]) {
      held = kept = null;
      return true;
    }
    if (direct || !picking) picking = ripeBed(realm.plants, host, b, at, h.bonus());
    if (!picking) return false;
    pickedAt = h.clock();
    held = kept = null;
    actionHeld = false;
    const next = picking.next(realm.plants, b, at, h.bonus());
    if (!next || realmKey(next) !== realmKey(host)) return true;
    // A tap names one plant. The Harvest button advances through the original bed after impact.
    if (pendingPicks.length < HIT_QUEUE_MAX) pendingPicks.push({ host: direct ? host : null, patch: picking });
    drainPicks();
    return true;
  }

  // Keep taps separate from mining. Recheck ripeness, planting time and reach before each punch.
  function drainPicks(): void {
    if (!pendingPicks.length || pickingBusy || h.busy() || !h.harvest || h.harvest.ready?.() === false) return;
    const b = body(), realm = h.realm(), at = h.harvest.now();
    if (!b || !realm || at == null) return;
    while (pendingPicks.length) {
      const { host, patch } = pendingPicks.shift()!;
      const next = patch.next(realm.plants, b, at, h.bonus());
      if (!next || (host && realmKey(next) !== realmKey(host))) continue;
      pickingBusy = true;
      void h.harvest.pick(next).finally(() => { pickingBusy = false; });
      return;
    }
  }

  function run(kind: 'punch' | 'place' | 'plant', hit: Face, quiet: boolean): void {
    const g = h.grid();
    if (!g) return;
    if (kind === 'place' && toolKind(tool) === 'seed') {
      // A seed on a side face plants on the block's top only: say so.
      if (!quiet) h.toast('Seeds go on the top of a block.');
      return;
    }
    if (kind === 'place') {
      const face = placeFace(g, hit);
      void h.act('place', placeCellOf(face), face, quiet);
    } else if (kind === 'plant') sow({ x: hit.x, y: hit.y, z: hit.z }, quiet, true);
    else {
      // TESTER 18 DEC H2: a press that starts on a ripe crop harvests it (pickCrop clears `held`), but the press stays a sweep: dragging
      // on over other ripe crops or placed blocks takes them too. The crop itself is pickCrop's job, so the sweep starts after it.
      const sweeping = held?.kind === 'punch' && held.sweep ? held : null;
      // AUDIT 27 DEC: also from a ripe block-seed or spliced crop (one punch takes it); a young plant still ends the press.
      const ripe = ripePlantOn(hit);
      const picked = pickCrop(hit, true);
      if (sweeping && held === null && (picked || ripe)) {
        sweeping.sweep!.current = null;
        sweeping.sweep!.currentLook = null;
        held = sweeping;
      }
      // Initial presses and walk-up taps never hit a precious block. Only repeat() can do that.
      if (!picked && sweepLook(hit) !== 'precious') void h.act(kind, { x: hit.x, y: hit.y, z: hit.z }, null, quiet);
    }
  }

  /** The selected block extends a deck above source water. */
  function deckTap(hit: Face): boolean {
    if (!tool || !isBlockId(tool) || hit.n[1] !== 1) return false;
    const g = h.grid();
    return !!g && islandGen(g.gen) && getCell(g, hit.x, hit.y, hit.z) === R_WATER;
  }

  /** Water play usually takes the tap. For building, use the same face placement and support checks as on dry land. */
  function castAt(hit: Face, stickTap = false): boolean {
    if (deckTap(hit)) {
      if (!stickTap) return false; // normal press handles reach, dragging and release
      if (doesOn(hit) === 'far') tooFar(hit);
      else run('place', hit, false);
      return true;
    }
    if (h.water) return h.water.tap(hit, tool, stickTap);
    const g = h.grid();
    const w = h.walker();
    if (!g || !w || !h.pond || !h.walkArrive || getCell(g, hit.x, hit.y, hit.z) !== R_WATER) return false;
    h.pond.tap({ scene: h.scene, grid: g, from: w.cell, water: { x: hit.x, z: hit.z }, walk: h.walkArrive });
    return true;
  }

  /** The fishing rod is in the hand and nothing else is: the button fishes, it never punches. */
  const rodOut = (): boolean => tool === null && h.rod?.() === true;
  /** The water for the rod's button: the nearest cell, those in front first. */
  function rodWater(): RealmCell | null {
    const g = h.grid(), b = body(), w = h.walker();
    if (!g || !b || !w) return null;
    const fx = Math.floor(b.x), fy = Math.floor(b.y + 0.01), fz = Math.floor(b.z);
    let best: RealmCell | null = null;
    let score = Infinity;
    for (let dx = -ROD_REACH; dx <= ROD_REACH; dx++) for (let dz = -ROD_REACH; dz <= ROD_REACH; dz++) {
      const y = bankWaterY(g, fx + dx, fz + dz, fy);
      if (y === null) continue;
      const s = Math.hypot(dx, dz) - (dx * w.facing.x + dz * w.facing.z) * 0.5;
      if (s < score) { score = s; best = { x: fx + dx, y, z: fz + dz }; }
    }
    return best;
  }

  /** T15D-2: the last pick's ray met a way in or out before any block: walk to it (it fires there). True = handled. */
  function wayTapped(hit: Face | null): boolean {
    if (!wayMet(hit)) return false;
    h.wayTap?.();
    return true;
  }

  /** The last pick's ray meets a way in or out before the block it hit. */
  function wayMet(hit: Face | null): boolean {
    const dist = h.wayHit?.(ray.ray) ?? null;
    return dist !== null && (!hit || faceDist(hit) >= dist);
  }
  /** How far along the last pick's ray this face lies. */
  const faceDist = (hit: Face): number =>
    new THREE.Vector3(hit.x + 0.5 + hit.n[0] / 2, hit.y + 0.5 + hit.n[1] / 2, hit.z + 0.5 + hit.n[2] / 2).sub(ray.ray.origin).dot(ray.ray.direction);

  function walkTo(at: Face): void {
    const lamp = h.lampHit?.(ray.ray);
    const hit: Face = lamp && lamp.dist <= faceDist(at) ? { ...lamp.cell, n: [0, 1, 0] } : at;
    const g = h.grid();
    if (!g || steering || (motion !== null && !motion.grounded)) return; // no tap-walk from the air
    const goal = swimOn(g, hit) ?? standOn(g, hit) ?? placeCellOf(hit);
    h.walkTo(goal);
  }

  /**
   * The stick (analog) or else the keys, both screen directions: free movement with wall slide, auto hop and ledge stop, and (W-B3) the
   * real jump: shared stepMotion runs while the stick is pushed, a Jump is pending or the body is in the air (gravity, coyote, buffer).
   */
  function steer(dt: number): void {
    const g = h.grid();
    const w = h.walker();
    if (!g || !w) return;
    const v = moveInput();
    const was = steering;
    steering = v.m > 0;

    const jump = jumpPressed;
    jumpPressed = false;
    if (!steering && !jump && (motion === null || motionIdle(motion))) {
      // Standing still with no floor (or a block round the feet): fall or step up by itself.
      const rest = w.walking ? null : restMotion(g, w.body);
      if (!rest) {
        motion = null; // the next step starts from the walker again (a tap-walk may move it meanwhile)
        if (was) h.stopped();
        return;
      }
      motion = rest;
    }
    if (w.walking) w.stop();
    if (steering && h.pond?.fishing) h.pond.stop(); // W6: walking away brings the pond line in
    if (motion === null || motion.grounded) motion = { ...motionOf(settle(g, w.body)), bufMs: motion?.bufMs ?? Infinity };
    const toCam = h.camera.toCamera();
    const dir = groundDir(v.x, v.y, toCam.x, toCam.z);
    const d = steering ? REALM_MOVE_SPEED * v.m * dt * (motion.grounded && swimming(g, bodyOfMotion(motion)) ? REALM_SWIM_SPEED : 1) : 0;
    const from = motion;
    const res = stepMotion(g, from, dir.x * d, dir.z * d, dt * 1000, jump, { ledgeStop: true, push: v.m, noHop: h.hopPaused(h.clock()) });
    motion = res.m;
    if (res.bounce) h.bounced?.(res.bounce);
    const to = bodyOfMotion(motion);
    if (res.jumped && !res.bounce) audio3d.act('hop');
    if (res.landed && !swimming(g, to)) audio3d.land(); // into water: the splash (swim3d)
    const stand = motion.grounded ? standCell(g, to) : feetCell(to);
    if (Math.hypot(to.x - from.x, to.z - from.z) > 1e-4) w.moveFree(to, stand);
    else {
      // Against a wall (or straight up and down): stand and face the push (it becomes the target).
      w.standFree(to, stand);
      if (steering) w.faceTo(to.x + dir.x, to.z + dir.z);
    }
    w.setAir(motion.grounded ? null : motion.h);
    if (res.landed) armed = false;
    if (res.landed && !steering) h.stopped();
    else if (to.x !== from.x || to.z !== from.z || motion.h !== from.h) h.moved();
  }

  /** W-B3 AIRBORNE BUILD: in the air with a block tool and the stick idle, the target is the cell under the feet (shared airPlaceTarget). */
  function airTarget(): RealmTarget | null {
    const g = h.grid();
    if (!g || !motion || motion.grounded || steering || toolKind(tool) !== 'block') return null;
    return airPlaceTarget(g, motion);
  }

  /** In the air with a block tool and the stick idle: the under-feet place (one per jump) once the feet clear the cell. */
  function airPlace(): void {
    if (!motion || motion.grounded || motion.placed || steering || toolKind(tool) !== 'block' || h.busy()) return;
    if (!armed && !actionHeld) return;
    const t = airTarget();
    if (!t) return;
    armed = false;
    motion = { ...motion, placed: true };
    kept = null;
    void h.act('place', t, { x: t.x - t.n[0], y: t.y - t.n[1], z: t.z - t.n[2], n: t.n }, true);
  }

  function actOnTarget(repeated: boolean): void {
    const rested = h.clock() - lastAction >= PICK_REST_S;
    lastAction = h.clock();
    const kind = toolKind(tool);
    if (repeated && kind === 'seed' && !seedPunch()) return;
    if (handTool(kind)) {
      if (!repeated) h.water?.action();
      return;
    }
    if (kind === 'block' && motion && !motion.grounded && !steering) {
      // W-B3: in the air the press arms the under-feet place; airPlace fires it once the feet clear the cell (this frame or later).
      armed = !motion.placed;
      airPlace();
      return;
    }
    if (rodOut()) {
      if (repeated) return;
      const c = rodWater();
      if (!c || !castAt({ ...c, n: [0, 1, 0] })) h.toast('No water near.');
      return;
    }
    const t = aim(repeated);
    if (kind === 'fist' && picking && (!t || repeated)) { actionHeld = false; return; }
    if (kind === 'fist' && t && (repeated ? stopAtPlant(t) : pickCrop(t, false))) return;
    // CLARITY 3: seeds in hand on a grown plant harvest it the same way (never a punch at its soil, never a splice)
    const ripeT = kind === 'seed' && t ? ripeHost(t) : null;
    if (ripeT) seedPunched = true;
    if (ripeT && (repeated ? stopAtPlant(ripeT) : pickCrop(ripeT, false))) return;
    if (!t) {
      if (!repeated) h.toast(kind === 'fist' ? 'Nothing to punch in front.' : kind === 'seed' ? 'No block top in front to plant on.' : 'No free spot in front.');
      return;
    }
    const punch = kind === 'fist' || seedPunchOn(t);
    if (kind === 'seed' && !punch && seedPunched && !rested) {
      if (!repeated) h.toast('Pause a moment, then plant.'); // still tapping Punch: the seeds stay in the hand
      return;
    }
    seedPunched = kind === 'seed' && punch;
    const b = body();
    if (b) kept = { t, x: b.x, z: b.z };
    if (punch && waitingForHold(t, actionDownAt)) return;
    if (punch) void h.act('punch', t, null, repeated);
    else if (kind === 'seed') sow(t, repeated, !bed);
    // A place target is the free cell; the face is the block it rests on, looking into the cell.
    else void h.act('place', t, { x: t.x - t.n[0], y: t.y - t.n[1], z: t.z - t.n[2], n: t.n }, repeated);
  }

  /** HOLD AND SWEEP: what a swept cell holds now (sweepQueue.ts decides what a passing drag takes). */
  function sweepLook(c: RealmCell): SweepLook {
    const g = h.grid();
    const realm = h.realm();
    if (!g || !realm) return 'none';
    const plant = realm.plants[realmKey(c)];
    if (plant) {
      const at = h.harvest?.now();
      return at != null && isRipe(plant, at) ? 'ripe' : 'growing';
    }
    if (!breakable(g, c.x, c.y, c.z)) return 'none';
    const id = realmBlockId(kindOf(g, c.x, c.y, c.z));
    if (id && isPreciousBlock(id)) return 'precious';
    // TESTER 18 DEC M1: the land's own untouched ground (same kind as the seed made it) is 'ground': a drag digs it only from a ground press.
    return getCell(g, c.x, c.y, c.z) === baseCell(g.gen, g.seed, c.x, c.y, c.z) ? 'ground' : 'block';
  }

  function waitingForHold(c: RealmCell, downAt: number): boolean {
    return h.clock() - downAt < PRECIOUS_HOLD_MS / 1000 && sweepLook(c) === 'precious';
  }

  /** A held press or the Action button repeats at the beat; the finger's target stays its world cell. */
  function repeat(): void {
    drainSeedRow();
    const now = h.clock();
    if (actionHeld && now - lastAction >= REPEAT_MS / 1000 && !h.busy()) actOnTarget(true);
    if (!held || held.kind === 'tree' || held.kind === 'pending' || held.walked) return;
    if (held.far) return reachStep(held, now);
    if (held.kind === 'place') return drainBlockRow(held);
    repeatPunch(now);
  }

  function repeatPunch(now: number): void {
    if (held?.kind !== 'punch' || now - lastRepeat < REPEAT_MS / 1000 || h.busy()) return;
    const g = h.grid();
    const f = feet();
    if (!g || !f) return;
    if (held.sweep && h.sweepHit) {
      // HOLD AND SWEEP: the block in work until it is gone, then the next swept one; out of reach the avatar walks closer first.
      const t = sweepTarget(held.sweep, sweepLook);
      if (!t || waitingForHold(t, held.at)) return;
      held.cell = t;
      if (!inRealmReach(f, t, h.bonus()) && h.walker()?.walking) return; // on the way: the beat waits for the arrival
      lastRepeat = now;
      const q = held.sweep;
      void h.sweepHit(t).then((r) => {
        // A swept cell that cannot be had (no way there, a plant's rule, a protected plot ...) is dropped, not tried every beat.
        if (r?.kind === 'refused' && r.problem !== 'cooldown' && q.current === t) {
          q.current = null;
          q.currentLook = null;
        }
      });
      return;
    }
    const c = held.cell;
    if (stopAtPlant(c) || !breakable(g, c.x, c.y, c.z) || waitingForHold(c, held.at)) return;
    if (!inRealmReach(f, c, h.bonus())) return;
    lastRepeat = now;

    void h.act('punch', c, null, true);
  }

  // Unlike sowing, building stops on release, so the queue belongs to the hold.
  function drainBlockRow(hd: Held): void {
    if (!hd.row?.length || h.busy() || h.clock() - hd.at < PLACE_MS / 1000) return;
    const f = feet();
    if (!f) return;
    while (hd.row.length) {
      const t = hd.row.shift()!;
      if (!inRealmReach(f, t.cell, h.bonus())) continue;
      hd.at = h.clock();
      void h.act('place', t.cell, t.face, true);
      return;
    }
  }

  function drainSeedRow(): void {
    if (!seedRow.length || h.busy() || h.clock() - lastSown < PLACE_MS / 1000) return;
    const g = h.grid(), realm = h.realm(), b = body();
    if (!g || !realm || !b || !tool || !isSeedId(tool) || isSaplingId(tool)) {
      seedRow.length = 0;
      return;
    }
    while (seedRow.length) {
      const cell = seedRow.shift()!;
      // A wide hoe, another crop or a step away can invalidate a queued top.
      if (realmPlantProblem(realm, g, cell, tool, b, h.bonus(), h.otherCrops?.(), h.cropPlus?.()) !== null) continue;
      lastSown = h.clock();
      void h.act('plant', cell, null, true);
      return;
    }
  }

  /** LAND HOLD: what a held place / plant finger wants at `hit`, before checking reach (null = nothing to do there; the API decides for real). */
  function dragTarget(hd: Held, hit: Face, g: RealmGrid): FarTarget | null {
    if (hd.kind === 'plant') {
      const realm = h.realm();
      const k = realmKey(hit);
      if (hit.n[1] !== 1 || !tool || !isSeedId(tool) || isSaplingId(tool) || !realm || hd.placed.has(k) || realm.plants[k]) return null;
      // body null: every rule but reach (bedrock, lava, protected plot, cap, soil ... refuse here as on a tap)
      if (realmPlantProblem(realm, g, hit, tool, null, h.bonus(), h.otherCrops?.(), h.cropPlus?.()) !== null) return null;
      return { kind: 'plant', cell: { x: hit.x, y: hit.y, z: hit.z }, face: null, key: k };
    }
    if (hd.kind !== 'place') return null;
    const face = placeFace(g, hit);
    const cell = placeCellOf(face);
    const k = realmKey(cell);
    return hd.placed.has(k) ? null : { kind: 'place', cell, face, key: k };
  }

  /** LAND HOLD: one quiet try at the far target: the API walks the avatar closer ('walk'), acts when already in reach, or refuses (dropped). */
  function goFar(hd: Held, t: FarTarget): void {
    lastRepeat = h.clock();
    void h.reachFor?.(t.kind, t.cell, t.face).then((r) => {
      if (!r || hd.far !== t || r.kind === 'walk') return; // busy: the beat tries again; walking: the beat acts on arrival
      hd.far = undefined;
      if (r.kind !== 'refused') {
        hd.placed.add(t.key);
        hd.at = h.clock();
      }
    });
  }

  /** LAND HOLD beat: on the way it waits; arrived in reach it places / plants the far cell; still short it asks the way again. */
  function reachStep(hd: Held, now: number): void {
    const t = hd.far;
    const f = feet();
    if (!t || !f || h.busy() || h.walker()?.walking || now - lastRepeat < REPEAT_MS / 1000) return;
    if (!inRealmReach(f, t.cell, h.bonus())) return goFar(hd, t);
    lastRepeat = now;
    hd.far = undefined;
    hd.placed.add(t.key);
    hd.at = h.clock();
    void h.act(t.kind, t.cell, t.face, true).then((r) => {
      if (!r) hd.placed.delete(t.key); // busy: a later slide over it tries again
    });
  }

  function moveInput(): StickVec {
    const s = h.stick();
    if (s.m > 0) return s;
    const k = keysDir(keys);
    return { x: k.x, y: k.y, m: Math.hypot(k.x, k.y) };
  }

  // One gesture for mouse and touch. Only pending can start a placement.
  // Event          Block in hand                        Fist
  // Press          Pending preview                      Punch or chop
  // Hold           Punch a built block, stop on ground  Repeat
  // Slide early    Start a row (except precious stock)  Sweep or chop
  // Slide breaking Both hands switch between sweep and chop. A miss leaves the tree silent.
  // Walk           Drop pending/row. Pause any punch/chop and retarget when walking stops.
  // Release        Only a short pending tap places once. All states return to idle.
  // Cancel         Return to idle without acting.
  let breakTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleBreak(hd: Held): void {
    const deadline = (pointer?.down ?? performance.now()) + limits.ms;
    const start = () => {
      if (held === hd && hd.kind === 'pending') advanceHold('timeout');
    };
    breakTimer = setTimeout(() => {
      // After a stall, give queued input (especially a short pointerup) a turn first.
      if (held !== hd || hd.kind !== 'pending') return;
      if (performance.now() - deadline > 32) breakTimer = setTimeout(start, 16);
      else start();
    }, Math.max(0, deadline - performance.now()));
  }

  function endHold(): void {
    clearTimeout(breakTimer);
    if (held?.kind === 'tree') h.releaseTree?.();
    held = null;
  }

  function tapOrStartRow(hd: Held, at: Screen, released: boolean): void {
    if (Math.hypot(at.x - hd.anchor.x, at.y - hd.anchor.y) < limits.px) {
      if (released) return run('place', hd.face, false);
      if (sweepLook(hd.cell) === 'precious') {
        const hit = pick(at);
        if (!hit || realmKey(hit) !== realmKey(hd.cell)) endHold();
      }
      return;
    }
    if (tool && isPreciousBlock(tool)) {
      if (!preciousHinted) h.toast(PRECIOUS_LINE_TOAST);
      preciousHinted = true;
      endHold();
      return;
    }
    hd.kind = 'place';
    hd.at = h.clock();
    const g = h.grid();
    if (g) hd.placed.add(realmKey(placeCellOf(placeFace(g, hd.face))));
    run('place', hd.face, false);
  }

  /** True when the gesture consumed the event. Otherwise move() handles the existing row or sweep. */
  function advanceHold(event: 'press' | 'timeout' | 'frame' | 'slide' | 'release', at?: Screen, tap = false): boolean {
    const hd = held;
    if (!hd) return false;
    // A stick/key event can arrive before steer() runs in the next frame.
    const walking = steering || (event !== 'frame' && moveInput().m > 0) ||
      (hd.kind === 'pending' && h.walker()?.walking);
    if (event === 'release' && (hd.kind !== 'pending' || walking)) {
      endHold();
      return true;
    }
    if (hd.kind === 'plant') return false;
    if (walking) {
      if (hd.kind === 'pending' || hd.kind === 'place') endHold();
      else {
        if (hd.kind === 'tree') h.releaseTree?.();
        hd.walked = true;
        if (at) hd.anchor = at;
      }
      return true;
    }
    if (hd.kind === 'place') return false;
    if (hd.kind === 'pending') {
      if (event === 'press') {
        scheduleBreak(hd);
        return true;
      }
      if (event === 'frame') return true;
      if (event !== 'timeout' && (pointer?.elapsed ?? 0) < limits.ms) {
        // The final displacement may arrive only on pointerup.
        if (at) tapOrStartRow(hd, at, event === 'release' && (!!pointer || tap));
        if (event === 'release') endHold();
        return event !== 'slide' || hd.kind === 'pending';
      }
      const look = sweepLook(hd.cell);
      if (look !== 'block' && look !== 'precious') {
        endHold();
        return true;
      }
      hd.kind = 'punch';
      hd.at = h.clock(); // precious blocks require their own extra hold
      const b = body();
      if (b) kept = { t: { ...hd.cell, kind: 'punch', n: hd.face.n }, x: b.x, z: b.z };
      if (h.sweepHit) hd.sweep = startSweep(hd.cell, look);
      lastRepeat = -Infinity;
      repeatPunch(hd.at);
      if (event === 'release') {
        endHold();
        return true;
      }
    }
    const resume = hd.walked;
    hd.walked = false;
    if (!at && !resume) return false;
    const point = at ?? hd.anchor;
    const hit = pick(point);
    if (h.slideTree?.(point, hit)) {
      held = { kind: 'tree', anchor: point, sweep: hd.sweep };
      return true;
    }
    if (hd.kind === 'tree') {
      // Stop chopping even on a miss. Keep the floor intact between trees.
      h.releaseTree?.();
      hd.anchor = point;
      const look = hit && sweepLook(hit);
      const f = feet();
      if (hit && f && (look === 'ripe' || (look === 'block' && hit.y >= f.y))) {
        const cell = { x: hit.x, y: hit.y, z: hit.z };
        // Leaving a tree redirects the same press, just like walking. Keep its crop history.
        const sweep = hd.sweep ?? startSweep(cell, look);
        if (hd.sweep) redirectSweep(sweep, cell, look);
        held = { kind: 'punch', cell, face: hit, anchor: point, at: h.clock(), placed: new Set(), sweep };
      }
      return true;
    }
    if (resume) {
      hd.anchor = point;
      aimAgain(hd, hit);
      return true;
    }
    return false;
  }

  /** After walking with the stick or keys a held punch takes what is under the finger now, else what is in front; never a precious one. */
  function aimAgain(hd: Held, under: Face | null): void {
    const g = h.grid(), b = body(), w = h.walker(), f = feet();
    if (!g || !b || !w || !f) return endHold();
    const digs = hd.sweep?.digs ?? (sweepLook(hd.cell) === 'ground');
    const takeable = (c: RealmCell | null): c is RealmCell => {
      if (!c || !inRealmReach(f, c, h.bonus())) return false;
      const look = sweepLook(c);
      return look === 'block' || look === 'ripe' || (digs && look === 'ground');
    };
    const next = takeable(under) ? under : pickTarget(g, b, w.facing, 'fist', h.bonus());
    const target = takeable(next) ? next : null;
    if (hd.sweep) redirectSweep(hd.sweep, target, target ? sweepLook(target) : 'none');
    if (target) hd.cell = { x: target.x, y: target.y, z: target.z };
    else if (!hd.sweep) endHold();
  }

  /** The aim box or the ghost is on screen: the guide's mark steps away (realm3d.ts). */
  let aimShows = false;
  /** The ghost: what a tap or the Action button would do now (PC: under the mouse; touch: the target in front). */
  function showGhost(): RealmTarget | null {
    hints.hide();
    markNext([]);
    const g = h.grid();
    const realm = h.realm();
    const b = body();
    const fx = h.fx();
    showSweep([]);
    aimShows = false;
    if (!g || !realm || !b || !fx) return null;
    const kind = toolKind(tool);
    if (handTool(kind) || rodOut() || h.pond?.fishing) { // the rod (or a line out): no yellow block to act on
      tag.hide();
      ghost.hide();
      fx.target(null);
      return null;
    }
    let target = aim(actionHeld);
    const hv = hover ? pick(hover) : null;
    const leads = aimLeads(h.landMark?.() ?? null, { acting: !!held || actionHeld || !!picking, block: kind === 'block', pointing: !!hv });
    const now = h.harvest?.now();
    if (leads && kind === 'seed' && now != null && !h.busy() && isFoodSeed(tool as SeedId)) {
      hints.field(realm, g, tool as SeedId, b, h.bonus(), h.otherCrops?.() ?? 0, now, h.cropPlus?.());
      // Keep the Action destination visible even when the mouse points elsewhere.
      if (bed && target && !seedPunchOn(target)) markNext([target]);
    }
    if (hv && !held && !actionHeld && !picking) {
      if (kind === 'block') {
        const face = placeFace(g, hv);
        target = { ...placeCellOf(face), kind: 'place', n: face.n };
      } else if (kind === 'seed' && hv.n[1] !== 1 && !realm.plants[realmKey(hv)] && !seedPunchOn(hv)) {
        target = null;
      } else if (breakable(g, hv.x, hv.y, hv.z)) target = { x: hv.x, y: hv.y, z: hv.z, kind: 'punch', n: hv.n };
    }
    if (held?.kind === 'punch') target = { ...held.cell, kind: 'punch', n: held.face.n };
    if (held?.kind === 'pending') {
      const face = placeFace(g, held.face);
      target = { ...placeCellOf(face), kind: 'place', n: face.n };
    }
    tag.hide();
    ghost.hide();
    if (!leads) { // the guide's mark is the one highlight; the button and a tap still work on the target
      fx.target(null);
      return target;
    }
    aimShows = target !== null;
    const sample = hv && !held && !actionHeld && stairSample(g, hv, tool);
    if (hv && sample && inRealmReach(feetCell(b), hv, h.bonus())) {
      fx.target(null);
      const p = h.camera.toScreen(new THREE.Vector3(hv.x + 0.5, hv.y + 1.1, hv.z + 0.5));
      tag.show(match.facing === sample.facing ? 'Tap to cancel' : 'Tap to match direction', p.x, p.y);
      return target;
    }
    if (!target) {
      fx.target(null);
      return null;
    }
    if (kind === 'fist' || (target.kind === 'punch' && (held?.kind === 'punch' || seedPunchOn(target)))) {
      fx.target(target);
      if (!picking && target.kind === 'punch' && h.sweepCells) showSweep(h.sweepCells(target, b));
      return target;
    }
    // A seed on a young plant splices into it (the API's realmPlant): no refusal tag for 'taken' there.
    const sapling = kind === 'seed' && isSaplingId(tool as string);
    const splice = kind === 'seed' && !sapling ? realm.plants[realmKey(target)] : undefined;
    if (splice && (splice.with || !recipeFor(splice.seed, tool as SeedId))) {
      fx.target(null);
      const p = h.camera.toScreen(new THREE.Vector3(target.x + 0.5, target.y + 2, target.z + 0.5));
      const reason = splice.with ? 'Already mixed' : splice.seed === tool ? 'Same seed. Tap to inspect' : 'These seeds cannot mix';
      tag.show(reason, p.x, p.y);
      return target;
    }
    const problem = sapling ? realmSaplingProblem(realm, g, target, tool as string, now ?? 0, b, h.bonus())
      : splice ? null
      : kind === 'seed' ? realmPlantProblem(realm, g, target, tool as SeedId, b, h.bonus(), h.otherCrops?.(), h.cropPlus?.())
      : ((tool === WORLD_LOCK_ID && h.lockProblem?.()) || realmPlaceProblem(realm, g, target, b, h.bonus(), tool));
    if (kind === 'seed') {
      fx.target(problem === null || problem === 'reach' ? target : null);
      if (splice && now != null && !held && !actionHeld && !h.busy()) {
        const p = h.camera.toScreen(new THREE.Vector3(target.x + 0.5, target.y + 2, target.z + 0.5));
        hints.mix(splice, tool as SeedId, h.foundPairs?.() ?? [], now, p.x, p.y);
      }
      if (!sapling && !splice && h.rowCells && (problem === null || problem === 'reach')) showSweep(h.rowCells(target, b));
    } else {
      fx.target(null);
      const stairs = getBlockType(tool as string).shape === 'stairs';
      ghost.show({
        kind: stairs ? 'stairs' : isRoofBlock(tool as string) ? 'roof' : 'box',
        x: target.x + 0.5,
        y: target.y + 0.5,
        z: target.z + 0.5,
        sx: 1.002,
        sy: 1.002,
        facing: facingFor(target),
        mode: problem && problem !== 'reach' ? 'bad' : 'place',
        color: hex(blockLook(tool as string).base),
        near: problem !== 'reach',
      });
      if (stairs) ghost.group.scale.set(1 / 0.96, 1 / 0.6, 1 / 0.96);
    }
    const text = problem && problem !== 'reach' ? REFUSAL_TAGS[problem] ?? (problem === 'support' ? 'Needs a block beside' : null) : null;
    if (text) {
      const p = h.camera.toScreen(new THREE.Vector3(target.x + 0.5, target.y + 1.1, target.z + 0.5));
      tag.show(text, p.x, p.y);
    }
    return target;
  }

  return {
    get tool(): string | null {
      return tool;
    },
    facingFor,
    rotateRoof(): void {
      if (!on || !tool || !isRoofBlock(tool) || h.busy() || held || actionHeld) return;
      // Keep the new pitch direction across a whole row, even when the avatar walks around it.
      roofFacing = ((match.facing ?? roofFacing ?? previewFacing ?? 0) + 1) % 4;
      match.clear();
    },
    get aimShows(): boolean {
      return aimShows;
    },
    clearMatch: () => match.clear(),
    /** The block face under a screen point (e2e, the same pick a press uses). */
    pick: (at: Screen) => pick(at),
    select(id: string | null): void {
      if (tool !== id) {
        pendingPicks.length = 0;
        seedRow.length = 0;
        picking = null;
        bed = null;
        match.clear();
        roofFacing = previewFacing = undefined;
        // A held Plant must not become Punch when the last seed leaves the hand.
        actionHeld = false;
        armed = false;
      }
      if (on && stairTool(id) && !isRoofBlock(id) && firstHint('build.stairs')) {
        h.toast('Tap any stair top to copy its direction.');
      }
      tool = id;
      kept = null;
      endHold();
    },
    reset(): void {
      pendingPicks.length = 0;
      seedRow.length = 0;
      hints.hide();
      markNext([]);
      picking = null;
      bed = null;
      match.clear();
      roofFacing = previewFacing = undefined;
      endHold();
      press = null;
      actionHeld = false;
      kept = null;
      steering = false;
      motion = null;
      jumpPressed = false;
      armed = false;
      keys.clear();
      hover = null;
      ghost.hide();
      showSweep([]);
      tag.hide();
      on = false;
    },
    stopSteer(keepTree = false): void {
      seedRow.length = 0;
      // The tree waits for its own approach walk. Release still cancels repeats en route.
      if (!keepTree || held?.kind !== 'tree') endHold();
    },
    /** A press: a block in reach acts at once and owns the press; else it may be a tap-walk on release. Always claimed. */
    press(at: Screen): boolean {
      seedRow.length = 0;
      on = true;
      endHold();
      press = { at, acted: false };
      const hit = pick(at);
      // W6 POND: while a pond line is out a press is the reel press; a press on the water walks to the bank and casts.
      if (h.pond?.fishing && h.pond.press()) {
        press.acted = true;
        return true;
      }
      // A way in or out within reach: the press never punches or builds behind it, the release walks there (wayTapped).
      if (wayMet(hit)) return true;
      if (hit && castAt(hit)) {
        press.acted = true;
        return true;
      }
      if (!hit) return true;
      const does = doesOn(hit);
      const f = feet();
      if (does === 'walk' || does === 'far' || !f || !inRealmReach(f, hit, h.bonus())) return true;
      press.acted = true;
      const g = h.grid();
      const sample = g && stairSample(g, hit, tool);
      if (sample && g) {
        if (!h.busy() && !actionHeld) {
          roofFacing = undefined;
          void match.take(sample, h.stairStock, () => {
            const now = feet();
            return !h.busy() && !!now && h.grid() === g && inRealmReach(now, hit, h.bonus()) && stairSample(g, hit, tool)?.facing === sample.facing;
          }, h.toast);
        }
        return true;
      }
      h.walker()?.stop();
      held = { kind: does, cell: { x: hit.x, y: hit.y, z: hit.z }, face: hit, anchor: at, at: h.clock(), placed: new Set() };
      if (does === 'punch') {
        const b = body();
        if (b) kept = { t: { ...held.cell, kind: 'punch', n: hit.n }, x: b.x, z: b.z };
        lastRepeat = h.clock();
        if (h.sweepHit) held.sweep = startSweep(held.cell, sweepLook(held.cell));
      }
      if (does === 'place' && toolKind(tool) === 'block') {
        held.kind = 'pending';
        advanceHold('press');
        return true;
      }
      if (does === 'place' && g) held.placed.add(realmKey(placeCellOf(placeFace(g, hit))));
      if (does === 'plant') {
        held.placed.add(realmKey(hit));
        lastSown = held.at;
      }
      run(does, hit, false);
      return true;
    },
    /** The finger itself slid: a punch moves on to the block under it, a placing finger draws a line (one block per new cell). */
    move(at: Screen): void {
      if (advanceHold('slide', at)) return;
      if (press && !press.acted && !held) {
        if (!press.look && Math.hypot(at.x - press.at.x, at.y - press.at.y) < limits.px) return;
        const was = press.look ?? press.at;
        press.look = at;
        return h.camera.pan(at.x - was.x, at.y - was.y);
      }
      if (!held || held.kind === 'tree') return;
      const small = Math.hypot(at.x - held.anchor.x, at.y - held.anchor.y) < SLIDE_PX;
      // Even a tiny move across an edge interrupts a precious hold. A miss counts too.
      const on = held.sweep ? held.sweep.current : held.cell;
      if (on && held.kind === 'punch' && waitingForHold(on, held.at)) {
        const target = pick(at);
        if (!target || realmKey(target) !== realmKey(on)) {
          if (held.sweep) {
            held.sweep.current = null;
            held.sweep.currentLook = null;
          } else {
            held = null;
            return;
          }
        }
      }
      if (small) return;
      const g = h.grid();

      // A placing drag looks past its own new blocks: a row stays on the ground instead of climbing onto the block it just laid.
      const hit = pick(at, held.kind === 'place' ? held.placed : undefined);
      const f = feet();
      if (held.kind === 'punch' && held.sweep && hit) {
        // HOLD AND SWEEP: every block or ripe crop the finger passes joins the queue (reach is the hold's job: it walks closer).
        held.anchor = at;
        sweepOver(held.sweep, { x: hit.x, y: hit.y, z: hit.z }, sweepLook(hit));
        return;
      }
      if (hit && f && g && held.kind !== 'punch' && h.reachFor && !inRealmReach(f, hit, h.bonus())) {
        // LAND HOLD: a placing or planting finger that slides out of reach walks the avatar closer (like the punch sweep).
        held.anchor = at;
        const t = dragTarget(held, hit, g);
        if (t && held.far?.key !== t.key) {
          held.far = t;
          goFar(held, t);
        }
        return;
      }
      if (!hit || !f || !g || !inRealmReach(f, hit, h.bonus())) return;
      held.anchor = at;
      if (held.kind !== 'punch') held.far = undefined; // back in reach: the finger leads again
      if (held.kind === 'punch') {
        if (stopAtPlant(hit) || sweepLook(hit) === 'precious') return;
        held.cell = { x: hit.x, y: hit.y, z: hit.z };
        held.face = hit;
        return;
      }
      // FV5 HOLD TO PLANT a row: a seed finger that slides plants one seed on every new free top it passes (never splices into a
      // plant it slides over, never a sapling: trees want room). The API decides for real; refusals stay quiet.
      if (held.kind === 'plant') {
        const top = dragTarget(held, hit, g);
        if (!top) return;
        held.placed.add(top.key);
        seedRow.push(top.cell);
        drainSeedRow();
        return;
      }
      if (held.kind !== 'place' || toolKind(tool) !== 'block') return;
      const next = dragTarget(held, hit, g);
      if (!next) return;
      held.placed.add(next.key);
      (held.row ??= []).push(next);
      drainBlockRow(held);
    },
    /** A held punch is on (finger on a block, not the Action button). */
    get punchHeld(): boolean {
      return held?.kind === 'punch' && !!held.sweep;
    },
    startTree(at: Screen): void {
      held = { kind: 'tree', anchor: at };
      press = null;
    },
    release(at: Screen, tap: boolean, cancelled = false): void {
      const p = press;
      press = null;
      if (h.pond?.fishing) h.pond.release();
      if (cancelled) cancelHold();
      else advanceHold('release', at, tap);
      pointer = undefined;
      if (p?.look) h.camera.panEnd();
      if (cancelled || !p || p.acted || p.look || !tap) return;
      const hit = pick(at);
      if (wayTapped(hit) || !hit) return;
      const does = doesOn(hit);
      if (does === 'walk') walkTo(hit);
      else if (does === 'far') tooFar(hit);
      // Out of reach with tap-to-walk on: the API walks closer, then acts.
      else run(does, hit, false);
    },
    /** A stick tap walks to a floor, tends a plant or uses the water under the thumb. */
    tapWalk(at: Screen): void {
      const hit = pick(at);
      if (wayTapped(hit)) return;
      if (hit && castAt(hit, true)) return;
      // NB2: a tap on a plant (its crown or trunk) harvests or splices it, like a room's stick tap on a thing; never a walk onto it.
      if (hit && h.realm()?.plants[realmKey(hit)] !== undefined) {
        const does = doesOn(hit);
        if (does === 'punch' || does === 'plant') return run(does, hit, false);
      }
      const g = h.grid();
      if (hit && g && (swimOn(g, hit) || (hit.n[1] === 1 && standOn(g, hit)))) walkTo(hit);
    },
    action(down: boolean): void {
      if (down === actionHeld || (down && h.pond?.fishing)) return; // the hands hold the rod
      actionHeld = down;
      if (down) {
        actionDownAt = h.clock();
        seedRow.length = 0;
        actOnTarget(false);
      }
    },
    /** The Jump button / Space went down (W-B3: a real jump on the next frame; buffered just before a landing, coyote just after a ledge). */
    jump(): void {
      if (h.pond?.fishing) return; // Space is the reel now
      jumpPressed = true;
    },
    /** In the air (a jump or a fall). */
    get airborne(): boolean {
      return motion !== null && !motion.grounded;
    },
    /** The stick or keys are pushed (G3: a place made while moving sets no hop pause). */
    get steering(): boolean {
      return steering;
    },
    /** Per frame: steer (and fall), the airborne place, repeat, the ghost and the Action label. Gives the target shown (the yellow mark). */
    frame(dt: number): RealmTarget | null {
      on = true;
      steer(dt);
      airPlace();
      advanceHold('frame');
      drainPicks();
      repeat();
      endPicking();
      const t = showGhost();
      const kind = toolKind(tool);
      previewFacing = tool && isRoofBlock(tool) ? (t ? facingFor(t) : undefined) ?? match.facing ?? roofFacing ?? 0 : undefined;
      if (handTool(kind)) h.label(h.water?.label() ?? 'Scoop', true);
      else if (rodOut()) h.label('Fish', rodWater() !== null);
      else if (picking) h.label(t ? 'Harvest' : 'Done', t !== null);
      else {
        const seedPunch = !!t && seedPunchOn(t);
        const harvest = t && (kind === 'fist' || seedPunch) && ripePlantOn(t);
        h.label(harvest ? 'Harvest' : kind === 'fist' || seedPunch ? 'Punch' : kind === 'seed' ? 'Plant' : 'Place', t !== null, previewFacing, seedPunch);
      }
      return t;
    },
  };
}

export type RealmInput3d = ReturnType<typeof createRealmInput3d>;
