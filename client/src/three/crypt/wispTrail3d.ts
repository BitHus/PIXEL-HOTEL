import * as THREE from 'three';
import { chaseWisp, DUNGEON_BLOCK as U, freshWisps, WISP_TIME_MS, wispCourse, type DungeonRun, type WispCourse } from '@pixel-hotel/shared';
import { blockIndex } from '../../dungeon/fog.ts';

/** One batch of faceted lights. A completed trail leaves a little shoulder light until the next floor. */
export class WispTrail3d {
  private course: WispCourse | null = null;
  private race = freshWisps();
  private retryUntil = 0;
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
    this.race = freshWisps();
    this.lights.visible = false;
    this.line('');
  }

  draw(run: DungeonRun, seen: ReadonlySet<number>, reduced: boolean): void {
    const course = this.course;
    if (!course) return;
    const time = run.timeMs;
    const before = this.race;
    if (run.status === 'active') this.race = chaseWisp(course, before, run.player, time);
    const { taken, start, finish, bestMs } = this.race;
    if (before.taken && !taken) this.retryUntil = time + 3000;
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
      const elapsed = finish - start;
      this.line(elapsed === bestMs ? `Wisps 3/3 · ${best}` : `Wisps ${(elapsed / 1000).toFixed(1)}s · ${best}`);
    } else if (next) {
      const seconds = Math.ceil((start + WISP_TIME_MS - time) / 1000);
      const progress = `${next}/3 · ${seconds}s`;
      this.line(best ? `${progress} · ${best}` : `Wisps ${progress}`);
    } else if (time < this.retryUntil) {
      this.line('Time up! Return to the first light.');
    } else if (best) {
      this.line(`${best} · Retry at blue light`);
    } else {
      this.line(seen.has(blockIndex(run.map, course.path[stop]!)) ? 'Walk to blue light to race' : '');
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
