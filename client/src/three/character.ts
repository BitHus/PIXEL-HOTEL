// 3D: a chunky three-head person (player, guest or NPC role) on the one shared rig (people/rig3d.ts): one skinned mesh per
// avatar, geometry baked once per look and shared. It walks paths made by the shared nav rules (world px), idles, sits, lies,
// carries the tray and plays gestures (wave, cheer, eat, drink); the face blinks and shows a mood.
// Public API kept: walk, sit, face, stop, walking, update, pos, root, seated, speed. Added: lie, carry, gesture, setMood, hold, setLook.
import { fadeMesh } from './people/ghostMats.ts';
import { castLight } from './people/blocky/dollShadow.ts';
import { dropReached } from './people/gait.ts';
import * as THREE from 'three';
import { blinkClosed, LEVEL_LIFT_TAU_MS, type Point } from '@pixel-hotel/shared';
import { U } from './kit.ts';
import { prefersReducedMotion } from './core/drawer3d.ts';
import { figureOf } from './people/figure3d.ts';
import { bodyMesh, loadBody, onBody } from './people/body3d.ts';
import { fistOf, HELD_REST, HELD_TIP, heldModel, HOLD_FIST, holdOf, isSword, lowRestOf, type LowRest, ROD_CRANK, ROD_CRANK_GRIP, ROD_JOINT, ROD_SEGS, STRIKE_TOOLS, type ToolShapes, weaponKindOf, weaponAuraOf } from './people/held3d.ts';
import { WeaponAura } from './people/weaponAura3d.ts';
/** Scratch for Character.bendHeld. */
const BEND_V = new THREE.Vector3();
const BEND_AXIS = new THREE.Vector3();
const BEND_Q = new THREE.Quaternion();
/** Scratch for Character.reachReel, and the gestures with both hands on the rod. */
const REACH_TO = new THREE.Vector3();
const REACH_SIDE = new THREE.Vector3();
const REACH_ELBOW = new THREE.Vector3();
const REACH_DOWN = new THREE.Vector3(0, -1, 0);
const REACH_Q = new THREE.Quaternion();
const REACH_Q2 = new THREE.Quaternion();
const ROD_GESTURES: ReadonlySet<Gesture> = new Set<Gesture>(['cast', 'angle', 'bite', 'reel', 'land']);
import { STRIKE_NUDGE_AMP, STRIKE_NUDGE_MS, strikeTiming } from './people/strike.ts';
import type { HeldId, Look } from './people/look3d.ts';
import { faceFor, gestureBlend, JOINTS, poseFor, putsAway, usesHeld, WORN_HOLDS, type BodyState, type Gesture, type JointName, type Mood, type Pose } from './people/pose3d.ts';
import { BONE_INDEX, HIP_Y, skinnedFigure, type BoneName } from './people/rig3d.ts';
import { BLOCKY_BROW_Y, BLOCKY_HIP_Y, hemStep, acquireBlockyFigure, blockyFallback, blockyFigureReady, blockySkinnedFigure, blockyStandIn } from './people/blocky/figure.ts';
import { buildSoon } from './people/figureQueue.ts';
import { attachPoints, PALM, type AttachName } from './people/blocky/attach.ts';
import { BLOCKY_CHARACTERS } from './people/blocky/flag.ts';
import { DEFAULT_BED_Y, DEFAULT_SEAT_Y } from './people/blocky/seatDefaults.ts';
import { headTopAt, lieHip, sitHipLift } from './people/blocky/heights.ts';
import { BLOCKY } from './people/blocky/proportions.ts';
import { seatLegs } from './people/blocky/seatLegs.ts';
import { stepOff, strideOf } from './people/stride.ts';
import { contactShadow, placeShadow } from './people/contactShadow.ts';
import { sunCasts } from './people/petShadow.ts';

export type { Look } from './people/look3d.ts';
export type { Gesture, Mood } from './people/pose3d.ts';

/** Seat and bed heights when the caller gives none (world units above the floor; people/blocky/seatDefaults.ts). */
export { DEFAULT_BED_Y, DEFAULT_SEAT_Y };
/** How quickly joints follow a new pose (per second; higher = snappier). */
const BLEND = 12;

/** The legs' joints: on a walk they follow the step without delay. */
const LEG_JOINTS: ReadonlySet<JointName> = new Set(['thighL', 'shinL', 'thighR', 'shinR']);
/** How flat a skirt lies on the lap (the share of its height that stays). */
const LAP_FLAT = 0.4;
/** The skirt bone at rest over the hips (rig3d BONES, blocky/builder.ts). */
const SKIRT_Y = 0.02;
/** The longest dress: how far its hem hangs under the skirt bone and stands out from it (blocky/garments.ts skirt). */
const HEM_DROP = 0.33;
const HEM_OUT = 0.31;

/** Raising a rested tool (inside the wind-up of a blow) and lowering it again, seconds. */
const LOW_UP_S = 0.1;
const LOW_DOWN_S = 0.48;
const LEVEL_Q = new THREE.Quaternion();
const TURN_Q = new THREE.Quaternion();
const TURN_E = new THREE.Euler();
const LEAN_Q = new THREE.Quaternion();
const AHEAD = new THREE.Vector3(0, 0, 1);
const PALM_AT = new THREE.Vector3(...PALM);
/** Out of the hand; the angler's rod has a skeleton of its own (held3d.ts ownRod). */
function dropHeld(o: THREE.Object3D): void {
  o.removeFromParent();
  for (const m of o.children) if (m instanceof THREE.SkinnedMesh) m.skeleton.dispose();
}

