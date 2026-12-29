// GRAND HOTEL LOBBY LIFE in 3D (GH7 slice a, 7 Dec; owner: "the Grand Hotel is boring"): the staff at their posts (Doorwarden, Keeper of
// Keys behind the desk, the lift page, the hearth teller), the porter on his slow round with his broom, and two pairs of townsfolk chatting
// (they trade a line now and then, bubbles over the head). Staff turn to you when you come close; a tap on anyone = they face you, wave and
// say their next line; the desk bell makes the keeper answer. Who, where and what they say is data (shared/data/hotelRooms.json lobby.life,
// grandHotel.ts LOBBY_LIFE, lobbyLine, porterRound). Looks only: nobody sells, pays or asks for anything; nothing is saved.
// 27 Dec: a resident at home in the own example room is the same kind of figure (buildFigures with one staff figure, hotel3d.ts).
import * as THREE from 'three';
import { BUILD_CELL, LOBBY_LIFE, readingMs, lobbyLine, porterRound, type LobbyFigure, type LobbyLife, type LobbyLook, type PaletteName, type Point, type PublicScene } from '@pixel-hotel/shared';
import { Character, type Look } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { reducedMotion, U } from '../kit.ts';
import { ramp4, type HeldId } from '../people/look3d.ts';
import { mergeDollShadows } from '../square/dollShadows3d.ts';
import { cullDolls } from '../square/squareQuadrants.ts';
import { createTownBubbles } from '../square/townBubbles3d.ts';

/** How close (px) you must come before a standing staff member turns to you. */
const NOTICE_PX = 3 * BUILD_CELL;
/** A chatting pair trades a line every this many ms (each pair offset so they never speak together). */
const CHAT_EVERY_MS = 14_000;
/** The answer comes this long after the first line has been read. */
const ANSWER_MS = 300;
/** The porter rests this long at each waypoint of his round (ms). */
const PORTER_REST_MS = 2_400;
const PORTER_SPEED = 46;

/** The 3D look of a lobby figure (clothing ids kept, palette names to ramps; no hair in 3D). */
export function lobbyLook3d(l: LobbyLook): Look {
  const out: Look = {
    town: true, // one of many: the lighter cut (lobbyBudget.test.ts)
    skin: ramp4(l.skin as PaletteName),
    hair: ramp4('walnut'),
    hairStyle: 'short',
    top: l.top,
    topColor: ramp4(l.topColor as PaletteName),
    bottoms: l.bottoms,
    legsColor: ramp4(l.legs as PaletteName),
    shoes: ramp4(l.shoes as PaletteName),
  };
  if (l.hat) out.hat = l.hat;
  if (l.outer) out.outer = l.outer;
  if (l.held) out.held = l.held as HeldId;
  return out;
}

interface Figure {
  def: Omit<LobbyFigure, 'col' | 'row'>;
  c: Character;
  /** The yaw it faces at rest. */
  home: number;
  /** Lines said on tap so far. */
  said: number;
  /** Turns to the player when close (staff), or keeps its own business (pairs face each other, the porter walks). */
  notices: boolean;
  hit: THREE.Mesh;
}

export interface LobbyLife3d {
  /** The figure under a ray (its invisible tap box), or null. */
  pick(ray: THREE.Raycaster): string | null;
  /** A tap on a figure: it faces `me`, waves and says its next line. */
  talk(id: string, me: Point): void;
  /** NEAR CUE: where everybody is now; `stands` = a tap walks up to them (the porter and his broom come by themselves). */
  people(): { id: string; at: Point; stands: boolean }[];
  /** The desk bell: the keeper looks up and answers. */
  bell(me: Point): void;
  update(dt: number, t: number, me: Point): void;
  dispose(): void;
}

const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);
const cellPt = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });

/** Who is in a scene: the lobby has them all, a resident's room only its resident. */
export type FigureCast = Pick<LobbyLife, 'staff' | 'pairs'> & { porter?: LobbyLife['porter'] };

export const buildLobbyLife = (parent: THREE.Object3D, scene: PublicScene): LobbyLife3d => buildFigures(parent, scene, LOBBY_LIFE);

