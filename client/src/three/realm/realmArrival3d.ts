// LW5 ARRIVAL in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW5, carries the ROADMAP I2a arrival line). The FIRST time this device
// enters the land: a 6 s camera glide from the far landmark to the doorstep (any tap or a step skips it; reduced motion = a still wide
// shot for 2 s, then a cut), birds lift off the garden fence when the shot ends (reduced motion: they sit still, no flap), and one arrival
// line. Every visit: a chunky 3-arm SIGNPOST beside the doorstep naming landmarks by direction (a small card shows the words while you
// stand near it). On the first arrival's UTC day only: a GUIDE GLINT within 10 columns of the door when no daily find lies that close
// (placeholder until the finds rule forces the first find near the door; a tap walks to the nearest real find). Signpost, birds and
// glint are ONE InstancedMesh of unit boxes (1 draw call, no shadow pass, <= 25 instances = 300 tris). Pure part: realmArrivalPlan.ts.
// Behind lifeFlags().life (REALM_LIFE_ENABLED / ?life=1). Draw + camera only; no rule, no save (device memory in localStorage).
import * as THREE from 'three';
import { getCell, kindOf, type PaletteName, R_AIR, type RealmGrid, realmLandmarks, utcDay } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { hex } from '../kit.ts';
import { ARRIVAL, ARRIVAL_SEEN_KEY, type ArrivalMemory, type ArrivalSpot, type BirdPose, birdPerches, birdPose, type GlidePose, glideFrom, glidePose, guideGlint, type Pt3, punchEdge, readArrival, type SignArm, signArms, signCardX, signSpot, writeArrival } from './realmArrivalPlan.ts';
import { groundY } from './gardenGatePlan.ts';

/** Instances: signpost (post, cap, 3 arms, 3 tips) + birds x 3 parts + the glint's 2 bars. */
const CAP = 8 + ARRIVAL.birds * 3 + 2;
/** I2a: device memory: the first punch happened, the punch glow is over for good. */
const PUNCH_GLOW_KEY = 'pb_realm_punchglow';
const DONE_LINE = 'Your land! The signpost by the door points the way.';
const NO_SIGN_LINE = 'Your land!';

export interface RealmArrivalHooks {
  parent: THREE.Object3D;
  ui: HTMLElement;
  toast: Toast;
  /** World point -> CSS px (the realm camera). */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The API clock (ms): the UTC day of the guide glint. */
  now(): number;
  /** Feature on (default: lifeFlags().life). */
  on?: boolean;
  /** Device memory (default: localStorage; null = none, e.g. tests). */
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
}

