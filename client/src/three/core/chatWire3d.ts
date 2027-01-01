// 2.19 THE CHAT BUS WIRING (3D, split out of main.ts, NOTES MAIN SPLIT): the important system lines reach the chat drawer's log.
// Local until the lobby: a 'good' toast (level up, unlocks, the night card) and a rare or better find from the gain popups.
// setupChatEmotes3d: the emote / phrase wheel and the chat drawer (a typed line becomes your bubble).
import { getFurnitureType, getMaterialType, isMaterialId } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import { toastKind, toastPlain, type Toast } from '../../ui/toast.ts';
import { type Emotes3dDeps, setupEmotes3d } from '../game/emotes3d.ts';
import { type ChatBus, rareFindText } from './chatBus.ts';
import { createChatDrawer } from './chatDrawer3d.ts';

/** The item's display name, or null when the id is not a material or furniture type. */
const itemName = (id: string): string | null => {
  try {
    return isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name;
  } catch {
    return null;
  }
};

/** CH-1 (13 Dec): device and save housekeeping ('Your save was updated to the new version...', backups, loading) is a toast only, never
 *  a chat line: the chat is for people and the tavern's big moments. */
const HOUSEKEEPING = /\b(save|saved|saves|backup|version|loaded|reload)\b/i;
export const chatWorthyToast = (text: string): boolean => !HOUSEKEEPING.test(text);

/** Wraps the popups' show and returns the toast that also posts its good lines to the bus (assign it back to hud.toast). */
export function wireChat3d(bus: ChatBus, popups: GainPopups, toast: Toast): Toast {
  const showGains = popups.show.bind(popups);
  popups.show = (gains, note) => {
    showGains(gains, note);
    const line = rareFindText(gains, itemName);
    if (line) bus.post({ kind: 'rare', text: line });
  };
  const mirrored: Toast = (text, action, source) => {
    toast(text, action, source);
    if (source !== undefined) return; // an echo or chatter line never reaches the chat log
    const plain = toastPlain(text);
    if (toastKind(plain).tone === 'good' && chatWorthyToast(plain)) bus.post({ kind: 'system', text: plain });
  };
  mirrored.clear = toast.clear;
  return mirrored;
}

/** The emote wheel (game/emotes3d.ts) and 2.19 THE CHAT DRAWER (core/chatDrawer3d.ts): it slides down from under the top bar; a typed line becomes your bubble (later: the lobby). */
export function setupChatEmotes3d(bus: ChatBus, d: Omit<Emotes3dDeps, 'said'> & { panels: Panels; canOpenChat(): boolean; chatLive?(): boolean }) {
  const emotes = setupEmotes3d({ ...d, said: (kind, text) => bus.post({ kind, who: 'You', text, local: true }) });
  bus.setOutbox((text) => emotes.bubble(text));
  const chat = createChatDrawer({ ui: d.ui, bus, canOpen: d.canOpenChat, openWheel: () => emotes.open(), ...(d.chatLive ? { live: d.chatLive } : {}) });
  return { emotes, chat };
}
