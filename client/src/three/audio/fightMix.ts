// PURE (fightMix.test.ts): GELUID34. One blow fires the swing, the impact, a slime's squeak and the death in the same frame, which lands as one
// loud smear. They are laid out in time instead: swing now, the blow just after it, the fall after that; a second sound on the same blow is
// quieter. Time is passed in (ms).

export type MixRank = 'swing' | 'impact' | 'fall' | 'after';

/** Cues this close together belong to one blow (ms). */
export const BURST_MS = 60;

export class FightMix {
  private at = -Infinity;
  private swung = false;
  private impacts = 0;
  private falls = 0;
  private any = false;

  /** Is a blow sounding right now? */
  busy(nowMs: number): boolean {
    return nowMs - this.at <= BURST_MS;
  }

  /** When (seconds from now) and how loud (0..1) this cue of the blow plays. */
  place(nowMs: number, rank: MixRank): { delayS: number; gain: number } {
    if (!this.busy(nowMs)) {
      this.at = nowMs;
      this.swung = false;
      this.impacts = 0;
      this.falls = 0;
      this.any = false;
    }
    let delayS = 0;
    let gain = 1;
    if (rank === 'swing') this.swung = true;
    else if (rank === 'impact') {
      delayS = (this.swung ? 0.05 : 0) + this.impacts * 0.03;
      if (this.impacts > 0) gain = 0.6;
      this.impacts++;
    } else {
      if (this.any) delayS = rank === 'fall' ? 0.12 : 0.28;
      if (rank === 'fall') {
        // A second sound of the same death (the pot shatters, the kill sounds): a little later and softer.
        delayS += this.falls * 0.04;
        if (this.falls > 0) gain = 0.6;
        this.falls++;
      }
    }
    this.any = true;
    return { delayS, gain };
  }
}
