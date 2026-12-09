// L2e S3 THE BIG CATCH, the client part (flag BIG_CATCH_ENABLED / ?bigcatch=1; owner L20). One controller for both paths:
// - ONLINE (signed in and the server has PB_BIGCATCH on): the server's meter and bar (cloudApi bigCatch*); the save's fish total of
//   today is reported when it grows; after the server's claim yes the keepsake goes into the save (GameAPI claimBigCatch(day, true)).
// - SOLO (anything else): the save's own meter (own fish + NPC anglers) and bar (GameAPI getBigCatch / bigCatchReel / claimBigCatch).
// The card shows only while `show()` is on (the park); update() runs always so the square's Today board has a number (extras()).
// Pure parts: bigCatchModel.ts. Rules: shared/src/bigCatch.ts. Look: bigCatch3d.css (placeholder; the artist owns it).
import type { BigCatchView, GameAPI } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { el, textButton } from '../../ui/dom.ts';
import {
  bigCatchCard, bigCatchClaimDue, bigCatchExtras, bigCatchPollMs, bigCatchReportDue, bigCatchSource, newPullBatch, pullFlush, pullPress,
  pullRelease, type BigCatchSource, type PullBatch,
} from './bigCatchModel.ts';
import './bigCatch3d.css';

export interface BigCatch3dDeps {
  ui: HTMLElement;
  api: Pick<GameAPI, 'getBigCatch' | 'bigCatchReel' | 'claimBigCatch'>;
  /** The cloud API when this build has one (null = solo only). */
  cloud: CloudApi | null;
  toast(text: string): void;
  /** Wall clock for the card's countdown (default Date.now). */
  now?(): number;
}

export interface BigCatch3d {
  /** The card on (the player is in the park) / off. */
  show(): void;
  hide(): void;
  /** Call every frame: polls on its own clock, sends a held Reel once a second. */
  update(): void;
  /** For the square's Today board (Square3dHooks.todayExtras -> { bigCatch }); null while off or unknown. */
  extras(): { have: number; goal: number } | null;
  /** True while the Old One is up (HOOK for the artist: draw it rising in the pond). */
  rising(): boolean;
  /** The phase now (null while off or unknown): the Old One's look follows it (oldOne3d.ts). */
  phase(): BigCatchView['phase'] | null;
  /** The shared bar 0..1 while rising (0 otherwise): the Old One is dragged toward the pier. */
  pull(): number;
  /** e2e / screenshots only: draw this view instead of the real one (null = back to the real one). Look only: sends nothing. */
  preview(v: BigCatchView | null): void;
  dispose(): void;
}

