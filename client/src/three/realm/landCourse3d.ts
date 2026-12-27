// PK1 COURSE ON YOUR LAND (18 Dec): the client half of shared/src/realm/landCourse.ts. Stand on a Banner block = the run starts (a
// pretend delivery: 'Carry the mug to the bell!'), lanterns on the way are checkpoints, a Call bell finishes. A miss puts you back on the
// last checkpoint. A small timer chip at the top (tap = stop the run). Your best time on each course and its BEST-RUN GHOST (courseGhost.ts, a
// see-through you running your best line) live on this device only. Nothing is used, saved or paid. Draws, sounds and the respawn only.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import {
  courseBest,
  courseElapsed,
  courseIdle,
  courseSig,
  courseStop,
  courseTime,
  landHasCourse,
  stepCourse,
  type CourseEvent,
  type CourseRun,
  type RealmCell,
  type RealmGrid,
} from '@pixel-hotel/shared';
import { COURSE_BEST_KEY, courseWorld, type CourseBestRecord, decodeBests, encodeBests, GhostRecorder, putBest, ghostAt, ghostYaw } from './courseGhost.ts';

export interface LandCourseHooks {
  /** The HUD layer the chip goes in. */
  ui: HTMLElement;
  toast: (text: string) => void;
  /** Puts the body back onto a stand cell (a miss). */
  respawnAt: (at: RealmCell) => void;
  sound: (kind: CourseEvent['kind']) => void;
  /** Wobbles / flashes the marker block (a lantern checkpoint, the finish bell). */
  poke: (block: RealmCell) => void;
  /** Your avatar cheers (a finish). */
  cheer: () => void;
  /** The world you are in (0 = home): each has its own courses. */
  world?: () => number;
  /** Device memory (default localStorage; null = none, tests). */
  store?: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** PK1 MUG IN HAND (19 Dec): the run starts (true) or ends (false); the land puts the delivery mug in a free hand (courseHand). */
  hold?: (on: boolean) => void;
}

/** PK1 MUG IN HAND: what the hand should hold when a run starts or ends. 'mug' = take the mug (only into a FREE hand: a bucket or can
 *  the player picked stays), null = put the course mug away (only the mug: anything else in the hand stays), undefined = no change. */
export function courseHand(on: boolean, held: string | null): 'mug' | null | undefined {
  if (on) return held === null ? 'mug' : undefined;
  return held === 'mug' ? null : undefined;
}

const keyOf = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

