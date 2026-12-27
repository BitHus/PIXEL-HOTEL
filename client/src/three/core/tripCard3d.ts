// 3.1 TRIP LINE + EXIT CARD + HAUL VALUE (DP9, PW10, FPW4): the words for the crypt / mine entry question, the run HUD line, the exit
// choice and the result card. The goal is picked ONCE at entry (shared/src/tripLine.ts pickTripGoal) and kept for the whole trip, so the
// exit card talks about the same thing. No rule here: only text from the shared helpers.
import { recipeViewer } from '../../api/recipeViewer.ts';
import { bagMaterials, haulValue, pickTripGoal, tripProgress, type RunBag, type RunResult, type TripGoal, type TripPlace, type TripPlayer, type TripProgress } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

export interface TripCard {
  /** "Goal: Iron sword: 3 of 5 bars (+1 this trip)", the run bag counted in (null = no goal left). */
  hudLine(bag?: RunBag): string | null;
  /** Shows the HUD line only when the bag's materials changed since the last call (cheap per tick). */
  hudUpdate(bag: RunBag, show: (text: string | null) => void): void;
  /** The goal with this bag counted, for a card that draws it as a bar (null = no goal). */
  goal(bag: RunBag): TripProgress | null;
  /** Lines for the exit choice (Go deeper / Leave): the goal with this bag counted, and the bag's worth. `pictured` = the card draws the
   *  goal and the bag itself: no goal line, a short worth line. */
  exitNotes(bag: RunBag, combined?: boolean, pictured?: boolean): string[];
  /** Lines for the result card: what came home toward the goal, and the worth of what came home (or was lost). */
  resultNotes(result: RunResult, pictured?: boolean): string[];
}

function worthLine(label: string, bag: RunBag): string | null {
  const v = haulValue(bag, recipeViewer());
  if (v.total <= 0) return null;
  return `${label} about ${v.total} ${moneyWords()}${v.lifted ? ' cooked or forged' : ''}.`;
}

/** The trip's card from the player as it was at entry (the bag lives apart during a run, so this stays true until the result). */
export function tripCard(p: TripPlayer, place: TripPlace): TripCard {
  const goal: TripGoal | null = pickTripGoal(p, place);
  let lastKey: string | null = null;
  const hudLine = (bag?: RunBag): string | null => (goal ? `Goal: ${tripProgress(p, goal, bag ? bagMaterials(bag) : undefined).text}` : null);
  return {
    hudLine,
    hudUpdate(bag, show) {
      const key = bag.slots.map((s) => (s.kind === 'material' ? `${s.id}:${s.qty}` : s.typeId)).join(',');
      if (key === lastKey) return;
      lastKey = key;
      show(hudLine(bag));
    },
    goal: (bag) => (goal ? tripProgress(p, goal, bagMaterials(bag)) : null),
    exitNotes(bag, combined = false, pictured = false) {
      const out: string[] = [];
      if (goal && !pictured) out.push(`For: ${tripProgress(p, goal, bagMaterials(bag)).text}`);
      const w = worthLine(combined ? 'Total haul is worth' : pictured ? 'Worth' : 'This bag is worth', bag);
      if (w) out.push(w);
      return out;
    },
    resultNotes(result, pictured = false) {
      const out: string[] = [];
      if (goal && !pictured) out.push(`For: ${tripProgress(p, goal, bagMaterials(result.banked)).text}`);
      const home = worthLine('Brought home: worth', result.banked);
      if (home) out.push(home);
      if (result.status === 'dead') {
        const lost = worthLine('Lost: worth', result.lost);
        if (lost) out.push(lost);
      }
      return out;
    },
  };
}

/** The entry question's extra sentence: "This trip could finish ... " (null = no goal). */
export function tripEntryLine(p: TripPlayer, place: TripPlace): string | null {
  const goal = pickTripGoal(p, place);
  return goal ? `Aim: ${tripProgress(p, goal).text}.` : null;
}
