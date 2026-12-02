// 3D hold-to-pour: the 2D game's pour state machine (game/pourControl.ts, rules in shared/src/pour.ts) driven by the 3D view.
// While the avatar waits at the taps (event 'pour_ready') a press ANYWHERE pours; the release calls GameAPI.pourHeld once.
// ONE gauge: an HTML bar over the tap stand (green = the perfect window), placed by projecting the stand to the screen.
import { getMaterialType, POUR_MAX_FILL, POUR_PERFECT_RANGE, type GameAPI, type MaterialId } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { createPourControl } from '../../game/pourControl.ts';
import type { Toast } from '../../ui/toast.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Pour3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
  /** Screen point (CSS px) of a stand's top, or null. */
  standScreen(uid: number): { x: number; y: number } | null;
  /** True when a panel owns the pointer. */
  blocked(): boolean;
}

export function createPour3d(ui: HTMLElement, h: Pour3dHooks) {
  let waitFor: { standUid: number; item: MaterialId; guestId: number } | null = null;
  let fill = 0;
  const gauge = document.createElement('div');
  gauge.style.cssText = 'position:absolute;z-index:30;width:14px;height:84px;transform:translate(-50%,-100%);background:#181425;border:2px solid #f6ca9f;pointer-events:none;display:none';
  const band = document.createElement('div');
  const lo = POUR_PERFECT_RANGE[0] / POUR_MAX_FILL;
  const hi = POUR_PERFECT_RANGE[1] / POUR_MAX_FILL;
  band.style.cssText = `position:absolute;left:0;right:0;bottom:${lo * 100}%;height:${(hi - lo) * 100}%;background:#3e8948`;
  const level = document.createElement('div');
  level.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:0;background:#feae34';
  const hint = document.createElement('div');
  hint.textContent = 'Hold anywhere to pour';
  hint.style.cssText = 'position:absolute;z-index:30;transform:translate(-50%,-100%);pointer-events:none;padding:4px 10px;font-family:var(--font);font-size:14px;background:#3e2731;color:#fee761;border:2px solid #f6ca9f;white-space:nowrap;display:none';
  gauge.append(band, level);
  ui.append(gauge, hint);

  const control = createPourControl({
    skills: () => h.store.skills,
    stands: () => {
      if (!waitFor) return [];
      const s = h.standScreen(waitFor.standUid);
      return s ? [{ standUid: waitFor.standUid, screen: s, zoom: 2 }] : [];
    },
    taps: () => h.store.view.taps,
    drinkName: (id) => getMaterialType(id as MaterialId).name,
    blocked: h.blocked,
    onStart: () => {
      fill = 0;
      audio3d.sfx('pourStart');
    },
    onFill: (f) => {
      fill = f;
    },
    glug: (pitch) => audio3d.sfx('pourTick', pitch),
    toast: h.toast,
    onTapAway: () => h.toast('Hold to pour.'),
    onEnd: (ms, pick) => {
      control.done();
      void h.api.pourHeld(ms, pick).then((ok) => {
        if (!ok) {
          stop();
          h.toast('Nothing to pour.');
        }
      });
    },
  });

  const stop = (): void => {
    control.cancel();
    waitFor = null;
    fill = 0;
  };

  return {
    control,
    get waiting(): boolean {
      return waitFor !== null;
    },
    /** AF4: what the pour looks like now (for the tap drips and foam): the stand, the drink, the fill 0..1 and whether the press is down. Null = no pour waits. */
    get state(): { standUid: number; item: MaterialId; fill: number; pressing: boolean } | null {
      return waitFor ? { standUid: waitFor.standUid, item: waitFor.item, fill: Math.min(1, fill / POUR_MAX_FILL), pressing: control.pressing } : null;
    },
    get guestId(): number | null {
      return waitFor?.guestId ?? null;
    },
    /** Event 'pour_ready': the avatar stands at the taps. */
    wait(standUid: number, item: MaterialId, guestId: number): void {
      waitFor = { standUid, item, guestId };
      fill = 0;
      control.wait(standUid, item);
    },
    /** Event 'poured', 'tray' (the mug is lifted) or 'pour_cancel' / 'tap_empty': the wait is over. */
    stop,
    /** Every frame: the gauge and the hint follow the stand on screen. */
    update(): void {
      const s = waitFor ? h.standScreen(waitFor.standUid) : null;
      const pressing = control.pressing;
      gauge.style.display = s && (pressing || fill > 0) ? 'block' : 'none';
      hint.style.display = s && !pressing && fill === 0 ? 'block' : 'none';
      if (!s) return;
      for (const e of [gauge, hint]) {
        e.style.left = `${Math.round(s.x)}px`;
        e.style.top = `${Math.round(s.y - 10)}px`;
      }
      level.style.height = `${Math.min(1, fill / POUR_MAX_FILL) * 100}%`;
    },
  };
}

export type Pour3d = ReturnType<typeof createPour3d>;

