import { describe, expect, it } from 'vitest';
import { NPC_LINE_MAX, TALK_CHANCE } from './config.ts';
import { applyChange } from './ledger.ts';
import { menuRemark, menuTalkCases, menuTalkRng, type MenuTalkMoment } from './menuTalk.ts';
import { NPC_LINES } from './npcTalk.ts';
import { seededRng } from './rng.ts';
import { refillTaps, runTavern, serveAll, tidy, withAle } from './tavernTest.ts';
import { setMenu } from './tavern.ts';
import type { MaterialId } from './types.ts';

const MOMENTS: MenuTalkMoment[] = ['menu_varied', 'menu_thin', 'menu_dear', 'menu_cheap'];
const offer = (id: string, price = 10, baseValue = 10) => ({ id: id as MaterialId, price, baseValue });

describe('menu talks back (FG1)', () => {
  it('has at least 6 short, different lines per case', () => {
    for (const m of MOMENTS) {
      expect(NPC_LINES[m].length).toBeGreaterThanOrEqual(6);
      expect(new Set(NPC_LINES[m]).size).toBe(NPC_LINES[m].length);
      for (const l of NPC_LINES[m]) expect(l.length).toBeLessThanOrEqual(NPC_LINE_MAX);
    }
  });

  it('knows a thin, a varied and an ordinary menu', () => {
    expect(menuTalkCases([])).toEqual([]);
    expect(menuTalkCases([offer('root_ale')])).toEqual(['menu_thin']);
    expect(menuTalkCases([offer('a'), offer('b')])).toEqual([]);
    expect(menuTalkCases([offer('a'), offer('b'), offer('c')])).toEqual([]);
    expect(menuTalkCases([offer('a'), offer('b'), offer('c'), offer('d')])).toEqual(['menu_varied']);
  });

  it('knows a price far from normal', () => {
    expect(menuTalkCases([offer('a', 13), offer('b', 10)])).toEqual(['menu_dear']);
    expect(menuTalkCases([offer('a', 12), offer('b', 8)])).toEqual([]);
    expect(menuTalkCases([offer('a', 7), offer('b', 10)])).toEqual(['menu_cheap']);
    expect(menuTalkCases([offer('a', 20), offer('b', 5)])).toEqual(['menu_dear', 'menu_cheap']);
  });

  it('is rare, only says true things and never repeats a line at once', () => {
    const offers = [offer('a', 20), offer('b', 5)];
    let lastLines = {};
    let said = 0;
    const heard = new Set<string>();
    const rng = seededRng(3);
    for (let i = 0; i < 4000; i++) {
      const before = lastLines as Partial<Record<MenuTalkMoment, number>>;
      const r = menuRemark(lastLines, offers, 'browser', rng);
      if (!r) continue;
      said++;
      heard.add(r.moment);
      expect(NPC_LINES[r.moment]).toContain(r.text);
      expect(r.lastLines[r.moment]).not.toBe(before[r.moment]);
      lastLines = r.lastLines;
    }
    expect([...heard].sort()).toEqual(['menu_cheap', 'menu_dear']);
    expect(said / 4000).toBeGreaterThan(TALK_CHANCE.menu * 0.8);
    expect(said / 4000).toBeLessThan(TALK_CHANCE.menu * 1.2);
  });

  it('stays quiet on an ordinary menu and draws nothing', () => {
    let draws = 0;
    expect(menuRemark({}, [offer('a'), offer('b')], 'chatty', () => (draws++, 0))).toBeNull();
    expect(draws).toBe(0);
  });

  it('has its own stream per guest, so the share over guest ids is the chance', () => {
    expect(menuTalkRng(-7)()).toBe(menuTalkRng(-7)());
    let n = 0;
    for (let id = -1; id >= -2000; id--) if (menuTalkRng(id)() < TALK_CHANCE.menu) n++;
    expect(n / 2000).toBeGreaterThan(TALK_CHANCE.menu * 0.75);
    expect(n / 2000).toBeLessThan(TALK_CHANCE.menu * 1.25);
  });

  it('is heard in a running tavern with a one-drink menu and a dear price, now and then', () => {
    let s = refillTaps(applyChange(withAle(), { reason: 'debug', materials: { root_ale: 300 } }, 0)!, 0);
    s = setMenu(s, 'root_ale', { price: 8 })!;
    const lines = new Set<string>(MOMENTS.flatMap((m) => NPC_LINES[m]));
    let heard = 0;
    let arrivals = 0;
    const rng = seededRng(11);
    runTavern(s, 0, 3 * 60 * 60_000, rng, true, (st, events, t) => {
      for (const e of events) {
        if (e.t === 'say' && lines.has(e.text)) heard++;
        if (e.t === 'order') arrivals++;
      }
      return tidy(refillTaps(serveAll(st, rng), t), t);
    });
    expect(heard).toBeGreaterThan(0);
    expect(heard).toBeLessThan(arrivals * 0.25);
  });
});