export function createBigCatch3d(d: BigCatch3dDeps): BigCatch3d {
  const clock = d.now ?? (() => Date.now());
  let on = false;
  let shown = false;
  let view: BigCatchView | null = null;
  let source: BigCatchSource = 'solo';
  let serverOn: boolean | null = null;
  let serverClaimed = false;
  let claimedInSave = false;
  let reported: { day: number; total: number } | null = null;
  let polledAt = -Infinity;
  let busy = false;
  let batch: PullBatch = newPullBatch(clock());
  let card: HTMLElement | null = null;
  let titleEl: HTMLElement | null = null;
  let textEl: HTMLElement | null = null;
  let fillEl: HTMLElement | null = null;
  let reelBtn: HTMLButtonElement | null = null;
  let lastPhase: BigCatchView['phase'] | null = null;
  let forced: BigCatchView | null = null;
  let iconEl: HTMLElement | null = null;
  let cardPhase: BigCatchView['phase'] | null = null;

  async function poll(): Promise<void> {
    if (forced) return;
    const local = await d.api.getBigCatch();
    on = local.on;
    if (!on) {
      view = null;
      return;
    }
    claimedInSave = local.claimed;
    const signedIn = d.cloud?.signedIn() ?? false;
    if (signedIn && d.cloud) {
      const r = await d.cloud.bigCatchState();
      serverOn = r.ok ? r.value.on : serverOn;
      source = bigCatchSource(true, serverOn);
      if (r.ok && r.value.on && r.value.view) {
        view = r.value.view;
        serverClaimed = r.value.claimed;
        if (bigCatchReportDue(local.fishToday, reported, view.day)) {
          const f = await d.cloud.bigCatchFish(view.day, local.fishToday);
          if (f.ok) {
            reported = { day: view.day, total: local.fishToday };
            view = f.value.view;
          }
        }
      }
    } else source = 'solo';
    if (source === 'solo') view = local.view;
    // The save decides once per day; online the server's yes comes first.
    if (view && bigCatchClaimDue(view, local.claimed)) await claim(view.day);
  }

  async function claim(day: number): Promise<void> {
    if (source === 'online' && d.cloud) {
      const r = await d.cloud.bigCatchClaim(day);
      if (!r.ok) return;
      serverClaimed = true;
    }
    const got = await d.api.claimBigCatch(day, source === 'online');
    if (!got) return;
    claimedInSave = true;
    d.toast(got.keepsake ? "Landed together! The Old One's scale is in your bag." : `Landed together! (${got.landed} times now)`);
  }

  async function sendPulls(n: number): Promise<void> {
    if (n <= 0 || forced) return;
    if (source === 'online' && d.cloud) {
      const r = await d.cloud.bigCatchReel(n);
      if (r.ok) view = r.value.view;
    } else {
      const r = await d.api.bigCatchReel(n);
      if (r) view = r.view;
    }
  }

  function build(): void {
    if (card) return;
    card = el('div', 'ui-panel bc3d-card');
    card.setAttribute('role', 'status');
    // the head row: a fin mark (CSS-drawn), the title
    const head = el('div', 'bc3d-head');
    iconEl = el('span', 'bc3d-mark');
    iconEl.setAttribute('aria-hidden', 'true');
    titleEl = el('div', 'bc3d-title');
    head.append(iconEl, titleEl);
    textEl = el('div', 'bc3d-text');
    const bar = el('div', 'bc3d-bar');
    fillEl = el('div', 'bc3d-fill');
    bar.append(fillEl);
    reelBtn = textButton('Reel', () => undefined, 'bc3d-reel');
    reelBtn.replaceChildren(el('span', 'bc3d-reel-wheel'), el('span', 'bc3d-reel-label', 'Reel'), el('span', 'bc3d-reel-hint', 'hold'));
    reelBtn.setAttribute('aria-label', 'Reel: hold to pull with everyone');
    reelBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      batch = pullPress(batch, clock());
      reelBtn!.classList.add('held');
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const)
      reelBtn.addEventListener(ev, () => {
        batch = pullRelease(batch, clock());
        reelBtn!.classList.remove('held');
      });
    for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel'] as const) card.addEventListener(ev, (e) => e.stopPropagation());
    card.append(head, textEl, bar, reelBtn);
    cardPhase = null;
    d.ui.append(card);
  }

  function render(): void {
    stamp();
    const visible = shown && on && view !== null;
    if (!visible) {
      card?.remove();
      card = null;
      return;
    }
    build();
    const c = bigCatchCard(view!, clock(), claimedInSave || serverClaimed);
    titleEl!.textContent = c.title;
    textEl!.textContent = c.text;
    fillEl!.style.width = `${Math.round(Math.max(0, Math.min(1, c.fill)) * 100)}%`;
    reelBtn!.hidden = !c.reel;
    if (!c.reel) {
      batch = pullRelease(batch, clock());
      reelBtn!.classList.remove('held');
    }
    // the look per phase (bigCatch3d.css): a new phase restarts its entrance (landed = the cheer burst)
    if (view!.phase !== cardPhase) {
      if (cardPhase !== null) card!.classList.remove(`bc3d-${cardPhase}`);
      cardPhase = view!.phase;
      card!.classList.add(`bc3d-${cardPhase}`);
    }
    if (c.reel) placeReel();
  }

  /** The Reel button sits on the right, in thumb reach, above the hotbar and the bait tray (never over either). */
  function placeReel(): void {
    if (!reelBtn) return;
    // (fixed elements have no offsetParent: a box with a size that is not hidden by style counts)
    const tops = ['.hotbar', '.bait-tray', '.bait-sheet']
      .map((q) => d.ui.querySelector<HTMLElement>(q))
      .filter((e): e is HTMLElement => !!e && !e.hidden && getComputedStyle(e).visibility !== 'hidden')
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.height > 0 && r.top > innerHeight * 0.4)
      .map((r) => r.top);
    const top = tops.length > 0 ? Math.min(...tops) : innerHeight - 96;
    reelBtn.style.bottom = `${Math.round(innerHeight - top + 14)}px`;
  }

  function update(): void {
    const t = clock();
    if (!busy && t - polledAt >= bigCatchPollMs(view?.phase ?? null, source)) {
      busy = true;
      polledAt = t;
      void poll()
        .catch(() => undefined)
        .finally(() => {
          busy = false;
          if (view && view.phase !== lastPhase) {
            if (view.phase === 'rising' && lastPhase === 'filling') d.toast('The Old One rises in the park pond!');
            lastPhase = view.phase;
          }
          render();
        });
    }
    const f = pullFlush(batch, t);
    batch = f.state;
    if (f.batch > 0) void sendPulls(f.batch).then(render);
    else if (shown && t - renderedAt >= 250) render(); // the countdown and the drifting bar, 4 times a second
  }

  let renderedAt = -Infinity;
  function stamp(): void {
    renderedAt = clock();
  }

  return {
    show() {
      shown = true;
      polledAt = -Infinity;
      render();
    },
    hide() {
      shown = false;
      batch = pullRelease(batch, clock());
      render();
    },
    update,
    extras: () => (on ? bigCatchExtras(view) : null),
    rising: () => on && view?.phase === 'rising',
    phase: () => (on && view ? view.phase : null),
    pull: () => (on && view && view.phase === 'rising' && view.full > 0 ? Math.max(0, Math.min(1, view.bar / view.full)) : 0),
    preview(v) {
      forced = v;
      if (v) {
        on = true;
        view = v;
      } else polledAt = -Infinity;
      render();
    },
    dispose() {
      shown = false;
      card?.remove();
      card = null;
    },
  };
}
