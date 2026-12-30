// L2c THE PET THAT FOLLOWS YOU (the carnival's three and the earned ones; L14c / L14d; shared/src/companion.ts): the pet you let out walks (or flutters, or hovers) a
// little way behind the own avatar along its own footsteps (companionTrail.ts), in every room and on the square, park and carnival
// grounds; it hides in a mine, crypt or land run and wherever the avatar is hidden. Let out / put away: the bag's 'Let out' / 'Put away'
// button or a tap on the pet's hotbar slot (game/inventory3d.ts) -> toggle() -> GameAPI.setCompanion. The pet stays a bag item; only
// which one is out is saved (Player.companion). Look only: no rule, no stats.
import * as THREE from 'three';
import { companionOf, getMaterialType, rankOf, type GameAPI, type Player } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { reducedMotion } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { faintShadow, sunCasts } from '../people/petShadow.ts';
import { buildCompanion, poseCompanion, type CompanionParts } from './companionModels.ts';
import { loadPet } from './filePets.ts';
import { easeToward, FOLLOW_GAP, keepOff, pushTrail, trailPoint, type TrailPoint } from './companionTrail.ts';

/** How snappily the pet eases onto its trail spot (per second). */
const FOLLOW_RATE = 6;
/** Turn rate toward where it goes or looks (per second). */
const TURN_RATE = 8;
/** Speed (units per second) that counts as full running for the pose. */
const FULL_SPEED = 3;
/** A flyer drifts a little to the avatar's side so it is not hidden right behind it (units). */
const SIDE_DRIFT = 0.35;
/** How many pets from a file stay in memory: the one that is out and the one before it. */
const FILES_KEPT = 2;
/** The longest frame step (s): a stalled tab never flings the pet. */
const MAX_DT = 0.1;

export interface Companion3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  toast: Toast;
  /** Which way the camera looks from (radians): a big flyer keeps beside you on the screen. */
  viewYaw(): number;
  /** True while a run (mine, crypt) or the land owns the screen: the pet hides. */
  away(): boolean;
  /** A close look (the tap, the pan, the board) has the screen: the pet waits out of the picture. */
  closeUp(): boolean;
}

