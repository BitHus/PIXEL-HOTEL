// U15 THE GUIDE FROG (owner 18 Dec): after GUIDE_FROG_MS without guide progress a chunky little frog pops up beside the player, HOPS to
// the thing to tap (arcs, squash and stretch), sits beside it facing you, puffs its throat with a small croak, and hops away when the
// step moves on (or the target goes). Not the tavern cat, no copy of any game's guide. The normal guide (card, ring, glow) is unchanged.
// Reduced motion: it simply appears beside the target and sits still (no hops, no puff), and simply goes. Pure plan: guideFrog.ts.
// The model (game/frogModel3d.ts): about 9 draw calls while shown, 0 when hidden.
import * as THREE from 'three';
import type { FrogPath } from './frogPath.ts';
import { blinkClosed } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { reducedMotion } from '../kit.ts';
import { createFrogModel } from './frogModel3d.ts';
import { GUIDE_EVENT, type GuideEventDetail } from './guideEvents3d.ts';
import { toastCue, watchToasts } from '../audio/uiCues3d.ts';
import { croakNow, faceYaw, FROG_HOP_GAP_MS, FROG_HOP_MS, hopPose, throatPuff, type XZ } from './guideFrog.ts';

/** The throat sac's scale at rest: inside the chin (hidden); a puff swells it out in front. */
const SAC_REST = 0.35;
/** The whole frog's size (fits the 0.72-cell navigation radius including the lantern and landing squash). */
export const FROG_SIZE = 1.7;
/** Farther than this from its new seat (units) the frog pops up again beside the player. */
const FROG_FAR = 6;
/** How long a happy reaction (a step done, a guest served) plays before it hops off (ms). */
const JOY_MS = 1100;
/** A wave when he has sat down (ms), not again within WAVE_REST_MS. */
const WAVE_MS = 1700;
const WAVE_REST_MS = 60_000;
/** HUD 27 DEC: how often he looks if he sits in front of a doll, and how long after a hop aside he stays put (ms). */
const CROWD_LOOK_MS = 350;
const CROWD_REST_MS = 2000;

/** STORY 23 DEC: half his width and his height (units) for a tap; a little generous on a phone. */
const TAP_HALF = 0.55;
const TAP_H = 1.1;

type Phase = 'off' | 'hop' | 'sit' | 'leave';

export interface GuideFrog3d {
  /** Each frame: `target` = where the thing to tap is (null = nothing to point at, the frog leaves); `player` = the avatar's feet. */
  update(now: number, target: XZ | null, player: XZ, floorY: number, indoors: boolean, waiting: boolean, home?: XZ | null, crowded?: (p: XZ) => boolean): void;
  /** STORY 23 DEC: true when this ray hits the frog while he sits at home (on his way or beside a thing to tap he never takes the tap). */
  hit(ray: THREE.Ray): boolean;
  dispose(): void;
}

