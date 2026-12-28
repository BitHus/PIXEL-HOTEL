import { describe, expect, it } from 'vitest';
import { acceptHouseRules, forgetHouseRules, HOUSE_RULES, HOUSE_RULES_ACCOUNTS_MAX, HOUSE_RULES_VERSION, houseRulesWho, needsHouseRules, parseHouseRules } from './houseRules.ts';
import { blockedWords } from './net/chatFilter.ts';

describe('house rules text (data)', () => {
  it('is short, plain and complete', () => {
    expect(Number.isInteger(HOUSE_RULES_VERSION) && HOUSE_RULES_VERSION >= 1).toBe(true);
    expect(HOUSE_RULES.rules.length).toBeGreaterThanOrEqual(4);
    expect(HOUSE_RULES.rules.length).toBeLessThanOrEqual(7);
    const lines = [HOUSE_RULES.title, HOUSE_RULES.intro, ...HOUSE_RULES.rules, HOUSE_RULES.consequence, HOUSE_RULES.help, HOUSE_RULES.accept, HOUSE_RULES.decline, HOUSE_RULES.declined];
    for (const l of lines) {
      expect(l.trim()).toBe(l);
      expect(l.length).toBeGreaterThan(0);
      expect(l.length).toBeLessThanOrEqual(220);
      expect(l).not.toMatch(/[–—]/); // no long dashes in player texts
      expect(l).not.toMatch(/!/); // calm
    }
    // What Play asks the text to say: what is not allowed, what happens, how to report and block.
    expect(HOUSE_RULES.consequence).toMatch(/hidden/);
    expect(HOUSE_RULES.consequence).toMatch(/banned/);
    expect(HOUSE_RULES.help).toMatch(/Report/);
    expect(HOUSE_RULES.help).toMatch(/block/);
    expect(lines.join(' ').split(/\s+/).length).toBeLessThan(170);
  });
  it('says tavern never inn, and never a word the own filter blocks', () => {
    const all = JSON.stringify(HOUSE_RULES);
    expect(all).not.toMatch(/\binn\b/i);
    expect(blockedWords(all)).toEqual([]);
  });
});

describe('house rules accept record', () => {
  it('nobody has accepted at the start; broken storage just asks again', () => {
    expect(needsHouseRules(null, null)).toBe(true);
    expect(needsHouseRules(null, 'Ann')).toBe(true);
    for (const bad of ['', 'not json', '[]', '7', 'null', '{"device":5}', '{"device":{"v":"1","at":2}}', '{"device":{"v":0,"at":2}}']) {
      expect(parseHouseRules(bad)).toEqual({});
      expect(needsHouseRules(bad, null)).toBe(true);
    }
  });

  it('accepting is per account on this device; signed out is the device itself', () => {
    let s = acceptHouseRules(null, 'Ann', 100);
    expect(needsHouseRules(s, 'Ann')).toBe(false);
    expect(needsHouseRules(s, 'ANN ')).toBe(false); // names ignore case
    expect(needsHouseRules(s, 'Bob')).toBe(true); // another account on the same phone is asked
    expect(needsHouseRules(s, null)).toBe(true);
    s = acceptHouseRules(s, null, 200);
    expect(needsHouseRules(s, null)).toBe(false);
    expect(needsHouseRules(s, 'Ann')).toBe(false);
    expect(needsHouseRules(s, 'Bob')).toBe(true);
    expect(parseHouseRules(s)).toEqual({ device: { v: HOUSE_RULES_VERSION, at: 200 }, 'account:ann': { v: HOUSE_RULES_VERSION, at: 100 } });
    expect(houseRulesWho('  ')).toBe('device');
  });

  it('a new rules version asks everyone again; an older stored version never counts', () => {
    const s = acceptHouseRules(null, 'Ann', 100, 1);
    expect(needsHouseRules(s, 'Ann', 1)).toBe(false);
    expect(needsHouseRules(s, 'Ann', 2)).toBe(true);
    expect(needsHouseRules(acceptHouseRules(s, 'Ann', 300, 2), 'Ann', 2)).toBe(false);
  });

  it('keeps the newest accounts only, and always the device entry', () => {
    let s = acceptHouseRules(null, null, 1);
    for (let i = 0; i < HOUSE_RULES_ACCOUNTS_MAX + 3; i++) s = acceptHouseRules(s, `user${i}`, 10 + i);
    const all = parseHouseRules(s);
    expect(Object.keys(all).filter((k) => k !== 'device')).toHaveLength(HOUSE_RULES_ACCOUNTS_MAX);
    expect(all.device).toEqual({ v: HOUSE_RULES_VERSION, at: 1 });
    expect(needsHouseRules(s, 'user0')).toBe(true); // the oldest fell out: asked again, nothing worse
    expect(needsHouseRules(s, `user${HOUSE_RULES_ACCOUNTS_MAX + 2}`)).toBe(false);
  });

  it('a name cannot pose as the device entry or break the record', () => {
    const s = acceptHouseRules(null, 'device', 5);
    expect(needsHouseRules(s, null)).toBe(true);
    expect(needsHouseRules(acceptHouseRules(null, '__proto__', 5), '__proto__')).toBe(false);
  });
});

describe('a deleted account', () => {
  it('is forgotten (any case), so the next owner of that login name is asked; the others and the device stay', () => {
    let rec = acceptHouseRules(null, null, 1);
    rec = acceptHouseRules(rec, 'Ann', 2);
    rec = acceptHouseRules(rec, 'Bo', 3);
    const after = forgetHouseRules(rec, ' ANN ')!;
    expect(needsHouseRules(after, 'ann')).toBe(true);
    expect(needsHouseRules(after, 'Bo')).toBe(false);
    expect(needsHouseRules(after, null)).toBe(false);
  });
  it('an unknown name, no name or no record changes nothing', () => {
    const rec = acceptHouseRules(acceptHouseRules(null, null, 1), 'Ann', 2);
    expect(forgetHouseRules(rec, 'Bo')).toBeNull();
    expect(forgetHouseRules(rec, '')).toBeNull();
    expect(forgetHouseRules(null, 'Ann')).toBeNull();
  });
});
