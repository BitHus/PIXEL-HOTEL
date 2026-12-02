// The HTML shell: toast, popups, panels, buttons, run bar, dungeon screen (R1 split of main.ts: part 4 of 17; the code is unchanged, only moved).
// It runs once, in order, from start() in main.ts; what later parts need is returned.

import { EMOTE_MS, GEMS_GAIN_ID, bagGains, worldToScreen, type Point, HINTS, DUNGEON_HINT, MINE_HINT } from '@pixel-hotel/shared';
import { cloudConfig2d } from './cloudFlag2d.ts';
import { reduceShakeOn } from '../api/prefs.ts';
import { createEmoteButton } from '../ui/emoteButton.ts';
import { createNameTag, ordersStripAvoid } from '../ui/nameTag.ts';
import { createDebugLabel } from '../ui/debugLabel.ts';
import { createBlockersButton } from '../ui/blockersButton.ts';
import { createPanels } from '../ui/panels.ts';
import { createSideButtons } from '../ui/sideButtons.ts';
import { createBuildMode } from '../ui/buildMode.ts';
import { createInfoPanel, ROOM_NAMES } from '../ui/infoPanel.ts';
import { createGainPopups } from '../ui/gainPopups.ts';
import { createGemFly } from '../ui/gemFly.ts';
import { createChatBubbles } from '../ui/chatBubbles.ts';
import { createToast, toastKind, toastPlain, type Toast, type ToastAction, type ToastText } from '../ui/toast.ts';
import { iconButton } from '../ui/dom.ts';
import { createHintBox } from '../ui/hintBox.ts';
import { createHudIdle } from '../ui/hudIdle.ts';
import { createRunBar } from '../ui/runBar.ts';
import { DungeonScreen } from '../dungeon/dungeonScreen.ts';
import type { G3 } from './ctx.ts';

