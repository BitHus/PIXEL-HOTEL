// anim-shot (dev only, `npm run anim-shot`): one motion as a film strip (front and side, on a ruler that lies still), a film for the owner in the
// place's own light, and the measurements a still picture hides: sliding feet, limbs through the body, floating, jumps, the answer time.
// It drives the REAL code: Character (doll) and createMob + livePose (mobs) with the rules' own times, in steps of 1/60 s. No run rules: a leap or
// charge that the rule moves over the floor stays in place here.
import * as THREE from 'three';
import { BOSS_RAIN_WINDUP_MS, BOSS_SLAM_WINDUP_MS, CUSTOMER_WALK_SPEED, ENEMIES, guestLook, HOTEL_WALK_SPEED, type EnemyKind } from '@pixel-hotel/shared';
import { Character, type Gesture } from '../character.ts';
import { ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { createMob, MOB_KINDS, type Mob } from '../mobs/createMob.ts';
import { Beat, livePose, MOB_HURT_S, mobKindOf } from '../mobs/wire.ts';
import { EMOTE_GESTURES, EMOTE_PERIOD_S, type EmoteGesture } from '../people/emotePoses.ts';
import { routeLeft, stepGait } from '../people/gait.ts';
import { HELD_IDS, lookOf, type HeldId } from '../people/look3d.ts';
import { ACTION_MS, CAST_POSE_MS, type ActionGesture } from '../people/pose3d.ts';
import { lowRestOf, STRIKE_TOOLS } from '../people/held3d.ts';
import { strikeTiming } from '../people/strike.ts';
import { strideOf } from '../people/stride.ts';
import { BAD, canvas, GOOD, PHONE_PPU, Sheet, SPOT, tile, WARN, type LightId, type Line, type View } from './shotKit.ts';
import { deepest, partsOf, poseGap, snapshot, standing, type Snap } from './animMaths.ts';

export interface AnimRef { model: string; move: string; tool?: string; /** Other clothes for the doll: a piece of a Look as JSON. */ wear?: string; /** The time of a chop or punch in ms (blocks 250, rocks and trees 400). */ ms?: string }

/** Marks in ms from the start of the motion. */
interface Clip {
  root: THREE.Object3D;
  /** Length in s of the part shown. */
  dur: number;
  loop: boolean;
  /** A loop whose length nobody wrote down: the tool looks for it. 'free' = it never repeats itself (breathing). */
  period?: 'find' | 'free';
  /** Units per s it should travel; 0 = on the spot. */
  speed: number;
  /** The rule's phases, if it has them. */
  windup?: number;
  hit?: number;
  back?: number;
  flies?: boolean;
  /** Stands with it in the picture, never measured (the chair it sits on). */
  prop?: THREE.Object3D;
  /** What the doll holds: its idle twin holds the same. */
  tool?: string;
  /** To the pose at time t (s) of the motion; called in order. Negative = the run-up. */
  step(t: number, dt: number): void;
  /** Seconds before the motion that have to run too. */
  lead: number;
}

const DOLL_LOOPS: readonly Gesture[] = ['cheer', 'eat', 'drink', 'talk', 'drum', 'knit', 'warm', 'stir', 'angle', 'reel', 'bite', 'land', 'showfish'];
const DOLL_MOVES = ['walk', 'stroll', 'carry', 'start', 'idle', 'sit', 'wave', 'cast', 'pour', ...Object.keys(ACTION_MS), ...DOLL_LOOPS, ...EMOTE_GESTURES];
const FISHING = ['cast', 'angle', 'reel', 'bite', 'land', 'showfish'];
const MOB_MOVES = ['walk', 'idle', 'attack', 'slam', 'rain', 'hurt', 'death'];
/** A clock that does not start in a blink or at a round number. */
const CLOCK = 11.3;

function dollClip(ref: AnimRef): Clip {
  const { move } = ref;
  if (!DOLL_MOVES.includes(move)) throw new Error(`the doll has no "${move}"; there is: ${DOLL_MOVES.join(' ')}`);
  if (ref.tool && !HELD_IDS.includes(ref.tool as HeldId)) throw new Error(`no tool "${ref.tool}"; there is: ${HELD_IDS.join(' ')}`);
  const look = lookOf(guestLook(3));
  delete look.held;
  delete look.hat; // a bare head: nothing hides the arms and shoulders
  if (ref.wear) Object.assign(look, JSON.parse(ref.wear) as Partial<typeof look>);
  const pace = move === 'stroll' ? CUSTOMER_WALK_SPEED : HOTEL_WALK_SPEED;
  const c = new Character(look, { x: 0, y: 0 }, pace, 1);
  const fight = move === 'swing' || move.startsWith('slash');
  const tool = (ref.tool ?? (FISHING.includes(move) ? 'rod' : move === 'chop' ? 'pickaxe' : move === 'hammer' ? 'hammer' : fight ? 'sword' : null)) as HeldId | null;
  c.hold(tool, tool === 'rod');
  const tick = (t: number, dt: number): void => {
    // Like the own avatar (people/ownAvatar.ts): the soft start and stop.
    c.gait = stepGait(c.gait, routeLeft(c.pos, c.route), dt);
    if (move === 'reel') c.wind = t * Math.PI * 4;
    c.update(dt, CLOCK + t);
  };
  const base = { root: c.root, speed: 0, lead: 1, ...(tool ? { tool } : {}) };
  if (move === 'walk' || move === 'stroll' || move === 'carry') {
    c.carry(move === 'carry');
    c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
    return { ...base, loop: true, dur: strideOf(pace) / pace, speed: pace / U, step: tick };
  }
  let on = false;
  const once = (act: () => void, rest: Partial<Clip> & { dur: number; loop: boolean }): Clip => ({
    ...base,
    ...rest,
    step(t, dt) {
      if (t > 0 && !on) {
        on = true;
        act();
      }
      tick(t, dt);
    },
  });
  if (move === 'start') return once(() => c.walk([{ x: 0, y: 0 }, { x: 0, y: 48 }]), { dur: 0.8, loop: false });
  if (move === 'idle') return { ...base, loop: true, period: 'free', dur: 3, step: tick };
  if (move === 'sit') {
    const prop = furnitureModel('chair', 32, 32);
    prop.position.z = -2 / U; // where the rules put the doll on it (seatSpots)
    return once(() => c.sit(c.pos, 0), { dur: 0.8, loop: false, flies: true, prop });
  }
  if (move === 'cast') return once(() => c.gesture('cast', CAST_POSE_MS + 100), { dur: (CAST_POSE_MS + 600) / 1000, loop: false });
  if (move === 'pour') {
    // The hand goes to the lever, pulls for 0.6 s and lets go.
    return { ...base, loop: false, dur: 1.7, step(t, dt) {
      if (t > 0 && !on) {
        on = true;
        c.gesture('pour');
      }
      c.pull = t > 0.4 && t < 1 ? 1 : 0;
      if (t > 1.2) c.gesture(null);
      tick(t, dt);
    } };
  }
  c.pull = 0.7;
  if (move in ACTION_MS) {
    const ms = Number(ref.ms ?? ACTION_MS[move as ActionGesture]);
    if (move === 'chop' || move === 'punch') {
      const s = strikeTiming(ms);
      if (move === 'chop' && tool && !STRIKE_TOOLS.includes(tool)) throw new Error(`chop needs one of: ${STRIKE_TOOLS.join(' ')}`);
      return once(() => c.strike(ms, { tool: move === 'punch' ? null : tool }), { dur: (ms + (lowRestOf(c.held) ? 1300 : 200)) / 1000, loop: false, windup: s.windup, hit: s.hitMs, back: s.total });
    }
    return once(() => c.gesture(move as Gesture, ms), { dur: (ms + 250) / 1000, loop: false });
  }
  const period = EMOTE_PERIOD_S[move as EmoteGesture] as number | undefined;
  c.gesture(move as Gesture);
  return { ...base, loop: true, ...(period ? {} : { period: 'find' as const }), dur: period ?? 2, lead: period ? period * 2 : 2, step: tick };
}

function mobClip(ref: AnimRef): Clip {
  const kind = ref.model.slice(4) as (typeof MOB_KINDS)[number];
  if (!MOB_KINDS.includes(kind)) throw new Error(`no mob "${kind}"; there is: ${MOB_KINDS.join(' ')}`);
  if (!MOB_MOVES.includes(ref.move)) throw new Error(`a mob has no "${ref.move}"; there is: ${MOB_MOVES.join(' ')}`);
  const m: Mob = createMob(kind, { seed: 1 });
  // The rule's numbers of the enemy this mob draws (mobs/wire.ts).
  const keys = Object.keys(ENEMIES) as EnemyKind[];
  const foe = kind === 'last_pour' ? 'bone_king' : keys.find((k) => mobKindOf({ kind: k, mimic: false }, false) === kind || mobKindOf({ kind: k, mimic: false }, true) === kind) ?? 'skeleton';
  const rule = ENEMIES[foe];
  const base = { root: m.root, speed: 0, lead: 0.3, flies: kind === 'gloom_bat' || kind === 'cave_bat' };
  const pose = (t: number, wind = 0, hit = -1, speed = 0) => livePose(CLOCK + t, wind, hit, speed);
  if (ref.move === 'walk') {
    const speed = rule.speed / U;
    return { ...base, loop: true, period: 'find', dur: 1.6, speed, step: (t) => {
      m.root.position.z = speed * t;
      m.update(pose(t, 0, -1, speed));
    } };
  }
  if (ref.move === 'idle') return { ...base, loop: true, period: 'free', dur: 3, step: (t) => m.update(pose(t)) };
  if (ref.move === 'hurt') return { ...base, loop: false, dur: MOB_HURT_S + 0.15, step: (t) => m.update(pose(t, 0, t > 0 ? t : -1)) };
  if (ref.move === 'death') return { ...base, loop: false, dur: m.deathS, step: (t) => m.update({ ...pose(t), death: Math.min(0.999, Math.max(0, t / m.deathS)) }) };
  const act = ref.move === 'slam' || ref.move === 'rain' ? ref.move : null; // the Bone King's other two
  if (act && foe !== 'bone_king') throw new Error(`only the boss has "${act}"`);
  const w = (act === 'slam' ? BOSS_SLAM_WINDUP_MS : act === 'rain' ? BOSS_RAIN_WINDUP_MS : rule.windupMs) / 1000;
  if (w <= 0) throw new Error(`${kind} never strikes (its windupMs is 0)`);
  // The rule counts in steps of 100 ms; the crypt's own clock (mobs/wire.ts Beat) draws what lies between.
  const beat = new Beat();
  return { ...base, loop: false, dur: w + m.strikeS + 0.2, windup: w * 1000, hit: w * 1000, back: (w + m.strikeS) * 1000, step(t, dt) {
    const left = t > 0 && t < w - 1e-6 ? w * 1000 - Math.floor((t * 1000) / 100 + 1e-6) * 100 : 0;
    const p = pose(t);
    if (act) p.act = act;
    Object.assign(p, beat.step(dt, left, left > 0 ? 1 - left / (w * 1000) : 0, m.strikeS));
    m.update(p);
  } };
}

const DT = 1 / 60;
function clipOf(ref: AnimRef): Clip {
  if (ref.model === 'doll') return dollClip(ref);
  if (ref.model.startsWith('mob:')) return mobClip(ref);
  throw new Error(`"${ref.model}": use doll or mob:<kind>`);
}
/** A fresh one, the run-up done: standing at the first picture of the motion. */
function started(ref: AnimRef): { clip: Clip; holder: THREE.Group; at: number; to(t: number): void } {
  const clip = clipOf(ref);
  const holder = new THREE.Group();
  holder.position.copy(SPOT);
  holder.add(clip.root);
  if (clip.prop) holder.add(clip.prop);
  let n = -Math.round(clip.lead / DT);
  for (; n <= 0; n++) clip.step(n * DT, DT);
  const me = {
    clip,
    holder,
    at: 0,
    to(t: number) {
      for (; n * DT <= t + 1e-6; n++) clip.step(n * DT, DT);
      me.at = t;
      holder.updateMatrixWorld(true);
    },
  };
  // A walk that took a run-up starts at zero on the ruler.
  holder.updateMatrixWorld(true);
  return me;
}

interface Measured { frames: Snap[]; period: number; lines: Line[]; bad: number; pokeAt: number | null; hitAt: number | null }
function measure(ref: AnimRef): Measured {
  const s = started(ref);
  const { clip } = s;
  const parts = partsOf(clip.root);
  // Loops: enough to find a period in; one-shots: the whole motion.
  const span = clip.period === 'find' ? 3 : clip.dur;
  const n = Math.round(span / DT);
  const frames: Snap[] = [];
  // Its twin that does nothing, on the same clock: what differs from it is the motion (not the breath or a swaying scarf).
  const idle = started({ model: ref.model, move: 'idle', ...(clip.tool ? { tool: clip.tool } : {}), ...(ref.wear ? { wear: ref.wear } : {}) });
  const idleParts = partsOf(idle.clip.root);
  const calm: Snap[] = [];
  for (let i = 0; i <= n; i++) {
    s.to(i * DT);
    frames.push(snapshot(parts, clip.root, i * DT));
    if (clip.loop && i) continue;
    idle.to(i * DT);
    calm.push(snapshot(idleParts, idle.clip.root, i * DT));
  }
  const lines: Line[] = [];
  let bad = 0;
  const say = (text: string, level: 0 | 1 | 2): void => {
    if (level === 2) bad++;
    lines.push({ text: `${['ok ', 'let op ', 'FOUT '][level]} ${text}`, color: [GOOD, WARN, BAD][level]! });
  };
  const know = (text: string): void => void lines.push({ text: `    ${text}`, color: '#c0cbdc' });
  const steps = frames.slice(1).map((f, i) => poseGap(frames[i]!, f));
  const usual = [...steps].sort((a, b) => a - b)[steps.length >> 1]!;

  // the loop: where it meets itself again (a mob's walk has no written length)
  let period = clip.dur;
  if (clip.period === 'find') {
    let best = Infinity;
    for (let i = Math.round(0.35 / DT); i < frames.length; i++) {
      const d = poseGap(frames[0]!, frames[i]!);
      if (d < best - 0.01) [best, period] = [d, i * DT];
    }
  }
  const last = frames[Math.round(period / DT)]!;
  const jump = poseGap(clip.loop ? frames[0]! : calm[calm.length - 1]!, last);
  if (clip.period === 'free') know('herhaalt zich niet precies (ademen): geen lus om te meten');
  else if (clip.loop) say(`lus van ${period.toFixed(2)} s: laatste en eerste beeld ${jump.toFixed(3)} uit elkaar (gewone stap ${usual.toFixed(3)})`, jump <= Math.max(0.03, usual * 1.6) ? 0 : jump < 0.12 ? 1 : 2);
  else if (ref.move !== 'death' && ref.move !== 'sit' && ref.move !== 'start') say(`eind: ${jump.toFixed(3)} van de rusthouding af`, jump <= 0.04 ? 0 : jump < 0.1 ? 1 : 2);

  // a single picture that jumps
  let shock = { d: 0, t: 0 };
  steps.forEach((d, i) => {
    const near = Math.max(steps[i - 1] ?? 0, steps[i + 1] ?? 0);
    if (i > 0 && i < steps.length - 1 && d > 0.09 && d > near * 2.5 && d > shock.d) shock = { d, t: frames[i + 1]!.t };
  });
  say(shock.d ? `schok op ${shock.t.toFixed(2)} s: ${shock.d.toFixed(2)} in 1 beeld` : 'geen schokken tussen de beelden', shock.d > 0.4 ? 2 : shock.d ? 1 : 0);

  // feet: the part that stands best may not move over the floor
  const low = Math.min(...frames.map((f) => f.low));
  if (clip.speed && !clip.flies) {
    let slip = 0;
    let way = 0;
    let stood = 0;
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1]!, frames[i]!];
      const d = standing(a, b, Math.max(0, low));
      const step = Math.abs(b.root.z - a.root.z);
      if (d === null) continue;
      stood++;
      slip += d;
      way += step;
    }
    const share = way ? slip / way : 0;
    if (stood < frames.length * 0.1) know('voeten: raken de grond bijna niet');
    else say(`voetglijden: de staande voet schuift ${Math.round(share * 100)}% van de afgelegde weg`, share <= 0.15 ? 0 : share <= 0.4 ? 1 : 2);
  }
  // off the floor, or through it
  const up = frames.filter((f) => f.low > 0.03).length / frames.length;
  if (clip.flies) know(`vliegt: laagste punt ${low.toFixed(2)} boven de vloer`);
  else {
    const deep = frames.find((f) => f.low === low)!;
    say(low < -0.025 ? `${parts[deep.lowPart]!.name} zakt ${(-low).toFixed(2)} door de vloer op ${deep.t.toFixed(2)} s (in rust ${Math.max(0, -calm[0]!.low).toFixed(2)})` : 'nergens door de vloer', low < -0.025 ? (low < -0.08 ? 2 : 1) : 0);
    const most = Math.max(...frames.map((f) => f.low));
    if (up > 0.02) say(`los van de grond in ${Math.round(up * 100)}% van de tijd (tot ${most.toFixed(2)}): bedoeld?`, up > 0.6 && most > 0.05 ? 2 : 1);
    else say('zweeft niet', 0);
  }
  // limbs through the body, more than they already do at rest
  let pokeAt: number | null = null;
  if (ref.move !== 'death') {
    const rest = deepest(calm[0]!, idleParts);
    const worst = new Map<string, { d: number; t: number }>();
    const every = Math.max(1, Math.round(frames.length / 24));
    for (let i = 0; i < frames.length; i += every)
      for (const [pair, d] of deepest(frames[i]!, parts)) {
        // Hand in head or head in hand is one fault: the deepest way counts.
        const other = pair.split(' in ').reverse().join(' in ');
        if (d <= Math.max(worst.get(pair)?.d ?? 0, worst.get(other)?.d ?? 0)) continue;
        worst.delete(other);
        worst.set(pair, { d, t: frames[i]!.t });
      }
    const pokes = [...worst].map(([pair, w]) => ({ pair, ...w, was: rest.get(pair) ?? 0 })).filter((w) => w.d - w.was > 0.04).sort((a, b) => b.d - a.d);
    if (!pokes.length) say('niets steekt door het lijf', 0);
    for (const p of pokes.slice(0, 3)) say(`doorsteken: ${p.pair}, ${p.d.toFixed(2)} diep op ${p.t.toFixed(2)} s (in rust ${p.was.toFixed(2)})`, p.d - p.was > 0.1 ? 2 : 1);
    pokeAt = pokes[0]?.t ?? null;
  }
  // the answer
  if (!clip.loop) {
    const first = frames.find((f, i) => poseGap(calm[i]!, f) > 0.03);
    const ms = first ? Math.round(first.t * 1000) : Infinity;
    if (ref.model === 'doll') say(`eerste zichtbare reactie na ${ms} ms (alleen de animatie; grens 100)`, ms <= 100 ? 0 : 2);
    else know(`eerste zichtbare beweging na ${ms} ms`);
  }
  // The jump of one picture is no swing.
  const fast = steps.reduce((best, d, i) => (d > steps[best]! && !(shock.d && frames[i + 1]!.t === shock.t) ? i : best), steps[0] === shock.d ? 1 : 0);
  if (!clip.loop && clip.hit !== undefined) {
    const at = frames[fast + 1]!.t * 1000;
    know(`uithaal ${clip.windup!.toFixed(0)} ms, klap op ${clip.hit.toFixed(0)} ms, terug op ${clip.back!.toFixed(0)} ms (regels)`);
    say(`snelste moment ${at.toFixed(0)} ms (${(steps[fast]! / DT).toFixed(0)} cellen per s)`, Math.abs(at - clip.hit) <= 130 ? 0 : 1);
  } else if (!clip.loop) know(`snelste moment ${(frames[fast + 1]!.t * 1000).toFixed(0)} ms`);
  if (clip.speed) know(`loopt ${clip.speed.toFixed(2)} cellen per s`);
  return { frames, period, lines, bad, pokeAt, hitAt: clip.hit !== undefined ? clip.hit / 1000 : null };
}

