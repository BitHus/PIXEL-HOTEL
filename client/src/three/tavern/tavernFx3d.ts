// 3D tavern effects (no rules): steam and pour particles, the ready sound of a machine, and gems that pop up where a guest paid (ECON-1: guests pay gems). 2.26 GX7: the paid gems are the EC14
// denomination gems (fx/gems3d.ts GemLayer: 1 blue, 5 green, 25 violet, 100 amber, 500 crimson), split from the amount by gemStacks.
import * as THREE from 'three';
import { audio3d } from '../audio/audio3d.ts';
import { gemStacks, machineStates, PALETTE, PALETTE_NAMES, stashPieces, type MachineState, type PaletteName, type Point, type TavernView } from '@pixel-hotel/shared';
import { gemLookOf } from '../fx/gemLook.ts';
import { GemLayer } from '../fx/gems3d.ts';
import { POT } from '../models/stations.ts';
import { itemColor } from '../core/itemColor.ts';
import { PRESETS, type Particles3d, type Preset } from '../core/particles3d.ts';
import { U } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { KitchenDishes3d } from './kitchenDishes3d.ts';
import { BrewBubbles } from './brewBubbles.ts';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
/** 2.26: at most this many gems rise for one payment, and how long each rises before it pops (s). */
const COIN_PIECES_MAX = 6;
const COIN_RISE_S = 0.8;
/** TAVERN 10 DEC KITCHEN: a cooking pan spits: tiny hot sparks that hop up and fall back (per second on a cooking stove, before the Effects level). */
const SPIT: Preset = { count: 2.2, life: [0.25, 0.45], speed: [0.1, 0.35], rise: [0.5, 0.9], gravity: 3.2, size: [0.035, 0.02], color: [1, 0.72, 0.3], spread: 0.12 };

type OpenTap = { top: THREE.Vector3; drink: string; fill: number };

export class TavernFx3d {
  private readonly dishes = new KitchenDishes3d();
  private readonly bubbles = new BrewBubbles();
  /** 2.26: the paid gems rising over a table (world units; age < 0 = not out yet). */
  private readonly coins: { value: number; x: number; z: number; age: number; seed: number }[] = [];
  private coinLayer: GemLayer | null = null;
  private coinSeq = 0;

