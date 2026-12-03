// MOVING IS SEPARATE FROM ACTING (owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md part A, OWNER-DECISIONS 8): the input maths shared by the
// live 3D rooms (core/stick3d.ts, game/stickWalk3d.ts) and the /voxel.html prototype (client/src/voxel re-exports these). No rules:
// which finger is the stick, the stick's vector, and a screen direction turned into a ground direction.

export type MoveMode = 'joystick' | 'tap' | 'both';
export const MOVE_MODES: readonly MoveMode[] = ['joystick', 'tap', 'both'];
export const MOVE_MODE_LABEL: Readonly<Record<MoveMode, string>> = { joystick: 'Joystick', tap: 'Tap', both: 'Both' };

/** The floating stick works in this mode (a touch finger in the stick zone moves). */
export const stickOn = (m: MoveMode): boolean => m !== 'tap';
/** A tap or hold on empty floor walks in this mode (with Joystick only it does nothing). */
export const tapWalkOn = (m: MoveMode): boolean => m !== 'joystick';

/** AUDIT 2 DEC (owner 1 Dec: orientation-dependence is nonsense): ONE behaviour everywhere = Both (the stick under a dragging or
 *  holding thumb, taps act and walk). The arguments stay for the callers. */
export function defaultMode(_touch: boolean, _w: number, _h: number): MoveMode {
  return 'both';
}

// CONTROLS BY PLACE (trial, owner Q84, NOTES CONTROLS BY PLACE): 'same' = the Move with setting everywhere (rooms only; runs keep their tap
// input), 'place' = rooms are tap to go and do (no stick), runs (crypt, mine, later the realm) are a stick + the big action button.
// TWO THUMBS (docs/PLAN-PHONE-CONTROLS-RUNS.md, ?controls=thumbs): 'thumbs' = on a touch screen the left thumb moves (stick) and the right
// thumb does (taps on things) in runs and the realm; rooms keep the stick + tap; 'Move with: Tap only' (chosen 'tap') = no stick anywhere.
export type ControlsStyle = 'same' | 'place' | 'thumbs';
export type ControlPlace = 'room' | 'run';
const STYLES: readonly string[] = ['same', 'place', 'thumbs'];

/** The ?controls= flag ('place' / 'thumbs' turn a trial on), else the Settings value, else Same everywhere: the style in force. */
export function controlsStyle(stored: ControlsStyle | null, flag: string | null): ControlsStyle {
  if (flag !== null && STYLES.includes(flag)) return flag as ControlsStyle;
  return stored ?? 'same';
}

/**
 * The move mode a place uses: By place = Tap in rooms, Joystick in runs; Same everywhere = the chosen mode in rooms, Tap in runs (their own
 * input); Two thumbs = Tap only (chosen 'tap') everywhere when chosen, else rooms Both and runs Joystick (a touch pointer; mouse = Same).
 */
export function placeMode(place: ControlPlace, style: ControlsStyle, chosen: MoveMode, touch = true): MoveMode {
  if (style === 'place') return place === 'room' ? 'tap' : 'joystick';
  if (style === 'thumbs') {
    if (chosen === 'tap') return 'tap';
    if (!touch) return place === 'room' ? 'both' : 'tap';
    return place === 'room' ? 'both' : 'joystick';
  }
  return place === 'room' ? chosen : 'tap';
}

/** The stick belongs to a run in By place and Two thumbs. */
export const runStickOn = (style: ControlsStyle): boolean => style === 'place' || style === 'thumbs';

/** TWO THUMBS Settings: the old 'Move with' choice as the new one-row choice ('tap' = Tap only, everything else = Thumbs). */
export const thumbsChoice = (moveWith: MoveMode | null): 'thumbs' | 'tap' => (moveWith === 'tap' ? 'tap' : 'thumbs');

/** How far (screen px) from the avatar the stick's steer point lies. */
export const STICK_STEER_REACH = 140;

/** A stick vector as a point on the screen `reach` px from the avatar's screen point (a run steers toward a screen point). */
export function stickScreenPoint(origin: { x: number; y: number }, v: { x: number; y: number }, reach: number): { x: number; y: number } {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: origin.x + (v.x / l) * reach, y: origin.y + (v.y / l) * reach };
}

/** The stick zone: this left share of the width. */
export const STICK_ZONE_W = 0.4;
/** In portrait only the part below this share of the height (the thumb's corner, the rest stays free for acting). */
export const STICK_ZONE_TOP_PORTRAIT = 0.55;
/** The stick's radius = full strength (CSS px). */
export const STICK_R = 52;
/** The inner share of the stick radius that does nothing (no drift from a resting thumb). */
export const STICK_DEAD = 0.18;
/** A stick angle this close to one of the 8 directions snaps to it (straight lines are easy to hold). */
export const STICK_SNAP_RAD = (10 * Math.PI) / 180;

export function inStickZone(x: number, y: number, w: number, h: number): boolean {
  return x < w * STICK_ZONE_W && (w > h || y > h * STICK_ZONE_TOP_PORTRAIT);
}

export interface StickVec {
  /** Screen direction times strength (x right, y down), length = m. */
  x: number;
  y: number;
  /** Strength 0..1 after the dead zone. */
  m: number;
}

export const NO_STICK: StickVec = { x: 0, y: 0, m: 0 };

/** The stick's vector for a thumb dx, dy (CSS px) from its base, radius = full strength. */
export function stickVec(dx: number, dy: number, radius: number): StickVec {
  const len = Math.hypot(dx, dy);
  if (radius <= 0 || len === 0) return { x: 0, y: 0, m: 0 };
  const m = Math.min(1, Math.max(0, (len / radius - STICK_DEAD) / (1 - STICK_DEAD)));
  if (m === 0) return { x: 0, y: 0, m: 0 };
  let a = Math.atan2(dy, dx);
  const eighth = Math.PI / 4;
  const snap = Math.round(a / eighth) * eighth;
  if (Math.abs(a - snap) < STICK_SNAP_RAD) a = snap;
  return { x: Math.cos(a) * m, y: Math.sin(a) * m, m };
}

/** A floating stick's base follows a thumb that slides past the radius (it never runs out of room). */
export function dragBase(base: { x: number; y: number }, finger: { x: number; y: number }, radius: number): { x: number; y: number } {
  const d = Math.hypot(finger.x - base.x, finger.y - base.y);
  if (d <= radius) return base;
  const k = 1 - radius / d;
  return { x: base.x + (finger.x - base.x) * k, y: base.y + (finger.y - base.y) * k };
}

/** A screen direction (x right, y down) as a ground direction, given the unit vector toward the camera (only x and z are used). */
export function groundDir(sx: number, sy: number, camX: number, camZ: number): { x: number; z: number } {
  const l = Math.hypot(camX, camZ) || 1;
  const fx = -camX / l;
  const fz = -camZ / l;
  // Screen right is the forward direction turned a quarter clockwise seen from above.
  return { x: -fz * sx + fx * -sy, z: fx * sx + fz * -sy };
}

const MOVE_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** True for a key code that moves (WASD and the arrows). */
export const isMoveKey = (code: string): boolean => code in MOVE_KEYS;

/** The held move keys as a screen direction (x right, y down), length 0 or 1 (opposite keys cancel). */
export function keysDir(held: Iterable<string>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const k of held) {
    const d = MOVE_KEYS[k];
    if (!d) continue;
    x += d[0];
    y += d[1];
  }
  x = Math.sign(x);
  y = Math.sign(y);
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}