/** Bars of half a cell that lie still: a sliding foot shows against them. */
function ruler(from: number, to: number): THREE.Group {
  const g = new THREE.Group();
  const mats = ['#5a6078', '#8d93ab'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  for (let i = Math.floor(from * 2) - 6; i < to * 2 + 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.5), mats[((i % 2) + 2) % 2]!);
    m.position.set(0, -0.026, i / 2 + 0.25);
    g.add(m);
  }
  return g;
}

const COUNT = 12;
export async function animSheet(ref: AnimRef): Promise<{ png: string; lines: Line[]; bad: number }> {
  const m = measure(ref);
  const s = started(ref);
  const { clip, holder } = s;
  const show = clip.loop ? m.period : clip.dur;
  const times = Array.from({ length: COUNT }, (_, i) => (clip.loop ? (i / COUNT) * show : (i / (COUNT - 1)) * show));
  // The hit itself and the worst poke are always on the strip.
  const pin = (t: number | null): void => {
    if (t === null || t > show) return;
    const i = times.reduce((best, x, k) => (Math.abs(x - t) < Math.abs(times[best]! - t) ? k : best), 1);
    if (i > 0) times[i] = t;
  };
  pin(m.pokeAt);
  pin(m.hitAt);
  times.sort((a, b) => a - b);

  let [top, low] = [0.5, 0];
  const box = new THREE.Box2();
  for (const f of m.frames) {
    box.union(f.box);
    top = Math.max(top, f.top);
    low = Math.min(low, f.low);
  }
  const mid = box.getCenter(new THREE.Vector2());
  const wide = Math.max(0.3, box.max.x - mid.x, box.max.y - mid.y);
  const W = 1800;
  const w = W / COUNT;
  const k = Math.min((w - 6) / (wide * 2), 260 / (top - low + 0.35));
  const h = Math.round((top - low + 0.35) * k);
  const S = new Sheet(W, 160 + h * 2 + 330);
  S.text(`anim-shot  ${ref.model}  ${ref.move}`, 14, 30, '#ffd98a', 22);
  S.text(`${show.toFixed(2)} s, ${COUNT} beelden; streepjes op de vloer zijn een halve cel en liggen stil`, 460, 30, '#c0cbdc', 14);
  const z0 = m.frames[0]!.root.z;
  const bars = ruler(z0, z0 + clip.speed * show);
  holder.add(bars);
  times.forEach((t, i) => {
    s.to(t);
    const centre = SPOT.clone().add(new THREE.Vector3(mid.x, (top + low) / 2, clip.root.position.z + mid.y));
    (['voor', 'zij'] as const).forEach((n, row) => {
      const v: View = { yaw: row ? -Math.PI / 2 : 0, pitch: 0.1, centre, half: h / k / 2 };
      S.put(tile(holder, v, Math.floor(w) - 2, h, { light: 'studio' }), i * w + 1, 46 + row * (h + 2), i ? '' : n);
    });
    const hit = m.hitAt !== null && Math.abs(t - m.hitAt) < 0.004;
    const poke = m.pokeAt !== null && Math.abs(t - m.pokeAt) < 0.004;
    S.text(`${Math.round(t * 1000)} ms${hit ? ' KLAP' : poke ? ' doorsteken' : ''}`, i * w + 6, 46 + h * 2 + 20, hit ? '#ffd98a' : poke ? BAD : '#c0cbdc', 13);
  });
  holder.remove(bars);

  // how fast it moves over time, with the rule's phases under it
  const y = 46 + h * 2 + 34;
  const steps = m.frames.slice(1).map((f, i) => poseGap(m.frames[i]!, f)).slice(0, Math.round(show / DT));
  const high = Math.max(...steps, 0.01);
  S.g.fillStyle = '#272b40';
  S.g.fillRect(14, y, 800, 130);
  const X = (t: number): number => 14 + (t / show) * 800;
  if (m.hitAt !== null) {
    for (const [a, b, c] of [[0, clip.windup! / 1000, '#6b5320'], [clip.windup! / 1000, m.hitAt, '#7a2f36'], [m.hitAt, clip.back! / 1000, '#2c5a4a']] as const) {
      S.g.fillStyle = c;
      S.g.fillRect(X(a), y, X(b) - X(a), 130);
    }
    S.text('uithaal', X(0) + 6, y + 16, '#ffe2a0', 13);
    S.text('klap, terug', X(m.hitAt) + 6, y + 16, '#bff0d8', 13);
  }
  S.g.fillStyle = '#ffd98a';
  steps.forEach((d, i) => S.g.fillRect(X(i * DT), y + 130 - (d / high) * 104, Math.max(1, 800 / steps.length - 1), (d / high) * 104));
  S.text('snelheid van het snelste punt, beeld voor beeld', 14, y + 148, '#8b93b0', 13);
  const end = S.lines(m.lines, 840, y + 14, W - 860, 14);
  const cut = canvas(W, Math.ceil(Math.max(end, y + 158)) + 4);
  cut.getContext('2d')!.drawImage(S.c, 0, 0);
  return { png: cut.toDataURL('image/png'), lines: m.lines, bad: m.bad };
}

