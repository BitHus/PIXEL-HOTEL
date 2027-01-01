// L2c: the words of the carnival cards. Pure formatters, no DOM, no rules (the numbers come from the GameAPI's CarnivalView).
import { RANK_NAMES, type CarnivalKind, type CarnivalOddsRow, type CarnivalPrize, type CarnivalView, type ClawView } from '@pixel-hotel/shared';

/** A chance as the card shows it: whole percents, one decimal under 10%, never '0%' for something that can come. */
export function pct(chance: number): string {
  const p = chance * 100;
  if (p >= 10) return `${Math.round(p)}%`;
  if (p >= 0.1) return `${Math.round(p * 10) / 10}%`;
  return 'under 0.1%';
}

const KIND_WORD: Record<CarnivalKind, string> = { gems: 'Gems', furniture: 'Furniture', clothing: 'Clothes', pet: 'Tiny follower pet' };

/** One odds row: the rank with its chance, then what that rank can be. Shown BEFORE any token is spent. */
export function oddsLine(row: CarnivalOddsRow): { rank: string; chance: string; kinds: string } {
  const kinds = row.kinds
    .map((k) => (k.kind === 'gems' ? `${k.gems} gems ${pct(k.chance)}` : `${KIND_WORD[k.kind]} (${k.items} kind${k.items === 1 ? '' : 's'}) ${pct(k.chance)}`))
    .join(', ');
  return { rank: RANK_NAMES[row.rank], chance: pct(row.chance), kinds };
}

export const ticketsLine = (n: number): string => (n === 0 ? 'You have no carnival ticket. Quests give tickets.' : `You have ${n} carnival ticket${n === 1 ? '' : 's'}.`);
export const tokensLine = (n: number): string => (n === 0 ? 'You have no prize token. A won round at a game booth gives one.' : `You have ${n} prize token${n === 1 ? '' : 's'}.`);

/** Why Play is not offered (null = it is). */
export function playBlock(v: CarnivalView, boothId: string): string | null {
  const b = v.booths.find((x) => x.id === boothId);
  if (!b) return 'Nothing happens here yet.';
  if (!b.open) return 'This booth is still setting up.';
  if (!v.gate.open) return v.gate.line;
  if (v.tickets < v.ticketsPerGame) return ticketsLine(0);
  return null;
}

export function clawTriesLine(c: Pick<ClawView, 'free' | 'tokens'>): string {
  const n = c.free + c.tokens;
  return `${n} claw ${n === 1 ? 'try' : 'tries'} left.`;
}

/** The Play button says everything a press costs: the claw takes one of its own tries on top of the ticket. */
export function playLabel(tickets: number, claw: boolean): string {
  return `Play (${tickets} ticket${tickets === 1 ? '' : 's'}${claw ? ' + 1 claw try' : ''})`;
}

/** The fair's music and play cues go on only while the gate is open, also for whoever is still inside after closing time. */
export const fairLive = (drawnOpen: boolean, gateOpen: boolean): boolean => drawnOpen && gateOpen;

/** What a tap on the big tent brings, in turn. The show does not exist yet: every line says so. */
export const TENT_LINES = [
  'No show today: the acrobats are practising.',
  'No show today. Drums behind the cloth, then a loud sneeze.',
  'No show today. Somebody whispers: "Left foot. Other left."',
] as const;

/** The claw keeps its own rule (its free tries of the day, then tavern tokens): why no ticket is taken for it now (null = it can be played). */
export function clawBlock(c: Pick<ClawView, 'enabled' | 'free' | 'tokens' | 'prizes'>): string | null {
  if (!c.enabled || c.free + c.tokens <= 0) return 'The claw has no tries left for today.';
  return c.prizes.length === 0 ? 'The claw is empty: a new pile comes tomorrow. Your ticket stays with you.' : null;
}

/** The prize line in three parts so the card can colour the name by rank (once, not repeated): before, the name, after. */
export function prizeLineParts(p: CarnivalPrize, name: string, spare: boolean): [string, string, string] {
  const line = prizeLine(p, name, spare);
  const at = p.kind === 'gems' || name === '' ? -1 : line.indexOf(name);
  return at < 0 ? [line, '', ''] : [line.slice(0, at), name, line.slice(at + name.length)];
}

/** The line after a prize roll. */
export function prizeLine(p: CarnivalPrize, name: string, spare: boolean): string {
  if (p.kind === 'gems') return `You drew ${p.qty} gems.`;
  if (p.kind === 'pet') return `You drew a tiny follower: ${name}. It waits in your bag.`;
  if (spare) return `You drew ${name}. You have it already, so this one is a spare in your ${p.kind === 'clothing' ? 'wardrobe' : 'bag'}.`;
  return `You drew ${name}. It is in your ${p.kind === 'clothing' ? 'wardrobe' : 'bag'}.`;
}
