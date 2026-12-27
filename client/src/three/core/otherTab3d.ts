// TWO TABS (27 Dec): the card in the tab that stopped because the game was opened somewhere else (api/tabGuard.ts). It covers the whole
// screen: nothing done here would be kept. 'Play here' reloads, so this tab opens the newest save and the other one stops.
export const OTHER_TAB_TITLE = 'The game is open in another tab';
export const OTHER_TAB_TEXT = 'Your progress is safe. Play on there, or play here instead.';

export function showOtherTabCard(parent: HTMLElement = document.body): void {
  if (document.getElementById('other-tab')) return;
  document.getElementById('ui')?.setAttribute('inert', '');
  const screen = document.createElement('div');
  screen.id = 'other-tab';
  screen.setAttribute('role', 'alertdialog');
  screen.setAttribute('aria-label', OTHER_TAB_TITLE);
  screen.style.cssText = 'position:fixed;inset:0;z-index:3000;display:flex;padding:16px;background:rgba(24,20,37,.85);color:#ead4aa;font-family:var(--font, system-ui),sans-serif;pointer-events:auto';
  const box = document.createElement('div');
  box.style.cssText = 'margin:auto;width:min(340px,100%);box-sizing:border-box;padding:18px 16px;display:flex;flex-direction:column;gap:12px;text-align:center;background:#262b44;border:2px solid #b86f50;border-radius:12px';
  const h = document.createElement('h2');
  h.textContent = OTHER_TAB_TITLE;
  h.style.cssText = 'margin:0;font-size:20px;line-height:1.3';
  const p = document.createElement('p');
  p.textContent = OTHER_TAB_TEXT;
  p.style.cssText = 'margin:0;font-size:16px;line-height:1.4';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Play here';
  b.style.cssText = 'min-height:48px;padding:8px 12px;border:2px solid #b86f50;border-radius:8px;background:#b86f50;color:#ead4aa;font:inherit;font-size:16px;cursor:pointer';
  b.addEventListener('click', () => location.reload());
  box.append(h, p, b);
  screen.append(box);
  parent.append(screen);
  b.focus();
}
