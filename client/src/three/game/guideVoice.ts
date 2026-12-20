// PLAN-TAVERN-FEEL Slice A (tutorial rule: never two voices at once): the guide card says when it is speaking (a step's cheer and the next
// step sliding in, or the card unfolded with its hint), so other first-hour voices (the first regular's toast) wait until it is quiet.
// A tiny shared clock, no DOM: guideCard3d.ts writes it, regulars3d.ts reads it.

let quietAt = 0;
let unfolded = false;

/** Leave the two live countdown formats on screen. Quantities, rewards and new instructions still speak. */
export function guideSentence(line: string): string {
  return line.replace(/: (?:\d+:\d{2}|ready in \d+ s)$/, '');
}

/** The mouth and live region both observe text mutations, including a rewrite with identical text. */
export function announceGuideLine(status: Pick<HTMLElement, 'textContent'>, line: string, ready?: string): void {
  const sentence = guideSentence(line);
  const message = ready && ready !== sentence ? sentence + '. ' + ready : sentence;
  if (status.textContent !== message) status.textContent = message;
}

/** The guide card speaks until `until` (performance.now ms); a later call only ever extends it. */
export function guideSpeaksUntil(until: number): void {
  quietAt = Math.max(quietAt, until);
}

/** The guide card is unfolded (hint, next steps) or folded again. */
export function guideUnfolded(open: boolean): void {
  unfolded = open;
}

/** True while the guide card is speaking at `now` (performance.now ms). */
export function guideSpeaking(now: number): boolean {
  return unfolded || now < quietAt;
}

/** Tests only: back to quiet. */
export function resetGuideVoice(): void {
  quietAt = 0;
  unfolded = false;
}
