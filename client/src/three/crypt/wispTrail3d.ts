import * as THREE from 'three';
import { chaseWisp, DUNGEON_BLOCK as U, freshWisps, WISP_TIME_MS, wispCourse, type DungeonRun, type WispCourse } from '@pixel-hotel/shared';
import { wispReturn } from './wispReturn.ts';
import { wispResult } from './wispScore.ts';
import { blockIndex } from '../../dungeon/fog.ts';

/** One batch of faceted lights. A completed trail leaves a little shoulder light until the next floor. */
export class WispTrail3d {
  private course: WispCourse | null = null;
  private race = freshWisps();
  private retryUntil = 0;
  private result = '';

  get racing() {
    return this.race.taken > 0 && this.race.finish === undefined;
  }

  hide() {
    this.lights.visible = false;
    this.line('');
  }

  get bestMs(): number | undefined {
    return this.race.bestMs;
  }
  private readonly lights = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), 24);
  private readonly pose = new THREE.Matrix4();
  private readonly blue = new THREE.Color(0x66eeff);
  private readonly gold = new THREE.Color(0xffcc61);

  constructor(scene: THREE.Scene, private readonly line: (text: string) => void) {
    this.lights.frustumCulled = false;
    this.lights.visible = false;
    this.lights.raycast = () => {};
    scene.add(this.lights);
  }

  reset(run: DungeonRun): void {
    this.course = wispCourse(run);
    this.retryUntil = 0;
    this.result = '';
    this.race = freshWisps();
    this.lights.visible = false;
    this.line('');
  }

  draw(run: DungeonRun, seen: ReadonlySet<number>, reduced: boolean, fighting = false): void {
    const course = this.course;
    if (!course) return;
    const time = run.timeMs;
    const before = this.race;
    if (run.status === 'active') this.race = chaseWisp(course, before, run.player, time);
    const { taken, start, finish, bestMs } = this.race;
    if (before.taken && !taken) this.retryUntil = time + 3000;
    if (finish !== undefined && before.finish === undefined) this.result = wispResult(finish - start, before.bestMs);
    const bob = reduced ? 0 : 0.06 * Math.sin(time / 180);
    let count = 0;
    const put = (x: number, y: number, z: number, size: number, color: THREE.Color) => {
      this.pose.makeScale(size, size * 1.4, size).setPosition(x, y, z);
      this.lights.setMatrixAt(count, this.pose);
      this.lights.setColorAt(count++, color);
    };
    const best = bestMs === undefined ? '' : `Best ${(bestMs / 1000).toFixed(1)}s`;
    if (bestMs !== undefined) {
      put(run.player.x / U - 0.42, 1.65 + bob, run.player.y / U, 0.135, this.gold);
    }
    // A completed run keeps its score while the first light becomes available again.
    const next = finish === undefined ? taken : 0;
    const stop = course.stops[next]!;
    if (finish !== undefined && time - finish < 3000) {
      this.line(this.result);
    } else if (next) {
      const seconds = Math.ceil((start + WISP_TIME_MS - time) / 1000);
      const progress = `${next}/3 · ${seconds}s`;
      this.line(best ? `${progress} · ${best}` : `Wisps ${progress}`);
    } else if (time < this.retryUntil) {
      this.line('Time up! The first wisp is back.');
    } else if (fighting) {
      this.line(''); // an invitation can wait until the fight is over; a race under way keeps its clock
    } else if (best) {
      this.line(`${best} · Chase the wisps again`);
    } else {
      this.line(seen.has(blockIndex(run.map, course.path[stop]!)) ? `Catch 3 wisps in ${WISP_TIME_MS / 1000} s` : '');
    }
    // On the way back, gold leads to the first blue light. Stay on explored tiles.
    if (!next && (finish !== undefined || this.retryUntil > 0)) {
      const trail = wispReturn(course, run.player, run.map.cols, seen);
      for (let j = 0; j < trail.length; j++) {
        const p = course.path[trail[j]!]!;
        const pulse = reduced ? 0 : 0.035 * Math.max(0, Math.cos(time / 210 - j * 1.2));
        put(p.x / U, 0.15, p.y / U, 0.075 + pulse, this.gold);
      }
    }
    for (let i = next ? course.stops[next - 1]! + 1 : stop; i <= stop; i++) {
      const p = course.path[i]!;
      if (!seen.has(blockIndex(run.map, p))) continue;
      const x = p.x / U, z = p.y / U;
      if (i === stop) {
        put(x, 0.68 + bob, z, 0.22, this.blue);
        put(x, 0.22, z, 0.085, this.gold);
      } else put(x, 0.15, z, 0.075, this.blue);
    }
    this.lights.visible = count > 0;
    this.lights.count = count;
    if (count) {
      this.lights.instanceMatrix.needsUpdate = true;
      this.lights.instanceColor!.needsUpdate = true;
    }
  }
}