export function createLandCourse3d(scene: THREE.Scene, h: LandCourseHooks) {
  const store = h.store !== undefined ? h.store : typeof localStorage === 'undefined' ? null : localStorage;
  let run: CourseRun = courseIdle();
  let rec: GhostRecorder | null = null;
  /** The best run from this start banner (its ghost runs along), and all of them (read once, then kept here). */
  let best: CourseBestRecord | null = null;
  let bests: CourseBestRecord[] | null = null;
  let ghost: THREE.Group | null = null;
  let gate: { palette: readonly string[]; len: number; has: boolean } | null = null;
  let shownText = '';

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'btn course-chip3d';
  chip.hidden = true;
  chip.title = 'Tap to stop the run';
  chip.addEventListener('click', () => {
    const at = courseStop(run); // you may still stand on the banner: it starts nothing until you step on it again
    stop();
    run = at;
  });
  h.ui.append(chip);

  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.35, depthWrite: false });

  function readBests(): CourseBestRecord[] {
    if (bests) return bests;
    try {
      return (bests = decodeBests(store?.getItem(COURSE_BEST_KEY) ?? null));
    } catch {
      return (bests = []);
    }
  }
  const inWorld = (sig: string): string => courseWorld(h.world?.() ?? 0) + sig;

  function clearGhost(): void {
    ghost?.removeFromParent();
    ghost = null;
  }

  function stop(): void {
    if (run.phase === 'running') h.hold?.(false);
    run = courseIdle();
    rec = null;
    clearGhost();
    chip.hidden = true;
    shownText = '';
  }

  /** The see-through you for this start banner's best run (none = no best from this banner yet). */
  function makeGhost(start: RealmCell, avatar: THREE.Object3D): void {
    clearGhost();
    best = readBests().find((b) => b.sig.startsWith(inWorld(`${keyOf(start)}>`))) ?? null;
    if (!best || best.track.length < 2) return;
    const copy = clone(avatar);
    copy.visible = true;
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = ghostMat;
        o.castShadow = false;
      }
    });
    ghost = new THREE.Group();
    ghost.name = 'courseGhost';
    ghost.add(copy);
    scene.add(ghost);
  }

  function onEvent(e: CourseEvent, nowMs: number, avatar: THREE.Object3D, checksBefore: number): void {
    h.sound(e.kind);
    if (e.kind === 'start' || e.kind === 'restart') {
      rec = new GhostRecorder(nowMs);
      makeGhost(e.at, avatar);
      const b = best ? `  Best ${courseTime(best.ms)}` : '';
      h.toast(e.kind === 'start' ? `Course! Carry the mug to the bell.${b}` : 'Back at the banner: the clock starts again.');
    } else if (e.kind === 'check') {
      h.poke({ x: e.at.x, y: e.at.y - 1, z: e.at.z });
      h.toast(`Lantern ${e.n}: you come back here if you fall.`);
    } else if (e.kind === 'miss') {
      h.respawnAt(e.to);
    } else if (e.kind === 'finish') {
      h.poke({ x: e.at.x, y: e.at.y - 1, z: e.at.z });
      h.cheer();
      const sig = inWorld(courseSig(e.start, e.at));
      const old = readBests().find((b) => b.sig === sig)?.ms ?? null;
      const isBest = old === null || e.ms < old;
      if (isBest && rec) {
        best = { sig, ms: courseBest(old, e.ms), track: rec.points };
        bests = putBest(readBests(), best);
        try {
          store?.setItem(COURSE_BEST_KEY, encodeBests(bests));
        } catch {
          // memory full or blocked: the time still shows
        }
      }
      const misses = e.misses ? `, ${e.misses} ${e.misses === 1 ? 'miss' : 'misses'}` : '';
      h.toast(isBest ? `Delivered! ${courseTime(e.ms)}${misses}. ${old === null ? 'Your first time on this course.' : 'New best!'}` : `Delivered! ${courseTime(e.ms)}${misses}. Best ${courseTime(old!)}.`);
      rec = null;
      clearGhost();
    } else {
      // A banner kept as decor: walking off from it without a lantern ends the run quietly.
      if (e.why !== 'far' || checksBefore > 0) h.toast(e.why === 'gone' ? 'Your checkpoint is gone: run over.' : e.why === 'far' ? 'You left the course: run over.' : 'Run over.');
      rec = null;
      clearGhost();
    }
  }

  return {
    get running(): boolean {
      return run.phase === 'running';
    },
    /** Per frame on the land: `stand` = the walker's stand cell, `feet` = the drawn feet, `avatar` = your doll (only copied). */
    frame(g: RealmGrid, stand: RealmCell, grounded: boolean, feet: { x: number; y: number; z: number }, avatar: THREE.Object3D, nowMs: number): void {
      if (!gate || gate.palette !== g.palette || gate.len !== g.palette.length) gate = { palette: g.palette, len: g.palette.length, has: landHasCourse(g) };
      if (!gate.has && run.phase === 'idle') return;
      const checksBefore = run.checks.length;
      const r = stepCourse(run, g, stand, grounded, nowMs);
      const was = run.phase === 'running';
      run = r.run;
      if (was !== (run.phase === 'running')) h.hold?.(!was);
      if (r.event) onEvent(r.event, nowMs, avatar, checksBefore);
      if (run.phase !== 'running') {
        if (!chip.hidden) chip.hidden = true;
        return;
      }
      rec?.feed(nowMs, feet);
      const ms = courseElapsed(run, nowMs);
      if (ghost && best) {
        const p = ghostAt(best.track, ms);
        if (p) ghost.position.set(p.x, p.y, p.z);
        const yaw = ghostYaw(best.track, ms);
        if (yaw !== null) ghost.rotation.y = yaw;
      }
      const lanterns = run.checks.length ? `  Lantern ${run.checks.length}` : '';
      const text = `${courseTime(ms)}${lanterns}`;
      if (text !== shownText) {
        shownText = text;
        chip.textContent = text;
      }
      if (chip.hidden) chip.hidden = false;
    },
    /** Leaving the land (or a respawn to the doorstep) ends any run. */
    reset: stop,
    /** For the e2e hook. */
    state: () => ({ phase: run.phase, checks: run.checks.length, misses: run.misses, best: (best ?? readBests()[0])?.ms ?? null, ghost: ghost !== null }),
  };
}
