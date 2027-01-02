// The tutorial can never dead-end: every step the guide SHOWS must be reachable from a new game with only the events the 3D client really sends.
// The sender list below is checked against the client source (guideEvent('..') and v2Event('..') calls), so a removed or new sender fails here.
// A sender only proves the event exists; a step whose ACTION is impossible in 3D stays `available: false` in shared/data/guideV2.json.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE_V2_NEW, GUIDE_V2_STEPS, guideV2Current, guideV2Finished, guideV2Percent, guideV2Shown, tickGuideV2, TOUR_PLACES, TOUR_STEPS, type GuideV2State } from '@pixel-hotel/shared';

const CLIENT_SENDERS = [
  'block_placed', 'block_punched', 'brew_collected', 'brew_started', 'cellar_visited', 'clay_harvested', 'crypt_entered', 'dish_stocked', 'drop_picked', 'fish_caught', 'gems_spent', 'hearth_lit', 'line_in', 'line_out',
  'guest_served', 'land_entered', 'mine_found', 'plant_harvested', 'plant_planted', 'planks_gained', 'quests_opened', 'board_opened', 'craving_seen', 'rich_soil_spliced', 'seed_gained', 'splice_done', 'square_visited', 'stone_seed_gained',
  'tap_loaded', 'tavern_entered', 'traveller_served', 'tree_chopped', 'turnip_planted', 'view_turned', 'walk', 'wall_piece_hung',
];

function sentInSource(): string[] {
  const root = new URL('../', import.meta.url);
  const found = new Set<string>();
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || f.endsWith('.test.ts')) continue;
    const text = readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8');
    for (const m of text.matchAll(/\b(?:guideEvent|v2Event)\('([a-z_]+)'/g)) found.add(m[1]!);
  }
  return [...found];
}

describe('tutorial reachability in the 3D client', () => {
  // Every assertion compares against the same source tree. Read each client file once.
  const sent = sentInSource();
  it('the sender list matches the client source', () => {
    expect([...sent].sort()).toEqual([...CLIENT_SENDERS].sort());
  });
  it('every shown step has a sender', () => {
    for (const s of GUIDE_V2_STEPS.filter(guideV2Shown)) expect(CLIENT_SENDERS, s.id).toContain(s.event);
  });
  it("every step of Frawg's tour (2 Jan) has a sender: a guide event, a place (frogTour3d.ts) or the bag", () => {
    for (const { id, event } of TOUR_STEPS) {
      const [kind, rest] = event.split(':');
      if (kind === 'at' || kind === 'left') expect(TOUR_PLACES, id).toContain(rest);
      else if (event !== 'bag_opened') expect([...CLIENT_SENDERS], id).toContain(rest ?? event);
    }
  });
  it('a new game walks through every shown step to 100 with only those events', () => {
    let s: GuideV2State = GUIDE_V2_NEW;
    const seen: string[] = [];
    for (let guard = 0; guard < GUIDE_V2_STEPS.length && s.active; guard++) {
      const step = guideV2Current(s);
      expect(step, `stuck after ${seen.join(', ')}`).not.toBeNull();
      const before = guideV2Percent(s);
      const t = tickGuideV2(s, step!.event);
      expect(t.ticked).toContain(step!.id);
      s = t.state;
      expect(guideV2Percent(s)).toBeGreaterThan(before);
      seen.push(...t.ticked);
    }
    expect(guideV2Finished(s)).toBe(true);
    expect(guideV2Percent(s)).toBe(100);
    expect([...seen].sort()).toEqual(GUIDE_V2_STEPS.filter(guideV2Shown).map((x) => x.id).sort());
  });
  it('the first guest comes right after the forced steps and the hearth (the realm seed steps wait for it)', () => {
    const s = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
    expect(guideV2Current(s)?.id).toBe('light_hearth'); // STORY 23 DEC: one tap; skipped in a house without a hearth, and a pour ticks meanwhile
    expect(guideV2Current(tickGuideV2(s, 'hearth_lit').state)?.id).toBe('pour');
    expect(tickGuideV2(s, 'guest_served').ticked).toContain('pour');
  });
  it('FH-B LAND CHAPTER: the shown land steps have senders; the old seed steps stay hidden with their senders kept', () => {
    for (const id of ['land_walk', 'plant_turnip', 'punch', 'harvest_land']) {
      const st = GUIDE_V2_STEPS.find((s) => s.id === id);
      expect(st && guideV2Shown(st), id).toBe(true);
      expect(sent, id).toContain(st?.event);
    }
    for (const id of ['pickup_place', 'first_seed', 'plant_dirt']) {
      const st = GUIDE_V2_STEPS.find((s) => s.id === id);
      expect(st && guideV2Shown(st), id).toBe(false);
      expect(sent, id).toContain(st?.event);
    }
    expect(GUIDE_V2_STEPS.some((s) => s.id === 'build_tavern')).toBe(false);
  });
});
