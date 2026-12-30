// THE RUN-DOWN TAVERN in the game (SAVE 92; rules shared/src/restore.ts, looks room/shell/wornLook.ts). A worn spot lights up when you stand by it
// (the one near cue of the whole game); a tap walks there and asks once with what it takes; your doll hammers, dust, and the spot is whole. No list on
// the screen: the Remodel panel names what is left. Free jobs (cobweb, cloth) go at the first tap.
import * as THREE from 'three';
import { BUILD_CELL, type GameAPI, getMaterialType, type MaterialId, restoreGiftLine, type RestoreJob, type Room, wornJobs, wornSpot } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Cue } from '../core/nearCue.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';

export interface Restore3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  view: RoomView3d;
  me: OwnAvatar3d;
  toast: Toast;
  particles?: Particles3d;
  /** The bag changed. */
  refresh(): Promise<void>;
  /** The room without that spot. */
  rebuilt(room: Room): void;
}

/** A spot's box (units): where it is hit, and where you stand to mend it. */
interface Spot { job: RestoreJob; box: THREE.Box3; stand: { x: number; z: number }; top: number }

const HITS = 3;
const HIT_MS = 260;
const REACH = 1.7;

const words = (cost: RestoreJob['cost'], n: (id: MaterialId) => number = () => 1): string =>
  (Object.entries(cost) as [MaterialId, number][]).filter(([id]) => n(id) > 0).map(([id, k]) => `${k} ${getMaterialType(id).name.toLowerCase()}${k > 1 ? 's' : ''}`).join(' and ');
/** What a job takes, in words ("3 plank blocks"), "" = nothing. */
export const restoreCostWords = (job: Pick<RestoreJob, 'cost'>): string => words(job.cost);

/** The worn spots of a room with their boxes (pure). */
export function restoreSpots(room: Room): Spot[] {
  return wornJobs(room).flatMap((job) => {
    const at = wornSpot(room, job.id);
    if (!at) return [];
    const [x, z] = [at.x / BUILD_CELL, at.y / BUILD_CELL];
    const [w, y0, y1] = job.id === 'pile' || job.id === 'cellar_floor' ? [1, 0, 1.15] : at.side === undefined ? [1, 0, 0.12] : job.id === 'cobweb' ? [0.8, 1.2, 2.4] : [0.85, 0.7, 1.9];
    const box = at.side === 'back' ? new THREE.Box3(new THREE.Vector3(x - w, y0, z - 0.1), new THREE.Vector3(x + w, y1, z + 0.3))
      : at.side === 'left' ? new THREE.Box3(new THREE.Vector3(x - 0.1, y0, z - w), new THREE.Vector3(x + 0.3, y1, z + w))
        : new THREE.Box3(new THREE.Vector3(x - w, y0, z - w * 0.9), new THREE.Vector3(x + w, y1, z + w * 0.9));
    const stand = at.side === 'back' ? { x: Math.max(0.6, x), z: z + 0.8 } : at.side === 'left' ? { x: x + 0.8, z } : job.id === 'pile' || job.id === 'cellar_floor' ? { x: x - 1.6, z } : { x: x - 1.35, z };
    return [{ job, box, stand, top: Math.min(1.7, y1) }];
  });
}

export function setupRestore3d(h: Restore3dHooks) {
  let of: Room | null = null;
  let spots: Spot[] = [];
  const list = (): Spot[] => {
    if (of !== h.view.room) [of, spots] = [h.view.room, h.view.room.worn && !h.view.held ? restoreSpots(h.view.room) : []];
    return spots;
  };
  let busy = false;
  const mid = new THREE.Vector3();

  const mend = async (s: Spot): Promise<void> => {
    busy = true;
    try {
      s.box.getCenter(mid);
      h.me.c.face(Math.atan2(mid.x - h.me.pos.x / BUILD_CELL, mid.z - h.me.pos.y / BUILD_CELL));
      if (Object.keys(s.job.cost).length) {
        const need = restoreCostWords(s.job);
        const have = (await h.api.getPlayer()).materials;
        const short = words(s.job.cost, (id) => (s.job.cost[id] ?? 0) - (have[id] ?? 0));
        if (short) return void h.toast(`${s.job.do}: it takes ${need}. The block stall on the square has them.`);
        if ((await confirmBuy(h.ui, { title: s.job.do, name: `Takes ${need}`, detail: 'Out of your bag. The spot is whole again after it.', price: null, noPrice: true, yes: 'Mend it' })) !== true) return;
      }
      // Three blows of the hammer (or sweeps): the answer to the finger comes at once, the rule follows with the last one.
      const free = !Object.keys(s.job.cost).length;
      for (let i = 0; i < (free ? 1 : HITS); i++) {
        h.me.c.gesture('punch', HIT_MS);
        audio3d.act(free ? 'wipe' : 'knock');
        h.particles?.burst('dust', mid.x, Math.max(0.15, mid.y), mid.z, free ? 14 : 7);
        await new Promise((r) => window.setTimeout(r, HIT_MS));
      }
      const done = await h.api.restoreSpot(s.job.id);
      if (!done) return void h.toast('That cannot be mended now.');
      h.rebuilt(done.room);
      h.particles?.burst('dust', mid.x, Math.max(0.15, mid.y), mid.z, 16);
      audio3d.sfx('confirm');
      h.me.c.gesture('cheer', 460);
      h.toast(done.last && restoreGiftLine(done.room.kind) ? restoreGiftLine(done.room.kind) : done.job.done);
      await h.refresh();
    } finally {
      busy = false;
    }
  };

  return {
    /** The worn spots as usable things (core/nearCue.ts): a ring and one bubble when you are beside one. */
    cues: (): Cue[] =>
      list().map((s) => ({
        id: `worn:${s.job.id}`, x: s.stand.x, z: s.stand.z, hw: 0.45, hd: 0.45, top: s.top, act: 'task' as const,
        over: { x: (s.box.min.x + s.box.max.x) / 2, z: (s.box.min.z + s.box.max.z) / 2 },
        body: { x: (s.box.min.x + s.box.max.x) / 2, z: (s.box.min.z + s.box.max.z) / 2, hw: (s.box.max.x - s.box.min.x) / 2, hd: (s.box.max.z - s.box.min.z) / 2, h: s.box.max.y },
        reach: 0.9,
      })),
    /** A tap on a worn spot: the avatar walks over and mends it. False = none there. */
    tap(ray: THREE.Raycaster): boolean {
      const s = list().find((q) => ray.ray.intersectsBox(q.box));
      if (!s) return false;
      if (busy) return true;
      if (Math.hypot(h.me.pos.x / BUILD_CELL - s.stand.x, h.me.pos.y / BUILD_CELL - s.stand.z) <= REACH) void mend(s);
      else void h.api.walk({ x: s.stand.x * BUILD_CELL, y: s.stand.z * BUILD_CELL }).then((path) => {
        if (path) h.me.follow(path, () => void mend(s), true);
      });
      return true;
    },
    /** For e2e looks. */
    spots: list,
  };
}
