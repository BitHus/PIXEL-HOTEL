// AD4 NO SILENT CRASH (audit 9 Dec): once the 3D game has started, an unexpected error (window 'error', an unhandled promise, a frame
// that keeps throwing) never leaves a silent frozen game. The save is written at once (LocalGameAPI.flushSave), and ONE small calm card
// offers Reload (or Keep playing); it shows at most once per page. The last errors stay in memory only for Settings 'Copy a problem
// report' (crashRules.ts); the game sends nothing anywhere (privacy rule). Errors before the start are the boot screen's (bootError.ts).
import { type CrashEntry, crashMessage, crashReport, frameStreak, isBenignCrash, pushCrash } from './crashRules.ts';

export const CRASH_TITLE = 'Something went wrong';
export const CRASH_TEXT = 'Your game is saved. Reload to carry on.';

const log: CrashEntry[] = [];
let installed = false;
let started = false;
let shown = false;
let flush: () => void = () => {};
const streak = frameStreak();

/** The build this page runs (the entry script's file name, e.g. three-AbC123.js), for the problem report. */
function buildName(): string {
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '';
  return src.split('/').pop() || 'dev';
}

function note(where: CrashEntry['where'], reason: unknown, message?: string): void {
  pushCrash(log, { at: Math.round(performance.now()), where, message: message && !(reason instanceof Error) ? message : crashMessage(reason) });
}

function showCard(): void {
  if (shown) return;
  shown = true;
  try {
    flush();
  } catch {
    // the save write itself failed: the card still shows; the last good save on the device stays
  }
  const card = document.createElement('div');
  card.id = 'crash-card';
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-label', CRASH_TITLE);
  card.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2000;width:min(340px,calc(100vw - 32px));box-sizing:border-box;padding:18px 16px;display:flex;flex-direction:column;gap:10px;text-align:center;background:#262b44;color:#ead4aa;border:2px solid #b86f50;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-family:var(--font, system-ui),sans-serif;pointer-events:auto';
  const h = document.createElement('h2');
  h.textContent = CRASH_TITLE;
  h.style.cssText = 'margin:0;font-size:20px;line-height:1.3';
  const p = document.createElement('p');
  p.textContent = CRASH_TEXT;
  p.style.cssText = 'margin:0;font-size:16px;line-height:1.4';
  const btn = (text: string, strong: boolean, on: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = `min-height:44px;padding:8px 12px;border:2px solid #b86f50;border-radius:8px;background:${strong ? '#b86f50' : '#3e2731'};color:#ead4aa;font:inherit;font-size:16px;cursor:pointer`;
    b.addEventListener('click', on);
    return b;
  };
  card.append(
    h,
    p,
    btn('Reload', true, () => location.reload()),
    btn('Keep playing', false, () => card.remove()),
  );
  document.body.append(card);
}

/** Install the window listeners once (call at the start; nothing shows until markStarted). `save` writes the save now. */
export function installCrashGuard(save: () => void): void {
  flush = save;
  if (installed) return;
  installed = true;
  window.addEventListener('error', (ev: ErrorEvent) => {
    if (!(ev instanceof ErrorEvent)) return; // a resource (image, script) failed to load: not a code error
    note('error', ev.error, ev.message);
    if (started && !isBenignCrash(ev.error, ev.message)) showCard();
  });
  window.addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => {
    note('promise', ev.reason);
    if (started && !isBenignCrash(ev.reason)) showCard();
  });
}

/** The game is running (the frame loop's second frame): from now on a real error raises the card. */
export function markStarted(): void {
  if (!started) performance.mark('pb-playable'); // tools/load-bench.mjs: the first frame is drawn, the game answers
  started = true;
}

/** The frame loop caught a throw: noted always; the card when frames keep failing (the game would be frozen). */
export function frameFailed(e: unknown): void {
  if (log[log.length - 1]?.message !== crashMessage(e)) note('frame', e);
  console.error('A frame failed', e);
  if (streak.bad() && started) showCard();
}

/** A frame ran through. */
export function frameOk(): void {
  streak.good();
}

/** The text for Settings 'Copy a problem report' (copied by the player; never sent by the game). */
export function problemReport(): string {
  return crashReport(log, buildName(), navigator.userAgent);
}

/** How many errors are kept (Settings row label). */
export function crashCount(): number {
  return log.length;
}