let seeds = 1;

export class Character {
  readonly root = new THREE.Group();
  private mesh!: THREE.SkinnedMesh;
  /** The firm contact shadow on the floor under the feet (shared geometry and material). */
  private readonly shadow = contactShadow();
  private bones: THREE.Bone[] = [];
  private path: Point[] = [];
  private arrive: (() => void) | null = null;
  private heading = 0;
  private phase = 0;
  private walkMix = 0;
  private state: BodyState = 'idle';
  private seatY = DEFAULT_SEAT_Y;
  /** ST3 / STYLE 7: the ground height under the figure (world units; block stacks and stair ramps). The owner eases it; 0 = the floor. */
  groundY = 0;

  easeGround(target: number, dt: number): void {
    const k = 1 - Math.exp(-(dt * 1000) / LEVEL_LIFT_TAU_MS);
    const y = this.groundY + (target - this.groundY) * k;
    this.groundY = Math.abs(target - y) < 0.002 ? target : y;
  }

  private gest: Gesture | null = null;
  private gestUntil = Infinity;
  /** When the gesture started (the frame clock), for the one-shot actions. */
  private gestAt = 0;
  /** 0..1 how hard the fish pulls while the gesture is 'reel' (game/lakePlay3d.ts), or how far the tap's lever is over ('pour'). */
  pull = 0;
  /** The reel's crank (radians, FISHING IN THE WORLD 24 Dec): the caller turns it while the angler winds; the other hand goes round with it. */
  wind = 0;
  /** 0..1: how much the other hand is on the reel (eased). */
  private reach = 0;
  /** 'pour': the lever is in the left hand. */
  left = false;
  /** O20: how big the current strike plays (reduced motion = a nudge). */
  private gestAmp = 1;
  private carrying = false;
  private mood: Mood = 'neutral';
  private heldId: HeldId | null = null;
  /** FISHING FEEL 17 DEC: the held rod is the bendable one. */
  private heldBend = false;
  private bagTool: HeldId | null = null;
  /** A cast or delivery temporarily takes priority. Restore the selected tool when it ends. A weapon always takes the place of a weapon: the crypt
   *  holds yours over the bag's own tool, and another one tapped on the bar has to show at once. */
  equipTool(id: HeldId | null): void {
    const replace = this.heldId === null || this.heldId === this.bagTool || (isSword(this.heldId) && isSword(id));
    this.bagTool = id;
    if (replace) this.hold(id);
  }
  /** Bouwlijst 67: which model draws the pickaxe, sword and rod (the best one owned, held3d.ts toolShapesOf). */
  private shapes: ToolShapes = {};
  /** The model that draws this held thing now. */
  shapeOf(id: HeldId): HeldId {
    return this.shapes[id] ?? id;
  }
  setToolShapes(shapes: ToolShapes): void {
    const id = this.heldId;
    const redraw = id !== null && (shapes[id] ?? id) !== (this.shapes[id] ?? id);
    this.shapes = shapes;
    if (!redraw) return;
    if (this.heldObj) dropHeld(this.heldObj);
    this.heldObj = null;
    this.hold(id, this.heldBend);
  }
  private heldObj: THREE.Object3D | null = null;
  /** The light round an ultra rare weapon (people/weaponAura3d.ts); null for everything else. */
  private aura: WeaponAura | null = null;
  /** HAND 25 DEC: how the thing sits in the fist of a working arm, and 0..1 how much it hangs in its own rest turn instead (HELD_REST). */
  private readonly heldGrip = new THREE.Quaternion();
  private heldLevel = 1;
  private lowRest?: LowRest;
  /** REST 27 DEC: 0 = up for work, 1 = lowered to its rest (held3d.ts lowRestOf); and until when it stays up (s). */
  private low = 1;
  private workUntil = 0;
  /** 0..1: the wardrobe's hand piece stands as WORN_HOLDS says (0 = the lute is being played). */
  private wornLevel = 1;
  private leftId: HeldId | null = null;
  private leftObj: THREE.Object3D | null = null;
  private now = 0;
  /** WINGS 10 DEC: 0..1 in the air (from how fast groundY changes: a jump or a fall), eased; worn wings beat fast (pose3d wingPose). */
  private air = 0;
  private lastGroundY = 0;
  private readonly cur: Pose = { rot: Object.fromEntries(JOINTS.map((n) => [n, { x: 0, y: 0, z: 0 }])) as Pose['rot'], hip: { x: 0, y: 0, z: 0 }, squash: 0, lap: 0, stretch: 0 };
  /** Cells per walk cycle at the speed it walks now (kept while it comes to a stop). */
  private stride = strideOf(128) / U;
  /** 0..1: the legs follow the step exactly (a walking foot may not lag behind the floor); eases in, so sitting to walking never jumps. */
  private legs = 0;
  /** When it sat down (the frame clock). */
  private satAt = -Infinity;
  readonly seed: number;
  /** Where it is, in the game's world px. */
  pos: Point;
  speed: number;
  /** Stands where it is with its walk kept (a townsperson you talk to); false = it walks on. */
  paused = false;
  /** Share of `speed` this frame (the own avatar's soft start and stop, people/gait.ts); 1 = all. */
  gait = 1;
  look: Look;

