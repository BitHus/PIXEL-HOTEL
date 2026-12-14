// O3 ONLINE DOT (docs/PLAN-ONLINE-UPDATES-14DEC.md): a small dot ON the player chip (top-left; nothing new in the right column, HUD
// owner rules): green = connected, yellow = connecting / reconnecting, grey = playing on your own (no account, no public name, watching,
// a refusal, or not connected). Decorative only: no tap of its own (the chip still opens the Avatar panel); the chip's title says it.
// The look is a minimal inline style (Endesga colours); the artist may restyle `.hud3d-online-dot[data-state]` in CSS.
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import type { LiveStatus } from './liveSocket.ts';
import type { OnlineGate } from './onlineSpace.ts';

export type OnlineDot = 'online' | 'connecting' | 'solo';

export interface OnlineDotInput {
  gate: OnlineGate;
  /** The account has a public name (else the server would refuse a join). */
  named: boolean;
  status: LiveStatus;
  /** A read-only watch socket (no account / no name): not 'online' for the player. */
  watchOnly: boolean;
  /** A live space is wanted now (the next frame starts the socket). */
  wanted: boolean;
}

/** Pure: which dot to show. */
export function onlineDotOf(i: OnlineDotInput): OnlineDot {
  if (i.gate !== 'ready' || !i.named || i.watchOnly) return 'solo';
  if (i.status === 'open') return 'online';
  if (i.status === 'connecting' || i.status === 'waiting' || (i.status === 'off' && i.wanted)) return 'connecting';
  return 'solo';
}

export const ONLINE_DOT_TEXT: Record<OnlineDot, string> = {
  online: 'Online',
  connecting: 'Connecting...',
  solo: 'Playing on your own',
};

const DOT_COLOR: Record<OnlineDot, PaletteName> = { online: 'lime', connecting: 'gold', solo: 'steel' };

export interface OnlineDot3d {
  set(state: OnlineDot): void;
}

/** The dot on `.hud3d-chip` (found lazily: the HUD may be built after online). */
export function createOnlineDot3d(root: ParentNode = document): OnlineDot3d {
  let dot: HTMLSpanElement | null = null;
  let chip: HTMLElement | null = null;
  let shown: OnlineDot | null = null;
  return {
    set(state) {
      if (!dot) {
        chip = root.querySelector<HTMLElement>('.hud3d-chip');
        if (!chip) return;
        if (getComputedStyle(chip).position === 'static') chip.style.position = 'relative';
        dot = document.createElement('span');
        dot.className = 'hud3d-online-dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.style.cssText =
          `position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;pointer-events:none;box-sizing:border-box;border:2px solid ${paletteColor('outline')}`;
        chip.append(dot);
      }
      if (state === shown) return;
      shown = state;
      dot.dataset.state = state;
      dot.style.background = paletteColor(DOT_COLOR[state]);
      if (chip) chip.title = `Avatar: your look. ${ONLINE_DOT_TEXT[state]}`;
    },
  };
}
