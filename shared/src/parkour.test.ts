import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isWaterCell, lakeBlockers } from './lakeLayout.ts';
import {
  autoJumpNow, flagPads, newPkRun, PARK_COURSE, padTop, PK_BLOCK, PK_COYOTE_MS, PK_EDGE_GRACE, PK_GRAVITY, PK_JUMP_APEX, pkFinishLine, pkMedal,
  pkTime, pkStandOn, stepBody, stepCourse, supportAt, type ParkourCourse, type PkBody, type PkEvent, type PkRun,
} from './parkour.ts';

const C = PARK_COURSE;
const FRAME = 16;

/** A tidy player: walks at each next pad's middle in turn and hops by itself at the edge (the tap-to-hop input). */
function botRun(c: ParkourCourse, frame = FRAME): { ms: number; events: PkEvent[]; run: PkRun } {
  let body = pkStandOn(c, 0);
  let run = newPkRun();
  const events: PkEvent[] = [];
  let target = 1;
  for (let i = 0; i < 4000 && run.phase !== 'done'; i++) {
    const p = c.pads[target]!;
    const dx = p.x - body.x;
    const dz = p.z - body.z;
    const d = Math.hypot(dx, dz);
    const push = Math.min(1, d / 0.3);
    const s = stepCourse(c, run, body, { dx: d > 1e-6 ? (dx / d) * push : 0, dz: d > 1e-6 ? (dz / d) * push : 0, jump: false, auto: true }, frame);
    run = s.run;
    body = s.body;
    events.push(...s.events);
    if (s.events.includes('fall') || s.events.includes('leave')) throw new Error(`bot fell going to pad ${target}`);
    if (body.grounded && body.pad === target && target < c.pads.length - 1) target++;
  }
  return { ms: run.ms, events, run };
}

/** A plain test course: pads far apart on a line (start, a flag, the finish) and one lone pad up the side. */
const T: ParkourCourse = {
  ...PARK_COURSE,
  pads: [
    { x: 0, z: 0, nx: 1, nz: 1, level: 1, kind: 'start' },
    { x: 5, z: 0, nx: 1, nz: 1, level: 1, kind: 'flag' },
    { x: 10, z: 0, nx: 1, nz: 1, level: 1, kind: 'finish' },
  ],
};

const ground = (x: number, z: number): PkBody => ({ x, z, h: 0, vy: 0, grounded: true, pad: -1, coyoteMs: 0, bufMs: 0 });

