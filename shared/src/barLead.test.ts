import { describe, expect, it } from 'vitest';
import { barLead, barLeadLine } from './barLead.ts';
import type { Player } from './types.ts';

const P = (materials: Player['materials'], gear: string[] = [], wardrobe: Record<string, number> = {}) =>
  ({ materials, gear, wardrobe }) as Pick<Player, 'materials' | 'gear' | 'wardrobe'>;

describe('barLead', () => {
  it('points a copper bar at the nearest unowned thing and names what is missing', () => {
    const lead = barLead(P({ copper_bar: 1 }), 'copper_bar')!;
    expect(lead.where).toBeTruthy();
    expect(Object.keys(lead.missing)).not.toContain('copper_bar');
    expect(barLeadLine('copper_bar', lead)).toMatch(/^Copper bar: for .+, (still needs|you have everything)/);
  });
  it('never offers a piece already in the wardrobe', () => {
    const full = { copper_bar: 9, crystal: 9, quartz: 9, bone: 9, obsidian: 9, glass: 9, coal: 9 };
    const names = new Set<string>();
    const wardrobe: Record<string, number> = {};
    for (let i = 0; i < 6; i++) {
      const lead = barLead(P(full, [], wardrobe), 'copper_bar');
      if (!lead || names.has(lead.name)) break;
      names.add(lead.name);
      if (lead.name === 'Glowcap helm') wardrobe.glowcap_helm = 1;
      else if (lead.name === 'Surefoot boots') wardrobe.surefoot_boots = 1;
      else break;
    }
    expect(names.has('Glowcap helm') && names.has('Surefoot boots')).toBe(true);
  });
  it('a bar with no use gives null', () => {
    expect(barLead(P({}), 'mithril_bar')).toBeNull();
  });
  it('is ready when the bag covers the whole cost', () => {
    const lead = barLead(P({ copper_bar: 1, glass: 1, coal: 1 }), 'copper_bar')!;
    expect(barLeadLine('copper_bar', lead)).toContain('you have everything');
  });
});
