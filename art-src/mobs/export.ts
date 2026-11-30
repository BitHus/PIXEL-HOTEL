// Exports the REAL built mob geometry (posed, in world space) as JSON shots for the Blender render.
//   npx tsx art-src/mobs/export.ts <out.json> [sheet,sheet]
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { createMob, MOB_KINDS, MOB_NAMES, type MobKind, type MobOpts, type MobPose } from '../../client/src/three/mobs/createMob.ts';

interface Shot { id: string; sheet: string; kind: MobKind; label: string; opts?: MobOpts; pose: MobPose; turn: number }

/** How each kind stands for the picture (radians; in the game it turns to face the avatar). */
const TURN: Partial<Record<MobKind, number>> = { tomb_ram: -0.12, ash_bowman: -0.2, glint_beetle: 0.05, rock_worm: -0.15, pebble_mite: 0.25 };
const T = 0.55;
const shots: Shot[] = [];
const add = (sheet: string, kind: MobKind, label: string, pose: Partial<MobPose> = {}, opts?: MobOpts): void => {
  shots.push({ id: `${sheet}-${shots.filter((s) => s.sheet === sheet).length}`, sheet, kind, label, opts, pose: { t: T, ...pose }, turn: TURN[kind] ?? 0.4 });
};
for (const k of MOB_KINDS) {
  add('main', k, 'idle');
  add('main', k, 'wind-up', { windup: 1 });
}
for (const k of MOB_KINDS) add('elite', k, 'elite', {}, { elite: true });
add('forms', 'mimic', 'asleep (chest)', { hidden: 1 });
add('forms', 'mimic', 'lid twitch', { hidden: 1, twitch: 1 });
add('forms', 'pebble_mite', 'hidden (ore rock)', { hidden: 1 });
add('forms', 'rock_worm', 'under ground', { hidden: 1 });
add('forms', 'rock_worm', 'under: wind-up', { hidden: 1, windup: 0.8, t: 0.62 });
add('forms', 'cave_bat', 'asleep, hanging', { hidden: 1 });
add('forms', 'tomb_ram', 'dazed', { dazed: 1 });
add('forms', 'twin_ooze', 'small twin', {}, { small: true });
for (const k of MOB_KINDS) {
  add('motion', k, 'half wind-up', { windup: 0.45 });
  add('motion', k, 'moving', { move: 1, t: 0.68 });
  add('motion', k, 'hurt', { hurt: 1 });
  add('motion', k, 'death .35', { death: 0.35 });
  add('motion', k, 'death .68', { death: 0.68 });
}

const only = process.argv[3]?.split(',');
const stats: Record<string, number> = {};
const round = (a: ArrayLike<number>): number[] => Array.from(a, (v) => Math.round(v * 1e5) / 1e5);

const out = shots.filter((s) => !only || only.includes(s.sheet)).map((s) => {
  const mob = createMob(s.kind, s.opts);
  mob.update(s.pose);
  mob.root.rotation.y = s.turn;
  mob.root.updateMatrixWorld(true);
  const meshes: unknown[] = [];
  const walk = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    if (o instanceof THREE.Mesh) {
      const src = o.geometry as THREE.BufferGeometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      g.applyMatrix4(o.matrixWorld);
      const m = o.material as THREE.MeshStandardMaterial;
      const n = g.attributes.position!.count;
      const basic = o.material instanceof THREE.MeshBasicMaterial;
      const layer = (o.userData.layer as string | undefined) ?? (o.name === 'shade' ? 'shade' : basic ? 'glow' : 'lit');
      const col = g.attributes.color && m.vertexColors ? round(g.attributes.color.array) : round(Array.from({ length: n }, () => m.color.toArray()).flat());
      meshes.push({
        layer, pos: round(g.attributes.position!.array), nor: g.attributes.normal ? round(g.attributes.normal.array) : null, col,
        opacity: m.opacity, emissive: m.emissive ? m.emissive.toArray().map((v) => v * (m.emissiveIntensity ?? 1)) : [0, 0, 0],
      });
    }
    for (const c of o.children) walk(c);
  };
  walk(mob.root);
  return { ...s, name: MOB_NAMES[s.kind], meshes };
});
for (const k of MOB_KINDS) {
  let tris = 0;
  createMob(k).root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
  });
  stats[k] = tris;
}
writeFileSync(process.argv[2]!, JSON.stringify({ shots: out, stats }));
console.log(out.length, 'shots');
