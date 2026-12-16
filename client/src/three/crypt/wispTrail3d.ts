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
    const { taken, start, finish } = this.race;
    if (before.taken && !taken) this.retryUntil = time + 3000;
    const bob = reduced ? 0 : 0.06 * Math.sin(time / 180);
    let count = 0;
    const put = (x: number, y: number, z: number, size: number, color: THREE.Color) => {
      this.pose.makeScale(size, size * 1.4, size).setPosition(x, y, z);
      this.lights.setMatrixAt(count, this.pose);
      this.lights.setColorAt(count++, color);
    };
    if (finish !== undefined) {
      this.line(`Wisps 3/3 in ${((finish - start) / 1000).toFixed(1)}s`);
      put(run.player.x / U - 0.42, 1.65 + bob, run.player.y / U, 0.135, this.gold);
    } else {
      const first = course.path[course.stops[0]!]!;
      this.line(taken ? `Wisps ${taken}/3  ${Math.ceil((start + WISP_TIME_MS - time) / 1000)}s` :
        time < this.retryUntil ? 'Time up! Return to the first light.' :
        seen.has(blockIndex(run.map, first)) ? 'Walk to blue light to race' : '');
      const stop = course.stops[taken]!;
      for (let i = taken ? course.stops[taken - 1]! + 1 : stop; i <= stop; i++) {
        const p = course.path[i]!;
        if (!seen.has(blockIndex(run.map, p))) continue;
        const x = p.x / U, z = p.y / U;
        if (i === stop) {
          put(x, 0.68 + bob, z, 0.22, this.blue);
          put(x, 0.22, z, 0.085, this.gold);
        } else put(x, 0.15, z, 0.075, this.blue);
      }
    }
    this.lights.visible = count > 0;
    this.lights.count = count;
    if (count) {
      this.lights.instanceMatrix.needsUpdate = true;
      this.lights.instanceColor!.needsUpdate = true;
    }
  }
}