/** The film's pictures, 360 x 780: close by above, as small as in the game below. One-shots play twice, then once at a quarter of the pace. */
export async function animFilm(ref: AnimRef, light: LightId, zoom: number, fps: number): Promise<string[]> {
  const [CLOSE_H, SMALL_H] = [500, 280];
  const m = measure(ref);
  const loopFor = m.period < 1.2 ? Math.ceil(1.6 / m.period) * m.period : m.period;
  const first = clipOf(ref);
  const runs: { pace: number; text: string }[] = first.loop ? [{ pace: 1, text: 'echt tempo' }] : [{ pace: 1, text: 'echt tempo' }, { pace: 1, text: 'echt tempo' }, { pace: 0.25, text: '4x langzamer' }];
  const top = Math.max(...m.frames.map((f) => f.top));
  const wide = Math.max(...m.frames.map((f) => f.reach));
  const half = Math.max(top * 0.62 + 0.2, (wide * CLOSE_H) / 360 + 0.15);
  const out: string[] = [];
  for (const run of runs) {
    const s = started(ref);
    const len = s.clip.loop ? loopFor : s.clip.dur + 0.15;
    for (let t = 0; t < len - 1e-6; t += run.pace / fps) {
      s.to(t);
      const S = new Sheet(360, CLOSE_H + SMALL_H);
      // The floor stays under it; the walker stays in the middle (the tile repeats every 8 cells, so the holder steps back by whole ones).
      const z = s.clip.root.position.z;
      const back = Math.floor(z / 8) * 8;
      s.holder.position.z = SPOT.z - back;
      const at = SPOT.clone().add(new THREE.Vector3(0, top / 2, z - back));
      S.put(tile(s.holder, { yaw: ISO_YAW0, pitch: ISO_PITCH, centre: at, half }, 360, CLOSE_H, { light }), 0, 0);
      S.put(tile(s.holder, { yaw: ISO_YAW0, pitch: ISO_PITCH, centre: at, half: SMALL_H / 2 / (PHONE_PPU * zoom) }, 360, SMALL_H, { light }), 0, CLOSE_H);
      S.g.fillStyle = '#1d2030';
      S.g.fillRect(0, CLOSE_H, 360, 2);
      S.text(run.text, 10, 24, '#fff6e0', 15, true);
      S.text('zo groot als in het spel', 10, CLOSE_H + 22, '#fff6e0', 13, true);
      out.push(S.url());
    }
  }
  return out;
}