  /** `soon`: one of a crowd: a detailed doll may be built in one of the next frames (figureQueue.ts); everything else about it is there. */
  constructor(look: Look, at: Point, speed: number, seed = seeds++, soon = false) {
    this.pos = { ...at };
    this.speed = speed;
    this.seed = seed;
    this.look = look;
    this.root.add(this.shadow);
    this.root.userData.doll = true; // a close look finds who walks through its picture (station/forgeScene3d.ts)
    this.setLook(look, soon);
    this.place();
    // The connected body (people/body3d.ts) loads once; figures made before it swap to it when it arrives.
    if (!BLOCKY_CHARACTERS && !bodyMesh()) {
      onBody(() => this.setLook(this.look));
      void loadBody();
    }
  }

  /** Swaps the whole look (clothes, colours); pose and place stay. */
  setLook(look: Look, soon = false): void {
    this.look = look;
    const faded = !!this.mesh?.userData.ghostOrig; // see-through while the connection is away (people/ghostMats.ts): it stays so in new clothes
    this.disposeMesh();
    const later = soon && BLOCKY_CHARACTERS && !!BLOCKY.detail && !blockyFigureReady(look);
    const acq = later ? { ...blockyStandIn(), release: () => {} } : BLOCKY_CHARACTERS ? acquireBlockyFigure(look) : null;
    this.releaseFigure = acq ? acq.release : null;
    const { geo, mats } = acq ?? figureOf(look);
    const { mesh, bones } = BLOCKY_CHARACTERS ? blockySkinnedFigure(geo, mats) : skinnedFigure(geo, mats);
    this.mesh = mesh;
    this.bones = bones;
    if (BLOCKY_CHARACTERS && !later) castLight(mesh);
    if (faded) fadeMesh(mesh, true);
    this.root.add(mesh);
    for (const [name, group] of this.sockets) this.placeSocket(name, group);
    const held = this.heldId;
    this.heldObj = null;
    this.heldId = null;
    this.hold(held ?? look.held ?? null);
    if (this.leftId) this.holdLeft(this.leftId);
    if (!later) return;
    const show = (made: ReturnType<typeof blockyStandIn>, detailed: boolean): void => {
      const away = !!mesh.userData.ghostOrig; // it was faded while it waited: its real materials take over and fade too
      if (away) fadeMesh(mesh, false);
      mesh.geometry = made.geo;
      mesh.material = made.mats.length === 1 ? made.mats[0]! : made.mats;
      if (detailed && mesh.castShadow) castLight(mesh);
      if (away) fadeMesh(mesh, true);
    };
    let made: ReturnType<typeof acquireBlockyFigure> | undefined;
    const cancel = buildSoon(() => {
      try {
        made ??= acquireBlockyFigure(look);
      } catch (error) {
        show(blockyFallback(), false); // visible during the retry and if it fails too
        throw error;
      }
      show(made, true);
    });
    this.releaseFigure = () => {
      cancel();
      made?.release();
    };
  }

  /** DOLL D: groups on the fixed attach points (blocky/attach.ts), made when first asked for; they move to the new bones on setLook. */
  private readonly sockets = new Map<AttachName, THREE.Group>();
  private placeSocket(name: AttachName, group: THREE.Group): void {
    const { bone, at } = attachPoints()[name];
    group.position.set(...at);
    this.bone(bone).add(group);
  }
  /** The group to hang something on at a named joint or place of the body; it follows every pose and a change of clothes. */
  socket(name: AttachName): THREE.Group {
    let group = this.sockets.get(name);
    if (!group) {
      this.sockets.set(name, (group = new THREE.Group()));
      this.placeSocket(name, group);
    }
    return group;
  }

  private releaseFigure: (() => void) | null = null;

  private disposeMesh(): void {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.skeleton?.dispose();
    this.releaseFigure?.();
    this.releaseFigure = null;
  }

  /** Call when the figure is removed for good: frees its skeleton and gives the cached look back. */
  dispose(): void {
    this.aura?.dispose();
    this.aura = null;
    this.disposeMesh();
  }

  /** True while seated (sit). Setting false stands it up where it is. */
  get seated(): boolean {
    return this.state === 'sit';
  }
  set seated(on: boolean) {
    if (on) this.state = 'sit';
    else if (this.state === 'sit' || this.state === 'lie') this.state = 'idle';
  }

  /** The gesture playing now (null = none): the emote wheel checks its emote was not replaced by another action. */
  get gestureNow(): Gesture | null {
    return this.gest;
  }

  /** Lying in a bed (lie). */
  get lying(): boolean {
    return this.state === 'lie';
  }

  /** DOLL HEIGHTS: world y of the bare head top now (standing, seated or on a block stack; lying = the body's top). */
  headTopY(): number {
    const hipY = this.bones.length ? this.bone('hips').position.y : BLOCKY.hipY;
    if (this.state === 'lie') return this.root.position.y + hipY + Math.max(BLOCKY.headD, BLOCKY.torsoD) / 2;
    return this.root.position.y + headTopAt(BLOCKY, hipY);
  }

  walk(path: Point[], arrive: (() => void) | null = null): void {
    if (this.state === 'sit' || this.state === 'lie') this.state = 'idle';
    this.path = path.slice(1);
    this.arrive = arrive;
    // Already there: arrive at once (else the callback would never run).
    if (this.path.length === 0 && arrive) {
      this.arrive = null;
      arrive();
    }
  }

  /** True while it still has path to walk. */
  get walking(): boolean {
    return this.path.length > 0;
  }

  /** GW-1: the points it still walks to (read only; the tavern guests' spacing rule reads it). */
  get route(): readonly Point[] {
    return this.path;
  }

