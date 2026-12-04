// HOUSE RULES GATE (Play user-generated-content rule): call ensure() right before a player's FIRST online share (public name, room title,
// a shared room) or first online chat line. It shows the rules card once per account on this device (shared/src/houseRules.ts keeps the
// record text; `storage` is the device storage, the 3D page passes its prefixed one) and answers true only after "I agree".
// "Not now" stores nothing: the next try asks again. No DOM here (the card is ui/houseRulesCard.ts, passed in as `ask`).
//
// HOOK (4 Dec 2026): the 3D game has NO online share or chat entry point yet (api/cloudApi.ts share / public name / report have no UI;
// chat is local). When O5 (Share setting, public name claim) and O8 (lobby chat) add one, wrap the action:
//   if (!(await rules.ensure())) return;   // then call cloudApi.setShare / claimPublicName / send the chat line
// Build the gate once next to setupCloud3d: houseRulesGate({ storage, account: () => cloud.username(), ask: () => askHouseRules(ui), now: Date.now }).
import { HOUSE_RULES_KEY, acceptHouseRules, needsHouseRules } from '@pixel-hotel/shared';
import type { SaveStorage } from '../api/saveStorage.ts';

export interface HouseRulesGateDeps {
  storage: SaveStorage;
  /** The signed-in account name, or null. */
  account(): string | null;
  /** Shows the card; true = "I agree". */
  ask(): Promise<boolean>;
  now(): number;
}

export interface HouseRulesGate {
  /** True when this account still has to accept (no card is shown). */
  needed(): boolean;
  /** True when the rules are accepted (now or earlier). Shows the card at most once at a time. */
  ensure(): Promise<boolean>;
}

export function houseRulesGate(d: HouseRulesGateDeps): HouseRulesGate {
  let asking: Promise<boolean> | null = null;
  const needed = (): boolean => needsHouseRules(d.storage.get(HOUSE_RULES_KEY), d.account());
  return {
    needed,
    ensure() {
      if (!needed()) return Promise.resolve(true);
      if (asking) return asking; // two quick taps share one card
      const who = d.account(); // the account that READ the card is the one that accepted, even if the session changes meanwhile
      asking = d.ask().then(
        (yes) => {
          asking = null;
          // Storage full or blocked: still agreed for this visit (asked again next time, nothing worse).
          if (yes) d.storage.set(HOUSE_RULES_KEY, acceptHouseRules(d.storage.get(HOUSE_RULES_KEY), who, d.now()));
          return yes;
        },
        () => {
          asking = null;
          return false;
        },
      );
      return asking;
    },
  };
}
