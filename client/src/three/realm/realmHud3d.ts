// REALM HUD (B1 S3): the ACTION button (Punch / Place / Plant, on the one highlighted target; holding repeats; PC: E or F held) and the
// JUMP button (PC: Space), bottom-right above the hotbar, left of the corner stack; the body class that hides the room-only HUD. The
// stick is core/stick3d.ts (left thumb). Draw + input only.
import '../crypt/fightButtons3d.css';
import './realm3d.css';
import { el } from '../../ui/dom.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';

export interface RealmHudHooks {
  /** The Action button (or E / F) went down (true) or up (false). */
  action(down: boolean): void;
  jump(): void;
  /** WG4: the bucket button was tapped (take the bucket in hand / put it away). */
  bucket?(): void;
}

export interface RealmHud3d {
  show(on: boolean): void;
  /** The Action label ('Punch', 'Place', 'Plant') and whether there is a target. */
  label(text: string, has: boolean): void;
  /** ?stats: the realm numbers (draw calls, chunk rebuild ms); null hides them. */
  stats(text: string | null): void;
  /** WG4: the bucket button (hidden without a forged bucket); `on` = in hand, `water` = what it carries. */
  bucket(state: { owned: boolean; on: boolean; water: number }): void;
}

// OWNER PHONE 2 DEC #6: the buttons were word-only grey discs; now an icon (the hotbar tool's action) with a small word under it.
// WG4: Scoop / Pour use the pot icon until the artist's 'bucket' icon exists (HOOK).
const ACT_ICON: Record<string, IconName> = { Punch: 'punch', Place: 'stack', Plant: 'sprout', Scoop: 'pot', Pour: 'pot' };
const icon = (name: IconName): SVGSVGElement => {
  const s = pixelIcon(name);
  s.classList.add('rl3d-icon');
  return s;
};

const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

export function createRealmHud3d(ui: HTMLElement, h: RealmHudHooks): RealmHud3d {
  const wrap = el('div', 'rl3d');
  wrap.hidden = true;
  const act = el('button', 'fb3d-btn rl3d-act');
  act.type = 'button';
  act.title = 'Act on the yellow block (hold to repeat) [E]';
  const actText = el('span', 'rl3d-label', 'Punch');
  let actIcon = icon('punch');
  act.append(actIcon, actText);
  const jump = el('button', 'fb3d-btn rl3d-jump');
  jump.append(icon('jump'), el('span', 'rl3d-label', 'Jump'));
  jump.type = 'button';
  jump.title = 'Jump [Space]';
  const bucket = el('button', 'fb3d-btn rl3d-bucket');
  bucket.type = 'button';
  bucket.title = 'Bucket: scoop water, pour it into a closed hole';
  const bucketText = el('span', 'rl3d-label', 'Bucket');
  bucket.append(icon('pot'), bucketText);
  bucket.hidden = true;
  bucket.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    h.bucket?.();
  });
  wrap.append(bucket, jump, act);
  const statsEl = el('div', 'rl3d-stats');
  statsEl.hidden = true;
  ui.append(wrap, statsEl);

  let on = false;
  let down: number | null = null;
  let keyDown = false;
  const up = (): void => {
    if (down === null) return;
    down = null;
    act.classList.remove('rl3d-btn-down');
    h.action(false);
  };
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      act.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the button still works, it just does not capture.
    }
    down = e.pointerId;
    act.classList.add('rl3d-btn-down');
    h.action(true);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) act.addEventListener(t, up);
  jump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    h.jump();
  });
  addEventListener('keydown', (e) => {
    if (!on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      e.preventDefault();
      keyDown = true;
      h.action(true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      h.jump();
    }
  });
  const keyUp = (): void => {
    if (!keyDown) return;
    keyDown = false;
    h.action(false);
  };
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyE' || e.code === 'KeyF') keyUp();
  });
  addEventListener('blur', () => {
    up();
    keyUp();
  });

  return {
    show(v) {
      on = v;
      wrap.hidden = !v;
      document.body.classList.toggle('in-realm3d', v);
      if (!v) {
        up();
        keyUp();
        statsEl.hidden = true;
      }
    },
    label(text, has) {
      if (actText.textContent !== text) {
        actText.textContent = text;
        const next = icon(ACT_ICON[text] ?? 'punch');
        actIcon.replaceWith(next);
        actIcon = next;
      }
      act.classList.toggle('none', !has);
    },
    bucket(s) {
      bucket.hidden = !s.owned;
      bucket.classList.toggle('on', s.owned && s.on);
      bucket.classList.toggle('full', s.owned && s.water >= 1);
      bucket.setAttribute('aria-pressed', String(s.on));
      bucketText.textContent = s.water >= 1 ? 'Full' : 'Bucket';
    },
    stats(text) {
      statsEl.hidden = text === null;
      if (text !== null && statsEl.textContent !== text) statsEl.textContent = text;
    },
  };
}