  /** Turns (eased) to this yaw while standing. */
  face(yaw: number): void {
    this.heading = yaw;
  }

  /** Stops where it is now (no arrival callback). */
  stop(): void {
    this.path = [];
    this.arrive = null;
  }

  /** Sits at a seat spot facing yaw; seatY = the seat's height (world units; default DEFAULT_SEAT_Y). */
  sit(at: Point, yaw: number, seatY = DEFAULT_SEAT_Y): void {
    this.path = [];
    this.pos = { ...at };
    this.heading = yaw;
    this.root.rotation.y = yaw;
    this.seatY = seatY;
    if (this.state !== 'sit') this.satAt = this.now;
    this.state = 'sit';
  }

  /** Lies on its back at `at` (the middle of the body), head toward yaw + pi; bedY = the mattress top. */
  lie(at: Point, yaw: number, bedY = DEFAULT_BED_Y): void {
    this.path = [];
    this.pos = { ...at };
    this.heading = yaw;
    this.root.rotation.y = yaw;
    this.seatY = bedY;
    this.state = 'lie';
  }

  /** Arms forward to carry the tray (the tray itself is the caller's object). */
  carry(on: boolean): void {
    this.carrying = on;
  }

  /** Plays a gesture (null stops it); `ms` = how long, else until stopped; `skipMs` = it starts this far in. */
  gesture(g: Gesture | null, ms?: number, skipMs = 0): void {
    this.gest = g;
    this.showHeld();
    this.gestAt = this.now - skipMs / 1000;
    this.gestUntil = g && ms !== undefined ? this.gestAt + ms / 1000 : Infinity;
    this.gestAmp = 1;
  }

  /**
   * O20: one strike: a tool in the hand (pickaxe, axe, shovel; `tool` = the one about to be shown, else what is held) = the overhead
   * tool strike, else the fist jab; fitted into `ms` (the tool's cooldown: blocks 250, rock and tree 400). Returns the ms until the
   * impact: show the crack / chip / shake then. Reduced motion = a short small nudge.
   */
  strike(ms: number, o: { tool?: HeldId | null; reduced?: boolean } = {}): number {
    const tool = o.tool !== undefined ? o.tool : this.heldId;
    const dur = o.reduced ? Math.min(ms, STRIKE_NUDGE_MS) : ms;
    this.gesture(tool && STRIKE_TOOLS.includes(tool) ? 'chop' : 'punch', dur);
    if (o.reduced) this.gestAmp = STRIKE_NUDGE_AMP;
    return strikeTiming(dur).hitMs;
  }

  setMood(m: Mood): void {
    this.mood = m;
  }

  /** What the right hand holds now (null = empty). */
  get held(): HeldId | null {
    return this.heldId;
  }

  /** Exclude temporary props like the axe that appears during a tree chop. */
  get heldBagTool(): HeldId | null {
    return this.heldId === this.bagTool ? this.bagTool : null;
  }

  /** GRIP 27 DEC: the thing in the hand is there, and the fist closed round it, unless the hands are needed (the tray, the tap, a pan, a fish held up,
   *  sleep; F2: the angler's rod also waits while he cheers). */
  private showHeld(): void {
    const on = this.handFull;
    if (this.heldObj) this.heldObj.visible = on;
    this.bone('handR').scale.setScalar(on ? fistOf(this.heldId) : 1);
  }
  /** FORGE 27 DEC: the hands are busy with what a close look draws itself: the tool from the bag waits out of sight (`hold(null)` gives it back, not away). */
  handsBusy = false;
  private get handFull(): boolean {
    return this.heldId !== null && !this.handsBusy && !this.carrying && this.state !== 'lie' && !putsAway(this.gest, holdOf(this.heldId)) && !(this.gest === 'cheer' && this.heldBend);
  }

  /** Something in the right hand (null = empty). */
  /** `bendable` (FISHING FEEL 17 DEC, the rod only): the jointed rod that bendHeld can bend; else the cheap merged model. */
  hold(id: HeldId | null, bendable = false): void {
    id ??= this.bagTool;
    const bend = bendable && id === 'rod';
    if (id === this.heldId && bend === this.heldBend && this.heldObj) return;
    if (this.heldObj) dropHeld(this.heldObj);
    this.heldObj = id ? heldModel(this.shapes[id] ?? id, bend) : null;
    this.heldId = id;
    this.aura?.dispose();
    const aura = weaponAuraOf(id);
    this.aura = aura ? new WeaponAura(this.root, aura) : null;
    this.lowRest = lowRestOf(id && (this.shapes[id] ?? id));
    this.heldBend = bend;
    // TOOLS 24 DEC: a thick haft vanished the mitten; round a tool the fist closes bigger, as on the design sheet (the tool keeps its own size)
    if (this.heldObj) {
      this.heldObj.scale.setScalar(1 / fistOf(id));
      this.bone('handR').add(this.heldObj);
      this.heldGrip.copy(this.heldObj.quaternion);
      this.heldLevel = 1;
      this.low = 1;
      this.workUntil = 0;
    }
    this.showHeld();
  }

  /** HAND 25 DEC: a thing in the LEFT hand too, mirrored (the title's keeper raises a mug there while the right hand waves). */
  holdLeft(id: HeldId | null): void {
    this.leftObj?.removeFromParent();
    this.leftId = id;
    this.leftObj = id ? heldModel(id) : null;
    this.bone('handL').scale.setScalar(id ? HOLD_FIST : 1);
    if (!this.leftObj) return;
    this.leftObj.scale.set(-1 / HOLD_FIST, 1 / HOLD_FIST, 1 / HOLD_FIST);
    this.bone('handL').add(this.leftObj);
  }

