// ONLINE S1: OTHER PLAYERS IN THE SAME SPACE (castle square, Grand Hotel lobby). Every frame it reads PresenceStore.avatars(now) (the
// server-owned paths played back on the server clock), skips the own avatar, draws the nearest REMOTE_DRAW_MAX (phone: fewer) with the
// same doll builder as everyone else (character.ts + people/look3d.ts), and lets each figure WALK after its server position (a little
// faster than the server pace, so a lag closes; a big jump snaps). Sit, facing and the emotes follow the server's messages. Figures
// are pooled (a hidden Character gets a new look instead of a new skeleton). Name plates come from people/nameplate3d.ts through
// plateSource (kind 'player': they fade in when near). No rules here: positions come from the server, decisions from onlineSpace.ts.
import * as THREE from 'three';
import { DANCE_LOOP_MS, EMOTE_MS, isDance, LIVE_FIXED_SEAT_UID, LIVE_WALK_SPEED, NEWCOMER_LABEL, PARK_SEAT_Y, type EmoteId, type LiveSpaceDef, type Point } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { emoteLook } from '../game/emotes3dModel.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import { lookKey, lookOf } from '../people/look3d.ts';
import type { PlatePerson } from '../people/nameplate3d.ts';
import { seatHeight } from '../tavern/guestPose.ts';
import { pickDrawn, remoteMove, REMOTE_CATCH_UP } from './onlineSpace.ts';
import type { RemoteAvatar } from './presence.ts';

/** F8: half the width (world units) of a remote figure's tap box (a little wider than the own one: a finger on a moving figure). */
const PICK_HALF = 0.45;
/** O3: how see-through the others are while the own connection is lost (ghostStage 'faded'). */
const GHOST_OPACITY = 0.35;
const pickBox = new THREE.Box3();
const pickHit = new THREE.Vector3();

interface Entry {
  c: Character;
  key: string;
  name: string;
  /** NEWCOMERS VISIBLE: no account behind it: the plate says NEWCOMER_LABEL and a tap opens no card. */
  newcomer: boolean;
  /** The emote start (client ms) already played, and when the emote face / loop ends. */
  emoteAt: number;
  emoteUntil: number;
  emoting: boolean;
  seatKey: string;
}

export class RemoteAvatars3d {
  private readonly live = new Map<number, Entry>();
  private readonly pool: Character[] = [];
  private last = -1;

  constructor(private readonly scene: THREE.Scene) {}

  /** How many are drawn now (e2e, debug). */
  get drawn(): number {
    return this.live.size;
  }

  /**
   * One frame: `list` = PresenceStore.avatars(now), `own` = the own avatar (px), `max` = the draw cap, `def` = the space (seat heights),
   * `now` = the client clock (ms).
   */
  update(list: readonly RemoteAvatar[], own: Point, max: number, def: LiveSpaceDef | null, now: number): void {
    const dt = this.last < 0 ? 0 : Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const draw = pickDrawn(list, own, max);
    const keep = new Set(draw.map((a) => a.sid));
    for (const [sid, e] of this.live) if (!keep.has(sid)) this.release(sid, e);
    for (const a of draw) {
      let e = this.live.get(a.sid);
      if (!e) {
        e = this.take(a);
        if (this.faded) this.fadeFigure(e.c, true);
      }
      this.follow(e, a, def, now);
      e.c.update(dt, now / 1000);
    }
  }

  /** Every figure goes (left the space, online off). */
  clear(): void {
    for (const [sid, e] of this.live) this.release(sid, e);
    this.last = -1;
    this.faded = false;
  }