export function setupCompanion3d(h: Companion3dHooks) {
  let outId: string | null = null;
  let pet: { id: string; parts: CompanionParts; shadow: ReturnType<typeof faintShadow>; yaw: number; speed: number; turn: number; hand: 1 | -1 } | null = null;
  /** Each pet is built once and kept, the one let out last at the end; of those from a file (their pictures are big) only FILES_KEPT stay. */
  const built = new Map<string, CompanionParts>();
  const trail: TrailPoint[] = [];
  const at = new THREE.Vector3();
  let last = -1;
  let t = 0;
  let busy = false;

  const drop = (): void => {
    if (!pet) return;
    h.scene.remove(pet.parts.root, pet.shadow);
    pet.shadow.material.dispose();
    pet = null;
  };

  /** The player came back from the GameAPI: which pet is out (a pet that left the bag goes too). */
  function onPlayer(p: Player): void {
    outId = companionOf(p);
    if (pet && pet.id !== outId) drop();
  }

  /** Let this pet out, or put it away when it is the one out. */
  async function toggle(id: string): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const name = getMaterialType(id as Parameters<typeof getMaterialType>[0]).name;
      const rank = rankOf(id);
      const away = outId === id;
      if (!(await h.api.setCompanion(away ? null : id))) return h.toast('Your pet stays in the bag for now.');
      outId = away ? null : id;
      if (pet && pet.id !== outId) drop();
      h.toast(away ? [{ name, rank }, ' hops back into your bag.'] : [{ name, rank }, ' follows you now. Double-tap it in your bag or tap its hotbar slot to put it away.']);
    } finally {
      busy = false;
    }
  }

  /** A pet from a file is on its way until then (or did not come: the next try is a while later). */
  const waits = new Map<string, number>();
  function make(id: string): void {
    if (last < (waits.get(id) ?? 0)) return;
    const parts = built.get(id) ?? buildCompanion(id);
    if (!parts) return;
    if (parts.late) {
      waits.set(id, Infinity);
      loadPet(id, parts).then(() => { built.set(id, parts); waits.delete(id); }, () => waits.set(id, last + 5000));
      return;
    }
    built.delete(id);
    built.set(id, parts);
    for (const [old, p] of [...built].filter(([, p]) => p.free).slice(0, -FILES_KEPT)) {
      p.free!();
      built.delete(old);
    }
    const shadow = faintShadow();
    shadow.scale.setScalar(parts.scale ? 0.55 : parts.kind === 'walk' ? 0.42 : 0.32); // the ones of true size are bigger
    const p = h.me.c.root.position;
    const side = trailPoint(trail, parts.gap ?? FOLLOW_GAP) ?? { x: p.x - 0.6, y: p.y, z: p.z };
    parts.root.position.set(side.x, side.y, side.z);
    h.scene.add(parts.root, shadow);
    pet = { id, parts, shadow, yaw: h.me.c.root.rotation.y, speed: 0, turn: 0, hand: -1 };
  }

  /** Every frame (now = ms clock): follow, pose, hide. */
  function tick(now: number): void {
    const dt = last < 0 ? 0 : Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    const me = h.me.c.root;
    const shown = outId !== null && me.visible && me.parent !== null && !h.away();
    if (!shown) {
      if (pet) pet.parts.root.visible = pet.shadow.visible = false;
      trail.length = 0;
      return;
    }
    const jumped = pushTrail(trail, { x: me.position.x, y: me.position.y, z: me.position.z }) === 'jump';
    if (!pet && outId) make(outId);
    if (!pet) return;
    pet.parts.root.visible = pet.shadow.visible = !h.closeUp();
    const root = pet.parts.root;
    const goal = trailPoint(trail, pet.parts.gap ?? FOLLOW_GAP)!;
    const spot = pet.parts.kind === 'walk' ? keepOff(goal, me.position, me.rotation.y) : goal;
    let gx = spot.x;
    let gz = spot.z;
    if (pet.parts.kind !== 'walk') {
      // A flyer keeps a little to the avatar's right (its own right as it faces).
      const yaw = me.rotation.y;
      const side = pet.parts.side;
      if (side) {
        // A big one: left or right of you on the screen, on the side it comes from; it lags a little while you walk.
        const cam = h.viewYaw();
        const lagX = goal.x - me.position.x;
        const lagZ = goal.z - me.position.z;
        const at = lagX * Math.cos(cam) - lagZ * Math.sin(cam);
        if (Math.abs(at) > 0.3) pet.hand = at > 0 ? 1 : -1;
        gx = me.position.x + Math.cos(cam) * side * pet.hand + lagX * 0.3;
        gz = me.position.z - Math.sin(cam) * side * pet.hand + lagZ * 0.3;
      } else {
        gx += Math.cos(yaw) * SIDE_DRIFT;
        gz -= Math.sin(yaw) * SIDE_DRIFT;
      }
    }
    if (jumped) root.position.set(gx, goal.y, gz); // a new room: it arrives with you
    const bx = root.position.x;
    const bz = root.position.z;
    root.position.x = easeToward(bx, gx, dt, FOLLOW_RATE);
    root.position.z = easeToward(bz, gz, dt, FOLLOW_RATE);
    root.position.y = easeToward(root.position.y, goal.y, dt, FOLLOW_RATE * 1.5);
    const vx = dt > 0 ? (root.position.x - bx) / dt : 0;
    const vz = dt > 0 ? (root.position.z - bz) / dt : 0;
    const speed = Math.hypot(vx, vz);
    pet.speed = easeToward(pet.speed, Math.min(1, speed / FULL_SPEED), dt, 8);
    // Face where it goes; standing, turn to look at you.
    const look = speed > 0.15 ? Math.atan2(vx, vz) : Math.atan2(me.position.x - root.position.x, me.position.z - root.position.z);
    let d = look - pet.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    pet.yaw += d * Math.min(1, TURN_RATE * dt);
    pet.turn = easeToward(pet.turn, Math.max(-1, Math.min(1, d * 2)), dt, 5); // a flyer leans into its turn
    root.rotation.y = pet.yaw;
    poseCompanion(pet.parts, pet.speed, t, reducedMotion(), pet.turn);
    at.copy(root.position);
    if (sunCasts(pet.shadow)) pet.shadow.visible = false;
    pet.shadow.position.set(at.x, at.y + 0.02, at.z);
  }

  return {
    onPlayer,
    toggle,
    tick,
    /** The pet out now (null = none). */
    out: (): string | null => outId,
    /** e2e: whether the pet is drawn and where (world units). */
    get shown(): { id: string; x: number; y: number; z: number } | null {
      if (!pet || !pet.parts.root.visible) return null;
      const p = pet.parts.root.position;
      return { id: pet.id, x: p.x, y: p.y, z: p.z };
    },
  };
}

export type Companion3d = ReturnType<typeof setupCompanion3d>;