  /** REST 27 DEC: a blow raises the tool within its wind-up, the rest lowers it calmly once the work is done. Returns the eased 0..1. */
  private lowHeld(dt: number, t: number): number {
    const rest = this.lowRest;
    if (!rest) return 0;
    if (this.gest && usesHeld(this.gest)) this.workUntil = t + rest.stay;
    this.low = Math.min(1, Math.max(0, this.low + (t < this.workUntil ? -dt / LOW_UP_S : dt / LOW_DOWN_S)));
    return this.low * this.low * (3 - 2 * this.low);
  }

  /** What is carried keeps its own turn (a mug never tips over), whatever the arm does; a broom or rod follows the arm while it works. */
  private levelHeld(dt: number, lute: boolean, low: number): void {
    const down = this.lowRest;
    if (this.heldObj && down) {
      LEVEL_Q.copy(this.bone('hips').quaternion).multiply(this.bone('chest').quaternion);
      LEVEL_Q.multiply(TURN_Q.setFromEuler(TURN_E.set(0, -this.bone('chest').rotation.y, 0))); // it turns with the body, but its lean does not tip it
      LEVEL_Q.multiply(this.bone('armR').quaternion).multiply(this.bone('foreR').quaternion).multiply(this.bone('handR').quaternion).invert();
      this.heldObj.quaternion.copy(this.heldGrip).slerp(TURN_Q.copy(LEVEL_Q).multiply(down.turn), low);
      // Halfway it leans out, so a broad head passes beside the doll's own.
      const out = 0.7 * 4 * low * (1 - low);
      if (out > 0.001) this.heldObj.quaternion.premultiply(TURN_Q.copy(LEVEL_Q).invert()).premultiply(LEAN_Q.setFromAxisAngle(AHEAD, -out)).premultiply(LEVEL_Q);
      // The palm stays where it is; the handle slides through it to the rest grip.
      this.heldObj.position.copy(down.at).multiplyScalar(-low * this.heldObj.scale.x).applyQuaternion(this.heldObj.quaternion).add(PALM_AT);
    }
    const rest = this.heldId && !this.heldBend ? HELD_REST[this.heldId] : undefined;
    if (this.heldObj && rest) {
      this.heldLevel += ((rest.stay || !this.gest || !usesHeld(this.gest, holdOf(this.heldId)) ? 1 : 0) - this.heldLevel) * Math.min(1, dt * (this.gest ? gestureBlend(this.gest) : 30));
      LEVEL_Q.copy(this.bone('armR').quaternion).multiply(this.bone('foreR').quaternion).multiply(this.bone('handR').quaternion).invert().multiply(rest.turn);
      this.heldObj.quaternion.copy(this.heldGrip).slerp(LEVEL_Q, this.heldLevel);
    }
    const left = this.leftId ? HELD_REST[this.leftId] : undefined;
    if (this.leftObj && left) {
      const { x, y, z, w } = left.turn;
      LEVEL_Q.copy(this.bone('armL').quaternion).multiply(this.bone('foreL').quaternion).multiply(this.bone('handL').quaternion).invert();
      this.leftObj.quaternion.copy(LEVEL_Q).multiply(TURN_Q.set(x, -y, -z, w));
    }
    // The wardrobe's hand piece is part of the doll: the hand turns with it.
    const worn = this.look.hand && !this.leftId && !lute ? WORN_HOLDS[this.look.hand] : undefined;
    this.wornLevel += ((worn ? 1 : 0) - this.wornLevel) * Math.min(1, dt * 12);
    const turn = this.look.hand ? WORN_HOLDS[this.look.hand]?.turn : undefined;
    if (turn && this.wornLevel > 0.001) {
      LEVEL_Q.copy(this.bone('armL').quaternion).multiply(this.bone('foreL').quaternion).invert().multiply(TURN_Q.setFromEuler(TURN_E.set(turn[0], turn[1], turn[2])));
      this.bone('handL').quaternion.slerp(LEVEL_Q, this.wornLevel);
    }
  }

  /** FISHING 14 Dec: the world position of the held item's tip (the rod's end, where the line leaves), this frame's pose; null = the
   *  held item has no tip (or the hand is empty). */
  heldTip(out: THREE.Vector3): THREE.Vector3 | null {
    const tip = this.heldObj?.getObjectByName(HELD_TIP);
    if (!tip) return null;
    tip.updateWorldMatrix(true, false);
    return tip.getWorldPosition(out);
  }

  /** The thing in the hand now (null = none). */
  get heldModel(): THREE.Object3D | null {
    return this.heldObj ?? null;
  }

