// K1 slice 3 THE TAVERN NIGHT: the words of the bell and the night card (pure, tested in nightText.test.ts). No rules: the numbers come from the GameAPI.
import { CLAW_TOKEN_CAP, NIGHT_GOALS_ENABLED, getFurnitureType, nightWhyLines, regularOf, type FurnitureItem, type NightCard, type NightFix, type NightRefusal, type NightWhyLine } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';
import { goalPreview } from './nightGoals.ts';

/**
 * RUN 3D-5 #17: the name of the night's best seat piece. The card can open in another room (the farm): look in the room on screen
 * first, then in the tavern's own items (`tavernItems`, null = not read yet); null when the piece is gone.
 */
export function bestSeatName(uid: number, here: readonly FurnitureItem[], tavernItems: readonly FurnitureItem[] | null): string | null {
  const item = here.find((i) => i.uid === uid) ?? tavernItems?.find((i) => i.uid === uid);
  return item ? getFurnitureType(item.typeId).name : null;
}

/** m:ss of a time left. */
export function clockText(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** Why the bell did not ring, as a toast. */
export function bellRefusedText(reason: NightRefusal | 'away', restMs: number): string {
  switch (reason) {
    case 'closed':
      return 'The tavern is shut: open it first, then ring the bell.';
    case 'nothing':
      return 'Nothing to order: load a tap or the food counter first.';
    case 'rest':
      return `The bell rests a while: ring again in ${Math.max(1, Math.ceil(restMs / 60_000))} min.`;
    case 'unknown':
      return 'Your tavern is not known yet. Serve a few more guests.';
    case 'running':
      return 'The tavern night is already on!';
    case 'away':
      return 'Ring the bell in the tavern.';
  }
}

/** The line under the bell button in the bar's Menu panel. */
export function bellLine(night: { leftMs: number; lastRound: boolean } | null, restMs: number, goals = NIGHT_GOALS_ENABLED): string {
  if (night) return night.lastRound ? `Last round! ${clockText(night.leftMs)} left. Collect payments!` : `Tavern night: ${clockText(night.leftMs)} left.${goals ? ` Aim for ${goalPreview}.` : ''}`;
  if (restMs > 0) return `The bell rests: ${clockText(restMs)}.`;
  return `Serve 3 in the first 90 seconds!${goals ? ` In 6 minutes aim for ${goalPreview}.` : ''}`;
}

/**
 * The night card's rows [label, value]. PLAN-TAVERN-FEEL Slice A (quiet shift): guests served, gems and the regulars who came (the warm
 * line); claw tries stay when some were earned (a thing to collect is never hidden). Tips, house bonus, pours, renown and the best seat left.
 */
export function nightCardRows(card: NightCard): [string, string][] {
  const rows: [string, string][] = [
    ['Guests served', String(card.served)],
    [moneyWords(true), String(card.gems)],
  ];
  if (card.tokens > 0) rows.push(['Claw tries', `+${card.tokens}`]);
  // AD7 #9: a full token pouch is said, never dropped silently.
  else if ((card.tokensLost ?? 0) > 0) rows.push(['Claw tries', `full (${CLAW_TOKEN_CAP})`]);
  // G4 REGULARS: who of the locals came in tonight.
  const regs = (card.regulars ?? []).map((id) => regularOf(id)?.name).filter((n): n is string => !!n);
  if (regs.length > 0) rows.push(['Regulars', regs.join(', ')]);
  return rows;
}

/** V8: the evening chest on the card. */
export const crateLine = (tier: NonNullable<NightCard['crate']>): string => `A ${tier} chest for a good evening. It waits in your tavern.`;

/** 2.7 WHY LINES for the card (shared nightWhyLines); the regulars line and the best seller are left out because the rows above already show them. */
export function nightWhyRows(card: NightCard): NightWhyLine[] {
  return nightWhyLines(card).filter((l) => l.kind !== 'regulars' && l.kind !== 'best');
}

/** The one-tap fix button of a why line. */
export function whyFixLabel(fix: NightFix): string {
  switch (fix) {
    case 'refill_taps':
      return 'Refill taps';
    case 'refill_stash':
      return 'Refill counter';
    case 'add_seats':
      return 'Add seats';
    case 'menu':
      return 'Menu';
  }
}

/** The toast after a refill fix: how many mugs or plates moved (0 = nothing in the bag to put in). */
export function whyRefillText(fix: 'refill_taps' | 'refill_stash', moved: number): string {
  const what = fix === 'refill_taps' ? 'taps' : 'food counter';
  if (moved <= 0) return fix === 'refill_taps' ? 'Nothing to refill the taps with: brew more first.' : 'Nothing to refill the food counter with: cook more first.';
  return `Refilled the ${what}: ${moved} ${fix === 'refill_taps' ? (moved === 1 ? 'mug' : 'mugs') : moved === 1 ? 'plate' : 'plates'}.`;
}

/** The card's closing line: how the night ended. */
export function nightEndText(card: NightCard): string {
  if (card.ended === 'done' && card.served === 0) return `The night is over after ${clockText(card.playedMs)}.`;
  if (card.ended === 'done') return `A fine night! ${clockText(card.playedMs)} of rush.`;
  if (card.ended === 'closed') return `The sign went to SHUT: the night ended early after ${clockText(card.playedMs)}.`;
  return `You left the tavern: the night ended early after ${clockText(card.playedMs)}.`;
}
