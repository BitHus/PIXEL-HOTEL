// STATE (30 Nov, artist): DONE = 16 models (11 crypt incl. Bone King, 5 mine), elite look, idle / move / wind-up / hurt / death / hidden /
// dazed poses, tests, Blender sheets (art-src/mobs/). WIRED into the crypt and mine (30 Nov, mobs/wire.ts BLOCKY_MOBS, false = old chunky models); seen in the three.js renderer;
// no Gravewarden or Bone King phase 2 look yet. Sheets: export.ts, then render.py (Blender), then sheet.mjs.
// createMob(kind, opts): the one way to make a mob. update(pose) is pure: every joint goes back to rest, the kind poses it, then the
// shared layers go on top: the wind-up flash, the hurt flash and squash, the dazed stars, the elite embers, the death fade-out.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { ashBowman } from './ashBowman.ts';
import { bellKeeper } from './bellKeeper.ts';
import { lidWarden } from './lidWarden.ts';
import { boneKing } from './boneKing.ts';
import { mimic } from './beasts.ts';
import { lastPour } from './lastPour.ts';
import { caveBat, gloomBat } from './bats.ts';
import { rattlebones } from './rattlebones.ts';
import { tombRam } from './tombRam.ts';
import { wickling } from './wickling.ts';
import { glintBeetle, rockWorm } from './critters.ts';
import { pebbleMite } from './pebbleMite.ts';
import { GLOW_ASLEEP, GLOW_RIM, selfLight } from './mobGlow.ts';
import { blow, clamp01, ease, HIT, MobKit, span, type MobBuilder } from './mobKit.ts';
import { laserSentinel } from './sentinel.ts';
import { bogSlime, caveSlime, twinOoze } from './oozes.ts';
import { STRIKE_S } from './wire.ts';
import type { Mob, MobKind, MobOpts, MobPose, SkinMob } from './mobTypes.ts';

export * from './mobTypes.ts';

const BUILDERS: Record<Exclude<MobKind, SkinMob>, MobBuilder> = {
  bog_slime: bogSlime, twin_ooze: twinOoze, rattlebones, ash_bowman: ashBowman, tomb_ram: tombRam, wickling,
  lid_warden: lidWarden, gloom_bat: gloomBat, bell_keeper: bellKeeper, mimic, bone_king: boneKing, laser_sentinel: laserSentinel,
  cave_slime: caveSlime, cave_bat: caveBat, pebble_mite: pebbleMite, rock_worm: rockWorm, glint_beetle: glintBeetle,
  last_pour: lastPour,
};

/** These go through the shared finish (models/finish.ts), materials read off their tones. */
const WORN: ReadonlySet<MobKind> = new Set<MobKind>(['bone_king', 'rattlebones', 'tomb_ram', 'ash_bowman', 'lid_warden', 'bell_keeper', 'gloom_bat', 'cave_bat', 'bog_slime', 'twin_ooze', 'cave_slime', 'wickling', 'laser_sentinel', 'rock_worm', 'glint_beetle', 'mimic']);

const EMBERS = 9;
const STARS = 3;

/** Glowing bits that circle or rise: ONE instanced mesh per mob (PERF 19 Dec: was one mesh = one draw call per bit). */
interface Sparks {
  group: THREE.Group;
  mesh: THREE.InstancedMesh;
  /** Places bit i (reused scratch object, no allocation per frame). */
  set(i: number, x: number, y: number, z: number, scale: number, rx: number, ry: number): void;
}
function sparks(n: number, radius: number, color: string): Sparks {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(radius, 0), new THREE.MeshBasicMaterial({ color }), n);
  mesh.raycast = () => {};
  // The bits move around the body; the default bounding sphere is the geometry at the origin, so never cull (as the separate meshes were tiny anyway).
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  const o = new THREE.Object3D();
  const set = (i: number, x: number, y: number, z: number, scale: number, rx: number, ry: number): void => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    o.scale.setScalar(scale);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { group, mesh, set };
}