  /** FISHING FEEL 17 DEC: bends the held rod's joint chain (held3d rodModel) toward `toward` (world; the line's far end) by `amount`
   *  radians over the whole pole, more toward the tip; a negative amount whips it the other way; null or 0 = straight. No rod = nothing. */
  bendHeld(toward: THREE.Vector3 | null, amount: number): void {
    const root = this.heldObj;
    if (!root || !this.heldBend) return;
    let wsum = 0;
    for (let i = 0; i < ROD_SEGS; i++) wsum += i + 1;
    for (let i = 0; i < ROD_SEGS; i++) {
      const j = root.getObjectByName(ROD_JOINT + i);
      if (!j) return;
      j.rotation.set(j.userData.restX as number, 0, 0);
      if (!toward || amount === 0) continue;
      j.updateWorldMatrix(true, false);
      // The pull in the joint's own space: the pole runs along +y; turn about the axis across the pole and the pull.
      const d = j.worldToLocal(BEND_V.copy(toward)).normalize();
      BEND_AXIS.set(d.z, 0, -d.x); // (0,1,0) x d
      const across = BEND_AXIS.length();
      if (across < 1e-4) continue;
      BEND_AXIS.divideScalar(across);
      const a = (amount * (i + 1)) / wsum;
      // Never past the pull itself (a joint already pointing at the line stays put).
      const room = Math.acos(Math.max(-1, Math.min(1, d.y)));
      j.quaternion.multiply(BEND_Q.setFromAxisAngle(BEND_AXIS, a > 0 ? Math.min(a, room) : a));
    }
  }

  /** FISHING IN THE WORLD (24 Dec): the free hand on the reel's crank, whatever the pose: a two-bone reach from the shoulder. When the rod is
   *  out of its reach (the wind-up) the arm stretches toward it. */
  private reachReel(dt: number): void {
    const on = this.heldBend && this.gest !== null && ROD_GESTURES.has(this.gest);
    this.reach += ((on ? 1 : 0) - this.reach) * Math.min(1, dt * 14);
    const crank = this.heldBend ? this.heldObj?.getObjectByName(ROD_CRANK) : undefined;
    if (!crank || this.reach < 0.01) return;
    crank.rotation.x = this.wind;
    const grip = crank.getObjectByName(ROD_CRANK_GRIP)!;
    grip.updateWorldMatrix(true, false);
    this.reachTo('L', grip.getWorldPosition(REACH_TO), this.reach, 0.22);
  }

  private longArms = false;
  /** One hand to a point of the world, after update(): a two-bone reach from the shoulder, `share` of the way there (0..1). A point further than the arm
   *  loses its hold over `slack` cells. Returns how far out of reach the point is (0 = the hand is on it). `at` is used up. `stretch` > 1 lets the short
   *  toy arm grow to that many times its length to get there (a close look, where the hand must be seen on the work); `girth` > 1 makes the whole arm that
   *  much bigger first, sleeve and mitten together, so a long reach stays a stout arm and no stick. Both are their own size again next frame. */
  reachTo(side: 'L' | 'R', at: THREE.Vector3, share = 1, slack = Infinity, stretch = 1, girth = 1): number {
    const [arm, fore, hand] = [this.bone(`arm${side}`), this.bone(`fore${side}`), this.bone(`hand${side}`)];
    const out = side === 'L' ? -0.7 : 0.7;
    const to = arm.parent!.worldToLocal(at).sub(arm.position);
    const half = BLOCKY.hand * 0.5 * girth;
    // All of it grows above the elbow, where the sleeve bends with the arm: the cuff and the mitten stay together.
    const whole = (BLOCKY.upper + BLOCKY.fore) * girth;
    const long = 1 + ((Math.max(1, Math.min(stretch, (to.length() + 0.012 - half) / whole)) - 1) * whole) / (BLOCKY.upper * girth);
    if (long > 1 || girth > 1 || this.longArms) {
      this.longArms = true;
      arm.scale.setScalar(girth);
      fore.position.y = -BLOCKY.upper * long;
    }
    const [up, low] = [BLOCKY.upper * long * girth, BLOCKY.fore * girth + half];
    const over = to.length() - up - low;
    const hold = share * Math.max(0, Math.min(1, 1 - over / slack));
    const far = Math.min(up + low - 0.004, Math.max(Math.abs(up - low) + 0.01, to.length()));
    to.normalize();
    // The elbow gives way down and outward.
    const bend = REACH_SIDE.set(out, -1, -0.1).addScaledVector(to, -(to.x * out - to.y - to.z * 0.1)).normalize();
    const cos = (up * up + far * far - low * low) / (2 * up * far);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const elbow = REACH_ELBOW.copy(to).multiplyScalar(cos).addScaledVector(bend, sin);
    arm.quaternion.slerp(REACH_Q.setFromUnitVectors(REACH_DOWN, elbow), hold);
    const rest = to.multiplyScalar(far).addScaledVector(elbow, -up).normalize().applyQuaternion(REACH_Q2.copy(REACH_Q).invert());
    fore.quaternion.slerp(REACH_Q.setFromUnitVectors(REACH_DOWN, rest), hold);
    hand.quaternion.slerp(REACH_Q.identity(), hold);
    return Math.max(0, over);
  }

  /** SWIM 26 DEC: in the water up to the chest (own land); the stroke follows whether it moves. */
  swim = false;
  private swimMix = 0;
  /** 0..1: how far the wide mantle is drawn in. */
  private capeIn = 0;

  private bone(n: BoneName): THREE.Bone {
    return this.bones[BONE_INDEX[n]]!;
  }

  /** How far the hips are above (+) or below their standing height now: what it carries rides along. */
  get bob(): number {
    return this.state === 'idle' ? this.bone('hips').position.y - (BLOCKY_CHARACTERS ? BLOCKY_HIP_Y : HIP_Y) : 0;
  }

  private place(): void {
    this.root.position.set(this.pos.x / U, this.groundY, this.pos.y / U);
  }

