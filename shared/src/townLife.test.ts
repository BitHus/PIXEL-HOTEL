import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PLAZA_HOURS } from './plazaHours.ts';
import { SQUARE_FOLK_MAX, TOWN_NOTICE_COOLDOWN_MS, TOWN_NOTICE_GAP_MS, TOWN_NOTICE_RANGE_PX } from './config.ts';
import { blockedWords } from './net/chatFilter.ts';
import { STALL_IDS } from './square.ts';
import { barkLine, canChat, folkChat, folkIdleLine, folkName, noticeStart, noticeStep, TOWN_LINES } from './townLife.ts';

const allLines = (): string[] => [
  ...TOWN_LINES.idle,
  ...Object.values(TOWN_LINES.idleAt).flat(),
  ...TOWN_LINES.pairs.flat(),
  ...Object.values(TOWN_LINES.barks).flat(),
];

describe('town lines data', () => {
  it('enough names for a full day, lines short, no pressure and no bad words', () => {
    expect(new Set(TOWN_LINES.names).size).toBe(TOWN_LINES.names.length);
    expect(TOWN_LINES.names.length).toBeGreaterThanOrEqual(SQUARE_FOLK_MAX);
    expect(TOWN_LINES.idle.length).toBeGreaterThanOrEqual(8);
    expect(TOWN_LINES.pairs.length).toBeGreaterThanOrEqual(6);
    expect(TOWN_LINES.barks.any.length).toBeGreaterThanOrEqual(4);
    for (const l of allLines()) {
      expect(l.length, l).toBeLessThanOrEqual(70);
      expect(l.trim(), l).toBe(l);
      expect(blockedWords(l), l).toEqual([]);
    }
    const text = allLines().join(' ').toLowerCase();
    for (const bad of ['last chance', 'today only', 'hurry', 'sold out', '% off', 'discount', 'sale', 'limited', 'ends soon', 'only today', "don't miss", 'buy now', 'cheap', 'deal', 'gem', 'gold', 'coin', 'price'])
      expect(text.includes(bad), bad).toBe(false);
  });

  it('bark keys are real stalls', () => {
    for (const k of Object.keys(TOWN_LINES.barks)) if (k !== 'any') expect(STALL_IDS).toContain(k);
  });
});

describe('townsfolk talk', () => {
  it('the names of one day are all different', () => {
    for (let day = 0; day < 50; day++) {
      const names = Array.from({ length: SQUARE_FOLK_MAX }, (_, i) => folkName(day, i));
      expect(new Set(names).size).toBe(SQUARE_FOLK_MAX);
    }
  });

  it('idle lines: deterministic, from the data, quiet on most stops', () => {
    let said = 0;
    for (let step = 0; step < 400; step++) {
      const l = folkIdleLine(9, 2, step);
      expect(l).toBe(folkIdleLine(9, 2, step));
      if (l !== null) {
        said++;
        expect(TOWN_LINES.idle).toContain(l);
      }
    }
    expect(said).toBeGreaterThan(80);
    expect(said).toBeLessThan(200);
  });

  it('TOWN 19 DEC B: every plaza hour row has its own idle lines; with the hour, about one line in three fits it, never a line of another hour', () => {
    const keys = new Set(PLAZA_HOURS.map((r) => r.key));
    for (const k of keys) expect(TOWN_LINES.idleAt[k]?.length ?? 0, k).toBeGreaterThanOrEqual(2);
    for (const k of Object.keys(TOWN_LINES.idleAt)) expect(keys.has(k as never), k).toBe(true);
    // A morning line is never said at night (it only lives in early / morning).
    expect(TOWN_LINES.idle).not.toContain('Lovely morning for it.');
    for (const k of keys) {
      const own = TOWN_LINES.idleAt[k]!;
      let said = 0;
      let fit = 0;
      for (let day = 0; day < 20; day++)
        for (let step = 0; step < 60; step++) {
          const l = folkIdleLine(day, 1, step, k);
          // The talk chance does not change with the hour: the same stops speak.
          expect(l === null).toBe(folkIdleLine(day, 1, step) === null);
          if (l === null) continue;
          said++;
          if (own.includes(l)) fit++;
          else expect(TOWN_LINES.idle, `${k}: ${l}`).toContain(l);
        }
      expect(fit / said, k).toBeGreaterThan(0.2);
      expect(fit / said, k).toBeLessThan(0.5);
    }
  });

  it('a chat is a pair from the data, the same either way round', () => {
    fc.assert(
      fc.property(fc.nat(10_000), fc.nat(5), fc.nat(5), fc.nat(50), (day, a, b, n) => {
        const c = folkChat(day, a, b, n);
        expect(c).toEqual(folkChat(day, b, a, n));
        expect(TOWN_LINES.pairs.some((p) => p[0] === c[0] && p[1] === c[1])).toBe(true);
      }),
    );
    expect(canChat({ x: 0, y: 0 }, { x: 64, y: 0 })).toBe(true);
    expect(canChat({ x: 0, y: 0 }, { x: 200, y: 0 })).toBe(false);
  });

  it('a bark is the stall own line or a shared one, and both kinds appear', () => {
    const own = new Set(TOWN_LINES.barks.seed_barrow);
    let mine = 0;
    for (let n = 0; n < 100; n++) {
      const l = barkLine('seed_barrow', 3, n);
      expect(own.has(l) || TOWN_LINES.barks.any.includes(l)).toBe(true);
      if (own.has(l)) mine++;
    }
    expect(mine).toBeGreaterThan(20);
    expect(mine).toBeLessThan(80);
  });
});

