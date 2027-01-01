// UI SOUNDS for toasts: toastCue (PURE, uiCues3d.test.ts) picks the sound of a toast from its words (the same reading as ui/toast.ts
// toastKind: refused = the soft error buzz, a level or rank up = the short fanfare, good news = a chime, the rest = one soft note).
// watchToasts (DOM) listens to every toast box on the page (no hook in the game files needed): it calls back with the new text.

export type ToastCue = 'fanfare' | 'quest' | 'step' | 'error' | 'good' | 'info';

/** D19 LF15: a finished quest or commission rings; a guide step's word (game/guideFocus.ts CHEERS) is a page turned. */
const QUEST = /^(quest|commission) done\b|^well done!$/;
const STEP = /^(that will do|sound work|neatly done|that is settled|good work)\.$/;
const WARN = /not enough|cannot|can't|nothing|refused|too |no .* left|need more|you need|no way|did not fit|not now|full|blocked|not grown|opens at/;
const UP = /^level \d+!|rank up|new rank|upgraded to level|reached rank|renown rank/;
const GOOD = /gem|gold|coin|book|recipe|unlocked|new |caught|collected|ready/;

export function toastCue(text: string): ToastCue {
  const t = text.toLowerCase().trim();
  if (UP.test(t)) return 'fanfare';
  if (QUEST.test(t)) return 'quest';
  if (STEP.test(t)) return 'step';
  if (/it is free/.test(t)) return 'good'; // the free tool on offer (as ui/toast.ts toastKind)
  if (WARN.test(t)) return 'error';
  if (GOOD.test(t)) return 'good';
  return 'info';
}

/** Calls `onText` whenever a toast box (.toast) shows a new text. Finds the boxes now and again every 2 s (a box made later); cheap. Returns stop. */
export function watchToasts(onText: (text: string) => void): () => void {
  const seen = new WeakSet<Element>();
  const observers: MutationObserver[] = [];
  const attach = (box: HTMLElement): void => {
    if (seen.has(box)) return;
    seen.add(box);
    let last = '';
    const check = (): void => {
      // toast.ts reserves space while a menu is in the way. It may discard the message.
      const shown = !box.hidden && box.style.visibility !== 'hidden';
      const text = shown ? (box.textContent ?? '').trim() : '';
      if (shown && text !== '' && text !== last) onText(text);
      last = text;
    };
    const mo = new MutationObserver(check);
    mo.observe(box, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'style'] });
    observers.push(mo);
  };
  const scan = (): void => {
    for (const b of document.querySelectorAll<HTMLElement>('.toast')) attach(b);
  };
  scan();
  const timer = window.setInterval(scan, 2000);
  return () => {
    window.clearInterval(timer);
    for (const mo of observers) mo.disconnect();
  };
}