  update(dt: number, t: number, glanceYaw = 0): void {
    this.now = t;
    if (this.longArms) {
      this.longArms = false;
      for (const s of ['L', 'R'] as const) {
        this.bone(`arm${s}`).scale.setScalar(1);
        this.bone(`fore${s}`).position.y = -BLOCKY.upper;
      }
    }
    const walking = this.path.length > 0;
    dropReached(this.pos, this.path);
    let left = this.paused ? 0 : this.speed * this.gait * dt;
    // GW-1: a walker held still (speed eased to about 0, e.g. a tavern guest giving way) stands instead of freezing mid-stride.
    const moving = this.path.length > 0 && this.speed > 1 && !this.paused;
    let moved = 0;
    while (left > 0 && this.path.length > 0) {
      const to = this.path[0]!;
      const dx = to.x - this.pos.x;
      const dy = to.y - this.pos.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01) this.heading = Math.atan2(dx, dy);
      if (d <= left) {
        this.pos = { ...to };
        this.path.shift();
        left -= d;
        moved += d;
      } else {
        this.pos = { x: this.pos.x + (dx / d) * left, y: this.pos.y + (dy / d) * left };
        moved += left;
        left = 0;
      }
    }
    // The stride follows the distance walked, so feet never slide. A walk starts on the foot it stands on.
    if (moving) {
      this.stride = strideOf(this.speed) / U;
      if (this.walkMix === 0) this.phase = stepOff(this.stride, BLOCKY_CHARACTERS ? hemStep(this.look) : 1);
    }
    this.phase += (moved / (this.stride * U)) * Math.PI * 2;
    const k = Math.min(1, dt * (this.gest ? gestureBlend(this.gest) : BLEND + this.walkMix * 12));
    this.walkMix += ((moving ? 1 : 0) - this.walkMix) * Math.min(1, dt * (moving ? 20 : 14));
    if (!moving && this.walkMix < 0.02) this.walkMix = 0;
    this.legs = this.walkMix > 0 && this.state === 'idle' ? Math.min(1, this.legs + dt / 0.12) : 0;
    let turn = this.heading - this.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += turn * Math.min(1, dt * 14);
    if (t >= this.gestUntil) this.gesture(null);
    const vy = dt > 0 ? Math.abs(this.groundY - this.lastGroundY) / dt : 0;
    this.lastGroundY = this.groundY;
    this.air += ((vy > 1.2 ? 1 : 0) - this.air) * Math.min(1, dt * 8);

    this.swimMix += ((this.swim ? 1 : 0) - this.swimMix) * Math.min(1, dt * 8);
    if (!this.swim && this.swimMix < 0.02) this.swimMix = 0;

