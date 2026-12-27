// TWO TABS (27 Dec, audit saves-en-geld.md 1): the tab that opens the game LAST plays; the one before it writes its last changes and stops.
// The safety itself is LocalGameAPI.ownsSave (a mark in the storage, checked at every write). This file makes the hand-over loss-free: the new
// tab asks first and waits a moment, so the old one can still write what was pending. Without Web Locks or BroadcastChannel only the mark works.

/** How long the new tab waits for the old one (a sleeping phone tab may never answer) (ms). */
export const TAB_WAIT_MS = 700;

export interface TabDeps {
  channel: Pick<BroadcastChannel, 'postMessage' | 'onmessage'> | null;
  /** True while another tab runs the game. */
  taken(): Promise<boolean>;
  /** Holds the game's lock for as long as this page lives, taking it from the other tab; `lost` = a newer tab took it. */
  hold(lost: () => void): void;
  wait(ms: number): Promise<void>;
}

/**
 * Takes the game over from another tab. `leave` = a newer tab wants it: write the last changes and stop; true = this tab was the one playing
 * (one that stopped earlier must not answer for the tab that still has to save). Call it before the save is read.
 */
export async function takeOverTab(leave: () => boolean, d: TabDeps): Promise<void> {
  let left: () => void = () => {};
  const answer = new Promise<void>((ok) => (left = ok));
  if (d.channel) {
    d.channel.onmessage = (e: MessageEvent) => {
      if (e.data === 'left') return left();
      if (e.data !== 'take') return;
      if (leave()) d.channel?.postMessage('left');
    };
  }
  try {
    const other = await Promise.race([d.taken(), d.wait(TAB_WAIT_MS).then(() => false)]);
    d.channel?.postMessage('take');
    if (other && d.channel) await Promise.race([answer, d.wait(TAB_WAIT_MS)]);
    d.hold(leave);
  } catch {
    // The game opens anyway: the mark in the storage still keeps the old tab from writing.
  }
}

/** The browser's own channel and lock. `scope` keeps a preview folder (its own saves) apart from the live game. */
export function browserTabDeps(scope: string): TabDeps {
  const name = `pocketbarrel-tab:${scope}`;
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks; // only on https and localhost
  let channel: BroadcastChannel | null = null;
  try {
    channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
  } catch {
    // blocked: the mark alone
  }
  return {
    channel,
    taken: async () => (locks ? ((await locks.query()).held ?? []).some((l) => l.name === name) : false),
    hold: (lost) => void locks?.request(name, { steal: true }, () => new Promise<never>(() => {})).catch(lost),
    wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  };
}
