// FIRST MINUTES 20 DEC (tester clarity 20 Dec #1, #2: a toast repeated the guide card or the pour meter, chatter talked over the lesson):
// a toast may name its SOURCE, and the toast lane drops it while the thing it repeats is on screen. Tagged by source, never by matching
// words. Untagged toasts (errors, rewards, answers to a press) always show. Pure: the scene is read by the caller (ui/toast.ts).

/**
 * echo    = repeats what the guide card, an order card or the pour meter already says ('Perfect pour! Now tap the guest').
 * chatter = flavour that is nice but never needed (a welcome line, a festival line): it waits out a hands-on guide lesson.
 */
export type ToastSource = 'echo' | 'chatter';

export interface ToastScene {
  /** The guide card or pill is on screen (#ui.g2-on). */
  guideShows: boolean;
  /** An order card is on screen (it says 'Tap to pour' / 'Tap to serve'). */
  orderCard: boolean;
  /** The pour meter is up (it shows the grade). */
  pourMeter: boolean;
  /** The guide is teaching a hands-on step right now (#ui.g2-teach, progress3d.ts guideTeaching). */
  teaching: boolean;
}

/** True = the toast is not shown (it would only repeat or talk over what is on screen). */
export function toastDropped(source: ToastSource | undefined, s: ToastScene): boolean {
  if (source === 'echo') return s.guideShows || s.orderCard || s.pourMeter;
  if (source === 'chatter') return s.teaching || s.pourMeter;
  return false;
}