  /** AF3: where steam rises (a cooking stove, a ready dish, a hatch with plates) and how often (puffs per second, before the Effects level). */
  private steam = new Map<number, { x: number; y: number; z: number; rate: number; acc: number; spit: number }>();
  /** AF4: the tap being poured (its top, the drink colour, how full the mug is 0..1), or null. */
  private pouring: { x: number; y: number; z: number; color: [number, number, number]; fill: number; acc: number } | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly room: RoomView3d,
    private readonly particles?: Particles3d,
  ) {}

  private shown = true;

  /** Drops every machine mark (the items moved, or the room changed); setMachines puts them back where the machines stand now. */
  clear(): void {
    this.dishes.clear();
    this.bubbles.clear();
    this.steam.clear();
    this.pouring = null;
  }

  /** Off while the player is in another room. */
  setVisible(on: boolean): void {
    this.shown = on;
    if (!on) {
      this.clear();
      this.coins.length = 0;
    }
  }

  /** The state of every machine now (call after a refresh and about once a second): the ready sound and the steam. The station MARKS are the world mark family's (tavernMarks.ts). */
  setMachines(view: TavernView, now: number): void {
    if (!this.shown) return;
    const states = machineStates(view, now);
    this.dishes.sync(this.room, view, now);
    audio3d.readyMachines(states, (uid) => this.room.items.find((i) => i.uid === uid)?.typeId); // D19 EON2: earcon per station
    this.findSteam(view, states);
  }

  /** AF3: a stove that cooks or holds a ready batch steams (ready more), a serving hatch with plates steams a little. */
  private findSteam(view: TavernView, states: Map<number, MachineState>): void {
    this.bubbles.sync(this.room, view.roomId, states);
    const out: typeof this.steam = new Map();
    // The puff counters carry over (this runs more than once a second; a reset would starve the emitter).
    const add = (uid: number, top: THREE.Vector3, rate: number, spit = false): void =>
      void out.set(uid, { x: top.x, y: top.y + 0.05, z: top.z, rate, acc: this.steam.get(uid)?.acc ?? 0, spit: spit ? Math.max(0, this.steam.get(uid)?.spit ?? 0) : -1 });
    for (const item of this.room.items) {
      if (item.typeId !== 'stove') continue;
      const st = states.get(item.uid);
      // The steam comes out of the pot.
      const top = st ? (this.room.model(item.uid)?.localToWorld(new THREE.Vector3(...POT)) ?? null) : null;
      if (top) add(item.uid, top, st === 'ready' ? PRESETS.steam.count : PRESETS.steam.count * 0.6, st === 'cooking');
    }
    for (const piece of stashPieces(this.room.items, view.roomId)) {
      if (!view.stash.some((s) => s.pieceUid === piece.uid && s.plates > 0)) continue;
      const top = this.room.topOf(piece.uid);
      if (top) add(piece.uid, top, PRESETS.steam.count * 0.45);
    }
    this.steam = out;
  }

  /** AF4: amber drips and foam from the open tap. Null when the finger is up. */
  private pourAt(stand: OpenTap | null): void {
    if (!stand) {
      this.pouring = null;
      return;
    }
    const c = new THREE.Color(itemColor(stand.drink));
    this.pouring = { x: stand.top.x, y: stand.top.y, z: stand.top.z, color: [Math.min(1, c.r * 1.2 + 0.1), Math.min(1, c.g * 1.2 + 0.1), Math.min(1, c.b * 1.2 + 0.05)], fill: stand.fill, acc: this.pouring?.acc ?? 0 };
  }

  /**
   * 2.26 GX7: what a guest paid pops up at the table spot (world px) as the denomination gems of `gems` (EC14 gemStacks, at most
   * COIN_PIECES_MAX pieces, the last one carries the rest), one after the other, each bursting into its colour at the top.
   */
  coinsAt(spot: Point, gems: number): void {
    if (!this.shown) return;
    const list = gemStacks(gems, COIN_PIECES_MAX);
    list.forEach((p, i) => {
      this.coins.push({ value: p.value, x: spot.x / U + (i - (list.length - 1) / 2) * 0.17, z: spot.y / U, age: -i * 0.06, seed: this.coinSeq++ });
    });
  }

  /** The paid gems: rise, spin, pop (instanced: 5 draw calls at most; nothing is made before the first payment). */
  private drawCoins(dt: number, t: number): void {
    if (this.coins.length === 0 && !this.coinLayer) return;
    this.coinLayer ??= new GemLayer(this.scene, 32);
    const L = this.coinLayer;
    L.begin();
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i]!;
      c.age += dt;
      if (c.age <= 0) continue;
      const k = Math.min(1, c.age / COIN_RISE_S);
      const y = 0.95 + (1 - (1 - k) * (1 - k)) * 0.55;
      if (c.age >= COIN_RISE_S) {
        L.pop(c.x, y + 0.1, c.z, hexOf(gemLookOf(c.value).ramp[2]), 5);
        this.coins.splice(i, 1);
        continue;
      }
      L.gem(c.value, c.x, y, c.z, t * 7 + c.seed, Math.min(1, c.age / 0.12) * 1.35);
      // G3: a coloured light spot where it rose from, for the first half of the rise (none on low quality)
      if (k < 0.5) L.spot(c.value, c.x, 0.93, c.z, 1.35 * (1 - k));
    }
    L.end(dt);
  }

  update(dt: number, t: number, stand: OpenTap | null): void {
    // Sample before emitting. Otherwise release can still create a drip from the previous frame.
    this.pourAt(stand);
    this.emit(dt);
    this.drawCoins(dt, t);
  }

  /** Steam and pour particles for this frame: rate x level, an accumulator keeps the odd puff (no allocation per frame beyond the pool). */
  private emit(dt: number): void {
    const pt = this.particles;
    if (!pt || !this.shown) return;
    this.bubbles.emit(pt, dt);
    const scale = pt.effects === 'full' ? 1 : 0.4;
    for (const s of this.steam.values()) {
      s.acc += s.rate * scale * dt;
      while (s.acc >= 1) {
        s.acc -= 1;
        pt.one(PRESETS.steam, s.x, s.y, s.z);
      }
      if (s.spit < 0) continue;
      s.spit += SPIT.count * scale * dt;
      while (s.spit >= 1) {
        s.spit -= 1;
        pt.one(SPIT, s.x, s.y - 0.02, s.z);
      }
    }
    const p = this.pouring;
    if (p) {
      p.acc += PRESETS.drip.count * scale * dt;
      while (p.acc >= 1) {
        p.acc -= 1;
        // The stream falls from the spout onto the mug; foam rises once the mug is over half full.
        pt.one(PRESETS.drip, p.x, p.y - 0.08, p.z, p.color);
        if (p.fill > 0.5) pt.one(PRESETS.foam, p.x, p.y - 0.08, p.z);
      }
    }
  }
}