export function buildFigures(parent: THREE.Object3D, scene: PublicScene, cast: FigureCast): LobbyLife3d {
  const group = new THREE.Group();
  group.name = 'lobbyLife';
  parent.add(group);
  const bubbles = createTownBubbles(group);
  const hitGeo = new THREE.BoxGeometry(0.8, 1.9, 0.8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hits = new THREE.Group();
  group.add(hits);
  const figures = new Map<string, Figure>();
  let now = 0;
  /** Answers waiting for their moment (no timers: they die with the scene). */
  const pending: { at: number; f: Figure; text: string }[] = [];

  const add = (def: Omit<LobbyFigure, 'col' | 'row'>, at: Point, home: number, notices: boolean, speed = 0): Figure => {
    const c = new Character(lobbyLook3d(def.look), at, speed, 700 + figures.size, true);
    c.face(home);
    c.root.rotation.y = home;
    // Contact shadows only (a doll in the shadow-map pass costs about 1.4k triangles: the lobby's budget, NOTES GRAND HOTEL 7 DEC).
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    // HOTEL 13 DEC: a figure out of view is not drawn (skinned dolls are never frustum-culled by default; the square's TM3 padded bounds).
    cullDolls(c.root);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.userData.figure = def.id;
    hits.add(hit);
    const f: Figure = { def, c, home, said: 0, notices, hit };
    figures.set(def.id, f);
    return f;
  };

  for (const s of cast.staff) add(s, cellPt(s.col, s.row), YAW[s.face ?? 'down'], true);
  const pairs = cast.pairs.map((p, i) => {
    const pa = cellPt(p.a.col, p.a.row);
    const pb = cellPt(p.b.col, p.b.row);
    const a = add(p.a, pa, yawTo(pa, pb), false);
    const b = add(p.b, pb, yawTo(pb, pa), false);
    return { a, b, lines: p.lines, n: i, next: 3_000 + i * 5_500 };
  });

  // The porter: walks his round leg by leg (a rest at each waypoint), broom in hand.
  const route = (cast.porter?.route ?? []).map(([c, r]) => cellPt(c, r));
  const round = cast.porter ? porterRound(scene, cast.porter.route) : null;
  const porter = cast.porter ? add(cast.porter, route[0]!, YAW.down, false, PORTER_SPEED) : null;
  let leg = 0;
  let rest = PORTER_REST_MS;
  const legPath = (i: number): Point[] => {
    if (!round) return [];
    // The round as points; the leg from waypoint i to i+1 is the stretch between their nearest points on it.
    const from = route[i % route.length]!;
    const to = route[(i + 1) % route.length]!;
    const near = (p: Point, start: number): number => {
      let best = start;
      for (let k = start; k < round.length; k++) if (Math.hypot(round[k]!.x - p.x, round[k]!.y - p.y) < Math.hypot(round[best]!.x - p.x, round[best]!.y - p.y)) best = k;
      return best;
    };
    const s = near(from, 0);
    const e = (i + 1) % route.length === 0 ? round.length - 1 : near(to, s);
    return round.slice(s, e + 1);
  };

  // The contact shadows of all figures: ONE instanced mesh (one draw call, not one per doll; square/dollShadows3d.ts).
  const shadows = mergeDollShadows(group, [...figures.values()].map((f) => f.c.root));

  function say(f: Figure, text: string, direct = false): void {
    if (text) bubbles.say(f.c.root, text, now, direct);
  }

  return {
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.figure as string | undefined) ?? null;
    },
    talk(id, me) {
      const f = figures.get(id);
      if (!f) return;
      f.c.face(yawTo(f.c.pos, me));
      if (!reducedMotion()) f.c.gesture('wave', 900);
      say(f, lobbyLine(f.def.lines ?? pairLines(id), f.said++), true);
    },
    people: () => [...figures.values()].map((f) => ({ id: f.def.id, at: f.c.pos, stands: f !== porter })),
    bell(me) {
      const k = figures.get('keeper');
      if (!k) return;
      k.c.face(yawTo(k.c.pos, me));
      if (!reducedMotion()) k.c.gesture('wave', 700);
      say(k, k.def.bell ?? lobbyLine(k.def.lines, k.said++), true);
    },
    update(dt, t, me) {
      now += dt * 1000;
      while (pending.length > 0 && pending[0]!.at <= now) {
        const q = pending.shift()!;
        say(q.f, q.text);
      }
      for (const f of figures.values()) {
        if (f.notices && !bubbles.talking(f.c.root)) {
          const close = Math.hypot(me.x - f.c.pos.x, me.y - f.c.pos.y) < NOTICE_PX;
          f.c.face(close ? yawTo(f.c.pos, me) : f.home);
        }
      }
      for (const p of pairs) {
        p.next -= dt * 1000;
        if (p.next > 0) continue;
        p.next = CHAT_EVERY_MS + (p.n % 2) * 2_000;
        const [la, lb] = p.lines[p.n % p.lines.length]!;
        p.n++;
        p.a.c.face(p.a.home);
        p.b.c.face(p.b.home);
        say(p.a, la);
        // The answer waits until the first line has been read (two bubbles never stack).
        pending.push({ at: now + readingMs(la) + ANSWER_MS, f: p.b, text: lb });
      }
      if (round && porter && !porter.c.walking) {
        rest -= dt * 1000;
        if (rest <= 0) {
          rest = PORTER_REST_MS;
          porter.c.walk(legPath(leg), () => porter.c.face(YAW.down));
          leg = (leg + 1) % route.length;
        }
      }
      for (const f of figures.values()) {
        f.c.update(dt, t);
        f.hit.position.set(f.c.pos.x / U, 0.95, f.c.pos.y / U);
      }
      shadows.sync();
      bubbles.update(now);
    },
    dispose() {
      group.removeFromParent();
      bubbles.dispose();
      shadows.dispose();
      for (const f of figures.values()) f.c.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
  };
}

/** A chatting townsfolk's own lines (theirs from every exchange of their pair), for a tap. */
function pairLines(id: string): string[] {
  for (const p of LOBBY_LIFE.pairs) {
    if (p.a.id === id) return p.lines.map((l) => l[0]);
    if (p.b.id === id) return p.lines.map((l) => l[1]);
  }
  return [];
}
