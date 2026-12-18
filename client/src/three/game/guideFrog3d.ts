// U15 THE GUIDE FROG (owner 18 Dec): after GUIDE_FROG_MS without guide progress a chunky little frog pops up beside the player, HOPS to
// the thing to tap (arcs, squash and stretch), sits beside it facing you, puffs its throat with a small croak, and hops away when the
// step moves on (or the target goes). Not the tavern cat, no copy of any game's guide. The normal guide (card, ring, glow) is unchanged.
// Reduced motion: it simply appears beside the target and sits still (no hops, no puff), and simply goes. Pure plan: guideFrog.ts.
// One small vertex-coloured mesh + the throat sac (2 draw calls while shown, 0 when hidden).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { hex, reducedMotion } from '../kit.ts';
import { croakNow, faceYaw, FROG_HOP_GAP_MS, FROG_HOP_MS, frogHops, frogLeave, frogSeat, frogStart, hopPose, throatPuff, type XZ } from './guideFrog.ts';

/** Frog body length is about 0.42 units before FROG_SIZE (a chunky toy next to a 1-unit cell). */
function frogGeometry(): THREE.BufferGeometry {
  const c = new THREE.Color();
  const part = (g: THREE.BufferGeometry, tone: PaletteName): THREE.BufferGeometry => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    c.set(hex(tone));
    const cols = new Float32Array(n.getAttribute('position').count * 3);
    for (let i = 0; i < cols.length; i += 3) cols.set([c.r, c.g, c.b], i);
    n.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    n.deleteAttribute('uv');
    return n;
  };
  const box = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, tone: PaletteName): THREE.BufferGeometry =>
    part(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z), tone);
  const ball = (r: number, x: number, y: number, z: number, tone: PaletteName): THREE.BufferGeometry =>
    part(new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), tone);
  const geo = mergeGeometries([
    // Body: a squat rounded block in a bright leaf green (it must read on a dark tavern floor), a cream belly, a darker saddle on the back.
    box(0.34, 0.2, 0.4, 0.08, 0, 0.13, 0, 'lime'),
    box(0.26, 0.05, 0.3, 0.025, 0, 0.045, 0.03, 'butter'),
    box(0.22, 0.04, 0.2, 0.02, 0, 0.235, -0.06, 'green'),
    // Head bumps with big eyes on top (whites, dark pupils looking forward), a dark smile line.
    box(0.13, 0.11, 0.13, 0.045, -0.09, 0.25, 0.1, 'lime'),
    box(0.13, 0.11, 0.13, 0.045, 0.09, 0.25, 0.1, 'lime'),
    ball(0.055, -0.09, 0.3, 0.14, 'white'),
    ball(0.055, 0.09, 0.3, 0.14, 'white'),
    ball(0.028, -0.09, 0.305, 0.186, 'ink'),
    ball(0.028, 0.09, 0.305, 0.186, 'ink'),
    box(0.16, 0.014, 0.012, 0.005, 0, 0.125, 0.2, 'forest'),
    // Legs: big folded back legs and two small front feet.
    box(0.1, 0.08, 0.2, 0.035, -0.19, 0.05, -0.08, 'green'),
    box(0.1, 0.08, 0.2, 0.035, 0.19, 0.05, -0.08, 'green'),
    box(0.07, 0.04, 0.09, 0.015, -0.12, 0.02, 0.17, 'green'),
    box(0.07, 0.04, 0.09, 0.015, 0.12, 0.02, 0.17, 'green'),
  ])!;
  geo.computeVertexNormals();
  return geo;
}

/** The throat sac's scale at rest: inside the chin (hidden); a puff swells it out in front. */
const SAC_REST = 0.35;
/** The whole frog's size (about 0.6 units long: big enough to read at the phone's tavern zoom). */
const FROG_SIZE = 1.45;
/** Farther than this from its new seat (units) the frog pops up again beside the player. */
const FROG_FAR = 6;

type Phase = 'off' | 'hop' | 'sit' | 'leave';

export interface GuideFrog3d {
  /** Each frame: `target` = where the thing to tap is (null = nothing to point at, the frog leaves); `player` = the avatar's feet. */
  update(now: number, target: XZ | null, player: XZ, floorY?: number): void;
  dispose(): void;
}

export function createGuideFrog3d(parent: THREE.Object3D): GuideFrog3d {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
  const body = new THREE.Mesh(frogGeometry(), mat);
  const sacMat = new THREE.MeshStandardMaterial({ color: hex('butter'), roughness: 0.5, metalness: 0 });
  const sac = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), sacMat);
  sac.position.set(0, 0.09, 0.19);
  sac.scale.setScalar(SAC_REST);
  const frog = new THREE.Group();
  frog.name = 'guide-frog';
  const lift = new THREE.Group(); // the arc and squash live here, the root keeps the ground spot and the facing
  lift.add(body, sac);
  frog.add(lift);
  frog.scale.setScalar(FROG_SIZE);
  frog.visible = false;
  parent.add(frog);

  let phase: Phase = 'off';
  let hops: XZ[] = [];
  let hopFrom: XZ = { x: 0, z: 0 };
  let hopAt = 0;
  let at: XZ = { x: 0, z: 0 };
  let goal: XZ | null = null; // the target the frog sits for
  let satAt = 0;
  let lastPuff = -1;
  let shrink = 1;
  let baseY = 0; // the floor under the player (the tavern floor is raised)

  const place = (p: XZ): void => {
    frog.position.set(p.x, baseY, p.z);
  };
  const startHops = (now: number, to: XZ[]): void => {
    hops = to;
    hopFrom = at;
    hopAt = now;
  };

  return {
    update(now, target, player, floorY = 0) {
      baseY = floorY;
      const still = reducedMotion();
      // A new target (or the first): appear / hop over. The same target: keep sitting.
      if (target && (phase === 'off' || phase === 'leave' || !goal || Math.hypot(goal.x - target.x, goal.z - target.z) > 0.3)) {
        const seat = frogSeat(target, player);
        // Far away (another room, a long walk): pop up fresh beside the player instead of a long hop chain.
        const fresh = phase === 'off' || Math.hypot(at.x - seat.x, at.z - seat.z) > FROG_FAR;
        if (fresh || phase === 'leave' || still) {
          at = still ? seat : fresh ? frogStart(player, seat) : at;
          shrink = still ? 1 : fresh ? 0.01 : shrink;
        }
        goal = target;
        frog.visible = true;
        place(at);
        if (still) {
          phase = 'sit';
          satAt = now;
          lastPuff = -1;
        } else {
          phase = 'hop';
          startHops(now, frogHops(at, seat));
        }
      } else if (!target && (phase === 'hop' || phase === 'sit')) {
        if (still) {
          phase = 'off';
          frog.visible = false;
          goal = null;
          return;
        }
        phase = 'leave';
        startHops(now, frogLeave(at, goal ?? player));
      }
      if (phase === 'off') return;

      // The pop in: a quick grow while the first hop starts.
      if (shrink < 1 && phase === 'hop') shrink = Math.min(1, shrink + 0.12);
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
        sac.scale.setScalar(SAC_REST + (throatPuff(ms) - 1) * 1.3); // tucked in the chin at rest, a round pale bubble at the top
        // A tiny breath in the body between puffs.
        lift.scale.y = shrink * (1 + 0.025 * Math.sin(ms / 420));
        if (croakNow(lastPuff, ms)) audio3d.joy('frog');
        lastPuff = ms;
      }
    },
    dispose() {
      parent.remove(frog);
      body.geometry.dispose();
      sac.geometry.dispose();
      mat.dispose();
      sacMat.dispose();
    },
  };
}
