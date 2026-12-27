/** Space rolls in a run and presses the focused button on its cards. A Space still held from a roll is kept from the card until it is let go. */
export class RollKey {
  private held = false;

  /** 'roll' = roll now, 'eat' = keep the key from the page, 'pass' = not ours. */
  down(space: boolean, repeat: boolean, live: boolean): 'roll' | 'eat' | 'pass' {
    if (live) {
      if (space) this.held = true;
      return repeat ? 'eat' : 'roll';
    }
    if (!repeat) this.held = false;
    return space && this.held ? 'eat' : 'pass';
  }

  /** Let go: true = the key was the roll's, so the page must not see it. */
  up(): boolean {
    const was = this.held;
    this.held = false;
    return was;
  }
}