export function createMob(kind: MobKind, opts: MobOpts = {}, skin?: MobBuilder): Mob {
  const elite = opts.elite === true;
  const kit = new MobKit(elite);
  // The finished look is kept per kind; of the two small oozes the seed picks the colour (oozes.ts), so it belongs in the name.
  if (!skin && WORN.has(kind)) kit.finish = { byTone: true, foot: 0.25, key: `${kind}|${JSON.stringify(opts, (k, v: unknown) => (k === 'seed' ? undefined : v))}${opts.small ? `|${(opts.seed ?? 0) % 2}` : ''}` };
  const build = skin ?? BUILDERS[kind as Exclude<MobKind, SkinMob>];
  if (!build) throw new Error(`${kind} needs its skin (crypt/cryptSkins.ts)`);
  const model = build(kit, opts);
  const rest = kit.bake();
  const root = kit.root;
  root.name = `mob:${kind}`;

  const stars = sparks(STARS, 0.07, hex('butter'));
  stars.group.name = 'stars';
  stars.group.visible = false;
  root.add(stars.group);
  const embers = elite ? sparks(EMBERS, 0.065, hex('gold')) : null;
  if (embers) {
    embers.group.name = 'embers';
    root.add(embers.group);
  }

  const tellColor = new THREE.Color(hex(model.tell));
  const hurtColor = opts.hurtTone === 'white' ? new THREE.Color(1, 1, 1) : new THREE.Color(hex('red'));
  const eliteColor = new THREE.Color(hex('orange'));
  const nodder = root.getObjectByName('head');
  const phase = ((opts.seed ?? 0) * 1.618) % (Math.PI * 2);
  const lit = [kit.mats.lit, kit.mats.jelly] as const;
  const full: Required<MobPose> = { t: 0, move: 0, windup: 0, strike: 0, rush: 0, reach: 0, act: 'melee', hurt: 0, flash: 0, death: 0, hidden: 0, twitch: 0, dazed: 0, sleep: 0, far: 0 };

  const update = (pose: MobPose): void => {
    const death = clamp01(pose.death ?? 0);
    const alive = death > 0 ? 0 : 1;
    full.t = pose.t + phase;
    full.move = clamp01(pose.move ?? 0) * alive;
    full.strike = clamp01(pose.strike ?? 0) * alive;
    // The swing starts from the full wind-up, whatever the caller says: never one picture in the rest pose between the two (24 Dec).
    const tell = full.strike > 0 ? 0 : clamp01(pose.windup ?? 0) * alive;
    full.windup = full.strike > 0 && full.strike < HIT ? 1 : tell;
    full.rush = clamp01(pose.rush ?? 0) * alive;
    full.reach = pose.reach ?? 0;
    full.act = pose.act ?? 'melee';
    full.hurt = clamp01(pose.hurt ?? 0);
    full.flash = clamp01(pose.flash ?? 0);
    full.death = death;
    full.hidden = clamp01(pose.hidden ?? 0) * alive;
    full.twitch = clamp01(pose.twitch ?? 0) * alive;
    full.dazed = clamp01(pose.dazed ?? 0) * alive * (1 - blow(full).hit); // a blow that missed is finished first, then it reels
    full.sleep = clamp01(pose.sleep ?? 0) * alive;
    full.far = clamp01(pose.far ?? 0);
    for (const r of rest) {
      r.o.position.copy(r.p);
      r.o.rotation.copy(r.r);
      r.o.scale.copy(r.s);
      r.o.visible = true;
    }
    // Asleep: the start of its own fall (a heap of bones, a flat slime) or, for the others, a nod; it wakes by running that backwards.
    const nap = ease(full.sleep);
    if (nap > 0 && model.nap) full.death = model.nap * nap;
    model.animate(full);
    full.death = death;
    if (nap > 0) {
      const breath = Math.sin(pose.t * 1.7 + phase) * 0.035 * nap;
      kit.pose.scale.y *= 1 + breath - (model.nap ? 0 : 0.12 * nap);
      kit.pose.scale.x *= 1 - breath * 0.5;
      if (!model.nap && nodder) nodder.rotation.x += 0.5 * nap;
    }
    kit.glow.sleep.value = Math.max(nap, span(death, 0.02, 0.2)); // the eyes go out first
    kit.glow.lamp.value = (1 - nap) * (1 - death);
    if (opts.standout) {
      kit.glow.self.value = selfLight(full.far, nap) * (1 - death);
      kit.glow.rim.value = GLOW_RIM * (kit.finish || skin ? 0.5 : 1) * (1 - (1 - GLOW_ASLEEP) * nap) * (1 - death);
    }

    // Hurt: a quick squash and a jolt backwards.
    const jolt = full.hurt * alive * (model.flinch ? 0.45 : 1);
    const p = kit.pose;
    p.scale.x *= 1 + 0.14 * jolt;
    p.scale.y *= 1 - 0.2 * jolt;
    p.scale.z *= 1 + 0.14 * jolt;
    p.rotation.x -= 0.2 * jolt * (1 - full.hidden);
    p.position.z -= 0.08 * jolt;

    // Death: after the fall the remains sink and shrink away.
    const gone = span(death, model.deathS ? 0.84 : 0.72, 1);
    root.visible = death < 1;
    if (gone > 0) {
      const s = Math.max(0.001, 1 - gone);
      p.scale.multiplyScalar(s);
      p.position.multiplyScalar(s);
      for (const r of rest) if (r.o.parent === root && r.o !== p) r.o.scale.multiplyScalar(s);
    }

    // Flashes: red when hit; the tell colour builds during the wind-up and blinks fast at the end; an elite always smoulders.
    const blink = tell > 0.7 ? 0.5 + 0.5 * Math.sign(Math.sin(full.t * 38)) : 0;
    const wind = tell * 0.07 + blink * 0.17;
    for (const m of lit) {
      if (full.hurt > 0.05) m.emissive.copy(hurtColor).multiplyScalar(full.hurt * (opts.standout ? 0.26 : 0.95) + full.flash * 0.3);
      else if (wind > 0) m.emissive.copy(tellColor).multiplyScalar(wind);
      else if (elite) m.emissive.copy(eliteColor).multiplyScalar(0.025 + 0.02 * Math.sin(full.t * 4));
      else m.emissive.setRGB(0, 0, 0);
    }
    kit.mats.hull.opacity = (0.78 + 0.22 * Math.sin(full.t * 6)) * (1 - death);

    stars.group.visible = full.dazed > 0.05;
    if (stars.group.visible)
      for (let i = 0; i < STARS; i++) {
        const a = full.t * 4 + (i * Math.PI * 2) / STARS;
        stars.set(i, Math.cos(a) * 0.34, model.height + 0.06 + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.34, Math.max(0.001, full.dazed), 0, a * 2);
      }
    if (embers) {
      embers.group.visible = death < 0.6;
      for (let i = 0; i < EMBERS; i++) {
        // Each ember loops: born low at the edge of the body, drifting up and shrinking. Hidden things keep theirs close to the floor.
        const life = (full.t * (0.55 + (i % 3) * 0.12) + i / EMBERS) % 1;
        const a = i * 2.4 + life * 1.3;
        const r = model.radius * (0.95 - life * 0.3);
        embers.set(i, Math.cos(a) * r, 0.08 + life * model.height * (1.1 - 0.7 * full.hidden), Math.sin(a) * r, Math.max(0.001, (1 - life) * (1 + (i % 2) * 0.4)), life * 3, a);
      }
    }
  };

  const dispose = (): void => {
    const seen = new Set<{ dispose(): void }>(Object.values(kit.mats));
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.InstancedMesh) seen.add(o);
      if (o instanceof THREE.SkinnedMesh) seen.add(o.skeleton); // geometry shared by all copies
      else seen.add(o.geometry as THREE.BufferGeometry);
      seen.add(o.material as THREE.Material);
    });
    for (const x of seen) x.dispose();
    root.removeFromParent();
  };

  update({ t: 0 });
  return { kind, elite, root, height: model.height, radius: model.radius, deathS: model.deathS ?? 0.45, strikeS: model.strikeS ?? STRIKE_S, update, dispose };
}
