import { DUNGEON_BLOCK as U } from '../config.ts';
import type { Point } from '../types.ts';
import type { DungeonRun } from './run.ts';
import { offerWing, WING_BEAT_MS, type Altar, type WingAction } from './bellWing.ts';
import { touchWing, wingGates, wingLayout } from './bellWingMap.ts';

type Target = { name: string; point: Point; open: boolean; blocked?: boolean; shortcut?: boolean; action: WingAction };
const altars: Altar[] = ['brazier', 'statue', 'basin'];

/** Owned by one crypt view. Never attached to the run, its input journal or a save. */
export class BellTour {
  private layout: ReturnType<typeof wingLayout> = null;
  private wing: ReturnType<typeof offerWing> = null;
  private choice = 0;
  private onViolet = false;
  private lastTile = -1;
  private lastGoal?: Point;
  trail: Point[] = [];
  crowned = false;

  clear(): void {
    this.layout = this.wing = null;
    this.onViolet = false;
    this.crowned = false;
    this.trail = [];
  }

  floor(run: DungeonRun): void {
    this.layout = wingLayout(run);
    this.wing = this.layout && offerWing(run);
    this.choice = 0;
    this.onViolet = false;
    this.lastGoal = undefined;
    this.trail = [];
  }

  get phase() { return this.wing?.phase; }
  get active() { return this.phase === 'circuit' || this.phase === 'chase' || this.phase === 'home'; }
  get remaining() { return this.wing ? Math.ceil((this.wing.deadline - this.wing.clock) / 1000) : 0; }
  get count() { return this.wing?.lit.length ?? 0; }

  get stepOff() { return this.phase === 'chase' && this.onViolet; }
  get beatSeconds() {
    const w = this.wing;
    if (!w || w.phase !== 'chase') return 0;
    return Math.floor(((w.deadline - w.clock - 1) % WING_BEAT_MS) / 1000) + 1;
  }

  get targets(): Target[] {
    const w = this.wing, m = this.layout?.map;
    if (!w || !m) return [];
    if (w.phase === 'offer' || w.phase === 'home') {
      return [{ name: 'bell', point: m.bell, open: true, action: w.phase === 'offer' ? 'enter' : 'bell' }];
    }
    if (w.phase === 'circuit') {
      return altars.filter(a => !w.lit.includes(a)).map(a => ({
        name: a, point: m.altars[a], open: true, action: { light: a },
      }));
    }
    if (w.phase !== 'chase') return [];
    const paths = m.paths[w.lit[2]!];
    const gates = wingGates(m, w);
    return [paths.long, paths.short, paths.guarded].map(point => {
      const g = gates.find(candidate => candidate.point === point)!;
      return { name: g.door, point, open: g.open, blocked: point === paths.guarded, shortcut: point === paths.short, action: { cross: g.door } };
    });
  }

  get target() { return this.targets[this.choice]; }

  private send(run: DungeonRun, action: WingAction) {
    if (!this.layout || !this.wing) return;
    const { state, trophy } = touchWing(this.layout.map, this.wing, run, action);
    if (this.wing.phase !== state.phase || this.wing.lit !== state.lit) this.choice = 0;
    this.wing = state;
    if (trophy) this.crowned = true;
  }

  nearBell(run: DungeonRun) {
    const p = this.layout?.map.bell;
    return !!p && Math.hypot(run.player.x - p.x, run.player.y - p.y) <= U * 0.48;
  }

  select(run: DungeonRun, racing: boolean) {
    if (racing || run.status !== 'active') return;
    if (this.phase === 'offer') this.send(run, 'enter');
    else if (this.active) this.choice = (this.choice + 1) % (this.phase === 'chase' ? 2 : this.targets.length);
  }

  retreat(run: DungeonRun) {
    if (this.active) this.send(run, 'retreat');
  }

  update(run: DungeonRun) {
    if (!this.active || !this.layout) return;
    this.send(run, 'tick');
    for (const t of this.targets) {
      const inside = Math.hypot(t.point.x - run.player.x, t.point.y - run.player.y) <= U * 0.48;
      // Only entering on gold counts. Changing guides or waiting on the violet pad never crosses it.
      if (t.shortcut) {
        this.onViolet = inside && (this.onViolet || !t.open);
        if (this.onViolet) continue;
      }
      if (!t.open || !inside) continue;
      this.send(run, t.action);
      break;
    }
    const goal = this.target?.point;
    const tile = Math.floor(run.player.y / U) * run.map.cols + Math.floor(run.player.x / U);
    if (goal !== this.lastGoal || tile !== this.lastTile) {
      this.lastGoal = goal;
      this.lastTile = tile;
      this.trail = goal ? this.layout.route(run.player, goal) : [];
    }
  }
}