describe('parkour body (D13 J5 J7)', () => {
  it('a jump peaks at PK_JUMP_APEX and lands back on the lawn', () => {
    let b = ground(30, 30);
    let top = 0;
    let s = stepBody(C, b, { dx: 0, dz: 0, jump: true }, FRAME);
    expect(s.jumped).toBe(true);
    b = s.body;
    for (let i = 0; i < 200 && !b.grounded; i++) {
      s = stepBody(C, b, { dx: 0, dz: 0, jump: false }, FRAME);
      b = s.body;
      top = Math.max(top, b.h);
    }
    expect(b.grounded).toBe(true);
    expect(b.h).toBe(0);
    expect(top).toBeGreaterThan(PK_JUMP_APEX - 0.05);
    expect(top).toBeLessThanOrEqual(PK_JUMP_APEX + 1e-9);
  });
  it('one block up clears, two never', () => {
    expect(PK_JUMP_APEX).toBeGreaterThan(PK_BLOCK + 0.2);
    expect(PK_JUMP_APEX).toBeLessThan(2 * PK_BLOCK);
  });
  it('a pad side stops the feet below its top (one axis only: it slides)', () => {
    const p = T.pads[1]!;
    const b = ground(p.x - 1, p.z);
    let x = b;
    for (let i = 0; i < 20; i++) x = stepBody(T, x, { dx: 1, dz: 0.2, jump: false }, FRAME).body;
    expect(x.x).toBeLessThan(p.x - (p.nx * PK_BLOCK) / 2 + 1e-6);
    expect(x.z).toBeGreaterThan(b.z + 0.2);
  });
  it('EDGE GRACE: you stand up to PK_EDGE_GRACE past the edge, then fall; coyote time still jumps', () => {
    const p = T.pads[0]!;
    const edge = p.x + (p.nx * PK_BLOCK) / 2;
    expect(supportAt(T, edge + PK_EDGE_GRACE - 0.01, p.z, padTop(p)).pad).toBe(0);
    expect(supportAt(T, edge + PK_EDGE_GRACE + 0.01, p.z, padTop(p)).pad).toBe(-1);
    let b: PkBody = { ...pkStandOn(T, 0), x: edge + PK_EDGE_GRACE - 0.01 };
    b = stepBody(T, b, { dx: 1, dz: 0, jump: false }, FRAME).body;
    expect(b.grounded).toBe(false);
    expect(b.coyoteMs).toBeGreaterThan(0);
    // A late press inside the coyote window still jumps.
    let late = b;
    for (let t = FRAME; t < PK_COYOTE_MS - FRAME; t += FRAME) late = stepBody(T, late, { dx: 0, dz: 0, jump: false }, FRAME).body;
    expect(stepBody(T, late, { dx: 0, dz: 0, jump: true }, FRAME).jumped).toBe(true);
    // Too late: no jump.
    let gone = b;
    for (let t = 0; t < PK_COYOTE_MS + FRAME * 2; t += FRAME) gone = stepBody(T, gone, { dx: 0, dz: 0, jump: false }, FRAME).body;
    expect(stepBody(T, gone, { dx: 0, dz: 0, jump: true }, FRAME).jumped).toBe(false);
  });
  it('a press just before landing jumps on landing (buffer)', () => {
    let b: PkBody = { ...ground(30, 30), h: 0.05, vy: -1, grounded: false };
    const s1 = stepBody(C, b, { dx: 0, dz: 0, jump: true }, 1);
    expect(s1.jumped).toBe(false);
    b = s1.body;
    let jumped = false;
    for (let i = 0; i < 10 && !jumped; i++) {
      const s = stepBody(C, b, { dx: 0, dz: 0, jump: false }, FRAME);
      jumped = s.jumped;
      b = s.body;
    }
    expect(jumped).toBe(true);
  });
  it('a landing counts on a pad within the edge grace (from above only)', () => {
    const p = C.pads[3]!;
    const x = p.x + (p.nx * PK_BLOCK) / 2 + PK_EDGE_GRACE * 0.8;
    const s = stepBody(C, { x, z: p.z, h: padTop(p) + 0.01, vy: -2, grounded: false, pad: 2, coyoteMs: 0, bufMs: 0 }, { dx: 0, dz: 0, jump: false }, FRAME);
    expect(s.landed).toBe(3);
    expect(s.body.h).toBe(padTop(p));
  });
  it('property: any input keeps the feet at or above the lawn and never inside a pad', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ dx: fc.double({ min: -1, max: 1, noNaN: true }), dz: fc.double({ min: -1, max: 1, noNaN: true }), jump: fc.boolean(), ms: fc.integer({ min: 1, max: 60 }) }), { maxLength: 120 }),
        (steps) => {
          let run = newPkRun();
          let body = pkStandOn(C, 0);
          for (const s of steps) {
            const r = stepCourse(C, run, body, { dx: s.dx, dz: s.dz, jump: s.jump }, s.ms);
            if (r.events.includes('leave')) return;
            run = r.run;
            body = r.body;
            expect(body.h).toBeGreaterThanOrEqual(0);
            for (const p of C.pads) {
              const inside = Math.abs(body.x - p.x) < (p.nx * PK_BLOCK) / 2 - 0.01 && Math.abs(body.z - p.z) < (p.nz * PK_BLOCK) / 2 - 0.01;
              if (inside) expect(body.h).toBeGreaterThanOrEqual(padTop(p) - 0.06);
            }
          }
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe('parkour run (D13 J1 J3 J7)', () => {
  it('the tidy bot clears the course, touching every flag, without a fall, under the gold time', () => {
    const r = botRun(C);
    expect(r.run.phase).toBe('done');
    expect(r.run.falls).toBe(0);
    expect(r.events.filter((e) => e === 'flag').length).toBe(flagPads(C).length);
    expect(r.events).toContain('finish');
    expect(r.ms).toBeGreaterThan(0);
    expect(r.ms).toBeLessThanOrEqual(C.medals.gold);
  });
  it('the bot finishes the same at 60 and at 30 frames a second (ticks cut the frame)', () => {
    expect(botRun(C, 33).run.phase).toBe('done');
  });
  it('medals: gold < silver < bronze, each a step away from the tidy run', () => {
    const bot = botRun(C).ms;
    expect(C.medals.gold).toBeGreaterThan(bot);
    expect(C.medals.gold).toBeLessThan(bot * 1.35);
    expect(C.medals.silver).toBeGreaterThan(C.medals.gold * 1.2);
    expect(C.medals.bronze).toBeGreaterThan(C.medals.silver * 1.2);
    expect(pkMedal(C, C.medals.gold)).toBe('gold');
    expect(pkMedal(C, C.medals.gold + 1)).toBe('silver');
    expect(pkMedal(C, C.medals.bronze)).toBe('bronze');
    expect(pkMedal(C, C.medals.bronze + 1)).toBe(null);
  });
  it('the clock is the sum of the ticks after the take-off, never before', () => {
    let run = newPkRun();
    let body = pkStandOn(C, 0);
    for (let i = 0; i < 10; i++) ({ run, body } = stepCourse(C, run, body, { dx: 0, dz: 0, jump: false }, FRAME));
    expect(run.phase).toBe('ready');
    expect(run.ms).toBe(0);
    const s = stepCourse(C, run, body, { dx: 0, dz: 0, jump: true }, FRAME);
    expect(s.events).toContain('start');
    expect(s.run.phase).toBe('running');
  });
  it('stepping off the start onto the lawn is leaving, not a fall', () => {
    let run = newPkRun();
    let body = pkStandOn(C, 0);
    let ev: PkEvent[] = [];
    for (let i = 0; i < 100 && !ev.includes('leave'); i++) {
      const s = stepCourse(C, run, body, { dx: -1, dz: 0, jump: false }, FRAME);
      ({ run, body } = s);
      ev = s.events;
    }
    expect(ev).toContain('leave');
    expect(run.falls).toBe(0);
  });
  it('J7: a fall after a flag stands you on that flag at once, the clock runs on', () => {
    const flag = flagPads(C)[0]!;
    const run: PkRun = { phase: 'running', ms: 5000, flag, flags: [flag], touched: true, falls: 0 };
    const body: PkBody = { x: 30, z: 30, h: 0.02, vy: -3, grounded: false, pad: flag, coyoteMs: 0, bufMs: 0 };
    const s = stepCourse(C, run, body, { dx: 0, dz: 0, jump: false }, FRAME);
    expect(s.events).toContain('fall');
    expect(s.run.falls).toBe(1);
    expect(s.body).toEqual(pkStandOn(C, flag));
    expect(s.run.ms).toBe(5000 + FRAME);
    expect(s.run.phase).toBe('running');
  });
  it('the finish counts only with every flag touched', () => {
    const fin = C.pads.length - 1;
    const p = C.pads[fin]!;
    const body: PkBody = { x: p.x, z: p.z, h: padTop(p) + 0.01, vy: -1, grounded: false, pad: fin - 1, coyoteMs: 0, bufMs: 0 };
    const missing = stepCourse(C, { phase: 'running', ms: 1000, flag: 0, flags: [], touched: true, falls: 0 }, body, { dx: 0, dz: 0, jump: false }, FRAME);
    expect(missing.events).toContain('needFlags');
    expect(missing.run.phase).toBe('running');
    const all = stepCourse(C, { phase: 'running', ms: 1000, flag: 0, flags: flagPads(C), touched: true, falls: 0 }, body, { dx: 0, dz: 0, jump: false }, FRAME);
    expect(all.events).toContain('finish');
    expect(all.run.phase).toBe('done');
  });
  it('tap-to-hop jumps at the edge, not in the middle of a pad', () => {
    const b = pkStandOn(T, 0);
    expect(autoJumpNow(T, b, 1, 0)).toBe(false);
    const p = T.pads[0]!;
    expect(autoJumpNow(T, { ...b, x: p.x + (p.nx * PK_BLOCK) / 2 + PK_EDGE_GRACE - 0.05 }, 1, 0)).toBe(true);
  });
});

describe('parkour course data', () => {
  it('starts with the start, ends with the finish, has flags, pads never overlap', () => {
    expect(C.pads[0]!.kind).toBe('start');
    expect(C.pads[C.pads.length - 1]!.kind).toBe('finish');
    expect(flagPads(C).length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < C.pads.length; i++) {
      for (let j = i + 1; j < C.pads.length; j++) {
        const a = C.pads[i]!;
        const b = C.pads[j]!;
        const gx = Math.abs(a.x - b.x) - ((a.nx + b.nx) * PK_BLOCK) / 2;
        const gz = Math.abs(a.z - b.z) - ((a.nz + b.nz) * PK_BLOCK) / 2;
        expect(Math.max(gx, gz), `pads ${i} ${j}`).toBeGreaterThan(0.1);
      }
    }
  });
  it('two pads at the same height never touch within the edge grace (crossing always takes a jump)', () => {
    for (let i = 0; i < C.pads.length; i++) {
      for (let j = i + 1; j < C.pads.length; j++) {
        const a = C.pads[i]!;
        const b = C.pads[j]!;
        if (a.level !== b.level) continue;
        const gx = Math.abs(a.x - b.x) - ((a.nx + b.nx) * PK_BLOCK) / 2;
        const gz = Math.abs(a.z - b.z) - ((a.nz + b.nz) * PK_BLOCK) / 2;
        expect(Math.max(gx, gz), `pads ${i} ${j}`).toBeGreaterThan(2 * PK_EDGE_GRACE);
      }
    }
  });
  it('every next pad is at most one block higher (the jump clears it)', () => {
    for (let i = 1; i < C.pads.length; i++) expect(C.pads[i]!.level - C.pads[i - 1]!.level).toBeLessThanOrEqual(1);
  });
  it('the pads stand outside the room (18 x 12), inside the clear strip and on the island', () => {
    for (const p of C.pads) {
      expect(p.x - (p.nx * PK_BLOCK) / 2).toBeGreaterThan(18.3);
      expect(p.x + (p.nx * PK_BLOCK) / 2).toBeLessThan(C.clear.x1);
      expect(p.z - (p.nz * PK_BLOCK) / 2).toBeGreaterThan(C.clear.z0);
      expect(p.z + (p.nz * PK_BLOCK) / 2).toBeLessThan(C.clear.z1);
      // The island round the lakeside: radius hypot(9, 6) + 4 round the room's middle (outdoorKit islandAround); keep 0.7 inside it.
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = p.x + (sx * p.nx * PK_BLOCK) / 2;
          const z = p.z + (sz * p.nz * PK_BLOCK) / 2;
          expect(Math.hypot(x - 9, z - 6)).toBeLessThan(Math.hypot(9, 6) + 4 - 0.7);
        }
      }
      // Clear of the east lamp post (parkPlan lamps: w + 0.6, 4.5).
      const lx = Math.max(0, Math.abs(18.6 - p.x) - (p.nx * PK_BLOCK) / 2);
      const lz = Math.max(0, Math.abs(4.5 - p.z) - (p.nz * PK_BLOCK) / 2);
      expect(Math.hypot(lx, lz)).toBeGreaterThan(0.35);
    }
  });
  it('the stand and exit spots are free room floor (no water, no tree trunk)', () => {
    const trees = lakeBlockers();
    for (const s of [C.stand, C.exitStart, C.exitFinish]) {
      expect(s.x).toBeLessThan(18);
      expect(isWaterCell(Math.floor(s.x), Math.floor(s.z))).toBe(false);
      const px = s.x * 32;
      const pz = s.z * 32;
      for (const r of trees) expect(px >= r.x && px < r.x + r.w && pz >= r.y && pz < r.y + r.h).toBe(false);
    }
  });
  it('gravity and apex give a short hop (about 0.6 s in the air)', () => {
    const air = (2 * Math.sqrt(2 * PK_GRAVITY * PK_JUMP_APEX)) / PK_GRAVITY;
    expect(air).toBeGreaterThan(0.5);
    expect(air).toBeLessThan(0.75);
  });
});

describe('parkour words (J3)', () => {
  it('times cut to hundredths', () => {
    expect(pkTime(9849)).toBe('9.84 s');
    expect(pkTime(12000)).toBe('12.00 s');
    expect(pkTime(-5)).toBe('0.00 s');
  });
  it('the finish line names the medal, a new best, the next medal', () => {
    expect(pkFinishLine(C, C.medals.gold - 100, null)).toMatch(/^Gold! /);
    expect(pkFinishLine(C, C.medals.gold - 100, C.medals.gold)).toContain('A new best.');
    expect(pkFinishLine(C, C.medals.silver, C.medals.gold)).toContain('Your best is');
    expect(pkFinishLine(C, C.medals.silver, null)).toContain('Gold is');
    expect(pkFinishLine(C, C.medals.bronze + 5000, null)).toContain('Bronze is');
  });
});
