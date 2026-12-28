// BIG-CRYPT-1 words for the crypt (pure, no DOM, no three): the floor card line with the mood's rule, the HUD's mood word, the rune
// gate floor's intro and the gate's gift toasts. Rules: shared/src/dungeon/floorMood.ts (moodRuleOf) and gateChoice.ts.
import { elderTypeOf, floorMoodOf, GATE_CARDS, moodLine, moodRuleLine, moodRuleOf, type CryptFind, type DungeonRun, type DuoId, type EnemyKind, type GatePick } from '@pixel-hotel/shared';

type RunFacts = Pick<DungeonRun, 'seed' | 'floor' | 'place'> & Partial<Pick<DungeonRun, 'moodRules' | 'runes' | 'runeFloor' | 'varied'>> & { map?: Pick<DungeonRun['map'], 'find'> };

/** EVERY RUN DIFFERENT (26 Dec): what a floor with a find room says instead of its mood's rule. You go and look for it yourself. */
export const FIND_HINT: Readonly<Record<CryptFind, string>> = {
  hoard: 'You smell old gold.',
  camp: 'You smell a cooking fire.',
  well: 'You hear water drip in a well.',
  locked: 'Something golden is locked away here.',
};

/** The floor card (entry toast): with mood rules "Floor 2: The Drowned Ossuary. Damp: You wade slower, but more finds wash up.",
 *  else the old look line. */
export function floorCardText(r: RunFacts, floor: number = r.floor): string {
  const mood = floorMoodOf(r.seed, floor, r.varied === true);
  // One short line: the HUD already says which floor and the rule's word, the stairs card said the rule.
  if (r.varied) return `${mood.name}. ${r.map?.find ? FIND_HINT[r.map.find.kind] : mood.line}`;
  if (!r.moodRules) return moodLine(mood, floor);
  return `Floor ${floor}: ${mood.name}. ${moodRuleLine(mood)}`;
}

/** The HUD's mood word for this floor ('Damp'), or '' without mood rules. */
export function moodHudWord(r: RunFacts): string {
  return moodRuleOf(r)?.label ?? '';
}

/** The rune keys' intro when a floor with keys starts (null = no keys here). One gate floor a run says so. */
export function runesIntro(r: RunFacts): string | null {
  const s = r.runes;
  if (!s || s.floor !== r.floor || s.need <= 0) return null;
  if (r.runeFloor !== undefined) return `The rune gate floor: ${s.need} keys glow here. Take them all to open the stairs down.`;
  return `${s.need} rune keys glow on this floor. Walk over them to unseal the stairs down.`;
}

/** The toast when the last key is taken. */
export function runesDoneText(r: RunFacts): string {
  return r.runeFloor !== undefined ? 'The last rune key! The gate at the stairs offers you a gift.' : 'The last rune key! The stairs down are unsealed.';
}

/** The toast after a gift was taken. */
export function gatePickText(pick: GatePick, healed: number): string {
  if (pick === 'mend') return healed > 0 ? `Mend: +${healed} hp.` : 'Mend: you were already whole.';
  return `Ward: ${GATE_CARDS.ward.note}`;
}

/** The toast on death when the ward kept finds. */
export function wardKeptText(items: number): string {
  return `The rune ward kept ${items} ${items === 1 ? 'find' : 'finds'} safe for you.`;
}

/** C-C ELDERS: the floor card's extra line when this floor holds an elder ('' = none): "An elder walks here: the Grave Elder, an old
 *  skeleton that swings again sooner." */
export function elderFloorText(enemies: ReadonlyArray<{ kind: EnemyKind; elder?: true; hp?: number }>): string {
  const all = enemies.filter((x) => x.elder && (x.hp ?? 1) > 0);
  // THE ELDER CRYPT: a floor of elders says how many, not one name.
  if (all.length >= 2) return `${all.length} Elders walk here: every old one tougher, each worth double xp and a sure find.`;
  const e = all[0];
  const t = e ? elderTypeOf(e.kind) : null;
  return t ? `An elder walks here: the ${t.name}, ${t.line}.` : '';
}

/** C-C 19 Dec C: the name shown over an elder's health bar (null = not an elder: no label). */
export function elderLabelText(e: { kind: EnemyKind; elder?: true }): string | null {
  return e.elder ? (elderTypeOf(e.kind)?.name ?? null) : null;
}

/** C-C: the toast when an elder falls. */
export function elderFelledText(kind: EnemyKind): string {
  const t = elderTypeOf(kind);
  return t ? `You felled the ${t.name}! It always leaves a find.` : '';
}

/** SET PAIRS (shared duos.ts): what each pair asks, one line said from the door while it still sleeps. */
export const DUO_TEXT: Record<DuoId, string> = {
  shield: 'A shield before a shooter: roll past the lid, or get to the shooter first.',
  bell: 'They sleep. Fell the Bell Keeper before the bell wakes them!',
  ram: 'A ram: stand before a wall, step aside when it charges, then strike.',
  cover: 'A shooter behind another foe: walk round and strike it up close.',
  library: 'A biting book and an ink spirit: step off the line, then reach the spirit.',
  dive: 'One hops, one dives: keep moving and step out of the line.',
};