export async function setupUiShell(g: G3) {
  const { ui, prefs, blockers, app, uiRoot, api, sound, dpr, st, late } = g;

  // ---------- HTML UI (layout rule in CLAUDE.md) ----------
  const toastBase = createToast(ui, () => {
    const feet = worldToScreen({ x: st.avatar.x, y: st.avatar.y }, st.shown);
    return { x: feet.x, top: feet.y - 64 * st.shown.zoom, bottom: feet.y };
  });
  // AU-2: a refused action (a crimson 'warn' toast) gives the soft error sound.
  const toast: Toast = Object.assign(
    (text: ToastText, action?: ToastAction): void => {
      if (toastKind(toastPlain(text)).tone === 'warn') sound.play('error');
      toastBase(text, action);
    },
    { clear: toastBase.clear },
  );
  // Gain popups above the avatar's head (step BG3 B) and the blocks (step BG5).
  const popups = createGainPopups(ui, prefs.popups);
  // Gems flying from a punched block, a harvest or a felled tree to the avatar (step BG4; the wallet has them already).
  const gemFly = createGemFly(ui);
  const flyGems = (gains: readonly { itemId: string; count: number }[], at: Point): void => {
    const n = gains.filter((g) => g.itemId === GEMS_GAIN_ID).reduce((a, g) => a + g.count, 0);
    if (n > 0) gemFly.launch(worldToScreen(at, st.shown), n);
  };
  const bubbles = createChatBubbles(ui);
  const label = createDebugLabel(ui);
  const blockerButtons = createBlockersButton(ui, { onToggle: (on) => blockers.setOn(on), onClear: () => blockers.clear() });
  const panels = createPanels();
  /** The player's gold as last read (for the "Buy this?" panels). */
  st.walletGold = 0;
  /** The floor and wall styles the player has unlocked (style keys), as last read. */
  st.unlockedStyles = [];
  const info = createInfoPanel(ui);
  const hint = createHintBox(ui, info.column);
  // Play mode (default: taps walk and sit) or build mode (taps open item menus, never walk).
  const build = createBuildMode(ui, {
    onChange: (on) => {
      late.syncGrid?.();
      if (on) return;
      late.menu.close();
      late.placer.cancel();
    },
    escapeTaken: () => panels.open !== null || late.placer.active || late.paint.active || dungeon.isActive,
  });
  build.button.classList.add('room-only');
  // The Dungeon button (step 9): shows the key cost, or "free" under 10 gold.
  const dungeonButton = iconButton('dungeon', 'Dungeon', () => void late.enterDungeonAsked(), 'room-only dungeon-btn');
  const dungeonBadge = document.createElement('span');
  dungeonBadge.className = 'btn-badge';
  dungeonButton.appendChild(dungeonBadge);
  // Emotes (step 9g-1): the menu asks the API (the avatar must stand still); the frame loop plays the pose.
  const emote = createEmoteButton(ui, (kind) => {
    void api.emote(kind).then((e) => {
      if (!e) {
        // Sitting or lying is standing still, so the message says what to do: stand up (RUN 6).
        toast(st.avatar.state === 'sit' || st.avatar.state === 'lie' ? 'Stand up to emote.' : 'Stand still to emote.');
        return;
      }
      const now = performance.now();
      st.emote = { kind, startedAt: now, endsAt: now + EMOTE_MS[kind] };
      emote.setActive(kind);
    });
  });
  const nameTag = createNameTag(ui, prefs.nameTags, ordersStripAvoid());
  // The quest button: shows the current quest again. Hidden without a quest; selected while the quest shows; glowing while a quest is going but its box is closed.
  // DECLUTTER: Quests, Worlds and Emote stand in the More grid (data-more-label); the column keeps Catalog, Build, Dungeon, More.
  const questButton = iconButton('quest', 'Quests: daily, events, achievements', () => panels.toggle('quests'), 'quest-btn room-only');
  questButton.dataset.moreLabel = 'Quests';
  // The Map button (step 9b): the travel panel with every place.
  const mapButton = iconButton('worlds', 'Worlds: travel', () => panels.toggle('travel'), 'room-only');
  mapButton.dataset.moreLabel = 'Worlds';
  emote.button.dataset.moreLabel = 'Emote';
  // ON-5: the Account button stands in More only when the cloud build flag is on (the panel is added in settingsPanels.ts).
  // CAM-LOCK v2 (owner 19 Nov): the camera is always locked on the avatar; this toggle in More lets a one-finger drag pan the room (walking turns it off).
  const lookButton = iconButton('look', 'Look around: drag to pan the room', () => late.setLookAround(!st.lookAround), 'room-only');
  lookButton.dataset.moreLabel = 'Look around';
  late.setLookAround = (on) => {
    if (on === st.lookAround) return;
    st.lookAround = on;
    lookButton.classList.toggle('on', on);
    if (on) toast('Look around: drag to pan. Walk, or tap Look around again, to come back.');
  };
  const accountButton = iconButton('account', 'Account: keep your game in the cloud', () => panels.toggle('account'), 'room-only');
  accountButton.dataset.moreLabel = 'Account';
  panels.onChange(() => accountButton.classList.toggle('on', panels.open === 'account'));
  const cloudOn = cloudConfig2d(import.meta.env as { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }) !== null;
  // PACKS: its own button, first in the More grid (sideButtons.ts), opens the Catalog on the Packs tab (catalogPanel.ts listens for 'catalog-tab').
  const packsButton = iconButton('packs', 'Packs: open card packs with gems', () => {
    if (panels.open !== 'catalog') panels.toggle('catalog');
    window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'packs' }));
  }, 'room-only packs-btn');
  packsButton.dataset.moreLabel = 'Packs';
  panels.onChange(() => packsButton.classList.toggle('on', panels.open === 'catalog'));
  const side = createSideButtons(ui, panels, [build.button, dungeonButton, packsButton, questButton, mapButton, emote.button, lookButton, ...(cloudOn ? [accountButton] : [])]);
  panels.onChange(() => mapButton.classList.toggle('on', panels.open === 'travel'));
  panels.onChange(() => questButton.classList.toggle('on', panels.open === 'quests'));
  panels.onChange(() => hint.setCovered(panels.open !== null));
  hint.onChange((quest, showing) => {
    // TUT-2 part 3: the button opens the Quest panel; it glows while a quest is ready (craftPanels).
    // The dungeon hint points at the Dungeon button.
    dungeonButton.classList.toggle('glow', quest === HINTS[DUNGEON_HINT]);
    // The mine hint (step 9c) points at the Map button.
    mapButton.classList.toggle('glow', quest === HINTS[MINE_HINT]);
  });

  // The dungeon screen (step 9); created early, before any shop event can ask for the HUD.
  const runBar = createRunBar(
    ui,
    () => dungeon.potion(),
    () => dungeon.eat(),
    () => dungeon.leave(),
    () => dungeon.abandon(),
  );
  const dungeon: DungeonScreen = new DungeonScreen(
    {
      app,
      ui: uiRoot,
      api,
      info,
      runBar,
      toast,
      sound: (name, rank, pitch) => sound.play(name, rank, pitch),
      reduceEffects: () => prefs.reduceEffects,
      reduceShake: () => reduceShakeOn(prefs.reduceShake),
      dpr,
      backTo: () => ROOM_NAMES[st.room.kind].toLowerCase(),
      popups,
      onDone: async (result) => {
        late.setDungeonMode(false);
        st.items = await api.getItems();
        await late.openRoom(st.room.id);
        // Banking at the exit (step BG3b): what came home shows above the head in the room.
        popups.show(bagGains(result.banked));
      },
    },
    st.avatar.look,
  );

  // DECLUTTER: the HUD fades after 3 s without a tap or change; the first-steps card waits for 4 s of standing idle (pure rules in shared/src/hudIdle.ts).
  const idle = createHudIdle(ui, {
    walking: () => st.path.length > 0 || st.avatar.state === 'walk',
    panelOpen: () => panels.open !== null,
    editing: () => dungeon.isActive || build.button.classList.contains('on') || late.placer.active || late.paint.active,
    pouring: () => false,
  });

  return { toast, popups, idle, gemFly, flyGems, bubbles, emote, nameTag, label, blockerButtons, panels, info, hint, questButton, build, dungeonButton, dungeonBadge, side, mapButton, runBar, dungeon };
}