  /** O3 GHOSTS: true = the own connection dropped a while ago; the others are drawn see-through (ghostStage 'faded'). */
  private faded = false;
  /** Shared see-through copies of the figures' materials (the originals are shared by every doll: never changed themselves). */
  private readonly ghostMats = new Map<THREE.Material, THREE.Material>();
  setFaded(on: boolean): void {
    if (on === this.faded) return;
    this.faded = on;
    for (const e of this.live.values()) this.fadeFigure(e.c, on);
  }
  private ghostOf(m: THREE.Material): THREE.Material {
    let g = this.ghostMats.get(m);
    if (!g) {
      g = m.clone();
      // clone() leaves the shader's extra parts out: without them the see-through doll went dark
      g.onBeforeCompile = m.onBeforeCompile;
      g.customProgramCacheKey = m.customProgramCacheKey;
      g.transparent = true;
      g.opacity = GHOST_OPACITY;
      g.depthWrite = false;
      this.ghostMats.set(m, g);
    }
    return g;
  }
  private fadeFigure(c: Character, on: boolean): void {
    c.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const ud = m.userData as { ghostOrig?: THREE.Material | THREE.Material[] };
      if (on && !ud.ghostOrig) {
        ud.ghostOrig = m.material;
        // cloth and metal are two materials on one doll
        m.material = Array.isArray(m.material) ? m.material.map((k) => this.ghostOf(k)) : this.ghostOf(m.material);
      } else if (!on && ud.ghostOrig) {
        m.material = ud.ghostOrig;
        delete ud.ghostOrig;
      }
    });
  }

  /** D8 emotes together: every drawn figure with its sid and name (online/together.ts reads pos, yaw and gesture). */
  figures(): { sid: number; name: string; c: Character }[] {
    return [...this.live].map(([sid, e]) => ({ sid, name: e.name, c: e.c }));
  }

  /** Name plates of the drawn figures (nameplate3d PlateSource). */
  plateSource = (_now: number, out: PlatePerson[]): void => {
    for (const [sid, e] of this.live) {
      const name = e.newcomer ? NEWCOMER_LABEL : e.name;
      if (!name) continue; // WATCH: a watcher gets no names, so no plate (a newcomer is labelled, never named)
      const p = e.c.root.position;
      out.push({ id: `player:${sid}`, kind: 'player', name, dist: 0, head: { x: p.x, y: floatAbove(e.c.headTopY()), z: p.z } });
    }
  };

  /** F8 player card: the sid of the drawn figure the ray hits first (an upright box per figure), or null. */
  pick(ray: THREE.Ray): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    for (const [sid, e] of this.live) {
      if (e.newcomer) continue; // NEWCOMERS: no card, no tapping through
      const p = e.c.root.position;
      pickBox.min.set(p.x - PICK_HALF, p.y, p.z - PICK_HALF);
      pickBox.max.set(p.x + PICK_HALF, e.c.headTopY() + 0.1, p.z + PICK_HALF);
      if (!ray.intersectBox(pickBox, pickHit)) continue;
      const d = pickHit.distanceToSquared(ray.origin);
      if (d < bestD) {
        bestD = d;
        best = sid;
      }
    }
    return best;
  }

  /** S3: the point just above a drawn figure's head (world units, for a chat bubble), or null when it is not drawn. */
  headOf(sid: number): { x: number; y: number; z: number } | null {
    const e = this.live.get(sid);
    if (!e) return null;
    const p = e.c.root.position;
    return { x: p.x, y: floatAbove(e.c.headTopY()), z: p.z };
  }

  private take(a: RemoteAvatar): Entry {
    const look = lookOf(a.look, false);
    let c = this.pool.pop();
    if (c) {
      c.setLook(look);
      c.stop();
      c.seated = false;
      c.gesture(null);
      c.setMood('neutral');
      c.pos = { x: a.x, y: a.y };
    } else {
      c = new Character(look, { x: a.x, y: a.y }, LIVE_WALK_SPEED * REMOTE_CATCH_UP, undefined, true);
    }
    c.root.rotation.y = YAW[a.facing];
    c.face(YAW[a.facing]);
    this.scene.add(c.root);
    const e: Entry = { c, key: lookKey(look), name: a.name, newcomer: a.newcomer === true, emoteAt: a.emote?.at ?? -1, emoteUntil: 0, emoting: false, seatKey: '' };
    this.live.set(a.sid, e);
    return e;
  }

  private release(sid: number, e: Entry): void {
    this.fadeFigure(e.c, false); // back in the pool with its own materials
    this.live.delete(sid);
    e.c.root.removeFromParent();
    this.pool.push(e.c);
  }

  private follow(e: Entry, a: RemoteAvatar, def: LiveSpaceDef | null, now: number): void {
    const c = e.c;
    e.name = a.name;
    e.newcomer = a.newcomer === true;
    const look = lookOf(a.look, false);
    const key = lookKey(look);
    if (key !== e.key) {
      e.key = key;
      c.setLook(look);
    }
    // Seated: onto the seat spot at the piece's height (the server sent the seat).
    const seatKey = a.seated && a.seat ? `${a.seat.uid}:${a.seat.index}` : '';
    if (seatKey !== e.seatKey) {
      e.seatKey = seatKey;
      const fixed = a.seat && def?.seats && a.seat.uid === LIVE_FIXED_SEAT_UID ? def.seats[a.seat.index] : undefined;
      if (seatKey && fixed) {
        // L2e S2: a park bench seat (no furniture): the bench's own yaw and seat height.
        c.sit({ x: fixed.x, y: fixed.y }, fixed.yaw, PARK_SEAT_Y);
      } else if (seatKey && a.seat) {
        const item = def?.items.find((i) => i.uid === a.seat!.uid);
        c.sit({ x: a.x, y: a.y }, YAW[a.facing], seatHeight(item?.typeId));
      } else if (c.seated) c.seated = false;
    }
    if (!seatKey) {
      const move = remoteMove(c.pos, a);
      if (move === 'snap') {
        c.stop();
        c.pos = { x: a.x, y: a.y };
      } else if (move === 'walk') c.walk([c.pos, { x: a.x, y: a.y }]);
      else if (!c.walking) c.face(YAW[a.facing]);
    }
    // Emotes: a new one plays its gesture and face; walking ends it (the same as the own avatar).
    if (a.emote && a.emote.at !== e.emoteAt) {
      e.emoteAt = a.emote.at;
      this.playEmote(e, a.emote.id, now);
    }
    if (e.emoting && (now >= e.emoteUntil || (a.walking && !c.seated))) {
      e.emoting = false;
      c.gesture(null);
      c.setMood('neutral');
    }
  }

  private playEmote(e: Entry, id: EmoteId, now: number): void {
    const ms = isDance(id) ? DANCE_LOOP_MS : EMOTE_MS[id];
    const l = emoteLook(id);
    e.c.setMood(l.mood);
    e.c.gesture(l.gesture, ms);
    e.emoting = true;
    e.emoteUntil = now + ms;
  }
}