    const lute = BLOCKY_CHARACTERS && this.look.hand === 'lute' && !this.heldId && this.state === 'idle' && !moving && !prefersReducedMotion();
    const full = this.handFull;
    this.showHeld();
    const low = this.lowHeld(dt, t);
    const target = poseFor({ low, state: this.state, gesture: this.gest, carry: this.carrying, phase: this.phase, t, gt: t - this.gestAt, seed: this.seed, walkMix: this.walkMix * (1 - this.swimMix), swim: this.swimMix, stroke: this.walkMix, stride: this.stride, step: BLOCKY_CHARACTERS ? hemStep(this.look) : 1, st: t - this.satAt, tool: full && this.heldId !== null && STRIKE_TOOLS.includes(this.heldId), sword: full && isSword(this.heldId), kind: weaponKindOf(this.heldId), hold: this.heldBend || !full ? undefined : holdOf(this.heldId), holdL: holdOf(this.leftId), worn: this.look.hand ?? undefined, lute, gdur: Number.isFinite(this.gestUntil) ? this.gestUntil - this.gestAt : undefined, amp: this.gestAmp, pull: this.pull, left: this.left, air: this.air });
    if (BLOCKY_CHARACTERS && (BLOCKY.id === 'dA' || BLOCKY.soft)) {
      seatLegs(target.rot, this.state === 'sit', this.look.shoesStyle, k, this.bone('thighL'), this.bone('thighR'), hemStep(this.look) < 1);
    }
    if (glanceYaw) {
      target.rot.head.y = glanceYaw * 0.8;
      target.rot.head.x -= 0.13;
      target.rot.chest.y += glanceYaw * 0.2;
    }
    for (const n of JOINTS) {
      const a = this.cur.rot[n];
      const b = target.rot[n];
      const q = LEG_JOINTS.has(n) ? Math.max(k, this.legs) : k;
      a.x += (b.x - a.x) * q;
      a.y += (b.y - a.y) * q;
      a.z += (b.z - a.z) * q;
      this.bone(n as JointName).rotation.set(a.x, a.y, a.z);
    }
    this.levelHeld(dt, lute, low);
    // The soft body: pressed flat it grows wider. A seated skirt lies down over the lap.
    this.cur.squash += (target.squash - this.cur.squash) * k;
    this.cur.lap += (target.lap - this.cur.lap) * k;
    this.cur.stretch += (target.stretch - this.cur.stretch) * k;
    const flat = 1 - this.cur.squash;
    this.bone('chest').scale.set(1 / Math.sqrt(flat), flat, 1 / Math.sqrt(flat));
    // Tipped up in front it hinges at the front of the waist, so it stays under the belt.
    this.bone('skirt').position.y = SKIRT_Y - Math.max(0, Math.sin(-this.cur.rot.skirt.x)) * (BLOCKY.torsoD / 2) * (1 - this.cur.lap);
    this.bone('skirt').scale.set(1, 1 - (1 - LAP_FLAT) * this.cur.lap, 1 + 0.05 * this.cur.lap + this.cur.stretch);
    // The wide mantle of level 100: seated or lying it falls closer behind the back, clear of the chair.
    // Its front hangs far before its hinge: it swings back less than a cape, streams out longer and lifts, so no hem goes through the floor.
    if (this.look.back === 'hearthkeeper_mantle') {
      this.capeIn += ((this.state === 'lie' ? 1 : this.cur.lap) - this.capeIn) * k;
      const cape = this.bone('cape');
      const swing = Math.max(0, this.cur.rot.cape.x) * (1 - this.capeIn);
      cape.rotation.x = this.cur.rot.cape.x - swing * 0.62;
      cape.scale.set(1 - 0.06 * this.capeIn, 1 - swing * 0.32, 1 - 0.66 * this.capeIn + swing * 0.55);
    }
    // The angler's wide stance: the cloth is taken up where the hem would go through the floor.
    if (this.gest !== null && ROD_GESTURES.has(this.gest) && this.state === 'idle') {
      const skirt = this.bone('skirt');
      const [tilt, room] = [Math.abs(this.cur.rot.skirt.x + this.cur.rot.hips.x), this.bone('hips').position.y + skirt.position.y - 0.015];
      skirt.scale.y *= Math.min(1, Math.max(0.55, (room - HEM_OUT * skirt.scale.z * Math.sin(tilt)) / (HEM_DROP * Math.cos(tilt))));
    }
    // Hip height: standing, seated on a seat, or lying on a bed (the middle of the body on `pos`).
    let hipY = (BLOCKY_CHARACTERS ? BLOCKY_HIP_Y : HIP_Y) + target.hip.y;
    let hipZ = target.hip.z;
    if (this.state === 'sit') hipY = this.seatY + (BLOCKY_CHARACTERS ? sitHipLift(BLOCKY) : 0.07);
    if (this.state === 'sit') hipZ = 0;
    if (this.state === 'lie') {
      // DOLL HEIGHTS: the lift and shift come from the proportions (the old body: 0.17 and 0.26).
      const lie = BLOCKY_CHARACTERS ? lieHip(BLOCKY) : { lift: 0.17, z: 0.26 };
      hipY = this.seatY + lie.lift;
      hipZ = lie.z;
    }
    const hips = this.bone('hips');
    // Small changes (the walk bob) follow at once; big ones (sitting down, getting up) ease.
    const dy = hipY - hips.position.y;
    hips.position.y += Math.abs(dy) < 0.06 || this.gest === 'cheer' ? dy : dy * k;
    hips.position.z += (hipZ - hips.position.z) * k;
    if (this.heldBend || this.reach > 0) this.reachReel(dt);
    this.faceUpdate(t);
    this.place();
    if (this.aura && this.heldObj) this.aura.update(t, this.heldObj, full, this.gest?.startsWith('slash') ?? false, prefersReducedMotion());
    // A doll that casts a sun shadow gets no disc on top of it. A townsfolk's disc may be drawn by one shared mesh
    // (square/dollShadows3d.ts): that one hides its own, so only tell it.
    if (this.mesh.castShadow || this.mesh.userData.shade?.castShadow) {
      const sun = sunCasts(this.root);
      this.shadow.userData.sunCast = sun;
      if (!this.shadow.userData.merged) this.shadow.visible = !sun;
    }
    // Seated or lying: the body is higher over the floor, so the disc shrinks a little; lying stretches it.
    placeShadow(this.shadow, this.root.position.y, this.state === 'idle' ? 0 : Math.min(0.5, this.seatY) * 0.6, this.state === 'lie' ? 1.35 : 1);
    if ((moving || walking) && this.path.length === 0) {
      const done = this.arrive;
      this.arrive = null;
      done?.();
    }
  }

  private faceUpdate(t: number): void {
    const f = faceFor(this.lying ? 'sleep' : this.mood, this.gest, blinkClosed(t * 1000, this.seed), t);
    this.bone('eyes').scale.set(1, Math.max(0.001, f.eyes), 1);
    const joy = f.joy || (this.mood === 'happy' && f.eyes < 0.5);
    this.bone('eyesJoy').scale.setScalar(joy ? 1 : 0.0001);
    if (joy) this.bone('eyes').scale.set(1, 0.0001, 1);
    for (const [n, m] of [['mouth', 'flat'], ['mouthSmile', 'smile'], ['mouthO', 'o'], ['mouthSad', 'sad']] as const) this.bone(n).scale.setScalar(f.mouth === m ? 1 : 0.0001);
    // browL sits at -x = the viewer's LEFT on a figure facing the camera, so its inner end is +x: a + tilt (inner end up =
    // worried) is a + z turn there (r3 fix: the signs were swapped, so sad looked angry and angry looked worried).
    this.bone('browL').rotation.z = f.brow;
    this.bone('browR').rotation.z = -f.brow;
    this.bone('browL').position.y = (BLOCKY_CHARACTERS ? BLOCKY_BROW_Y : 0.36) + f.browY;
    this.bone('browR').position.y = (BLOCKY_CHARACTERS ? BLOCKY_BROW_Y : 0.36) + f.browY;
    // Doll r3: the brow dashes only show on a mood that needs them (neutral and happy dolls have a plain forehead).
    const brows = !(BLOCKY_CHARACTERS && BLOCKY.doll) || f.browShow ? 1 : 0.0001;
    this.bone('browL').scale.setScalar(brows);
    this.bone('browR').scale.setScalar(brows);
  }
}
