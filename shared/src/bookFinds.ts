// SURPRISE LADDER V7: THE BOOK'S FINDS PAGE (vault 03 Ontwerp/Verrassingsladder.md 5). Per ladder theme in play one part: its containers
// (which tiers were ever opened, where they come from, the odds) and its five set pieces ('???' until found, with where to look). Pure and
// read only: like Jewels and Regulars it is no BookTab, so it is not in the Book's percent and pays nothing. A source is in play when
// surprises.json gives it a `book` text (V9 land adds its own). A theme whose set is switched off shows its containers without the set, after the sets. What was opened is Player.seen 'surprise:<source>:<tier>'
// (surpriseGrant.ts writes it, no SAVE field); odds and piece tiers come from the same data as the roll, so the page cannot drift.

import { SURPRISE_TIERS, SURPRISES_ENABLED, type SurpriseTier } from './config/surprise.ts';
import { VAULT_FROM_DEPTH } from './config/mine.ts';
import {
  bandOdds,
  containerSheet,
  runChestOdds,
  type RunEnd,
  type SetPiece,
  SURPRISE_SOURCES,
  SURPRISE_THEMES,
  type SurpriseSource,
  surpriseSetOn,
  surpriseOn,
  type SurpriseSourceId,
} from './surprise.ts';
import { surpriseTierSeenKey } from './surpriseGrant.ts';
import type { SeenMap } from './types.ts';

export interface FindsTier {
  tier: SurpriseTier;
  /** How many were ever opened (0 = grey). */
  opened: number;
  /** When the first was opened (0 = never). */
  at: number;
}
export interface FindsSource {
  id: SurpriseSourceId;
  source: SurpriseSource;
  /** 'Fishing chest'. */
  name: string;
  /** Where it comes from, in a few words. */
  where: string;
  tiers: FindsTier[];
}
export interface FindsPiece extends SetPiece {
  found: boolean;
  /** When first found (0 = not known). */
  at: number;
  /** Which container holds it: 'Fishing chest, Gold or better'. */
  where: string;
}
export interface FindsSet {
  theme: string;
  name: string;
  sources: FindsSource[];
  pieces: FindsPiece[];
}

const tierWord = (t: SurpriseTier): string => t.charAt(0).toUpperCase() + t.slice(1);

/** 'Mine pouch or chest' from ['Mine pouch', 'Mine chest']: a shared first word is said once. */
function joinNames(names: readonly string[]): string {
  const first = names[0]!.split(' ')[0]!;
  return names.map((n, i) => (i > 0 && n.startsWith(`${first} `) ? n.slice(first.length + 1) : n)).join(' or ');
}

/** The tiers whose container can hold a set piece, read from the containers' own odds sheet. */
function pieceTiers(theme: string, id: string): SurpriseTier[] {
  const mode = SURPRISE_THEMES[theme]!.mode;
  return SURPRISE_TIERS.filter((t) => containerSheet(mode, t).some((l) => l.item === id && l.p > 0));
}

const whereOf = (theme: string, id: string, names: readonly string[]): string => {
  const tiers = pieceTiers(theme, id);
  return `${joinNames(names)}, ${tiers[0] ? tierWord(tiers[0]) : ''}${tiers.length > 1 ? ' or better' : ''}`;
};

/** False for a tier this container never has (a night chest is never diamond; without a set nothing is). */
function tierPossible(s: SurpriseSource, t: SurpriseTier): boolean {
  const steps = s.trigger.servedFor as number[] | undefined;
  const i = SURPRISE_TIERS.indexOf(t);
  if (s.fixedTier) return t === s.fixedTier;
  return steps ? i < steps.length : surpriseSetOn(s.theme) || !s.tiers || bandOdds(s)[i]! > 0;
}

/** The page: every theme with a container in play, in data order. Empty while the ladder is switched off (then there is no tab). */
export function bookFinds(player: { seen: SeenMap; wardrobe: Readonly<Record<string, number>> }, master: boolean = SURPRISES_ENABLED): FindsSet[] {
  const { seen, wardrobe } = player;
  const live = SURPRISE_SOURCES.filter((s) => s.book && surpriseOn(s.id, master));
  const themes = [...new Set(live.map((s) => s.theme))];
  return [...themes.filter(surpriseSetOn), ...themes.filter((t) => !surpriseSetOn(t))].map((theme) => {
    const own = live.filter((s) => s.theme === theme);
    const names = own.map((s) => s.book!.name);
    return {
      theme,
      name: surpriseSetOn(theme) ? SURPRISE_THEMES[theme]!.name : (SURPRISE_THEMES[theme]!.bookName ?? SURPRISE_THEMES[theme]!.name),
      sources: own.map((s) => ({
        id: s.id,
        source: s,
        name: s.book!.name,
        where: s.book!.where,
        tiers: SURPRISE_TIERS.filter((t) => tierPossible(s, t)).map((tier) => {
          const e = seen[surpriseTierSeenKey(s.id, tier)];
          return { tier, opened: e?.count ?? 0, at: e?.firstSeenAt ?? 0 };
        }),
      })),
      pieces: (surpriseSetOn(theme) ? SURPRISE_THEMES[theme]!.pieces : []).map((p) => ({
        ...p,
        found: seen[p.id] !== undefined || (wardrobe[p.id] ?? 0) > 0,
        at: seen[p.id]?.firstSeenAt ?? 0,
        where: whereOf(theme, p.id, names),
      })),
    };
  });
}

const RUN_ENDS: readonly (readonly [string, RunEnd])[] = [
  ['Fell on floor 1', { how: 'fell', floor: 1 }],
  ['Fell on floor 2', { how: 'fell', floor: 2 }],
  ['Fell on floor 3', { how: 'fell', floor: 3 }],
  ['Left after floor 1', { how: 'left', floor: 1 }],
  ['Left after floor 2', { how: 'left', floor: 2 }],
  ['Bone King beaten', { how: 'boss', floor: 3 }],
];

/** How often a container of this source is of this tier (0..1): one line per depth band or run end, or one line 'Chance'. */
export function findsTierChances(source: SurpriseSource, tier: SurpriseTier): { label: string; p: number }[] {
  const i = SURPRISE_TIERS.indexOf(tier);
  if (source.outcomes) return RUN_ENDS.map(([label, end]) => ({ label, p: runChestOdds(end)[i]! / 100 }));
  let from = source.trigger.inVault === true ? VAULT_FROM_DEPTH : 1;
  return (source.tiers ?? []).map((b) => {
    const label = b.depthTo === undefined ? 'Chance' : `Depth ${from} to ${b.depthTo}`;
    const p = bandOdds(source, b.depthTo)[i]! / 100;
    if (b.depthTo !== undefined) from = b.depthTo + 1;
    return { label, p };
  });
}