export function createGuideFrog3d(parent: THREE.Object3D, paths: () => FrogPath): GuideFrog3d {
  // The hooded frog with his lantern staff (game/frogModel3d.ts): knowing half-closed eyes that blink and look about; he waves when he has
  // sat down; it reacts to what you do while it sits (a heart and a happy hop for a step done or a guest served, a '?' and a head
  // shake when a toast says no) and hums a note now and then while it waits.
  const model = createFrogModel();
  const frog = model.root;
  frog.name = 'guide-frog';
  const lift = model.lift;
  const sac = model.sac;
  sac.scale.setScalar(SAC_REST);
  frog.scale.setScalar(FROG_SIZE);
  frog.visible = false;
  parent.add(frog);
  let joyAt = -1; // a happy reaction playing (performance.now ms), -1 = none
  let oopsAt = -1;
  let nextNote = 0;
  let wavedAt = -Infinity;
  const onGuide = (e: Event): void => {
    const name = (e as CustomEvent<GuideEventDetail>).detail?.name;
    if (!frog.visible || !name || name === 'walk' || name === 'view_turned') return;
    joyAt = performance.now();
    model.emote(name === 'guest_served' || name === 'traveller_served' ? 'heart' : 'star', JOY_MS + 200);
    if (!resting) audio3d.frog('happy');
  };
  window.addEventListener(GUIDE_EVENT, onGuide);
  const stopToasts = watchToasts((text) => {
    if (!frog.visible || toastCue(text) !== 'error') return;
    oopsAt = performance.now();
    model.emote('ask', 1300);
    if (!resting) audio3d.frog('oops');
  });
  /** STORY 23 DEC: he sits at home by the hearth (no thing to point at): quiet, and a tap on him talks. */
  let resting = false;
  let phase: Phase = 'off';
  let hops: XZ[] = [];
  let hopFrom: XZ = { x: 0, z: 0 };
  let hopAt = 0;
  let at: XZ = { x: 0, z: 0 };
  let goal: XZ | null = null; // the target the frog sits for
  let satAt = 0;
  let lastPuff = -1;
  let shrink = 1;
  let crowdAt = 0; // the next look round
  let crowdSeen = false;
  let baseY = 0; // the floor under the player (the tavern floor is raised)

  const box = new THREE.Box3();
  const place = (p: XZ): void => {
    frog.position.set(p.x, baseY, p.z);
  };
  const startHops = (now: number, to: XZ[]): void => {
    hops = to;
    hopFrom = at;
    hopAt = now;
  };

  let roomPath: FrogPath | null = null;
  let unreachable: XZ | null = null;
  const hide = () => {
    phase = 'off';
    frog.visible = false;
    goal = null;
    joyAt = oopsAt = -1;
    nextNote = 0;
    lift.rotation.y = 0;
  };
  const changed = (a: XZ | null, b: XZ) => !a || Math.hypot(a.x - b.x, a.z - b.z) > 0.3;

  return {
    update(now, pointed, player, floorY, indoors, waiting, home = null, crowded) {
      const target = pointed ?? home;
      const toHome = pointed === null && home !== null;
      if (!indoors) {
        hide();
        roomPath = null;
        unreachable = null;
        return;
      }
      if (!target && phase === 'off') {
        unreachable = null;
        return;
      }
      const path = paths();
      // Replan before drawing even a single frame of an obsolete route.
      if (path !== roomPath) {
        hide();
        unreachable = null;
        roomPath = path;
      }
      baseY = floorY;
      const still = reducedMotion();
      model.tick(now, still);
      model.wave(0);
      // Far from home he does not hop across the whole room: he hops off here and sits there the next moment.
      const farHome = toHome && phase !== 'off' && Math.hypot(at.x - target!.x, at.z - target!.z) > FROG_FAR;
      // Two looks in a row on or in front of a doll (you came to stand there, a guest sat down): he hops aside.
      let aside = false;
      if (phase === 'sit' && crowded && now >= crowdAt) {
        const on = crowded(at);
        // No better seat in reach: he stays where he is.
        aside = on && crowdSeen && goal !== null && !crowded(path.route(player, goal, at, crowded)?.seat ?? at);
        crowdAt = now + (on && crowdSeen ? CROWD_REST_MS : CROWD_LOOK_MS);
        crowdSeen = on && !aside;
      }
      if (target && !farHome && (aside || phase === 'off' || (phase === 'leave' && !toHome) || (phase !== 'leave' && changed(goal, target)) || (still && phase === 'hop'))) {
        if (!changed(unreachable, target)) return;
        const fresh = phase === 'off' || Math.hypot(at.x - target.x, at.z - target.z) > FROG_FAR;
        const plan = path.route(toHome ? { x: target.x + 2.5, z: target.z + 0.6 } : player, target, fresh ? undefined : at, crowded);
        if (!plan) {
          hide();
          unreachable = target;
          return;
        }
        unreachable = null;
        goal = target;
        resting = toHome;
        const jump = !still && plan.hops.length > 0 && !(toHome && fresh);
        at = jump ? plan.start : plan.seat;
        shrink = fresh && !still ? 0.01 : 1;
        frog.visible = true;
        place(at);
        if (jump) {
          phase = 'hop';
          startHops(now, plan.hops);
        } else {
          phase = 'sit';
          satAt = now;
          lastPuff = -1;
        }
      } else if ((!target || farHome) && (phase === 'hop' || phase === 'sit') && !(joyAt >= 0 && now - joyAt < JOY_MS)) {
        const exit = still ? [] : path.leave(at, goal ?? player);
        if (!exit.length) return hide();
        phase = 'leave';
        startHops(now, exit);
      }
      if (phase === 'off') return;

      // The pop in: a quick grow while the first hop starts.
      if (shrink < 1 && phase !== 'leave') shrink = Math.min(1, shrink + 0.12);
      lift.position.y = 0;
      lift.scale.set(shrink, shrink, shrink);
      sac.scale.setScalar(SAC_REST);

      if ((phase === 'hop' || phase === 'leave') && hops.length > 0) {
        const per = FROG_HOP_MS + FROG_HOP_GAP_MS;
        const t = now - hopAt;
        const i = Math.min(hops.length - 1, Math.floor(t / per));
        const k = Math.min(1, (t - i * per) / FROG_HOP_MS);
        const from = i === 0 ? hopFrom : hops[i - 1]!;
        const to = hops[i]!;
        const pose = hopPose(k);
        at = { x: from.x + (to.x - from.x) * pose.along, z: from.z + (to.z - from.z) * pose.along };
        place(at);
        frog.rotation.y = faceYaw(from, to);
        const s = phase === 'leave' && i === hops.length - 1 ? shrink * (1 - k * 0.95) : shrink;
        lift.position.y = pose.lift;
        lift.scale.set(s * pose.sxz, s * pose.sy, s * pose.sxz);
        if (t >= hops.length * per) {
          if (phase === 'leave') {
            phase = 'off';
            frog.visible = false;
            goal = null;
            return;
          }
          phase = 'sit';
          satAt = now;
          lastPuff = -1;
        }
        return;
      }
      if (phase === 'hop') {
        phase = 'sit';
        satAt = now;
        lastPuff = -1;
      }
      if (phase === 'sit' && goal) {
        // Sitting it turns to the player (its face and throat show; it already sits by the thing).
        frog.rotation.y = faceYaw(at, player);
        if (still) return;
        const ms = now - satAt;
        sac.scale.setScalar(waiting ? SAC_REST : SAC_REST + (throatPuff(ms) - 1) * 1.3); // tucked in the chin at rest, a round pale bubble at the top
        // A tiny breath in the body between puffs.
        lift.scale.y = shrink * (1 + 0.025 * Math.sin(ms / 420));
        if (!waiting && !resting && croakNow(lastPuff, ms)) audio3d.joy('frog');
        lastPuff = ms;
        // Character: now and then it glances at the target and back, hums a note; a reaction plays over the idle.
        const glance = Math.sin(ms / 1700) > 0.75 ? Math.sign(Math.sin(at.x * 7 + 1)) : 0;
        if (now >= nextNote) {
          if (!waiting && nextNote > 0) model.emote('note', 1100);
          nextNote = now + 7000 + ((Math.abs(at.x * 1000) | 0) % 3000);
        }
        if (joyAt >= 0 && now - joyAt < JOY_MS) {
          // The happy hop: up with a full spin, a squash on landing.
          const k = (now - joyAt) / JOY_MS;
          const up = Math.max(0, Math.sin(Math.min(1, k / 0.6) * Math.PI));
          lift.position.y = up * 0.22;
          lift.rotation.y = Math.min(1, k / 0.6) * Math.PI * 2;
          lift.scale.y = shrink * (k > 0.6 ? 1 - 0.18 * Math.sin(((k - 0.6) / 0.4) * Math.PI) : 1 + 0.08 * up);
        } else lift.rotation.y = 0;
        if (oopsAt >= 0 && now - oopsAt < 900) lift.rotation.y = Math.sin(((now - oopsAt) / 900) * Math.PI * 4) * 0.35;
        const wide = (joyAt >= 0 && now - joyAt < JOY_MS) || (oopsAt >= 0 && now - oopsAt < 900) ? 1 : 0;
        model.face(glance, 0, !wide && blinkClosed(now, 7), wide);
        if (ms > 250 && now - wavedAt > WAVE_REST_MS) wavedAt = now;
        model.wave((now - wavedAt) / WAVE_MS);
      }
    },
    hit(ray) {
      if (!frog.visible || !resting || phase !== 'sit') return false;
      box.min.set(at.x - TAP_HALF, baseY, at.z - TAP_HALF);
      box.max.set(at.x + TAP_HALF, baseY + TAP_H, at.z + TAP_HALF);
      return ray.intersectsBox(box);
    },
    dispose() {
      window.removeEventListener(GUIDE_EVENT, onGuide);
      stopToasts();
      model.dispose();
    },
  };
}
