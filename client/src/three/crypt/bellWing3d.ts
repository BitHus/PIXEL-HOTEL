import * as THREE from 'three';
import { BellTour, DUNGEON_BLOCK as U, type DungeonRun, type Point } from '@pixel-hotel/shared';
import { blockIndex } from '../../dungeon/fog.ts';
import { Craft } from '../models/craft.ts';
import type { CryptHud3d } from './cryptHud3d.ts';
import type { WispTrail3d } from './wispTrail3d.ts';

const amber = new THREE.Color(0xffaf39);
const light = new THREE.Color(0xfff5ac);
const shade = new THREE.Color(0xca6aff);
const wax = new THREE.Color(0xe6dcc4);

/** 27 DEC (play test: 'a flat yellow block doll beside the chest'): the bell is a real one, brass in an oak frame, in the crypt's own light. */
function bellModel(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0.1);
  for (const s of [-1, 1]) {
    c.board(0.13, 0.08, 0.46, 'walnut', s * 0.36, 0, 0, { edge: 0.018 });
    c.board(0.1, 1.06, 0.1, 'oak', s * 0.36, 0.08, 0, { edge: 0.016, streaks: 2 });
  }
  c.board(0.94, 0.12, 0.15, 'oak', 0, 1.12, 0, { edge: 0.02, streaks: 2 });
  c.turn([[0, 1.0], [0.05, 1.0], [0.05, 1.12], [0, 1.12]], 8, 'ironDark');
  // Lip, waist, shoulder, crown; the inside goes dark.
  c.turn([[0, 0.62], [0.2, 0.6], [0.215, 0.5], [0.265, 0.5], [0.268, 0.535], [0.225, 0.61], [0.185, 0.74], [0.17, 0.87], [0.135, 0.96], [0.06, 1.0], [0, 1.0]], 16, 'brass', 0, 0, 0, { tones: ['dark', 'dark', 'brassDark', 'brassDark', 'brass', 'brass', 'brass', 'brass', 'brass', 'brass'] });
  c.turn([[0, 0.42], [0.045, 0.44], [0.055, 0.48], [0.03, 0.53], [0, 0.54]], 8, 'ironDark');
  c.finish(g);
  g.traverse((o) => { o.raycast = () => {}; });
  return g;
}

/** The bell uses ordinary crypt steering, including tap-to-walk, stick, arrows and WASD.
 * Only accepting, changing the guide and leaving require explicit button input. */
export class BellWing3d {
  private readonly tour = new BellTour();
  private readonly marks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.55 }), 40);
  /** What gives light itself: the flames and the small sign over the place to go. */
  private readonly flames = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0], [0.34, 0.16], [0.42, 0.34], [0.28, 0.62], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 8), new THREE.MeshBasicMaterial(), 12);
  /** The ring on the floor where you stand. */
  private readonly rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.31, 0.37, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(), 4);
  private readonly bell = bellModel();
  private readonly pose = new THREE.Matrix4();

  constructor(scene: THREE.Scene, private panel: CryptHud3d['wing'], live: () => DungeonRun | null,
    private wisps: WispTrail3d, private say: (text: string) => void) {
    for (const m of this.sets) {
      m.frustumCulled = false;
      m.raycast = () => {};
    }
    this.hide();
    scene.add(...this.sets, this.bell);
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

  private get sets(): THREE.InstancedMesh[] {
    return [this.marks, this.flames, this.rings];
  }
  private hide(): void {
    for (const m of this.sets) m.visible = false;
    this.bell.visible = false;
  }

  clear() {
    this.tour.clear();
    this.hide();
    this.panel.root.hidden = true;
  }

  floor(run: DungeonRun) {
    this.tour.floor(run);
    this.hide();
    this.panel.root.hidden = true;
  }

  draw(run: DungeonRun, seen: ReadonlySet<number>): boolean {
    const t = this.tour;
    if (!t.crowned && !t.active && t.phase !== 'offer') {
      this.hide();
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

    for (const m of this.sets) m.count = 0;
    this.bell.visible = false;
    const put = (m: THREE.InstancedMesh, p: Point, y: number, width: number, height: number, color: THREE.Color, dx = 0) => {
      this.pose.makeScale(width, height, width).setPosition(p.x / U + dx, y, p.y / U);
      m.setMatrixAt(m.count, this.pose);
      m.setColorAt(m.count++, color);
    };
    const box = (p: Point, y: number, width: number, height: number, color: THREE.Color, dx = 0) => put(this.marks, p, y, width, height, color, dx);
    if (t.crowned) {
      box(run.player, 2.12, 0.39, 0.09, amber);
      for (const x of [-0.16, 0, 0.16]) box(run.player, 2.21, 0.09, x ? 0.14 : 0.23, light, x);
    }
    if (showing) {
      for (const p of t.trail) if (seen.has(blockIndex(run.map, p))) box(p, 0.12, 0.16, 0.09, amber);
      for (const a of t.targets) {
        const p = a.point;
        if (!seen.has(blockIndex(run.map, p))) continue;
        const color = a.open ? amber : shade;
        put(this.rings, p, 0.13, 1, 1, color);
        if (a.name === 'bell') {
          this.bell.visible = true;
          this.bell.position.set(p.x / U, 0.1, p.y / U);
        } else if (t.phase === 'chase') {
          for (const x of [-0.33, 0.33]) box(p, 0.61, 0.12, 1.05, color, x);
          if (!a.open || (a.shortcut && t.stepOff)) box(p, 0.68, 0.58, 0.14, shade);
        } else {
          box(p, 0.3, 0.13, 0.4, wax);
          put(this.flames, p, 0.5, 0.36, 0.42, amber);
          put(this.flames, p, 0.51, 0.18, 0.22, light);
        }
        if (focus?.point === p) put(this.flames, p, 1.5, 0.16, 0.16, light);
      }
    }
    for (const m of this.sets) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
    return t.active;
  }
}