describe('noticeStep (a seller barks, a townsfolk waves)', () => {
  const at = (x: number) => ({ x, y: 0 });
  const who = [
    { key: 'seed_barrow', at: at(0) },
    { key: 'plank_peg', at: at(500) },
  ];

  it('notices once on coming near, not again while you stand there', () => {
    let s = noticeStart();
    let r = noticeStep(s, who, at(1000), 0);
    expect(r.noticed).toBeNull();
    r = noticeStep(r.state, who, at(TOWN_NOTICE_RANGE_PX - 10), 100);
    expect(r.noticed).toBe('seed_barrow');
    s = r.state;
    for (let t = 200; t < 3 * TOWN_NOTICE_COOLDOWN_MS; t += 1000) {
      r = noticeStep(s, who, at(20), t);
      expect(r.noticed).toBeNull();
      s = r.state;
    }
  });

  it('cooldown per figure, and a gap on the whole square', () => {
    let r = noticeStep(noticeStart(), who, at(10), 0);
    expect(r.noticed).toBe('seed_barrow');
    // Walk away and back quickly: the same seller stays quiet.
    r = noticeStep(r.state, who, at(250), 1000);
    r = noticeStep(r.state, who, at(10), 2000);
    expect(r.noticed).toBeNull();
    // Straight on to the next stall within the gap: quiet too.
    const s1 = noticeStep(noticeStart(), who, at(10), 0).state;
    const away = noticeStep(s1, who, at(250), 100).state;
    expect(noticeStep(away, who, at(490), TOWN_NOTICE_GAP_MS - 1).noticed).toBeNull();
    // After the gap the next stall barks.
    expect(noticeStep(away, who, at(490), TOWN_NOTICE_GAP_MS).noticed).toBe('plank_peg');
    // After the cooldown the first seller barks again.
    const back = noticeStep(s1, who, at(250), 100).state;
    expect(noticeStep(back, who, at(10), TOWN_NOTICE_COOLDOWN_MS).noticed).toBe('seed_barrow');
  });

  it('the closest new figure wins; never more than one a look', () => {
    const two = [
      { key: 'a', at: at(80) },
      { key: 'b', at: at(30) },
    ];
    expect(noticeStep(noticeStart(), two, at(0), 0).noticed).toBe('b');
  });
});