function store(h: RealmArrivalHooks): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (h.storage !== undefined) return h.storage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function createRealmArrival3d(h: RealmArrivalHooks) {
  const on = h.on ?? lifeFlags().life;
  const mem = store(h);
  const group = new THREE.Group();
  group.name = 'realmArrival';
  h.parent.add(group);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // bottom-centre anchor
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), CAP);
  mesh.castShadow = false; // one draw call: no shadow pass
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // small and near the door; the box test below hides it when the door is out of view
  mesh.count = 0;
  mesh.visible = false;
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes instanceColor
  group.add(mesh);
  group.visible = on;

  // The sign card (HTML, read near the post). Text only through textContent.
  const card = document.createElement('div');
  card.className = 'rl3d-sign';
  card.hidden = true;
  card.setAttribute('aria-live', 'polite');
  h.ui.append(card);

  let memory: ArrivalMemory = readArrival(mem?.getItem(ARRIVAL_SEEN_KEY) ?? null);
  let sign: { at: Pt3; arms: SignArm[] } | null = null;
  let door: Pt3 | null = null;
  let grid: RealmGrid | null = null;
  let perches: Pt3[] = [];
  let awayZ: 1 | -1 = 1;
  /** The arrival shot: start (performance ms), from, to, still. */
  let shot: { t0: number; from: Pt3; to: Pt3; still: boolean } | null = null;
  /** The birds: null = none this visit; lift = when they took off (performance ms; null = still perched). */
  let birds: { lift: number | null; still: boolean } | null = null;
  let glint: { at: Pt3; findId: string } | null = null;
  let glintShown = false;
  let hushed = false;
  // I2a: the punch target glow on a punchable dirt edge (one translucent box + edges, pulsing), until the first punch on this device.
  const edgeGeo = new THREE.BoxGeometry(1.06, 1.06, 1.06);
  const edgeFill = new THREE.MeshBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false });
  const edgeMark = new THREE.Group();
  edgeMark.add(new THREE.Mesh(edgeGeo, edgeFill), new THREE.LineSegments(new THREE.EdgesGeometry(edgeGeo), new THREE.LineBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.95, depthTest: false })));
  edgeMark.traverse((o) => (o.renderOrder = 20));
  edgeMark.visible = false;
  group.add(edgeMark);
  let punchDone = mem?.getItem(PUNCH_GLOW_KEY) === '1';
  let edge: Pt3 | null = null;
  const box = new THREE.Box3();
  const m4 = new THREE.Matrix4();
  const wingM = new THREE.Matrix4();
  const bodyM = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const v = new THREE.Vector3();
  let n = 0;

  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pal: PaletteName, bright = 1): void => {
    if (n >= CAP) return;
    e.set(0, yaw, 0);
    m4.compose(pos.set(x, y, z), q.setFromEuler(e), sc.set(sx, sy, sz));
    mesh.setMatrixAt(n, m4);
    col.set(hex(pal));
    if (bright !== 1) col.multiplyScalar(bright);
    mesh.setColorAt(n, col);
    n++;
  };

  function drawSign(): void {
    if (!sign) return;
    const { x, y, z } = sign.at;
    const cx = x + 0.5;
    const cz = z + 0.5;
    put(cx, y, cz, 0.16, 1.95, 0.16, 0, 'walnut');
    put(cx, y + 1.95, cz, 0.26, 0.09, 0.26, 0, 'oak');
    sign.arms.forEach((a, i) => {
      const yaw = Math.atan2(-a.dz, a.dx); // local x along the arm
      const ay = y + 1.62 - i * 0.34;
      put(cx + a.dx * 0.48, ay, cz + a.dz * 0.48, 0.9, 0.2, 0.07, yaw, i % 2 ? 'sand' : 'oak');
      put(cx + a.dx * 0.98, ay + 0.03, cz + a.dz * 0.98, 0.14, 0.14, 0.09, yaw + Math.PI / 4, 'cream');
    });
  }

  function drawBird(p: BirdPose): void {
    if (!p.shown || n + 3 > CAP) return;
    e.set(0, p.yaw, 0);
    const body = bodyM.compose(pos.set(p.x, p.y, p.z), q.setFromEuler(e), sc.set(1, 1, 1));
    wingM.compose(pos.set(0, 0, 0), q.identity(), sc.set(0.12, 0.1, 0.22));
    mesh.setMatrixAt(n, wingM.premultiply(body));
    mesh.setColorAt(n++, col.set(hex('dusk')));
    for (const s of [-1, 1]) {
      e.set(0, 0, s * p.flap);
      wingM.compose(pos.set(s * 0.13, 0.06, 0), q.setFromEuler(e), sc.set(0.2, 0.03, 0.12));
      mesh.setMatrixAt(n, wingM.premultiply(body));
      mesh.setColorAt(n++, col.set(hex('slate')));
    }
  }

  function drawGlint(t: number, still: boolean): void {
    if (!glint) return;
    const g = glint.at;
    const bob = still ? 0 : Math.sin(t * 2.4) * 0.06;
    const k = still ? 1 : 0.8 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4.1));
    const spin = still ? 0 : t * 1.4;
    put(g.x + 0.5, g.y + 0.55 + bob, g.z + 0.5, 0.06 * k, 0.42 * k, 0.06 * k, spin, 'butter', 1.6);
    put(g.x + 0.5, g.y + 0.74 + bob, g.z + 0.5, 0.42 * k, 0.06 * k, 0.06 * k, spin, 'butter', 1.6);
  }

  function seen(day: number): void {
    memory = { seen: true, day };
    try {
      mem?.setItem(ARRIVAL_SEEN_KEY, writeArrival(memory));
    } catch {
      /* private mode: the glide may show once more next time, no harm */
    }
  }

  function endShot(): void {
    if (!shot) return;
    shot = null;
    if (birds && !birds.still) birds.lift = performance.now();
    else birds = null; // reduced motion: the cut ends the perched birds too
    // TESTER 10 DEC L4: the plate has no signpost: never name one that is not there. FIRST MINUTES 20 DEC: a welcome line is chatter (it
    // waits out the guide's planting lesson, ui/toastSource.ts).
    h.toast(sign ? DONE_LINE : NO_SIGN_LINE, undefined, 'chatter');
  }

  function setCard(arms: readonly SignArm[]): void {
    card.replaceChildren(
      ...arms.map((a) => {
        const row = document.createElement('div');
        row.className = 'rl3d-sign-row';
        const arrow = document.createElement('span');
        arrow.className = 'rl3d-sign-arrow';
        const text = document.createElement('span');
        text.textContent = a.text;
        row.append(arrow, text);
        return row;
      }),
    );
  }

  return {
    group,
    /**
     * Entering the land: the signpost (a land with landmarks and a garden gate), and on this device's first visit the arrival shot + birds.
     * `spot` = the doorstep (realmArrivalPlan.ts arrivalSpot: the garden gate's, or the arrival cell in Worlds mode; null = nothing here). `still` = reduced motion.
     */
    enter(g: RealmGrid, spot: ArrivalSpot | null, still: boolean): void {
      grid = g;
      sign = null;
      door = null;
      shot = null;
      birds = null;
      glint = null;
      edge = null;
      edgeMark.visible = false;
      perches = [];
      card.hidden = true;
      if (!on || !spot) return;
      door = { ...spot.doorstep };
      // Terrain kinds carry a 't:' prefix ('t:dirt', 't:stone'): PUNCH_EDGE_KINDS are the plain names.
      if (!punchDone) edge = punchEdge(door, (x, y, z) => { const k = kindOf(g, x, y, z); return k === 'air' ? '' : k.startsWith('t:') ? k.slice(2) : k; }, (x, z) => groundY(g, x, z));
      awayZ = spot.side === 'south' ? 1 : -1;
      const marks = realmLandmarks(g.gen, g.seed);
      const at = signSpot(door, awayZ, (x, z) => groundY(g, x, z), (x, y, z) => getCell(g, x, y, z) === R_AIR);
      const arms = at ? signArms(marks, at) : [];
      if (at && arms.length > 0) {
        sign = { at, arms };
        setCard(arms);
      }
      perches = spot.perch ? birdPerches(door, spot.perch.y, spot.perch.z) : [];
      if (!memory.seen) {
        seen(utcDay(h.now()));
        const to = { x: door.x + 0.5, y: door.y + 0.8, z: door.z + 0.5 };
        shot = { t0: performance.now(), from: glideFrom(marks, to, awayZ), to, still };
        birds = perches.length > 0 ? { lift: null, still } : null;
      }
    },
    /** The arrival shot is running (a tap skips it). */
    get gliding(): boolean {
      return shot !== null;
    },
    /** The camera of the arrival shot now (null = no shot: the normal follow). Ends the shot when its time is up. */
    camera(nowMs: number): GlidePose | null {
      if (!shot) return null;
      const p = glidePose(nowMs - shot.t0, shot.from, shot.to, shot.still);
      if (p.done) endShot();
      return p;
    },
    /** Any tap or step during the shot: skip to the doorstep. True = it was skipped (the tap is used up). */
    skip(): boolean {
      if (!shot) return false;
      endShot();
      return true;
    },
    /** A press on the guide glint: the find id to walk to, else null. */
    pressGlint(p: Screen): string | null {
      if (!glint || !glintShown) return null;
      const c = h.toScreen(v.set(glint.at.x + 0.5, glint.at.y + 0.65, glint.at.z + 0.5));
      return Math.hypot(c.x - p.x, c.y - p.y) <= ARRIVAL.glintTapPx ? glint.findId : null;
    },
    /**
     * Once a frame: birds, signpost, glint, the sign card. `finds` = today's open finds (realmFinds3d stats().spots; asked only on the glint day); `needs` = the view
     * test; `still` = reduced motion.
     */
    update(t: number, feet: { x: number; z: number }, finds: () => readonly { id: string; x: number; z: number }[], needs: ((b: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
      if (!on || !door || !grid) {
        mesh.visible = false;
        return;
      }
      n = 0;
      // The guide glint: only on the first arrival's day, only while no find lies within 10 columns of the door.
      const g = grid;
      glint = memory.day === utcDay(h.now()) ? guideGlint(door, finds(), (x, z) => groundY(g, x, z)) : null;
      glintShown = !!glint && (!needs || needs(box.set(v.set(glint.at.x, glint.at.y, glint.at.z), v.clone().addScalar(1)), false));
      if (glintShown) drawGlint(t, still);
      const nearDoor = !needs || needs(box.set(v.set(door.x - 4, door.y - 1, door.z - 6), v.clone().set(door.x + 5, door.y + 8, door.z + 7)), false);
      if (nearDoor) drawSign();
      if (birds) {
        const ms = birds.lift === null ? -1 : performance.now() - birds.lift;
        let any = false;
        perches.forEach((p, i) => {
          const b = birdPose(ms, i, p, awayZ, birds!.still);
          any ||= b.shown;
          drawBird(b);
        });
        if (!any) birds = null; // all flown: they do not come back this visit
      }
      // I2a: the punch target glow (not while the arrival shot runs; reduced motion = steady).
      edgeMark.visible = !!edge && !shot && !punchDone && !hushed && (!needs || needs(box.set(v.set(edge.x, edge.y, edge.z), v.clone().addScalar(1)), false));
      if (edge && edgeMark.visible) {
        edgeMark.position.set(edge.x + 0.5, edge.y + 0.5, edge.z + 0.5);
        edgeFill.opacity = still ? 0.3 : 0.2 + 0.14 * (0.5 + 0.5 * Math.sin(t * 5));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // The sign card: while the avatar stands near the post (not during the shot), anchored over the post on screen.
      const s = sign;
      const read = !!s && !shot && Math.max(Math.abs(feet.x - (s.at.x + 0.5)), Math.abs(feet.z - (s.at.z + 0.5))) <= ARRIVAL.signReadR;
      if (read && s) {
        const c = h.toScreen(v.set(s.at.x + 0.5, s.at.y + 2.2, s.at.z + 0.5));
        const inView = c.x > 0 && c.y > 0 && c.x < innerWidth && c.y < innerHeight;
        card.hidden = !inView;
        if (inView) {
          card.style.left = `${Math.round(signCardX(c.x, card.offsetWidth, innerWidth))}px`;
          card.style.top = `${Math.round(c.y)}px`;
          // Each arrow points the arm's way ON SCREEN (the camera turns).
          const o = h.toScreen(v.set(s.at.x + 0.5, s.at.y + 1.5, s.at.z + 0.5));
          card.querySelectorAll<HTMLElement>('.rl3d-sign-arrow').forEach((el, i) => {
            const a = s.arms[i]!;
            const tip = h.toScreen(v.set(s.at.x + 0.5 + a.dx, s.at.y + 1.5, s.at.z + 0.5 + a.dz));
            el.style.transform = `rotate(${Math.round((Math.atan2(tip.y - o.y, tip.x - o.x) * 180) / Math.PI)}deg)`;
          });
        }
      } else card.hidden = true;
    },
    /** LAND MARKS: the guide shows its own mark on the land (guideMark3d.ts): the first-visit punch glow keeps quiet meanwhile (one glow at a time). */
    hush(on: boolean): void {
      hushed = on;
    },
    /** I2a: the player punched a block: the punch glow is over on this device. */
    punched(): void {
      if (punchDone) return;
      punchDone = true;
      edge = null;
      edgeMark.visible = false;
      try {
        mem?.setItem(PUNCH_GLOW_KEY, '1');
      } catch {
        /* private mode: it may glow once more next time, no harm */
      }
    },
    /** Leaving the land. */
    clear(): void {
      edge = null;
      edgeMark.visible = false;
      shot = null;
      birds = null;
      sign = null;
      door = null;
      grid = null;
      glint = null;
      card.hidden = true;
      mesh.count = 0;
      mesh.visible = false;
    },
    /** e2e / perf: flag, shot running, birds left, the sign's arms, the glint, instances, draw calls. */
    stats(): { on: boolean; seen: boolean; gliding: boolean; birds: boolean; arms: string[]; sign: Pt3 | null; glint: { at: Pt3; findId: string } | null; edge: Pt3 | null; parts: number; calls: number } {
      return { on, seen: memory.seen, gliding: shot !== null, birds: birds !== null, arms: sign?.arms.map((a) => a.text) ?? [], sign: sign?.at ?? null, glint, edge, parts: mesh.count, calls: mesh.visible ? 1 : 0 };
    },
    /** e2e: forget this device's arrival (the next enter glides again). */
    forget(): void {
      punchDone = false;
      try {
        mem?.setItem(PUNCH_GLOW_KEY, '0');
      } catch {
        /* ignore */
      }
      memory = { seen: false, day: -1 };
      try {
        mem?.setItem(ARRIVAL_SEEN_KEY, writeArrival(memory));
      } catch {
        /* ignore */
      }
    },
  };
}

export type RealmArrival3d = ReturnType<typeof createRealmArrival3d>;
