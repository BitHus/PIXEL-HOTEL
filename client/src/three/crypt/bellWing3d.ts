import * as THREE from 'three';
import { BellTour, DUNGEON_BLOCK as U, type DungeonRun, type Point } from '@pixel-hotel/shared';
import { blockIndex } from '../../dungeon/fog.ts';
import type { CryptHud3d } from './cryptHud3d.ts';
import type { WispTrail3d } from './wispTrail3d.ts';

const amber = new THREE.Color(0xffaf39);
const light = new THREE.Color(0xfff5ac);
const shade = new THREE.Color(0xca6aff);

/** The bell uses ordinary crypt steering, including tap-to-walk, stick, arrows and WASD.
 * Only accepting, changing the guide and leaving require explicit button input. */
export class BellWing3d {
  private readonly tour = new BellTour();
  private readonly marks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 40);
  private readonly pose = new THREE.Matrix4();

  constructor(scene: THREE.Scene, private panel: CryptHud3d['wing'], live: () => DungeonRun | null,
    private wisps: WispTrail3d, private say: (text: string) => void) {
    this.marks.frustumCulled = false;
    this.marks.visible = false;
    this.marks.raycast = () => {};
    scene.add(this.marks);
    panel.select.onclick = () => {
      const r = live();
      if (!r) return;
      const start = this.tour.phase === 'offer';
      this.tour.select(r, wisps.racing);
      if (start && this.tour.active) say('Walk to three flames in any order. Gold guides you.');
    };
    panel.retreat.onclick = () => {
      const r = live();
      if (!r || !this.tour.active) return;
      this.tour.retreat(r);
      say('Left the wing. Your crypt run continues.');
    };
  }

  clear() {
    this.tour.clear();
    this.marks.visible = false;
    this.panel.root.hidden = true;
  }

  floor(run: DungeonRun) {
    this.tour.floor(run);
    this.marks.visible = false;
    this.panel.root.hidden = true;
  }

  draw(run: DungeonRun, seen: ReadonlySet<number>): boolean {
    const t = this.tour;
    if (!t.crowned && !t.active && t.phase !== 'offer') {
      this.marks.visible = false;
      if (!this.panel.root.hidden) this.panel.root.hidden = true;
      return false;
    }
    const before = t.phase;
    t.update(run);
    if (before !== t.phase) {
      if (t.phase === 'timeout') this.say('The shade caught the flame. Your crypt run continues.');
      if (t.phase === 'chase') this.say('Long gate stays open. Enter the shortcut on gold.');
      if (t.phase === 'escaped') this.say('Bell crown earned for this run!');
    }
    const showing = run.status === 'active' && !this.wisps.racing;
    const offer = showing && t.phase === 'offer' && t.nearBell(run);
    const { root, line, select, retreat } = this.panel;
    const hide = !offer && !t.active;
    if (root.hidden !== hide) root.hidden = hide;
    const focus = t.target;
    if (!hide && focus) {
      const swap = t.phase === 'chase' || (t.phase === 'circuit' && t.count < 2);
      const note = offer ? 'Light 3 flames and escape for a crown this run. Leaving forfeits it.'
        : t.phase === 'circuit' ? t.count + '/3 flames - ' + focus.name
        : t.phase === 'home' ? 'Return to the bell'
        : t.stepOff && !focus.shortcut ? 'Step off. Follow gold trail.'
        : t.stepOff && t.remaining <= t.beatSeconds ? 'Step off. Use long gate.'
        : t.stepOff ? 'Step off. Re-enter on gold.'
        : !focus.shortcut ? focus.name + ' always open'
        : focus.open ? 'Cross now! Gold for ' + t.beatSeconds + 's'
        : t.remaining <= t.beatSeconds ? 'Closed. Use long gate.'
        : 'Wait outside. Gold in ' + t.beatSeconds + 's';
      const message = offer ? note : t.remaining + 's - ' + note;
      const label = offer ? 'Start wing (45s)' : t.phase === 'chase' ? (focus.shortcut ? 'Long gate' : 'Shortcut') : 'Swap flame';
      if (line.textContent !== message) line.textContent = message;
      if (select.textContent !== label) select.textContent = label;
      if (select.hidden !== (!offer && !swap)) select.hidden = !offer && !swap;
      if (retreat.hidden !== offer) retreat.hidden = offer;
    }

    let count = 0;
    const put = (p: Point, y: number, width: number, height: number, color: THREE.Color, dx = 0) => {
      this.pose.makeScale(width, height, width).setPosition(p.x / U + dx, y, p.y / U);
      this.marks.setMatrixAt(count, this.pose);
      this.marks.setColorAt(count++, color);
    };
    if (t.crowned) {
      put(run.player, 2.12, 0.39, 0.09, amber);
      for (const x of [-0.16, 0, 0.16]) put(run.player, 2.21, 0.09, x ? 0.14 : 0.23, light, x);
    }
    if (showing) {
      for (const p of t.trail) if (seen.has(blockIndex(run.map, p))) put(p, 0.12, 0.16, 0.09, amber);
      for (const a of t.targets) {
        const p = a.point;
        if (!seen.has(blockIndex(run.map, p))) continue;
        const color = a.open ? amber : shade;
        put(p, 0.14, 0.63, 0.08, color);
        if (a.name === 'bell') {
          put(p, 0.77, 0.46, 0.12, amber);
          put(p, 0.96, 0.33, 0.27, amber);
          put(p, 0.65, 0.13, 0.15, light);
        } else if (t.phase === 'chase') {
          for (const x of [-0.33, 0.33]) put(p, 0.61, 0.12, 1.05, color, x);
          if (!a.open || (a.shortcut && t.stepOff)) put(p, 0.68, 0.58, 0.14, shade);
        } else {
          put(p, 0.56, 0.25, 0.44, amber);
          put(p, 0.84, 0.13, 0.23, light);
        }
        if (focus?.point === p) put(p, 1.32, 0.17, 0.17, light);
      }
    }
    this.marks.count = count;
    this.marks.visible = count > 0;
    if (count) {
      this.marks.instanceMatrix.needsUpdate = true;
      this.marks.instanceColor!.needsUpdate = true;
    }
    return t.active;
  }
}
